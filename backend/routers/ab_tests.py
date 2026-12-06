"""A/B tests of the main product photo (reSpam → «А/Б-тесты»).

The API only records what the seller asks for. The controller process
(processor/services/ab_tests/ab_service.py) is the only code that changes
photos in WB cards, so "stop" and "put this photo" are carried out by it
within a minute.
"""

import json
import logging
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional, Tuple

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import RedirectResponse, Response
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload, undefer

import database.database as database
from database.models import AbTest, AbTestCycle, AbTestPhoto, AbTestSettings, User
from processor.utils.datetime import normalize_dt
from routers.auth import check_active_spam_subscription, get_current_user
from services import ab_stats
from services.wb_ab_api import (
    ACTIVE_CAMPAIGN,
    WBAbClient,
    WBApiError,
    is_ozon_token,
    resolve_user_token,
    token_info,
)

logger = logging.getLogger(__name__)
router = APIRouter()

OPEN_STATUSES = ("scheduled", "running")
DONE_STATUSES = ("finished", "stopped", "error")
MAX_PHOTO_BYTES = 10 * 1024 * 1024
MAX_THUMB_BYTES = 400 * 1024
MIN_WIDTH, MIN_HEIGHT = 700, 900  # WB rejects smaller photos
MIN_DAYS, MAX_DAYS = 1, 56
MAX_START_AHEAD = timedelta(days=90)
ROTATIONS = (30, 60, 120)
MAX_VIEWS = 10_000_000
MAX_OPEN_TESTS = 20
PRODUCTS_TTL = 300
CYCLES_LIMIT = 500
PHOTO_CACHE = {"Cache-Control": "public, max-age=31536000, immutable"}

NO_TOKEN = (
    "Нет токена WB с доступом «Контент» и «Продвижение». "
    "Добавьте его на странице А/Б-тестов."
)

_products_cache: Dict[Tuple[int, str], Tuple[float, List[Dict]]] = {}


# --- Helpers -------------------------------------------------------------------------


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(value: Optional[datetime]) -> Optional[str]:
    value = normalize_dt(value)
    return value.isoformat() if value else None


def _wb_error(exc: WBApiError) -> HTTPException:
    return HTTPException(status_code=502 if exc.retryable else 400, detail=str(exc))


def _require_token(db: Session, user: User) -> str:
    token, _, _ = resolve_user_token(db, user)
    if not token:
        raise HTTPException(status_code=400, detail=NO_TOKEN)
    return token


def _clear_products_cache(user_id: int) -> None:
    for key in [k for k in _products_cache if k[0] == user_id]:
        _products_cache.pop(key, None)


def _get_test(db: Session, user: User, test_id: int) -> AbTest:
    test = (
        db.query(AbTest)
        .options(joinedload(AbTest.photo_a), joinedload(AbTest.photo_b))
        .filter(AbTest.id == test_id, AbTest.user_id == user.id)
        .first()
    )
    if test is None:
        raise HTTPException(status_code=404, detail="Тест не найден.")
    return test


def _is_due(test: AbTest, now: datetime) -> bool:
    """A scheduled test the runner may be starting right now."""
    start_at = normalize_dt(test.start_at)
    retry_at = normalize_dt(test.next_switch_at)
    return bool(start_at and start_at <= now and (retry_at is None or retry_at <= now))


def _blocking_test(db: Session, user: User, nm_id: int, exclude_id: Optional[int] = None) -> Optional[str]:
    """Why a new test for this product cannot start now, or None.

    nm_id is unique on WB, so tests of other accounts (one seller with two
    reSpam accounts) block it too.
    """
    query = db.query(AbTest).filter(
        AbTest.nm_id == nm_id,
        or_(AbTest.status.in_(OPEN_STATUSES), AbTest.pending_photo.isnot(None)),
    )
    if exclude_id:
        query = query.filter(AbTest.id != exclude_id)
    other = query.order_by(AbTest.id).first()
    if other is None:
        return None
    if other.user_id != user.id:
        return "Для этого товара уже есть тест в другом аккаунте."
    if other.status in OPEN_STATUSES:
        return f"Для этого товара уже есть тест «{other.name}». Дождитесь его окончания или остановите его."
    return f"После теста «{other.name}» в карточку ещё ставится фото. Попробуйте через пару минут."


