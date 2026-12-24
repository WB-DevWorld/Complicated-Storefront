import { z } from "zod"

/** Where pictures and videos may come from, and how they are sized. */
export const mediaSettings = z.object({}).prefault({})
