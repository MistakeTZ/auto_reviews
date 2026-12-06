"""Background worker for A/B tests of the main photo.

Runs inside controller_runner once a minute and is the only code that changes
photos in WB cards. A running test alternates photo A and photo B in slot #1
every `rotation_minutes` (±10 % jitter, so switches never lock onto a fixed
schedule of WB stats updates). Before each switch it reads cumulative ad
totals for the product from /adv/v3/fullstats and credits their growth since
the previous switch to the photo that was shown.
"""

import asyncio
import html
import logging
import random
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Callable, Dict, List, Optional

from sqlalchemy import and_, inspect, or_
from sqlalchemy.orm import Session, undefer

from database.models import AbTest, AbTestCycle, AbTestPhoto, User
from processor.services.subscriptions.subscription_service import SubscriptionService
from processor.utils.datetime import normalize_dt
from services import ab_stats
from services.notifications import send_custom_notification
from services.wb_ab_api import ACTIVE_CAMPAIGN, WBAbClient, WBApiError, resolve_user_token

logger = logging.getLogger("ab_tests")

MSK = timezone(timedelta(hours=3))
STATS_DAYS_BACK = 2  # read today and two previous MSK days
RETRY_DELAY = timedelta(minutes=2)
MAX_FAILURES = 90  # about three hours of 2-minute retries
MIN_STATS_INTERVAL = 20.0  # seconds between fullstats calls with one token
ROTATION_JITTER = 0.1

NO_TOKEN = (
    "Нет токена WB с доступом «Контент» и «Продвижение». "
    "Добавьте его на странице А/Б-тестов."
)
NO_CAMPAIGNS = (
    "Нет активных рекламных кампаний с этим товаром. Показы и переходы считаются "
    "по рекламе: запустите кампанию и перезапустите тест."
)
NO_SELECTED_CAMPAIGNS = (
    "Выбранных рекламных кампаний больше нет у этого товара. "
    "Выберите другие кампании в настройках теста и запустите его снова."
)
NO_ACTIVE_SELECTED = (
    "Ни одна из выбранных рекламных кампаний не запущена. Показы и переходы считаются "
    "по рекламе: запустите кампанию или выберите другую и перезапустите тест."
)
NO_SUBSCRIPTION = "Подписка reSpam закончилась, тест остановлен."

VARIANT_LABEL = {"a": "А", "b": "Б"}


def ensure_schema(engine) -> None:
    """Add columns that appeared after the A/B tables first shipped (create_all never alters)."""
    try:
        columns = {column["name"] for column in inspect(engine).get_columns("ab_tests")}
        if "campaigns" not in columns:
            with engine.begin() as conn:
                conn.exec_driver_sql("ALTER TABLE ab_tests ADD COLUMN campaigns JSON")
            logger.info("[ab] added ab_tests.campaigns")
    except Exception:
        logger.exception("[ab] schema update failed")


def selected_campaign_ids(test: AbTest) -> Optional[List[int]]:
    """Campaigns the seller picked for the test, or None for every campaign with the product."""
    if not isinstance(test.campaigns, list):
        return None
    ids = []
    for item in test.campaigns:
        try:
            ids.append(int(item["id"]))
        except (KeyError, TypeError, ValueError):
            continue
    return ids


def _ids(value: Optional[str]) -> List[int]:
    result = []
    for part in (value or "").split(","):
        part = part.strip()
        if part.isdigit():
            result.append(int(part))
    return result


