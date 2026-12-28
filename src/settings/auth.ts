import { z } from "zod"

const server = z.url().refine((u) => new URL(u).origin === u, "an origin without a path")
/** Where AccessLobby is, and the name it knows us by. */
const registration = {
  /** The address that signs people in, exactly as AccessLobby publishes it. */
  issuer: z.url(),
  api: server,
  /** AccessLobby's own website, where people change their name, email and password. */
  website: server,
  clientId: z.string().regex(/^[a-z0-9_-]{1,80}$/),
  /** Business accounts: read the one organization the person chose to share. Needs AccessLobby's memberships v0.3. */
  organizations: z.boolean().default(false),
}
/** The shop has a registration of its own at AccessLobby, for its one address. */
const own = z.object({
  ...registration,
  /** Names the variable with this shop's private key, if one was registered with AccessLobby. */
  privateKeyEnv: z.string().optional(),
})
/**
 * The platform's sign-in door: one registration for every shop that says `{ "door": true }`, whatever its web domain
 * (src/auth/door.ts). It is a setting of the server, SIGN_IN_DOOR, never of a shop.
 */
export const doorSettings = z.object({
  ...registration,
  /**
   * Host names that the platform's owner holds, each with everything below it. A store anywhere else has an owner who
   * decides where its name points, so the door asks each person before that store learns who they are.
   */
  own: z.array(z.string().regex(/^([a-z0-9-]+\.)+[a-z0-9-]+$/)).default([]),
  /** Where it is, such as https://sign-in.example.com. A path is allowed. */
  address: z.url().refine((u) => { const { origin, pathname } = new URL(u); return u === origin || (u === origin + pathname && /^(\/[a-z0-9-]+)+$/.test(pathname)) }, "an address without a slash at the end"),
})
export type DoorSettings = z.infer<typeof doorSettings>
export type SignIn = z.infer<typeof own>
const doorOf = z.strictObject({
  door: z.literal(true),
  /** The outside company that runs this shop, as its customers know it. The door names it and asks each person first, wherever the shop is. */
  business: z.string().trim().min(2).max(100).optional(),
  /** Nobody signs in here from now on. It counts at once, and nothing else in the record changes. */
  stopped: z.boolean().optional(),
})
/** Sign-in with AccessLobby. Left out, the shop has no sign-in and customers order as guests. */
export const authSettings = z.union([doorOf, own]).optional()
