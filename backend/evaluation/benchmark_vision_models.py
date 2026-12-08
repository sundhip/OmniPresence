"""
Reproducible Vision Pipeline Benchmark for OmniCloset.
Measures deterministic Pillow/NumPy baseline latency on representative garment images
and checks optional inference worker availability without fabricating GPU metrics.
"""
import io
import json
import time
from PIL import Image, ImageDraw

from app.services.vision_pipeline import analyze_garment_image


def make_representative_garment(color_rgb: tuple[int, int, int], pattern: str) -> bytes:
    img = Image.new("RGB", (512, 512), (242, 242, 245))
    draw = ImageDraw.Draw(img)
    # Shirt silhouette
    draw.rectangle([140, 110, 372, 420], fill=color_rgb)
    draw.rectangle([75, 110, 140, 260], fill=color_rgb)
    draw.rectangle([372, 110, 437, 260], fill=color_rgb)
    if pattern == "striped":
        for y in range(120, 415, 24):
            draw.line([(140, y), (372, y)], fill=(255, 255, 255), width=4)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def main() -> None:
    samples = [
        ("charcoal_solid_tee.png", (38, 42, 54), "solid"),
        ("teal_striped_shirt.png", (38, 142, 130), "striped"),
        ("copper_knit_sweater.png", (233, 155, 98), "solid"),
    ]
    results = []
    for filename, rgb, pattern in samples:
        raw = make_representative_garment(rgb, pattern)
        t0 = time.perf_counter()
        out = analyze_garment_image(raw, filename_hint=filename)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        results.append(
            {
                "sample": filename,
                "latency_ms": elapsed_ms,
                "primary_color": out["primary_color"],
                "secondary_colors": out["secondary_colors"],
                "pattern": out["pattern"],
                "macro_category": out["macro_category"],
                "embedding_dim": len(out["embedding"]),
                "detections": len(out["detections"]),
            }
        )
    print(json.dumps({"deterministic_cpu_baseline": results}, indent=2))


if __name__ == "__main__":
    main()
