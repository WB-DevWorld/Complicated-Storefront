"use client"
import { useForm, useFormFields } from "@payloadcms/ui"
import { useEffect, useState } from "react"

/**
 * Payload 3.97 can leave a new row grey for good. A row is filled by the server's answer to a change,
 * and a row added in the quarter second before an earlier answer arrives is taken for part of that answer,
 * so nobody asks for it. This asks again while a row waits. Payload has repaired it after 3.97:
 * take this away with that update, and run "fills a part that was added while an answer was on its way".
 */
export function Unstick() {
  const { dispatchFields, getFields } = useForm(), [asked, setAsked] = useState(0)
  const waiting = useFormFields(([fields]) => Object.entries(fields).filter(([, f]) => f?.rows?.some((r) => r.isLoading)).map(([path]) => path).join(" "))
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => {
      const path = waiting.split(" ")[0]!, rows = getFields()[path]?.rows
      // Any change of the form makes Payload ask. This one changes nothing that is saved.
      if (rows) dispatchFields({ type: "SET_ROW_COLLAPSED", path, updatedRows: rows.map((r) => (r.isLoading ? { ...r, asked } : r)) })
      setAsked((n) => n + 1)
    }, 1000)
    return () => clearTimeout(timer)
  }, [waiting, asked, dispatchFields, getFields])
  return null
}
