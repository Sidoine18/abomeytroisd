import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { orientedBox, classify, hipRoof, TriBuilder } from "@/components/explorer/architecture";

describe("générateur typologique", () => {
  it("retrouve l'orientation et les dimensions d'une maison réelle tournée", () => {
    const c = Math.cos(0.5), s = Math.sin(0.5);
    const pts = [[-5,-3],[5,-3],[5,3],[-5,3]].map(([x,z]) => [x!*c - z!*s + 10, x!*s + z!*c] as [number,number]);
    const o = orientedBox(pts);
    expect(o.a).toBeCloseTo(5); expect(o.b).toBeCloseTo(3);
    expect(o.cx).toBeCloseTo(10); expect(Math.abs(o.ux)).toBeCloseTo(c);
  });
  it("toit en tôle pour une petite maison rectangulaire, terrasse pour une grande emprise", () => {
    expect(classify([[0,0],[10,0],[10,6],[0,6]]).typology).toBe("maison-tole");
    expect(classify([[0,0],[40,0],[40,30],[0,30]]).typology).toBe("terrasse");
  });
  it("les pans du toit sont orientés vers le ciel", () => {
    const t = new TriBuilder();
    hipRoof(t, orientedBox([[0,0],[10,0],[10,6],[0,6]]), 3, new THREE.Color(1,1,1));
    const g = t.geometry()!; const n = g.getAttribute("normal");
    for (let i = 0; i < 18; i++) expect(n.getY(i)).toBeGreaterThan(0); // hors sous-face
  });
});
