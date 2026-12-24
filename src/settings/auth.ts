import { z } from "zod"

/** Sign-in. Left out, the shop has no sign-in and customers order as guests. */
export const authSettings = z.object({}).optional()
