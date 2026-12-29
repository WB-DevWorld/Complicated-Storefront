import type { Language } from "@/lib/config"

/** Words of the job lists. {braces} are filled in by the page. What a job and its parts are called is in the shop's record. */
const en = {
  others: "Other jobs",
  sizes: "How large is it?", inMetres: "In metres. A half is 0.5.",
  length: "Length", width: "Width", height: "Height", area: "Or the area of the walls, in m²", areaFloor: "Or the area, in m²", areaHelp: "If you know it already. Count the doors and windows in: we take them off.", doors: "Doors", windows: "Windows",
  coats: "Coats", ceiling: "The ceiling too", count: "Make my list", again: "Count again",
  check: "Please check the marked boxes.", f_empty: "We need this to count.", f_number: "Write a number we can use, such as 4.5.", f_openings: "Your doors and windows take up the whole wall. Please check the numbers.",
  most: "At most {n}.",
  takes: "What goes into it", extra: "if you need it",
  list: "Your list", start: "We start with the shop's own choice, or else with the cheapest that is enough.",
  forArea: "About {amount} for {area} m², {coats}.", forAreaOnce: "About {amount} for {area} m².", coat: "one coat", manyCoats: "{n} coats", litre: "litre", litres: "litres",
  saysL: "{n} m² for each litre and coat, from the product's own details.", sayskg: "{n} m² for each kg, from the product's own details.", sayspack: "{n} m² in each pack, from the product's own details.",
  tookL: "The product doesn't say how far it goes, so we counted {n} m² for each litre and coat.", tookkg: "The product doesn't say how far it goes, so we counted {n} m² for each kg.",
  holds: "That is {n} {unit} in all.",
  another: "Choose another ({n})", chosen: "in your list", remove: "Take off the list", putBack: "Put on the list", off: "Not in your list. Not in the total.",
  changed: "The one you chose can't be had in this amount now, so this is another.",
  m_none: "This shop doesn't sell this at the moment. It is not in the total.", m_out: "Out of stock at the moment. It is not in the total.", m_few: "There is not enough of it in stock for this job. It is not in the total.",
  m_away: "We don't send this to your country, or have to check first. It is not in the total.",
  m_unknown: "The product doesn't say how much is in a pack, so we can't count it. It is not in the total.", m_unsized: "To count this we need the length and the width too. It is not in the total.",
  see: "Look at {product}", total: "Total for {n} products", totalOne: "Total for one product", before: "Before delivery. Prices and stock of today.", nothing: "There is nothing in your list that we can sell you now.",
  how: "How we counted", walls: "Walls: about {n} m².", less: "Taken off: {doors} for each door and {windows} for each window.", ceilingArea: "Ceiling: about {n} m².", floorArea: "Floor: about {n} m².", typed: "We used the area you typed for the walls.",
  spare: "{n}% more than that, for losses and corners.", rough: "This is an estimate. Rough, bare or dark walls take more. Read the label before you buy, and ask us when you are not sure.",
}
// Written by a machine, like the shop's other French words, and to be checked with them.
const fr: typeof en = {
  others: "Autres travaux",
  sizes: "Quelles sont les dimensions ?", inMetres: "En mètres. Un demi s’écrit 0,5.",
  length: "Longueur", width: "Largeur", height: "Hauteur", area: "Ou la surface des murs, en m²", areaFloor: "Ou la surface, en m²", areaHelp: "Si vous la connaissez déjà. Comptez aussi les portes et fenêtres : nous les déduisons.", doors: "Portes", windows: "Fenêtres",
  coats: "Couches", ceiling: "Le plafond aussi", count: "Faire ma liste", again: "Recalculer",
  check: "Vérifiez les cases signalées.", f_empty: "Il nous faut ceci pour calculer.", f_number: "Écrivez un nombre utilisable, par exemple 4,5.", f_openings: "Vos portes et fenêtres occupent tout le mur. Vérifiez les nombres.",
  most: "Au plus {n}.",
  takes: "Ce qu’il faut", extra: "si nécessaire",
  list: "Votre liste", start: "Nous commençons par le choix de la boutique, sinon par le moins cher qui suffit.",
  forArea: "Environ {amount} pour {area} m², {coats}.", forAreaOnce: "Environ {amount} pour {area} m².", coat: "une couche", manyCoats: "{n} couches", litre: "litre", litres: "litres",
  saysL: "{n} m² par litre et par couche, d’après la fiche du produit.", sayskg: "{n} m² par kg, d’après la fiche du produit.", sayspack: "{n} m² par paquet, d’après la fiche du produit.",
  tookL: "Le produit n’indique pas son rendement : nous avons compté {n} m² par litre et par couche.", tookkg: "Le produit n’indique pas son rendement : nous avons compté {n} m² par kg.",
  holds: "Cela fait {n} {unit} en tout.",
  another: "En choisir un autre ({n})", chosen: "dans votre liste", remove: "Retirer de la liste", putBack: "Mettre dans la liste", off: "Pas dans votre liste. Non compté dans le total.",
  changed: "Celui que vous aviez choisi n’est plus disponible en cette quantité ; en voici un autre.",
  m_none: "Cette boutique ne vend pas cela pour le moment. Non compté dans le total.", m_out: "En rupture de stock pour le moment. Non compté dans le total.", m_few: "Il n’y en a pas assez en stock pour ces travaux. Non compté dans le total.",
  m_away: "Nous n’envoyons pas cela dans votre pays, ou devons d’abord vérifier. Non compté dans le total.",
  m_unknown: "Le produit n’indique pas ce que contient un paquet : nous ne pouvons pas le calculer. Non compté dans le total.", m_unsized: "Pour le calculer, il nous faut aussi la longueur et la largeur. Non compté dans le total.",
  see: "Voir {product}", total: "Total pour {n} produits", totalOne: "Total pour un produit", before: "Avant livraison. Prix et stock du jour.", nothing: "Rien dans votre liste ne peut vous être vendu maintenant.",
  how: "Comment nous avons compté", walls: "Murs : environ {n} m².", less: "Déduits : {doors} par porte et {windows} par fenêtre.", ceilingArea: "Plafond : environ {n} m².", floorArea: "Sol : environ {n} m².", typed: "Nous avons pris la surface de murs que vous avez indiquée.",
  spare: "{n} % de plus, pour les pertes et les angles.", rough: "C’est une estimation. Un mur rugueux, nu ou foncé en demande plus. Lisez l’étiquette avant d’acheter, et demandez-nous en cas de doute.",
}
const all: Record<Language, typeof en> = { en, fr }
export const jobsText = (language: Language) => all[language]
