import {spotifyTrackId} from './spotify-links.mjs'
import {cleanTitle, version} from './music-text.mjs'
export {cleanTitle, version} from './music-text.mjs'
const WINDOW = 60_000
const buckets = new Map()
const cache = new Map()
let nextMusicBrainz = 0
const json = (body, status = 200) => Response.json(body, {status, headers: {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}})

export function sourceURL(input) {
  if (typeof input !== 'string' || input.length > 2048) throw Error('Enter a valid HTTPS URL.')
  const url = new URL(input)
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.') || /^(?:\[|\d)|\.(?:local|test|internal|localhost)$/i.test(url.hostname)) throw Error('Enter a public HTTPS URL.')
  url.hash = ''
  return url
}
export function identify(host) {
  if (['youtube.com','www.youtube.com','m.youtube.com','youtu.be','music.youtube.com'].includes(host)) return 'YouTube'
  if (['tiktok.com','www.tiktok.com','vm.tiktok.com','vt.tiktok.com'].includes(host)) return 'TikTok'
  if (['soundcloud.com','www.soundcloud.com','on.soundcloud.com','m.soundcloud.com'].includes(host)) return 'SoundCloud'
  if (host.endsWith('.bandcamp.com') || host === 'bandcamp.com') return 'Bandcamp'
  return 'Direct audio'
}
const plain = (v,n=350) => typeof v === 'string' ? v.slice(0,n) : ''
async function read(response, max) {
  if (!response.ok || !response.body) throw Error('Provider unavailable ('+response.status+')')
  const stream = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    while (true) {
      const {done,value} = await stream.read()
      if (done) break
      size += value.length
      if (size > max) throw Error('Provider response too large.')
      chunks.push(value)
    }
  } finally { await stream.cancel().catch(()=>{}) }
  return new Blob(chunks)
}
async function upstream(url, fetcher, headers = {}, timeout = 8000) {
  return fetcher(url, {headers, signal: AbortSignal.timeout(timeout), redirect:'manual'})
}
async function getJSON(url, f, h, timeout) {
  let response=await upstream(url,f,h,timeout)
  if([502,503,504].includes(response.status) && !response.headers.has('retry-after')){
    await response.body?.cancel()
    await new Promise(resolve=>setTimeout(resolve,1100))
    response=await upstream(url,f,h,Math.min(timeout||8000,3000))
  }
  return JSON.parse(await (await read(response, 750_000)).text())
}
const query = (base, args) => base+'?'+new URLSearchParams(args)
function norm(s) { return (s||'').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu,' ').trim() }
function score(title, artist, name, by) {
  const t=norm(title), a=norm(artist), n=norm(name), b=norm(by)
  if (t===n && a && a===b) return 'High'
  return t===n || (t && n && (t.includes(n)||n.includes(t))) ? 'Medium' : 'Low'
}
async function catalog(title, artist, env, f, country = 'US', duration = 0) {
  const confidence = (name, by, milliseconds) => duration && milliseconds && Math.abs(duration-milliseconds/1000)>Math.max(8,duration*.08) ? 'Low' : score(title,artist,name,by)
  const apple = async () => {
    const data = await getJSON(query('https://itunes.apple.com/search',{term:[title,artist].filter(Boolean).join(' '),entity:'song',limit:'8',country}), f)
    return (data.results||[]).map(row=>({source:'Apple Music',title:plain(row.trackName),artist:plain(row.artistName),album:plain(row.collectionName),date:plain(row.releaseDate,10),genre:plain(row.primaryGenreName),track:String(row.trackNumber||''),explicit:row.trackExplicitness==='explicit'?'Explicit':row.trackExplicitness==='cleaned'?'Clean':row.trackExplicitness==='notExplicit'?'Not explicit':'',cover:plain(row.artworkUrl100,600).replace(/100x100bb/, '600x600bb'),url:plain(row.trackViewUrl,600),confidence:confidence(row.trackName,row.artistName,row.trackTimeMillis)}))
  }
  const mb = async () => {
    const now = Date.now()
    if (now<nextMusicBrainz) throw Error('MusicBrainz is temporarily rate limited.')
    nextMusicBrainz = now+1100
    const escape = s=>s.replace(/[^\p{L}\p{N} '\-]/gu,' ').trim()
    const data = await getJSON(query('https://musicbrainz.org/ws/2/recording',{query:'recording:"'+escape(title)+'"'+(artist?' AND artist:"'+escape(artist)+'"':''),fmt:'json',limit:'6'}),f,{'User-Agent':env.MUSICBRAINZ_USER_AGENT||'OfftrackStudio/1.0 ( https://offtrack-studio.pages.dev )'})
    return (data.recordings||[]).flatMap(row=>{
      const releases = (row.releases||[]).slice(0,2)
      const by=(row['artist-credit']||[]).map(v=>v.name+(v.joinphrase||'')).join('')
      return (releases.length?releases:[{}]).map(rel=>({source:'MusicBrainz',releaseId:plain(rel.id,36),recordingId:plain(row.id,36),title:plain(row.title),artist:plain(by),featuring:(row['artist-credit']||[]).slice(1).filter((_,i)=>/feat/i.test(row['artist-credit'][i].joinphrase||'')).map(a=>a.name).join(', '),album:plain(rel.title),date:plain(rel.date||row['first-release-date'],10),track:plain(rel.media?.[0]?.track?.[0]?.number,12),label:plain(rel['label-info']?.[0]?.label?.name),albumArtist:(rel['artist-credit']||[]).map(v=>v.name+(v.joinphrase||'')).join(''),isrc:plain(row.isrcs?.[0],12),cover:rel.id?'https://coverartarchive.org/release/'+rel.id+'/front-500':'',url:'https://musicbrainz.org/recording/'+row.id,confidence:confidence(row.title,by,row.length)}))
    })
  }
  const results = await Promise.allSettled([apple(),mb()])
  const order = {High:0,Medium:1,Low:2}
  return {matches:results.flatMap(r=>r.status==='fulfilled'?r.value:[]).sort((a,b)=>order[a.confidence]-order[b.confidence]),unavailable:results.flatMap((r,i)=>r.status==='rejected'?[['Apple Music','MusicBrainz'][i]]:[])}
}
const decode = s=>s.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, m=>{
  const ent={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}
  const t=m.slice(1,-1)
  if (t in ent) return ent[t]
  const code=t[1]==='x'?parseInt(t.slice(2),16):Number(t.slice(1))
  return code>0 && code<=0x10ffff?String.fromCodePoint(code):''
})
function spotifyImage(url) {
  return /^https:\/\/i\.scdn\.co\/image\/[a-f0-9]{20,80}$/.test(url)
}
async function spotifyRecording(id,f) {
  const url='https://open.spotify.com/track/'+id
  const html=await (await read(await upstream(url,f,{},4500),600_000)).text()
  const meta=name=>{
    const value=html.match(new RegExp('<meta property="'+name+'" content="([^"]*)"'))?.[1]
    return value?decode(value):''
  }
  const title=plain(meta('og:title'),180)
  const [artist,album,kind,year]=meta('og:description').split(' · ')
  if (!title || !artist || !album || kind!=='Song' || meta('og:url')!==url) throw Error('Spotify track metadata is unavailable.')
  let date=/^\d{4}$/.test(year)?year:''
  for(const [,raw] of html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    try {
      const data=JSON.parse(raw)
      if(data.url===url && /^\d{4}-\d{2}-\d{2}$/.test(data.datePublished)) date=data.datePublished
    } catch { /* Keep the public year if structured metadata is unavailable. */ }
  }
  const image=meta('og:image')
  return {source:'Spotify',url,title,artist:plain(artist,150),album:plain(album,150),date,cover:spotifyImage(image)?image:'',confidence:'High'}
}
let soundCloudToken
async function soundCloudTrack(url, env, f) {
  if(!env.SOUNDCLOUD_CLIENT_ID || !env.SOUNDCLOUD_CLIENT_SECRET) return
  if(!soundCloudToken || soundCloudToken.until<=Date.now()) {
    const payload=new URLSearchParams({grant_type:'client_credentials',client_id:env.SOUNDCLOUD_CLIENT_ID,client_secret:env.SOUNDCLOUD_CLIENT_SECRET})
    const response=await f('https://secure.soundcloud.com/oauth/token',{
      method:'POST',body:payload,headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(2500)
    })
    const token=JSON.parse(await (await read(response,32_000)).text())
    if(typeof token.access_token!=='string') return
    soundCloudToken={value:token.access_token,until:Date.now()+Math.max(0,(Number(token.expires_in)||0)-90)*1000}
  }
  const headers={Authorization:'OAuth '+soundCloudToken.value,Accept:'application/json'}
  const resolved=await upstream(query('https://api.soundcloud.com/resolve',{url:url.href}),f,headers,2500)
  if(![301,302,303,307,308].includes(resolved.status))return
  const trackURL=sourceURL(resolved.headers.get('location'))
  if(trackURL.hostname!=='api.soundcloud.com'||!/^\/tracks\/(?:soundcloud:tracks:)?\d+$/.test(trackURL.pathname))return
  const data=await getJSON(trackURL.origin+trackURL.pathname,f,headers,2500)
  let download
  if(data.downloadable===true && data.download_url){
    try {
      const endpoint=sourceURL(data.download_url)
      if(endpoint.hostname==='api.soundcloud.com' && /^\/tracks\/(?:soundcloud:tracks:)?\d+\/download$/.test(endpoint.pathname)){
        const response=await upstream(endpoint.origin+endpoint.pathname,f,headers,2000)
        const location=response.headers.get('location') || (response.headers.get('content-type')?.includes('application/json') && JSON.parse(await (await read(response,32_000)).text()).redirectUri)
        const cdn=sourceURL(location)
        if(cdn.hostname.endsWith('.sndcdn.com'))download=cdn.href
      }
    }catch{ /* The public metadata is still useful if the official download fails. */ }
  }
  return {title:data.title,description:data.description,thumbnail_url:data.artwork_url,author_name:data.user?.username,genre:data.genre,download}
}
async function inspect(input, env, f) {
  const url=sourceURL(input)
  const provider=identify(url.hostname)
  if(url.hostname==='open.spotify.com') {
    const id=spotifyTrackId(url.href)
    if(!id)throw Error('Paste a Spotify track URL.')
    const match=await spotifyRecording(id,f)
    return {provider:'Spotify',title:match.title,creator:match.artist,thumbnail:match.cover,version:version(match.title),direct:false,match}
  }
  if (provider==='Direct audio') return {provider,title:cleanTitle(decodeURIComponent(url.pathname.split('/').pop()||'').replace(/\.(mp3|m4a|wav|flac)$/i,'')),direct:true}
  let data
  if (provider==='Bandcamp') {
    if (!/^[a-z0-9-]+\.bandcamp\.com$/.test(url.hostname) || !/^\/(track|album)\/[a-z0-9-]+\/?$/i.test(url.pathname)) throw Error('Paste a Bandcamp track or album URL.')
    const html=await (await read(await upstream(url.origin+url.pathname,f),1_500_000)).text()
    const tags=[...html.matchAll(/<meta\s+[^>]+>/gi)].map(m=>Object.fromEntries([...m[0].matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map(a=>[a[1],decode(a[2])])))
    const prop=k=>tags.find(t=>(t.property||t.name)===k)?.content
    data={title:prop('og:title'),description:prop('og:description'),thumbnail_url:prop('og:image'),author_name:prop('music:musician')||prop('og:site_name')||''}
  } else {
    const endpoints={YouTube:'https://www.youtube.com/oembed',TikTok:'https://www.tiktok.com/oembed',SoundCloud:'https://soundcloud.com/oembed'}
    if (url.hostname==='music.youtube.com') url.hostname='www.youtube.com'
    const id=url.hostname==='youtu.be'?url.pathname.split('/')[1]:url.searchParams.get('v')||url.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1]
    if(provider==='YouTube' && env.YOUTUBE_API_KEY && /^[\w-]{11}$/.test(id||'')){
      try {
        const result=await getJSON(query('https://www.googleapis.com/youtube/v3/videos',{id,part:'snippet',key:env.YOUTUBE_API_KEY}),f,{},2800)
        const item=result.items?.[0]?.snippet
        if(item) data={title:item.title,author_name:item.channelTitle,description:item.description,thumbnail_url:item.thumbnails?.high?.url}
      } catch { /* Continue with public oEmbed. */ }
    }
    if(provider==='SoundCloud'){
      try{data=await soundCloudTrack(url,env,f)}catch{ /* Use public metadata if the integration is unavailable. */ }
    }
    if(!data){
      try {data=await getJSON(query(endpoints[provider],{url:url.href,format:'json'}),f,{},provider==='YouTube'?2800:8000)}
      catch(error){
        if(provider!=='YouTube')throw error
        data=await getJSON(query('https://noembed.com/embed',{url:url.href}),f,{},5000)
      }
    }
  }
  const raw=plain(data.title)
  const description=plain(data.description,4000)
  const explicitCredit=label=>plain(description.match(new RegExp('^\\s*(?:'+label+')\\s*:\\s*([^\\r\\n]+)','im'))?.[1]?.trim(),150)
  const credits={
    artist:explicitCredit('artist|performed by'),
    remixer:explicitCredit('remix by|remixer|edit by'),
    genre:plain(data.genre,150)||explicitCredit('genre'),
    originalSong:explicitCredit('original song|original track'),
  }
  if (!raw && !data.embed_product_id) throw Error('This source did not return a public title.')
  return {provider,title:cleanTitle(raw),creator:plain(data.author_name)||(provider==='TikTok'?url.pathname.match(/^\/(@[^/]+)\/video\//)?.[1]||'':''),description,...(Object.values(credits).some(Boolean)?{credits}:{}),thumbnail:plain(data.thumbnail_url,800),version:version(raw),direct:false,...(data.download?{download:data.download}:{})}
}
async function artwork(raw,f) {
  const url=sourceURL(raw)
  const allowed=u=> spotifyImage(u.href) || /^is\d+-ssl\.mzstatic\.com$/.test(u.hostname) || (u.hostname==='coverartarchive.org' && /^\/release\/[\da-f-]{36}\/front-500$/.test(u.pathname))
  if (!allowed(url)) return json({error:'Unsupported artwork provider.'},400)
  let response=await upstream(url,f)
  for(let n=0;response.status>=300 && response.status<400 && n<4;n++) {
    const redirect=response.headers.get('location')?.trim()
    if (!redirect) break
    // The Cover Art Archive sometimes advertises HTTP redirects; use HTTPS for the same public archive.
    const from=new URL(redirect, url)
    if (from.protocol==='http:') from.protocol='https:'
    const next=sourceURL(from.href)
    if (!(allowed(next) || /^(?:[a-z\d-]+\.)*archive\.org$/.test(next.hostname) && /^\/(?:download|\d+\/items)\/mbid-[a-f0-9-]{36}\//.test(next.pathname))) throw Error('Unexpected artwork redirect.')
    response=await upstream(next,f)
  }
  const mime=response.headers.get('content-type')?.split(';')[0]
  if (!['image/jpeg','image/png','image/webp'].includes(mime)) throw Error('Artwork unavailable.')
  return new Response(await read(response,6_000_000), {headers:{'Content-Type':mime,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}})
}
export async function api(request,env={},f=fetch) {
  const url=new URL(request.url)
  if (request.method!=='GET') return json({error:'Method not allowed.'},405)
  const path = new URL(request.url).pathname
  if (path === '/api/health') return json({status:'ok'})
  if (path === '/api/config') {
    const url = env.SUPABASE_URL?.trim() || ''
    const key = env.SUPABASE_PUBLISHABLE_KEY?.trim() || ''
    const auth = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && /^sb_publishable_[\w-]+$/.test(key)
      ? {url, key} : null
    return json({auth})
  }
  const key=request.headers.get('CF-Connecting-IP')||'local'
  if (env.API_LIMIT && !(await env.API_LIMIT.limit({key})).success) return json({error:'Too many requests. Try again in a minute.'},429)
  const now=Date.now(), bucket=buckets.get(key)
  if (buckets.size>3000) for(const [k,b] of buckets) if(b.until<now) buckets.delete(k)
  if (bucket && bucket.until>now) {
    if (++bucket.count>45) return json({error:'Too many requests. Try again in a minute.'},429)
  } else if (buckets.size<5000) buckets.set(key,{count:1,until:now+WINDOW})
  const {pathname,searchParams:p}=url
  try {
    if(pathname==='/api/artwork'){try{sourceURL(p.get('url'))}catch{return json({error:'Enter a valid public HTTPS image URL.'},400)}return await artwork(p.get('url'),f)}
    const cacheKey=pathname+url.search
    const hit=cache.get(cacheKey)
    if(hit && hit.until>now) return json(hit.value)
    let value
    if(pathname==='/api/import') { try {sourceURL(p.get('url'))} catch {return json({error:'Enter a valid public HTTPS URL.'},400)} value=await inspect(p.get('url'),env,f) }
    else if(pathname==='/api/search') {
      const title=p.get('title')?.trim(), artist=p.get('artist')?.trim()||''
      if(!title || title.length>180 || artist.length>150) return json({error:'Enter a song title up to 180 characters.'},400)
      const id=spotifyTrackId(p.get('source'))
      const spotify=id&&!version(title)
        ? spotifyRecording(id,f).then(match=>score(title,artist,match.title,match.artist)==='High'?match:null).catch(()=>null)
        : Promise.resolve(null)
      const [result,match]=await Promise.all([catalog(title,artist,env,f,p.get('country')==='FR'?'FR':'US',Math.max(0,Math.min(36000,Number(p.get('duration'))||0))),spotify])
      value=match?{...result,matches:[match,...result.matches]}:result
    } else if(pathname==='/api/release') {
      const releaseId=p.get('release'),recordingId=p.get('recording')
      const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
      if(!uuid.test(releaseId||'')||!uuid.test(recordingId||'')) return json({error:'Invalid MusicBrainz identifier.'},400)
      if(now<nextMusicBrainz) return json({error:'MusicBrainz is temporarily rate limited.'},429)
      nextMusicBrainz=now+1100
      const release=await getJSON(query('https://musicbrainz.org/ws/2/release/'+releaseId,{inc:'artist-credits+labels+recordings+isrcs',fmt:'json'}),f,{'User-Agent':env.MUSICBRAINZ_USER_AGENT||'OfftrackStudio/1.0 ( https://offtrack-studio.pages.dev )'})
      const track=(release.media||[]).flatMap(media=>media.tracks||[]).find(track=>track.recording?.id===recordingId)
      value={
        albumArtist:(release['artist-credit']||[]).map(a=>a.name+(a.joinphrase||'')).join(''),
        label:(release['label-info']||[]).map(a=>a.label?.name).filter(Boolean).join(', '),
        track:plain(track?.number,12), isrc:plain(track?.recording?.isrcs?.[0],12)
      }
    } else return json({error:'Unknown endpoint.'},404)
    if(!value.download && !value.direct && !(value.provider==='SoundCloud' && env.SOUNDCLOUD_CLIENT_ID) && (!value.unavailable?.length || value.matches?.length)) {
      if(cache.size>=200) cache.delete(cache.keys().next().value)
      cache.set(cacheKey,{value,until:now+(value.unavailable?.length?60_000:3600_000)})
    }
    return json(value)
  } catch {return json({error:'This provider could not be reached or the source is unavailable.'},502)}
}
