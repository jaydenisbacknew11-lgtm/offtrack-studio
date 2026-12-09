import {createServer} from 'node:http'
import {isIP} from 'node:net'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import sirv from 'sirv'
import {identifyAudio} from './fingerprint.mjs'
import {api} from './api.mjs'
import {windowsDownload} from './windows-download.mjs'

const directory = fileURLToPath(new URL('../dist/', import.meta.url))
const sharedHeaders = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
  .split(/\r?\n/).slice(1).filter(line => /^\s+/.test(line))
  .slice(0,4).map(line => {
    const separator = line.indexOf(':')
    return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()]
  })
const assets = sirv(directory, {etag:true, gzip:true})

const server = createServer(async (req, res) => {
  res.setHeader('X-Offtrack-App', 'Offtrack Studio')
  for (const [name, value] of sharedHeaders) res.setHeader(name, value)
  const url = new URL('http://localhost' + req.url)
  if (url.pathname === '/api/fingerprint') return identifyAudio(req,res,process.env)
  if (await windowsDownload(url.pathname, req, res)) return
  if (url.pathname.startsWith('/api/')) {
    try {
      const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').at(-1)?.trim()
      const ip = process.env.RENDER === 'true' && isIP(forwarded || '') ? forwarded : req.socket.remoteAddress
      const response = await api(new Request(url, {method:req.method, headers:{'CF-Connecting-IP':ip || 'local'}}), process.env)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()))
    } catch {
      res.writeHead(500, {'Content-Type':'application/json'})
      res.end(JSON.stringify({error:'Server request failed.'}))
    }
    return
  }
  if (!['GET','HEAD'].includes(req.method)) {
    res.writeHead(405).end()
    return
  }
  if (url.pathname === '/_headers') {
    res.writeHead(404).end()
    return
  }
  res.setHeader('Cache-Control', url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
  assets(req, res, () => res.writeHead(404).end('Not found'))
})
server.listen(Number(process.env.PORT || 3000), process.env.BIND_HOST || '0.0.0.0')
