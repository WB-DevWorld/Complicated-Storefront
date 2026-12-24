import config from "@payload-config"
import { NotFoundPage } from "@payloadcms/next/views"
import { importMap } from "../importMap.js"

type Args = { params: Promise<{ segments: string[] }>; searchParams: Promise<Record<string, string | string[]>> }
export const generateMetadata = () => ({ title: "Not found | Storefronts" })
/** An address that leads nowhere keeps the menu, so the person can go on. */
export default function NotFound(args: Args) { return NotFoundPage({ config, importMap, ...args }) }
