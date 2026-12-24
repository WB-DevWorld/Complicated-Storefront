"use client"
import { type ReactNode, useEffect } from "react"

/** Some of Payload's buttons are only a drawing, so a screen reader has nothing to say. This gives them their words. */
const WORDS: Record<string, string> = {
  ".toolbar-popup__button-bold": "Bold", ".toolbar-popup__button-italic": "Italic", ".toolbar-popup__button-link": "Link", ".ContentEditable__root": "Text",
  ".doc-controls__popup .popup-button": "More", ".btn--withPopup .popup-button": "More ways to publish", ".clipboard-action__popup .popup-button": "Copy or paste all", ".array-actions .popup-button, .array-actions__button": "Move, copy or remove",
  ".collapsible__drag": "Drag to another place", ".date-time-picker__clear-button": "Empty the date", ".table tbody input[type=checkbox]": "Choose this row", ".table thead input[type=checkbox]": "Choose every row",
  "#live-preview-iframe": "The draft, as customers would see it", ".toolbar-input": "Size in pixels",
}
function name(root: ParentNode) {
  for (const [where, words] of Object.entries(WORDS)) for (const at of root.querySelectorAll(where)) if (!at.hasAttribute("aria-label")) at.setAttribute("aria-label", words)
  for (const at of root.querySelectorAll<HTMLInputElement>(".rs__input:not([aria-label]), .date-time-picker input:not([aria-label])")) {
    const label = at.closest(".field-type")?.querySelector(".field-label")?.textContent?.replace("*", "").trim()
    if (label) at.setAttribute("aria-label", label)
  }
}
export function Names({ children }: { children: ReactNode }) {
  useEffect(() => {
    let waiting = 0
    const soon = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; name(document) }) }
    const watch = new MutationObserver(soon)
    watch.observe(document.body, { childList: true, subtree: true }); soon()
    return () => { watch.disconnect(); cancelAnimationFrame(waiting) }
  }, [])
  return children
}
