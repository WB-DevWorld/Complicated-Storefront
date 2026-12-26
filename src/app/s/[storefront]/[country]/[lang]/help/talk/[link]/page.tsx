import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Reach, TalkPage } from "@/components/help"
import { one, type Search, where } from "@/lib/page"
import { keepsList, openTalk, talkOf } from "@/lib/requests"

type Params = Promise<{ storefront: string; country: string; lang: string; link: string }>
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // Its address opens it, so no other website may learn it from a visitor who follows a link.
  return { title: (await where(params)).t.talkTitle, robots: { index: false, follow: false }, referrer: "no-referrer" }
}
/** One customer's conversation with the shop, for whoever has its locked link. */
export default async function Conversation({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { link } = await params, s = await searchParams, ref = keepsList(w.shop) ? openTalk(w.shop, link) : null
  if (!ref) notFound()
  const talk = await talkOf(w.shop, ref).catch(() => undefined)
  if (talk === null) notFound()
  if (!talk) return <><h1>{w.t.talkTitle}</h1><p role="alert">{w.t.talkAway}</p><Reach w={w} /></>
  return <><TalkPage w={w} talk={talk} here={`${w.path}/help/talk/${link}`} fresh={one(s.new) === "1"} error={one(s.error)} /><p><Link href={`${w.path}/help`} prefetch={false}>{w.t.talkNew}</Link></p></>
}
