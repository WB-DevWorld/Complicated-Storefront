import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { postgresAdapter } from "@payloadcms/db-postgres"
import { lexicalEditor } from "@payloadcms/richtext-lexical"
import { buildConfig } from "payload"
import { Articles } from "./articles"
import { migrations } from "./migrations"
import { Pages } from "./pages"
import { PictureFiles, Pictures } from "./pictures"
import { Reviews } from "./reviews"
import { importFile } from "./seed"
import { Shops } from "./shops"
import { Staff } from "./staff"
import { TotalBatches, TotalRows } from "./totals"

const here = dirname(fileURLToPath(import.meta.url))
export default buildConfig({
  secret: process.env.DASHBOARD_SECRET ?? "",
  serverURL: process.env.DASHBOARD_ORIGIN ?? "",
  collections: [Shops, Pages, Articles, Pictures, Reviews, Staff, PictureFiles, TotalRows, TotalBatches],
  upload: { limits: { fileSize: 15_000_000 }, abortOnLimit: true, responseOnLimit: "This picture is larger than 15 MB. Make it smaller first." },
  localization: { locales: [{ code: "en", label: "English" }, { code: "fr", label: "French" }], defaultLocale: "en", fallback: false },
  editor: lexicalEditor(),
  db: postgresAdapter({ pool: { connectionString: process.env.DATABASE_URL }, push: false, migrationDir: resolve(here, "migrations"), prodMigrations: migrations }),
  graphQL: { disable: true },
  telemetry: false,
  onInit: (payload) => importFile(payload),
  typescript: { outputFile: resolve(here, "payload-types.ts") },
  admin: {
    user: "staff",
    avatar: "default", // Payload's own choice asks gravatar.com about every person
    importMap: { baseDir: here, importMapFile: resolve(here, "app/(payload)/admin/importMap.js") },
    meta: { titleSuffix: " | Shops", robots: "noindex, nofollow" },
    components: { views: { totals: { path: "/totals", exact: true, Component: "/components/totals#TotalsPage", meta: { title: "From visits to orders" } } }, beforeDashboard: ["/components/home#Home"], beforeLogin: ["/components/login#SignIn"], logout: { Button: "/components/sign-out#SignOut" }, actions: ["/components/renew#Renew"], graphics: { Logo: "/components/login#Logo", Icon: "/components/login#Icon" } },
  },
})
