import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"

const file = new URL("../widgets/cum-st/widget.bar", import.meta.url)
const source = readFileSync(file, "utf8")
const script = source.match(/<script><!\[CDATA\[([\s\S]*?)\]\]><\/script>/)?.[1]
if (!script) throw new Error("widget.bar is missing its CDATA script")
if (!/<network\s+origin="https:\/\/(?:\*\.)?cum\.st"\s*\/>/.test(source)) throw new Error("cum.st network permission is missing")
if (!/<input\s+name="creator_url"/.test(source)) throw new Error("creator_url input is missing")
if (!/export default/.test(script)) throw new Error("MoeJS default export is missing")
const dir = mkdtempSync(join(tmpdir(), "moejs-media-plugin-"))
const scriptFile = join(dir, "widget.mjs")
writeFileSync(scriptFile, script)
try {
  const check = spawnSync(process.execPath, ["--check", scriptFile], { encoding: "utf8" })
  if (check.status !== 0) throw new Error(check.stderr || check.stdout || "node --check failed")
  console.log("widget.bar syntax and permissions: ok")
} finally {
  rmSync(dir, { recursive: true, force: true })
}
