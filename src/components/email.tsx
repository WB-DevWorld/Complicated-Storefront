import type { ReactNode } from "react"

/**
 * Cloudflare rewrites every email address in a page, and needs a script to put it back that our security
 * policy rightly refuses. Its own two remarks around an address tell it to leave that address alone.
 */
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const alone = (html: string) => ({ __html: `<!--email_off-->${html}<!--/email_off-->` })

/** An address people can write to. Too long for its place, it breaks after the @, and not off the edge of a phone. */
export function Email({ to, className = "", words }: { to: string; className?: string; words?: string }) {
  const [name = "", host = ""] = to.split("@")
  return <span className="email" dangerouslySetInnerHTML={alone(`<a class="${safe(`email ${className}`.trim())}" href="mailto:${safe(to)}"><span>${words && words.trim() !== to ? safe(words) : `${safe(name)}@<wbr>${safe(host)}`}</span></a>`)} />
}
const mark = (says: string) => <span hidden dangerouslySetInnerHTML={{ __html: `<!--${says}-->` }} />
/** Around a link that opens an email without an address, such as "send this to a friend". Cloudflare rewrites those too. */
export function AsWritten({ children }: { children: ReactNode }) {
  return <>{mark("email_off")}{children}{mark("/email_off")}</>
}
/** Words with somebody's address in them, such as the customer's own. No link. */
export function WithEmail({ children }: { children: string }) {
  return children.includes("@") ? <span dangerouslySetInnerHTML={alone(safe(children))} /> : children
}
