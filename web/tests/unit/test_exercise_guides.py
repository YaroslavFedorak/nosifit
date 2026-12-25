"""Every catalogue exercise can be shown: a moving demo, technique cues in
four languages, and the same muscles as the catalogue names."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "frontend" / "src"
GUIDES = SRC / "features" / "training" / "guides"
CATALOGUE = ROOT / "backend" / "app" / "training" / "data" / "exercises"
LANGUAGES = ("en", "uk", "pl", "ru")


def _catalogue():
    exercises = {}
    for path in CATALOGUE.glob("*.json"):
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data if isinstance(data, list) else data.get("exercises", [])
        exercises.update((item["slug"], item) for item in items)
    return exercises


def _demos():
    """slug -> how it is built (repeat, loop, hold or a shared movement)."""
    text = (SRC / "design" / "motion" / "demos.ts").read_text(encoding="utf-8")
    table = text.split("export const DEMOS", 1)[1]
    return dict(re.findall(r'^  "?([a-z0-9-]+)"?: \{? ?(?:\.\.\.)?(\w+)\(', table, re.M))


def _guides():
    """slug -> (muscles, steps, mistakes)"""
    text = (GUIDES / "index.ts").read_text(encoding="utf-8")
    rows = re.findall(r'^  "?([a-z0-9-]+)"?: g\("([^"]*)", \[(.*?)\], \[(.*?)\]\),$', text, re.M)
    return {slug: (m.split(), re.findall(r'"(\w+)"', s), re.findall(r'"(\w+)"', x)) for slug, m, s, x in rows}


def _cues(language):
    text = (GUIDES / f"cues-{language}.ts").read_text(encoding="utf-8")
    return dict(re.findall(r'^  (\w+): "(.*)",$', text, re.M))


def test_every_exercise_has_a_demo_and_a_guide():
    slugs = set(_catalogue())
    assert len(slugs) > 150
    assert set(_demos()) == slugs
    assert set(_guides()) == slugs


def test_guides_name_the_catalogue_muscles():
    guides = _guides()
    wrong = {slug: guides[slug][0] for slug, item in _catalogue().items() if guides[slug][0] != item["muscles_primary"]}
    assert not wrong


def test_guides_are_short_and_mistakes_are_mistakes():
    for slug, (_, steps, mistakes) in _guides().items():
        assert 3 <= len(steps) <= 4, slug
        assert len(mistakes) == 2, slug
        assert len(set(steps + mistakes)) == len(steps + mistakes), slug
        assert all(re.match(r"x[A-Z]", cue) for cue in mistakes), slug
        assert not any(re.match(r"x[A-Z]", cue) for cue in steps), slug


def test_cues_exist_in_every_language_and_none_is_left_over():
    used = {cue for _, steps, mistakes in _guides().values() for cue in steps + mistakes}
    for language in LANGUAGES:
        assert set(_cues(language)) == used, language


def test_cues_keep_the_house_style():
    """One short line without dashes, exclamation marks or a full stop."""
    for language in LANGUAGES:
        for cue, text in _cues(language).items():
            assert text == text.strip() and text[0].isupper(), (language, cue)
            assert not re.search(r"[—–;!]|\s-\s|\.$", text), (language, cue, text)
            assert len(text.split()) <= 13, (language, cue, text)
