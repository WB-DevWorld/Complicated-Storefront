import sharp from "sharp"
import { readOwn } from "./own"

/** The app icon in one size. A maskable one keeps the picture in the safe middle, on the shop's colour. */
export async function drawnIcon(source: string, { size, maskable }: { size: number; maskable: boolean }, colour: string) {
  const inner = maskable ? Math.round(size * 0.72) : size
  const picture = await sharp(await readOwn(source), { limitInputPixels: 60_000_000 }).resize({ width: inner, height: inner, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
  if (!maskable) return picture
  return sharp({ create: { width: size, height: size, channels: 4, background: colour } }).composite([{ input: picture, gravity: "centre" }]).png().toBuffer()
}
