"use client"
import { FieldDescription, FieldError, useField, useFormFields } from "@payloadcms/ui"
import type { SelectFieldClientProps } from "payload"
import { DESIGNS, type Design, designNames } from "@/settings/brand"
import { pictures } from "../designs"
import { Front } from "./front"
import { Looks } from "./looks"

/** Choose the shop's design from pictures, and under them a ready-made look for it. The value is the design's short name, as before. */
export function Designs({ field, path, readOnly }: SelectFieldClientProps) {
  const { value, setValue, showError, errorMessage, disabled } = useField<Design>({ path })
  const colours = useFormFields(([f]) => [f["look.primary"]?.value, f["look.accent"]?.value, f["look.header"]?.value].join("|")).split("|")
  const off = Boolean(readOnly || disabled)
  return <><fieldset className="field-type designs" id={`field-${path.replace(/\./g, "__")}`} disabled={off}>
    <legend className="field-label">Design</legend>
    <FieldDescription path={path} description={field.admin?.description} />
    {showError && <FieldError path={path} message={errorMessage} showError />}
    <div className="designs__all">{designNames.map((d) => {
      const [name, about] = DESIGNS[d].split(": "), shot = pictures[d]
      return <label key={d} className="designs__one">
        <span className="designs__shot">{shot ? <img src={shot.src} width={shot.width} height={shot.height} alt="" loading="lazy" /> : <Front name={name!} colours={{ primary: colours[0], accent: colours[1], header: colours[2] }} design={d} />}</span>
        <span className="designs__words"><input type="radio" name={path} value={d} checked={value === d} onChange={() => setValue(d)} /><b>{name}</b> <span>{about![0]!.toUpperCase() + about!.slice(1)}</span></span>
      </label>
    })}</div>
  </fieldset>
  {value && <Looks design={value} off={off} />}</>
}
