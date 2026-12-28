"use client"
import { useCallback, useState } from "react"
import type { Shown } from "./pictures"

type Props = {
  /** From picturesOf() or show(). A plain address is shown as it is. */
  picture?: Shown | string | null
  /** What the picture shows. Empty when the words beside it already say it. */
  alt: string
  /** How wide it is on the page, as in "(min-width: 800px) 50vw, 100vw". */
  sizes?: string
  /** For the one main picture at the top of a page. */
  priority?: boolean
  /** The earlier names of `picture` and `priority`. */
  src?: string | null
  first?: boolean
}
/**
 * Whether the picture at this address could not be shown, such as one that was taken down. It may have
 * failed before the page's scripts ran, so the picture is asked once when it is found on the page.
 */
function useGone(address: string | undefined) {
  const [gone, setGone] = useState<string>()
  const ref = useCallback((img: HTMLImageElement | null) => { if (img?.complete && !img.naturalWidth) img.decode().catch(() => setGone(address)) }, [address])
  return { gone: gone !== undefined && gone === address, watch: { ref, onError: () => setGone(address) } }
}

/** Every product picture goes through here, so sizes, formats and fallbacks are decided once. */
export function Picture({ picture, src, alt, sizes = "100vw", priority, first }: Props) {
  const given = picture ?? src
  const p: Shown | undefined = !given ? undefined : typeof given === "string" ? { src: given } : given
  const { gone, watch } = useGone(p?.src)
  if (!p || gone) return <span className="pic" {...(gone && alt ? { role: "img", "aria-label": alt } : {})} />
  const main = priority ?? first ?? false
  return <img {...watch} className="pic" loading={main ? "eager" : "lazy"} fetchPriority={main ? "high" : "auto"} decoding="async"
    sizes={p.srcSet ? sizes : undefined} srcSet={p.srcSet} src={p.src} width={p.width} height={p.height} alt={alt} />
}

/** A picture inside a product's own text. One that can't be shown leaves nothing behind. */
export function TextPicture({ src, alt }: { src: string; alt: string }) {
  const { gone, watch } = useGone(src)
  return gone ? null : <img {...watch} src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
}
