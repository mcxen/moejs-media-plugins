import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { parseArticlePage, parseCreatorPage } from "../adapters/cum-st.mjs"
import { createLimiter, requestText } from "../adapters/request.mjs"

const creatorHTML = await readFile(new URL("./fixtures/cum-page.html", import.meta.url), "utf8")
const postHTML = await readFile(new URL("./fixtures/cum-post.html", import.meta.url), "utf8")

test("creator posts become media groups", () => {
  const groups = parseCreatorPage(creatorHTML, "https://cum.st/creators/example/1")
  assert.equal(groups.length, 2)
  assert.equal(groups[0].id, "1001")
  assert.equal(groups[0].cover, "https://cum.st/thumbs/1001.jpg")
  assert.equal(groups[1].cover, "https://cum.st/thumbs/1002.jpg")
})

test("post media follows DOM order and content stays metadata", () => {
  const result = parseArticlePage(postHTML, "https://cum.st/creators/example/1/post/1001")
  assert.deepEqual(result.media.map((item) => item.type), ["image", "image", "video", "video"])
  assert.equal(result.media[1].role, "poster")
  assert.equal(result.media[2].url, "https://cum.st/media/two.mp4")
  assert.equal(result.media[3].role, "video-source")
  assert.deepEqual(result.content, ["metadata only"])
})

test("request limiter keeps requests serialized and retries transient failures", async () => {
  let active = 0
  let maxActive = 0
  let attempts = 0
  const limiter = createLimiter({ concurrency: 1, intervalMs: 0 })
  const fetchImpl = async () => {
    active++
    maxActive = Math.max(maxActive, active)
    attempts++
    await new Promise((resolve) => setTimeout(resolve, 2))
    active--
    return attempts < 3
      ? { ok: false, status: 503, headers: new Headers({ "retry-after": "0" }) }
      : { ok: true, status: 200, text: async () => "ok" }
  }
  assert.equal(await requestText("https://example.test/page", { fetchImpl, limiter, retries: 3 }), "ok")
  assert.equal(attempts, 3)
  assert.equal(maxActive, 1)
})
