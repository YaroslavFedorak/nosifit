"""Every catalogue exercise and every sport of the onboarding has its pictogram."""

import json
import re
from pathlib import Path

from backend.app.utils.profile_options import SPORTS

ROOT = Path(__file__).resolve().parents[3]
ICONS = ROOT / "frontend" / "src" / "design" / "icons"
CATALOGUE = ROOT / "backend" / "app" / "training" / "data" / "exercises"


def _keys(path):
    """The keys of the exported icon table: `"slug": ...` or `slug: ...` at line start."""
    text = path.read_text(encoding="utf-8")
    return set(re.findall(r'^\s{2}"?([a-z0-9-]+)"?:\s', text, re.M))


def _catalogue_slugs():
    slugs = set()
    for path in CATALOGUE.glob("*.json"):
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else data.get("exercises", [])
        slugs.update(item["slug"] for item in items)
    return slugs


def test_every_catalogue_exercise_has_an_icon():
    slugs = _catalogue_slugs()
    assert len(slugs) > 150
    missing = slugs - _keys(ICONS / "exercises.ts")
    assert not missing, f"exercises without an icon: {sorted(missing)}"


def test_every_sport_has_an_icon_and_matches_the_interface():
    assert set(SPORTS) <= _keys(ICONS / "sports.ts")
    plan = (ROOT / "frontend" / "src" / "features" / "onboarding" / "plan.ts").read_text(encoding="utf-8")
    groups = re.search(r"SPORT_GROUPS = \[(.*?)\] as const;", plan, re.S).group(1)
    assert re.findall(r'"([a-z]+)"', re.sub(r'tone: "[a-z]+"', "", groups)) == list(SPORTS)
