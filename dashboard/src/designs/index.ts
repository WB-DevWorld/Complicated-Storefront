import type { StaticImageData } from "next/image"
import type { Design } from "@/settings/brand"
import atlas from "./atlas.webp"
import bloom from "./bloom.webp"
import clay from "./clay.webp"
import folio from "./folio.webp"
import market from "./market.webp"
import studio from "./studio.webp"
import volt from "./volt.webp"

/** A picture of each design's front page, for choosing: `node tests/design-pictures.mts <design>` takes it. A design without one gets a drawing. */
export const pictures: Partial<Record<Design, StaticImageData>> = { market, studio, bloom, volt, folio, clay, atlas }
