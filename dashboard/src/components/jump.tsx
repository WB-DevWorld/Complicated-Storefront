"use client"
import { useDocumentInfo } from "@payloadcms/ui"
import { useEffect } from "react"
import { TABS } from "../todo"

/** Opens the part of the form that a link names, such as #words:content__home. */
export function Jump() {
  const { id } = useDocumentInfo()
  useEffect(() => {
    const go = () => {
      const [tab = "", field] = decodeURIComponent(location.hash.slice(1)).split(":"), label = TABS[tab as keyof typeof TABS]
      if (!label) return
      const button = [...document.querySelectorAll<HTMLButtonElement>(".tabs-field__tab-button")].find((b) => b.textContent?.trim().startsWith(label))
      button?.click()
      if (field) setTimeout(() => { const at = document.getElementById(`field-${field}`); at?.scrollIntoView({ block: "center" }); (at?.matches("input,textarea,select") ? at : at?.querySelector<HTMLElement>("input,button"))?.focus({ preventScroll: true }) }, 250)
    }
    const timer = setTimeout(go, 150)
    addEventListener("hashchange", go)
    return () => { clearTimeout(timer); removeEventListener("hashchange", go) }
  }, [id])
  return null
}
