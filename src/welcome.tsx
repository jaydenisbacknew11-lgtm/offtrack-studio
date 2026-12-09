import {createRoot} from 'react-dom/client'
import {ArrowUpRight, Download, Image, SlidersHorizontal} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './style.css'
import './welcome.css'
import {WindowsInstall} from './windows-install'

function Welcome(){
  return <div className="launch-page">
    <header className="launch-header">
      <a className="launch-brand" href="/welcome.html"><img src="/icon-48.png" width="32" height="32" alt=""/>Offtrack</a>
      <nav aria-label="Website"><a href="#features">Features</a><a href="#install">Quick install</a><a href="/">Open Studio <ArrowUpRight size={15}/></a></nav>
    </header>
    <main>
      <section className="launch-hero">
        <div><h1>Your music.<br/><em>Outside the catalog.</em></h1>
        <p>Tag your edits and unreleased tracks, add cover art, and export MP3s for Spotify Local Files.</p>
        <div className="action-row"><a className="primary" href="/">Open Studio <ArrowUpRight size={16}/></a><a className="subtle" href="#install"><Download size={16}/> Windows install</a></div></div>
        <img src="/prism-lime.webp" alt="" width="840" height="620"/>
      </section>
      <section className="launch-features" id="features" aria-label="Studio features">
        <article className="panel"><SlidersHorizontal/><h2>Tags and audio</h2><p>Edit track details, trim audio, and add fades.</p></article>
        <article className="panel"><Image/><h2>Cover artwork</h2><p>Find, crop, or generate artwork and embed it in your file.</p></article>
        <article className="panel"><Download/><h2>Export as a guest</h2><p>Download tagged MP3s or export several tracks as a ZIP.</p></article>
      </section>
      <WindowsInstall t={english=>english}/>
      <section className="launch-mobile"><h2>Install on Android</h2><p>Open Studio in Chrome and tap <strong>Install app</strong>.</p></section>
    </main>
    <footer>Offtrack · Your music. Outside the catalog.</footer>
  </div>
}
createRoot(document.querySelector('#welcome')!).render(<Welcome/>)
