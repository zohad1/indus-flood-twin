"""uv run twin [id ...]   builds the files that the site loads."""

import sys
from pathlib import Path

from . import overview, river, sources, towns
from .grid import CELL, Grid
from .pack import INSIDE, RIVER, SEEN, WET, pack
from .places import PLACES, Place

OUT = Path(__file__).parents[3] / "apps/web/public/data"


def build(place: Place) -> bytes:
    area = sources.district(place)
    grid = Grid.around(area.bounds)
    ground, low, share = sources.terrain(grid, place)
    people = sources.people(grid)
    ground = towns.without_buildings(ground, low, people)
    line = grid.draw([sources.course(place)], touched=True)
    stream = river.find(share, line, CELL)
    normal = river.level(ground, stream, line, CELL)
    wet, seen = sources.satellite(grid, place)
    marks = (stream * RIVER + grid.draw([area]) * INSIDE + (wet & seen) * WET + seen * SEEN).astype(
        "uint8"
    )
    outline = area.simplify(0.002)
    ring = max(getattr(outline, "geoms", [outline]), key=lambda part: part.area).exterior
    about = {
        "id": place.id,
        "name": {"en": place.district, "ur": place.urdu},
        "river": {"en": place.river, "ur": place.river_urdu},
        "flood": place.flood,
        "cell": CELL,
        "towns": sources.towns(grid),
        "outline": [grid.cell(x, y) for x, y in ring.coords],
        "centre": [round(area.centroid.x, 3), round(area.centroid.y, 3)],
    }
    return pack(about, ground, normal, people, marks)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    overview.write(OUT)
    wanted = set(sys.argv[1:])
    for place in PLACES:
        if not wanted or place.id in wanted:
            data = build(place)
            (OUT / f"{place.id}.twin").write_bytes(data)
            print(f"{place.id:10} {len(data) / 1000:6.0f} kB", flush=True)
