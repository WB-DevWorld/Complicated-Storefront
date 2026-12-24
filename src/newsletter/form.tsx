import Link from "next/link"
import type { place } from "@/lib/page"
import { newsletterText } from "@/text/newsletter"
import { newsletterOf } from "./service"

type Where = ReturnType<typeof place>

/** It works without scripts. `trap` is a box that people don't see and robots fill in. */
export function JoinForm({ w }: { w: Where }) {
  const t = newsletterText(w.lang, w.shop.name), privacy = w.shop.content.pages.find((p) => /^privacy(-policy)?$/.test(p.name))
  return <form className="join" method="post" action={`${w.path}/newsletter/join`}>
    <label>{t.email}<input name="email" type="email" autoComplete="email" required maxLength={200} /></label>
    <button>{t.join}</button>
    <label className="trap" aria-hidden="true">{t.leaveEmpty}<input name="nickname" tabIndex={-1} autoComplete="off" /></label>
    <p className="soft">{t.consent}{privacy && <> <Link href={`${w.path}/pages/${privacy.name}`} prefetch={false}>{t.privacy}</Link></>}</p>
  </form>
}
/** Above the footer of every page and in every design. The same for everybody, so a page can still be kept for all. */
export function NewsletterBand({ w }: { w: Where }) {
  return newsletterOf(w.shop) ? <section className="news" aria-labelledby="news"><div className="wrap">
    <h2 id="news">{newsletterText(w.lang, w.shop.name).title}</h2><JoinForm w={w} />
  </div></section> : null
}
