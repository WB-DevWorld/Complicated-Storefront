import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Reach } from "@/components/help"
import { WantForm } from "@/components/wanted"
import { one, type Params, type Search, where } from "@/lib/page"
import { asksFor, known, wantDraft, wantSent } from "@/lib/wanted"
import type { Missing } from "@/settings/support"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.wantNew, robots: { index: false, follow: false } }
}
/** Asking for something the shop doesn't have. Opening the page tells nobody anything. */
export default async function WantedPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, t, path } = w, s = await searchParams
  if (!asksFor(shop)) notFound()
  if (wantSent(shop, one(s.sent))) return <><div className="panel" role="status"><h1>{t.wantSent}</h1><p>{t.wantSentBody}</p><p><Link className="button" href={path} prefetch={false}>{t.helpBack}</Link></p></div><Reach w={w} /></>
  // A product that isn't found, or a Medusa that is silent, still leaves the way to write what is wanted.
  const handle = one(s.product), about = (handle && await known(w, handle, one(s.v)).catch(() => null)) || undefined, missing: Missing = !about ? "new" : one(s.missing) === "version" ? "version" : "back"
  if (missing === "back" && about?.here) return <><h1>{about.title}</h1><p role="status">{t.wantHere}</p><p><Link className="button" href={`${path}/products/${encodeURIComponent(about.p.handle)}${about.v ? `?v=${encodeURIComponent(about.v.id)}` : ""}`} prefetch={false}>{t.wantHereGo}</Link></p></>
  return <WantForm w={w} missing={missing} about={about} what={one(s.what)?.slice(0, 200)} draft={await wantDraft(shop)} error={one(s.error)} today={new Date().toISOString().slice(0, 10)} />
}
