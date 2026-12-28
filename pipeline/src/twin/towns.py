"""Takes towns down to street level."""

import numpy as np
from scipy import ndimage

from .grid import CELL

DENSE = 1500  # people per km²: from here on, buildings hide the ground
BLOCK = 1300  # metres: raised ground that is narrower than this counts as buildings


def without_buildings(ground: np.ndarray, low: np.ndarray, people: np.ndarray) -> np.ndarray:
    """The elevation data shows roofs, so towns look like hills that water cannot reach.

    `low` is the lowest quarter of each cell, which is often a street. In dense places it is used
    instead of the average, and everything that stands out over a short distance is cut off.
    Slopes and wide hills stay.
    """
    size = round(BLOCK / CELL)
    street = ndimage.grey_opening(low, size=(size, size), mode="nearest")
    dense = ndimage.gaussian_filter(people / (CELL / 1000) ** 2, 1.5) > DENSE
    share = ndimage.gaussian_filter(dense.astype("float64"), 1.5)
    return ground - (ground - street) * share
