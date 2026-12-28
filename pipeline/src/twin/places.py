"""The districts that can be flooded on the site, and the river that does it."""

from dataclasses import dataclass

# The Kabul river is missing in Natural Earth, so its course is written here (longitude, latitude).
KABUL = (
    (71.50, 34.13), (71.62, 34.09), (71.72, 34.06), (71.80, 34.02), (71.90, 34.00),
    (71.98, 34.01), (72.06, 33.99), (72.15, 33.95), (72.24, 33.90),
)  # fmt: skip


@dataclass(frozen=True)
class Place:
    id: str
    district: str
    """The name in the boundary data."""
    urdu: str
    river: str
    river_urdu: str
    flood: int
    """The year of the flood that satellites saw."""
    course: tuple[tuple[float, float], ...] = ()


PLACES = (
    Place("nowshera", "Nowshera", "نوشہرہ", "Kabul", "دریائے کابل", 2022, KABUL),
    Place("sialkot", "Sialkot", "سیالکوٹ", "Chenab", "دریائے چناب", 2025),
    Place("narowal", "Narowal", "نارووال", "Ravi", "دریائے راوی", 2025),
    Place("hafizabad", "Hafizabad", "حافظ آباد", "Chenab", "دریائے چناب", 2025),
    Place("chiniot", "Chiniot", "چنیوٹ", "Chenab", "دریائے چناب", 2025),
    Place("kasur", "Kasur", "قصور", "Sutlej", "دریائے ستلج", 2025),
    Place("pakpattan", "Pakpattan", "پاکپتن", "Sutlej", "دریائے ستلج", 2025),
    Place("multan", "Multan", "ملتان", "Chenab", "دریائے چناب", 2025),
    Place("sukkur", "Sukkur", "سکھر", "Indus", "دریائے سندھ", 2022),
    Place("larkana", "Larkana", "لاڑکانہ", "Indus", "دریائے سندھ", 2022),
)
