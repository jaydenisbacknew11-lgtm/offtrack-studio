import type {Track} from './model'
export const artStyles=['Orbit','Prism','Terrain','Noir'] as const
export async function makeArt(t:Track,style:number):Promise<Blob>{
  const c=document.createElement('canvas'); c.width=c.height=1200
  const g=c.getContext('2d')!
  const palettes=[['#130d26','#ad7bff','#f5bcff'],['#091e32','#2865ff','#87e7ff'],['#09241e','#2c9b78','#c4f87f'],['#111114','#65646d','#ded9e8']]
  const [bg,mid,light]=palettes[style]
  g.fillStyle=bg;g.fillRect(0,0,1200,1200)
  g.save();g.translate(625,530);g.rotate(-.45 + style*.17);g.scale(1,.67)
  for(let i=1;i<115;i++){
    const r=i*4.65, sh=g.createLinearGradient(-r,-r,r,r)
    sh.addColorStop(0,light);sh.addColorStop(.32,mid);sh.addColorStop(.61,bg);sh.addColorStop(.88,mid);sh.addColorStop(1,light)
    g.strokeStyle=sh;g.lineWidth=1.4+(i%6)*.42
    g.beginPath()
    if(style===1) g.rect(-r*.65,-r*.65,r*1.3,r*1.3)
    else {for(let n=0;n<=360;n+=3){const a=n*Math.PI/180, rad=r+(style===2?26*Math.sin(a*5+i*.19):style===3?22*Math.sin(a*3+i*.113):0); const x=Math.cos(a)*rad,y=Math.sin(a)*rad;n?g.lineTo(x,y):g.moveTo(x,y)}}
    g.stroke()
  }
  g.restore()
  g.strokeStyle=mid;g.strokeRect(36,36,1128,1128)
  g.fillStyle=light;g.font='22px monospace';g.fillText('514 SOFTWARE  /  OFFTRACK STUDIO',64,94)
  g.fillStyle='#fff';g.font='bold 100px sans-serif';g.fillText(t.profile.title||'Untitled',64,1002,1072)
  g.fillStyle=light;g.font='35px sans-serif';g.fillText(t.profile.artist||'',68,1075,1064)
  return canvasBlob(c)
}
function canvasBlob(c:HTMLCanvasElement):Promise<Blob>{return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Could not render artwork.')),'image/jpeg',.94))}
export async function cropArt(blob:Blob,zoom:number,x:number,y:number):Promise<Blob>{
  if(blob.size>12_000_000 || !/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(blob.type)) throw Error('Choose a supported image under 12 MB.')
  const image=new Image(), url=URL.createObjectURL(blob)
  try{
    image.src=url;await image.decode()
    if(image.width*image.height>30_000_000) throw Error('Choose an image under 30 megapixels.')
    const c=document.createElement('canvas'); c.width=c.height=1200
    const side=Math.min(image.width,image.height)/zoom
    c.getContext('2d')!.drawImage(image,(image.width-side)*x/100,(image.height-side)*y/100,side,side,0,0,1200,1200)
    return await canvasBlob(c)
  } finally{URL.revokeObjectURL(url)}
}
