import { places } from "../help/pages"
import { helpOn } from "../help/words"
import { HelpLink } from "./help-link"

/** The way to the help. Nothing at all while it is switched off. */
export const HelpHere = () => (helpOn() ? <HelpLink pages={places()} all="/help" /> : null)
