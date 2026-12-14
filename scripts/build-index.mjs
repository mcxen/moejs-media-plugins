import { createHash } from "node:crypto"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("..", import.meta.url))
const widgetRoot = new URL("../widgets/", import.meta.url)
const entries = []
for (const name of (await readdir(widgetRoot, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name)) {
  const file = new URL(`../widgets/${name}/widget.bar`, import.meta.url)
  const raw = await readFile(file)
  const source = raw.toString()
  const id = source.match(/\bid="([^"]+)"/)?.[1] || name
  const title = source.match(/\btitle="([^"]+)"/)?.[1] || name
  const description = source.match(/\bdescription="([^"]+)"/)?.[1] || "MoeJS media source plugin"
  const icon = source.match(/\bicon="([^"]+)"/)?.[1] || "film"
  const version = source.match(/<bar\b[^>]*\bversion="([^"]+)"/)?.[1] || "1.0.0"
  entries.push({
    id,
    kind: "bar",
    name: title,
    version,
    author: "mcxen",
    category: "media",
    icon,
    description,
    permissions: ["network"],
    file: `widgets/${name}/widget.bar`,
    sha256: createHash("sha256").update(raw).digest("hex")
  })
}
entries.sort((a, b) => a.id.localeCompare(b.id))
const index = {
  version: 1,
  repo: "mcxen/moejs-media-plugins",
  updated_at: Date.now(),
  widgets: entries
}
await writeFile(join(root, "index.json"), JSON.stringify(index, null, 2) + "\n")
