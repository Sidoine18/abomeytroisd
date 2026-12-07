"""ABOMEY 3D — pipeline d'import OSM -> secteurs.

Usage : python3 scripts/pipeline/build_sectors.py <overpass.json>
Entrée : réponse Overpass API (out geom) — voir scripts/pipeline/README.md.
Sortie : public/data/manifest.json, public/data/pois.json, public/data/sectors/*.json

Aucune donnée n'est inventée : seules les géométries et attributs OSM sont conservés.
Les zones hors emprise d'import sont marquées "pending".
"""
import json, sys, os, math
from collections import defaultdict

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/osm/a.json"
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data")
# Emprises de requête (doivent correspondre à la requête Overpass)
ROAD_BBOX = (7.165, 1.970, 7.205, 2.010)       # S, W, N, E
BUILDING_BBOX = (7.172, 1.978, 7.195, 2.002)
CELL = 0.005  # degrés (~550 m)
ORIGIN = (7.1855, 1.9905)  # lat, lon — proche des Palais royaux

d = json.load(open(SRC))
els = d["elements"]
ts = d.get("osm3s", {}).get("timestamp_osm_base")

S, W, N, E = ROAD_BBOX
NI = round((E - W) / CELL); NJ = round((N - S) / CELL)

def cell_of(lat, lon):
    i = min(NI - 1, max(0, int((lon - W) / CELL)))
    j = min(NJ - 1, max(0, int((lat - S) / CELL)))
    return i, j

r6 = lambda v: round(v, 6)
sectors = defaultdict(lambda: {"buildings": [], "roads": []})

def num(v):
    try: return float(str(v).split(";")[0].replace(",", "."))
    except Exception: return None

pois = []
for x in els:
    t = x.get("tags", {})
    if x["type"] == "way" and "geometry" in x:
        g = [[r6(p["lon"]), r6(p["lat"])] for p in x["geometry"]]
        lat = sum(p[1] for p in g) / len(g); lon = sum(p[0] for p in g) / len(g)
        if "building" in t:
            b = {"id": x["id"], "c": g}
            lv = num(t.get("building:levels")); h = num(t.get("height"))
            if lv: b["l"] = lv
            if h: b["h"] = h
            if t.get("building") not in ("yes", None): b["t"] = t["building"]
            if t.get("name"): b["n"] = t["name"]
            sectors[cell_of(lat, lon)]["buildings"].append(b)
        elif "highway" in t:
            # une route peut traverser plusieurs secteurs : on l'affecte à chaque secteur touché
            touched = {cell_of(p[1], p[0]) for p in g}
            for c in touched:
                sectors[c]["roads"].append({"id": x["id"], "k": t["highway"], "n": t.get("name"), "c": g})
        if "historic" in t and t.get("name"):
            pois.append({"id": f"w{x['id']}", "name": t["name"], "lat": r6(lat), "lon": r6(lon),
                         "cat": "patrimoine", "tags": {k: t[k] for k in ("historic", "heritage", "wikidata", "wikipedia") if k in t},
                         "outline": g})
    elif x["type"] == "node" and t.get("name") and "lat" in x:
        if t.get("name") in ("14", "BTS", "Point"): continue
        cat = "autre"
        if "historic" in t: cat = "patrimoine"
        elif t.get("amenity") == "place_of_worship": cat = "culte"
        elif "tourism" in t: cat = "tourisme"
        elif t.get("amenity") in ("townhall", "police", "post_office", "prison") or t.get("office") == "government": cat = "public"
        elif t.get("amenity") in ("school", "college", "clinic", "hospital", "community_centre"): cat = "equipement"
        elif "shop" in t or t.get("amenity") in ("restaurant", "pub", "cafe", "bank", "fuel", "marketplace", "biergarten"): cat = "commerce"
        elif "place" in t: cat = "lieu"
        pois.append({"id": f"n{x['id']}", "name": t["name"], "lat": r6(x["lat"]), "lon": r6(x["lon"]), "cat": cat,
                     "tags": {k: v for k, v in t.items() if k in ("amenity", "historic", "tourism", "shop", "office", "place", "religion", "wikidata", "wikipedia")}})

os.makedirs(os.path.join(OUT, "sectors"), exist_ok=True)
bs, bw, bn, be = BUILDING_BBOX
manifest_sectors = []
for i in range(NI):
    for j in range(NJ):
        sid = f"s{i}_{j}"
        w0, s0 = W + i * CELL, S + j * CELL
        bounds = [r6(w0), r6(s0), r6(w0 + CELL), r6(s0 + CELL)]
        inside_buildings = w0 >= bw - 1e-9 and w0 + CELL <= be + 1e-9 and s0 >= bs - 1e-9 and s0 + CELL <= bn + 1e-9
        partial_buildings = not inside_buildings and (w0 < be and w0 + CELL > bw and s0 < bn and s0 + CELL > bs)
        data = sectors.get((i, j), {"buildings": [], "roads": []})
        nb, nr = len(data["buildings"]), len(data["roads"])
        if inside_buildings: status = "imported" if nb else "empty"
        elif partial_buildings: status = "partial"
        else: status = "roads_only" if nr else "pending"
        manifest_sectors.append({"id": sid, "i": i, "j": j, "bounds": bounds, "buildings": nb, "roads": nr,
                                 "status": status, "verification": "unverified"})
        if nb or nr:
            json.dump(data, open(os.path.join(OUT, "sectors", f"{sid}.json"), "w"), separators=(",", ":"), ensure_ascii=False)

manifest = {"version": 1, "origin": {"lat": ORIGIN[0], "lon": ORIGIN[1]}, "cell": CELL,
            "grid": {"ni": NI, "nj": NJ, "bbox": [W, S, E, N]}, "buildingBbox": [bw, bs, be, bn],
            "source": {"name": "OpenStreetMap", "license": "ODbL 1.0", "attribution": "© OpenStreetMap contributors",
                       "url": "https://www.openstreetmap.org/copyright", "snapshot": ts},
            "sectors": manifest_sectors}
json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), separators=(",", ":"), ensure_ascii=False)
json.dump(pois, open(os.path.join(OUT, "pois.json"), "w"), separators=(",", ":"), ensure_ascii=False)
print("sectors", len(manifest_sectors), "pois", len(pois), "snapshot", ts)
