import Link from "next/link"
import { Icon } from "@/components"
import type { CategoryTopProps } from "@/components/designs/home"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"

/** The name of the category on the shop's colour, the way back up, and one of its products. */
export function AtlasCategoryTop({ w: { shop, lang, path }, handle, title, example, up }: CategoryTopProps) {
  const picture = pictureFor(shop, lang, "category", handle, example)
  return <div className="kindtop">
    <div>{up && <Link href={path + up.tail} prefetch={false}><Icon name="next" />{up.name}</Link>}<h1>{title}</h1></div>
    {picture && <Picture picture={picture} alt="" sizes="10rem" priority={false} />}
  </div>
}
