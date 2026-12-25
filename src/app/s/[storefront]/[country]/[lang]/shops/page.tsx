import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { neighbours } from "@/lib/neighbours"
import { type Params, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // Not for search engines: each shop is found by its own pages, never by another shop's list.
  return { title: (await where(params)).t.otherShops, robots: { index: false } }
}
/** The other shops on the platform that chose to be found. The page never says who is signed in. */
export default async function Shops({ params }: { params: Params }) {
  const w = await where(params), { t, shop } = w, list = neighbours(w)
  if (!shop.access?.showsOthers) notFound()
  return <>
    <h1>{t.otherShops}</h1><p>{t.otherShopsWhy}</p>
    {!list.length && <p className="panel">{t.otherShopsNone}</p>}
    {list.map((s) => <section className="panel" key={s.id}>
      <h2 lang={s.language}>{s.name}</h2><p className="soft">{s.address}</p>{s.tagline && <p lang={s.language}>{s.tagline}</p>}
      <p className="row"><a className="button" href={s.url} hrefLang={s.language}>{t.visit} <span className="unseen">{s.name}</span></a>
        {s.signedIn && <a href={s.signedIn}>{t.visitSignedIn}<span className="unseen">: {s.name}</span></a>}</p>
    </section>)}
  </>
}
