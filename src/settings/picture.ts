import { z } from "zod"

/**
 * A picture that staff gave the dashboard: its fingerprint, size and name. The shop fetches it once,
 * keeps its own copy and serves it from its own address (src/media/own.ts), so nobody but the shop
 * talks to the dashboard. Anything else is an ordinary web address.
 */
export const OWN = /^own:\/\/\/([0-9a-f]{64})\/([1-9]\d{0,4})x([1-9]\d{0,4})\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/
/** The same, or a seller's picture as `offer` in the back end's engine writes it into Medusa: without its size, which nobody there knows. */
export const KEPT = /^own:\/\/\/([0-9a-f]{64})(?:\/[1-9]\d{0,4}x[1-9]\d{0,4})?\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/
/** A small drawing written out in the record itself. It has no address of its own, so the shop gives it one: /icons/logo.svg. */
export const DRAWN = /^data:image\/svg\+xml;base64,([A-Za-z0-9+/]{16,24000}={0,2})$/
export const pictureSource = z.url().refine((u) => (u.startsWith("own:") ? OWN.test(u) : !u.startsWith("data:") || DRAWN.test(u)), "a picture from the dashboard, a web address, or a small SVG drawing")
export const ownPicture = z.string().regex(OWN, "a picture from the dashboard")
