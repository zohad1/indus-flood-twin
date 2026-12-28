"""The file format of a district: a short description, then plain arrays, all compressed.

uint32   length of the description in bytes
JSON     the description, filled with spaces to a multiple of 4 bytes
uint16   ground, in steps of 5 cm above `low`
uint16   normal river height on the river, in the same steps, else 0
uint16   people, in tenths
uint8    marks: 1 river, 2 inside the district, 4 satellite saw a flood, 8 satellite looked
"""

import gzip
import json
import struct

import numpy as np

STEP = 0.05
RIVER, INSIDE, WET, SEEN = 1, 2, 4, 8


def pack(about: dict, ground, level, people, marks) -> bytes:
    low = float(np.floor(min(ground.min(), level.min())))
    height, width = ground.shape
    head = json.dumps(
        {**about, "width": width, "height": height, "low": low, "step": STEP}, ensure_ascii=False
    ).encode()
    head += b" " * (-len(head) % 4)
    steps = lambda metres: np.clip(np.rint((metres - low) / STEP), 0, 65535)  # noqa: E731
    river = (marks & RIVER) > 0
    parts = [
        struct.pack("<I", len(head)),
        head,
        steps(ground).astype("<u2").tobytes(),
        np.where(river, steps(level), 0).astype("<u2").tobytes(),
        np.clip(np.rint(people * 10), 0, 65535).astype("<u2").tobytes(),
        marks.astype("u1").tobytes(),
    ]
    return gzip.compress(b"".join(parts), 9, mtime=0)


def unpack(data: bytes) -> tuple[dict, dict[str, np.ndarray]]:
    raw = gzip.decompress(data)
    size = struct.unpack_from("<I", raw)[0]
    about = json.loads(raw[4 : 4 + size])
    shape = about["height"], about["width"]
    count, at, out = shape[0] * shape[1], 4 + size, {}
    for name, kind in (("ground", "<u2"), ("level", "<u2"), ("people", "<u2"), ("marks", "u1")):
        out[name] = np.frombuffer(raw, kind, count, at).reshape(shape)
        at += out[name].nbytes
    return about, out