def _parse_start(value: Optional[str], now: datetime) -> datetime:
    value = (value or "").strip()
    if not value:
        return now
    try:
        start = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=400, detail="Не удалось прочитать дату запуска.")
    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    start = start.astimezone(timezone.utc)
    if start > now + MAX_START_AHEAD:
        raise HTTPException(status_code=400, detail="Запуск можно запланировать не дальше чем на 90 дней.")
    return max(start, now)


async def _read_photo(upload: UploadFile) -> Tuple[bytes, str, Optional[int], Optional[int]]:
    data = await upload.read(MAX_PHOTO_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Файл фото Б пустой.")
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=400, detail="Фото Б больше 10 МБ.")
    info = ab_stats.image_info(data)
    if info is None:
        raise HTTPException(status_code=400, detail="Фото Б должно быть в формате JPG, PNG или WebP.")
    mime, width, height = info
    if width and height and (width < MIN_WIDTH or height < MIN_HEIGHT):
        raise HTTPException(
            status_code=400,
            detail=f"Фото Б {width}×{height} px, а WB принимает от {MIN_WIDTH}×{MIN_HEIGHT} px.",
        )
    return data, mime, width or None, height or None


async def _read_thumb(upload: Optional[UploadFile]) -> Tuple[Optional[bytes], Optional[str]]:
    """Preview made in the browser. Optional: without it the full photo is shown."""
    if upload is None:
        return None, None
    data = await upload.read(MAX_THUMB_BYTES + 1)
    info = ab_stats.image_info(data) if data and len(data) <= MAX_THUMB_BYTES else None
    if info is None:
        return None, None
    return data, info[0]


# --- Serializers ---------------------------------------------------------------------


def _photo(photo: Optional[AbTestPhoto]) -> Optional[Dict]:
    if photo is None:
        return None
    url = f"/ab-tests/photos/{photo.key}"
    return {
        "url": url,
        "thumb_url": f"{url}?size=thumb",
        "width": photo.width,
        "height": photo.height,
        "saved": bool(photo.size),
    }


MAX_CAMPAIGNS = 100


def _clean_campaigns(raw: Any) -> Optional[List[Dict]]:
    """Validate the campaigns a seller picked: [{"id": 123, "name": "..."}]. None means all."""
    if raw is None:
        return None
    if not isinstance(raw, list) or not raw:
        raise HTTPException(status_code=400, detail="Выберите хотя бы одну рекламную кампанию.")
    if len(raw) > MAX_CAMPAIGNS:
        raise HTTPException(status_code=400, detail=f"Можно выбрать до {MAX_CAMPAIGNS} кампаний.")
    result: Dict[int, Dict] = {}
    for item in raw:
        try:
            campaign_id = int(item["id"])
        except (KeyError, TypeError, ValueError):
            raise HTTPException(status_code=400, detail="Кампании указаны неверно.")
        if campaign_id <= 0:
            raise HTTPException(status_code=400, detail="Кампании указаны неверно.")
        name = item.get("name") if isinstance(item.get("name"), str) else ""
        result[campaign_id] = {"id": campaign_id, "name": name.strip()[:200]}
    return list(result.values())


def _actions(test: AbTest, now: datetime) -> Dict[str, bool]:
    is_open = test.status in OPEN_STATUSES
    stopping = is_open and bool(test.stop_requested)
    starting = test.status == "scheduled" and _is_due(test, now)
    return {
        "stop": is_open and not stopping,
        "start": (test.status == "scheduled" and not starting and not stopping)
        or (test.status in ("stopped", "error") and not test.pending_photo),
        "edit_schedule": test.status == "scheduled" and not starting and not stopping,
        "extend": test.status == "running" and not stopping,
        "edit_campaigns": (is_open and not stopping) or test.status in ("stopped", "error"),
        "apply": test.status in DONE_STATUSES and bool(test.photo_in_card),
        "archive": test.status in DONE_STATUSES,
        "delete": not (test.status == "running" or starting or stopping or test.pending_photo),
    }


