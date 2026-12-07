"""ABOMEY 3D — places publiques et marchés cartographiés (OSM) → public/data/squares.json.

Requête Overpass (bbox 7.165,1.970,7.205,2.010) :
  nwr["place"="square"]; nwr["amenity"="marketplace"]; nwr["leisure"~"park|plaza"];
  way["highway"="pedestrian"]; out geom;
Un nœud OSM ne donne qu'une position : "outline" est absent et l'emprise reste inconnue.
"""
import json, sys, os
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "squares-overpass.json")
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "squares.json")
r6 = lambda v: round(v, 6)
d = json.load(open(SRC)); out = []
for x in d["elements"]:
    t = x.get("tags", {})
    kind = "place" if t.get("place") == "square" else "marche" if t.get("amenity") == "marketplace" else "parc" if t.get("leisure") in ("park", "plaza") else "pietonne" if t.get("highway") == "pedestrian" else None
    if not kind: continue
    rec = {"id": f"{x['type'][0]}{x['id']}", "k": kind, "n": t.get("name")}
    if t.get("wikidata"): rec["wikidata"] = t["wikidata"]
    if x["type"] == "node":
        rec["c"] = [r6(x["lon"]), r6(x["lat"])]
    else:
        g = [[r6(p["lon"]), r6(p["lat"])] for p in x.get("geometry", [])]
        if len(g) < 2: continue
        rec["c"] = [r6(sum(p[0] for p in g) / len(g)), r6(sum(p[1] for p in g) / len(g))]
        if len(g) >= 4 and g[0] == g[-1]: rec["outline"] = g
        else: rec["line"] = g
    out.append(rec)
json.dump({"source": "OpenStreetMap (ODbL)", "snapshot": d.get("osm3s", {}).get("timestamp_osm_base"), "items": out}, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), [o["n"] for o in out])
