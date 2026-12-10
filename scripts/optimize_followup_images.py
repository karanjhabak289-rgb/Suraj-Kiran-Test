#!/usr/bin/env python3
"""Second-pass, high-fidelity optimization for three existing WebP assets.

The first-pass WebP files remain in the repository as backups. The new
-v2 files are used by the site only after successful size checks.
"""
from pathlib import Path
import re
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
TARGETS = [
    # (current WebP source, new WebP output, max dimensions, format strategy)
    ("Logo.webp", "Logo-v2.webp", (512, 512), "lossless-logo"),
    ("green-tea.webp", "green-tea-v2.webp", (1400, 1400), "photo"),
    ("chamomile-flower.webp", "chamomile-flower-v2.webp", (1400, 1400), "photo"),
]
TEXT_SUFFIXES = {".html", ".js", ".css", ".json"}
REFERENCE_MAP = {source: output for source, output, _, _ in TARGETS}

def kb(value: int) -> str:
    return f"{value / 1024:.1f} KB"

def optimize(source_path: Path, output_path: Path, max_size: tuple[int, int], strategy: str):
    source_bytes = source_path.stat().st_size
    with Image.open(source_path) as opened:
        image = ImageOps.exif_transpose(opened)
        original_dimensions = image.size
        has_alpha = "A" in image.getbands() or "transparency" in image.info
        image = image.convert("RGBA" if has_alpha else "RGB")
        image.thumbnail(max_size, Image.Resampling.LANCZOS)
        icc_profile = opened.info.get("icc_profile")

        temp = output_path.with_suffix(".webp.tmp")
        options = {
            "format": "WEBP",
            "method": 6,
            "icc_profile": icc_profile,
        }
        if strategy == "lossless-logo":
            # A resized lossless logo preserves its transparent background
            # and clean edges while removing pixels unnecessary at 48px display.
            options.update({"lossless": True, "quality": 100})
        else:
            # High-quality lossy WebP for photographic product imagery.
            options.update({"lossless": False, "quality": 82})
        image.save(temp, **options)

        result_bytes = temp.stat().st_size
        if result_bytes >= source_bytes:
            temp.unlink(missing_ok=True)
            raise RuntimeError(
                f"{source_path.name}: second-pass output was not smaller "
                f"({kb(source_bytes)} -> {kb(result_bytes)}); original retained"
            )
        temp.replace(output_path)
        return source_bytes, result_bytes, original_dimensions, image.size, has_alpha

def update_references():
    changed_files = []
    counts = {old: 0 for old in REFERENCE_MAP}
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
            found = updated.count(old)
            if found:
                counts[old] += found
                updated = updated.replace(old, new)
        if path.suffix.lower() == ".html" and "app.js?v=" in updated:
            updated = re.sub(
                r"app\.js\?v=(\d+)",
                lambda match: "app.js?v=" + str(int(match.group(1)) + 1),
                updated,
            )
        if updated != original:
            path.write_text(updated, encoding="utf-8")
            changed_files.append(str(path.relative_to(ROOT)))

    missing = [old for old, count in counts.items() if count == 0]
    if missing:
        raise RuntimeError("No active site reference found for: " + ", ".join(missing))
    return changed_files, counts

def main():
    results = []
    for source_name, output_name, dimensions, strategy in TARGETS:
        source = ROOT / source_name
        output = ROOT / output_name
        if not source.is_file():
            raise FileNotFoundError(source)
        before, after, old_dim, new_dim, has_alpha = optimize(
            source, output, dimensions, strategy
        )
        results.append((source_name, output_name, before, after, old_dim, new_dim, has_alpha))

    changed_files, counts = update_references()
    for source, output, before, after, old_dim, new_dim, alpha in results:
        saved = 100 * (before - after) / before
        print(
            f"{source} -> {output}: {kb(before)} -> {kb(after)} "
            f"({saved:.1f}% smaller); {old_dim[0]}x{old_dim[1]} -> "
            f"{new_dim[0]}x{new_dim[1]}; transparency={'yes' if alpha else 'no'}"
        )
    print("Updated site references:", counts)
    print("Changed text files:", ", ".join(changed_files))

if __name__ == "__main__":
    main()
