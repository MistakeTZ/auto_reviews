"""Numbers for A/B tests of the main photo.

Pure functions only: totals per photo, rate metrics, a two-proportion z-test
for "Достоверность" and the verdict shown in the list ("Победитель",
"Победитель не выявлен", "Не стат. значимый результат").
"""

import math
import struct
from typing import Dict, Iterable, List, Optional, Tuple

VARIANTS = ("a", "b")
COUNT_KEYS = ("views", "clicks", "atbs", "orders", "spend")

# A rate difference counts as real when the confidence reaches this level.
CONFIDENCE_LEVEL = 0.95
# Below these numbers a confidence value would be noise, so none is shown.
MIN_TRIALS = 30
MIN_SUCCESSES = 10

# key, numerator, denominator
RATE_METRICS: Tuple[Tuple[str, str, str], ...] = (
    ("ctr", "clicks", "views"),
    ("cart_rate", "atbs", "clicks"),
    ("order_rate", "orders", "clicks"),
)
COUNT_METRICS = ("views", "clicks", "atbs", "orders", "spend")


def empty_totals() -> Dict:
    return {
        "views": 0,
        "clicks": 0,
        "atbs": 0,
        "orders": 0,
        "spend": 0.0,
        "seconds": 0,
        "cycles": 0,
    }


def normalize_totals(raw: Optional[Dict]) -> Dict:
    totals = empty_totals()
    if isinstance(raw, dict):
        for key in totals:
            value = raw.get(key)
            if isinstance(value, (int, float)):
                totals[key] = value
    return totals


def normalize_pair(raw: Optional[Dict]) -> Dict[str, Dict]:
    raw = raw if isinstance(raw, dict) else {}
    return {v: normalize_totals(raw.get(v)) for v in VARIANTS}


def combine_campaigns(stats: Dict, campaign_ids: Iterable[int], nm_id: int) -> Dict:
    """Per-date totals of one product summed over the given campaigns.

    `stats` is {campaign_id: {nm_id: {"2026-12-05": {...}}}} as returned by
    WBAbClient.campaign_stats_by_date.
    """
    combined: Dict[str, Dict] = {}
    for campaign_id in set(campaign_ids):
        for day, totals in ((stats.get(campaign_id) or {}).get(nm_id) or {}).items():
            bucket = combined.setdefault(day, {key: 0 for key in COUNT_KEYS})
            for key in COUNT_KEYS:
                bucket[key] += totals.get(key) or 0
    return combined


def snapshot_delta(previous: Optional[Dict], current: Dict) -> Tuple[Dict, Dict]:
    """Growth of cumulative per-date totals since the previous snapshot.

    `previous` and `current` map an MSK date ("2026-12-05") to cumulative ad
    totals for that date. Returns (delta, new_snapshot). Dates missing from
    `current` keep their previous values so they are never counted twice.
    """
    previous = previous if isinstance(previous, dict) else {}
    delta = {key: 0 for key in COUNT_KEYS}
    delta["spend"] = 0.0

    for day, totals in current.items():
        before = previous.get(day) or {}
        for key in COUNT_KEYS:
            grown = float(totals.get(key) or 0) - float(before.get(key) or 0)
            if grown > 0:
                delta[key] += grown

    for key in ("views", "clicks", "atbs", "orders"):
        delta[key] = int(round(delta[key]))
    delta["spend"] = round(delta["spend"], 2)

    merged = dict(previous)
    merged.update(current)
    # Keep the last few dates only: older ones are outside the query window.
    snapshot = {day: merged[day] for day in sorted(merged)[-4:]}
    return delta, snapshot


def add_cycle(totals: Dict, delta: Dict, seconds: float) -> Dict:
    result = normalize_totals(totals)
    for key in COUNT_KEYS:
        result[key] = result[key] + delta.get(key, 0)
    result["spend"] = round(float(result["spend"]), 2)
    result["seconds"] = int(result["seconds"] + max(0, seconds))
    result["cycles"] = int(result["cycles"] + 1)
    return result


def _rate(numerator: float, denominator: float) -> Optional[float]:
    if denominator <= 0:
        return None
    return numerator / denominator


def two_proportion_confidence(
    x1: float, n1: float, x2: float, n2: float
) -> Optional[float]:
    """1 − p-value of a two-sided two-proportion z-test, or None if too little data."""
    x1, x2 = min(x1, n1), min(x2, n2)
    if n1 < MIN_TRIALS or n2 < MIN_TRIALS or (x1 + x2) < MIN_SUCCESSES:
        return None
    pooled = (x1 + x2) / (n1 + n2)
    if pooled <= 0 or pooled >= 1:
        return None
    se = math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2))
    if se == 0:
        return None
    z = abs(x2 / n2 - x1 / n1) / se
    p_value = math.erfc(z / math.sqrt(2))
    return max(0.0, min(0.999, 1 - p_value))


