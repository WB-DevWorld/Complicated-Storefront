import type { Metadata } from "next"
import type { ReactNode } from "react"
import "../(selling)/selling.css"
import "./help.css"

/** Help for people who run a store or sell in one. It opens without signing in, because somebody may be stuck before that. It knows nobody and shows nothing of a store. */
export const metadata: Metadata = { title: "Help", robots: "noindex, nofollow", referrer: "no-referrer" }
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><header className="top"><a href="/help"><b>Help</b></a></header><main>{children}</main></body></html>
}
