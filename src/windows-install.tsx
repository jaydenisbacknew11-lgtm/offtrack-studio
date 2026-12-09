import {useState} from 'react'
import {Check, Clipboard, Download, Terminal} from 'lucide-react'
import {installCommand,windowsSetup} from './release'

type Translate = (en:string,fr:string)=>string

export function WindowsInstall({t}:{t:Translate}) {
  const [copy,setCopy]=useState<'done'|'error'>()
  async function copyCommand(){
    try{
      await navigator.clipboard.writeText(installCommand)
      setCopy('done')
    }catch{
      setCopy('error')
    }
  }
  return <section id="install" className="panel windows-install" aria-labelledby="windows-install-title">
    <div className="windows-install-heading"><span className="tile"><Terminal size={20}/></span><div>
      <h2 id="windows-install-title">{t('Install on Windows','Installer sur Windows')}</h2>
      <p>{t('Windows x64 · Microsoft Edge · Account optional','Windows x64 · Microsoft Edge · Compte facultatif')}</p>
    </div></div>
    <p>{t('Paste this command into PowerShell to install the latest stable release.','Collez cette commande dans PowerShell pour installer la dernière version stable.')}</p>
    <div className="installer-console">
      <pre><code>{installCommand}</code></pre>
      <button className="subtle" onClick={()=>void copyCommand()}>
        {copy==='done'?<Check size={16}/>:<Clipboard size={16}/>}
        {copy==='done'?t('Copied','Copié'):t('Copy command','Copier la commande')}
      </button>
    </div>
    {copy==='error'&&<p role="status">{t('Select and copy the command manually.','Sélectionnez et copiez la commande.')}</p>}
    <a className="subtle" href={windowsSetup}><Download size={16}/>{t('Download Windows installer','Télécharger l’installateur Windows')}</a>
  </section>
}
