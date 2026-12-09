import {spotifyTrackId} from '../server/spotify-links.mjs'
import type {Source} from './model'

export function verifiedSpotifyTrack(source?:Source):string|undefined {
  const id=spotifyTrackId(source?.url)
  return id ? 'https://open.spotify.com/track/'+id : undefined
}

export function spotifySearch(title:string,artist:string):string {
  return 'https://open.spotify.com/search/'+encodeURIComponent([artist,title].filter(Boolean).join(' '))
}
