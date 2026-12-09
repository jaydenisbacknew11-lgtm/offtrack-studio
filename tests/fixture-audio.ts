export function fixtureAudio(index:number):Blob {
  const sr=44100, count=[18,15,20][index]*sr
  const data=new ArrayBuffer(44+count*2), view=new DataView(data)
  const str=(offset:number,s:string)=>[...s].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)))
  str(0,'RIFF');view.setUint32(4,data.byteLength-8,true);str(8,'WAVE');str(12,'fmt ')
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
  view.setUint32(24,sr,true);view.setUint32(28,sr*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true)
  str(36,'data');view.setUint32(40,count*2,true)
  const root=[110,130.813,98][index]
  for(let i=0;i<count;i++){
    const t=i/sr, beat=t%0.46, note=[1,1.5,1.1892,2,1.3348,1.5,1.1892,1][Math.floor(t/.46)%8]
    const pad=Math.sin(t*root*Math.PI*2)*.17+Math.sin(t*root*1.4983*Math.PI*2)*.08
    const arp=Math.sin(t*root*note*4*Math.PI)*Math.exp(-beat*8)*.28
    const kick=Math.sin(2*Math.PI*(47*beat+4*(1-Math.exp(-beat*31))))*Math.exp(-beat*19)*.23
    const env=Math.min(1,t*5,(count/sr-t)*1.6)
    view.setInt16(44+i*2,(pad+arp+kick)*env*30000,true)
  }
  return new Blob([data],{type:'audio/wav'})
}
