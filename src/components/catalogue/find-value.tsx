"use client"
/** Hides the values beside it that don't hold what is typed. Without scripts it isn't shown, and every value is. */
export function FindValue({ label }: { label: string }) {
  return <input type="search" className="narrow" aria-label={label} placeholder={label} onInput={(e) => {
    const typed = e.currentTarget.value.trim().toLowerCase()
    e.currentTarget.parentElement!.querySelectorAll<HTMLElement>("li").forEach((x) => { x.hidden = !x.textContent!.toLowerCase().includes(typed) })
  }} />
}
