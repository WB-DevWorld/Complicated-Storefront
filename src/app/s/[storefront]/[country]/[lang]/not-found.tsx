import type { Metadata } from "next"

export const metadata: Metadata = { title: "This page does not exist / Cette page n’existe pas", robots: { index: false } }
/**
 * Next draws this beside every page and tells it nothing about the shop, so it is short and in both languages.
 * The stylesheet shows the page's own language, and under it the ways on that the layout has ready (WaysOn).
 */
export default function NotFound() {
  return <div className="nothing missing">
    <h1><span lang="en">This page does not exist</span> <span lang="fr">Cette page n’existe pas</span></h1>
    <p lang="en">It may have moved. Search for the product above.</p><p lang="fr">Elle a peut-être changé d’adresse. Cherchez le produit ci-dessus.</p>
  </div>
}
