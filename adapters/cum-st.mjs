const postHref = /<a\b[^>]*href\s*=\s*["']([^"']*\/post\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
const mediaTag = /<(img|video|source)\b([^>]*)>/gi
const attribute = /([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi

function decode(value) {
  return String(value || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
}

function attrs(raw) {
  const result = {}
  attribute.lastIndex = 0
  for (let match; (match = attribute.exec(raw)); ) result[match[1].toLowerCase()] = decode(match[2] ?? match[3])
  return result
}

function absolute(raw, base) {
  const value = decode(raw).trim()
  if (!value || /^(?:javascript|data):/i.test(value)) return ""
  try {
    return new URL(value, base).href
  } catch {
    return ""
  }
}
function firstImage(fragment, base) {
  mediaTag.lastIndex = 0
  for (let match; (match = mediaTag.exec(fragment)); ) {
    const values = attrs(match[2])
    const source = values.src || values["data-src"] || values["data-lazy-src"] || values["data-original"]
    if (source) return absolute(source, base)
  }
  return ""
}

function unique(items) {
  const seen = new Set()
  return items.filter((item) => {
    const key = `${item.type}:${item.url}`
    if (!item.url || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function parseCreatorPage(html, baseURL) {
  const output = []
  const seen = new Set()
  postHref.lastIndex = 0
  for (let match; (match = postHref.exec(html)); ) {
    const url = absolute(match[1], baseURL)
    if (!url || seen.has(url)) continue
    seen.add(url)
    const id = url.split("/").filter(Boolean).pop() || String(output.length + 1)
    output.push({
      id,
      url,
      cover: firstImage(match[2], baseURL),
      content: [],
      media: null
    })
  }
  return output
}

export function parseArticlePage(html, pageURL) {
  const media = []
  mediaTag.lastIndex = 0
  for (let match; (match = mediaTag.exec(html)); ) {
    const tag = match[1].toLowerCase()
    const values = attrs(match[2])
    const source = values.src || values["data-src"] || values["data-lazy-src"] || values["data-original"]
    const poster = absolute(values.poster || values["data-poster"], pageURL)
    if (tag === "video" && poster) {
      media.push({ type: "image", url: poster, role: "poster", poster: "" })
    }
    if (source) {
      media.push({
        type: tag === "img" ? "image" : "video",
        url: absolute(source, pageURL),
        poster,
        role: tag === "source" ? "video-source" : tag
      })
    }
  }
  const content = [...html.matchAll(/<(?:p|figcaption|time)\b[^>]*>([\s\S]*?)<\/(?:p|figcaption|time)>/gi)]
    .map((match) => decode(match[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 12)
  return { media: unique(media), content }
}

export function normalizeGroup(group, page) {
  return {
    id: group.id,
    url: group.url,
    cover: group.cover || page.media.find((item) => item.url)?.url || "",
    media: page.media,
    content: page.content || []
  }
}
