"use client"
import { useRouter } from "next/navigation"
import { type ChangeEvent, type ComponentProps, useEffect, useState } from "react"

const EVERY = 30_000
/** Asks for the page again now and then, so that it follows what staff decide. What is typed in a form stays. */
export function Watch() {
  const router = useRouter()
  useEffect(() => {
    const ask = () => { if (document.visibilityState === "visible") router.refresh() }
    const timer = setInterval(ask, EVERY)
    document.addEventListener("visibilitychange", ask)
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", ask) }
  }, [router])
  return null
}

/** The time that is left, beside the hour that the page says without scripts. `asks` are the seconds left at which the page has something new to say. */
export function Clock({ left, asks, words }: { left: number; asks: number[]; words: string }) {
  const router = useRouter(), [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const end = Date.now() + left * 1000, tick = () => setNow(Math.max(0, Math.round((end - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 1000)
    // A second late, so that Medusa thinks so too.
    const later = asks.filter((s) => s < left).map((s) => setTimeout(() => router.refresh(), (left - s + 1) * 1000))
    return () => { clearInterval(timer); later.forEach(clearTimeout) }
    // `asks` is the same list each time.
  }, [left, router])
  return now === null ? null : <span role="timer"> ({Math.floor(now / 60)}:{String(now % 60).padStart(2, "0")} {words})</span>
}

/** Copies a number that has to be typed on a phone. There only where the browser can. */
export function CopyNumber({ value, words }: { value: string; words: Record<"copy" | "copied", string> }) {
  const [can, setCan] = useState(false), [done, setDone] = useState(false)
  useEffect(() => setCan(Boolean(navigator.clipboard)), [])
  return can && <><button type="button" className="quiet" onClick={() => navigator.clipboard.writeText(value).then(() => setDone(true), () => setCan(false))}>{words.copy}</button><span className="soft" role="status">{done && words.copied}</span></>
}

const BIG = 1_000_000, SIDE = 2000
/** A picture of a phone's screen can be larger than what is taken. The browser makes it smaller first, which also saves the customer's data. When it can't, the picture goes as it is. */
async function smaller(file: File) {
  if (file.size <= BIG || !file.type.startsWith("image/")) return file
  const picture = await createImageBitmap(file), scale = Math.min(1, SIDE / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas")
  canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale)
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  const made = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85))
  return made && made.size < file.size ? new File([made], "screenshot.jpg", { type: "image/jpeg" }) : file
}
export function PictureInput(props: ComponentProps<"input">) {
  const change = async ({ currentTarget: box }: ChangeEvent<HTMLInputElement>) => {
    const file = box.files?.[0]
    if (!file) return
    const small = await smaller(file).catch(() => file)
    // Another one may have been chosen meanwhile.
    if (small === file || box.files?.[0] !== file) return
    const files = new DataTransfer()
    files.items.add(small); box.files = files.files
  }
  return <input {...props} type="file" onChange={change} />
}
