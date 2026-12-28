"""Finds the river in the water map, and how high it normally stands."""

import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree

NEAR = 9000  # metres: how far the river may be from its rough line
SMALLEST = 0.15  # of all water near the line: smaller waters are ponds and pieces of canals


def find(share: np.ndarray, line: np.ndarray, cell: float) -> np.ndarray:
    """River cells near the rough line. This leaves out canals and ponds."""
    distance = ndimage.distance_transform_edt(~line) * cell
    water = (share > 0.3) & (distance < NEAR)
    # Narrow parts of the river can be missing, so gaps of a few cells are bridged.
    joined = ndimage.binary_dilation(water, np.ones((3, 3)), iterations=3)
    names, _ = ndimage.label(joined, np.ones((3, 3)))
    names = np.where(water, names, 0)
    sizes = np.bincount(names.ravel())
    sizes[0] = 0
    return (sizes >= SMALLEST * sizes.sum())[names]


def level(ground: np.ndarray, river: np.ndarray, line: np.ndarray, cell: float) -> np.ndarray:
    """The normal height of the river, continued to both sides.

    A river falls on its way. So the height is averaged over a few kilometres along the line,
    and every other cell takes the height of the nearest part of the line.
    """
    reach = 2500 / cell
    total = ndimage.gaussian_filter(np.where(river, ground, 0).astype("float64"), reach, truncate=5)
    weight = ndimage.gaussian_filter(river.astype("float64"), reach, truncate=5)
    points = np.argwhere(line & (weight > 1e-4))
    if len(points) == 0:
        raise ValueError("No river was found near its line")
    heights = np.array([total[y, x] / weight[y, x] for y, x in points])
    rows, columns = np.indices(ground.shape)
    cells = np.column_stack([rows.ravel(), columns.ravel()])
    distance, index = cKDTree(points).query(cells, k=min(20, len(points)))
    share = 1 / (distance + 10) ** 2
    out = (heights[index] * share).sum(1) / share.sum(1)
    return ndimage.gaussian_filter(out.reshape(ground.shape), 12)
