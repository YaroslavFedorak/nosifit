from types import SimpleNamespace

import pytest

from backend.app.training.exercises.catalog import load_exercise_catalog
from backend.app.training.exercises.prescription import (
    build_entry,
    default_entry,
    format_entry,
    measurement_type_of,
    performed_values,
    session_update_fields,
)
from backend.app.training.models.training_day import TrainingDay


@pytest.fixture(scope="module")
def exercises():
    return {
        item["slug"]: SimpleNamespace(id=item["slug"], **item)
        for item in load_exercise_catalog()
    }


def test_push_up_is_prescribed_in_reps(exercises):
    push_up = exercises["push-ups"]

    entry = build_entry(push_up, sets=3, reps=12)

    assert entry["measurement_type"] == "reps"
    assert entry["reps"] == 12
    assert entry["duration_sec"] is None
    assert format_entry(entry) == "3 × 12"


def test_push_up_default_prescription_uses_rep_range(exercises):
    entry = default_entry(exercises["push-ups"])

    assert entry == {"sets": 3, "reps": "8-20", "duration_sec": None, "per_side": False}


def test_plank_is_prescribed_in_seconds(exercises):
    plank = exercises["plank"]

    entry = build_entry(plank, sets=3, duration_sec=45)

    assert entry["measurement_type"] == "duration"
    assert entry["duration_sec"] == 45
    assert entry["reps"] is None
    assert format_entry(entry) == "3 × 45 sec"
    assert default_entry(plank) == {
        "sets": 3,
        "reps": None,
        "duration_sec": 55,
        "per_side": False,
    }


def test_measurement_type_comes_from_data_not_names():
    # A made-up exercise named like a plank but declared as reps must be
    # treated as reps; nothing keys off names or slugs.
    fake = SimpleNamespace(
        slug="plank-to-push-up",
        name="Plank to Push-Up",
        measurement_type="reps",
        movement_pattern="push",
        load_type="bodyweight",
        bodyweight_ratio=0.6,
        difficulty=2,
        risk_level=1,
        equipment=["bodyweight"],
        max_additional_load_kg=None,
        prescription={"sets": 3, "reps_min": 6, "reps_max": 12},
    )

    assert measurement_type_of(fake) == "reps"


def test_performed_values_keep_measurements_apart(exercises):
    row = SimpleNamespace(
        sets_done=2,
        reps_done="12",
        duration_sec_done=30,
        load_done=0,
    )

    assert performed_values(row, exercises["dead-hang"]) == {
        "measurement_type": "duration",
        "sets": 2,
        "reps": None,
        "duration_sec": 30,
        "load": 0.0,
    }
    assert performed_values(row, exercises["push-ups"])["duration_sec"] is None
    assert performed_values(row, exercises["push-ups"])["reps"] == 12


def test_session_payload_mapping(exercises):
    plank_fields = session_update_fields(
        exercises["plank"], {"sets": 3, "duration_sec": 45, "load": 0}
    )
    push_fields = session_update_fields(
        exercises["push-ups"], {"sets": 3, "reps": 12, "duration_sec": 45}
    )

    # Values sent without per-set entries clear stored sets, which would no
    # longer match them (set_entries, PR #23).
    assert plank_fields == {
        "sets_done": 3,
        "load_done": 0,
        "duration_sec_done": 45,
        "reps_done": None,
        "set_entries": None,
    }
    assert push_fields == {
        "sets_done": 3,
        "reps_done": "12",
        "duration_sec_done": None,
        "set_entries": None,
    }


def test_reps_are_never_read_as_seconds(exercises):
    fields = session_update_fields(exercises["wall-sit"], {"sets": 3, "reps": "60"})

    assert "duration_sec_done" not in fields
    assert "reps_done" not in fields


def test_seconds_are_never_read_as_reps(exercises):
    fields = session_update_fields(
        exercises["push-ups"], {"sets": 3, "duration_sec": 45}
    )

    assert "reps_done" not in fields
    assert "duration_sec_done" not in fields


def test_per_side_is_kept_in_prescriptions(exercises):
    lunge = build_entry(exercises["bulgarian-split-squat"], sets=3, reps=10)
    side_plank = build_entry(exercises["side-plank"], sets=3, duration_sec=30)
    push_up = build_entry(exercises["push-ups"], sets=3, reps=10)

    assert lunge["per_side"] is True
    assert side_plank["per_side"] is True
    assert push_up["per_side"] is False
    assert format_entry(lunge) == "3 × 10 / side"
    assert format_entry(side_plank) == "3 × 30 sec / side"
    assert format_entry(push_up) == "3 × 10"
    assert default_entry(exercises["side-plank"])["per_side"] is True


def test_mixed_training_day_serializes(exercises):
    day = TrainingDay(day_name="mon", name="Mixed")
    day.add_exercise(exercises["push-ups"], sets=3, reps=12)
    day.add_exercise(exercises["plank"], sets=3, duration_sec=45)
    day.add_exercise(exercises["barbell-back-squat"], sets=3, reps=10, load=60)
    day.add_exercise(exercises["dead-hang"], sets=2, duration_sec=30)

    serialized = day.to_dict()["exercises"]

    assert [format_entry(item) for item in serialized] == [
        "3 × 12",
        "3 × 45 sec",
        "3 × 10",
        "2 × 30 sec",
    ]
    assert serialized[1]["reps"] is None
    assert serialized[3]["reps"] is None
    assert serialized[0]["duration_sec"] is None
    assert serialized[2]["load"] == 60.0
