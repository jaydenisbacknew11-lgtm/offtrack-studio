"""Orthographic render of the floating layers used in the Studio masthead."""
import numpy as np
from PIL import Image
import argparse

parser = argparse.ArgumentParser()
parser.add_argument('--lime', action='store_true')
lime = parser.parse_args().lime
w,h=840,620
y,x=np.mgrid[:h,:w]
x=(x-w*.5)/178
y=(h*.5-y)/178
# Studio backdrop reflected by the polished surfaces.
rgb=np.zeros((h,w,3))
alpha=np.zeros((h,w))
for layer in range(3):
    elevation=(layer-1)*.43-.28
    # Transform camera rays into the rotated slab's local frame.
    a=.53+layer*.098
    def distance(z):
        depth=z*.84-y*.54
        height=y*.84+z*.54-elevation
        u=x*np.cos(a)+depth*np.sin(a)
        v=depth*np.cos(a)-x*np.sin(a)
        q=np.stack((abs(u)-1.13,abs(v)-1.02,abs(height)-.035),axis=-1)
        return np.linalg.norm(q.clip(0),axis=-1)+np.minimum(np.max(q,axis=-1),0)-.085
    z=np.full_like(x,3.8)
    for _ in range(38):
        z-=distance(z).clip(.00002,.30)
    d=distance(z)
    mask=abs(d)<.0025
    nz=(distance(z+.002)-distance(z-.002))/.004
    ny,nx=np.gradient(z)
    refl=np.sin(3.6*z+1.4*x-2.2*y+layer*.8)
    fres=(1-abs(nz).clip(0,1))**1.6
    band=np.exp(-((refl-.86)/.22)**2)
    reflected=np.stack((73+80*band+95*fres,51+61*band+124*fres,148+94*band+101*fres),axis=-1)
    rim=np.maximum(abs(nx),abs(ny))>.085
    reflected[rim]=[203,201,255]
    rgb[mask]=rgb[mask]*.24+reflected[mask]*.84
    alpha[mask]=245
# Small clear sphere hovering above the upper layer.
u=(x-.05)/.45
v=(y-.94)/.45
r=u*u+v*v
z=np.sqrt(np.clip(1-r,0,1))
ring=(1-z)**2
spot=np.exp(-((u+.35)**2+(v-.52)**2)/.035)
streak=np.exp(-((v+.33+u*.44)/.16)**2)
orb=np.stack([65+160*ring+190*spot+70*streak,57+174*ring+185*spot+99*streak,139+100*ring+130*spot+92*streak],axis=-1)
rgb[r<1]=orb[r<1];alpha[r<1]=255
if lime:
    light = rgb @ np.array([.2, .33, .47])
    saturation = (rgb.max(axis=2) - rgb.min(axis=2)) / 255
    rgb = np.stack([light * (.93 - saturation * .22), light * (1.10 + saturation * .27), light * (.83 - saturation * .38)], axis=-1)
output = 'public/prism-lime.webp' if lime else 'public/prism.webp'
Image.fromarray(np.uint8(np.dstack((rgb.clip(0, 255), alpha)))).save(output, quality=94)