def _relative_diff(a: Optional[float], b: Optional[float]) -> Optional[float]:
    if a is None or b is None or a == 0:
        return None
    return (b - a) / a


def build_metrics(a: Dict, b: Dict) -> List[Dict]:
    """Rows of the statistics table: rates first, then absolute numbers."""
    a, b = normalize_totals(a), normalize_totals(b)
    rows: List[Dict] = []

    for key, num, den in RATE_METRICS:
        rate_a = _rate(a[num], a[den])
        rate_b = _rate(b[num], b[den])
        confidence = two_proportion_confidence(a[num], a[den], b[num], b[den])
        significant = confidence is not None and confidence >= CONFIDENCE_LEVEL
        better = None
        if significant and rate_a is not None and rate_b is not None and rate_a != rate_b:
            better = "b" if rate_b > rate_a else "a"
        rows.append(
            {
                "key": key,
                "kind": "rate",
                "a": rate_a,
                "b": rate_b,
                "diff": _relative_diff(rate_a, rate_b),
                "confidence": confidence,
                "significant": significant,
                "better": better,
            }
        )

    for key in COUNT_METRICS:
        rows.append(
            {
                "key": key,
                "kind": "money" if key == "spend" else "count",
                "a": a[key],
                "b": b[key],
                "diff": _relative_diff(a[key], b[key]),
                "confidence": None,
                "significant": False,
                "better": None,
            }
        )

    cpc_a = _rate(a["spend"], a["clicks"])
    cpc_b = _rate(b["spend"], b["clicks"])
    rows.append(
        {
            "key": "cpc",
            "kind": "money",
            "a": cpc_a,
            "b": cpc_b,
            "diff": _relative_diff(cpc_a, cpc_b),
            "confidence": None,
            "significant": False,
            "better": None,
        }
    )
    return rows


def verdict(a: Dict, b: Dict) -> Dict:
    """Same three outcomes as WB's own tests, plus "no_data" before any views.

    - winner: every significantly different rate favours the same photo;
    - no_winner: significant rates disagree (some favour A, some B);
    - not_significant: nothing differs reliably (too little data or no effect).
    `leader` is the photo with the higher CTR so far, for interim display.
    """
    a, b = normalize_totals(a), normalize_totals(b)
    metrics = build_metrics(a, b)
    rates = [m for m in metrics if m["kind"] == "rate"]
    ctr = rates[0]

    leader = None
    if ctr["a"] is not None and ctr["b"] is not None and ctr["a"] != ctr["b"]:
        leader = "b" if ctr["b"] > ctr["a"] else "a"

    if a["views"] == 0 and b["views"] == 0:
        kind, winner = "no_data", None
    else:
        better = {m["better"] for m in rates if m["better"]}
        if not better:
            kind, winner = "not_significant", None
        elif len(better) == 1:
            kind, winner = "winner", better.pop()
        else:
            kind, winner = "no_winner", None

    return {
        "kind": kind,
        "winner": winner,
        "leader": leader,
        "ctr_confidence": ctr["confidence"],
        "ctr_diff": ctr["diff"],
    }


# --- Image header parsing (no Pillow on the servers) ---------------------------

_SOF_MARKERS = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}


def image_info(data: bytes) -> Optional[Tuple[str, int, int]]:
    """(mime, width, height) for JPEG, PNG and WebP; None for anything else.

    Width and height are 0 when the format is recognised but the size could
    not be read.
    """
    if not data or len(data) < 16:
        return None

    if data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR" and len(data) >= 24:
        width, height = struct.unpack(">II", data[16:24])
        return "image/png", width, height

    if data[:2] == b"\xff\xd8":
        i = 2
        size = len(data)
        while i + 9 < size:
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker == 0xFF:
                i += 1
                continue
            if marker in (0x01, 0xD8) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            if marker == 0xD9:
                break
            seg_len = struct.unpack(">H", data[i + 2 : i + 4])[0]
            if marker in _SOF_MARKERS:
                height, width = struct.unpack(">HH", data[i + 5 : i + 9])
                return "image/jpeg", width, height
            i += 2 + seg_len
        return "image/jpeg", 0, 0

    if data[:4] == b"RIFF" and data[8:12] == b"WEBP" and len(data) >= 30:
        chunk = data[12:16]
        if chunk == b"VP8 ":
            width, height = struct.unpack("<HH", data[26:30])
            return "image/webp", width & 0x3FFF, height & 0x3FFF
        if chunk == b"VP8L":
            b0, b1, b2, b3 = data[21], data[22], data[23], data[24]
            width = 1 + (((b1 & 0x3F) << 8) | b0)
            height = 1 + (((b3 & 0x0F) << 10) | (b2 << 2) | ((b1 & 0xC0) >> 6))
            return "image/webp", width, height
        if chunk == b"VP8X":
            width = 1 + int.from_bytes(data[24:27], "little")
            height = 1 + int.from_bytes(data[27:30], "little")
            return "image/webp", width, height
        return "image/webp", 0, 0

    return None
