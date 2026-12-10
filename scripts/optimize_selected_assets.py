#!/usr/bin/env python3
"""Create smaller WebP copies of the three approved website images.

Original PNG files are intentionally retained. Website references are changed
only after each WebP is verified to be smaller than its source.
"""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
TARGETS = [
    ("Logo.png", "Logo.webp", "logo"),
    ("green tea.png", "green-tea.webp", "photo"),
    ("leaves.png", "leaves.webp", "photo"),
]
TEXT_SUFFIXES = {".html", ".js", ".css"}
REFERENCE_MAP = {
    "Logo.png": "Logo.webp",
    "green tea.png": "green-tea.webp",
    "leaves.png": "leaves.webp",
}

def format_bytes(value):
    return f"{value / 1024:.1f} KB"

def compress(source_path: Path, output_path: Path, kind: str) -> tuple[int, int]:
    with Image.open(source_path) as opened:
        image = ImageOps.exif_transpose(opened)
        has_alpha = "A" in image.getbands() or "transparency" in image.info
        image = image.convert("RGBA" if has_alpha else "RGB")
        icc_profile = opened.info.get("icc_profile")

        # Keep the logo lossless when that still produces a smaller file.
        qualities = [100, 98, 96, 94, 92, 90] if kind == "logo" else [90, 88, 86, 84, 82]
        source_size = source_path.stat().st_size
        best = None

        for quality in qualities:
            lossless = kind == "logo" and quality == 100
            temp_path = output_path.with_suffix(".webp.tmp")
            save_args = {
                "format": "WEBP",
                "method": 6,
                "quality": quality,
                "lossless": lossless,
            }
            if icc_profile:
                save_args["icc_profile"] = icc_profile
            image.save(temp_path, **save_args)
            candidate_size = temp_path.stat().st_size
            if best is None or candidate_size < best[0]:
                if best and best[1].exists():
                    best[1].unlink()
                best = (candidate_size, temp_path)
            else:
                temp_path.unlink(missing_ok=True)
            if candidate_size < source_size and (kind != "logo" or lossless or quality >= 94):
                # Prefer a high-fidelity result once it is materially smaller.
                break

        if best is None or best[0] >= source_size:
            if best:
                best[1].unlink(missing_ok=True)
            raise RuntimeError(f"{source_path.name}: no smaller WebP output was produced")

        best[1].replace(output_path)
        return source_size, output_path.stat().st_size

def update_references():
    changed_files = []
    replaced_counts = {name: 0 for name in REFERENCE_MAP}
    for path in ROOT.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        if ".git" in path.parts or ".github" in path.parts or "scripts" in path.parts:
            continue
        try:
            original = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        updated = original
        for old, new in REFERENCE_MAP.items():
            count = updated.count(old)
            if count:
                replaced_counts[old] += count
                updated = updated.replace(old, new)
        if updated != original:
            path.write_text(updated, encoding="utf-8")
            changed_files.append(str(path.relative_to(ROOT)))

    missing = [name for name, count in replaced_counts.items() if count == 0]
    if missing:
        raise RuntimeError("No website reference found for: " + ", ".join(missing))
    return changed_files, replaced_counts

def main():
    results = []
    for source_name, output_name, kind in TARGETS:
        source = ROOT / source_name
        output = ROOT / output_name
        if not source.is_file():
            raise FileNotFoundError(source)
        before, after = compress(source, output, kind)
        saved = 100 * (before - after) / before
        results.append((source_name, output_name, before, after, saved))

    changed_files, counts = update_references()
    for source, output, before, after, saved in results:
        print(f"{source} -> {output}: {format_bytes(before)} -> {format_bytes(after)} ({saved:.1f}% smaller)")
    print("Updated website references:", counts)
    print("Changed text files:", ", ".join(changed_files))

if __name__ == "__main__":
    main()