def _summary(test: AbTest, now: datetime) -> Dict:
    totals = ab_stats.normalize_pair(test.totals)
    started = normalize_dt(test.started_at)
    ends = normalize_dt(test.ends_at)
    progress = None
    if test.status == "running" and started and ends and ends > started:
        progress = max(0.0, min(1.0, (now - started) / (ends - started)))
    is_open = test.status in OPEN_STATUSES
    return {
        "id": test.id,
        "name": test.name,
        "nm_id": test.nm_id,
        "vendor_code": test.vendor_code,
        "product_name": test.product_name,
        "note": test.note,
        "status": test.status,
        "stopping": is_open and bool(test.stop_requested),
        "starting": test.status == "scheduled" and _is_due(test, now),
        "archived": bool(test.archived),
        "error": test.error,
        "duration_days": test.duration_days,
        "max_views": test.max_views,
        "rotation_minutes": test.rotation_minutes,
        "apply_winner": bool(test.apply_winner),
        "campaigns": test.campaigns if isinstance(test.campaigns, list) else None,
        "created_at": _iso(test.created_at),
        "start_at": _iso(test.start_at),
        "started_at": _iso(test.started_at),
        "ends_at": _iso(test.ends_at),
        "finished_at": _iso(test.finished_at),
        "next_switch_at": _iso(test.next_switch_at) if test.status == "running" else None,
        "current_variant": test.current_variant,
        "photo_in_card": test.photo_in_card,
        "pending_photo": test.pending_photo,
        "photo_error": test.photo_error,
        "photos": {"a": _photo(test.photo_a), "b": _photo(test.photo_b)},
        "totals": totals,
        "verdict": ab_stats.verdict(totals["a"], totals["b"]),
        "progress": progress,
        "actions": _actions(test, now),
        "wb_url": f"https://www.wildberries.ru/catalog/{test.nm_id}/detail.aspx",
    }


def _details(db: Session, test: AbTest, now: datetime) -> Dict:
    data = _summary(test, now)
    totals = data["totals"]
    data["metrics"] = ab_stats.build_metrics(totals["a"], totals["b"])
    cycles = db.query(AbTestCycle).filter(AbTestCycle.test_id == test.id)
    data["cycles_total"] = cycles.count()
    data["cycles"] = [
        {
            "id": c.id,
            "variant": c.variant,
            "started_at": _iso(c.started_at),
            "ended_at": _iso(c.ended_at),
            "views": c.views,
            "clicks": c.clicks,
            "atbs": c.atbs,
            "orders": c.orders,
            "spend": c.spend,
        }
        for c in cycles.order_by(AbTestCycle.id.desc()).limit(CYCLES_LIMIT).all()
    ]
    data["campaign_ids"] = [
        int(part) for part in (test.active_campaign_ids or "").split(",") if part.strip().isdigit()
    ]
    return data


def _access_status(db: Session, user: User) -> Dict:
    settings = db.query(AbTestSettings).filter(AbTestSettings.user_id == user.id).first()
    token, source, info = resolve_user_token(db, user)
    return {
        "ready": token is not None,
        "source": source or info.get("source"),
        "own_token": bool(settings and (settings.wb_api_token or "").strip()),
        "content": bool(info.get("content")),
        "promotion": bool(info.get("promotion")),
        "read_only": bool(info.get("read_only")),
        "expired": bool(info.get("expired")),
        "expires_at": info.get("expires_at"),
        "cabinet": user.cabinet or "wb",
    }


# --- Token -------------------------------------------------------------------------


