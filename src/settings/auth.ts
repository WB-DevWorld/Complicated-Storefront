import { z } from "zod"

const server = z.url().refine((u) => new URL(u).origin === u, "an origin without a path")
/** Sign-in with AccessLobby. Left out, the shop has no sign-in and customers order as guests. */
export const authSettings = z.object({
  /** The address that signs people in, exactly as AccessLobby publishes it. */
  issuer: z.url(),
  api: server,
  /** AccessLobby's own website, where people change their name, email and password. */
  website: server,
  clientId: z.string().regex(/^[a-z0-9_-]{1,80}$/),
  /** Names the variable with this shop's private key, if one was registered with AccessLobby. */
  privateKeyEnv: z.string().optional(),
  /** Business accounts: read the one organization the person chose to share. Needs AccessLobby's memberships v0.3. */
  organizations: z.boolean().default(false),
}).optional()
