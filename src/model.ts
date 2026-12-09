import {openDB, type DBSchema} from 'idb'

export const fields = ['title','artist','featuring','remixer','album','albumArtist','date','genre','track','label','isrc','explicit','version','originalSong'] as const
export type Field = typeof fields[number]
export type Profile = Record<Field,string>
export type Match = Partial<Profile> & {source:string;confidence:'High'|'Medium'|'Low';cover?:string;url?:string;releaseId?:string;recordingId?:string}
export type Source = {provider:string;title:string;creator?:string;description?:string;thumbnail?:string;version?:string;direct:boolean;url?:string;credits?:Partial<Pick<Profile,'artist'|'remixer'|'genre'|'originalSong'>>}
export type Edits = {start:number;end:number;fadeIn:number;fadeOut:number;normalize:boolean;quality:number}
export type Track = {id:string;created:number;updated:number;favorite:boolean;exported:number[];profile:Profile;edits:Edits;audio?:Blob;cover?:Blob;file?:string;hash?:string;format?:string;duration?:number;bitrate?:number;source?:Source;match?:Match;locks?:Field[];provenance?:Partial<Record<Field,'inferred'|'embedded'|'catalog'|'manual'|'source'>>}
interface StudioDB extends DBSchema {tracks:{key:string;value:Track}; lookup:{key:string;value:{time:number;result:CatalogResult}}}
const db=()=> openDB<StudioDB>('offtrack-studio',2,{upgrade(db,oldVersion){
  if(oldVersion<1)db.createObjectStore('tracks',{keyPath:'id'})
  if(oldVersion<2)db.createObjectStore('lookup')
}})
export type CatalogResult={matches:Match[];unavailable:string[];cached?:boolean}
export async function catalogLookup(params:Record<string,string>):Promise<CatalogResult>{
  const storage=await db()
  const key=new URLSearchParams(params).toString()
  const previous=await storage.get('lookup',key)
  if(previous && Date.now()-previous.time<15*60*1000)return {...previous.result,cached:true}
  try {
    const result=await apiGet<CatalogResult>('search',params)
    if(result.unavailable.length && !result.matches.length && previous)return {...previous.result,cached:true}
    if(result.matches.length){
      const transaction=storage.transaction('lookup','readwrite')
      await transaction.store.put({time:Date.now(),result},key)
      const keys=await transaction.store.getAllKeys()
      if(keys.length>250){
        const records=await transaction.store.getAll()
        const oldest=keys.map((value,i)=>({key:value,time:records[i].time})).sort((a,b)=>a.time-b.time)
        await transaction.store.delete(oldest[0].key)
      }
      await transaction.done
    }
    return result
  }catch(error){
    if(previous)return {...previous.result,cached:true}
    throw error
  }
}
export const allTracks=async()=> {
  const tracks = await (await db()).getAll('tracks')
  return tracks.filter(track => track.audio || !/^demo-[012]$/.test(track.id))
}
export const putTrack=async(track:Track)=> (await db()).put('tracks',track)
export const removeTrack=async(id:string)=> (await db()).delete('tracks',id)
export const putTracks=async(tracks:Track[])=>{
  const tx=(await db()).transaction('tracks','readwrite')
  await Promise.all([...tracks.map(t=>tx.store.put(t)),tx.done])
}
export function newTrack(profile:Partial<Profile>={}):Track {
  return {id:crypto.randomUUID(),created:Date.now(),updated:Date.now(),favorite:false,exported:[],profile:{...Object.fromEntries(fields.map(f=>[f,''])) as Profile,...profile},edits:{start:0,end:0,fadeIn:0,fadeOut:0,normalize:false,quality:320}}
}
export const fileName=(t:Track, ext:string)=>([t.profile.artist,t.profile.title].filter(Boolean).join(' - ').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/g,'').slice(0,120).replace(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i,'_$1').trim()||'Untitled track')+'.'+ext
export const time=(n=0)=>Number.isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'—'
export async function apiGet<T>(path:string, params:Record<string,string>):Promise<T> {
  const response=await fetch('/api/'+path+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(13000)})
  const body=await response.json()
  if(!response.ok) throw Error(body.error||'Request failed.')
  return body
}
export function download(blob:Blob,name:string){
  const url=URL.createObjectURL(blob), a=document.createElement('a')
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60_000)
}
