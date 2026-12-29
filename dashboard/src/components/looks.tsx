"use client"
import { useField } from "@payloadcms/ui"
import { useState } from "react"
import { DESIGNS, type Design, FONTS } from "@/settings/brand"
import { looks } from "@/themes/looks"
import type { Changed } from "@/themes/settings"
import { Front, HEAD } from "./front"

type All = Partial<Record<Design, Changed>> | null
type Filled = { primary?: string; accent?: string; header?: string; fonts?: string; settings: All }
/** The same settings in any order. */
const same = (a: Changed = {}, b: Changed = {}) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v)

/**
 * Ready-made beginnings for the design that is chosen: a tap fills the colours, the letters and that design's settings below.
 * They are filled in like by hand, so nothing is saved or public yet, and one tap brings back what stood there before.
 */
export function Looks({ design, off }: { design: Design; off: boolean }) {
  const primary = useField<string>({ path: "look.primary" }), accent = useField<string>({ path: "look.accent" }), header = useField<string>({ path: "look.header" })
  const fonts = useField<string>({ path: "look.fonts" }), settings = useField<All>({ path: "look.themeSettings" })
  const [done, setDone] = useState<{ name: string; design: Design; before: Filled }>()
  const now: Filled = { primary: primary.value, accent: accent.value, header: header.value, fonts: fonts.value, settings: settings.value ?? null }
  const fill = (to: Filled) => { primary.setValue(to.primary); accent.setValue(to.accent); header.setValue(to.header); fonts.setValue(to.fonts); settings.setValue(to.settings) }
  const called = DESIGNS[design].split(":")[0]!, told = done?.design === design ? done : undefined
  return <fieldset className="looks" disabled={off}>
    <legend className="field-label">Start from a look</legend>
    <p className="field-description">Colours, letters and settings that go together in {called}. A look fills the boxes below, and you can change each of them afterwards.{HEAD[design] && ` ${called} has a header of its own, so the header colour doesn’t show in it.`}</p>
    <div className="looks__all">{looks[design].map((l) => {
      const { [design]: _, ...others } = now.settings ?? {}, all = l.settings ? { ...others, [design]: l.settings } : others
      const on = [l.primary, l.accent, l.header].join().toLowerCase() === [now.primary, now.accent, now.header].join().toLowerCase() && l.fonts === now.fonts && same(l.settings, now.settings?.[design])
      return <button type="button" key={l.name} className="looks__one" aria-pressed={on} onClick={() => { if (on) return; fill({ ...l, settings: Object.keys(all).length ? all : null }); setDone({ name: l.name, design, before: told?.before ?? now }) }}>
        <Front name={l.name} colours={l} design={design} /><b>{l.name}</b> <span>{l.about}. {FONTS[l.fonts]}.</span>
      </button>
    })}</div>
    <p role="status">{told && <>The boxes below are filled in with {told.name}. Customers see it once you publish.</>}</p>
    {told && <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => { fill(told.before); setDone(undefined) }}>Back to what I had</button>}
  </fieldset>
}
