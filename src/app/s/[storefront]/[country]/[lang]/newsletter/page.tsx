import { WithEmail } from "@/components/email"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { one, type Params, type Search, where } from "@/lib/page"
import { JoinForm } from "@/newsletter/form"
import { emailIn } from "@/newsletter/pass"
import { newsletterOf } from "@/newsletter/service"
import { newsletterText } from "@/text/newsletter"

// The link in the email ends in a private pass, so no other site may see this page's address.
export const metadata: Metadata = { robots: { index: false }, referrer: "same-origin" }

/** The link in the email only opens this page. Mail programs open links by themselves, so a person presses the button. */
export default async function Newsletter({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), s = await searchParams, t = newsletterText(w.lang, w.shop.name)
  if (!newsletterOf(w.shop)) notFound()
  const pass = one(s.pass), email = emailIn(w.shop, pass)
  const code = one(s.error) ?? (pass && !email ? "old" : undefined), problem = code && `e_${code}` in t ? t[`e_${code}` as keyof typeof t] : undefined
  const on = email ? "confirm" : one(s.done) ? "done" : one(s.sent) ? "sent" : null
  return <div className="panel joining">
    <h1>{on ? t[`${on}Title`] : t.title}</h1>
    {problem && <p className="notice" role="alert">{problem}</p>}
    {on && <p>{t[`${on}Body`]}</p>}
    {email && <form method="post" action={`${w.path}/newsletter/confirm`}><p><strong><WithEmail>{email}</WithEmail></strong></p><input type="hidden" name="pass" value={pass} /><button>{t.confirm}</button></form>}
    {on ? on !== "confirm" && <p><Link href={w.path}>{t.keepShopping}</Link></p> : <JoinForm w={w} />}
  </div>
}
