import test from 'node:test'
import assert from 'node:assert/strict'
import {api,cleanTitle,identify,sourceURL,version} from '../server/api.mjs'
const req=(path, ip='test')=>new Request('https://studio.example'+path,{headers:{'CF-Connecting-IP':ip}})
test('only public HTTPS URLs are accepted',()=>{
  for(const input of ['http://example.org','https://127.0.0.1','https://[::1]','https://app.internal','https://example.org:333','https://x:y@example.org'])assert.throws(()=>sourceURL(input))
  assert.equal(identify('music.youtube.com'),'YouTube')
  assert.equal(identify('youtube.com.evil.test'),'Direct audio')
})
test('title cleanup preserves the version and credits',()=>{
  assert.equal(cleanTitle('Act – Song (DJ Remix) [Official Video] 🔥'),'Act – Song (DJ Remix)')
  assert.equal(version('Act – Song (DJ Remix)'),'Remix')
  assert.equal(version('Mix (slowed + reverb)'),'Slowed + reverb')
})
test('catalog returns exact matches and reports a provider outage',async()=>{
  const fetcher=async href=>href.startsWith('https://itunes.apple.com/')?Response.json({results:[{trackName:'Unusual Test Song',artistName:'Test Artist',collectionName:'Test Album'}]}):new Response('',{status:503})
  const response=await api(req('/api/search?title=Unusual+Test+Song&artist=Test+Artist'),{},fetcher)
  const result=await response.json()
  assert.deepEqual(result.unavailable,['MusicBrainz'])
  assert.equal(result.matches[0].confidence,'High')
})
test('unrecognized hosts are never fetched by the proxy',async()=>{
  const fetcher=async()=>{throw Error('unexpected fetch')}
  const response=await api(req('/api/import?url=https%3A%2F%2Fexample.org%2Fsample.mp3'),{},fetcher)
  assert.deepEqual(await response.json(),{provider:'Direct audio',title:'sample',direct:true})
  const art=await api(req('/api/artwork?url=https%3A%2F%2Fexample.org%2Fa.jpg'),{},fetcher)
  assert.equal(art.status,400)
})
test('link inspection uses the public endpoint and disables media download for YouTube',async()=>{
  const response=await api(req('/api/import?url=https%3A%2F%2Fyoutu.be%2Fexample'),{},async(href,options)=>{
    assert.match(href,/^https:\/\/www.youtube.com\/oembed\?/)
    assert.equal(options.redirect,'manual')
    return Response.json({title:'DJ - Edit [Official Video]',author_name:'Artist'})
  })
  assert.deepEqual(await response.json(),{provider:'YouTube',title:'DJ - Edit',creator:'Artist',description:'',thumbnail:'',version:'Edit',direct:false})
})
test('custom upload credits come from explicit source labels',async()=>{
  const response=await api(req('/api/import?url=https%3A%2F%2Fyoutu.be%2Fcustom'),{},async()=>
    Response.json({title:'First x Second (SATIRE)',author_name:'Uploader',description:'Genre: Electronic\nRemix by: Custom DJ'}))
  const result=await response.json()
  assert.equal(result.version,'Mashup')
  assert.equal(result.credits.genre,'Electronic')
  assert.equal(result.credits.remixer,'Custom DJ')
  assert.equal(result.credits.artist,'')
})
test('rate limits requests per address',async()=>{
  for(let n=0;n<45;n++)assert.equal((await api(req('/api/nope','limit-test'))).status,404)
  assert.equal((await api(req('/api/nope','limit-test'))).status,429)
})
test('SoundCloud exposes only creator-enabled CDN downloads',async()=>{
  const fetcher=async(href,init)=>{
    if(href==='https://secure.soundcloud.com/oauth/token'){
      assert.equal(init.method,'POST')
      assert.equal(init.body.get('grant_type'),'client_credentials')
      return Response.json({access_token:'test-token',expires_in:3600})
    }
    assert.equal(init.headers.Authorization,'OAuth test-token')
    const url=new URL(href)
    assert.equal(url.hostname,'api.soundcloud.com')
    if(url.pathname==='/resolve')return Response.redirect('https://api.soundcloud.com/tracks/'+(url.searchParams.get('url').endsWith('enabled')?'23':'24'))
    if(url.pathname==='/tracks/23/download')return Response.redirect('https://downloads.sndcdn.com/test.wav')
    if(url.pathname==='/tracks/24/download')assert.fail('Non-downloadable track requested')
    return Response.json({title:'Original Test Track',downloadable:url.pathname==='/tracks/23',download_url:href+'/download'})
  }
  const env={SOUNDCLOUD_CLIENT_ID:'test-app',SOUNDCLOUD_CLIENT_SECRET:'test-key'}
  const inspect=async(slug)=> (await api(req('/api/import?'+new URLSearchParams({url:'https://soundcloud.com/test/'+slug})),env,fetcher)).json()
  assert.equal((await inspect('enabled')).download,'https://downloads.sndcdn.com/test.wav')
  assert.equal((await inspect('disabled')).download,undefined)
})

test('runtime auth configuration exposes only the explicitly publishable key', async()=>{
  const request=new Request('http://localhost/api/config')
  const url='https://example.supabase.co'
  const key='sb_publishable_example'
  assert.deepEqual(await (await api(request,{SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key})).json(),{auth:{url,key}})
  assert.deepEqual(await (await api(request,{SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:'sb_secret_example'})).json(),{auth:null})
})
