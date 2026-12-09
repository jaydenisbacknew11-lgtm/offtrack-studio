import {expect,test,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {parseBuffer} from 'music-metadata'
import {fixtureAudio} from './fixture-audio'

async function importFixtures(page:Page, names:string[]){
  const files = await Promise.all(names.map(async (name,index)=>({
    name: name+'.wav', mimeType:'audio/wav', buffer: Buffer.from(await fixtureAudio(index).arrayBuffer())
  })))
  await page.locator('input[type=file]').first().setInputFiles(files)
  await expect(page.getByLabel('Song title',{exact:true})).toHaveValue(names.at(-1)!)
}


test('import, edit, create artwork, export and reopen tagged audio',async({page},info)=>{
  await page.route('**/api/search?*',route=>route.fulfill({json:{matches:[],unavailable:[]}}))
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading',{name:/Outside the catalog/})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.name==='desktop'?1440:412)
  await page.screenshot({path:'/tmp/offtrack-'+info.project.name+'.png'})
  await expect(page.locator('.track-row')).toHaveCount(0)
  await importFixtures(page,['Midnight Frequency'])
  await page.getByLabel('Main artist',{exact:true}).fill('Offtrack Sessions')
  await page.getByLabel('Song title',{exact:true}).fill('Test Frequency')
  await page.getByLabel('Record label',{exact:true}).fill('514 Software')
  await page.getByRole('button',{name:'Save profile'}).click()
  await page.getByRole('button',{name:'Artwork',exact:true}).click()
  await page.getByRole('button',{name:'Orbit',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('Artwork saved.')
  await page.getByRole('button',{name:'Audio',exact:true}).click()
  await page.getByLabel('Trim end (s), 0 = full').fill('2')
  await page.getByLabel('Fade in (s)').fill('0.15')
  await page.getByLabel('Fade out (s)').fill('0.35')
  await page.getByLabel('Peak normalization').check()
  await page.getByLabel('MP3 quality').selectOption('192')
  await page.getByRole('button',{name:'Save audio settings'}).click()
  const exported=page.waitForEvent('download')
  await page.getByRole('button',{name:'Export MP3'}).click()
  const file=await exported
  expect(file.suggestedFilename()).toContain('Test Frequency.mp3')
  const bytes=await readFile((await file.path())!)
  expect(bytes.subarray(0,3).toString()).toBe('ID3')
  const decoded=await parseBuffer(bytes,{mimeType:'audio/mpeg'},{duration:true})
  expect(decoded.common.title).toBe('Test Frequency')
  expect(decoded.common.artist).toBe('Offtrack Sessions')
  expect(decoded.common.labels).toContain('514 Software')
  expect(decoded.common.picture?.[0].format).toBe('image/jpeg')
  expect(decoded.common.picture?.[0].data.length).toBeGreaterThan(5000)
  expect(decoded.format.duration).toBeGreaterThan(1.9)
  expect(decoded.format.duration).toBeLessThan(2.2)
  await page.locator('input[type=file]').first().setInputFiles({name:'exported.mp3',mimeType:'audio/mpeg',buffer:bytes})
  await expect(page.getByText('MP3 · 0:02',{exact:false})).toBeVisible()
  await page.locator('input[type=file]').first().setInputFiles({name:'duplicate.mp3',mimeType:'audio/mpeg',buffer:bytes})
  await expect(page.getByRole('status')).toContainText('already in your library')
  await page.getByLabel('Song title',{exact:true}).fill('Tag Only')
  await page.getByRole('button',{name:'Save profile'}).click()
  const tagged=page.waitForEvent('download')
  await page.getByRole('button',{name:'Export MP3'}).click()
  const second=await readFile((await (await tagged).path())!)
  const musicFrames=(bytes:Buffer)=>bytes.subarray(10+bytes.subarray(6,10).reduce((size,b)=>size*128+b,0))
  expect(musicFrames(second).equals(musicFrames(bytes))).toBe(true)
  expect((await parseBuffer(second,{mimeType:'audio/mpeg'})).common.title).toBe('Tag Only')
  expect(errors).toEqual([])
})
test('library batch edits, settings and offline shell',async({page,context})=>{
  await page.goto('/')
  await importFixtures(page,['Midnight Frequency','Glass Horizon'])
  await page.getByRole('button',{name:'Library',exact:true}).click()
  await page.getByLabel('Select Midnight Frequency').check()
  await page.getByLabel('Select Glass Horizon').check()
  await page.getByLabel('New field value').fill('Test release')
  await page.getByRole('button',{name:'Apply to selected'}).click()
  await expect(page.getByRole('status')).toContainText('2 profiles updated')
  await page.getByLabel('Search tracks').fill('Test release')
  await expect(page.locator('.track-row')).toHaveCount(2)
  const zipped=page.waitForEvent('download')
  await page.getByRole('button',{name:'ZIP',exact:true}).click()
  expect((await zipped).suggestedFilename()).toBe('Offtrack Studio.zip')
  await page.getByRole('button',{name:'Toggle theme'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
  await page.getByRole('button',{name:'Switch to French'}).click()
  await expect(page.getByRole('heading',{name:'Bibliothèque'})).toBeVisible()
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading',{name:/Hors catalogue/})).toBeVisible()
})

test('direct audio import fetches the file without sending its signed URL to the proxy',async({page})=>{
  const original=Buffer.from(await fixtureAudio(1).arrayBuffer())
  const requests:string[]=[]
  page.on('request',r=>requests.push(r.url()))
  await page.route('https://audio.example.org/test.wav?signature=test-signature',route=>route.fulfill({
    status:200,contentType:'audio/wav',headers:{'Access-Control-Allow-Origin':'*'},body:original
  }))
  await page.route('**/api/search?*',route=>route.fulfill({json:{matches:[],unavailable:[]}}))
  await page.goto('/')
  await page.getByLabel('Track link').fill('https://audio.example.org/test.wav?signature=test-signature')
  await page.getByRole('button',{name:'Analyze link'}).click()
  await expect(page.getByRole('heading',{name:'test',exact:true})).toBeVisible()
  await expect(page.getByText('WAV · 0:15',{exact:false})).toBeVisible()
  expect(requests.filter(url=>url.includes('signature=test-signature'))).toEqual(['https://audio.example.org/test.wav?signature=test-signature'])
})


test('login has a dedicated screen and a guest return path',async({page},info)=>{
  await page.route('**/api/config',route=>route.fulfill({json:{auth:{
    url:'https://offtrack-example.supabase.co',key:'sb_publishable_test'
  }}}))
  await page.goto('/')
  await expect(page.locator(info.project.name==='desktop'?'.desktop-logo':'.mobile-brand')).toBeVisible()
  await expect(page.locator(info.project.name==='desktop'?'.mobile-brand':'.desktop-logo')).toBeHidden()
  await page.getByRole('button',{name:'Log in',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Your studio.'})).toBeVisible()
  await page.getByRole('button',{name:'Create account',exact:true}).click()
  await expect(page.getByLabel('Password')).toHaveAttribute('autocomplete','new-password')
  await page.getByRole('button',{name:'Back to sign in'}).click()
  await page.getByRole('button',{name:'Forgot password'}).click()
  await expect(page.getByRole('button',{name:'Send reset link'})).toBeVisible()
  await page.getByRole('button',{name:'Continue as guest'}).click()
  await expect(page.getByRole('heading',{name:/Outside the catalog/})).toBeVisible()
})

test('install action handles a browser install prompt',async({page})=>{
  await page.goto('/')
  await expect(page.getByRole('heading',{name:/Outside the catalog/})).toBeVisible()
  await page.evaluate(()=>{
    const event=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{
      prompt: async()=>({outcome:'accepted'})
    })
    window.dispatchEvent(event)
  })
  const install=page.getByRole('button',{name:'Install app',exact:true})
  await expect(install).toBeVisible()
  await install.click()
  await expect(install).toBeHidden()
  await expect(page.getByRole('button',{name:'Upload audio',exact:true})).toBeVisible()
})

test('Windows quick install copies a command with the archive checksum',async({page,context})=>{
  const sha256='a'.repeat(64)
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.route('**/api/windows-installer',route=>route.fulfill({json:{
    filename:'Offtrack-Studio-Windows-x64.zip',sha256,publicDownload:true
  }}))
  await page.goto('/#install')
  const panel=page.getByRole('region',{name:'Install on Windows'})
  await expect(panel.locator('code')).toContainText('Invoke-WebRequest')
  await expect(panel.locator('code')).toContainText(sha256)
  await panel.getByRole('button',{name:'Copy command'}).click()
  await expect(panel.getByRole('button',{name:'Copied'})).toBeVisible()
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toContain('Get-FileHash -Algorithm SHA256')
})

test('inferred versions are protected from original catalog tags and cover art',async({page})=>{
  await page.route('**/api/search?*',route=>route.fulfill({json:{
    unavailable:[],matches:[{title:'Track Name',artist:'Test Artist',album:'Original',source:'MusicBrainz',confidence:'High',cover:'https://example.org/art.jpg'}]
  }}))
  await page.goto('/')
  await page.locator('input[type=file]').first().setInputFiles({
    name:'01 - Test Artist - Track Name (Slowed + Reverb).wav',
    mimeType:'audio/wav',buffer:Buffer.from(await fixtureAudio(0).arrayBuffer())
  })
  await expect(page.getByLabel('Song title',{exact:true})).toHaveValue('Track Name (Slowed + Reverb)')
  await expect(page.getByLabel('Version',{exact:true})).toHaveValue('Slowed + reverb')
  await expect(page.getByRole('button',{name:'Apply tags'})).toBeDisabled()
  await expect(page.getByRole('button',{name:'Preview cover'})).toBeDisabled()
  await page.getByRole('button',{name:'Lock Genre',exact:true}).click()
  await page.getByRole('button',{name:'Save profile',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('Profile saved')
  await page.getByRole('button',{name:'Library',exact:true}).click()
  await page.getByRole('button',{name:/^Track Name \(Slowed/}).click()
  await expect(page.getByRole('button',{name:'Lock Genre',exact:true})).toHaveAttribute('aria-pressed','true')
})
