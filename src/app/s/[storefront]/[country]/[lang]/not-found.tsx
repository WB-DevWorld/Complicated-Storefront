import type { Metadata } from "next"

export const metadata: Metadata = { title: "This page does not exist / Cette page n’existe pas", robots: { index: false } }
/** The header above it, with its search box and categories, is the way on. */
export default function NotFound() {
  return <div className="nothing">
    <h1><span lang="en">This page does not exist</span><br /><span lang="fr">Cette page n’existe pas</span></h1>
    <p lang="en">It may have moved. Search for the product above.</p><p lang="fr">Elle a peut-être changé d’adresse. Cherchez le produit ci-dessus.</p>
  </div>
}
