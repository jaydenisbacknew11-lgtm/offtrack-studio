import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pipeline} from 'node:stream/promises'

const archive = process.env.WINDOWS_INSTALLER_PATH
const filename = 'Offtrack-Studio-Windows-x64.zip'
let cached

async function describe() {
  if (!archive) return null
  const file = await stat(archive)
  if (!file.isFile()) return null
  if (!cached || cached.mtime !== file.mtimeMs || cached.size !== file.size) {
    const checksum = createHash('sha256')
    for await (const chunk of createReadStream(archive)) checksum.update(chunk)
    cached = {filename, sha256: checksum.digest('hex'), mtime:file.mtimeMs, size:file.size}
  }
  return cached
}

export async function windowsDownload(path, req, res) {
  if (path !== '/api/windows-installer' && path !== '/api/windows-installer/download') return false
  if (!['GET','HEAD'].includes(req.method)) {
    res.writeHead(405, {Allow:'GET, HEAD'}).end()
    return true
  }
  try {
    const asset = await describe()
    if (!asset) {
      res.writeHead(404).end()
    } else if (path === '/api/windows-installer') {
      res.writeHead(200, {'Cache-Control':'no-store','Content-Type':'application/json'})
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify({
        filename, sha256:asset.sha256, publicDownload:process.env.WINDOWS_INSTALLER_PUBLIC === 'true'
      }))
    } else {
      res.writeHead(200, {
        'Content-Type':'application/zip',
        'Content-Disposition':`attachment; filename="${filename}"`,
        'Content-Length':asset.size,
        'Cache-Control':'no-cache',
      })
      if (req.method === 'HEAD') res.end()
      else await pipeline(createReadStream(archive), res)
    }
  } catch {
    if (!res.headersSent) res.writeHead(404).end()
    else res.destroy()
  }
  return true
}
