import {openDB, type DBSchema} from 'idb'

export const fields = ['title','artist','featuring','remixer','album','albumArtist','date','genre','track','label','isrc','explicit','version'] as const
export type Field = typeof fields[number]
export type Profile = Record<Field,string>
export type Match = Partial<Profile> & {source:string;confidence:'High'|'Medium'|'Low';cover?:string;url?:string;releaseId?:string;recordingId?:string}
export type Source = {provider:string;title:string;creator?:string;description?:string;thumbnail?:string;version?:string;direct:boolean;url?:string}
export type Edits = {start:number;end:number;fadeIn:number;fadeOut:number;normalize:boolean;quality:number}
export type Track = {id:string;created:number;updated:number;favorite:boolean;exported:number[];profile:Profile;edits:Edits;audio?:Blob;cover?:Blob;file?:string;hash?:string;format?:string;duration?:number;bitrate?:number;source?:Source;match?:Match;demo?:number}
interface StudioDB extends DBSchema {tracks:{key:string;value:Track}}
const db=()=> openDB<StudioDB>('offtrack-studio',1,{upgrade(db){db.createObjectStore('tracks',{keyPath:'id'})}})
export const allTracks=async()=> (await db()).getAll('tracks')
export const putTrack=async(track:Track)=> (await db()).put('tracks',track)
export const removeTrack=async(id:string)=> (await db()).delete('tracks',id)
export const putTracks=async(tracks:Track[])=>{
  const tx=(await db()).transaction('tracks','readwrite')
  await Promise.all([...tracks.map(t=>tx.store.put(t)),tx.done])
}
export function newTrack(profile:Partial<Profile>={}):Track {
  return {id:crypto.randomUUID(),created:Date.now(),updated:Date.now(),favorite:false,exported:[],profile:{...Object.fromEntries(fields.map(f=>[f,''])) as Profile,...profile},edits:{start:0,end:0,fadeIn:0,fadeOut:0,normalize:false,quality:320}}
}
export const demoNames=['Midnight Frequency','Glass Horizon','Violet Current']
export function demoTrack(index:number):Track{
  return {...newTrack({title:demoNames[index],artist:'Offtrack Sessions',genre:'Electronic'}),id:'demo-'+index,demo:index,format:'WAV',duration:[18,15,20][index],bitrate:706}
}
export function demoAudio(index:number):Blob {
  const sr=44100, count=[18,15,20][index]*sr
  const data=new ArrayBuffer(44+count*2), view=new DataView(data)
  const str=(offset:number,s:string)=>[...s].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)))
  str(0,'RIFF');view.setUint32(4,data.byteLength-8,true);str(8,'WAVE');str(12,'fmt ')
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
  view.setUint32(24,sr,true);view.setUint32(28,sr*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true)
  str(36,'data');view.setUint32(40,count*2,true)
  const root=[110,130.813,98][index]
  for(let i=0;i<count;i++){
    const t=i/sr, beat=t%0.46, note=[1,1.5,1.1892,2,1.3348,1.5,1.1892,1][Math.floor(t/.46)%8]
    const pad=Math.sin(t*root*Math.PI*2)*.17+Math.sin(t*root*1.4983*Math.PI*2)*.08
    const arp=Math.sin(t*root*note*4*Math.PI)*Math.exp(-beat*8)*.28
    const kick=Math.sin(2*Math.PI*(47*beat+4*(1-Math.exp(-beat*31))))*Math.exp(-beat*19)*.23
    const env=Math.min(1,t*5,(count/sr-t)*1.6)
    view.setInt16(44+i*2,(pad+arp+kick)*env*30000,true)
  }
  return new Blob([data],{type:'audio/wav'})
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