class AccessIn(BaseModel):
    token: str = ""


@router.get("/access")
def get_access(db: Session = Depends(database.get_db), user: User = Depends(get_current_user)):
    return _access_status(db, user)


@router.put("/access")
async def save_access(
    body: AccessIn,
    db: Session = Depends(database.get_db),
    user: User = Depends(check_active_spam_subscription),
):
    token = body.token.strip()
    if len(token) > 4096:
        raise HTTPException(status_code=400, detail="Токен слишком длинный: скопируйте только сам токен.")
    settings = db.query(AbTestSettings).filter(AbTestSettings.user_id == user.id).first()
    if token:
        if is_ozon_token(token):
            raise HTTPException(status_code=400, detail="Это ключ Ozon. А/Б-тесты работают с кабинетом Wildberries.")
        info = token_info(token)
        if not info["valid"]:
            raise HTTPException(
                status_code=400,
                detail="Это не похоже на токен WB API. Скопируйте его целиком в кабинете WB: Настройки → Доступ к API.",
            )
        missing = [label for key, label in (("content", "«Контент»"), ("promotion", "«Продвижение»")) if not info[key]]
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"У токена нет доступа {' и '.join(missing)}. Создайте токен с обеими категориями.",
            )
        if info["read_only"]:
            raise HTTPException(
                status_code=400,
                detail="Токен только для чтения. Чтобы менять фото, нужен доступ «Чтение и запись».",
            )
        if info["expired"]:
            raise HTTPException(status_code=400, detail="Срок действия токена истёк. Создайте новый в кабинете WB.")
        try:
            async with WBAbClient(token) as wb:
                await wb.ping()
        except WBApiError as exc:
            raise _wb_error(exc)

    if settings is None:
        settings = AbTestSettings(user_id=user.id)
        db.add(settings)
    settings.wb_api_token = token or None
    db.commit()
    _clear_products_cache(user.id)
    return _access_status(db, user)


# --- Products ------------------------------------------------------------------------


@router.get("/products")
async def search_products(
    q: str = "",
    db: Session = Depends(database.get_db),
    user: User = Depends(check_active_spam_subscription),
):
    token = _require_token(db, user)
    q = q.strip()[:100]
    key = (user.id, q.lower())
    cached = _products_cache.get(key)
    if cached and cached[0] > time.monotonic():
        return cached[1]
    try:
        async with WBAbClient(token) as wb:
            cards = await wb.search_cards(q, limit=30)
    except WBApiError as exc:
        raise _wb_error(exc)
    if len(_products_cache) > 1000:
        _products_cache.clear()
    _products_cache[key] = (time.monotonic() + PRODUCTS_TTL, cards)
    return cards


@router.get("/products/{nm_id}")
async def product_details(
    nm_id: int,
    db: Session = Depends(database.get_db),
    user: User = Depends(check_active_spam_subscription),
):
    token = _require_token(db, user)
    campaigns: List[Dict] = []
    campaigns_error = None
    try:
        async with WBAbClient(token) as wb:
            card = await wb.get_card(nm_id)
            if card is not None:
                try:
                    campaigns = await wb.campaigns_for_nm(nm_id)
                except WBApiError as exc:
                    campaigns_error = str(exc)
    except WBApiError as exc:
        raise _wb_error(exc)
    if card is None:
        raise HTTPException(status_code=404, detail="Товар не найден в вашем кабинете WB.")
    return {
        "card": card,
        "campaigns": [{**c, "active": c["status"] == ACTIVE_CAMPAIGN} for c in campaigns],
        "campaigns_error": campaigns_error,
        "blocked": _blocking_test(db, user, nm_id),
    }


# --- Photos (public: <img> cannot send a token, the key is random) -----------------------


