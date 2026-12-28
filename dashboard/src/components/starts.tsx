"use client"
import { useDocumentInfo, useField, useForm, useLocale } from "@payloadcms/ui"
import { editor } from "../from-file"
import { MARK, STARTS, type Start } from "../starts"

const field = (value: unknown) => ({ value, initialValue: value, valid: true })
/** Above an empty text: a kind of text to begin with. It goes away with the first word, so it never writes over anything. */
export function Starts() {
  const { collectionSlug } = useDocumentInfo(), { dispatchFields, addFieldRow, setModified, getDataByPath, disabled } = useForm(), { value } = useField<{ root?: { children?: { type?: string; children?: unknown[] }[] } }>({ path: "body" }), locale = useLocale()
  const empty = !(value?.root?.children ?? []).some((n) => n.type !== "paragraph" || n.children?.length)
  if (disabled || !empty || ((getDataByPath("parts") as unknown[] | undefined)?.length ?? 0) > 0) return null
  const begin = (s: Start) => {
    const lang = locale?.code === "fr" ? "fr" : "en", body = editor(s.body[lang])
    if (s.parts) {
      const say = (en: string, fr: string) => field(`${MARK} ${lang === "fr" ? fr : en}`)
      const rows: [string, object][] = [["banner", { title: say("What it is about, in a few words", "De quoi il s’agit, en quelques mots"), text: say("One sentence that makes people read on", "Une phrase qui donne envie de lire la suite") }], ["newest", {}], ["words", { body: field(body) }], ["articles", {}]]
      rows.forEach(([blockType, subFieldState], rowIndex) => addFieldRow({ path: "parts", schemaPath: "parts", blockType, rowIndex, subFieldState } as Parameters<typeof addFieldRow>[0]))
    } else dispatchFields({ type: "UPDATE", path: "body", ...field(body) })
    setModified(true)
  }
  return <section className="starts" aria-labelledby="starts"><h3 id="starts">Begin with the parts of a good text</h3>
    <p>Each part has a line that says what to write there. Lines that begin with {MARK} can’t be published, so nothing is forgotten.</p>
    <ul>{STARTS.filter((s) => s.kind === collectionSlug).map((s) => <li key={s.id}><button type="button" onClick={() => begin(s)}><b>{s.name}</b><small>{s.for}</small></button></li>)}</ul></section>
}
