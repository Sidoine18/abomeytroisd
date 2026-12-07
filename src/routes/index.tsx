import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { sendContribution } from "@/lib/forms/formspree";
import { ArrowRight, Box, Landmark, Map as MapIcon, ShieldCheck, Layers, Database } from "lucide-react";
import hero from "@/assets/hero-ambiance.jpg";
import { HOME_JSON_LD, pageHead } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import { ROYAL_PALACES_FACTS } from "@/lib/data/heritage";

export const Route = createFileRoute("/")({
  head: () => {
    const seo = pageHead({
      path: "/",
      title: "ABOMEY 3D | Explorez le patrimoine historique et urbain d'Abomey en 3D",
      description:
        "Découvrez Abomey autrement avec ABOMEY 3D, une plateforme immersive permettant d'explorer virtuellement les espaces urbains, les monuments et le patrimoine historique de la cité royale du Bénin.",
    });
    return {
      ...seo,
      scripts: [{ type: "application/ld+json", children: JSON.stringify(HOME_JSON_LD) }],
    };
  },
  component: Index,
});

const PHASES = [
  { k: "A", t: "Architecture, identité, portail", s: "réalisé" },
  { k: "B", t: "Scène 3D interactive (personnage, collisions)", s: "réalisé" },
  { k: "C", t: "Import OSM : routes et bâtiments", s: "réalisé — centre-ville" },
  { k: "D", t: "Secteurs et chargement progressif", s: "réalisé — v1" },
  { k: "E", t: "Fiches de lieux, patrimoine, navigation", s: "partiel" },
  { k: "F", t: "Administration des données", s: "reportée (pas de base de données pour le moment)" },
  { k: "G", t: "Performance et extension de couverture", s: "à venir" },
  { k: "H", t: "Démonstration institutionnelle", s: "à venir" },
];

const contactSchema = z.object({
  name: z.string().trim().min(2, "Nom requis").max(100),
  org: z.string().trim().max(150).optional(),
  email: z.string().trim().email("Adresse invalide").max(255),
  message: z.string().trim().min(10, "Message trop court").max(2000),
});

