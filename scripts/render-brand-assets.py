import numpy as np
from PIL import Image,ImageDraw
w,h=1020,650
y,x=np.mgrid[:h,:w]
u=(x-649)*.92+(y-343)*.39
v=((y-343)*.92-(x-642)*.39)/.86
r=np.sqrt(u*u+v*v)
a=np.arctan2(v,u)
rng=np.random.default_rng(514)
glow=np.exp(-((x-685)/310)**2-((y-338)/245)**2)
bg=np.stack([15+34*glow,10+9*glow,24+69*glow],2)
fib=(.5+.5*np.cos(r*2.48))**9
broad=(.5+.5*np.sin(r*.178))**4
light=(.5+.5*np.cos(2*a+.62))**5
flash=np.exp(-((np.sin(a+.83))/.27)**2)*.74+np.exp(-((np.sin(a-1.9))/.26)**2)*.25
edge=np.exp(-((r-286)/2.3)**2)
shine=(light*.5+flash)*(.31+fib*.34+broad*.3)
record=np.stack([12+shine*105+edge*125,8+shine*63+edge*82,22+shine*177+edge*183],2)
label=np.clip((.49+.29*np.sin((v+u*.6)/47)+.22*np.cos((u-v)/33)),0,1)
for i,(lo,hi) in enumerate([(50,180),(20,123),(104,244)]):
 record[:,:,i]=np.where(r<104,lo+label*(hi-lo)+2*np.sin(r*.8),record[:,:,i])
record[r<7]=[15,9,25]
col=np.where((r<288)[:,:,None],record,bg)
line=np.exp(-((y-(430-0.27*x+19*np.sin(x/145)))/1.05)**2)*glow
col+=line[:,:,None]*np.array([83,46,116])
col+=rng.normal(0,1.65,(h,w,1))
Image.fromarray(np.uint8(np.clip(col,0,255))).save('public/record.webp',quality=91)
for n in [192,512]:
 im=Image.new('RGB',(n,n),'#6c38dc'); d=ImageDraw.Draw(im)
 for i,l in enumerate([10,32,53,67,53,32,10]):
  px=(48+16*i)*n/192; half=l*n/384
  d.line((px,n/2-half,px,n/2+half),fill='#ffffff',width=round(n*.055))
 im.save(f'public/icon-{n}.png')
