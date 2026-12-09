import io
import math
from typing import Any, Dict, List, Tuple
import numpy as np
from PIL import Image

NAMED_COLORS: List[Tuple[str, Tuple[int, int, int]]] = [
    ("Black", (22, 24, 30)),
    ("Charcoal", (54, 58, 70)),
    ("White", (242, 243, 248)),
    ("Cream", (232, 224, 206)),
    ("Navy", (30, 48, 86)),
    ("Cobalt", (66, 117, 217)),
    ("Teal", (38, 142, 130)),
    ("Olive", (120, 128, 92)),
    ("Copper", (233, 155, 98)),
    ("Burgundy", (122, 42, 54)),
    ("Violet", (114, 101, 232)),
    ("Grey", (135, 140, 152)),
]

CATEGORY_KEYWORDS = {
    "Outerwear": ("jacket", "coat", "blazer", "parka", "overshirt", "trench"),
    "Bottoms": ("trouser", "pant", "jean", "chino", "short", "skirt"),
    "Shoes": ("shoe", "sneaker", "boot", "loafer", "heel", "sandal", "oxford"),
    "Accessories": ("belt", "tie", "bag", "cap", "hat", "scarf", "watch"),
    "Dresses": ("dress", "gown", "jumpsuit"),
    "Tops": ("shirt", "tee", "t-shirt", "polo", "sweater", "hoodie", "knit", "top", "blouse"),
}


def _nearest_color_name(rgb: Tuple[int, int, int]) -> str:
    best_name = "Charcoal"
    best_dist = float("inf")
    for name, ref in NAMED_COLORS:
        d = (rgb[0] - ref[0]) ** 2 + (rgb[1] - ref[1]) ** 2 + (rgb[2] - ref[2]) ** 2
        if d < best_dist:
            best_dist = d
            best_name = name
    return best_name


def _infer_category(hint: str) -> Tuple[str, str, float]:
    lower = hint.lower()
    for macro, kws in CATEGORY_KEYWORDS.items():
        for kw in kws:
            if kw in lower:
                return macro, kw.title(), 0.82
    return "Tops", "Garment", 0.45


def cosine_similarity(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return round(dot / (na * nb), 4)


def build_deterministic_embedding(
    rgb_hist: List[float], macro_category: str, primary_color: str
) -> List[float]:
    """Produces a deterministic 512-d unit vector from color histogram + semantic tags."""
    vec = [0.0] * 512
    for i, v in enumerate(rgb_hist[:64]):
        vec[i] = float(v)
    cat_idx = abs(hash(macro_category)) % 128 + 64
    col_idx = abs(hash(primary_color)) % 128 + 192
    vec[cat_idx] = 1.0
    vec[col_idx] = 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [round(x / norm, 6) for x in vec]


def analyze_garment_image(raw_bytes: bytes, filename_hint: str = "") -> Dict[str, Any]:
    """
    Deterministic computer vision pipeline:
    1. Decode & normalize image
    2. Foreground bounding-box detection & simple background mask
    3. Dominant & secondary color extraction
    4. Pattern edge-variance heuristic
    5. Category & material estimation with explicit uncertainty
    6. 512-d visual embedding vector
    """
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
    thumb = img.resize((128, 128))
    arr = np.asarray(thumb, dtype=np.float32)

    # Estimate background from border pixels and compute foreground mask
    border = np.concatenate(
        [arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]], axis=0
    )
    bg_rgb = np.median(border, axis=0)
    dist = np.linalg.norm(arr[:, :, :3] - bg_rgb, axis=2)
    fg_mask = dist > 26.0

    if np.any(fg_mask):
        ys, xs = np.where(fg_mask)
        y0, y1 = int(ys.min()), int(ys.max())
        x0, x1 = int(xs.min()), int(xs.max())
        fg_pixels = arr[fg_mask][:, :3]
    else:
        y0, x0, y1, x1 = 12, 12, 116, 116
        fg_pixels = arr[:, :, :3].reshape(-1, 3)

    bbox_norm = [
        round(x0 / 128.0, 3),
        round(y0 / 128.0, 3),
        round((x1 - x0) / 128.0, 3),
        round((y1 - y0) / 128.0, 3),
    ]

    # Background-removed RGBA PNG
    orig_w, orig_h = img.size
    mask_img = Image.fromarray((fg_mask.astype(np.uint8) * 255), mode="L").resize(
        (orig_w, orig_h)
    )
    processed = img.copy()
    processed.putalpha(mask_img)
    out_buf = io.BytesIO()
    processed.save(out_buf, format="PNG")
    processed_png_bytes = out_buf.getvalue()

    # Dominant & secondary colors via quantized foreground palette
    mean_rgb = tuple(int(c) for c in np.mean(fg_pixels, axis=0))
    p25_rgb = tuple(int(c) for c in np.percentile(fg_pixels, 25, axis=0))
    p75_rgb = tuple(int(c) for c in np.percentile(fg_pixels, 75, axis=0))
    primary_color = _nearest_color_name(mean_rgb)
    secondary = []
    for cand in (_nearest_color_name(p25_rgb), _nearest_color_name(p75_rgb)):
        if cand != primary_color and cand not in secondary:
            secondary.append(cand)

    # Pattern heuristic based on foreground luminance std-dev
    lum = 0.299 * fg_pixels[:, 0] + 0.587 * fg_pixels[:, 1] + 0.114 * fg_pixels[:, 2]
    lum_std = float(np.std(lum))
    pattern = "Patterned / Textured" if lum_std > 36.0 else "Solid"

    macro_category, subcategory, cat_conf = _infer_category(filename_hint)

    # Color histogram (64 bins)
    hist_r, _ = np.histogram(fg_pixels[:, 0], bins=16, range=(0, 256), density=True)
    hist_g, _ = np.histogram(fg_pixels[:, 1], bins=16, range=(0, 256), density=True)
    hist_b, _ = np.histogram(fg_pixels[:, 2], bins=16, range=(0, 256), density=True)
    hist_vec = list(hist_r) + list(hist_g) + list(hist_b) + [0.0] * 16

    embedding = build_deterministic_embedding(hist_vec, macro_category, primary_color)

    return {
        "macro_category": macro_category,
        "subcategory": subcategory,
        "category_confidence": cat_conf,
        "primary_color": primary_color,
        "secondary_colors": secondary,
        "primary_hex": "#{:02x}{:02x}{:02x}".format(*mean_rgb),
        "pattern": pattern,
        "material": "Unverified (Requires user confirmation)",
        "material_confidence": 0.25,
        "attributes_verified": False,
        "detections": [
            {
                "label": macro_category,
                "confidence": cat_conf,
                "bbox_norm": bbox_norm,
                "mask_coverage_pct": round(float(np.mean(fg_mask) * 100), 1),
            }
        ],
        "embedding": embedding,
        "processed_png_bytes": processed_png_bytes,
    }