function Index() {
  return (
    <div className="min-h-screen">
      <section className="relative min-h-[92vh] overflow-hidden bg-night text-night-foreground">
        <img src={hero} alt="Illustration d'ambiance d'une ville en terre rouge au crépuscule" width={1920} height={1088} className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-dusk" />
        <SiteHeader tone="dark" />
        <div className="relative z-10 mx-auto flex max-w-7xl flex-col justify-end px-5 pb-16 pt-24 md:pt-40">
          <p className="eyebrow text-accent">Bénin · Département du Zou</p>
          <h1 className="mt-4 max-w-4xl text-5xl font-bold leading-[1.02] md:text-7xl">
            La ville d'Abomey, reconstruite secteur par secteur.
          </h1>
          <p className="mt-6 max-w-2xl text-lg opacity-85">
            Une plateforme territoriale immersive qui assemble des données géographiques ouvertes, un monde 3D explorable et des contenus patrimoniaux sourcés.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="hero" size="xl"><Link to="/explorer"><Box /> Explorer Abomey</Link></Button>
            <Button asChild variant="glass" size="xl"><Link to="/patrimoine"><Landmark /> Découvrir le patrimoine</Link></Button>
            <Button asChild variant="glass" size="xl"><Link to="/carte"><MapIcon /> Explorer la carte</Link></Button>
          </div>
          <p className="mt-10 text-xs opacity-60">Image : illustration d'ambiance, non représentative d'un lieu précis.</p>
        </div>
      </section>
      <div className="kente-rule" />

      <section className="mx-auto grid max-w-7xl gap-12 px-5 py-24 md:grid-cols-[1fr_1.3fr]">
        <div>
          <p className="eyebrow text-primary">Le projet</p>
          <h2 className="mt-3 text-4xl font-bold">Un jumeau numérique honnête, conçu pour grandir.</h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          {[
            { i: Layers, t: "Secteurs géographiques", d: "La ville est découpée en 64 secteurs d'environ 550 m, chargés uniquement lorsqu'ils sont nécessaires." },
            { i: Database, t: "Données vérifiables", d: "Routes, bâtiments et lieux proviennent d'OpenStreetMap, avec date d'extraction et licence." },
            { i: ShieldCheck, t: "Vérifié vs provisoire", d: "Chaque bâtiment généré est marqué approximatif tant qu'il n'a pas été vérifié sur le terrain." },
            { i: Box, t: "Exploration à pied", d: "Un personnage à la troisième personne, au clavier ou au joystick tactile, parmi les bâtiments réels." },
          ].map(({ i: Icon, t, d }) => (
            <div key={t} className="border-l-2 border-primary pl-4">
              <Icon className="h-5 w-5 text-primary" />
              <h3 className="mt-2 text-lg font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-secondary text-secondary-foreground">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 md:grid-cols-2">
          <div>
            <p className="eyebrow text-accent">Histoire & culture</p>
            <h2 className="mt-3 text-4xl font-bold">Les Palais royaux d'Abomey</h2>
            <p className="mt-4 opacity-80">Ancienne capitale du royaume du Danxomè, Abomey abrite un ensemble palatial inscrit au patrimoine mondial. Nos contenus se limitent aux faits sourcés.</p>
            <Button asChild variant="hero" className="mt-8"><Link to="/patrimoine">Module patrimoine <ArrowRight /></Link></Button>
          </div>
          <ul className="space-y-5">
            {ROYAL_PALACES_FACTS.map((f) => (
              <li key={f.text} className="border-b border-secondary-foreground/20 pb-4">
                <p>{f.text}</p>
                <a href={f.source.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-accent underline">Source : {f.source.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-24">
        <p className="eyebrow text-primary">Tourisme</p>
        <h2 className="mt-3 max-w-2xl text-4xl font-bold">Préparer sa visite avec des lieux réellement cartographiés</h2>
        <p className="mt-4 max-w-2xl text-muted-foreground">Hébergements, office de tourisme, lieux de culte et sites patrimoniaux issus d'OpenStreetMap sont consultables sur la carte. Les informations pratiques (horaires, tarifs) ne sont pas affichées tant qu'elles n'ont pas été vérifiées auprès des acteurs locaux.</p>
        <Button asChild variant="outline" className="mt-6"><Link to="/carte">Ouvrir la carte <ArrowRight /></Link></Button>
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-24 md:grid-cols-2">
          <div>
            <p className="eyebrow text-primary">Méthodologie & précision</p>
            <h2 className="mt-3 text-4xl font-bold">Quatre niveaux de détail</h2>
            <p className="mt-4 text-muted-foreground">La plateforme distingue explicitement ce qui est importé, approximatif, vérifié ou en attente.</p>
            <Button asChild variant="outline" className="mt-6"><Link to="/donnees">Voir la couverture actuelle <ArrowRight /></Link></Button>
          </div>
          <ol className="space-y-4">
            {[
              ["N1", "Couverture géographique générale", "Emprise, grille de secteurs, routes"],
              ["N2", "Routes, bâtiments simplifiés", "Empreintes OSM extrudées — actuel"],
              ["N3", "Bâtiments détaillés, mobilier", "Après relevés terrain"],
              ["N4", "Sites emblématiques haute fidélité", "Sur relevés et autorisations"],
            ].map(([k, t, d]) => (
              <li key={k} className="flex gap-4">
                <span className="font-display text-2xl font-bold text-primary">{k}</span>
                <div><p className="font-semibold">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-5 py-24 md:grid-cols-2">
        <div>
          <p className="eyebrow text-primary">Prochaines étapes</p>
          <h2 className="mt-3 text-4xl font-bold">Feuille de route</h2>
          <ul className="mt-8 divide-y">
            {PHASES.map((p) => (
              <li key={p.k} className="flex items-center gap-4 py-3">
                <span className="grid h-8 w-8 place-items-center rounded-sm bg-primary text-sm font-bold text-primary-foreground">{p.k}</span>
                <span className="flex-1 text-sm font-medium">{p.t}</span>
                <span className="text-xs text-muted-foreground">{p.s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow text-primary">Partenaires institutionnels</p>
          <h2 className="mt-3 text-4xl font-bold">Construire ensemble</h2>
          <p className="mt-4 text-muted-foreground">Mairie, gestionnaires du patrimoine, acteurs du tourisme, universités et partenaires techniques : la précision de la plateforme dépend des relevés, documents et autorisations que vous pouvez apporter.</p>
          <ContactForm />
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function ContactForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  return (
    <form
      className="mt-8 grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        const r = contactSchema.safeParse(fd);
        if (!r.success) {
          setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
          return;
        }
        setErrors({});
        const form = e.currentTarget;
        setSending(true);
        void sendContribution({ name: r.data.name, org: r.data.org ?? "", email: r.data.email, message: r.data.message, _subject: "ABOMEY 3D — contact" }).then((ok) => {
          setSending(false);
          if (ok) { form.reset(); toast.success("Message envoyé. Merci !"); }
          else toast.error("L'envoi a échoué. Réessayez dans un instant.");
        });
      }}
    >
      <Input name="name" placeholder="Nom" aria-label="Nom" />
      {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
      <Input name="org" placeholder="Institution / organisation" aria-label="Organisation" />
      <Input name="email" type="email" placeholder="Email" aria-label="Email" />
      {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
      <Textarea name="message" placeholder="Votre message" rows={4} aria-label="Message" />
      {errors["message"] && <p className="text-xs text-destructive">{errors["message"]}</p>}
      <Button type="submit" className="justify-self-start" disabled={sending}>{sending ? "Envoi…" : "Envoyer"}</Button>
    </form>
  );
}
