import {useEffect,useState} from 'react'
export const repo='jaydenisbacknew11-lgtm/offtrack-studio'
export const github='https://github.com/'+repo
export const command='iwr -useb https://raw.githubusercontent.com/'+repo+'/main/install.ps1 | iex'
type Release={tag_name:string;html_url:string;assets:{name:string;browser_download_url:string}[]}
export function StableRelease(){
  const [release,setRelease]=useState<Release>()
  const [copied,setCopied]=useState(false)
  useEffect(()=>{const cancel=new AbortController()
    fetch('https://api.github.com/repos/'+repo+'/releases/latest',{signal:cancel.signal}).then(r=>r.ok?r.json():null).then(r=>{if(r?.tag_name)setRelease(r)}).catch(()=>{})
    return ()=>cancel.abort()
  },[])
  const asset=release?.assets.find(a=>a.name==='Offtrack-Setup-x64.exe')
  if(!release||!asset)return null
  return <section className="panel launch-mobile"><h2>Offtrack {release.tag_name} for Windows</h2><p>Run setup, or paste the command below into PowerShell.</p><a href={asset.browser_download_url} className="primary">Download installer</a><div className="installer-console"><pre><code>{command}</code></pre><button className="subtle" onClick={()=>navigator.clipboard.writeText(command).then(()=>setCopied(true)).catch(()=>setCopied(false))}>{copied?'Copied':'Copy command'}</button></div></section>
}
