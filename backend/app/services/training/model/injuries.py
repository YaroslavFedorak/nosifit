"""Which exercises a sore body area rules out of a generated plan.

The user picks body areas, not diagnoses, so the rules are deliberately broad:
an exercise is left out when it loads the area directly (its primary muscles),
when its movement pattern puts the joint under load or impact, or when its
name marks a known hard case (overhead work for a shoulder, dips for an
elbow). Mobility work is never excluded. This is a heuristic, not medical
advice: the plan only avoids the obvious strain.
"""

from typing import FrozenSet, Iterable, Tuple

from .records import ExerciseInfo

AREAS = ("neck", "shoulder", "elbow", "wrist", "lower_back", "hip", "knee", "ankle")

LOADED = ("external", "machine", "cable")

_RULES = {
    "neck": {
        "muscles": {"neck", "traps"},
        "words": ("overhead", "shrug", "neck", "handstand", "headstand"),
    },
    "shoulder": {
        "muscles": {"shoulders", "chest"},
        "patterns": {"push"},
        "words": ("overhead", "pull-up", "pull-ups", "chin-up", "chin-ups", "dip", "dips", "handstand", "snatch", "jerk", "muscle-up", "pullover",
                  "pulldown", "dead-hang", "renegade"),
    },
    "elbow": {
        "muscles": {"biceps", "triceps", "forearms"},
        "patterns": {"push", "pull"},
        "words": ("dip", "dips", "skull"),
    },
    "wrist": {
        "muscles": {"forearms"},
        "patterns": {"push"},
        "words": ("burpee", "burpees", "handstand", "mountain-climber", "mountain-climbers", "bear-crawl", "wrist"),
    },
    "lower_back": {
        "muscles": {"lower-back"},
        "loaded_patterns": {"hinge", "squat", "lunge", "carry", "rotation"},
        "words": ("deadlift", "good-morning", "swing", "back-extension", "superman", "bent-over", "pendlay",
                  "barbell-row", "t-bar-row"),
    },
    "hip": {
        "muscles": {"adductors", "hip-flexors"},
        "patterns": {"lunge", "jump"},
        "loaded_patterns": {"squat", "hinge"},
    },
    "knee": {
        "muscles": {"quads"},
        "patterns": {"squat", "lunge", "jump", "locomotion"},
        "words": ("jump", "step-up", "step-ups", "pistol", "sprint", "burpee", "burpees"),
    },
    "ankle": {
        "muscles": {"calves"},
        "patterns": {"jump", "locomotion", "lunge"},
        "words": ("jump", "skip", "hop", "sprint", "calf", "burpee", "burpees"),
    },
}


def clean_areas(values: Iterable) -> FrozenSet[str]:
    """Known areas only; free-text injuries from older forms are ignored."""
    found = set()
    for value in values or ():
        key = str(value).strip().lower().replace(" ", "_").replace("-", "_")
        if key in AREAS:
            found.add(key)
    return frozenset(found)


def _named(tokens: Tuple[str, ...], word: str) -> bool:
    # Whole words of the slug only, so "hop" does not match "chop".
    parts = tuple(word.split("-"))
    size = len(parts)
    return any(tokens[i:i + size] == parts for i in range(len(tokens) - size + 1))


def strains(exercise: ExerciseInfo, areas: Iterable[str]) -> bool:
    if exercise.movement_pattern == "mobility":
        return False
    tokens = tuple(exercise.slug.lower().split("-"))
    for area in areas:
        rule = _RULES.get(area)
        if rule is None:
            continue
        if exercise.primary & rule.get("muscles", set()):
            return True
        if exercise.movement_pattern in rule.get("patterns", set()):
            return True
        if exercise.load_type in LOADED and exercise.movement_pattern in rule.get("loaded_patterns", set()):
            return True
        if any(_named(tokens, word) for word in rule.get("words", ())):
            return True
    return False
