"""Blender set dressing. Coordinates use the application's Y-up stage."""
from math import sin, cos, pi, tau, sqrt
from random import Random
from functools import lru_cache

from mathutils import Vector
import numpy as np

PAINT, WOOD, METAL, LIGHT, CLOTH, STONE, GLASS, LEAF, BARK, GRASS, PINE, SKY, WATER, INK = range(64,78)
BRASS, IRON, NUT, OAK, IVORY, BULB = 'bd8342','24313a','573226','a25e34','f2dbac','ffba62'


@lru_cache(None)
def color(hexcode):
    return tuple(int(hexcode[i:i+2],16)/255 for i in (0,2,4))


class Model:
    def __init__(self, name, triangles, sheets):
        self.body = triangles
        self.rows = []
        self.rng = Random(name)
        self.rand = self.rng.uniform
        self.pick = self.rng.choice
        self.sheets = sheets.copy()

    def remove(self, condition):
        t = self.body
        x,y,z = t[:,:,:3].mean(1).T
        self.body = t[~condition(x,y,z,(t[:,0,8]+16*t[:,0,9]).astype(int),t[:,0,10].round(),t[:,0,11])]

    def mesh(self, vertices, indices, dye, kind=PAINT, uv=None):
        v = np.zeros((len(vertices),16),'f4')
        v[:,:3] = vertices
        if uv is not None:
            v[:,6:8] = uv
        v[:,8:10] = [0,14]
        v[:,10] = kind
        v[:,12:15] = color(dye)
        v[:,15] = .93
        self.rows.append(v[indices])

    def quad(self,a,b,c,d,dye,kind=PAINT,both=False):
        idx = [[0,1,2],[0,2,3]]
        if both:
            idx += [[2,1,0],[3,2,0]]
        self.mesh([a,b,c,d],idx,dye,kind,[(0,1),(1,1),(1,0),(0,0)])

    def box(self,x,y,z,w,h,d,col,kind=PAINT,angle=0):
        co,si = cos(angle),sin(angle)
        pts = [(x+i*w*co+k*d*si,y+j*h,z+k*d*co-i*w*si)
               for k in (-.5,.5) for j in (-.5,.5) for i in (-.5,.5)]
        self.mesh(pts,[[4,5,7],[4,7,6],[0,2,3],[0,3,1],[2,6,7],[2,7,3],
                       [0,1,5],[0,5,4],[1,3,7],[1,7,5],[0,4,6],[0,6,2]],col,kind)

    def rod(self,a,b,r,col,kind=METAL,end=None,n=10):
        a,b = Vector(a),Vector(b)
        l = (b-a).normalized()
        u = l.orthogonal().normalized()
        v = l.cross(u)
        ring = [u*cos(tau*i/n)+v*sin(tau*i/n) for i in range(n)]
        pts = [tuple(a+p*r) for p in ring]+[tuple(b+p*(r if end is None else end)) for p in ring]
        idx=[]
        for i in range(n):
            j=(i+1)%n
            idx += [[i,j,j+n],[i,j+n,i+n]]
            if 0<i<n-1:
                idx += [[0,j,i],[n,i+n,j+n]]
        self.mesh(pts,idx,col,kind)

    def lathe(self,x,y,z,sections,col,kind=PAINT,n=16):
        pts=[]
        idx=[]
        for j,(h,r) in enumerate(sections):
            start=j*n
            for i in range(n):
                pts.append((x+r*cos(tau*i/n),y+h,z-r*sin(tau*i/n)))
                if j:
                    a,b=start+i,start+(i+1)%n
                    idx.extend([[a-n,b-n,b],[a-n,b,a]])
        self.mesh(pts,idx,col,kind)

    def ball(self,x,y,z,rx,ry,rz,col,kind=PAINT,n=10):
        pts=[]
        idx=[]
        for j in range(n//2+1):
            a=pi*(j/(n//2)-.5)
            for i in range(n):
                b=tau*i/n
                pts.append((x+rx*cos(b)*cos(a),y+ry*sin(a),z-rz*sin(b)*cos(a)))
                if j:
                    u,v=j*n+i,j*n+(i+1)%n
                    idx.extend([[u-n,v-n,v],[u-n,v,u]])
        self.mesh(pts,idx,col,kind)

    def cable(self,a,b,sag,r=.018,col=IRON,bulbs=0,size=.1):
        def pt(t):
            x,y,z=Vector(a).lerp(Vector(b),t)
            return x,y-sag*4*t*(1-t),z
        steps=max(14,bulbs)
        for k in range(steps):
            self.rod(pt(k/steps),pt((k+1)/steps),r,col,n=5)
        for k in range(bulbs):
            x,y,z=pt((k+.5)/bulbs)
            self.rod((x,y,z),(x,y-size,z),size*.45,IRON,n=6)
            self.ball(x,y-size*1.48,z,size*.78,size,size*.78,BULB,LIGHT,6)

    def pendant(self,x,y,z,top,r=.52,col=IRON):
        self.rod((x,y,z),(x,top,z),.025,IRON,n=6)
        self.lathe(x,y,z,[(0,r),(.09,r*.97),(.42*r,r*.46),(.54*r,r*.28),(.79*r,r*.23),(.8*r,0)],col,METAL,24)
        self.lathe(x,y,z,[(-.054,r),(0,r)],BRASS,METAL,24)
        self.rod((x,y-.05,z),(x,y-.08,z),r*.91,'ffe3a0',LIGHT,n=24)
        self.ball(x,y-.072,z,r*.27,r*.26,r*.27,'ffd078',LIGHT)

    def frame(self,x,y,z,w,h,col=NUT,r=.07,kind=WOOD):
        for sign in [-1,1]:
            self.box(x,y+sign*h*.5,z,w+r,r,r,col,kind)
            self.box(x+sign*w*.5,y,z,r,h-r,r,col,kind)

    def leaf(self,start,end,w,col,kind=PAINT):
        a,b=Vector(start),Vector(end)
        mid=a.lerp(b,.52)
        axis=(b-a).cross(Vector((0,1,0))).normalized()*w
        ridge=mid+Vector((0,w*.52,0))
        faces=[[0,1,2],[0,2,3],[1,4,2],[2,4,3]]
        self.mesh([a,mid-axis,ridge,mid+axis,b],faces+[f[::-1] for f in faces],col,kind)

    def plant(self,x,y,z,s=.6,col='a55936',flowers=False):
        rng=self.rand
        self.lathe(x,y,z,[(0,s*.29),(.52*s,.433*s),(.54*s,.465*s),(.63*s,.465*s),(.63*s,0)],col)
        self.lathe(x,y,z,[(s*.48,s*.43),(s*.51,s*.44)],BRASS,METAL)
        for i in range(19):
            a=i*2.4
            h=s*rng(.45,1.25)
            r=s*(1.43-h/s)*rng(.53,.95)
            root=(x,y+.62*s,z)
            tip=(x+r*cos(a),y+.62*s+h,z+r*sin(a))
            self.leaf(root,tip,s*rng(.08,.21),self.pick(['24564a','739343','477c46','32653e','83a758']))
            if flowers and i%4==0:
                for j in range(5):
                    self.ball(tip[0]+s*.09*cos(j*1.257),tip[1],tip[2]+s*.09*sin(j*1.257),s*.098,s*.081,s*.098,'ffcc9c' if i%8 else 'dc757e',PAINT,6)

    def spray(self,x,y,z,w,h,col='678044',kind=LEAF):
        angle=self.rand(0,tau)
        for a in [angle,angle+1.57]:
            dx,dz=w*cos(a)*.5,w*sin(a)*.5
            ex,ez=h*self.rand(-.28,.28),h*self.rand(-.28,.28)
            self.quad((x-dx,y,z-dz),(x+dx,y,z+dz),(x+dx+ex,y+h,z+dz+ez),(x-dx+ex,y+h,z-dz+ez),col,kind,True)

    def tree(self,x,y,z,h,col='486934',fir=False):
        rand=self.rand
        self.rod((x,y,z),(x+.14,y+h*.91,z),.029*h,'574031',BARK,.007*h)
        for i in range(12):
            a=i*2.4
            t=rand(.21,.81)
            r=h*(.28*(1.-t) if fir else rand(.09,.21))
            b=(x+r*cos(a),y+h*t,z+r*sin(a))
            self.rod((x+.1,y+h*(t-.16),z),b,h*.011,'614738',BARK,h*.004,6)
            for j in range(4):
                self.spray(b[0]+rand(-r,r)*.53,b[1]+h*rand(-.04,.09),b[2]+rand(-r,r)*.53,
                           h*rand(.21,.36),h*rand(.19,.34),col,PINE if fir else LEAF)

    def book(self,x,y,z,w,h,col):
        self.box(x,y+h/2,z,w,h,.63,col,CLOTH)
        for dy in [.07,.118,h*.82,h-.065]:
            self.box(x,y+dy,z+.319,w*.92,.016,.012,'e6b862',METAL)
        self.box(x,y+h*.63,z+.324,w*.76,h*.22,.015,NUT)
        for dy in [.59,.64,.69]:
            self.box(x,y+h*dy,z+.334,w*self.rand(.32,.63),.013,.01,IVORY)

    def framed_print(self,x,y,z,w,h,col='315462'):
        self.box(x,y,z,w,h,.07,IVORY)
        self.frame(x,y,z+.05,w,h,NUT,.08)
        z+=.042
        self.box(x,y,z,w*.86,h*.85,.01,col)
        self.ball(x+.14*w,y+.17*h,z+.026,.117*h,.117*h,.013,'efb466',PAINT,18)
        for j,dye in enumerate(['779087','375d61','223e48']):
            for k in range(13):
                def vert(t):
                    return (x+w*(t/13-.5)*.86,y+h*(sin(t*.67+j*2.2)*.09-j*.107-.03),z+.049+.01*j)
                a,b=vert(k),vert(k+1)
                self.quad((a[0],y-h*.42,a[2]),(b[0],y-h*.42,b[2]),b,a,dye)

    def assemble(self):
        return np.concatenate([self.body,*self.rows])


    def ridge(self,z,base,amplitude,col,roughness=.35):
        phase=self.rand(0,tau)
        prev=None
        for i in range(251):
            x=-31+i*.248
            h=base+amplitude*(.53*sin(.4*x+phase)+.34*cos(.67*x+phase*.6)+.13*sin(1.6*x+phase)+roughness*self.rand(-.35,.35))
            if prev:
                self.quad((prev[0],-1,z),(x,-1,z),(x,h,z),prev,col,78)
            if i in (0,250):
                self.quad((x,-1,z),(x,-1,z+14),(x,h*.75,z+14),(x,h,z),col,78,True)
            prev=(x,h,z)

    def distance(self,sky='80bacf',horizon='ffe3a4'):
        self.quad((-31,-2,-31),(31,-2,-31),(31,26,-31),(-31,26,-31),sky,79)
        for x in [-31,31]:
            self.quad((x,-2,-31),(x,-2,9),(x,26,9),(x,26,-31),sky,79,True)
        self.ridge(-29,6.7,2.04,horizon)

    def peaks(self,z,base,scale,rock,snow,spacing=.49):
        # A folded skyline with variable snow line, ridges and scree fans.
        phase=self.rand(0,6)
        for i in range(233):
            x=(i-116)*.266
            y=base+scale*(.65*sin(x*spacing+phase)+.21*sin(x*1.2)+.14*cos(x*1.87+phase)+self.rand(-.085,.085))
            d=self.rand(-.22,.22)+sin(x*1.8)
            curr=[(x,-.3,z+4+d),(x,y*.54,z+2+d*.76),
                  (x,y*(.74+.15*sin(x*2.6)+self.rand(-.08,.08)),z+1+d*.6),(x,y,z+d*.4)]
            if i:
                for j in range(3):
                    self.quad(prev[j],curr[j],curr[j+1],prev[j+1],snow if j==2 else rock,STONE)
            prev=curr
