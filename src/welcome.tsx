import {github,StableRelease} from './release'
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
      <nav aria-label="Website"><a href={github}>GitHub</a><a href="#features">Features</a><a href="#install">Quick install</a><a href="/">Open Studio <ArrowUpRight size={15}/></a></nav>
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
      <img className="studio-shot" src="/studio-screen.webp" width="1440" height="900" alt="Offtrack desktop workspace showing audio import and the local library"/><StableRelease/><WindowsInstall t={english=>english}/>
      <section className="launch-mobile"><h2>Install on Android</h2><p>Open Studio in Chrome and tap <strong>Install app</strong>.</p></section>
    </main>
    <section className="panel launch-mobile"><h2>Help and documentation</h2><details><summary>How do I update or repair Offtrack?</summary><p>Open Offtrack → Update or repair in the Start menu. This installs the latest stable release for your Windows account.</p></details><details><summary>Where is my library?</summary><p>Your library lives on this device. Use the same Windows and browser profile to access it. Export your files before clearing browser data.</p></details><details><summary>Setup cannot open the studio</summary><p>Check that Microsoft Edge is installed and that port 51954 is available. Open Offtrack from the Start menu again.</p></details></section><footer><a href={github+'/blob/main/README.md'}>Documentation</a> · <a href={github+'/releases'}>Release history</a> · <a href={github+'/issues'}>Report an issue</a></footer>
  </div>
}
createRoot(document.querySelector('#welcome')!).render(<Welcome/>)
