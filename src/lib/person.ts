/**
 * Forms ask for a name in one box, and Medusa keeps two parts. The last word is the last name, so both
 * together always read as it was typed. A page from before still sends the two parts.
 */
export function nameIn(form: FormData) {
  const at = (box: string) => String(form.get(box) ?? "").trim().replace(/\s+/g, " ")
  return at("name") || `${at("first_name")} ${at("last_name")}`.trim()
}
export function nameParts(name: string) {
  const cut = name.lastIndexOf(" ")
  return cut < 0 ? { first_name: name, last_name: "" } : { first_name: name.slice(0, cut), last_name: name.slice(cut + 1) }
}
