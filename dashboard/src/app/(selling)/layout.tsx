import type { Metadata } from "next"
import { headers } from "next/headers"
import type { ReactNode } from "react"
import { HelpHere } from "../../components/help"
import { sellerNow } from "../../sellers"
import "./selling.css"

/** For people who sell in a store. They are no staff, so nothing of the dashboard itself is loaded here. */
export const metadata: Metadata = { title: "Selling", robots: "noindex, nofollow", referrer: "no-referrer" }
export default async function Layout({ children }: { children: ReactNode }) {
  const { person } = await sellerNow(await headers())
  return <html lang="en"><body>
    <header className="top"><a href="/selling"><b>Selling</b></a><HelpHere />{person && <form method="post" action="/auth/sign-out"><span>{person.name}</span> <button className="btn btn--style-secondary btn--size-small">Sign out</button></form>}</header>
    <main>{children}</main></body></html>
}
