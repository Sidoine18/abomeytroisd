"""ABOMEY 3D — ajoute la végétation OSM aux secteurs existants.

Usage : python3 scripts/pipeline/add_vegetation.py <overpass-vegetation.json>
Requête Overpass (bbox = ROAD_BBOX de build_sectors.py) :
  node["natural"="tree"]; way["natural"~"tree_row|wood|scrub|grassland"];
  way["landuse"~"forest|grass|meadow|orchard|farmland|village_green|cemetery"];
  way["leisure"~"park|garden|pitch"]; out geom;

Seuls les arbres cartographiés individuellement (nœuds natural=tree) deviennent des arbres.
Les surfaces (parcs, pelouses, terrains, broussailles…) sont conservées comme polygones.
Les sommets d'un alignement (tree_row) ne sont PAS des arbres : ils ne sont pas convertis.
Re-exécutable : remplace les champs "trees", "areas" et met à jour le manifeste.
"""
import json, sys, os

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/osm/veg.json"
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data")
manifest = json.load(open(os.path.join(OUT, "manifest.json")))
W, S, E, N = manifest["grid"]["bbox"]; CELL = manifest["cell"]; NI = manifest["grid"]["ni"]; NJ = manifest["grid"]["nj"]
r6 = lambda v: round(v, 6)

def cell_of(lat, lon):
    if not (W <= lon < E and S <= lat < N): return None
    return f"s{int((lon - W) / CELL)}_{int((lat - S) / CELL)}"

def num(v):
    try: return float(str(v).split(";")[0].replace(",", ".").replace("m", ""))
    except Exception: return None

veg = {}
d = json.load(open(SRC))
for x in d["elements"]:
    t = x.get("tags", {})
    if x["type"] == "node" and t.get("natural") == "tree":
        sid = cell_of(x["lat"], x["lon"])
        if not sid: continue
        tree = {"id": x["id"], "c": [r6(x["lon"]), r6(x["lat"])]}
        if num(t.get("height")): tree["h"] = num(t["height"])
        for k in ("species", "genus", "leaf_type"):
            if t.get(k): tree[k[0]] = t[k]
        veg.setdefault(sid, {"trees": [], "areas": []})["trees"].append(tree)
    elif x["type"] == "way" and "geometry" in x:
        kind = t.get("leisure") or t.get("landuse") or t.get("natural")
        g = [[r6(p["lon"]), r6(p["lat"])] for p in x["geometry"]]
        if kind == "tree_row" or len(g) < 4 or g[0] != g[-1]: continue
        lat = sum(p[1] for p in g) / len(g); lon = sum(p[0] for p in g) / len(g)
        sid = cell_of(lat, lon)
        if not sid: continue
        a = {"id": x["id"], "k": kind, "c": g}
        if t.get("name"): a["n"] = t["name"]
        veg.setdefault(sid, {"trees": [], "areas": []})["areas"].append(a)

for s in manifest["sectors"]:
    path = os.path.join(OUT, "sectors", f"{s['id']}.json")
    v = veg.get(s["id"], {"trees": [], "areas": []})
    data = json.load(open(path)) if os.path.exists(path) else {"buildings": [], "roads": []}
    data["trees"], data["areas"] = v["trees"], v["areas"]
    s["trees"], s["areas"] = len(v["trees"]), len(v["areas"])
    if data["buildings"] or data["roads"] or data["trees"] or data["areas"]:
        json.dump(data, open(path, "w"), separators=(",", ":"), ensure_ascii=False)
manifest["source"]["vegetationSnapshot"] = d.get("osm3s", {}).get("timestamp_osm_base")
json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), separators=(",", ":"), ensure_ascii=False)
print("trees", sum(len(v["trees"]) for v in veg.values()), "areas", sum(len(v["areas"]) for v in veg.values()))
