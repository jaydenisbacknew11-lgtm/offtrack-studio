// Keep recording descriptors while stripping common upload and filename noise.
export function cleanTitle(value) {
  return value.normalize('NFC')
    .replace(/_/g,' ')
    .replace(/\s*[[(](?:official (?:music )?(?:video|audio|visualizer)|lyrics?|lyric video|visualizer|hd|4k|hq|free download)[\])]\s*/gi,' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'').replace(/\s+/g,' ').trim()
}

/** @type {[string, RegExp][]} */
const versions = [
  ['Mashup', /\bmash[ -]?up\b|\S\s+[x×]\s+\S.*\(satire\)/i], ['Slowed + reverb', /\bslowed\b.*\breverb\b/i],
  ['Nightcore', /\bnightcore\b/i], ['Sped up', /\bsped[ -]?up\b/i], ['Slowed', /\bslowed\b/i],
  ['Remix', /\b(?:remix|bootleg|rework)\b/i], ['Unreleased', /\bunreleased\b/i],
  ['Cover', /(?:\bcover\s+by\b|[([]\s*cover\s*[)\]])/i], ['Instrumental', /\binstrumental\b/i],
  ['Fan-made', /\bfan[ -]?made\b/i], ['TikTok edit', /\btik\s?tok\s+edit\b/i], ['Edit', /\bedit\b/i],
]

export function version(value) {
  return versions.find(([,pattern])=>pattern.test(value))?.[0] || ''
}

export function inferFileName(name) {
  const cleaned=cleanTitle(name.replace(/\.(mp3|flac|wav|m4a)$/i,'').replace(/^\d{1,3}(?:[._]+|\s+-\s+)\s*(?=\p{L})/u,''))
  const parts=cleaned.split(/\s+[–—-]\s+/)
  return {title:parts.length>1?parts.slice(1).join(' - '):cleaned,artist:parts.length>1?parts[0]:'',version:version(cleaned)}
}