@router.get("/photos/{key}")
def get_photo(key: str, size: str = "full", db: Session = Depends(database.get_db)):
    if not key.isalnum() or len(key) > 64:
        raise HTTPException(status_code=404)
    query = db.query(AbTestPhoto).filter(AbTestPhoto.key == key)
    if size == "thumb":
        photo = query.options(undefer(AbTestPhoto.thumb)).first()
        if photo is None:
            raise HTTPException(status_code=404)
        if photo.thumb:
            return Response(photo.thumb, media_type=photo.thumb_mime or "image/jpeg", headers=PHOTO_CACHE)
        if not photo.size and photo.thumb_url:
            # Photo A before the test starts: the card's current photo.
            return RedirectResponse(photo.thumb_url, status_code=302, headers={"Cache-Control": "no-store"})
    photo = query.options(undefer(AbTestPhoto.data)).first()
    if photo is None:
        raise HTTPException(status_code=404)
    if photo.data:
        return Response(photo.data, media_type=photo.mime or "image/jpeg", headers=PHOTO_CACHE)
    if photo.source_url:
        return RedirectResponse(photo.source_url, status_code=302, headers={"Cache-Control": "no-store"})
    raise HTTPException(status_code=404)


# --- Tests -----------------------------------------------------------------------------


@router.get("/")
def list_tests(db: Session = Depends(database.get_db), user: User = Depends(get_current_user)):
    tests = (
        db.query(AbTest)
        .options(joinedload(AbTest.photo_a), joinedload(AbTest.photo_b))
        .filter(AbTest.user_id == user.id)
        .order_by(AbTest.id.desc())
        .all()
    )
    now = _now()
    return [_summary(test, now) for test in tests]


@router.post("/")
async def create_test(
    nm_id: int = Form(...),
    name: str = Form(""),
    note: str = Form(""),
    duration_days: int = Form(7),
    max_views: int = Form(0),
    rotation_minutes: int = Form(30),
    apply_winner: bool = Form(True),
    start_at: str = Form(""),
    campaigns: str = Form(""),
    photo_b: UploadFile = File(...),
    photo_b_thumb: Optional[UploadFile] = File(None),
    db: Session = Depends(database.get_db),
    user: User = Depends(check_active_spam_subscription),
):
    now = _now()
    if not MIN_DAYS <= duration_days <= MAX_DAYS:
        raise HTTPException(status_code=400, detail=f"Длительность теста — от {MIN_DAYS} до {MAX_DAYS} дней.")
    if rotation_minutes not in ROTATIONS:
        raise HTTPException(status_code=400, detail="Фото можно менять раз в 30, 60 или 120 минут.")
    if not 0 <= max_views <= MAX_VIEWS:
        raise HTTPException(status_code=400, detail="Лимит показов указан неверно.")
    start = _parse_start(start_at, now)
    picked = None
    if campaigns.strip():
        try:
            picked = _clean_campaigns(json.loads(campaigns))
        except ValueError:
            raise HTTPException(status_code=400, detail="Кампании указаны неверно.")
    data, mime, width, height = await _read_photo(photo_b)
    thumb, thumb_mime = await _read_thumb(photo_b_thumb)

    reason = _blocking_test(db, user, nm_id)
    if reason:
        raise HTTPException(status_code=409, detail=reason)
    open_count = (
        db.query(AbTest).filter(AbTest.user_id == user.id, AbTest.status.in_(OPEN_STATUSES)).count()
    )
    if open_count >= MAX_OPEN_TESTS:
        raise HTTPException(
            status_code=400,
            detail=f"Одновременно можно вести до {MAX_OPEN_TESTS} тестов. Дождитесь окончания одного из них.",
        )

    token = _require_token(db, user)
    try:
        async with WBAbClient(token) as wb:
            card = await wb.get_card(nm_id)
    except WBApiError as exc:
        raise _wb_error(exc)
    if card is None:
        raise HTTPException(status_code=404, detail="Товар не найден в вашем кабинете WB.")
    if not card.get("photo"):
        raise HTTPException(status_code=400, detail="В карточке нет фото: фото А берётся из карточки.")

    photo_a = AbTestPhoto(
        user_id=user.id,
        source_url=card["photo"]["big"],
        thumb_url=card["photo"]["thumb"],
    )
    photo_b_row = AbTestPhoto(
        user_id=user.id,
        mime=mime,
        width=width,
        height=height,
        size=len(data),
        data=data,
        thumb=thumb,
        thumb_mime=thumb_mime,
    )
    db.add_all([photo_a, photo_b_row])
    db.flush()

    test = AbTest(
        user_id=user.id,
        name=name.strip()[:120] or f"Главное фото {card['vendor_code'] or nm_id}",
        nm_id=nm_id,
        vendor_code=card["vendor_code"] or None,
        product_name=card["title"] or None,
        note=note.strip()[:2000] or None,
        status="scheduled",
        duration_days=duration_days,
        max_views=max_views,
        rotation_minutes=rotation_minutes,
        apply_winner=apply_winner,
        photo_a_id=photo_a.id,
        photo_b_id=photo_b_row.id,
        start_at=start,
        campaigns=picked,
    )
    db.add(test)
    db.commit()
    return _details(db, _get_test(db, user, test.id), now)


