"""What the HTML shell asks the browser to fetch before the bundle runs.

Without these hints the browser finds each chunk only after it has run the one
before it: app.js, then the shared chunks it imports, then the page, then the
language. Every step is a round trip to the server. The build manifest
(``vite.config.ts`` sets ``manifest: true``) lists every chunk's imports, so
the shell can name all of them at once.
"""

import json
import os
from functools import lru_cache

MANIFEST = os.path.join("app", ".vite", "manifest.json")
ENTRY = "src/main.tsx"

PAGE_SOURCES = {
    "welcome": "src/pages/Landing.tsx",
    "how-it-works": "src/pages/HowItWorks.tsx",
    "dashboard": "src/pages/Dashboard.tsx",
    "training": "src/pages/Training.tsx",
    "nutrition": "src/pages/Nutrition.tsx",
    "recovery": "src/pages/Recovery.tsx",
    "profile": "src/pages/Profile.tsx",
    "settings": "src/pages/Settings.tsx",
}

# English is inside the bundle; the other languages are chunks of their own.
LOCALE_SOURCES = {
    "uk": "src/i18n/uk.ts",
    "pl": "src/i18n/pl.ts",
    "ru": "src/i18n/ru.ts",
}

# Inter is split by alphabet. Latin covers digits and punctuation, so every page needs it.
FONT_SUFFIXES = {
    "en": ("inter-latin-opsz-normal.woff2",),
    "uk": ("inter-latin-opsz-normal.woff2", "inter-cyrillic-opsz-normal.woff2"),
    "ru": ("inter-latin-opsz-normal.woff2", "inter-cyrillic-opsz-normal.woff2"),
    "pl": ("inter-latin-opsz-normal.woff2", "inter-latin-ext-opsz-normal.woff2"),
}


@lru_cache(maxsize=4)
def _manifest(static_folder: str) -> dict:
    try:
        with open(os.path.join(static_folder, MANIFEST), encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {}


def _with_imports(manifest: dict, key: str, seen: dict) -> None:
    chunk = manifest.get(key)
    if not chunk or key in seen:
        return
    seen[key] = chunk["file"]
    for child in chunk.get("imports", ()):
        _with_imports(manifest, child, seen)


def shell_preloads(static_folder: str, page: str, locale: str) -> dict:
    """Paths under ``static/app/`` for ``modulepreload`` and font ``preload`` links."""
    manifest = _manifest(static_folder)
    if ENTRY not in manifest:
        return {"modules": [], "fonts": []}

    seen: dict = {}
    _with_imports(manifest, ENTRY, seen)
    for key in (PAGE_SOURCES.get(page), LOCALE_SOURCES.get(locale)):
        if key:
            _with_imports(manifest, key, seen)
    entry_file = seen.pop(ENTRY)
    modules = [f for f in seen.values() if f != entry_file]

    files = {chunk["file"] for chunk in manifest.values()}
    fonts = [
        f"assets/{name}"
        for name in FONT_SUFFIXES.get(locale, FONT_SUFFIXES["en"])
        if f"assets/{name}" in files
    ]
    return {"modules": modules, "fonts": fonts}
