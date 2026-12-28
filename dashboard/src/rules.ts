import type { TextFieldSingleValidation } from "payload"
import { TARGET } from "@/settings/content"

/** Rules and menus that fields in several forms share. */
/** A field with a rule of its own loses Payload's, so this looks at the length too. */
export const fits = (rule: RegExp, say: string): TextFieldSingleValidation => (v, { required, maxLength }) => (!v ? (required ? "Please fill this in" : true) : maxLength && v.length > maxLength ? `At most ${maxLength} letters` : rule.test(v) || say)
export const target = fits(TARGET, "A page of the shop, such as /pages/returns, or an address that starts with https://")
/** Beside the address of a link: the shop's own places to choose from. */
export const goes = { components: { afterInput: ["/components/places#LinkPlaces"] } }
/** A closed row says what is in it. */
export const named = (what: string) => ({ RowLabel: { path: "/components/row#RowName", clientProps: { what } } })
