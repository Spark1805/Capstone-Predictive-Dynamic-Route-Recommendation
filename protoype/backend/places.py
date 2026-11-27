"""Offline place search over the OSM 'places' layer (villages, towns, stations, bus stops...).

Data: data/places.json.gz, built from the six *-zone.geojson files.
Row format: [name, class_index, lat, lon, population, zone_index]
"""
from __future__ import annotations

import gzip
import json
from pathlib import Path
from typing import List

_DATA = Path(__file__).parent / "data" / "places.json.gz"
_STATE = {"classes": [], "zones": [], "rows": [], "lower": []}

# Lower = ranked higher in the results list.
_RANK = {"national_capital": 0, "city": 0, "town": 1, "suburb": 2, "village": 3,
         "locality": 3, "railway_station": 2, "bus_station": 3, "airport": 2,
         "hamlet": 4, "railway_halt": 5, "bus_stop": 6}


def load() -> int:
    if _STATE["rows"] or not _DATA.exists():
        return len(_STATE["rows"])
    with gzip.open(_DATA, "rt", encoding="utf-8") as f:
        d = json.load(f)
    _STATE["classes"], _STATE["zones"], _STATE["rows"] = d["classes"], d["zones"], d["rows"]
    _STATE["lower"] = [r[0].lower() for r in d["rows"]]
    return len(d["rows"])


def search(q: str, limit: int = 8) -> List[dict]:
    load()
    q = q.strip().lower()
    if len(q) < 2:
        return []
    rows, lower, classes = _STATE["rows"], _STATE["lower"], _STATE["classes"]
    hits = []
    for i, name in enumerate(lower):
        if name.startswith(q):
            tier = 0
        elif (" " + q) in name:      # word-prefix, e.g. "nagar" in "Ashok Nagar"
            tier = 1
        elif q in name:
            tier = 2
        else:
            continue
        r = rows[i]
        cls = classes[r[1]]
        hits.append((tier, _RANK.get(cls, 7), -r[4], len(name), i))
    hits.sort()
    out = []
    for *_, i in hits[:limit]:
        n, c, lat, lon, pop, z = rows[i]
        cls = classes[c]
        out.append({
            "name": n, "type": cls.replace("_", " "), "lat": lat, "lng": lon,
            "zone": _STATE["zones"][z], "population": pop,
        })
    return out
