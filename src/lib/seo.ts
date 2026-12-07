/** Identité et métadonnées de référencement communes à toutes les pages. */
export const SITE_URL = "https://abomeytroisd.vercel.app";
export const SITE_NAME = "ABOMEY 3D";
export const OG_IMAGE = `${SITE_URL}/og-image.jpg`;
export const OG_IMAGE_ALT = "Ambiance d'une ville en terre rouge au crépuscule — illustration ABOMEY 3D";

type PageSeo = {
  title: string;
  description: string;
  /** Chemin de la page, ex. "/carte" (« / » pour l'accueil). */
  path: string;
  /** Titre dédié au partage (Open Graph / Twitter) ; sinon `title`. */
  shareTitle?: string;
  shareDescription?: string;
};

/** Construit les balises <head> (titre, description, canonique, Open Graph, Twitter) d'une page. */
export function pageHead({ title, description, path, shareTitle, shareDescription }: PageSeo) {
  const url = path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
  const ogTitle = shareTitle ?? title;
  const ogDescription = shareDescription ?? description;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: ogTitle },
      { property: "og:description", content: ogDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { name: "twitter:title", content: ogTitle },
      { name: "twitter:description", content: ogDescription },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

/** Données structurées Schema.org (JSON-LD) de l'accueil : site web + organisation du projet. */
export const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      inLanguage: "fr",
      description:
        "Plateforme immersive pour explorer virtuellement les espaces urbains, les monuments et le patrimoine historique d'Abomey, Bénin.",
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Tout navigateur web moderne",
      inLanguage: "fr",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      image: OG_IMAGE,
      offers: { "@type": "Offer", price: "0", priceCurrency: "XOF" },
    },
  ],
};
