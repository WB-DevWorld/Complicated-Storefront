import { Picture } from "@/media/picture"
import type { pictureFor } from "@/media/pictures"

type Seen = ReturnType<typeof pictureFor>
/** The staff's own picture fills the place. A product's stands in it, on a colour. */
export const Stage = ({ own, picture, sizes }: { own: Seen; picture: Seen; sizes: string }) => <span className={own ? "stage full" : "stage"}><Picture picture={own ?? picture} alt="" sizes={sizes} /></span>
