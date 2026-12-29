import type { Metadata } from "next"
import { headers } from "next/headers"
import type { ReactNode } from "react"
import { personNow } from "../../businesses"
import { HelpHere } from "../../components/help"
import "../(selling)/selling.css"
import "./business.css"

/** For the people of a business. Most are no staff here, so nothing of the dashboard itself is loaded. */
export const metadata: Metadata = { title: "Businesses and their people", robots: "noindex, nofollow", referrer: "no-referrer" }
export default async function Layout({ children }: { children: ReactNode }) {
  const { person } = await personNow(await headers())
  return <html lang="en"><body>
    <header className="top"><a href="/business"><b>Businesses and their people</b></a><HelpHere />{person && <form method="post" action="/auth/sign-out"><span>{person.name ?? "Signed in"}</span> <button className="btn btn--style-secondary btn--size-small">Sign out</button></form>}</header>
    <main>{children}</main></body></html>
}
