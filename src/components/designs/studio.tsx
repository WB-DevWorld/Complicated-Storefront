import Link from "next/link"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { Icon } from "../icons"
import { Pending } from "../pending"
import type { CategoryTopProps } from "./home"

/** The parts of the studio design on a category's page. Its home page is in studio-home.tsx, its frame in studio-frame.tsx, its product page in src/themes/studio. */
/** A category's name on a band across the page, with one of its products and the way back up. */
export function StudioCategoryTop({ w, handle, title, example, up }: CategoryTopProps) {
  const picture = pictureFor(w.shop, w.lang, "category", handle, example)
  return <div className="band"><div className="wrap">
    {up && <Link className="up" href={w.path + up.tail} prefetch={false} aria-label={up.name}><Icon name="next" /><Pending /></Link>}<h1>{title}</h1>
    {picture && <span className="blob"><Picture picture={picture} alt="" sizes="(min-width: 900px) 20rem, 6rem" /></span>}
  </div></div>
}

type Seen = ReturnType<typeof pictureFor>
/** The staff's own picture fills the place. A product's stands in it, on a colour. */
export const Stage = ({ own, picture, sizes }: { own: Seen; picture: Seen; sizes: string }) => <span className={own ? "stage full" : "stage"}><Picture picture={own ?? picture} alt="" sizes={sizes} /></span>
