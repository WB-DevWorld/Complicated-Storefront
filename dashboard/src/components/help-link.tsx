"use client"
import { usePathname, useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { helpFor } from "../help/words"

type Pages = { to: string; at: string[] }[]
function Link({ pages, all }: { pages: Pages; all: string }) {
  const to = helpFor(pages, usePathname(), useSearchParams().toString())
  // In a tab of its own, so that a form somebody has begun stays as it is.
  return <a className="help-link" href={to ?? all} target="_blank" rel="noopener">Help{to && <span className="help-link__more"> with this page</span>}<span className="unseen"> (new tab)</span></a>
}
/** In the header of every page of a store or a seller. Which page of help it opens goes by the screen it stands on. */
export const HelpLink = (x: { pages: Pages; all: string }) => <Suspense>{<Link {...x} />}</Suspense>
