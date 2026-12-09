import {inferFileName,version} from '../server/music-text.mjs'
import {cropArt} from './art'
import type {Track} from './model'
export const maxBytes=40_000_000
const decodeSeconds=300
export function audioBlob(t:Track){return t.audio}
export async function inspectAudio(blob:Blob,name:string) {
  if(blob.size>maxBytes || !blob.size) throw Error('Choose an audio file under 40 MB.')
  const {parseBlob}=await import('music-metadata')
  const {format,common}=await parseBlob(blob,{duration:true,skipPostHeaders:true})
  const codec=format.codec||'', container=format.container||''
  const kind=/MPEG [12] Layer 3/i.test(codec)||(/MPEG/i.test(container)&&/layer 3/i.test(codec))?'MP3':/FLAC/i.test(container)?'FLAC':/WAVE/i.test(container)?'WAV':/M4A|MP4|QuickTime/i.test(container)?'M4A':''
  if(!kind) throw Error('Choose MP3, WAV, FLAC or M4A.')
  const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
  const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  const picture=common.picture?.find(p=>p.type==='Cover (front)')??common.picture?.[0]
  const cover=picture && picture.data.length<=12_000_000 && /^image\/(jpeg|png|webp)$/.test(picture.format)?new Blob([new Uint8Array(picture.data)],{type:picture.format}):undefined
  const inferred=inferFileName(name)
  return {inferredFields:[...(!common.title&&inferred.title?['title' as const]:[]),...(!common.artist&&inferred.artist?['artist' as const]:[]),'version' as const],hash,format:kind, file:name,duration:format.duration,bitrate:format.bitrate?Math.round(format.bitrate/1000):undefined,cover,tags:{
    title:common.title||inferred.title,artist:common.artist||inferred.artist,version:version(common.title||'')||inferred.version,album:common.album||'',albumArtist:common.albumArtist||'',date:common.date||(common.year?String(common.year):''),genre:common.genres?.join(', ')||'',track:common.trackNumber?String(common.trackNumber):'',label:common.labels?.join(', ')||'',isrc:common.isrcs?.[0]||''
  }}
}
async function decode(blob:Blob,duration?:number){
  if(!duration || duration>decodeSeconds || blob.size>maxBytes) throw Error('Waveform and audio processing support tracks up to 5 minutes with a readable duration. MP3 tagging can preserve longer files.')
  const ctx=new AudioContext({sampleRate:44100})
  try{return await ctx.decodeAudioData(await blob.arrayBuffer())}
  finally{await ctx.close()}
}
export async function peaks(blob:Blob,duration:number|undefined){
  const buffer=await decode(blob,duration), data=buffer.getChannelData(0)
  return Array.from({length:100},(_,index)=>{
    let peak=0
    for(let i=Math.floor(index*data.length/100);i<Math.floor((index+1)*data.length/100);i+=16) peak=Math.max(peak,Math.abs(data[i]))
    return peak
  })
}
export async function exportTrack(t:Track,onProgress:(n:number)=>void){
  const blob=audioBlob(t)
  if(!blob) throw Error('Attach an audio file first.')
  const {start,end,fadeIn,fadeOut,normalize}=t.edits
  const keep=t.format==='MP3'&&!start&&!end&&!fadeIn&&!fadeOut&&!normalize&&t.edits.quality===0
  let job, transfer:Transferable[]
  if(keep){
    const original=await blob.arrayBuffer()
    job={original};transfer=[original]
  } else {
    const decoded=await decode(blob,t.duration)
    if(decoded.numberOfChannels>2) throw Error('Export supports mono and stereo input.')
    const pcm=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i).slice())
    job={pcm,sampleRate:decoded.sampleRate,edits:{...t.edits,quality:t.edits.quality||320}}
    transfer=pcm.map(c=>c.buffer)
  }
  let cover: ArrayBuffer | undefined
  if(t.cover){
    const normalized=await cropArt(t.cover,1,50,50)
    cover=await normalized.arrayBuffer()
    transfer.push(cover)
  }
  const worker=new Worker(new URL('./audio.worker.ts',import.meta.url),{type:'module'})
  try {
    return await new Promise<Blob>((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Audio export timed out.')),150_000)
      const end=(operation:()=>void)=>{clearTimeout(timeout);operation()}
      worker.onmessage=e=>{
        if(e.data.error) end(()=>reject(Error(e.data.error)))
        else if(e.data.blob) end(()=>resolve(e.data.blob))
        else onProgress(e.data.progress)
      }
      worker.onerror=()=>end(()=>reject(Error('Audio worker failed to start.')))
      worker.postMessage({...job,profile:t.profile,cover},transfer)
    })
  } finally{worker.terminate()}
}
export async function remoteAudio(href:string){
  const url=new URL(href)
  if(url.protocol!=='https:'||url.username||url.password||url.port||/^(?:\d|\[)|\.(?:local|internal|localhost|test)$/i.test(url.hostname)||!url.hostname.includes('.')) throw Error('Enter a public HTTPS audio URL.')
  const response=await fetch(url,{mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20_000)})
  if(!response.ok || !response.body || Number(response.headers.get('content-length'))>maxBytes) throw Error('This audio URL could not be imported.')
  const type=response.headers.get('content-type')?.split(';')[0]||''
  if(!type.startsWith('audio/') && !['application/octet-stream','video/mp4'].includes(type)) throw Error('This address did not return an audio file.')
  const reader=response.body.getReader(), parts:BlobPart[]=[]
  let size=0
  try {
    while(true){
      const {done,value}=await reader.read()
      if(done) break
      size+=value.byteLength
      if(size>maxBytes) throw Error('Choose an audio file under 40 MB.')
      parts.push(new Uint8Array(value))
    }
  }finally{await reader.cancel().catch(()=>{})}
  return new Blob(parts,{type})
}
