import {Mp3Encoder} from '@breezystack/lamejs'
import {ID3Writer} from 'browser-id3-writer'
import type {Profile,Edits} from './model'

type Job = {original:ArrayBuffer; pcm?:never} | {original?:never;pcm:Float32Array[];sampleRate:number;edits:Edits}
self.onmessage=(e:MessageEvent<Job & {profile:Profile;cover?:ArrayBuffer}>)=>{
  try{
    const {profile,cover}=e.data
    const output=e.data.original??encode(e.data)
    const tag=new ID3Writer(output)
    const artists=[profile.artist,profile.featuring].filter(Boolean)
    if(profile.title) tag.setFrame('TIT2',profile.title)
    if(artists.length) tag.setFrame('TPE1',artists)
    if(profile.album) tag.setFrame('TALB',profile.album)
    if(profile.albumArtist) tag.setFrame('TPE2',profile.albumArtist)
    if(profile.remixer) tag.setFrame('TPE4',profile.remixer)
    if(profile.genre) tag.setFrame('TCON',[profile.genre])
    if(profile.date && /^\d{4}/.test(profile.date)) tag.setFrame('TYER',Number(profile.date.slice(0,4)))
    if(profile.track) tag.setFrame('TRCK',profile.track)
    if(profile.label) tag.setFrame('TPUB',profile.label)
    if(profile.isrc) tag.setFrame('TSRC',profile.isrc)
    for(const [description,value] of Object.entries({VERSION:profile.version,ORIGINALSONG:profile.originalSong,EXPLICIT:profile.explicit,RELEASEDATE:profile.date,FEATURING:profile.featuring})){
      if(value) tag.setFrame('TXXX',{description,value})
    }
    if(cover) tag.setFrame('APIC',{type:3,data:cover,description:'Cover'})
    tag.addTag()
    self.postMessage({blob:tag.getBlob()})
  }catch(error){self.postMessage({error:(error as Error).message})}
}
function encode({pcm,sampleRate,edits}:Extract<Job,{pcm:Float32Array[]}>):ArrayBuffer{
  const start=Math.round(edits.start*sampleRate),end=Math.min(pcm[0].length,edits.end?Math.round(edits.end*sampleRate):pcm[0].length)
  if(start<0 || end-start<1152) throw Error('Select a longer trim range.')
  let peak=0
  if(edits.normalize) for(const channel of pcm) for(let i=start;i<end;i++) peak=Math.max(peak,Math.abs(channel[i]))
  const gain=peak>0 ? .97/peak : 1
  const encoder=new Mp3Encoder(pcm.length,sampleRate,edits.quality)
  const parts:Uint8Array[]=[]
  let total=0
  for(let i=start;i<end;i+=1152){
    const channels=pcm.map(channel=>{
      const values=new Int16Array(Math.min(1152,end-i))
      for(let j=0;j<values.length;j++){
        const n=i+j,g=Math.min(1,edits.fadeIn?(n-start)/(edits.fadeIn*sampleRate):1,edits.fadeOut?(end-1-n)/(edits.fadeOut*sampleRate):1)
        values[j]=Math.min(32767,Math.max(-32768,Math.round(channel[n]*g*gain*32767)))
      }
      return values
    })
    const data=encoder.encodeBuffer(channels[0],channels[1])
    if(data.length){parts.push(data);total+=data.length}
    if((i-start)% (1152*40)===0) self.postMessage({progress:(i-start)/(end-start)})
  }
  const last=encoder.flush();parts.push(last);total+=last.length
  const data=new Uint8Array(total);let offset=0
  for(const part of parts){data.set(part,offset);offset+=part.length}
  return data.buffer
}
