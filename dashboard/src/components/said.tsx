"use client"
import { useField, useFormFields } from "@payloadcms/ui"
import { Stars } from "./cells"

/** The customer's own words, to read. Nobody here can change them, so they are no input. The form still sends them back, to notice a review that changed meanwhile. */
export function Said({ path }: { path: string }) {
  const { value } = useField<string>({ path }), seen = useFormFields(([f]) => JSON.stringify([f.stars?.value, f.name?.value, f.lang?.value]))
  const [stars, name, lang] = JSON.parse(seen) as [number, string, string]
  return <figure className="said" id="field-words"><Stars n={Number(stars) || 0} /><blockquote lang={lang}>{value}</blockquote><figcaption>{name}{lang === "fr" && ", in French"}</figcaption></figure>
}
