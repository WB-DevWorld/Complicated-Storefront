"use client"
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
/** Narrows a list that is already on the page, or several under headings. Without scripts the whole list simply stays. */
export function ListFilter({ list, label }: { list: string; label: string }) {
  return <input type="search" className="chooser" aria-label={label} placeholder={label} aria-controls={list} autoComplete="off" onChange={(e) => {
    const wanted = plain(e.target.value.trim())
    for (const li of document.querySelectorAll<HTMLElement>(`#${list} li`)) li.hidden = !plain(li.textContent ?? "").includes(wanted)
    for (const part of document.querySelectorAll<HTMLElement>(`#${list} > section`)) part.hidden = !part.querySelector("li:not([hidden])")
  }} />
}
