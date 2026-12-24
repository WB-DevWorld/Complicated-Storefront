"use client"
import { useLinkStatus } from "next/link"
/** A thin line across the pressed link while its page loads. It takes no room. */
export function Pending() {
  return <span aria-hidden className="pending" data-on={useLinkStatus().pending || undefined} />
}
