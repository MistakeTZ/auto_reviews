"""Wildberries API calls needed by A/B tests of the main photo.

Same endpoints the WB_Analytics bot used:
- content-api: card list (search, main photo) and /content/v3/media/file
  (replace photo #1 of a card);
- advert-api: campaigns containing a product and /adv/v3/fullstats
  (views, clicks, carts, orders per product and day).
"""

import base64
import json
import logging
from datetime import date, datetime, timezone
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

import httpx

logger = logging.getLogger("wb_ab_api")

CONTENT_API = "https://content-api.wildberries.ru"
ADVERT_API = "https://advert-api.wildberries.ru"

# Bits of the "s" claim of a WB token (same map as WB_Analytics check_token).
SCOPE_BITS = {"content": 1, "analytics": 2, "promotion": 6, "chat": 9}
READ_ONLY_BIT = 30

ACTIVE_CAMPAIGN = 9
PAUSED_CAMPAIGN = 11

STATS_KEYS = (("views", "views"), ("clicks", "clicks"), ("atbs", "atbs"), ("orders", "orders"), ("sum", "spend"))


class WBApiError(Exception):
    def __init__(self, message: str, status: Optional[int] = None, retryable: bool = False):
        super().__init__(message)
        self.status = status
        self.retryable = retryable


def is_ozon_token(token: Optional[str]) -> bool:
    token = (token or "").strip()
    return ":" in token and "." not in token


def token_info(token: Optional[str]) -> Dict:
    """Decode a WB token without verifying it: access scopes, read-only flag, expiry."""
    info = {
        "valid": False,
        "content": False,
        "promotion": False,
        "analytics": False,
        "chat": False,
        "read_only": False,
        "expired": False,
        "expires_at": None,
    }
    token = (token or "").strip()
    parts = token.split(".")
    if len(parts) != 3:
        return info
    try:
        payload = json.loads(base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)))
    except Exception:
        return info
    if not isinstance(payload, dict):
        return info

    scopes = int(payload.get("s") or 0)
    info["valid"] = True
    for name, bit in SCOPE_BITS.items():
        info[name] = bool(scopes & (1 << bit))
    info["read_only"] = bool(scopes & (1 << READ_ONLY_BIT))
    exp = payload.get("exp")
    if exp:
        try:
            expires_at = datetime.fromtimestamp(int(exp), tz=timezone.utc)
            info["expires_at"] = expires_at.isoformat()
            info["expired"] = expires_at <= datetime.now(timezone.utc)
        except (TypeError, ValueError, OverflowError):
            pass
    return info


def token_fits(info: Dict) -> bool:
    return bool(
        info.get("valid")
        and info.get("content")
        and info.get("promotion")
        and not info.get("read_only")
        and not info.get("expired")
    )


def pick_token(candidates: Iterable[Tuple[str, Optional[str]]]) -> Tuple[Optional[str], Optional[str], Dict]:
    """First (source, token) that can change photos and read ad stats.

    Returns (token, source, info). When none fits, token/source are None and
    info describes the first non-empty candidate so the UI can say what is missing.
    """
    first_info: Optional[Dict] = None
    for source, token in candidates:
        token = (token or "").strip()
        if not token or is_ozon_token(token):
            continue
        info = token_info(token)
        info["source"] = source
        if token_fits(info):
            return token, source, info
        if first_info is None:
            first_info = info
    return None, None, first_info or token_info(None)


def resolve_user_token(db, user) -> Tuple[Optional[str], Optional[str], Dict]:
    """Token for A/B tests: the dedicated one, else the chat token, else reAnswer's."""
    from database.models import AbTestSettings

    settings = db.query(AbTestSettings).filter(AbTestSettings.user_id == user.id).first()
    return pick_token(
        [
            ("ab", settings.wb_api_token if settings else None),
            ("chat", user.wb_chat_api_token),
            ("reanswer", user.wb_api_token),
        ]
    )


def _chunks(items: Sequence, size: int) -> List[Sequence]:
    return [items[i : i + size] for i in range(0, len(items), size)]


