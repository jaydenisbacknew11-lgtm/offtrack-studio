import type {Source} from './model'

// Exact recordings verified against both the source upload and Spotify release.
const verifiedUploads = new Map([
  ['pfxhjNKUI4g', '0Oy60xBBOTMzwT6xst6QVa'],
])

export function verifiedSpotifyTrack(source?:Source):string|undefined {
  if(source?.provider!=='YouTube'||!source.url)return
  const url=URL.parse(source.url)
  if(!url||url.protocol!=='https:')return
  const videoId=url.hostname==='youtu.be' ? url.pathname.slice(1)
    : ['www.youtube.com','youtube.com','m.youtube.com','music.youtube.com'].includes(url.hostname)
      && url.pathname==='/watch' ? url.searchParams.get('v') : null
  const id=videoId ? verifiedUploads.get(videoId) : undefined
  return id ? 'https://open.spotify.com/track/'+id : undefined
}

export function spotifySearch(title:string,artist:string):string {
  return 'https://open.spotify.com/search/'+encodeURIComponent([artist,title].filter(Boolean).join(' '))
}
