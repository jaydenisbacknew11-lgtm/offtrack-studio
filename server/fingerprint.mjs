import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtemp,rm} from 'node:fs/promises'
import {createWriteStream} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Transform} from 'node:stream'
import {pipeline} from 'node:stream/promises'

const execute=promisify(execFile)
const limit=40_000_000
let active=false

export async function fingerprint(file, executable) {
  const {stdout}=await execute(executable,['-json','-length','120',file],{
    timeout:12000,maxBuffer:64_000,windowsHide:true
  })
  const {duration,fingerprint}=JSON.parse(stdout)
  if(!Number.isFinite(duration)||duration<1||!/^[-_a-zA-Z0-9]+$/.test(fingerprint))throw Error('Unreadable Chromaprint fingerprint.')
  return {duration:Math.round(duration),fingerprint}
}

export async function identifyAudio(req,res,env,fetcher=fetch) {
  const reply=(status,value)=>res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(value))
  const local=env.BIND_HOST==='127.0.0.1'
  if(req.method==='GET') return reply(200,{available:!!(local&&env.ACOUSTID_API_KEY&&env.FPCALC_PATH)})
  if(!local || req.method!=='POST' || req.headers.origin!==`http://127.0.0.1:${env.PORT||3000}` || req.headers.host!==`127.0.0.1:${env.PORT||3000}`)return reply(403,{error:'Fingerprinting is available from the local desktop app.'})
  if(!env.ACOUSTID_API_KEY || !env.FPCALC_PATH)return reply(503,{error:'Configure fpcalc and an AcoustID application key first.'})
  if(active)return reply(429,{error:'A fingerprint lookup is already running.'})
  if(req.headers['content-type']!=='application/octet-stream'||!(Number(req.headers['content-length'])>0)||Number(req.headers['content-length'])>limit)return reply(400,{error:'Choose an audio file under 40 MB.'})
  active=true
  let folder
  try {
    folder=await mkdtemp(join(tmpdir(),'offtrack-fp-'))
    const file=join(folder,'input')
    let received=0
    await pipeline(req,new Transform({transform(chunk,_,cb){
      received+=chunk.length
      cb(received>limit?Error('Audio too large.'):null,chunk)
    }}),createWriteStream(file),{signal:AbortSignal.timeout(15000)})
    const data=await fingerprint(file,env.FPCALC_PATH)
    const body=new URLSearchParams({client:env.ACOUSTID_API_KEY,duration:String(data.duration),fingerprint:data.fingerprint,meta:'recordings'})
    const response=await fetcher('https://api.acoustid.org/v2/lookup',{method:'POST',body,signal:AbortSignal.timeout(8000),redirect:'error'})
    if(!response.ok)throw Error('AcoustID unavailable.')
    const result=await response.json()
    if(result.status!=='ok')throw Error('AcoustID unavailable.')
    const matches=[]
    for(const item of result.results||[]){
      for(const recording of item.recordings||[]){
        if(matches.some(match=>match.recordingId===recording.id))continue
        const artist=(recording.artists||[]).map(v=>v.name).filter(Boolean).join(', ')
        if(recording.title && artist && /^[a-f0-9-]{36}$/.test(recording.id)){
          matches.push({title:recording.title,artist,source:'AcoustID',recordingId:recording.id,url:'https://musicbrainz.org/recording/'+recording.id,confidence:item.score>=.9?'High':item.score>=.7?'Medium':'Low'})
        }
        if(matches.length>=10)break
      }
      if(matches.length>=10)break
    }
    return reply(200,{matches})
  }catch{
    if(!res.destroyed)return reply(502,{error:'Fingerprint lookup failed. Check fpcalc, your key, or your connection.'})
  }finally{
    active=false
    if(folder)await rm(folder,{recursive:true,force:true}).catch(()=>{})
  }
}
