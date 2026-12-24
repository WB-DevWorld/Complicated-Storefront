import { z } from "zod"

/** Sign-in through AccessLobby. Left out, the shop has no account links and customers order as guests. */
export const authSettings = z.object({
  issuer: z.url(), api: z.url(), website: z.url(), clientId: z.string().min(1),
  /** Names the variable with the key that proves this app to AccessLobby. */
  privateKeyEnv: z.string().optional(),
  organizations: z.boolean().default(false),
}).optional()
