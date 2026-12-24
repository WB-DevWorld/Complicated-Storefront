import { z } from "zod"

/**
 * A picture that staff gave the dashboard: its fingerprint, size and name. The shop fetches it once,
 * keeps its own copy and serves it from its own address (src/media/own.ts), so nobody but the shop
 * talks to the dashboard. Anything else is an ordinary web address.
 */
export const OWN = /^own:\/\/\/([0-9a-f]{64})\/([1-9]\d{0,4})x([1-9]\d{0,4})\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/
export const pictureSource = z.url().refine((u) => !u.startsWith("own:") || OWN.test(u), "a picture from the dashboard, or a web address")
export const ownPicture = z.string().regex(OWN, "a picture from the dashboard")
