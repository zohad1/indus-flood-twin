"""The rivers for the start page, as lines on a small map without borders."""

import json
from math import cos, radians
from pathlib import Path

from shapely import LineString, box
from shapely.ops import linemerge

from . import sources
from .places import PLACES

WEST, SOUTH, EAST, NORTH = 66.6, 23.6, 75.6, 34.9
WIDTH = 760
SCALE = WIDTH / (EAST - WEST)
STRETCH = 1 / cos(radians(30))
NAMES = {
    "Indus": "سندھ",
    "Jhelum": "جہلم",
    "Chenab": "چناب",
    "Ravi": "راوی",
    "Sutlej": "ستلج",
    "Kabul": "کابل",
}


def point(longitude: float, latitude: float) -> list[int]:
    return [round((longitude - WEST) * SCALE), round((NORTH - latitude) * SCALE * STRETCH)]


def lines(name: str) -> list[LineString]:
    if name == "Kabul":
        shape = LineString(next(place.course for place in PLACES if place.river == name))
    else:
        rivers = sources.table("rivers.zip")
        shape = rivers[rivers.name == name].geometry.union_all()
    shape = shape.intersection(box(WEST, SOUTH, EAST, NORTH))
    if shape.geom_type == "MultiLineString":
        shape = linemerge(shape)
    parts = [part.simplify(0.02) for part in getattr(shape, "geoms", [shape])]
    return [part for part in parts if part.length > 0.3]


def write(folder: Path) -> None:
    about = {
        "width": WIDTH,
        "height": round((NORTH - SOUTH) * SCALE * STRETCH),
        "rivers": [
            {
                "name": {"en": en, "ur": ur},
                "lines": [[point(*p) for p in li.coords] for li in lines(en)],
            }
            for en, ur in NAMES.items()
        ],
        "places": {
            place.id: point(*sources.district(place).centroid.coords[0]) for place in PLACES
        },
    }
    (folder / "rivers.json").write_text(json.dumps(about, ensure_ascii=False) + "\n", "utf-8")
