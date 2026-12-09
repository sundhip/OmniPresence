import io
from PIL import Image, ImageDraw


def render_tryon_approximation(person_bytes: bytes, garment_names: list[str]) -> bytes:
    """
    Produces a deterministic visual approximation preview when no licensed
    commercial VTON GPU worker is configured.
    Explicitly marked as visual approximation — never guarantees physical fit.
    """
    base = Image.open(io.BytesIO(person_bytes)).convert("RGBA")
    base.thumbnail((640, 640))
    overlay = Image.new("RGBA", base.size, (17, 19, 27, 0))
    draw = ImageDraw.Draw(overlay)

    w, h = base.size
    # Subtle studio garment overlay band
    draw.rounded_rectangle(
        [int(w * 0.22), int(h * 0.34), int(w * 0.78), int(h * 0.72)],
        radius=18,
        fill=(114, 101, 232, 72),
        outline=(201, 196, 231, 180),
        width=2,
    )
    label = " + ".join(garment_names[:3]) or "Selected Outfit"
    draw.text((int(w * 0.26), int(h * 0.38)), f"Try-On Approx: {label[:32]}", fill=(244, 243, 250, 230))
    draw.text((int(w * 0.26), int(h * 0.44)), "Visual approximation only", fill=(233, 155, 98, 230))

    combined = Image.alpha_composite(base, overlay).convert("RGB")
    buf = io.BytesIO()
    combined.save(buf, format="PNG")
    return buf.getvalue()
