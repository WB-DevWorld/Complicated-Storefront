import { doorSettings, type DoorSettings, type SignIn } from "@/settings/auth"
import type { Storefront } from "./config"

/**
 * The platform's sign-in door, as this server knows it: SIGN_IN_DOOR holds its settings as JSON, and SIGN_IN_DOOR_KEY
 * its private key, if one was registered. Without SIGN_IN_DOOR there is no door, and no shop may ask for it.
 */
let read: { text: string; settings: DoorSettings } | undefined
export function door(): DoorSettings | null {
  const text = process.env.SIGN_IN_DOOR?.trim()
  if (!text) return null
  if (read?.text !== text) {
    // Without the value, which may hold what somebody pasted by mistake.
    try { read = { text, settings: doorSettings.parse(JSON.parse(text)) } } catch (error) { throw new Error(`SIGN_IN_DOOR is not right: ${error instanceof SyntaxError ? "it is not JSON" : [...new Set((error as { issues?: { path: PropertyKey[] }[] }).issues?.map((i) => i.path.join(".")) ?? [])].join(", ")}`) }
  }
  return read.settings
}
export const usesDoor = (shop: Pick<Storefront, "signIn">) => Boolean(shop.signIn && "door" in shop.signIn)
/** Where this shop's customers sign in: its own registration, or the door's. */
export function signInOf(shop: Pick<Storefront, "signIn">): SignIn | undefined {
  if (!shop.signIn) return undefined
  if (!("door" in shop.signIn)) return shop.signIn
  return door() ?? undefined
}
/** The other websites that signing in or out leads over. */
export function signInPlaces(shop: Pick<Storefront, "signIn">): string[] {
  const auth = signInOf(shop)
  return auth ? [new URL(auth.issuer).origin, ...(usesDoor(shop) ? [new URL(door()!.address).origin] : [])] : []
}
/** A shop that asks for a door this server doesn't have would send its customers nowhere. */
export function needsDoor(shop: Pick<Storefront, "signIn">) {
  if (usesDoor(shop) && !door()) throw new Error("This server has no value for SIGN_IN_DOOR")
}
/** What the door is asked for, or null when an address isn't the door's. */
export function doorStep(host: string, pathname: string) {
  const settings = door()
  if (!settings) return null
  const { host: name, pathname: at } = new URL(settings.address), base = at.replace(/\/$/, "")
  return host.toLowerCase() === name && pathname.startsWith(`${base}/`) && /^\/(sign-in|callback|signed-out)$/.test(pathname.slice(base.length)) ? pathname.slice(base.length + 1) : null
}
