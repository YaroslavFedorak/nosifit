"""The equipment a user owns and the body areas to spare, edited together.

Equipment is stored as rows of ``te_user_equipment`` pointing at
``te_equipment``, injuries as ``user_injuries`` pointing at ``injuries`` whose
name is an area key. Both catalogs are filled on demand, so a database that
was never seeded still accepts every known slug and area.
"""

import json
from typing import Any, Dict, List

from backend.app.extensions import db
from backend.app.models.injury import Injury
from backend.app.models.user_equipment import UserEquipment
from backend.app.models.user_injury import UserInjury
from backend.app.training.models.equipment import TEEquipment
from backend.app.utils.validation import ValidationError

from . import plan_days
from .model import repository
from .model.injuries import AREAS


def clean_areas(value: Any) -> List[str]:
    if not isinstance(value, list) or len(value) > len(AREAS):
        raise ValidationError("injuries must be a list of body areas")
    areas = set()
    for item in value:
        if not isinstance(item, str) or item not in AREAS:
            raise ValidationError("unknown body area")
        areas.add(item)
    return [area for area in AREAS if area in areas]


def equipment_options() -> List[str]:
    return sorted(plan_days.known_equipment() - {plan_days.BODYWEIGHT})


def read(user_id: int) -> Dict[str, Any]:
    return {
        "equipment": [slug for slug in repository.load_equipment_slugs(user_id) if slug != plan_days.BODYWEIGHT],
        "injuries": repository.load_injury_areas(user_id),
        "options": {"equipment": equipment_options(), "injuries": list(AREAS)},
    }


def _equipment_rows(slugs: List[str]) -> List[TEEquipment]:
    rows = {row.slug: row for row in TEEquipment.query.filter(TEEquipment.slug.in_(slugs)).all()}
    missing = [slug for slug in slugs if slug not in rows]
    if missing:
        with open(plan_days._EQUIPMENT_FILE, "r", encoding="utf-8") as handle:
            catalog = {item["slug"]: item for item in json.load(handle)}
        for slug in missing:
            item = catalog[slug]
            row = TEEquipment(slug=slug, name=item["name"], description=item.get("description"))
            row.set_tags(item.get("tags", []))
            db.session.add(row)
            rows[slug] = row
        db.session.flush()
    return [rows[slug] for slug in slugs]


def _injury_rows(areas: List[str]) -> List[Injury]:
    rows = {row.name: row for row in Injury.query.filter(Injury.name.in_(areas)).all()}
    for area in areas:
        if area not in rows:
            rows[area] = Injury(name=area)
            db.session.add(rows[area])
    db.session.flush()
    return [rows[area] for area in areas]


def save(user_id: int, equipment: Any, injuries: Any) -> Dict[str, Any]:
    """Replaces both lists; raises ValidationError before changing anything."""
    slugs = plan_days.clean_equipment(equipment if equipment is not None else [])
    areas = clean_areas(injuries if injuries is not None else [])

    UserEquipment.query.filter_by(user_id=user_id).delete()
    for row in _equipment_rows(slugs):
        db.session.add(UserEquipment(user_id=user_id, equipment_id=row.id, available=True))

    UserInjury.query.filter_by(user_id=user_id).delete()
    for row in _injury_rows(areas):
        db.session.add(UserInjury(user_id=user_id, injury_id=row.id))

    db.session.commit()
    return read(user_id)
