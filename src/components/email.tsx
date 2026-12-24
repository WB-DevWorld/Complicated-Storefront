/** An email address people can write to. Too long for its place, it breaks after the @, and not off the edge of a phone. */
export function Email({ to }: { to: string }) {
  const [name, host] = to.split("@")
  return <a className="email" href={`mailto:${to}`}><span>{name}@<wbr />{host}</span></a>
}