def card_summary(card: Dict) -> Dict:
    photos = card.get("photos") if isinstance(card.get("photos"), list) else []
    first = photos[0] if photos and isinstance(photos[0], dict) else None
    photo = None
    if first:
        big = first.get("big") or first.get("c516x688") or first.get("hq")
        photo = {
            # Highest quality WB keeps; used to put the original photo back.
            "original": first.get("hq") or big,
            "big": big,
            "medium": first.get("c516x688") or big,
            "thumb": first.get("c246x328") or first.get("tm") or first.get("square") or big,
        }
    nm_id = card.get("nmID") or card.get("nmId")
    return {
        "nm_id": int(nm_id) if nm_id is not None else None,
        "vendor_code": card.get("vendorCode") or "",
        "title": card.get("title") or (f"Товар {nm_id}" if nm_id else ""),
        "brand": card.get("brand") or "",
        "subject": card.get("subjectName") or "",
        "photo": photo,
        "photos_count": len(photos),
        "has_video": bool(card.get("video")),
    }


class WBAbClient:
    def __init__(self, token: str, timeout: float = 30.0):
        self.token = (token or "").strip()
        self._client = httpx.AsyncClient(timeout=timeout)

    async def __aenter__(self) -> "WBAbClient":
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        await self._client.aclose()

    async def _request(self, method: str, url: str, *, headers: Optional[Dict] = None, **kwargs) -> httpx.Response:
        merged = {"Authorization": self.token}
        if headers:
            merged.update(headers)
        try:
            response = await self._client.request(method, url, headers=merged, **kwargs)
        except httpx.HTTPError as exc:
            raise WBApiError(f"Нет связи с Wildberries: {exc.__class__.__name__}", retryable=True) from exc

        code = response.status_code
        if code < 400:
            return response
        text = response.text[:300]
        logger.warning("[wb-ab] %s %s -> %s %s", method, url, code, text)
        if code == 401:
            raise WBApiError("Wildberries не принял токен: он отозван или устарел.", code)
        if code == 403:
            raise WBApiError("У токена нет доступа к этому разделу WB API.", code)
        if code == 429:
            raise WBApiError("Wildberries ограничил частоту запросов, повторим позже.", code, retryable=True)
        if code >= 500:
            raise WBApiError(f"Wildberries временно недоступен (ошибка {code}).", code, retryable=True)
        raise WBApiError(f"Wildberries вернул ошибку {code}: {text}", code)

    @staticmethod
    def _json(response: httpx.Response):
        if not response.content:
            return None
        try:
            return response.json()
        except ValueError:
            return None

    # --- Content -----------------------------------------------------------------

    async def search_cards(self, text: str = "", limit: int = 30) -> List[Dict]:
        flt: Dict = {"withPhoto": -1}
        if text:
            flt["textSearch"] = text
        payload = {"settings": {"cursor": {"limit": max(1, min(limit, 100))}, "filter": flt}}
        response = await self._request("POST", f"{CONTENT_API}/content/v2/get/cards/list", json=payload)
        body = self._json(response) or {}
        cards = body.get("cards") if isinstance(body, dict) else None
        return [card_summary(c) for c in (cards or []) if isinstance(c, dict)]

    async def get_card(self, nm_id: int) -> Optional[Dict]:
        for card in await self.search_cards(str(nm_id), limit=20):
            if card["nm_id"] == int(nm_id):
                return card
        return None

    async def upload_main_photo(self, nm_id: int, data: bytes, mime: Optional[str]) -> None:
        """Replace photo #1 of the card."""
        mime = mime or "image/jpeg"
        ext = {"image/png": "png", "image/webp": "webp"}.get(mime, "jpg")
        response = await self._request(
            "POST",
            f"{CONTENT_API}/content/v3/media/file",
            headers={"X-Nm-Id": str(nm_id), "X-Photo-Number": "1"},
            files={"uploadfile": (f"photo.{ext}", data, mime)},
            timeout=90.0,
        )
        body = self._json(response)
        if isinstance(body, dict) and body.get("error"):
            details = body.get("errorText") or body.get("additionalErrors") or "без описания"
            raise WBApiError(f"Wildberries не принял фото: {details}", response.status_code)

    async def download(self, url: str) -> Tuple[bytes, Optional[str]]:
        """Public CDN file (no token is sent)."""
        try:
            response = await self._client.get(url, follow_redirects=True, timeout=60.0)
        except httpx.HTTPError as exc:
            raise WBApiError(f"Не удалось скачать фото из карточки: {exc.__class__.__name__}", retryable=True) from exc
        if response.status_code != 200 or not response.content:
            raise WBApiError(
                f"Не удалось скачать фото из карточки (ответ {response.status_code}).",
                response.status_code,
                retryable=response.status_code >= 500,
            )
        mime = (response.headers.get("content-type") or "").split(";")[0].strip() or None
        return response.content, mime

    async def ping(self) -> None:
        """Cheap calls that fail with 401/403 when the token lacks Content or Promotion access."""
        await self.search_cards(limit=1)
        await self._request("GET", f"{ADVERT_API}/adv/v1/promotion/count")

    # --- Promotion -------------------------------------------------------------------

    async def campaigns_for_nm(self, nm_id: int) -> List[Dict]:
        """Active and paused campaigns that advertise this product."""
        response = await self._request("GET", f"{ADVERT_API}/adv/v1/promotion/count")
        body = self._json(response)
        groups = body.get("adverts") if isinstance(body, dict) else None
        statuses: Dict[int, int] = {}
        for group in groups or []:
            if not isinstance(group, dict):
                continue
            status = group.get("status")
            if status not in (ACTIVE_CAMPAIGN, PAUSED_CAMPAIGN):
                continue
            for advert in group.get("advert_list") or []:
                advert_id = advert.get("advertId")
                if advert_id:
                    statuses[int(advert_id)] = status

        found: List[Dict] = []
        for chunk in _chunks(list(statuses), 50):
            response = await self._request(
                "GET",
                f"{ADVERT_API}/api/advert/v2/adverts",
                params={"ids": ",".join(map(str, chunk))},
            )
            body = self._json(response) or {}
            adverts = body.get("adverts") if isinstance(body, dict) else body
            for advert in adverts or []:
                if not isinstance(advert, dict):
                    continue
                nms = advert.get("nm_settings") or []
                if not any(str(nm.get("nm_id")) == str(nm_id) for nm in nms if isinstance(nm, dict)):
                    continue
                advert_id = int(advert.get("id") or advert.get("advertId") or 0)
                settings = advert.get("settings") or {}
                found.append(
                    {
                        "id": advert_id,
                        "name": (settings.get("name") or "").strip() or f"Кампания {advert_id}",
                        "status": advert.get("status") or statuses.get(advert_id),
                    }
                )
        found.sort(key=lambda c: (c["status"] != ACTIVE_CAMPAIGN, c["id"]))
        return found

    async def campaign_stats_by_date(
        self, campaign_ids: Sequence[int], date_from: date, date_to: date
    ) -> Dict[int, Dict[int, Dict[str, Dict]]]:
        """Cumulative ad totals per campaign, product and day:
        {campaign_id: {nm_id: {"2026-12-05": {...}}}}."""
        result: Dict[int, Dict[int, Dict[str, Dict]]] = {}
        for chunk in _chunks(list(campaign_ids), 50):
            response = await self._request(
                "GET",
                f"{ADVERT_API}/adv/v3/fullstats",
                params={
                    "ids": ",".join(map(str, chunk)),
                    "beginDate": date_from.isoformat(),
                    "endDate": date_to.isoformat(),
                },
            )
            body = self._json(response)
            for advert in body if isinstance(body, list) else []:
                try:
                    advert_id = int(advert.get("advertId") or 0)
                except (TypeError, ValueError):
                    continue
                per_nm = result.setdefault(advert_id, {})
                for day in advert.get("days") or []:
                    day_key = str(day.get("date") or "")[:10]
                    if not day_key:
                        continue
                    for app in day.get("apps") or []:
                        for nm in app.get("nms") or []:
                            try:
                                nm_id = int(nm.get("nmId") or 0)
                            except (TypeError, ValueError):
                                continue
                            bucket = per_nm.setdefault(nm_id, {}).setdefault(
                                day_key, {"views": 0, "clicks": 0, "atbs": 0, "orders": 0, "spend": 0.0}
                            )
                            for src, dst in STATS_KEYS:
                                value = nm.get(src) or 0
                                if isinstance(value, (int, float)):
                                    bucket[dst] += value
        return result
