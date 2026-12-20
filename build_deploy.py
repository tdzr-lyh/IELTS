from __future__ import annotations

import json
import os
import shutil
import zipfile
from pathlib import Path

from build_phrase_audio import verify_phrase_audio
from build_recording_audio import verify_recording_audio
from build_pronunciation_audio import verify_pronunciation_audio


ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
ARCHIVE = ROOT / "双考航线-静态部署包.zip"

FILES = [
    "index.html",
    "404.html",
    "styles.css",
    "app.js",
    "listening-data.js",
    "phrase-audio.js",
    "pronunciation-audio.js",
    "pronunciation-player.js",
    "recording-audio.js",
    "recording-player.js",
    "manifest.webmanifest",
    "service-worker.js",
    "cloud-config.js",
    "_headers",
    ".nojekyll",
]
DIRECTORIES = ["icons", "media", "vendor"]


def ensure_inside_root(path: Path) -> None:
    resolved = path.resolve()
    if resolved != ROOT and ROOT not in resolved.parents:
        raise RuntimeError(f"Refusing to modify a path outside the project: {resolved}")


def main() -> None:
    print(f"Verified phrase recordings: {verify_phrase_audio()}")
    print(f"Verified vocabulary pronunciations: {verify_pronunciation_audio()}")
    print(f"Verified optimized dictation recordings: {verify_recording_audio()}")
    ensure_inside_root(DIST)
    ensure_inside_root(ARCHIVE)

    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True)

    for relative in FILES:
        source = ROOT / relative
        if not source.exists():
            raise FileNotFoundError(source)
        shutil.copy2(source, DIST / relative)

    for relative in DIRECTORIES:
        source = ROOT / relative
        shutil.copytree(source, DIST / relative)

    speaking = ROOT / "ielts-speaking-studio" / "site"
    shutil.copytree(speaking, DIST / "speaking", ignore=shutil.ignore_patterns("*.pdf"))

    supabase_url = os.environ.get("SUPABASE_URL", "").strip()
    supabase_anon_key = os.environ.get("SUPABASE_ANON_KEY", "").strip()
    if supabase_url and supabase_anon_key:
        cloud_config = (
            "// Generated during deployment from GitHub repository variables.\n"
            "window.LISTENING_CLOUD = {\n"
            '  provider: "supabase",\n'
            f"  url: {json.dumps(supabase_url)},\n"
            f"  anonKey: {json.dumps(supabase_anon_key)},\n"
            "};\n"
        )
        (DIST / "cloud-config.js").write_text(cloud_config, encoding="utf-8")

    if ARCHIVE.exists():
        ARCHIVE.unlink()
    with zipfile.ZipFile(ARCHIVE, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in DIST.rglob("*"):
            if path.is_file():
                archive.write(path, path.relative_to(DIST))

    print(f"Built: {DIST}")
    print(f"Archive: {ARCHIVE}")


if __name__ == "__main__":
    main()
