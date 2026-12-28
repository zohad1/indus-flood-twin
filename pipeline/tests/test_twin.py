import numpy as np
import pytest
from shapely import box

from twin import river, towns
from twin.grid import CELL, METRES_PER_DEGREE, Grid
from twin.pack import INSIDE, RIVER, SEEN, WET, pack, unpack
from twin.places import PLACES


@pytest.fixture
def grid():
    return Grid.around((72, 31, 72.5, 31.4), margin=0)


def test_cells_are_square(grid):
    west, south, east, north = grid.bounds
    assert grid.step_y * METRES_PER_DEGREE == pytest.approx(CELL)
    width = (east - west) * METRES_PER_DEGREE * np.cos(np.radians(31.2))
    assert width / grid.width == pytest.approx(CELL, rel=0.001)
    assert (north - south) == pytest.approx(0.4, abs=grid.step_y)


def test_points_and_shapes_fall_on_the_same_cells(grid):
    x, y = grid.cell(72.2, 31.3)
    spot = box(72.2 - 0.004, 31.3 - 0.004, 72.2 + 0.004, 31.3 + 0.004)
    drawn = grid.draw([spot])
    assert drawn[y, x]
    assert drawn.sum() < 40
    assert grid.cell(72, 31.4) == (0, 0)


def test_nothing_to_draw(grid):
    assert not grid.draw([None]).any()


def valley(size=200, fall=0.02):
    """A river that flows east through a plain, with a canal far away and a pond close by."""
    rows, columns = np.indices((size, size))
    ground = 100 - columns * fall + np.abs(rows - 100) * 0.01
    water = np.zeros((size, size))
    water[99:102] = 1
    water[5:7] = 1
    water[110:112, 50:52] = 1
    line = np.zeros((size, size), bool)
    line[104] = True
    return ground, water, line


def test_finds_the_river_and_neither_canal_nor_pond():
    _, water, line = valley()
    found = river.find(water, line, CELL)
    assert found[99:102].all()
    assert found.sum() == 3 * 200


def test_the_river_level_falls_on_its_way_and_reaches_both_sides():
    ground, water, line = valley()
    level = river.level(ground, river.find(water, line, CELL), line, CELL)
    for x in (40, 100, 160):
        for y in (20, 100, 180):
            assert level[y, x] == pytest.approx(100 - x * 0.02, abs=0.3)


def test_a_missing_river_is_an_error():
    ground, water, line = valley()
    with pytest.raises(ValueError, match="No river"):
        river.level(ground, np.zeros_like(water, bool), line, CELL)


def test_a_file_can_be_read_again():
    random = np.random.default_rng(1)
    ground = 80 + random.random((7, 5)) * 40
    level = np.full((7, 5), 90.02)
    people = random.random((7, 5)) * 900
    marks = np.full((7, 5), INSIDE | SEEN, "uint8")
    marks[3] |= RIVER
    marks[4] |= WET
    about, parts = unpack(pack({"id": "x", "name": "سکھر"}, ground, level, people, marks))
    assert (about["name"], about["width"], about["height"]) == ("سکھر", 5, 7)
    assert parts["ground"] * about["step"] + about["low"] == pytest.approx(ground, abs=0.026)
    assert parts["people"] / 10 == pytest.approx(people, abs=0.051)
    assert parts["level"][3] * about["step"] + about["low"] == pytest.approx(90.02, abs=0.026)
    assert not parts["level"][0].any()
    assert (parts["marks"] == marks).all()


def test_the_same_data_gives_the_same_file():
    flat = np.ones((4, 4))
    marks = np.ones((4, 4), "uint8")
    assert pack({}, flat, flat, flat, marks) == pack({}, flat, flat, flat, marks)


def test_every_place_has_a_name_in_both_languages():
    assert len({place.id for place in PLACES}) == len(PLACES) == 10
    for place in PLACES:
        assert place.id == place.district.lower()
        assert any("\u0600" < letter < "\u06ff" for letter in place.urdu + place.river_urdu)


def test_towns_are_cut_down_to_their_streets_but_hills_are_not():
    rows, columns = np.indices((120, 120))
    plain = 100 + columns * 0.02
    ground = plain.copy()
    ground[40:60, 40:60] += np.random.default_rng(1).choice([0, 5], (20, 20), p=[0.3, 0.7])
    hill = 30 * np.exp(-((rows - 90) ** 2 + (columns - 90) ** 2) / 300)
    people = np.zeros((120, 120))
    people[36:64, 36:64] = 200
    people[70:110, 70:110] = 200
    street = towns.without_buildings(ground + hill, ground + hill, people)
    assert np.abs(street - plain - hill)[42:58, 42:58].max() < 0.7
    assert street[90, 90] > 120
    empty = towns.without_buildings(ground + hill, ground, np.zeros((120, 120)))
    assert (empty == ground + hill).all()
