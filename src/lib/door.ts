import { doorSettings, type DoorSettings, type SignIn } from "@/settings/auth"
import type { Storefront } from "./config"

/** The door's own key, for its passes and the sign-ins it hands over. Nothing else is locked with it, so the platform can change it alone. */
export function doorSecret() {
  const key = process.env.SIGN_IN_DOOR_SECRET ?? ""
  if (key.length < 32 || key === process.env.SESSION_SECRET) throw new Error("SIGN_IN_DOOR_SECRET is not right: it needs a random value of its own, at least 32 letters long")
  return key
}

/**
 * The platform's sign-in door, as this server knows it: SIGN_IN_DOOR holds its settings as JSON, and SIGN_IN_DOOR_KEY
 * its private key, if one was registered. Without SIGN_IN_DOOR there is no door, and no shop may ask for it.
 */
let read: { text: string; settings: DoorSettings } | undefined
export function door(): DoorSettings | null {
  const text = process.env.SIGN_IN_DOOR?.trim()
  if (!text) return null
  doorSecret()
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
/** A shop whose sign-in was stopped is a shop without one. */
export const withoutStopped = <S extends Pick<Storefront, "signIn">>(shop: S): S => (shop.signIn && "door" in shop.signIn && shop.signIn.stopped ? { ...shop, signIn: undefined } : shop)
/** Whether the door asks a person before this shop learns who they are: a shop of an outside company, or one whose address somebody else holds. */
export function mustAsk(shop: Pick<Storefront, "signIn" | "publicOrigin">) {
  const { hostname } = new URL(shop.publicOrigin)
  return businessOf(shop) !== undefined || !door()!.own.some((o) => hostname === o || hostname.endsWith(`.${o}`))
}
export const businessOf = (shop: Pick<Storefront, "signIn">) => (shop.signIn && "door" in shop.signIn ? shop.signIn.business : undefined)
/** A shop that asks for a door this server doesn't have would send its customers nowhere. */
export function needsDoor(shop: Pick<Storefront, "signIn" | "publicOrigin">) {
  if (!usesDoor(shop)) return
  if (!door()) throw new Error("This server has no value for SIGN_IN_DOOR")
  if (mustAsk(shop) && !businessOf(shop)) throw new Error("This shop's address isn't the platform's own, so its sign-in must name the business that runs it")
}
/** What the door is asked for, or null when an address isn't the door's. */
export function doorStep(host: string, pathname: string) {
  const settings = door()
  if (!settings) return null
  const { host: name, pathname: at } = new URL(settings.address), base = at.replace(/\/$/, "")
  return host.toLowerCase() === name && pathname.startsWith(`${base}/`) && /^\/(sign-in|callback|agree|signed-out)$/.test(pathname.slice(base.length)) ? pathname.slice(base.length + 1) : null
}
