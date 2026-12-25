"use client"
import { useListDrawerContext } from "@payloadcms/ui"
import Link from "next/link"
import type { DefaultCellComponentProps } from "payload"

/** What stands in the lists instead of codes and file names. */
export function PictureCell({ cellData, rowData, link, collectionSlug }: DefaultCellComponentProps) {
  const { drawerSlug, onSelect } = useListDrawerContext()
  const inside = <><img src={rowData.url} alt="" loading="lazy" /> <span>{String(cellData || "No words yet")}<small>{rowData.width} × {rowData.height}</small></span></>
  // The same list opens beside a form, to choose one from.
  if (drawerSlug && onSelect) return <button type="button" className="cell-picture" onClick={() => onSelect({ collectionSlug, doc: rowData, docID: String(rowData.id) })}>{inside}</button>
  return link ? <Link className="cell-picture" prefetch={false} href={`/admin/collections/pictures/${rowData.id}`}>{inside}</Link> : <span className="cell-picture">{inside}</span>
}
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} of 5 stars`}>{"★".repeat(n)}<i>{"★".repeat(5 - n)}</i></span>
export const StarsCell = ({ cellData }: DefaultCellComponentProps) => <Stars n={Number(cellData) || 0} />
export const MainCell = ({ cellData }: DefaultCellComponentProps) => <span>{cellData ? "Yes" : ""}</span>
export const RoleCell = ({ cellData, rowData }: DefaultCellComponentProps) => {
  const n = Array.isArray(rowData.shops) ? rowData.shops.length : 0
  return <span>{cellData ? "Platform owner" : n ? `Works in ${n === 1 ? "1 shop" : `${n} shops`}` : "No shop yet"}</span>
}
