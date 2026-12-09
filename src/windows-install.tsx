import {useEffect,useState} from 'react'
import {Check, Clipboard, Download, Terminal} from 'lucide-react'

type Translate = (en:string,fr:string)=>string
type Installer = {filename:string;sha256:string;publicDownload:boolean}

export function WindowsInstall({t}:{t:Translate}) {
  const [installer,setInstaller]=useState<Installer|null>()
  const [copy,setCopy]=useState<'done'|'error'>()
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/windows-installer',{signal:controller.signal})
      .then(async response=> response.ok ? await response.json() : null)
      .then(data=>{if(!controller.signal.aborted)setInstaller(data)})
      .catch(()=>{if(!controller.signal.aborted)setInstaller(null)})
    return ()=>controller.abort()
  },[])

  const download='/api/windows-installer/download'
  let command=''
  if(installer){
    const prepare=installer.publicDownload
      ? `$zip = Join-Path $dir '${installer.filename}'; Invoke-WebRequest -UseBasicParsing '${new URL(download,location.origin).href}' -OutFile $zip; `
      : `$zip = Join-Path $HOME 'Downloads\\${installer.filename}'; `
    command = "$ErrorActionPreference = 'Stop'; $dir = Join-Path $env:TEMP ('Offtrack-' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory -Path $dir | Out-Null; try { " +
      prepare + `if ((Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -ne '${installer.sha256}') { throw 'Offtrack archive checksum mismatch' }; Expand-Archive -LiteralPath $zip -DestinationPath $dir; & (Join-Path $dir 'Install.cmd'); if ($LASTEXITCODE) { throw 'Offtrack installation failed' } } finally { Remove-Item -LiteralPath $dir -Recurse -Force }`
  }

  return <section id="install" className="panel windows-install" aria-labelledby="windows-install-title">
    <div className="windows-install-heading"><span className="tile"><Terminal size={20}/></span><div>
      <h2 id="windows-install-title">{t('Install on Windows','Installer sur Windows')}</h2>
      <p>{t('Windows x64 · Microsoft Edge · Account optional','Windows x64 · Microsoft Edge · Compte facultatif')}</p>
    </div></div>
    {installer ? <>
      <p>{installer.publicDownload
        ? t('Paste this command into PowerShell.','Collez cette commande dans PowerShell.')
        : t('Save the Windows package in Downloads, then paste this command into PowerShell.','Enregistrez le fichier dans Téléchargements, puis collez cette commande dans PowerShell.')}</p>
      <div className="installer-console">
        <pre><code>{command}</code></pre>
        <button className="subtle" onClick={()=>void (navigator.clipboard?.writeText(command)??Promise.reject()).then(()=>setCopy('done')).catch(()=>setCopy('error'))}>
          {copy==='done'?<Check size={16}/>:<Clipboard size={16}/>}
          {copy==='done'?t('Copied','Copié'):t('Copy command','Copier la commande')}
        </button>
      </div>
      {copy==='error'&&<p role="status">{t('Select and copy the command manually.','Sélectionnez et copiez la commande.')}</p>}
      <a className="subtle" href={download} download={installer.filename}><Download size={16}/>{t('Download Windows ZIP','Télécharger le ZIP Windows')}</a>
    </>:<p role="status">{installer===undefined?t('Checking installer availability…','Vérification de la disponibilité…'):t('The Windows package is unavailable on this host.','Le fichier Windows est indisponible sur cet hébergement.')}</p>}
  </section>
}
