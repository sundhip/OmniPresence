from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple
from app.models.wardrobe import WardrobeItem

DEFAULT_HEURISTIC_WEIGHTS: Dict[str, float] = {
    "color_compatibility": 0.20,
    "occasion_suitability": 0.20,
    "personal_preferences": 0.15,
    "weather_suitability": 0.15,
    "visual_compatibility": 0.15,
    "wear_rotation": 0.10,
    "comfort_preferences": 0.05,
}

NEUTRAL_COLORS = {"black", "white", "charcoal", "grey", "cream", "navy"}


def _color_pair_score(c1: str, c2: str) -> float:
    a, b = c1.lower(), c2.lower()
    if a == b:
        return 0.85
    if a in NEUTRAL_COLORS or b in NEUTRAL_COLORS:
        return 0.95
    complementary = {
        ("teal", "copper"),
        ("cobalt", "cream"),
        ("olive", "cream"),
        ("burgundy", "charcoal"),
        ("violet", "silver"),
    }
    if (a, b) in complementary or (b, a) in complementary:
        return 0.92
    return 0.72


@dataclass
class RankedCandidate:
    items: List[WardrobeItem]
    total_score: float
    breakdown: Dict[str, float]
    explanation: str


def generate_outfit_recommendations(
    eligible_items: List[WardrobeItem],
    occasion: str = "Casual",
    temp_c: float = 24.0,
    rain_expected: bool = False,
    locked_item_ids: Optional[List[str]] = None,
    preferred_style: Optional[str] = None,
    weights: Optional[Dict[str, float]] = None,
    limit: int = 3,
) -> List[RankedCandidate]:
    """
    Hybrid recommendation engine:
    1. Hard constraints: only eligible ('available', non-archived) owned items.
    2. Slot composition: Top + Bottom (+ Shoes + optional Outerwear if cool/rain).
    3. Heuristic scoring (initial heuristics, not scientifically validated).
    4. Diversity-aware ranking to avoid repetitive combinations.
    """
    w = dict(DEFAULT_HEURISTIC_WEIGHTS)
    if weights:
        for k, v in weights.items():
            if k in w and v >= 0:
                w[k] = float(v)
    w_sum = sum(w.values()) or 1.0
    w = {k: v / w_sum for k, v in w.items()}

    # Hard constraint: reject unavailable / archived items
    available = [
        it
        for it in eligible_items
        if it.availability_status == "available" and it.archived_at is None
    ]
    if not available:
        return []

    locked_set = set(locked_item_ids or [])
    locked_items = [it for it in available if it.id in locked_set]

    tops = [it for it in available if it.macro_category in ("Tops", "Dresses")]
    bottoms = [it for it in available if it.macro_category == "Bottoms"]
    shoes = [it for it in available if it.macro_category == "Shoes"]
    outers = [it for it in available if it.macro_category == "Outerwear"]

    # Respect locked slots
    for li in locked_items:
        if li.macro_category in ("Tops", "Dresses"):
            tops = [li]
        elif li.macro_category == "Bottoms":
            bottoms = [li]
        elif li.macro_category == "Shoes":
            shoes = [li]
        elif li.macro_category == "Outerwear":
            outers = [li]

    if not tops:
        return []

    bottom_choices: List[Optional[WardrobeItem]] = bottoms[:4] if bottoms else [None]
    shoe_choices: List[Optional[WardrobeItem]] = shoes[:3] if shoes else [None]
    need_layer = temp_c < 20.0 or rain_expected or any(
        li.macro_category == "Outerwear" for li in locked_items
    )
    outer_choices: List[Optional[WardrobeItem]] = (
        outers[:3] if (need_layer and outers) else [None]
    )

    raw_candidates: List[RankedCandidate] = []
    for top in tops[:5]:
        for bottom in bottom_choices:
            if top.macro_category == "Dresses" and bottom is not None:
                continue
            for shoe in shoe_choices:
                for outer in outer_choices:
                    combo = [x for x in (top, bottom, shoe, outer) if x is not None]
                    if len(combo) < 2 and len(available) >= 2:
                        continue

                    # 1. Color compatibility
                    color_scores = [
                        _color_pair_score(combo[i].primary_color, combo[j].primary_color)
                        for i in range(len(combo))
                        for j in range(i + 1, len(combo))
                    ]
                    color_s = sum(color_scores) / len(color_scores) if color_scores else 0.8

                    # 2. Occasion suitability
                    occ_matches = sum(
                        1
                        for it in combo
                        if occasion.lower() in [o.lower() for o in (it.occasions or [])]
                    )
                    occ_s = 0.65 + 0.35 * (occ_matches / len(combo))

                    # 3. Personal preferences
                    pref_s = 0.85 if (preferred_style and preferred_style.lower() in top.name.lower()) else 0.78

                    # 4. Weather suitability
                    weather_s = 0.92 if (not need_layer or outer is not None) else 0.60

                    # 5. Visual compatibility
                    vis_s = 0.82

                    # 6. Wear rotation (favor less-worn items)
                    avg_wear = sum(it.wear_count for it in combo) / len(combo)
                    rot_s = max(0.4, 1.0 - (avg_wear * 0.04))

                    # 7. Comfort preferences
                    comfort_s = 0.85

                    breakdown = {
                        "color_compatibility": round(color_s * 100, 1),
                        "occasion_suitability": round(occ_s * 100, 1),
                        "personal_preferences": round(pref_s * 100, 1),
                        "weather_suitability": round(weather_s * 100, 1),
                        "visual_compatibility": round(vis_s * 100, 1),
                        "wear_rotation": round(rot_s * 100, 1),
                        "comfort_preferences": round(comfort_s * 100, 1),
                    }
                    total = (
                        color_s * w["color_compatibility"]
                        + occ_s * w["occasion_suitability"]
                        + pref_s * w["personal_preferences"]
                        + weather_s * w["weather_suitability"]
                        + vis_s * w["visual_compatibility"]
                        + rot_s * w["wear_rotation"]
                        + comfort_s * w["comfort_preferences"]
                    )
                    names = ", ".join(it.name for it in combo)
                    expl = (
                        f"Selected {names} from your available wardrobe for {occasion} "
                        f"at {temp_c:.0f}°C. Color harmony {breakdown['color_compatibility']}% "
                        f"and rotation freshness {breakdown['wear_rotation']}%."
                    )
                    raw_candidates.append(
                        RankedCandidate(
                            items=combo,
                            total_score=round(total * 100, 1),
                            breakdown=breakdown,
                            explanation=expl,
                        )
                    )

    # Diversity-aware ranking
    raw_candidates.sort(key=lambda c: c.total_score, reverse=True)
    selected: List[RankedCandidate] = []
    used_ids: set[str] = set()

    for cand in raw_candidates:
        if len(selected) >= limit:
            break
        cand_ids = {it.id for it in cand.items}
        overlap = len(cand_ids & used_ids)
        if overlap <= 1 or len(raw_candidates) <= limit:
            selected.append(cand)
            used_ids |= cand_ids

    return selected


def build_capsule_wardrobe(
    eligible_items: List[WardrobeItem], max_items: int = 10
) -> Tuple[List[WardrobeItem], str]:
    available = [
        it
        for it in eligible_items
        if it.availability_status == "available" and it.archived_at is None
    ]
    # Prioritize versatile neutrals and staples
    scored = sorted(
        available,
        key=lambda it: (
            1 if it.primary_color.lower() in NEUTRAL_COLORS else 0,
            1 if it.is_favorite else 0,
            it.wear_count,
        ),
        reverse=True,
    )
    chosen = scored[:max_items]
    note = f"Capsule built from {len(chosen)} versatile available garments."
    return chosen, note