@router.get("/{test_id}")
def get_test(test_id: int, db: Session = Depends(database.get_db), user: User = Depends(get_current_user)):
    return _details(db, _get_test(db, user, test_id), _now())


class TestPatch(BaseModel):
    name: Optional[str] = None
    note: Optional[str] = None
    archived: Optional[bool] = None
    apply_winner: Optional[bool] = None
    start_at: Optional[str] = None
    duration_days: Optional[int] = None
    # A list picks campaigns; an explicit null goes back to every campaign with the product.
    campaigns: Optional[List[Dict[str, Any]]] = None


@router.patch("/{test_id}")
def update_test(
    test_id: int,
    body: TestPatch,
    db: Session = Depends(database.get_db),
    user: User = Depends(get_current_user),
):
    test = _get_test(db, user, test_id)
    now = _now()
    actions = _actions(test, now)

    if body.name is not None:
        name = body.name.strip()[:120]
        if not name:
            raise HTTPException(status_code=400, detail="Укажите название теста.")
        test.name = name
    if body.note is not None:
        test.note = body.note.strip()[:2000] or None
    if body.apply_winner is not None:
        test.apply_winner = body.apply_winner
    if body.archived is not None:
        if body.archived and not actions["archive"]:
            raise HTTPException(status_code=400, detail="В архив можно убрать только завершённый или остановленный тест.")
        test.archived = body.archived
    if body.start_at is not None:
        if not actions["edit_schedule"]:
            raise HTTPException(status_code=400, detail="Дату можно поменять только у запланированного теста.")
        test.start_at = _parse_start(body.start_at, now)
        test.next_switch_at = None
    if body.duration_days is not None:
        days = body.duration_days
        if not MIN_DAYS <= days <= MAX_DAYS:
            raise HTTPException(status_code=400, detail=f"Длительность теста — от {MIN_DAYS} до {MAX_DAYS} дней.")
        if actions["extend"]:
            ends_at = normalize_dt(test.started_at) + timedelta(days=days)
            if ends_at <= now:
                raise HTTPException(
                    status_code=400,
                    detail="Тест уже идёт дольше. Выберите большую длительность или остановите тест.",
                )
            test.ends_at = ends_at
        elif not actions["edit_schedule"]:
            raise HTTPException(status_code=400, detail="Длительность можно поменять, пока тест не закончился.")
        test.duration_days = days
    if "campaigns" in body.model_fields_set:
        if not actions["edit_campaigns"]:
            raise HTTPException(status_code=400, detail="Кампании можно поменять, пока тест не закончился.")
        test.campaigns = _clean_campaigns(body.campaigns)

    db.commit()
    return _details(db, _get_test(db, user, test_id), now)


