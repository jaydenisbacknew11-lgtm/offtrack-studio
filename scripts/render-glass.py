"""Render the studio's original twisted chrome ring using NumPy and Pillow."""
import numpy as np
from PIL import Image, ImageDraw
u,v=np.meshgrid(np.linspace(0,2*np.pi,301),np.linspace(0,2*np.pi,101),indexing='ij')
r=1.2+.29*np.cos(v)*np.cos(1.5*u)-.33*np.sin(v)*np.sin(1.5*u)+.23*np.cos(3*u)
p=np.stack((r*np.cos(u),r*np.sin(u),.29*np.cos(v)*np.sin(1.5*u)+.33*np.sin(v)*np.cos(1.5*u)+.52*np.sin(3*u)),axis=-1)
a=.67
p=p@np.array([[1,0,0],[0,np.cos(a),np.sin(a)],[0,-np.sin(a),np.cos(a)]])
n=np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1))
n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),.0001)
rx,ry,rz=(2*n*n[:,:,2:3]-[0,0,1]).transpose(2,0,1)
colors=np.zeros(p.shape)+[17,21,21]
for k,width,color in [(-.55,.25,[115,151,80]),(-.36,.045,[185,255,122]),(.15,.18,[105,116,126]),(.44,.035,[239,252,241]),(.72,.12,[118,111,149])]:
    colors+=np.exp(-((ry+.3*rx-k)/width)**2)[:,:,None]*color
colors+=np.power(1-abs(n[:,:,2]),3)[:,:,None]*[125,129,137]
xy=np.round(p[:,:,:2]*220+[460,330]).astype(int)
im=Image.new('RGBA',(920,660))
d=ImageDraw.Draw(im)
for index in np.argsort(p[:-1,:-1,2],axis=None):
    i,j=np.unravel_index(index,(300,100))
    d.polygon([tuple(xy[x,y]) for x,y in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]],fill=tuple(colors[i,j].clip(0,255).astype(int))+(255,))
im.save('public/glass-ring.webp',quality=94)
