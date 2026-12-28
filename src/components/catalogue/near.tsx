import Link from "next/link"
import { type Below, kindsBelow } from "@/commerce/list"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { designText } from "@/text/designs"
import { listOf } from "../designs/shared"
import { Pending } from "../pending"
import type { Branch } from "./tree"

type Where = ReturnType<typeof place>

/** Categories above a list: as words, or in some designs each with a picture and a count. */
export async function KindsBelow({ w, links, seen }: { w: Where; links: Below[]; seen: ReturnType<typeof kindsBelow>["seen"] }) {
  if (!links.length) return null
  if (!listOf(w.shop.brand.design).pictured) return <ul className="subs below">{links.map((c) => <li key={c.id}><Link href={c.href} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul>
  return <ul className="subs seen">{(await seen()).map((c) => <li key={c.id}><Link href={c.href} prefetch={false}>
    <Picture picture={pictureFor(w.shop, w.lang, "category", c.handle, c.example)} alt="" sizes="7rem" /><strong>{c.name}</strong>{c.count !== undefined && <span className="soft">{designText(w.lang).products(c.count)}</span>}<Pending />
  </Link></li>)}</ul>
}
/** The same for categories that a design picks itself. */
export const Subs = ({ w, below }: { w: Where; below: Branch[] }) => <KindsBelow w={w} {...kindsBelow(w, below)} />
