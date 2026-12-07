import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const NAV = [
  { to: "/explorer", label: "Explorer en 3D" },
  { to: "/carte", label: "Carte" },
  { to: "/patrimoine", label: "Patrimoine" },
  { to: "/donnees", label: "Données & couverture" },
] as const;

export function SiteHeader({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const base = tone === "dark" ? "text-night-foreground" : "text-foreground";
  return (
    <header className={`relative z-30 ${base}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-baseline gap-2">
          <span className="font-display text-xl font-bold tracking-tight">ABOMEY</span>
          <span className="rounded-sm bg-primary px-1.5 text-xs font-bold text-primary-foreground">3D</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="opacity-80 transition-opacity hover:opacity-100" activeProps={{ className: "opacity-100 underline underline-offset-8" }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <button className="md:hidden" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="absolute inset-x-0 top-full flex flex-col gap-1 border-y bg-card p-4 text-foreground shadow-elevated md:hidden">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="rounded px-3 py-2 hover:bg-muted" onClick={() => setOpen(false)}>
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-night text-night-foreground">
      <div className="kente-rule" />
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-bold">ABOMEY 3D</p>
          <p className="mt-2 max-w-xs text-sm opacity-70">
            Prototype de plateforme territoriale immersive. Reconstruction partielle et en cours — ne constitue pas une reproduction exacte de la ville.
          </p>
        </div>
        <div className="text-sm opacity-80">
          <p className="eyebrow mb-3 opacity-60">Données</p>
          <p>
            Données cartographiques ©{" "}
            <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              contributeurs OpenStreetMap
            </a>{" "}
            (ODbL). Fond de carte OpenFreeMap / OpenMapTiles.
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <p className="eyebrow mb-1 opacity-60">Plateforme</p>
          <Link to="/explorer" className="opacity-80 hover:opacity-100">Explorer en 3D</Link>
          <Link to="/carte" className="opacity-80 hover:opacity-100">Carte interactive</Link>
          <Link to="/donnees" className="opacity-80 hover:opacity-100">Méthodologie & couverture</Link>
        </div>
      </div>
    </footer>
  );
}
