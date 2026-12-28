import type { Storefront } from "./config"

/** The names of keys and addresses that a shop's record may use, by what each is for. The rules about them are in published.ts. */
export type Role = "urlEnv" | "publishableKeyEnv" | "customerKeyEnv" | "edgeKeyEnv" | "privateKeyEnv" | "listsUrlEnv" | "listsKeyEnv" | "mailEnv" | "noticeKeyEnv" | "visitsUrlEnv"

export const namesIn = (s: Storefront | undefined): Record<Role, string | undefined> => ({ urlEnv: s?.medusa.urlEnv, publishableKeyEnv: s?.medusa.publishableKeyEnv, customerKeyEnv: s?.medusa.customerKeyEnv, edgeKeyEnv: s?.edgeKeyEnv, privateKeyEnv: s?.signIn && !("door" in s.signIn) ? s.signIn.privateKeyEnv : undefined, listsUrlEnv: s?.newsletter?.urlEnv, listsKeyEnv: s?.newsletter?.keyEnv, mailEnv: s?.orderEmails?.passwordEnv, noticeKeyEnv: s?.orderEmails?.noticeKeyEnv, visitsUrlEnv: s?.visitors?.urlEnv })
export const rolesOf = (s: Storefront | undefined) => Object.entries(namesIn(s)) as [Role, string | undefined][]
/** One brand's alone. With another shop's Medusa key, a record would show that brand's products. The rest are the platform's, and shops may share them. */
export const ALONE = { publishableKeyEnv: "_MEDUSA_KEY", customerKeyEnv: "_CUSTOMER_KEY", privateKeyEnv: "_SIGNIN_KEY", mailEnv: "_MAIL_PASSWORD" } as Partial<Record<Role, string>>
/** What a shop's own names begin with: shop `blue-door` has `BLUE_DOOR_MEDUSA_KEY`. */
export const ownName = (id: string, end: string) => id.toUpperCase().replaceAll("-", "_") + end
/** The names in a record that only one shop may use. */
export const namesAlone = (s: Storefront) => rolesOf(s).flatMap(([role, name]) => (name && ALONE[role] ? [name] : []))
/** The short name of the shop that such a name is made for, whether there is one or not. */
export const madeFor = (name: string) => { const end = Object.values(ALONE).find((e) => name.endsWith(e)); return end && name.slice(0, -end.length).toLowerCase().replaceAll("_", "-") }
