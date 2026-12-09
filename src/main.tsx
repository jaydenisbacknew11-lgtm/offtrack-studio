import {version as appVersion} from '../package.json'
import {CustomSuggestions} from './custom-suggestions'
import {spotifySearch,verifiedSpotifyTrack} from './spotify'
import {version as variant} from '../server/music-text.mjs'
import {WindowsInstall} from './windows-install'
import {InstallAction} from './install'
import {Account} from './account'
import {useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {motion,MotionConfig} from 'motion/react'
import {Activity, ArrowDownToLine, ArrowLeft, ArrowRight, AudioLines, BadgeCheck, BookOpen, Check, ChevronRight, CircleHelp, Clipboard, Disc3, Download, FileAudio, FolderOpen, Heart, History, Image as ImageIcon, LayoutGrid, Library, Link2, LoaderCircle, Lock, Unlock, LogIn, Moon, Music2, Pause, Play, Plus, Search, Settings2, Share2, ShieldCheck, SlidersHorizontal, Sparkles, Sun, UploadCloud, X} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './style.css'
import {allTracks,apiGet,catalogLookup,download,fields,fileName,newTrack,putTrack,putTracks,removeTrack,time,type Field,type Match,type Profile,type Source,type Track} from './model'
import {audioBlob,exportTrack,inspectAudio,peaks,remoteAudio} from './audio'
import {artStyles,cropArt,makeArt} from './art'

type Page='Studio'|'Library'|'Favorites'|'Export history'|'Spotify guide'|'Settings'|'Account'
const nav=[['Studio',LayoutGrid],['Library',Library],['Favorites',Heart],['Export history',History],['Spotify guide',CircleHelp],['Settings',Settings2]] as const
const labels:Record<Field,[string,string]>={title:['Song title','Titre'],artist:['Main artist','Artiste principal'],featuring:['Featuring artists','Artistes invités'],remixer:['Remix artist','Artiste du remix'],album:['Album','Album'],albumArtist:['Album artist','Artiste de l’album'],date:['Release date','Date de sortie'],genre:['Genre','Genre'],track:['Track number','Numéro de piste'],label:['Record label','Label'],isrc:['ISRC','ISRC'],explicit:['Explicit content','Contenu explicite'],version:['Version','Version'],originalSong:['Original song','Chanson originale']}
const translations:Record<Page,string>={Studio:'Studio',Library:'Bibliothèque',Favorites:'Favoris','Export history':'Historique','Spotify guide':'Guide Spotify',Settings:'Réglages',Account:'Compte'}
const placeholderWave=Array.from({length:95},()=>.15)
function useObjectURL(blob?:Blob){
  const [url,set]=useState('')
  useEffect(()=>{if(!blob){set('');return}const next=URL.createObjectURL(blob);set(next);return()=>URL.revokeObjectURL(next)},[blob])
  return url
}
function Cover({track,large=false}:{track:Track;large?:boolean}){
  const url=useObjectURL(track.cover)
  return <div className={'cover cover-0'+(large?' cover-large':'')}>{url?<img src={url} alt=""/>:<Disc3 size={large?44:21}/>}</div>
}
function Mark(){return <img className="app-mark" src="/icon-48.png" width="36" height="36" alt=""/>}
function SelectionLens({group}:{group:string}){
  return <motion.span aria-hidden="true" className="selection-lens" layoutId={group} transition={{type:'spring',stiffness:440,damping:39}}/>
}
function ConfirmDialog({title,accept,cancel,onAccept,onCancel}:{title:string;accept:string;cancel:string;onAccept:()=>void;onCancel:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close()},[])
  return <dialog ref={dialog} aria-labelledby="confirm-title" className="confirm-dialog" onCancel={onCancel}>
    <h2 id="confirm-title">{title}</h2><div className="action-row"><button autoFocus className="subtle" onClick={onCancel}>{cancel}</button><button className="primary" onClick={onAccept}>{accept}</button></div>
  </dialog>
}
function App(){
  const [compactNav,setCompactNav]=useState(false)
  const [page,setPage]=useState<Page>(()=>new URLSearchParams(location.search).has('account')?'Account':'Studio'), [tracks,setTracks]=useState<Track[]>([]), [active,setActive]=useState<Track|null>(null)
  const [link,setLink]=useState(''), [busy,setBusy]=useState(''), [toast,setToast]=useState(''), [progress,setProgress]=useState(0)
  const [matches,setMatches]=useState<Match[]>([]), [q,setQ]=useState(''), [filter,setFilter]=useState('All'), [selected,setSelected]=useState<string[]>([])
  const [theme,setTheme]=useState(()=>localStorage.getItem('offtrack-theme')||'dark'), [lang,setLang]=useState(()=>localStorage.getItem('offtrack-lang')||'en')
  const [guide,setGuide]=useState('iPhone'), [playing,setPlaying]=useState<string|null>(null), [drag,setDrag]=useState(false)
  const [preparedZip,setPreparedZip]=useState<Blob>()
  const [introMode,setIntroMode]=useState<'link'|'file'>('link'), [prepared,setPrepared]=useState<{file:File;id:string}|null>(null)
  const fileInput=useRef<HTMLInputElement>(null), input=useRef<HTMLInputElement>(null), player=useRef<HTMLAudioElement>(null), audioURL=useRef(''), attach=useRef<Track|null>(null), seek=useRef(0), locked=useRef(false)
  const t=(en:string,fr:string)=>lang==='fr'?fr:en
  const say=(message:string)=>setToast(message)
  const report=(e:unknown)=>say(e instanceof Error?e.message:String(e))
  const navigate=(p:Page)=>{setPage(p);setActive(null);setSelected([]);setQ('');setFilter('All');window.scrollTo(0,0)}
  const stop=()=>{player.current?.pause();setPlaying(null)}
  const open=(track:Track)=>{stop();setActive(track);setMatches([]);setPage('Studio');setPrepared(null);window.scrollTo(0,0)}
  useEffect(()=>{void allTracks().then(setTracks).catch(report)},[])
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('offtrack-theme',theme)},[theme])
  useEffect(()=>{document.documentElement.lang=lang;localStorage.setItem('offtrack-lang',lang)},[lang])
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),5600);return()=>clearTimeout(timer)},[toast])
  useEffect(()=>{
    const keyboard=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setToast('');return}
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();navigate('Studio');setIntroMode('link');requestAnimationFrame(()=>input.current?.focus())}
      if(e.code==='Space' && !/INPUT|TEXTAREA|BUTTON|SELECT/.test((e.target as Element)?.tagName||'') && audioURL.current){e.preventDefault();const a=player.current;if(a?.paused)void a.play().catch(report);else a?.pause()}
    }
    document.addEventListener('keydown',keyboard)
    return()=>document.removeEventListener('keydown',keyboard)
  },[])
  const run=async(label:string,job:()=>Promise<void>)=>{
    if(locked.current)return
    locked.current=true;setBusy(label);setProgress(0)
    try{await job()}catch(e){report(e)}finally{locked.current=false;setBusy('')}
  }
  const save=async(track:Track)=>{
    await putTrack(track)
    setTracks(prev=>[track,...prev.filter(x=>x.id!==track.id)])
    setActive(prev=>prev?.id===track.id?track:prev)
  }
  const filePicker=(target:Track|null=null)=>{attach.current=target;fileInput.current?.click()}
  const importFile=async(blob:Blob,name:string,target:Track|null)=>{
    const {tags,cover,inferredFields,...info}=await inspectAudio(blob,name)
    const duplicate=(await allTracks()).find(x=>x.hash===info.hash && x.id!==target?.id)
    if(duplicate){open(duplicate);say(t('This audio is already in your library.','Ce fichier figure déjà dans votre bibliothèque.'));return undefined}
    const entry=target??newTrack(tags)
    const profile={...entry.profile}
    const provenance={...entry.provenance}
    for(const field of fields){
      const hasEmbeddedValue=tags[field as keyof typeof tags]&&!inferredFields.includes(field as typeof inferredFields[number])
      const replaceGuess=field!=='title'&&field!=='version'&&target?.provenance?.[field]==='inferred'&&hasEmbeddedValue
      if(!target || ((!target.profile[field] || replaceGuess) && !target.locks?.includes(field))){
        if(tags[field as keyof typeof tags]){
          profile[field]=tags[field as keyof typeof tags]
          provenance[field]=inferredFields.includes(field as typeof inferredFields[number])?'inferred':'embedded'
        }
      }
    }
    const next={...entry,...info,profile,provenance,audio:blob,cover:target?.cover||cover,updated:Date.now(),edits:{...entry.edits,quality:info.format==='MP3'?0:320}}
    await save(next);open(next)
    return next
  }
  const attachAudioUrl=(track:Track,href:string)=>void run(t('Importing audio','Importation audio'),async()=>{
    const blob=await remoteAudio(href.trim()).catch(()=>{
      throw Error(t('This link could not be imported. If the creator offers a download, save it first and attach the file.', 'Ce lien ne peut pas être importé. Si l’artiste propose un téléchargement, enregistrez puis ajoutez le fichier.'))
    })
    const filename=decodeURIComponent(new URL(href).pathname.split('/').pop()||'audio')
    await importFile(blob,filename,track)
  })
  const importFiles=(files:File[],target:Track|null)=>void run(t('Importing audio','Importation audio'),async()=>{
    if(!files.length)return
    let count=0
    let last:Track|undefined
    const errors:string[]=[]
    for(const file of target?files.slice(0,1):files){
      try{last=await importFile(file,file.name,target);count++}catch(e){errors.push(file.name+' · '+(e as Error).message)}
    }
    if(errors.length)say(errors.join(' / '))
    else if(count>1)say(count+t(' tracks imported',' pistes importées'))
    if(count===1&&files.length===1&&last?.profile.title&&navigator.onLine){
      try{await lookup(last,true)}catch{say(t('Catalog offline. Local tags are still available.','Catalogue indisponible. Les tags locaux restent disponibles.'))}
    }
  })
  const lookup=async(track:Track,intelligent=false)=>{
    if(!track.profile.title.trim()) throw Error(t('Enter a song title first.','Saisissez d’abord un titre.'))
    const result=await catalogLookup({title:track.profile.title.trim(),artist:track.profile.artist.trim(),country:lang==='fr'?'FR':'US',duration:track.duration?String(Math.round(track.duration)):'',...(verifiedSpotifyTrack(track.source)?{source:track.source!.url!}:{})})
    setMatches(result.matches)
    if(result.cached)say(t('Showing cached catalog results.','Résultats du catalogue en cache.'))
    if(intelligent && !track.profile.version && !variant(track.profile.title)){
      const exact=result.matches.filter(m=>m.confidence==='High' && !variant(m.title||''))
      const sameAlbum=exact.filter(m=>track.profile.album && m.album?.toLowerCase()===track.profile.album.toLowerCase())
      const best=exact.find(m=>m.source==='Spotify') ?? sameAlbum[0] ?? (exact.length===1?exact[0]:undefined)
      if(best){
        const next={...track,profile:{...track.profile},provenance:{...track.provenance},match:best}
        for(const f of fields){
          const values=[...new Set((best.source==='Spotify'?[best]:sameAlbum.length?sameAlbum:[best]).map(candidate=>candidate[f]).filter(Boolean))]
          if(next.profile[f] || track.locks?.includes(f) || values.length!==1)continue
          next.profile[f]=values[0]!
          next.provenance[f]='catalog'
        }
        await save(next)
      }
    }
    if(!result.matches.length) say(result.unavailable.length?t('Some catalogs are unavailable. You can retry or edit the profile manually.','Certains catalogues sont indisponibles. Réessayez ou modifiez le profil.'):t('No catalog matches found.','Aucun résultat dans les catalogues.'))
  }
  const analyze=()=>void run(t('Analyzing link','Analyse du lien'),async()=>{
    if(!link.trim()) {input.current?.focus();throw Error(t('Paste a link to analyze.','Collez un lien à analyser.'))}
    let url:URL
    try{url=new URL(link.trim())}catch{throw Error(t('Enter a valid HTTPS link.','Saisissez un lien HTTPS valide.'))}
    if(url.protocol!=='https:'||url.username||url.password||url.port)throw Error(t('Enter a public HTTPS link.','Saisissez un lien HTTPS public.'))
    const platform=/^open\.spotify\.com$/i.test(url.hostname) || /^(?:www\.|m\.|music\.)?youtube\.com$|^youtu\.be$|^(?:(?:www|vm|vt)\.)?tiktok\.com$|^(?:(?:www|m|on)\.)?soundcloud\.com$|^(?:[a-z0-9-]+\.)?bandcamp\.com$/i.test(url.hostname)
    const result=platform?await apiGet<Source & {download?:string;match?:Match}>('import',{url:link.trim()}).catch((error:Error)=>({provider:url.hostname,title:'',direct:false,unavailable:error.message})):{provider:'Direct audio',title:decodeURIComponent(url.pathname.split('/').pop()||'').replace(/\.(mp3|m4a|wav|flac)$/i,''),direct:true}
    const {download:authorizedDownload,unavailable,match:sourceMatch,...source}=result as Source & {download?:string;unavailable?:string;match?:Match}
    source.url=source.direct && url.search ? undefined : url.href
    const byline=source.provider==='Bandcamp'||source.provider==='SoundCloud'?source.title.match(/^(.*?)(?:,)? by (.+)$/i):null
    if(byline){source.title=byline[1];source.creator=byline[2]}
    const parts=source.title.split(/\s+[–—-]\s+/)
    const title=parts.length>1?parts.slice(1).join(' - '):source.title
    const versionName=source.version||variant(source.title)
    const featuring=title.match(/\s*[([](?:feat\.?|ft\.?|featuring)\s+([^\])]+)[)\]]/i)?.[1]||''
    const remixer=versionName.toLowerCase()==='remix'?title.match(/\s*[([]([^\])]+?)\s+remix[)\]]/i)?.[1]||'':''
    let track:Track={...newTrack({title,artist:parts.length>1?parts[0]:byline?.[2]||'',version:versionName,featuring,remixer}),source,provenance:{title:'inferred' as const,artist:'inferred' as const,version:'inferred' as const}}
    for(const field of ['artist','remixer','genre','originalSong'] as const){
      const value=source.credits?.[field]
      if(value){
        track.profile[field]=value
        track.provenance={...track.provenance,[field]:'source'}
      }
    }
    if(sourceMatch){
      for(const field of fields){
        const value=sourceMatch[field]
        if(value){track.profile[field]=value;track.provenance={...track.provenance,[field]:'catalog'}}
      }
      track={...track,match:sourceMatch}
    }
    await save(track);open(track);setLink('')
    if(sourceMatch){setMatches([sourceMatch]);return}
    if(unavailable)say(t('Public metadata is unavailable. The link was saved with your draft.','Les métadonnées publiques sont indisponibles. Le lien a été enregistré dans votre brouillon.'))
    if(source.direct||authorizedDownload){
      const href=authorizedDownload||link.trim()
      try{const audio=await remoteAudio(href);const name=authorizedDownload?source.title:decodeURIComponent(new URL(href).pathname.split('/').pop()||'audio');const imported=await importFile(audio,name,track);if(!imported){await removeTrack(track.id);setTracks(previous=>previous.filter(item=>item.id!==track.id));return}track=imported as typeof track}
      catch{say(t('Direct import unavailable. Attach the audio file to continue.','Importation directe indisponible. Ajoutez le fichier audio.'))}
    }
    if(track.profile.title)try{await lookup(track,true)}catch{say(t('Catalog lookup is temporarily unavailable.','La recherche est temporairement indisponible.'))}
  })
  const play=async(track:Track)=>{
    const audio=player.current
    if(!audio)return
    if(playing===track.id){audio.pause();return}
    if(audio.dataset.track!==track.id || !audioURL.current){
      const blob=audioBlob(track)
      if(!blob){say(t('Attach audio to play this track.','Ajoutez le fichier audio pour écouter cette piste.'));return}
      if(audioURL.current)URL.revokeObjectURL(audioURL.current)
      audioURL.current=URL.createObjectURL(blob);audio.src=audioURL.current;audio.dataset.track=track.id
      if(seek.current){audio.currentTime=seek.current;seek.current=0}
    }
    try{await audio.play()}catch{say(t('This browser could not play the audio format.','Ce navigateur ne peut pas lire ce format audio.'))}
  }
  const writeExport=async(track:Track)=>{
    const blob=await exportTrack(track,setProgress)
    const file=new File([blob],fileName(track,'mp3'),{type:'audio/mpeg'})
    return file
  }
  const singleExport=(track:Track)=>void run(t('Preparing MP3','Préparation du MP3'),async()=>{
    const file=await writeExport(track)
    setPrepared({file,id:track.id})
    download(file,file.name)
    await save({...track,exported:[Date.now(),...track.exported].slice(0,100)})
    say(t('Your MP3 is ready.','Votre MP3 est prêt.'))
  })
  const zip=()=>void run(t('Preparing ZIP','Préparation du ZIP'),async()=>{
    const batch=tracks.filter(track=>selected.includes(track.id))
    if(!batch.length)return
    const contents:Record<string,Uint8Array>={}
    const done:Track[]=[]
    let total=0
    if(batch.length>12)throw Error(t('Select up to 12 tracks per ZIP.','Sélectionnez jusqu’à 12 pistes par ZIP.'))
    for(const track of batch){
      if(!audioBlob(track))throw Error(t('Attach audio for every selected track.','Ajoutez l’audio à chaque piste sélectionnée.'))
      const file=await writeExport(track)
      total+=file.size
      if(total>60_000_000)throw Error(t('ZIP limit is 60 MB. Export smaller batches.','Limite ZIP de 60 Mo. Réduisez la sélection.'))
      let name=file.name,n=1
      while(contents[name])name=file.name.replace(/\.mp3$/,' ('+(++n)+').mp3')
      contents[name]=new Uint8Array(await file.arrayBuffer());done.push({...track,exported:[Date.now(),...track.exported].slice(0,100)})
    }
    const {zip:compress}=await import('fflate')
    const bytes=await new Promise<Uint8Array>((resolve,reject)=>compress(contents,{level:0},(error,data)=>error?reject(error):resolve(data)))
    const archive=new Blob([new Uint8Array(bytes)],{type:'application/zip'})
    setPreparedZip(archive)
    download(archive,'Offtrack Studio.zip')
    await putTracks(done)
    setTracks(prev=>prev.map(x=>done.find(d=>x.id===d.id)??x))
    say(t('ZIP downloaded.','ZIP téléchargé.'))
  })
  const [batchField,setBatchField]=useState<Field>('album'),[batchValue,setBatchValue]=useState('')
  const batchEdit=()=>void run(t('Saving profiles','Enregistrement'),async()=>{
    const changed=tracks.filter(x=>selected.includes(x.id)&&!x.locks?.includes(batchField)).map(x=>({...x,updated:Date.now(),match:undefined,provenance:{...x.provenance,[batchField]:'manual' as const},profile:{...x.profile,[batchField]:batchValue}}))
    await putTracks(changed);setTracks(old=>old.map(x=>changed.find(v=>v.id===x.id)??x));setBatchValue('')
    say(changed.length+t(' profiles updated.',' profils mis à jour.'))
  })
  const sorted=useMemo(()=>[...tracks].sort((a,b)=>page==='Export history'?(b.exported[0]||0)-(a.exported[0]||0):b.updated-a.updated),[tracks,page])
  const listed=sorted.filter(x=>(page==='Favorites'?x.favorite:page==='Export history'?x.exported.length:true)&&[x.profile.title,x.profile.artist,x.profile.album,x.profile.genre].some(v=>v.toLowerCase().includes(q.toLowerCase()))&&(filter==='Drafts'?!x.audio||!x.exported.length:filter==='Exported'?x.exported.length:true))
  const [clock,setClock]=useState(0)
  const shellT=t(page,translations[page])
  return <div className={compactNav?'app compact-nav':'app'}>
    <audio ref={player} onPlay={()=>setPlaying(player.current?.dataset.track||null)} onPause={()=>setPlaying(null)} onEnded={()=>setPlaying(null)} onTimeUpdate={()=>setClock(player.current?.currentTime||0)} onLoadedMetadata={()=>{const a=player.current;const track=tracks.find(x=>x.id===a?.dataset.track);if(track&&!track.duration&&a&&Number.isFinite(a.duration))void save({...track,duration:a.duration}).catch(report)}}/>
    <input ref={fileInput} type="file" className="sr-only" tabIndex={-1} multiple accept=".mp3,.wav,.flac,.m4a,audio/mpeg,audio/wav,audio/flac,audio/mp4" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';importFiles(files,attach.current)}}/>
    <aside className="sidebar">
      <button className="brand" aria-label={t('Offtrack Studio home','Accueil Offtrack Studio')} onClick={()=>navigate('Studio')}><span className="desktop-logo"><span className="studio-credit"><Mark/>Offtrack</span></span><span className="compact-logo"><Mark/></span></button>
      <div className="nav-set"><p>{t('WORKSPACE','ESPACE DE TRAVAIL')}</p>{nav.slice(0,4).map(([name,Icon])=><button key={name} className={page===name?'nav-active':''} aria-current={page===name?'page':undefined} aria-label={t(name,translations[name])} onClick={()=>navigate(name)}>{page===name&&<SelectionLens group="sidebar"/>}<Icon size={18}/><span className="nav-label">{t(name,translations[name])}</span></button>)}</div>
      <div className="nav-set secondary"><p>{t('PREFERENCES','PRÉFÉRENCES')}</p>{nav.slice(4).map(([name,Icon])=><button key={name} className={page===name?'nav-active':''} aria-current={page===name?'page':undefined} aria-label={t(name,translations[name])} onClick={()=>navigate(name)}>{page===name&&<SelectionLens group="sidebar"/>}<Icon size={18}/><span className="nav-label">{t(name,translations[name])}</span></button>)}</div>
      <div className="sidebar-foot"><div className="local-status"><span/><div><strong>{t('Local workspace','Espace local')}</strong><small>{t('Stored on this device','Sur cet appareil')}</small></div><ShieldCheck size={16}/></div></div>
    </aside>
    <div className="body">
      <header className="header"><div className="breadcrumb"><button className="icon-button" aria-expanded={!compactNav} aria-label={t('Toggle sidebar','Basculer la barre latérale')} onClick={()=>setCompactNav(!compactNav)}><LayoutGrid size={16}/></button><span>Offtrack Studio</span><ChevronRight size={14}/><strong>{shellT}</strong></div><button className="mobile-brand" onClick={()=>navigate('Studio')}><Mark/> Offtrack.</button><div className="header-tools">{page!=='Account'&&<button className="subtle account-entry" onClick={()=>navigate('Account')}><LogIn size={16}/>{t('Log in','Connexion')}</button>}<span className="private"><span/>{t('On-device processing','Traitement local')}</span><button className="icon-button" aria-label={t('Toggle theme','Changer le thème')} title={t('Toggle theme','Changer le thème')} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={17}/>:<Moon size={17}/>}</button><button className="icon-button language" aria-label={t('Switch to French','Passer en anglais')} onClick={()=>setLang(lang==='en'?'fr':'en')}>{lang.toUpperCase()}</button></div></header>
      <main><InstallAction t={t}/>
        <motion.div key={active?.id||page} initial={{opacity:0,y:7,scale:.996}} animate={{opacity:1,y:0,scale:1}} transition={{duration:.23}} className="page">
        {active?<Editor key={active.id} track={active} t={t} busy={busy} save={save} run={run} say={say} attach={()=>filePicker(active)} attachUrl={attachAudioUrl} lang={lang==='fr'?'fr':'en'} back={()=>navigate('Studio')} matches={matches} onFingerprint={()=>void run(t('Matching audio fingerprint','Identification audio'),async()=>{
          if(!active.audio)return
          const response=await fetch('/api/fingerprint',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:active.audio,signal:AbortSignal.timeout(39000)})
          const result=await response.json()
          if(!response.ok)throw Error(result.error)
          setMatches(result.matches)
          if(!result.matches.length)say(t('No fingerprint match found.','Aucune empreinte correspondante.'))
        })} search={draft=>void run(t('Searching catalogs','Recherche'),()=>lookup(draft))} onPlay={()=>void play(active)} playing={playing===active.id} clock={player.current?.dataset.track===active.id?clock:0} onSeek={value=>{if(player.current?.dataset.track===active.id){player.current.currentTime=value;setClock(value)}else{seek.current=value;void play(active)}}} onExport={singleExport} prepared={prepared?.id===active.id?prepared.file:null} onGuide={()=>navigate('Spotify guide')} onDelete={()=>void run(t('Removing track','Suppression'),async()=>{await removeTrack(active.id);setTracks(prev=>prev.filter(x=>x.id!==active.id));navigate('Library')})}/>
          :page==='Account'?<div className="login-view">
          <div className="login-shell">
            <div className="login-welcome"><div>
              <h1>{t('Your studio.','Votre studio.')}</h1>
              <p>{t('Sign in, create an account, or continue using Offtrack Studio on this device.','Connectez-vous, créez un compte ou continuez à utiliser Offtrack Studio sur cet appareil.')}</p>
              <button className="subtle" onClick={()=>navigate('Studio')}>{t('Continue as guest','Continuer sans compte')}<ArrowRight size={15}/></button>
            </div></div>
            <Account t={t}/>
          </div>
        </div>:page==='Studio'?<>
          <section className="hero">
            <div className="hero-image" aria-hidden="true"/><div className="hero-copy"><div className="eyebrow"><AudioLines size={15}/> OFFTRACK STUDIO</div>
              <h1>{t('Your music.','Votre musique.')}<br/><em>{t('Outside the catalog.','Hors catalogue.')}</em></h1>
              <p>{t('Tag edits, remixes, and unreleased tracks. Make them yours, then take them to Spotify Local Files.','Identifiez vos edits, remixes et inédits. Personnalisez-les, puis ajoutez-les aux fichiers locaux de Spotify.')}</p>
              <div className="hero-actions"><button className="primary" onClick={()=>filePicker()}><UploadCloud size={15}/>{t('Upload audio','Ajouter un fichier audio')}</button><button className="hero-guide" onClick={()=>navigate('Spotify guide')}>{t('How Spotify Local Files work','Utiliser les fichiers locaux Spotify')} <ArrowRight size={14}/></button></div>
            </div>
          </section>
          <div className="dashboard-grid">
            <section className="panel import-panel">
              <div className="panel-heading"><span className="tile"><Plus size={21}/></span><div><h2>{t('Import a track','Importer une piste')}</h2><p>{t('Start with a link or an audio file.','Commencez avec un lien ou un fichier audio.')}</p></div></div>
              <div className="tabs"><button className={introMode==='link'?'chosen':''} aria-pressed={introMode==='link'} onClick={()=>{setIntroMode('link');requestAnimationFrame(()=>input.current?.focus())}}><Link2 size={15}/>{t('Paste a link','Coller un lien')}</button><button className={introMode==='file'?'chosen':''} aria-pressed={introMode==='file'} onClick={()=>setIntroMode('file')}><FileAudio size={15}/>{t('Audio file','Fichier audio')}</button></div>
              {introMode==='link'&&<><form className="link-form" onSubmit={e=>{e.preventDefault();analyze()}}><div className="link-field"><Link2 size={17}/><input ref={input} value={link} onChange={e=>setLink(e.target.value)} aria-label={t('Track link','Lien de la piste')} placeholder={t('Paste a track URL…','Collez l’URL d’une piste…')} inputMode="url"/><button type="button" aria-label={t('Paste from clipboard','Coller depuis le presse-papiers')} title={t('Paste from clipboard','Coller depuis le presse-papiers')} onClick={()=>void (navigator.clipboard?.readText()??Promise.reject()).then(setLink).catch(()=>{input.current?.focus();say(t('Paste with your keyboard or touch menu.','Collez avec le clavier ou le menu tactile.'))})}><Clipboard size={15}/></button></div><button className="primary" disabled={!!busy}><Sparkles size={16}/>{t('Analyze link','Analyser')}</button></form><div className="providers"><span><span className="yt"><Play size={10} fill="currentColor"/></span>YouTube</span><span><Music2 size={13}/>TikTok</span><span><AudioLines size={15}/>SoundCloud</span><span><span className="bandcamp"/>Bandcamp</span></div></>}
              <button className={'drop '+(drag?'drag':'')} onClick={()=>filePicker()} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);importFiles(Array.from(e.dataTransfer.files),null)}}><UploadCloud size={22}/><span><strong>{t('Drop an audio file here','Déposez un fichier audio ici')}</strong> {t('or','ou')} <b>{t('browse files','parcourir')}</b><small>MP3, WAV, FLAC, M4A · {t('up to 40 MB','jusqu’à 40 Mo')}</small></span></button>
            </section>
          <section className="panel recent"><div className="section-title"><div><h2>{t('Recent tracks','Pistes récentes')}</h2><p>{t('Pick up where you left off.','Reprenez là où vous en étiez.')}</p></div><button className="subtle" onClick={()=>navigate('Library')}>{t('View library','Bibliothèque')} <ArrowRight size={15}/></button></div><TrackList items={sorted.slice(0,4)} {...{t,open,playing}} onPlay={track=>void play(track)} favorite={track=>void save({...track,favorite:!track.favorite}).catch(report)}/></section>
          </div>
          <WindowsInstall t={t}/>
          </>:page==='Settings'?<><div className="page-title"><h1>{shellT}</h1><p>{t('Personalize your workspace.','Personnalisez votre espace de travail.')}</p></div><section className="panel settings-panel"><div className="mobile-shortcuts"><button className="subtle" onClick={()=>navigate('Export history')}><History size={16}/>{t('Export history','Historique')}</button><button className="subtle" onClick={()=>navigate('Spotify guide')}><CircleHelp size={16}/>{t('Spotify guide','Guide Spotify')}</button></div><label>{t('Appearance','Apparence')}<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="dark">{t('Dark','Sombre')}</option><option value="light">{t('Light','Clair')}</option></select></label><label>{t('Language','Langue')}<select value={lang} onChange={e=>setLang(e.target.value)}><option value="en">English</option><option value="fr">Français</option></select></label><div><h2>{t('Install Offtrack Studio','Installer Offtrack Studio')}</h2><p>{t('On iPhone, open Safari’s Share menu and choose Add to Home Screen. On Android and desktop, choose Install or Add to Home Screen in the browser menu when available.','Sur iPhone, ouvrez le menu Partager de Safari, puis choisissez Ajouter à l’écran d’accueil. Sur Android et ordinateur, utilisez le menu du navigateur.')}</p></div><div><h2>{t("About","À propos")}</h2><p>Offtrack {appVersion} · 514 Software</p></div></section><button className="subtle settings-account" onClick={()=>navigate('Account')}><LogIn size={16}/>{t('Manage account','Gérer le compte')}</button></>:page==='Spotify guide'?<><div className="page-title"><h1>{t('Spotify Local Files','Fichiers locaux Spotify')}</h1><p>{t('Play your exported tracks alongside your Spotify library.','Écoutez vos exports dans votre bibliothèque Spotify.')}</p></div><section className="panel settings-panel"><div className="tabs">{['iPhone','Android','Desktop'].map(s=><button key={s} className={guide===s?'chosen':''} aria-pressed={guide===s} onClick={()=>setGuide(s)}>{s==='Desktop'?t(s,'Ordinateur'):s}</button>)}</div><ol className="guide-list">{(guide==='iPhone'?[t('Save the MP3 in Files. Move it to the Spotify folder under On My iPhone if Spotify creates one.','Enregistrez le MP3 dans Fichiers, puis déplacez-le vers le dossier Spotify dans Sur mon iPhone.'),t('In Spotify, open Settings and privacy, then Apps and devices. Enable Local audio files.','Dans Spotify, ouvrez Préférences et confidentialité, puis Applications et appareils. Activez les fichiers audio locaux.'),t('Open Local Files in Your Library.','Ouvrez Fichiers locaux dans Bibliothèque.')]:guide==='Android'?[t('Download the MP3 to your device.','Téléchargez le MP3 sur votre appareil.'),t('In Spotify Settings and privacy, go to Apps and devices and enable Local audio files. Grant media access when prompted.','Dans Spotify, activez les fichiers audio locaux dans Applications et appareils et autorisez l’accès aux médias.'),t('Open Local Files in Your Library.','Ouvrez Fichiers locaux dans Bibliothèque.')]:[t('Save your MP3 files in one folder.','Enregistrez vos MP3 dans un dossier.'),t('Open the Spotify desktop app. In Settings, enable Show Local Files and add your folder as a source.','Dans l’application Spotify, activez Afficher les fichiers locaux dans Préférences et ajoutez le dossier.'),t('Open Local Files in Your Library.','Ouvrez Fichiers locaux dans Bibliothèque.')]).map(x=><li key={x}>{x}</li>)}</ol><a className="subtle inline" href="https://support.spotify.com/article/local-files/" target="_blank" rel="noreferrer">{t('Spotify’s Local Files help','Aide Spotify sur les fichiers locaux')} <ArrowRight size={15}/></a></section></>:<>
          <div className="page-title library-title"><div><h1>{shellT}</h1><p>{t('Find, edit, and export tracks saved on this device.','Recherchez, modifiez et exportez les pistes de cet appareil.')}</p></div><button className="primary" onClick={()=>filePicker()}><Plus size={17}/>{t('Import audio','Importer')}</button></div>
          <div className="library-tools"><label className="link-field"><Search size={17}/><input aria-label={t('Search tracks','Rechercher des pistes')} placeholder={t('Search tracks…','Rechercher…')} value={q} onChange={e=>setQ(e.target.value)}/></label><select aria-label={t('Filter tracks','Filtrer les pistes')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="All">{t('All tracks','Toutes les pistes')}</option><option value="Drafts">{t('Drafts','Brouillons')}</option><option value="Exported">{t('Exported','Exportées')}</option></select></div>
          {!!selected.length&&<div className="panel batch"><strong>{selected.length} {t('selected','sélectionnées')}</strong><select aria-label={t('Metadata field','Champ de métadonnées')} value={batchField} onChange={e=>setBatchField(e.target.value as Field)}>{fields.map(f=><option key={f} value={f}>{t(...labels[f])}</option>)}</select><input value={batchValue} onChange={e=>setBatchValue(e.target.value)} placeholder={t('New field value','Nouvelle valeur')} aria-label={t('New field value','Nouvelle valeur')}/><button className="subtle" disabled={!!busy||!batchValue.trim()} onClick={batchEdit}>{t('Apply to selected','Modifier la sélection')}</button><button className="primary" disabled={!!busy} onClick={zip}><Download size={15}/>ZIP</button></div>}
          {preparedZip&&<div className="panel prepared"><BadgeCheck size={17}/><span>{t('Batch export ready','Export groupé prêt')}</span><button className="subtle" onClick={()=>download(preparedZip,'Offtrack Studio.zip')}><Download size={16}/>{t('Download ZIP','Télécharger le ZIP')}</button><button className="icon-button" aria-label={t('Dismiss ZIP','Fermer')} onClick={()=>setPreparedZip(undefined)}><X size={16}/></button></div>}
          <TrackList items={listed} {...{t,open,playing,selected}} select={id=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])} onPlay={track=>void play(track)} favorite={track=>void save({...track,favorite:!track.favorite}).catch(report)} history={page==='Export history'}/>
          </>}
        </motion.div>

      </main>
    </div>
    <div className="mobile-nav" aria-label={t('Navigation','Navigation')}>{[nav[0],nav[1],nav[2],nav[5]].map(([name,Icon])=><button key={name} className={page===name?'selected':''} aria-current={page===name?'page':undefined} aria-label={t(name,translations[name])} onClick={()=>navigate(name)}>{page===name&&<SelectionLens group="dock"/>}<Icon size={20}/><span className="nav-label">{t(name,translations[name])}</span></button>)}</div>
    {(busy||toast)&&<div className={'toast '+(busy?'working':'')} role="status">{busy?<><LoaderCircle className="spinner" size={19}/><span>{busy}… {progress?Math.round(progress*100)+'%':''}</span><progress max={1} value={progress||undefined}/></>:<><span>{toast}</span><button aria-label={t('Dismiss','Fermer')} onClick={()=>setToast('')}><X size={17}/></button></>}</div>}
  </div>
}
type T=(en:string,fr:string)=>string
function TrackList({items,t,open,playing,onPlay,favorite,selected,select,history}:{items:Track[];t:T;open:(track:Track)=>void;playing:string|null;onPlay:(track:Track)=>void;favorite:(track:Track)=>void;selected?:string[];select?:(id:string)=>void;history?:boolean}){
  if(!items.length)return <div className="panel empty"><FolderOpen size={28}/><h3>{t('No tracks here yet','Aucune piste pour le moment')}</h3><p>{t('Imported tracks and saved drafts appear in your library.','Les pistes importées et vos brouillons apparaissent ici.')}</p></div>
  return <div className="track-list">{items.map(track=><div className="track-row" key={track.id}>{select&&<input type="checkbox" aria-label={t('Select ','Sélectionner ')+track.profile.title} checked={selected?.includes(track.id)} onChange={()=>select(track.id)}/>}<button className={'cover-button'+(playing===track.id?' is-playing':'')} disabled={!track.audio} onClick={()=>onPlay(track)} aria-label={(playing===track.id?t('Pause ','Pause '):t('Play ','Lire '))+track.profile.title}><Cover track={track}/><span>{playing===track.id?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}</span></button><button className="track-name" onClick={()=>open(track)}><strong>{track.profile.title||t('Untitled track','Piste sans titre')}</strong><small>{track.profile.artist||t('Local track','Piste locale')}</small></button><span className="file-type" data-format={(track.format||'Draft').toLowerCase()}>{track.format||t('Draft','Brouillon')}</span><span className="duration">{history&&track.exported[0]?<details><summary>{new Date(track.exported[0]).toLocaleDateString()}</summary><ul>{track.exported.map((date,i)=><li key={i}>{new Date(date).toLocaleString()}</li>)}</ul></details>:track.duration?time(track.duration):'—'}</span><button className={'icon-button row-icon '+(track.favorite?'favorited':'')} aria-label={track.favorite?t('Remove favorite','Retirer des favoris'):t('Add favorite','Ajouter aux favoris')} onClick={()=>favorite(track)}><Heart size={17} fill={track.favorite?'currentColor':'none'}/></button><button className="icon-button row-icon" onClick={()=>open(track)} aria-label={t('Open track','Ouvrir la piste')}><ChevronRight size={17}/></button></div>)}</div>
}
type EditorProps={track:Track;t:T;busy:string;save:(tr:Track)=>Promise<void>;run:(label:string,job:()=>Promise<void>)=>Promise<void>;say:(s:string)=>void;attach:()=>void;attachUrl:(track:Track,url:string)=>void;lang:'en'|'fr';back:()=>void;matches:Match[];onFingerprint:()=>void;search:(track:Track)=>void;onPlay:()=>void;playing:boolean;clock:number;onSeek:(n:number)=>void;onExport:(tr:Track)=>void;prepared:File|null;onGuide:()=>void;onDelete:()=>void}
function Editor({track,t,busy,save,run,say,attach,attachUrl,lang,back,matches,onFingerprint,search,onPlay,playing,clock,onSeek,onExport,prepared,onGuide,onDelete}:EditorProps){
  const canApply=(m:Match)=>{
    const current=draft.profile.version || variant(draft.profile.title)
    const candidate=variant(m.title||'')
    return current ? current.toLowerCase()===candidate.toLowerCase() && draft.profile.title.toLowerCase().trim()===m.title?.toLowerCase().trim() : !candidate
  }
  const [tab,setTab]=useState<'profile'|'art'|'audio'>('profile')
  const [draft,setDraft]=useState(track), [wave,setWave]=useState<number[]>([]), [waveMessage,setWaveMessage]=useState('')
  const [crop,setCrop]=useState<Blob>(),[zoom,setZoom]=useState(1),[x,setX]=useState(50),[y,setY]=useState(50)
  const [artURL,setArtURL]=useState(''),[confirmation,setConfirmation]=useState<'delete'|'exit'|null>(null)
  const unsaved=useRef(false)
  const cropURL=useObjectURL(crop)
  const coverInput=useRef<HTMLInputElement>(null)
  const [fingerprintEnabled,setFingerprintEnabled]=useState(false)
  useEffect(()=>{
    if(location.hostname!=='127.0.0.1')return
    const controller=new AbortController()
    fetch('/api/fingerprint',{signal:controller.signal}).then(async r=>r.ok?await r.json():null).then(result=>setFingerprintEnabled(!!result?.available)).catch(()=>{})
    return ()=>controller.abort()
  },[])
  const sound=useMemo(()=>audioBlob(track),[track.audio])
  useEffect(()=>{
    setDraft(old=>unsaved.current?{...old,audio:track.audio,format:track.format,duration:track.duration,bitrate:track.bitrate,exported:track.exported}:track)
  },[track])
  useEffect(()=>{
    if(!sound)return
    let canceled=false
    setWave([]);setWaveMessage('')
    peaks(sound,track.duration).then(data=>{if(!canceled)setWave(data)}).catch(()=>{if(!canceled)setWaveMessage('unavailable')})
    return()=>{canceled=true}
  },[sound,track.duration])
  const update=(next:Track)=>{unsaved.current=true;setDraft(next)}
  const persist=async(next:Track)=>{await save({...next,updated:Date.now()});unsaved.current=false;setDraft({...next,updated:Date.now()})}
  const patch=(name:Field,value:string)=>update({...draft,match:name==='title'||name==='artist'||name==='version'?undefined:draft.match,provenance:{...draft.provenance,[name]:'manual'},profile:{...draft.profile,[name]:value}})
  const selectedArt=async(blob:Blob)=>{await persist({...draft,cover:blob});setCrop(undefined);say(t('Artwork saved.','Pochette enregistrée.'))}
  const useCover=(url:string)=>void run(t('Loading artwork','Chargement de la pochette'),async()=>{
    const response=await fetch('/api/artwork?'+new URLSearchParams({url}),{signal:AbortSignal.timeout(18000)})
    if(!response.ok)throw Error(t('Artwork is unavailable.','Pochette indisponible.'))
    setCrop(await response.blob());setZoom(1);setX(50);setY(50);setTab('art')
  })
  const apply=(m:Match)=>void run(t('Saving song profile','Enregistrement du profil'),async()=>{
    const profile={...draft.profile}
    if(!canApply(m))throw Error(t('This release has a different title. Edit your version’s tags manually.','Cette version porte un autre titre. Modifiez ses tags manuellement.'))
    let details:Partial<Profile>={}
    if(m.releaseId&&m.recordingId){
      try {details=await apiGet('release',{release:m.releaseId,recording:m.recordingId})}
      catch { /* Base search data remains available. */ }
    }
    const provenance={...draft.provenance}
    for(const field of fields){
      const value=details[field]||m[field]
      if(value && !draft.locks?.includes(field)){profile[field]=value;provenance[field]='catalog'}
    }
    await persist({...draft,profile,provenance,match:m})
    say(t('Catalog match applied.','Résultat appliqué.'))
  })
  const ext=draft.cover?.type==='image/png'?'png':draft.cover?.type==='image/webp'?'webp':'jpg'
  const duration=draft.duration||0
  const seekPercent=duration?clock/duration:0
  const confirmExit=()=>{if(unsaved.current)setConfirmation('exit');else back()}
  const [audioUrl,setAudioUrl]=useState('')
  const docs=t('Spotify guide','Guide Spotify')
  const spotifyTrack=verifiedSpotifyTrack(draft.source)
  const spotifyUrl=spotifyTrack||(draft.profile.title.trim()&&!draft.profile.version
    ?spotifySearch(draft.profile.title.trim(),draft.profile.artist.trim()):undefined)
  return <>
    <button className="subtle back" onClick={confirmExit}><ArrowLeft size={17}/>{t('Back to Studio','Retour au Studio')}</button>
    <div className="editor-head panel"><Cover track={draft} large/><div><div className="eyebrow"><AudioLines size={14}/>{t('SONG PROFILE','PROFIL DE LA PISTE')}</div><h1>{draft.profile.title||t('Untitled track','Piste sans titre')}</h1><p>{[draft.profile.artist,draft.format,duration?time(duration):'',draft.bitrate?draft.bitrate+' kbps':''].filter(Boolean).join(' · ')||t('Draft profile','Profil brouillon')}</p></div><button className="primary" disabled={!!busy||!sound} onClick={()=>onExport(draft)}><Download size={17}/>{t('Export MP3','Exporter MP3')}</button></div>
    {prepared&&<div className="panel prepared"><BadgeCheck size={20}/><span>{prepared.name}</span><button className="subtle" onClick={()=>download(prepared,prepared.name)}><Download size={16}/>{t('Download','Télécharger')}</button>{navigator.canShare?.({files:[prepared]})&&<button className="subtle" onClick={()=>void navigator.share({files:[prepared]}).catch(e=>{if(e.name!=='AbortError')say(e.message)})}><Share2 size={16}/>{t('Share','Partager')}</button>}</div>}
    <div className="editor-layout">
    <section className="panel edit-main">
      <div className="tabs">{([['profile',Music2,'Metadata','Métadonnées'],['art',ImageIcon,'Artwork','Pochette'],['audio',Activity,'Audio','Audio']] as const).map(([key,Icon,en,fr])=><button key={key} className={tab===key?'chosen':''} aria-pressed={tab===key} onClick={()=>setTab(key)}><Icon size={17}/>{t(en,fr)}</button>)}</div>
      {tab==='profile'?<>
        <div className="section-title"><div><h2>{t('Track details','Détails de la piste')}</h2><p>{t('Edit the information embedded in your MP3.','Modifiez les informations intégrées au MP3.')}</p></div></div>
        {draft.profile.version&&<div className="notice">{t('Version detected or assigned. Only apply matches for this exact recording.','Version détectée ou attribuée. Appliquez uniquement un résultat pour cet enregistrement.')}</div>}
        <div className="fields">{fields.map(field=><div className="metadata-field" key={field}><label>{t(...labels[field])}{field==='explicit'?<select value={draft.profile.explicit} onChange={e=>patch(field,e.target.value)}><option value="">{t('Unknown','Inconnu')}</option>{[['Explicit','Explicite'],['Not explicit','Non explicite'],['Clean','Censuré']].map(([a,b])=><option value={a} key={a}>{t(a,b)}</option>)}</select>:<input maxLength={field==='title'?180:field==='isrc'?12:150} placeholder={field==='date'?'YYYY-MM-DD':undefined} value={draft.profile[field]||''} onChange={e=>patch(field,e.target.value)}/>}</label><div className="metadata-field-meta"><small>{draft.profile[field]?(draft.provenance?.[field]==='catalog'?t('Catalog match','Résultat du catalogue'):draft.provenance?.[field]==='source'?t('Source credit','Crédit de la source'):draft.provenance?.[field]==='embedded'?t('File tag','Tag du fichier'):draft.provenance?.[field]==='inferred'?t('Inferred','Déduit'):draft.provenance?.[field]==='manual'?t('Edited','Modifié'):t('Saved','Enregistré')):t('Unavailable','Indisponible')}</small>
        <button className="icon-button" type="button" aria-pressed={draft.locks?.includes(field)||false} aria-label={t('Lock ','Verrouiller ')+t(...labels[field])} onClick={()=>update({...draft,locks:draft.locks?.includes(field)?draft.locks.filter(value=>value!==field):[...(draft.locks||[]),field]})}>{draft.locks?.includes(field)?<Lock size={15}/>:<Unlock size={15}/>}</button></div></div>)}</div>
        <div className="action-row"><button className="primary" disabled={!!busy} onClick={()=>void run(t('Saving profile','Enregistrement'),async()=>{await persist(draft);say(t('Profile saved.','Profil enregistré.'))})}><Check size={16}/>{t('Save profile','Enregistrer')}</button><button className="subtle" onClick={()=>download(new Blob([JSON.stringify({profile:draft.profile,source:draft.source,match:draft.match},null,2)],{type:'application/json'}),fileName(draft,'json'))}>{t('Metadata JSON','Métadonnées JSON')}</button></div>
      </>:tab==='art'?<>
        <div className="section-title"><div><h2>{t('Cover artwork','Pochette')}</h2><p>{t('Generate original art, or use an image you have permission to use.','Générez une image originale ou utilisez une image autorisée.')}</p></div></div>
        <div className="art-editor"><Cover track={draft} large/><div className="action-row"><input ref={coverInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file){if(file.size>12_000_000){say(t('Choose an image under 12 MB.','Choisissez une image de moins de 12 Mo.'));return}setCrop(file);setZoom(1);setX(50);setY(50)}}}/><button className="subtle" onClick={()=>coverInput.current?.click()}><UploadCloud size={16}/>{t('Upload image','Importer une image')}</button>{draft.cover&&<button className="subtle" onClick={()=>download(draft.cover!,fileName(draft,ext))}><Download size={16}/>{t('Download cover','Télécharger')}</button>}</div></div>
        <div className="link-form import-art"><div className="link-field"><Link2 size={16}/><input aria-label={t('Direct image URL','URL directe de l’image')} placeholder={t('Authorized image URL','URL d’une image autorisée')} value={artURL} onChange={e=>setArtURL(e.target.value)}/></div><button className="subtle" disabled={!artURL.trim()||!!busy} onClick={()=>void run(t('Loading artwork','Chargement de la pochette'),async()=>{
          const url=new URL(artURL.trim())
          if(url.protocol!=='https:'||url.username||url.password||url.port||/^(?:\d|\[)|\.(?:local|internal|localhost|test)$/i.test(url.hostname)||!url.hostname.includes('.'))throw Error('Enter a public HTTPS image URL.')
          const r=await fetch(url,{mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
          if(!r.ok||!r.body||!r.headers.get('content-type')?.startsWith('image/')||Number(r.headers.get('content-length'))>12_000_000)throw Error('Image unavailable.')
          const reader=r.body.getReader(),parts:BlobPart[]=[]
          let size=0
          try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12_000_000)throw Error('Image exceeds 12 MB.');parts.push(new Uint8Array(value))}}
          finally{await reader.cancel().catch(()=>{})}
          setCrop(new Blob(parts,{type:r.headers.get('content-type')!.split(';')[0]}));setZoom(1);setX(50);setY(50)
        })}>{t('Import','Importer')}</button></div>
        {crop&&<div className="crop"><div className="crop-preview"><img src={cropURL} alt={t('Crop preview','Aperçu')} style={{objectPosition:x+'% '+y+'%',transform:'scale('+zoom+')',transformOrigin:x+'% '+y+'%'}}/></div><div className="fields"><label>{t('Zoom','Zoom')}<input type="range" min="1" max="3" step=".01" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label><label>{t('Horizontal position','Position horizontale')}<input type="range" value={x} onChange={e=>setX(+e.target.value)}/></label><label>{t('Vertical position','Position verticale')}<input type="range" value={y} onChange={e=>setY(+e.target.value)}/></label><button className="primary" disabled={!!busy} onClick={()=>void run(t('Cropping cover','Recadrage'),async()=>selectedArt(await cropArt(crop,zoom,x,y)))}>{t('Use crop','Utiliser')}</button></div></div>}
        <h3>{t('Generate original artwork','Générer une pochette originale')}</h3><div className="style-grid">{artStyles.map((style,i)=><button key={style} className={'art-style art-'+i} disabled={!!busy} onClick={()=>void run(t('Generating artwork','Création de la pochette'),async()=>selectedArt(await makeArt(draft,i)))}><Disc3 size={26}/>{style}</button>)}</div>
      </>:<>
        <div className="section-title"><div><h2>{t('Audio studio','Studio audio')}</h2><p>{t('Preview the source and set edits for export.','Écoutez la source et configurez les retouches à l’exportation.')}</p></div><button className="subtle" onClick={attach}><UploadCloud size={16}/>{sound?t('Replace audio','Remplacer l’audio'):t('Attach audio','Ajouter l’audio')}</button></div>
        {sound&&<><div className={'wave'+(!wave.length&&!waveMessage?' wave-loading':'')} onClick={e=>{if(!duration)return;const bounds=e.currentTarget.getBoundingClientRect();onSeek((e.clientX-bounds.left)/bounds.width*duration)}} aria-hidden="true">{(wave.length?wave:placeholderWave).map((v,i)=><i key={i} className={(i/(wave.length||placeholderWave.length))<seekPercent?'elapsed':''} style={{height:Math.max(4,v*68)+'%'}}/>)}</div>
        {waveMessage&&<p>{t('Waveform unavailable for this file. Playback may still work.','Forme d’onde indisponible. La lecture peut encore fonctionner.')}</p>}
        <div className="playbar"><button className="primary" onClick={onPlay} aria-label={playing?t('Pause','Pause'):t('Play','Lire')}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><span>{time(clock)}</span><input type="range" min="0" max={duration||1} step=".1" value={clock} onChange={e=>onSeek(+e.target.value)} aria-label={t('Seek audio','Position de lecture')}/><span>{time(duration)}</span></div></>}
        <div className="fields">{([['start','Trim start (s)','Début (s)'],['end','Trim end (s), 0 = full','Fin (s), 0 = complet'],['fadeIn','Fade in (s)','Fondu entrant (s)'],['fadeOut','Fade out (s)','Fondu sortant (s)']] as const).map(([key,en,fr])=><label key={key}>{t(en,fr)}<input type="number" min="0" max={duration||undefined} step=".1" value={draft.edits[key]} onChange={e=>update({...draft,edits:{...draft.edits,[key]:Math.max(0,+e.target.value)}})}/></label>)}<label>{t('MP3 quality','Qualité MP3')}<select value={draft.edits.quality} onChange={e=>update({...draft,edits:{...draft.edits,quality:+e.target.value}})}>{draft.format==='MP3'&&<option value={0}>{t('Keep original MP3 when unedited','Conserver le MP3 original sans retouches')}</option>}{[128,192,256,320].map(n=><option key={n} value={n}>{n} kbps</option>)}</select></label><label className="check-label"><input type="checkbox" checked={draft.edits.normalize} onChange={e=>update({...draft,edits:{...draft.edits,normalize:e.target.checked}})}/>{t('Peak normalization','Normalisation des crêtes')}</label></div><button className="primary" disabled={!!busy} onClick={()=>void run(t('Saving audio settings','Enregistrement audio'),async()=>{await persist(draft);say(t('Audio settings saved.','Réglages audio enregistrés.'))})}><Check size={16}/>{t('Save audio settings','Enregistrer')}</button>
      </>}
    </section>
    <div className="edit-side">
      {!sound&&<section className="panel"><h2>{t('Attach audio','Ajouter l’audio')}</h2><p>{draft.source && !draft.source.direct
        ? t('This link was imported as metadata. Attach a copy you own or have permission to download to export an MP3.', 'Les métadonnées du lien ont été importées. Ajoutez une copie que vous possédez ou que vous êtes autorisé à télécharger pour exporter un MP3.')
        : t('Use a copy you own or have permission to download.','Utilisez une copie que vous possédez ou que vous êtes autorisé à télécharger.')}</p><button className="primary" onClick={attach}><UploadCloud size={16}/>{t('Browse files','Parcourir')}</button>
        <form className="fields" onSubmit={event=>{event.preventDefault();attachUrl(draft,audioUrl)}}>
          <label>{t('Authorized audio URL','Lien audio autorisé')}<input type="url" value={audioUrl} onChange={event=>setAudioUrl(event.target.value)} placeholder="https://" required/></label>
          <button className="subtle" disabled={!!busy||!audioUrl.trim()}>{t('Attach from URL','Ajouter depuis un lien')}</button>
        </form>
      </section>}
      <section className="panel"><div className="panel-heading"><span className="tile"><Sparkles size={18}/></span><h2>{t('Catalog matches','Résultats des catalogues')}</h2></div><p>{t('Compare MusicBrainz, Apple Music, and linked Spotify releases with your track.','Comparez les sorties MusicBrainz, Apple Music et Spotify associées à votre piste.')}</p><button className="subtle" disabled={!!busy} onClick={()=>search(draft)}><Search size={16}/>{t('Search catalogs','Rechercher')}</button>
        {fingerprintEnabled&&sound&&<button className="subtle" disabled={!!busy} title={t('Send a fingerprint and duration to AcoustID','Envoyer une empreinte et la durée à AcoustID')} onClick={onFingerprint}>{t('Identify by fingerprint','Identifier par empreinte')}</button>}
        {draft.match&&<p className="notice">{draft.match.source} · <span className="match-confidence" data-confidence={draft.match.confidence.toLowerCase()}>{t(draft.match.confidence,({High:'Élevée',Medium:'Moyenne',Low:'Faible'})[draft.match.confidence])}</span></p>}
        {(matches.length?matches:draft.match?[draft.match]:[]).slice(0,10).map((m,i)=><article className="match" key={i}><strong>{m.title} · {m.artist}</strong><small>{m.album||''} · {m.url&&/^https:\/\//.test(m.url)?<a href={m.url} target="_blank" rel="noreferrer">{m.source}</a>:m.source} · {t(m.confidence,({High:'Élevée',Medium:'Moyenne',Low:'Faible'})[m.confidence])}</small><div className="action-row"><button className="subtle" disabled={!!busy||!canApply(m)} onClick={()=>apply(m)}>{t('Apply tags','Utiliser les tags')}</button>{m.cover&&<button className="subtle" disabled={!canApply(m)||!!busy} onClick={()=>useCover(m.cover!)}>{t('Preview cover','Voir la pochette')}</button>}</div></article>)}
      </section>
      <CustomSuggestions title={track.profile.title} version={track.profile.version||variant(track.profile.title)} lang={lang} originalDisabled={!!busy||!!draft.locks?.includes("originalSong")} genreDisabled={!!busy||!!draft.locks?.includes("genre")}
        onOriginal={value=>update({...draft,profile:{...draft.profile,originalSong:value},provenance:{...draft.provenance,originalSong:'inferred'}})}
        onGenre={value=>update({...draft,profile:{...draft.profile,genre:value},provenance:{...draft.provenance,genre:'inferred'}})}/>
      {spotifyUrl&&<section className="panel"><h2>Spotify</h2><p>{spotifyTrack?t('Verified recording. Use the plus button in Spotify to save it to Your Library.','Enregistrement vérifié. Utilisez le bouton plus dans Spotify pour l’ajouter à votre bibliothèque.'):t('Check the results for the same recording before saving it in Spotify.','Vérifiez que le résultat correspond à l’enregistrement avant de le sauvegarder dans Spotify.')}</p><a className="subtle inline" href={spotifyUrl} target="_blank" rel="noreferrer">{spotifyTrack?t('Open in Spotify','Ouvrir dans Spotify'):t('Search on Spotify','Rechercher sur Spotify')} <ArrowRight size={14}/></a></section>}
      {draft.source&&<section className="panel"><h2>{t('Source','Source')} · {draft.source.provider}</h2><p>{draft.source.creator||''}</p>{draft.source.thumbnail&&/^https:\/\//.test(draft.source.thumbnail)&&<img className="source-thumb" src={draft.source.thumbnail} referrerPolicy="no-referrer" alt={t('Source thumbnail','Vignette de la source')}/>}<p>{draft.source.description}</p>{draft.source.url&&/^https:\/\//.test(draft.source.url)&&<a className="subtle inline" href={draft.source.url} target="_blank" rel="noreferrer">{t('Open source','Ouvrir la source')} <ArrowRight size={14}/></a>}</section>}
      <section className="panel"><button className="subtle" onClick={onGuide}><BookOpen size={16}/>{docs}</button><button className="subtle danger" onClick={()=>setConfirmation('delete')}>{t('Delete track','Supprimer la piste')}</button>
      {confirmation&&<ConfirmDialog title={confirmation==='delete'?t('Delete this track?','Supprimer cette piste ?'):t('Discard unsaved edits?','Abandonner les modifications ?')} accept={confirmation==='delete'?t('Confirm delete','Confirmer'):t('Discard edits','Abandonner')} cancel={t('Cancel','Annuler')} onAccept={confirmation==='delete'?onDelete:back} onCancel={()=>setConfirmation(null)}/>}</section>
    </div>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App/></MotionConfig>)
if(import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load',()=>void navigator.serviceWorker.register('/sw.js').catch(()=>{}))
