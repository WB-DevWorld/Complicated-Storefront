"use client"
import { CheckboxInput, FieldDescription, FieldLabel, SelectInput, TextInput, useField, useFormFields } from "@payloadcms/ui"
import { DESIGNS, type Design } from "@/settings/brand"
import { type Changed, type Field, formOf, themeSettings, type Value } from "@/themes/settings"

type All = Partial<Record<Design, Changed>>

/**
 * The settings of the design that is chosen above, drawn from the theme's own schema. Every design has other ones.
 * Only what staff changed is kept, for each design apart, so changing the design and going back loses nothing.
 */
export function ThemeSettings({ path, readOnly }: { path: string; readOnly?: boolean }) {
  const { value, setValue, showError, errorMessage, disabled } = useField<All | null>({ path })
  const design = useFormFields(([fields]) => fields["look.design"]?.value) as Design, settings = themeSettings[design], name = DESIGNS[design]?.split(":")[0]
  if (!settings) return null
  const mine = value?.[design] ?? {}, off = readOnly || disabled
  const keep = (changed: Changed) => {
    const { [design]: _, ...others } = value ?? {}
    setValue(Object.keys(changed).length ? { ...others, [design]: changed } : Object.keys(others).length ? others : null)
  }
  const set = (field: Field, to: Value) => {
    const { [field.name]: _, ...rest } = mine
    keep(to === field.standard ? rest : { ...rest, [field.name]: to })
  }
  const fields = formOf(settings)
  return <fieldset className="field-type theme-settings" style={{ border: "1px solid var(--theme-elevation-150)", borderRadius: 4, padding: "0 20px 20px", margin: "0 0 20px" }}>
    <legend style={{ padding: "0 6px" }}><strong>Settings of {name}</strong></legend>
    <p className="field-description">These belong to {name} only. Another design has its own, and what you set here is still there when you come back to it.</p>
    {showError && <p role="alert" style={{ color: "var(--theme-error-500)" }}>{errorMessage}</p>}
    {[...new Set(fields.map((f) => f.group))].map((group) => <div key={group} role="group" aria-label={group || name}>
      {group && <h4 style={{ margin: "20px 0 0" }}>{group}</h4>}
      {fields.filter((f) => f.group === group).map((f) => <One key={`${design}.${f.name}`} field={f} path={`${path}.${design}.${f.name}`} value={mine[f.name] ?? f.standard} off={off} set={(to) => set(f, to)} />)}
    </div>)}
    {Object.keys(mine).length > 0 && !off && <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => keep({})}>Back to how {name} comes</button>}
  </fieldset>
}

function One({ field: f, path, value, off, set }: { field: Field; path: string; value: Value; off?: boolean; set: (to: Value) => void }) {
  const about = <FieldDescription path={path} description={f.description} />
  // Payload names a tick box by the element whose id is its name, so the label carries that id.
  if (f.kind === "switch") return <div className="field-type" style={{ marginTop: 16 }}><CheckboxInput id={`${path}-box`} name={path} Label={<label className="field-label" id={path} htmlFor={`${path}-box`}>{f.title}</label>} checked={value === true} readOnly={off} onToggle={(e) => set(e.target.checked)} />{f.description && about}</div>
  if (f.kind === "choice") return <div style={{ marginTop: 16 }}><SelectInput path={path} name={path} label={f.title} description={f.description} options={f.options} value={String(value)} isClearable={false} readOnly={off} onChange={(to) => { if (to && !Array.isArray(to)) set(String(to.value)) }} /></div>
  if (f.kind === "text") return <div style={{ marginTop: 16 }}><TextInput path={path} label={f.title} description={f.description} value={String(value)} readOnly={off} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value)} /></div>
  const id = `field-${path.replace(/\./g, "__")}`
  return <div className={`field-type ${f.kind === "number" ? "number" : "text"}`} style={{ marginTop: 16 }}>
    <FieldLabel htmlFor={id} label={f.title} path={path} />
    {/* An emptied box goes back to the usual number. */}
    {f.kind === "number"
      ? <input id={id} type="number" min={f.least} max={f.most} step={f.whole ? 1 : "any"} disabled={off} value={Number(value)} onChange={(e) => set(e.target.value === "" ? f.standard : Number(e.target.value))} />
      : <input id={id} type="color" disabled={off} value={String(value)} onChange={(e) => set(e.target.value)} style={{ width: 64, height: 36, padding: 2 }} />}
    {f.description && about}
  </div>
}
