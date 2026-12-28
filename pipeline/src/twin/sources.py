"""Where the data comes from. Files are kept in `pipeline/.cache`, so each is fetched once."""

import time
import urllib.request
import zipfile
from functools import cache
from math import floor
from pathlib import Path

import geopandas
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds
from shapely import LineString

from .grid import Grid
from .places import Place

CACHE = Path(__file__).parents[2] / ".cache"
HDX = "https://data.humdata.org/dataset"
FILES = {
    "districts.zip": f"{HDX}/a64d1ff2-7158-48c7-887d-6af69ce21906/resource/"
    "65ca8eca-f530-41c7-ba74-460881fc66eb/download/pak_admin_boundaries.geojson.zip",
    "flood-2022.zip": f"{HDX}/f685e623-a539-4af0-92ff-19b737ec95b3/resource/"
    "fa89ec39-8dd0-4abe-b97e-0a3d9e9627a5/download/viirs_20220701_20220831_floodextent_pak.zip",
    "flood-2025.zip": "https://unosat.org/static/unosat_filesystem/4197/FL20250818PAK_SHP.zip",
    "rivers.zip": "https://naciscdn.org/naturalearth/10m/physical/"
    "ne_10m_rivers_lake_centerlines.zip",
    "people.tif": "https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2025/PAK/v1/"
    "1km_ua/constrained/pak_pop_2025_CN_1km_R2025A_UA_v1.tif",
    "towns.zip": "https://download.geonames.org/export/dump/PK.zip",
}
DEM = "/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com"
RADAR = "FL20250818PAK_SHP/S1_20250827_20250828_{}_Punjab.shp"
OPTICAL = "FL20250818PAK_SHP/VIIRS_20250826_20250907_{}_PAK.shp"


def retry(work, times=5):
    """Long downloads break now and then."""
    for attempt in range(times):
        try:
            return work()
        except (OSError, rasterio.errors.RasterioError):
            if attempt == times - 1:
                raise
            time.sleep(2**attempt)


def local(name: str) -> Path:
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        retry(lambda: urllib.request.urlretrieve(FILES[name], part))
        part.rename(path)
    return path


@cache
def table(archive: str, member: str = ""):
    path = f"zip://{local(archive)}" + (f"!{member}" if member else "")
    return geopandas.read_file(path).to_crs(4326)


def district(place: Place):
    districts = table("districts.zip", "pak_admin3.geojson")
    return districts[districts.adm3_name == place.district].geometry.union_all()


def course(place: Place):
    """The rough line of the river."""
    if place.course:
        return LineString(place.course)
    rivers = table("rivers.zip")
    return rivers[rivers.name == place.river].geometry.union_all()


def tiles(grid: Grid, layer: str, method=Resampling.average) -> np.ndarray:
    """Elevation ("DEM") or kinds of water ("WBM") from the 30 m Copernicus model."""
    west, south, east, north = grid.bounds
    out = np.full(grid.shape, np.nan, "float32")
    options = {
        "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
        "GDAL_HTTP_MAX_RETRY": "5",
        "GDAL_HTTP_RETRY_DELAY": "1",
    }
    for y in range(floor(south), floor(north) + 1):
        for x in range(floor(west), floor(east) + 1):
            name = f"Copernicus_DSM_COG_10_N{y:02d}_00_E{x:03d}_00"
            folder = "" if layer == "DEM" else "AUXFILES/"
            url = f"{DEM}/{name}_DEM/{folder}{name}_{layer}.tif"

            def read(url=url):
                with rasterio.Env(**options), rasterio.open(url) as file:
                    edge = file.bounds
                    window = from_bounds(
                        max(west, edge.left), max(south, edge.bottom),
                        min(east, edge.right), min(north, edge.top), file.transform,
                    )  # fmt: skip
                    return file.read(1, window=window), file.window_transform(window)

            values, transform = retry(read)
            if layer == "WBM":
                values = values == 3  # Rivers. 1 is the sea, 2 is a lake.
            part = grid.fit(values, transform, method)
            out = np.where(np.isnan(part), out, part)
    return out


def terrain(grid: Grid, place: Place) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Elevation in metres, its lowest quarter, and the share of each cell that is river."""
    path = CACHE / f"{place.id}.npz"
    if not path.exists():
        np.savez_compressed(
            path,
            ground=tiles(grid, "DEM"),
            low=tiles(grid, "DEM", Resampling.q1),
            river=tiles(grid, "WBM"),
        )
    data = np.load(path)
    ground, low = (np.where(np.isnan(a), np.nanmedian(a), a) for a in (data["ground"], data["low"]))
    return ground, low, np.nan_to_num(data["river"])


def satellite(grid: Grid, place: Place) -> tuple[np.ndarray, np.ndarray]:
    """Where satellites saw flood water, and where they looked."""
    if place.flood == 2022:
        return grid.draw(table("flood-2022.zip").geometry), np.ones(grid.shape, bool)
    looked = grid.draw(table("flood-2025.zip", RADAR.format("AnalysisExtent")).geometry)
    if looked.mean() > 0.6:
        return grid.draw(table("flood-2025.zip", RADAR.format("FloodExtent")).geometry), looked
    water = table("flood-2025.zip", OPTICAL.format("FloodWaterExtent"))
    looked = table("flood-2025.zip", OPTICAL.format("AnalysisExtent"))
    return grid.draw(water.geometry), grid.draw(looked.geometry)


def people(grid: Grid) -> np.ndarray:
    """People in each cell. A square of 1 km is shared equally by its cells."""
    with rasterio.open(local("people.tif")) as file:
        window = from_bounds(*grid.bounds, file.transform)
        window = window.round_offsets(op="floor").round_lengths(op="ceil")
        values = file.read(1, window=window, boundless=True, fill_value=0)
        transform = file.window_transform(window)
    values = np.where(values > 0, values, 0)
    share = grid.step_x * grid.step_y / (transform.a * -transform.e)
    return np.nan_to_num(grid.fit(values, transform, Resampling.nearest)) * share


def towns(grid: Grid, most=9, apart=28) -> list[dict]:
    """The largest places, but not two close together."""
    with zipfile.ZipFile(local("towns.zip")) as archive:
        rows = [line.split("\t") for line in archive.read("PK.txt").decode().splitlines()]
    found = []
    for row in rows:
        if row[6] == "P" and int(row[14]) > 0:
            x, y = grid.cell(float(row[5]), float(row[4]))
            if 8 <= x < grid.width - 8 and 8 <= y < grid.height - 8:
                found.append({"name": row[1], "x": x, "y": y, "people": int(row[14])})
    chosen: list[dict] = []
    for town in sorted(found, key=lambda town: -town["people"]):
        far = all(abs(town["x"] - t["x"]) + abs(town["y"] - t["y"]) > apart for t in chosen)
        if far and len(chosen) < most:
            chosen.append(town)
    return chosen
