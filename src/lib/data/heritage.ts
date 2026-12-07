// Contenus patrimoniaux : uniquement des faits sourcés. Toute nouvelle entrée doit citer sa source.
export interface HeritageFact {
  text: string;
  source: { label: string; url: string };
}

const UNESCO = { label: "UNESCO — Centre du patrimoine mondial, fiche 323", url: "https://whc.unesco.org/fr/list/323/" };

export const ROYAL_PALACES_FACTS: HeritageFact[] = [
  { text: "Les Palais royaux d'Abomey sont inscrits sur la Liste du patrimoine mondial de l'UNESCO depuis 1985.", source: UNESCO },
  { text: "De 1625 à 1900, douze rois se sont succédé à la tête du puissant royaume d'Abomey.", source: UNESCO },
  { text: "Le site a figuré sur la Liste du patrimoine mondial en péril de 1985 à 2007, notamment après les dégâts d'une tornade en 1984.", source: UNESCO },
  { text: "Les bas-reliefs des palais constituent un témoignage historique majeur du royaume.", source: UNESCO },
];
