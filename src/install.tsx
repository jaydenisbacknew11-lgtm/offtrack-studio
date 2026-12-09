import {useEffect,useState} from 'react'
import {Download, Smartphone} from 'lucide-react'

interface InstallPrompt extends Event {
  prompt(): Promise<{outcome:'accepted'|'dismissed'}>
}
type Translate = (en:string,fr:string)=>string

export function InstallAction({t}:{t:Translate}) {
  const [prompt,setPrompt]=useState<InstallPrompt>()
  const [installed,setInstalled]=useState(()=>matchMedia('(display-mode: standalone)').matches)
  const [showHelp,setShowHelp]=useState(false)
  const android=/Android/i.test(navigator.userAgent)
  useEffect(()=>{
    const ready=(event:Event)=>{event.preventDefault();setPrompt(event as InstallPrompt)}
    const done=()=>{setPrompt(undefined);setInstalled(true)}
    window.addEventListener('beforeinstallprompt',ready)
    window.addEventListener('appinstalled',done)
    return ()=>{
      window.removeEventListener('beforeinstallprompt',ready)
      window.removeEventListener('appinstalled',done)
    }
  },[])
  if(installed || (!android && !prompt))return null
  async function install() {
    if(!prompt){setShowHelp(!showHelp);return}
    setPrompt(undefined)
    try {
      if((await prompt.prompt()).outcome==='accepted')setInstalled(true)
    } catch {setShowHelp(true)}
  }
  return <div className="install-action">
    <button className="subtle" onClick={()=>void install()}><Download size={15}/>{t('Install app','Installer l’application')}</button>
    {showHelp&&<p role="status"><Smartphone size={15}/> {t('In Chrome, open ⋮ and choose Add to Home screen or Install app.','Dans Chrome, ouvrez ⋮, puis choisissez Ajouter à l’écran d’accueil ou Installer l’application.')}</p>}
  </div>
}
