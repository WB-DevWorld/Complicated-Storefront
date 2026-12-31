"use client"

type Props = { value: string; max: number; set: (value: string) => void; words: { quantity: string; fewer: string; more: string } }
export const within = (n: number, max: number) => String(Math.min(max, Math.max(1, n || 1)))
export function Quantity({ value, max, set, words }: Props) {
  const n = Number(value)
  return <div className="count">
    <button type="button" aria-label={words.fewer} onClick={() => set(within(n - 1, max))}>−</button>
    <input type="number" name="quantity" aria-label={words.quantity} min={1} max={max} step={1} inputMode="numeric" required value={value} onChange={(e) => set(e.target.value)} />
    <button type="button" aria-label={words.more} onClick={() => { if (n >= max) dispatchEvent(new CustomEvent("most", { detail: max })); set(within(n + 1, max)) }}>+</button>
  </div>
}
