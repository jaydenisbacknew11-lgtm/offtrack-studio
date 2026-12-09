import {createRoot} from 'react-dom/client'
import {useEffect, useState} from 'react'
import {ArrowDown, ArrowDownToLine, ArrowRight, ArrowUpRight, AudioLines, Check, Clipboard, Disc3, Code2, Link2, Terminal} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import {command, github, repo} from './release'
import './welcome.css'

const installer=github+'/releases/latest/download/Offtrack-Setup-x64.exe'
const guide=[
  {id:'setup',title:'Install Offtrack',body:<>Download the Windows installer and open it. When setup finishes, launch <strong>Offtrack</strong> from the Start menu. Windows opens a dedicated Edge app window. You can also <a href="/">open Studio in your browser</a>.</>},
  {id:'import',title:'Bring in a track',body:<>Drop an MP3, WAV, FLAC, or M4A file into Studio. Paste a supported link to fill in available track details. If the creator provides a separate audio download, attach the file or use <strong>Authorized audio URL</strong>.</>},
  {id:'tag',title:'Make it yours',body:<>Review the title, artist, genre, and version in the song profile. Keep the remix or mashup label where it applies. Choose artwork, preview the track, then select <strong>Export MP3</strong> to download a new tagged file.</>},
  {id:'spotify',title:'Play it in Spotify',body:<>On Spotify desktop, open <strong>Settings → Local Files</strong>, enable <strong>Show Local Files</strong>, and add the folder containing your exported MP3. Open <strong>Your Library → Local Files</strong>. When Offtrack shows a verified <strong>Open in Spotify</strong> link, you can open that catalog release and use Spotify’s plus button to save it.</>},
]
const features=[
  {icon:Link2,title:'Import',description:'Start with an audio file or pull available metadata from a link.'},
  {icon:Disc3,title:'Make it yours',description:'Edit tags and embed album artwork.'},
  {icon:AudioLines,title:'Export',description:'Trim, preview, and export a tagged MP3.'},
]
const faq=[
  ['Why does a YouTube link only give me metadata?','Offtrack reads available titles and artwork. If the creator provides an authorized audio download, attach that audio to the draft.'],
  ['PowerShell says 404. What should I do?','Copy the command from this page so the URL stays intact. You can also download the installer directly from GitHub Releases.'],
  ['How do I update, repair, or remove Offtrack?','Open Update or repair under Offtrack in the Windows Start menu. To uninstall, use Windows Settings → Apps → Installed apps.'],
  ['Can I use Offtrack on my phone?','Open Studio in your browser. On Android, install it from Chrome’s menu. On iPhone, use Safari → Share → Add to Home Screen.'],
]

function Welcome(){
  const [version,setVersion]=useState('')
  const [copied,setCopied]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    fetch('https://api.github.com/repos/'+repo+'/releases/latest',{signal:controller.signal})
      .then(response=>response.ok?response.json():null)
      .then(release=>{if(typeof release?.tag_name==='string')setVersion(release.tag_name)})
      .catch(()=>{})
    return ()=>controller.abort()
  },[])
  async function copyCommand(){
    try{await navigator.clipboard.writeText(command);setCopied('Copied')}
    catch{setCopied('Select the command and copy it manually.')}
  }
  return <div className="site">
    <a className="skip" href="#main">Skip to content</a>
    <header className="site-header"><div className="wrap header-inner">
      <a className="wordmark" href="#main"><img src="/icon-48.png" width="34" height="34" alt=""/>Offtrack</a>
      <nav aria-label="Main navigation"><a href="#install">Install</a><a href="#docs">Guide</a><a href="#faq">FAQ</a><a className="github-link" aria-label="GitHub" href={github}><Code2 size={17}/><span>GitHub</span></a></nav>
    </div></header>
    <main id="main">
      <section className="wrap site-hero">
        <div className="hero-copy">
          <a className="release-link" href={github+'/releases/latest'}><span/>{version?version+' · ':''}Windows release <ArrowUpRight size={13}/></a>
          <h1>Your music.<br/><em>Outside the catalog.</em></h1>
          <p>Prepare remixes, edits, and tracks you own for Spotify Local Files. Add tags and artwork, then export a finished MP3.</p>
          <div className="site-actions"><a className="site-button solid" href={installer}><ArrowDownToLine size={18}/>Download for Windows</a><a className="site-button ghost" href="#install"><Terminal size={18}/>PowerShell install</a></div>
        </div>
        <div className="hero-visual" aria-hidden="true"><img src="/prism-lime.webp" alt="" width="840" height="620"/></div>
      </section>
      <section id="install" className="install-band"><div className="wrap install-grid">
        <div><h2>Install Offtrack</h2><p>Open PowerShell and paste this command. Offtrack verifies the latest stable installer from GitHub before running it.</p><a className="text-link" href="#setup">See setup instructions <ArrowDown size={15}/></a></div>
        <div className="shell"><div className="shell-head"><span><Terminal size={16}/> Windows PowerShell</span><button type="button" onClick={()=>void copyCommand()}>{copied==='Copied'?<Check size={15}/>:<Clipboard size={15}/>} {copied==='Copied'?'Copied':'Copy'}</button></div><pre><code>{command}</code></pre><span className="copy-status" role="status">{copied}</span></div>
      </div></section>
      <section className="wrap studio-section" aria-labelledby="studio-heading">
        <div className="section-head"><h2 id="studio-heading">From source to finished track</h2><a className="site-button ghost" href="/">Open web studio <ArrowUpRight size={16}/></a></div>
        <div className="features">{features.map(({icon:Icon,title,description})=><article key={title}><Icon/><h3>{title}</h3><p>{description}</p></article>)}</div>
        <figure className="studio-frame"><img src="/studio-screen.webp" width="1440" height="900" loading="lazy" alt="Offtrack’s desktop studio with its audio import panel and local library"/></figure>
      </section>
      <section id="docs" className="guide-band"><div className="wrap guide-grid">
        <aside><h2>Quick-start guide</h2><nav aria-label="Guide sections">{guide.map(step=><a key={step.id} href={'#'+step.id}>{step.title}<ArrowRight size={15}/></a>)}</nav></aside>
        <ol>{guide.map(step=><li key={step.id} id={step.id}><h3>{step.title}</h3><p>{step.body}</p></li>)}</ol>
      </div></section>
      <section className="wrap faq" id="faq"><h2>Troubleshooting</h2><div>{faq.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
    </main>
    <footer className="wrap site-footer"><a className="wordmark" href="#main"><img src="/icon-48.png" width="28" height="28" alt=""/>Offtrack</a><nav aria-label="Resources"><a href={github+'/releases'}>Release history</a><a href={github+'/issues'}>Report an issue</a><a href={github}>Source code</a></nav></footer>
  </div>
}
createRoot(document.querySelector('#welcome')!).render(<Welcome/>)
