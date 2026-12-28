// After a restore and before anything starts: does every table have the rows that the copy's note says?
//   node check.mjs <folder of the copy>
// Reaches the new database by PGHOST, PGUSER and PGPASSWORD.
import { readFile } from "node:fs/promises"
import { compare } from "./databases.mjs"

const { time, rows } = JSON.parse(await readFile(`${process.argv[2]}/note.json`, "utf8")), wrong = []
for (const [database, counts] of Object.entries(rows)) wrong.push(...await compare(database, counts))
if (wrong.length) { console.error(`Other rows than in the copy of ${time}: ${wrong.join(", ")}`); process.exit(1) }
console.log(`Every row of the copy of ${time} is there: ${Object.entries(rows).map(([database, counts]) => `${database} ${Object.values(counts).reduce((a, b) => a + b, 0)} in ${Object.keys(counts).length} tables`).join(", ") || "it has no database"}`)
