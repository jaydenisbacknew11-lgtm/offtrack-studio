import {defineConfig, type Plugin} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {readdirSync} from 'node:fs'
import {api} from './server/api.mjs'
const backend: Plugin = {
  name:'offtrack-api',
  configureServer(server){ install(server.middlewares) },
  configurePreviewServer(server){ install(server.middlewares) },
}
function install(middleware: {use: (handler: (req: import('node:http').IncomingMessage,res: import('node:http').ServerResponse,next:()=>void)=>void)=>void}) {
  middleware.use((req,res,next)=>{
    if(!req.url?.startsWith('/api/')) return next()
    void api(new Request('http://localhost'+req.url,{method:req.method}), process.env, (url,init)=>fetch(url,init)).then(async response=>{
      res.writeHead(response.status,Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
    }).catch(()=>{ if(!res.headersSent) res.writeHead(502); res.end() })
  })
}
export default defineConfig({
  build:{rollupOptions:{input:{studio:'index.html',welcome:'welcome.html'}}},
  plugins:[react(),tailwind(),backend,{
    name:'offtrack-service-worker',
    generateBundle(_,bundle){
      const resources=['/','/index.html','/manifest.webmanifest',...readdirSync('public').map(name=>'/'+name).filter(name=>!['/manifest.webmanifest','/_headers'].includes(name)),...Object.keys(bundle).map(name=>'/'+name)]
      this.emitFile({type:'asset',fileName:'sw.js',source:`
const KEY='offtrack-${Date.now()}';
const FILES=${JSON.stringify(resources)};
self.addEventListener('install',e=>e.waitUntil(caches.open(KEY).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('offtrack-')&&k!==KEY).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/')||!FILES.includes(url.pathname)&&e.request.mode!=='navigate') return;
 e.respondWith(caches.open(KEY).then(async c=>{
   if(e.request.mode==='navigate') {
     if(url.pathname==='/welcome.html') {
       try {const response=await fetch(e.request); if(response.ok) return response} catch {}
       return (await c.match('/welcome.html'))||Response.error()
     }
     return (await c.match('/',{ignoreVary:true}))||fetch(e.request)
   }
   return (await c.match(url.pathname,{ignoreVary:true}))||fetch(e.request)
 }));
});
`})
    }
  }],
  server:{allowedHosts:true},preview:{allowedHosts:true}
})
