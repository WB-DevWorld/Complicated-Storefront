import { useSyncExternalStore } from "react"

const never = () => () => {}
/** False until the page's script has taken over. Before that a click would do nothing, and a form would send itself with its words in the address. */
export const useAwake = () => useSyncExternalStore(never, () => true, () => false)