@router.post("/{test_id}/stop")
def stop_test(test_id: int, db: Session = Depends(database.get_db), user: User = Depends(get_current_user)):
    test = _get_test(db, user, test_id)
    now = _now()
    if test.status == "scheduled" and not _is_due(test, now):
        # The runner has not touched the card yet, so the test can stop right here.
        test.status = "stopped"
        test.finished_at = now
        test.next_switch_at = None
    elif test.status in OPEN_STATUSES:
        test.stop_requested = True
    else:
        raise HTTPException(status_code=400, detail="Тест уже не идёт.")
    db.commit()
    return _details(db, _get_test(db, user, test_id), now)


@router.post("/{test_id}/start")
def start_test(
    test_id: int,
    db: Session = Depends(database.get_db),
    user: User = Depends(check_active_spam_subscription),
):
    """Start a scheduled test now, or run a stopped or failed test again."""
    test = _get_test(db, user, test_id)
    now = _now()
    if test.pending_photo:
        raise HTTPException(
            status_code=409,
            detail="В карточку ещё ставится фото после теста. Попробуйте через пару минут.",
        )
    if not _actions(test, now)["start"]:
        raise HTTPException(status_code=400, detail="Этот тест сейчас нельзя запустить.")
    _require_token(db, user)

    if test.status in ("stopped", "error"):
        reason = _blocking_test(db, user, test.nm_id, exclude_id=test.id)
        if reason:
            raise HTTPException(status_code=409, detail=reason)
        db.query(AbTestCycle).filter(AbTestCycle.test_id == test.id).delete(synchronize_session=False)
        test.status = "scheduled"
        test.archived = False
        test.error = None
        test.started_at = None
        test.ends_at = None
        test.finished_at = None
        test.current_variant = None
        test.last_switch_at = None
        test.active_campaign_ids = None
        test.stats_snapshot = None
        test.totals = None
        test.photo_error = None
    test.stop_requested = False
    test.failures = 0
    test.start_at = now
    test.next_switch_at = None
    db.commit()
    return _details(db, _get_test(db, user, test_id), now)


class ApplyIn(BaseModel):
    variant: Literal["a", "b"]


@router.post("/{test_id}/apply")
def apply_photo(
    test_id: int,
    body: ApplyIn,
    db: Session = Depends(database.get_db),
    user: User = Depends(check_active_spam_subscription),
):
    """Put photo A or B into the card after the test (done by the runner within a minute)."""
    test = _get_test(db, user, test_id)
    now = _now()
    if not _actions(test, now)["apply"]:
        raise HTTPException(status_code=400, detail="Фото можно выбрать после окончания теста.")
    photo = test.photo_a if body.variant == "a" else test.photo_b
    if photo is None or not photo.size:
        raise HTTPException(status_code=400, detail="Это фото не сохранено.")
    _require_token(db, user)
    reason = _blocking_test(db, user, test.nm_id, exclude_id=test.id)
    if reason:
        raise HTTPException(status_code=409, detail=reason)

    if test.pending_photo and body.variant == test.photo_in_card:
        test.pending_photo = None  # keep the photo that is already in the card
    else:
        test.pending_photo = body.variant
    test.photo_error = None
    test.failures = 0
    test.next_switch_at = None
    db.commit()
    return _details(db, _get_test(db, user, test_id), now)


@router.delete("/{test_id}")
def delete_test(test_id: int, db: Session = Depends(database.get_db), user: User = Depends(get_current_user)):
    test = _get_test(db, user, test_id)
    if not _actions(test, _now())["delete"]:
        raise HTTPException(
            status_code=409,
            detail="Сначала остановите тест и дождитесь, пока в карточку вернётся фото.",
        )
    photo_ids = [pid for pid in (test.photo_a_id, test.photo_b_id) if pid]
    db.query(AbTestCycle).filter(AbTestCycle.test_id == test.id).delete(synchronize_session=False)
    db.delete(test)
    db.flush()
    if photo_ids:
        db.query(AbTestPhoto).filter(AbTestPhoto.id.in_(photo_ids)).delete(synchronize_session=False)
    db.commit()
    return {"ok": True}
