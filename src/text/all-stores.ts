/** Words of the pages that search all shops at once and compare what they ask for the same product, and of the page about one seller. */
const en = {
  allTitle: "Search all shops", allWhy: "One search through this shop and the others on the platform. You buy from the shop you choose, in its own basket.", allWhat: "What are you looking for?",
  allRead: "We searched for", allSilent: "We can’t search the other shops just now. Please try again in a minute.", allThis: "This shop", allEvery: "All shops", allMore: "more than", allAlso: "Search the other shops too",
  offersIn: "Compare {count} offers", offersTitle: "Offers for the same product", offersWhy: "The same product, as each shop sells it now. Delivery is added by the shop you buy from, and the price there is the one that counts.",
  offersMoney: "Prices in different currencies stand apart: they can’t be compared as they are.", offersNone: "No shop sells this to your country now.", offersGo: "See it in the shop", offersShop: "Shop", offersPrice: "Price", offersStock: "Stock",
  sellerIs: "Seller", sellerSince: "Sells in this shop since {date}", sellerOwn: "The shop’s own company", sellerSilent: "We can’t show this seller just now. Please try again in a minute.",
}
// Written by a machine. A French speaker checks it before a French-speaking country can pay.
const fr: Record<keyof typeof en, string> = {
  allTitle: "Rechercher dans toutes les boutiques", allWhy: "Une seule recherche dans cette boutique et dans les autres de la plateforme. Vous achetez à la boutique de votre choix, dans son propre panier.", allWhat: "Que cherchez-vous ?",
  allRead: "Nous avons cherché", allSilent: "La recherche dans les autres boutiques n’est pas possible pour le moment. Réessayez dans une minute.", allThis: "Cette boutique", allEvery: "Toutes les boutiques", allMore: "plus de", allAlso: "Chercher aussi dans les autres boutiques",
  offersIn: "Comparer {count} offres", offersTitle: "Offres pour le même produit", offersWhy: "Le même produit, tel que chaque boutique le vend maintenant. La livraison est ajoutée par la boutique où vous achetez, et c’est son prix qui compte.",
  offersMoney: "Les prix dans des monnaies différentes sont à part : ils ne se comparent pas tels quels.", offersNone: "Aucune boutique ne vend ce produit dans votre pays pour le moment.", offersGo: "Voir dans la boutique", offersShop: "Boutique", offersPrice: "Prix", offersStock: "Stock",
  sellerIs: "Vendeur", sellerSince: "Vend dans cette boutique depuis {date}", sellerOwn: "L’entreprise de la boutique elle-même", sellerSilent: "Nous ne pouvons pas afficher ce vendeur pour le moment. Réessayez dans une minute.",
}
export default { en, fr }
