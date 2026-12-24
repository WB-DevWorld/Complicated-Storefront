/** Every product picture goes through here, so sizes, formats and fallbacks are decided once. */
export function Picture({ src, alt, first = false }: { src: string | null; alt: string; first?: boolean }) {
  return src ? <img className="pic" src={src} alt={alt} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} /> : <span className="pic" />
}
