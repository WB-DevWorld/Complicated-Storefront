"use client"
import { useField } from "@payloadcms/ui"

/** The colour beside its code, to pick by eye. */
export function Swatch({ path }: { path: string }) {
  const { value, setValue, disabled } = useField<string>({ path })
  return <input className="swatch" type="color" aria-label="Pick the colour" disabled={disabled} value={/^#[0-9a-fA-F]{6}$/.test(value ?? "") ? value : "#ffffff"} onChange={(e) => setValue(e.target.value.toUpperCase())} />
}
