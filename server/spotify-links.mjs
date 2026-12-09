// Verified correspondences between original uploads and catalog recordings.
const verifiedUploads = new Map([['pfxhjNKUI4g', '0Oy60xBBOTMzwT6xst6QVa']])

export function spotifyTrackId(source) {
  if (typeof source !== 'string' || source.length > 2048) return
  const url = URL.parse(source)
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return
  if (url.hostname === 'open.spotify.com') {
    return url.pathname.match(/^\/(?:intl-[a-z]{2}\/)?track\/([a-zA-Z0-9]{22})\/?$/)?.[1]
  }
  if (url.hostname === 'youtu.be') return verifiedUploads.get(url.pathname.slice(1))
  if (['youtube.com','www.youtube.com','music.youtube.com','m.youtube.com'].includes(url.hostname) && url.pathname === '/watch') {
    return verifiedUploads.get(url.searchParams.get('v'))
  }
}
