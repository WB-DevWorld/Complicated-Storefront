"use client"
import { useField } from "@payloadcms/ui"

/** The colour beside its code, to pick by eye. */
export function Swatch({ path }: { path: string }) {
  const { value, setValue } = useField<string>({ path })
  return <input type="color" aria-label="Pick the colour" value={/^#[0-9a-fA-F]{6}$/.test(value ?? "") ? value : "#ffffff"} onChange={(e) => setValue(e.target.value)} style={{ marginTop: 8, width: 64, height: 36, padding: 2 }} />
}
