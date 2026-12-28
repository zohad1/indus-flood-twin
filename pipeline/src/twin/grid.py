"""One grid for everything: square cells of 180 m around a district."""

from dataclasses import dataclass
from math import cos, radians

import numpy as np
from rasterio import features
from rasterio.enums import Resampling
from rasterio.transform import Affine, from_origin
from rasterio.warp import reproject

CELL = 180.0
METRES_PER_DEGREE = 111_320.0


@dataclass(frozen=True)
class Grid:
    west: float
    north: float
    width: int
    height: int
    step_x: float
    step_y: float

    @classmethod
    def around(cls, bounds, margin=0.06) -> "Grid":
        west, south, east, north = bounds
        west, south, east, north = west - margin, south - margin, east + margin, north + margin
        step_y = CELL / METRES_PER_DEGREE
        step_x = step_y / cos(radians((south + north) / 2))
        size = round((east - west) / step_x), round((north - south) / step_y)
        return cls(west, north, *size, step_x, step_y)

    @property
    def shape(self) -> tuple[int, int]:
        return self.height, self.width

    @property
    def transform(self) -> Affine:
        return from_origin(self.west, self.north, self.step_x, self.step_y)

    @property
    def bounds(self) -> tuple[float, float, float, float]:
        south = self.north - self.height * self.step_y
        return self.west, south, self.west + self.width * self.step_x, self.north

    def cell(self, longitude: float, latitude: float) -> tuple[int, int]:
        """The column and row of a point."""
        column = int((longitude - self.west) // self.step_x)
        return column, int((self.north - latitude) // self.step_y)

    def draw(self, shapes, touched=False) -> np.ndarray:
        """Marks the cells that shapes (in degrees) cover."""
        shapes = [shape for shape in shapes if shape is not None and not shape.is_empty]
        if not shapes:
            return np.zeros(self.shape, bool)
        out = features.rasterize(
            shapes, self.shape, transform=self.transform, all_touched=touched, dtype="uint8"
        )
        return out > 0

    def fit(self, values, transform, method=Resampling.average) -> np.ndarray:
        """Brings another raster (in degrees) onto this grid. Cells without data are NaN."""
        out = np.full(self.shape, np.nan, "float32")
        reproject(
            values.astype("float32"), out, src_transform=transform, src_crs=4326,
            dst_transform=self.transform, dst_crs=4326, resampling=method, dst_nodata=np.nan,
        )  # fmt: skip
        return out
