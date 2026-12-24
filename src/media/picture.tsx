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
/** Every product picture goes through here, so sizes, formats and fallbacks are decided once. */
export function Picture({ picture, src, alt, sizes = "100vw", priority, first }: Props) {
  const given = picture ?? src
  if (!given) return <span className="pic" />
  const p: Shown = typeof given === "string" ? { src: given } : given
  const main = priority ?? first ?? false
  return <img className="pic" loading={main ? "eager" : "lazy"} fetchPriority={main ? "high" : "auto"} decoding="async"
    sizes={p.srcSet ? sizes : undefined} srcSet={p.srcSet} src={p.src} width={p.width} height={p.height} alt={alt} />
}