class AbTestService:
    def __init__(self) -> None:
        self._last_stats_call: Dict[str, float] = {}

    # --- Entry point -------------------------------------------------------------

    async def process(self, db_factory: Callable[[], Session], now: Optional[datetime] = None) -> None:
        now = now or datetime.now(timezone.utc)
        with db_factory() as db:
            tests = self._due_tests(db, now)
            if not tests:
                return
            by_user: Dict[int, List[AbTest]] = defaultdict(list)
            for test in tests:
                by_user[test.user_id].append(test)
            for user_id, user_tests in by_user.items():
                try:
                    await self._process_user(db, user_id, user_tests, now)
                except Exception:
                    logger.exception("[ab] processing failed for user %s", user_id)
                    db.rollback()

    @staticmethod
    def _due_tests(db: Session, now: datetime) -> List[AbTest]:
        return (
            db.query(AbTest)
            .filter(
                or_(
                    and_(
                        AbTest.status == "scheduled",
                        or_(
                            AbTest.stop_requested == True,  # noqa: E712
                            and_(
                                AbTest.start_at <= now,
                                or_(AbTest.next_switch_at.is_(None), AbTest.next_switch_at <= now),
                            ),
                        ),
                    ),
                    and_(
                        AbTest.status == "running",
                        or_(
                            AbTest.stop_requested == True,  # noqa: E712
                            AbTest.next_switch_at <= now,
                            AbTest.ends_at <= now,
                        ),
                    ),
                    and_(
                        AbTest.status != "running",
                        AbTest.pending_photo.isnot(None),
                        or_(AbTest.next_switch_at.is_(None), AbTest.next_switch_at <= now),
                    ),
                )
            )
            .order_by(AbTest.id)
            .all()
        )

    async def _process_user(self, db: Session, user_id: int, tests: List[AbTest], now: datetime) -> None:
        user = db.get(User, user_id)
        if user is None:
            return
        token, _, _ = resolve_user_token(db, user)
        has_sub = SubscriptionService.has_active_spam_subscription(user, now)

        async with WBAbClient(token or "") as wb:
            # One stats request covers every running test of this seller.
            running = [t for t in tests if t.status == "running"]
            stats: Optional[Dict] = None
            stats_error: Optional[WBApiError] = None
            if running and token:
                campaign_ids = sorted(
                    {cid for t in running for cid in _ids(t.active_campaign_ids) + (selected_campaign_ids(t) or [])}
                )
                if campaign_ids:
                    try:
                        stats = await self._fetch_stats(wb, token, campaign_ids, now)
                    except WBApiError as exc:
                        stats_error = exc
                        logger.warning("[ab] stats failed for user %s: %s", user_id, exc)
                else:
                    stats = {}

            for test in tests:
                before = test.status
                try:
                    if test.status == "scheduled":
                        await self._handle_scheduled(db, wb, token, has_sub, test, now)
                    elif test.status == "running":
                        await self._handle_running(db, wb, token, has_sub, test, now, stats, stats_error)
                    if test.pending_photo and test.status != "running":
                        await self._apply_pending(db, wb, token, test, now)
                    db.commit()
                except Exception:
                    logger.exception("[ab] test %s failed", test.id)
                    db.rollback()
                    continue
                await self._notify(db, test, before)

    # --- Start ---------------------------------------------------------------------

    async def _handle_scheduled(
        self, db: Session, wb: WBAbClient, token: Optional[str], has_sub: bool, test: AbTest, now: datetime
    ) -> None:
        if test.stop_requested:
            test.status = "stopped"
            test.stop_requested = False
            test.finished_at = now
            test.next_switch_at = None
            return
        if not has_sub:
            return self._fail(test, now, "Подписка reSpam не активна, тест не запущен.")
        if not token:
            return self._fail(test, now, NO_TOKEN)

        # nm_id is unique on WB, so this also covers two accounts of one seller.
        others = (
            db.query(AbTest.name, AbTest.status, AbTest.user_id)
            .filter(
                AbTest.nm_id == test.nm_id,
                AbTest.id != test.id,
                or_(AbTest.status == "running", AbTest.pending_photo.isnot(None)),
            )
            .all()
        )
        running = [o for o in others if o.status == "running"]
        if running:
            other = running[0]
            where = f"тест «{other.name}»" if other.user_id == test.user_id else "тест в другом аккаунте"
            return self._fail(test, now, f"Для этого товара уже идёт {where}.")
        if others:
            # Another test is still putting its photo back into the card.
            test.next_switch_at = now + RETRY_DELAY
            return

        uploading = False
        try:
            campaigns = await wb.campaigns_for_nm(int(test.nm_id))
            selected = selected_campaign_ids(test)
            if selected is not None:
                campaigns = [c for c in campaigns if c["id"] in selected]
                if not campaigns:
                    return self._fail(test, now, NO_SELECTED_CAMPAIGNS)
            # Paused campaigns are counted too: they add nothing until resumed.
            if not any(c["status"] == ACTIVE_CAMPAIGN for c in campaigns):
                return self._fail(test, now, NO_CAMPAIGNS if selected is None else NO_ACTIVE_SELECTED)
            campaign_ids = [c["id"] for c in campaigns]

            photo_a = self._load_photo(db, test.photo_a_id)
            if photo_a is None or photo_a.data is None:
                if not await self._capture_photo_a(db, wb, test, photo_a):
                    return self._fail(test, now, "В карточке нет фото: не с чем сравнивать фото Б.")

            photo_b = self._load_photo(db, test.photo_b_id)
            if photo_b is None or photo_b.data is None:
                return self._fail(test, now, "Фото Б не найдено. Создайте тест заново.")

            # Baseline right before the first switch: earlier activity is not counted.
            baseline = await self._fetch_stats(wb, token, campaign_ids, now)
            uploading = True
            await wb.upload_main_photo(int(test.nm_id), photo_b.data, photo_b.mime)
        except WBApiError as exc:
            if exc.retryable:
                test.failures = (test.failures or 0) + 1
                if test.failures < MAX_FAILURES:
                    test.next_switch_at = now + RETRY_DELAY
                    logger.info("[ab] test %s start postponed: %s", test.id, exc)
                    return
            message = f"Фото Б не загрузилось в карточку. {exc}" if uploading else str(exc)
            return self._fail(test, now, message)

        test.status = "running"
        test.started_at = now
        test.ends_at = now + timedelta(days=int(test.duration_days or 7))
        test.finished_at = None
        test.current_variant = "b"
        test.photo_in_card = "b"
        test.pending_photo = None
        test.photo_error = None
        test.last_switch_at = now
        test.next_switch_at = self._next_switch(now, test.rotation_minutes)
        test.active_campaign_ids = ",".join(map(str, campaign_ids))
        test.stats_snapshot = ab_stats.combine_campaigns(baseline, campaign_ids, int(test.nm_id))
        test.totals = {"a": ab_stats.empty_totals(), "b": ab_stats.empty_totals()}
        test.failures = 0
        test.error = None
        logger.info("[ab] test %s started for nm %s", test.id, test.nm_id)

    # --- Rotation ----------------------------------------------------------------

    async def _handle_running(
        self,
        db: Session,
        wb: WBAbClient,
        token: Optional[str],
        has_sub: bool,
        test: AbTest,
        now: datetime,
        stats: Optional[Dict],
        stats_error: Optional[WBApiError],
    ) -> None:
        ending: Optional[str] = None
        reason: Optional[str] = None
        ends_at = normalize_dt(test.ends_at)
        if test.stop_requested:
            ending = "stopped"
        elif not has_sub:
            ending, reason = "stopped", NO_SUBSCRIPTION
        elif not token:
            ending, reason = "error", NO_TOKEN
        elif ends_at and now >= ends_at:
            ending = "finished"

        totals = ab_stats.normalize_pair(test.totals)
        if stats is not None:
            variant = test.current_variant or "b"
            nm_id = int(test.nm_id)
            counted = _ids(test.active_campaign_ids)
            delta, snapshot = ab_stats.snapshot_delta(
                test.stats_snapshot, ab_stats.combine_campaigns(stats, counted, nm_id)
            )
            started = normalize_dt(test.last_switch_at) or now
            totals[variant] = ab_stats.add_cycle(totals[variant], delta, (now - started).total_seconds())
            db.add(
                AbTestCycle(
                    test_id=test.id,
                    variant=variant,
                    started_at=started,
                    ended_at=now,
                    views=delta["views"],
                    clicks=delta["clicks"],
                    atbs=delta["atbs"],
                    orders=delta["orders"],
                    spend=delta["spend"],
                )
            )
            test.totals = totals
            test.stats_snapshot = snapshot
            selected = selected_campaign_ids(test)
            if selected and set(selected) != set(counted):
                # The seller changed campaigns: count only the new ones from now on.
                test.active_campaign_ids = ",".join(map(str, sorted(set(selected))))
                _, test.stats_snapshot = ab_stats.snapshot_delta(
                    None, ab_stats.combine_campaigns(stats, selected, nm_id)
                )
                logger.info("[ab] test %s now counts campaigns %s", test.id, test.active_campaign_ids)
            test.last_switch_at = now
            test.failures = 0
        elif ending is None:
            # No statistics: keep the current photo and try again shortly.
            test.failures = (test.failures or 0) + 1
            if test.failures >= MAX_FAILURES:
                return self._fail(test, now, f"Не удаётся получить статистику рекламы. {stats_error or ''}".strip(), restore=True)
            test.next_switch_at = now + RETRY_DELAY
            return

        if ending is None and test.max_views:
            if totals["a"]["views"] >= test.max_views and totals["b"]["views"] >= test.max_views:
                ending = "finished"

        if ending:
            return self._finish(test, now, ending, totals, reason)

        current = test.current_variant or "b"
        target = "a" if current == "b" else "b"
        if test.max_views and totals[target]["views"] >= test.max_views:
            target = current  # that photo has its views, keep showing the other one
        if target != current:
            photo = self._load_photo(db, test.photo_a_id if target == "a" else test.photo_b_id)
            try:
                if photo is None or photo.data is None:
                    raise WBApiError(f"Фото {VARIANT_LABEL[target]} не найдено.")
                await wb.upload_main_photo(int(test.nm_id), photo.data, photo.mime)
            except WBApiError as exc:
                test.failures = (test.failures or 0) + 1
                if exc.retryable and test.failures < MAX_FAILURES:
                    test.next_switch_at = now + RETRY_DELAY
                    return
                return self._fail(
                    test, now, f"Не удалось поставить фото {VARIANT_LABEL[target]} в карточку. {exc}", restore=True
                )
            test.current_variant = target
            test.photo_in_card = target
        test.next_switch_at = self._next_switch(now, test.rotation_minutes)

    def _finish(self, test: AbTest, now: datetime, ending: str, totals: Dict, reason: Optional[str]) -> None:
        test.status = ending
        test.error = reason
        test.finished_at = now
        test.stop_requested = False
        test.current_variant = None
        test.next_switch_at = None
        final = "a"
        if ending == "finished" and test.apply_winner:
            outcome = ab_stats.verdict(totals["a"], totals["b"])
            if outcome["kind"] == "winner":
                final = outcome["winner"]
        if test.photo_in_card and test.photo_in_card != final:
            test.pending_photo = final
        logger.info("[ab] test %s %s, final photo %s", test.id, ending, final)

    @staticmethod
    def _fail(test: AbTest, now: datetime, message: str, restore: bool = False) -> None:
        test.status = "error"
        test.error = message
        test.finished_at = now
        test.stop_requested = False
        test.current_variant = None
        test.next_switch_at = None
        if restore and test.photo_in_card and test.photo_in_card != "a":
            test.pending_photo = "a"
        logger.warning("[ab] test %s error: %s", test.id, message)

    # --- Putting a photo into the card after the test --------------------------------

    async def _apply_pending(
        self, db: Session, wb: WBAbClient, token: Optional[str], test: AbTest, now: datetime
    ) -> None:
        variant = test.pending_photo
        if variant not in ("a", "b"):
            test.pending_photo = None
            return
        if not token:
            test.photo_error = NO_TOKEN
            test.next_switch_at = now + timedelta(minutes=10)
            return
        photo = self._load_photo(db, test.photo_a_id if variant == "a" else test.photo_b_id)
        if photo is None or photo.data is None:
            # Photo A is saved only when a test starts; before that the card was not changed.
            test.pending_photo = None
            test.next_switch_at = None
            return
        try:
            await wb.upload_main_photo(int(test.nm_id), photo.data, photo.mime)
        except WBApiError as exc:
            test.failures = (test.failures or 0) + 1
            test.photo_error = str(exc)
            test.next_switch_at = now + timedelta(minutes=min(60, 2 * test.failures))
            logger.warning("[ab] test %s: photo %s not applied: %s", test.id, variant, exc)
            return
        test.photo_in_card = variant
        test.pending_photo = None
        test.photo_error = None
        test.next_switch_at = None
        test.failures = 0

    # --- Helpers -----------------------------------------------------------------

    @staticmethod
    async def _capture_photo_a(
        db: Session, wb: WBAbClient, test: AbTest, photo: Optional[AbTestPhoto]
    ) -> bool:
        """Save the card's current main photo as photo A (before photo B replaces it)."""
        card = await wb.get_card(int(test.nm_id))
        urls = (card or {}).get("photo") or {}
        candidates = [u for u in dict.fromkeys([urls.get("original"), urls.get("big")]) if u]
        if not candidates:
            return False
        data = mime = None
        for i, url in enumerate(candidates):
            try:
                data, mime = await wb.download(url)
                break
            except WBApiError:
                if i == len(candidates) - 1:
                    raise
        thumb = None
        if urls.get("thumb"):
            try:
                thumb, _ = await wb.download(urls["thumb"])
            except WBApiError:
                thumb = None  # the full photo is enough to show it

        if photo is None:
            photo = AbTestPhoto(user_id=test.user_id)
            db.add(photo)
            db.flush()
            test.photo_a_id = photo.id
        info = ab_stats.image_info(data)
        photo.data = data
        photo.mime = info[0] if info else (mime or "image/jpeg")
        photo.width = info[1] if info else None
        photo.height = info[2] if info else None
        photo.size = len(data)
        photo.source_url = urls.get("big")
        photo.thumb_url = urls.get("thumb")
        thumb_info = ab_stats.image_info(thumb) if thumb else None
        photo.thumb = thumb if thumb_info else None
        photo.thumb_mime = thumb_info[0] if thumb_info else None
        return True

    @staticmethod
    def _load_photo(db: Session, photo_id: Optional[int]) -> Optional[AbTestPhoto]:
        if not photo_id:
            return None
        return (
            db.query(AbTestPhoto)
            .options(undefer(AbTestPhoto.data))
            .filter(AbTestPhoto.id == photo_id)
            .first()
        )

    @staticmethod
    def _next_switch(now: datetime, minutes: Optional[int]) -> datetime:
        period = max(5, int(minutes or 30)) * 60
        jitter = random.uniform(-ROTATION_JITTER, ROTATION_JITTER) * period
        return now + timedelta(seconds=period + jitter)

    async def _fetch_stats(self, wb: WBAbClient, token: str, campaign_ids: List[int], now: datetime) -> Dict:
        key = token[-32:]
        last = self._last_stats_call.get(key)
        if last is not None:
            wait = MIN_STATS_INTERVAL - (time.monotonic() - last)
            if wait > 0:
                await asyncio.sleep(wait)
        try:
            today = now.astimezone(MSK).date()
            return await wb.campaign_stats_by_date(campaign_ids, today - timedelta(days=STATS_DAYS_BACK), today)
        finally:
            self._last_stats_call[key] = time.monotonic()

    async def _notify(self, db: Session, test: AbTest, before: str) -> None:
        after = test.status
        if before == after:
            return
        if after != "finished" and not (after in ("error", "stopped") and test.error):
            return

        name = html.escape(test.name or "")
        lines: List[str] = []
        if after == "finished":
            totals = ab_stats.normalize_pair(test.totals)
            outcome = ab_stats.verdict(totals["a"], totals["b"])
            lines.append("🧪 <b>А/Б-тест завершён</b>")
            lines.append(f"«{name}», артикул {test.nm_id}")
            if outcome["kind"] == "winner":
                lines.append(f"Победитель: фото {VARIANT_LABEL[outcome['winner']]}.")
            elif outcome["kind"] == "no_winner":
                lines.append("Победитель не выявлен: часть показателей лучше у фото А, часть у фото Б.")
            elif outcome["kind"] == "not_significant":
                lines.append("Не стат. значимый результат: разница между фото не подтвердилась.")
            else:
                lines.append("За время теста в рекламе не было показов.")
            in_card = test.pending_photo or test.photo_in_card or "a"
            lines.append(f"В карточке: фото {VARIANT_LABEL.get(in_card, 'А')}.")
        else:
            lines.append("⚠️ <b>А/Б-тест остановлен</b>")
            lines.append(f"«{name}», артикул {test.nm_id}")
            lines.append(html.escape(test.error or ""))
        try:
            await send_custom_notification(db, test.user_id, "\n".join(lines), subject="А/Б-тест reSpam")
        except Exception:
            logger.exception("[ab] notification failed for test %s", test.id)
