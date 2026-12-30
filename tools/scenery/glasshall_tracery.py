"""Lancet designs in world XY. Both the coloured light mask and relief use these paths."""
from math import sin,cos,pi,tau
import struct
import zlib
import numpy as np

BAYS=((-7.86,2.42,6.10),(0.,3.02,6.21),(7.86,2.42,6.10))
SILL=1.55
BACK=-8.56
LEAD='192134'
GOLD='ffb839'
PEARL='fff0bd'
BLUE='154687'
RED='bb1745'
JADE='009b92'


def glass_design(cx,r,sy):
    shapes=[]
    def path(pts,c=None,w=.025,raised=False):
        shapes.append((pts,c,w,raised))
    def oval(x,y,a,b,c,w=.026,raised=False,n=32):
        path([(x+a*cos(tau*i/n),y+b*sin(tau*i/n)) for i in range(n)],c,w,raised)
    def petal(x,y,a,h,w,c,edge=.027,raised=False):
        pts=[]
        for j in range(20):
            t=j*pi/10
            u=.5*h*(1.-cos(t))
            v=w*sin(t)*(.63+.37*u/h)
            pts.append((x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)))
        path(pts,c,edge,raised)
    def arch(d):
        a=r-d
        return [(cx-a,SILL+d),(cx+a,SILL+d)]+[(cx+a*cos(pi*i/48),sy+1.22*a*sin(pi*i/48)) for i in range(49)]
    # A clear, diamond-cut field leaves views of the grove between the flowers.
    path(arch(0),BLUE,.063,True)
    path(arch(.116),GOLD,.032,True)
    path(arch(.193),'116999',.031)
    path(arch(.362),'d2efe6',.034,True)
    for sign in (-1,1):
        for i in range(10):
            y=SILL+.3+i*(sy-SILL-.31)/10
            oval(cx+sign*(r-.274),y,.072,.099,PEARL if i%2 else RED,.02,n=10)
    for i in range(23):
        a=(i+.5)*pi/23
        oval(cx+(r-.273)*cos(a),sy+1.22*(r-.273)*sin(a),.066,.078,PEARL if i%2 else RED,.017,n=10)
    for i in range(-5,6):
        for j in range(15):
            x=cx+i*.548
            y=SILL+.38+j*.5
            if (i+j)%2 or abs(x-cx)>r-.38:continue
            pts=[(x-.548,y),(x,y+.5),(x+.548,y),(x,y-.5)]
            if any((a-cx)**2+(max(b-sy,0)/1.22)**2>(r-.37)**2 or b<SILL+.36 for a,b in pts):continue
            path(pts,['9cdbec','e4f4df','ffe9a6','67bdd6','bbded3'][(i*4+j*3)%5],.021)
            oval(x,y,.044,.044,GOLD,.013,n=6)
    if cx==0:
        y=sy-.21
        # Double rose, scalloped outer foil, ruby quatrefoils and starburst.
        for a,c in [(2.37,BLUE),(2.265,PEARL),(2.166,'15284b')]:
            oval(0,y,a,a,c,.048,True,72)
        for i in range(16):
            a=i*tau/16
            co,si=cos(a),sin(a)
            petal(0,y,a,2.155,.415,['277ec9','00b1ae','2b5da5','39b7bc'][i%4],.045,True)
            petal(.67*co,y+.67*si,a,1.351,.252,RED if i%2 else GOLD,.035)
            petal(.826*co,y+.826*si,a,.907,.126,'ff7a41' if i%2 else PEARL,.019)
            a+=pi/16
            oval(2.026*cos(a),y+2.026*sin(a),.099,.099,PEARL,.021,n=12)
        for i in range(8):
            petal(0,y,i*pi/4,1.187,.422,'bb1449',.045,True)
            petal(0,y,i*pi/4,.987,.287,'fc5860',.028)
            petal(0,y,i*pi/4,.818,.162,'ffb14a',.019)
        for a,c in [(.541,BLUE),(.441,GOLD),(.335,RED),(.184,PEARL)]:oval(0,y,a,a,c,.038,True)
        for sign in (-1,1):
            for j in range(2):
                x=sign*(.653+j*1.246)
                path([(x-.56,1.965),(x-.56,3.22),(x,3.681),(x+.56,3.22),(x+.56,1.965)],BLUE if j else JADE,.04,True)
                for i in range(4):petal(x,2.73,i*pi/2,.48,.196,GOLD if j else 'fc6285',.027)
                oval(x,2.73,.125,.125,PEARL)
        for x in (-1,0,1):
            oval(x*1.05,8.57-abs(x)*.136,.295,.315,'31509d',.033)
            oval(x*1.05,8.57-abs(x)*.136,.176,.187,GOLD,.026)
    else:
        # Left iris, right climbing vine. Enamel centres and paired leaves.
        iris=cx<0
        def stem(t):return cx+.408*sin(1.38*t+.19)*(1 if iris else -1),t+1.903
        path([stem(i*.1) for i in range(52)],None,.109,True)
        for j in range(6):
            x,y=stem(.144+j*.618)
            for s in (-1,1):
                a=.68 if s>0 else pi-.68
                h=1.371+.218*sin(j+s)
                petal(x,y,a,h,.423,['047e7c','169e7a','058daf','1753a5'][(j+s)%4],.042,True)
                petal(x,y,a,h*.819,.098,'91dca4' if j%2 else '58ccd1',.018)
                if not iris and (j+s*2)%3==0:
                    for l in range(3):
                        oval(cx+s*(1.58+.151*(l%2)),y+.13+.157*l,.135,.159,RED,.029,n=14)
        for j in range(3):
            x,y=cx+(j-1)*1.186,6.71-abs(j-1)*1.24
            d=1 if j==1 else .673
            for i in range(6):
                a=pi/2+i*pi/3
                c=['5346bb','af4dbe','295dcd'] if iris else ['ab1846','eb3759','e47345']
                petal(x,y,a,d*(1.379 if not i else 1.01),d*.51,c[i%3],.043,True)
                petal(x,y,a,d*.811,d*.254,'bda4ff' if iris else 'ffae62',.021)
            oval(x,y,.283*d,.283*d,GOLD,.041)
            oval(x,y,.146*d,.146*d,PEARL,.019)
    return shapes


def bake(filename):
    # 22 x 11 metre orthographic transmission atlas. Scan convert the exact curves
    # used for the leading, twice the output resolution for subpixel joins.
    W=4096
    H=W//2
    image=np.zeros((H,W,4),np.uint8)
    for bay in BAYS:
        for verts,c,w,_ in glass_design(*bay):
            xy=np.array(verts)*[W/22,-H/11]+[W/2,H]
            if c:
                # Fill non-horizontal edges with an even-odd scanline.
                crossings={}
                for (x,y),(u,v) in zip(xy,np.roll(xy,1,axis=0)):
                    for j in range(round(min(y,v)),round(max(y,v))):
                        crossings.setdefault(j,[]).append(round(x+(u-x)*(j+.5-y)/(v-y)))
                dye=(*bytes.fromhex(c),255)
                for j,cuts in crossings.items():
                    cuts.sort()
                    for a,b in zip(cuts[::2],cuts[1::2]):image[j,a:b]=dye
                xy=np.concatenate((xy,xy[:1]))
            radius=w*W/44
            for (x,y),(u,v) in zip(xy,xy[1:]):
                left,top=int(min(x,u)-radius),int(min(y,v)-radius)
                right,bottom=int(max(x,u)+radius)+1,int(max(y,v)+radius)+1
                xx=np.arange(left,right)[None,:]+.5-x
                yy=np.arange(top,bottom)[:,None]+.5-y
                dx,dy=u-x,v-y
                f=np.clip((xx*dx+yy*dy)/max(dx*dx+dy*dy,1e-8),0,1)
                mask=(xx-f*dx)**2+(yy-f*dy)**2<=radius**2
                image[top:bottom,left:right][mask]=(*bytes.fromhex(LEAD),255)
    pixels=image.reshape(H//2,2,W//2,2,4).mean(axis=(1,3),dtype='f4').astype('u1')
    def chunk(name,data):
        return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))
    raw=b''.join(b'\0'+row.tobytes() for row in pixels)
    filename.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',W//2,H//2,8,6,0,0,0))
                         +chunk(b'IDAT',zlib.compress(raw,8))+chunk(b'IEND',b''))

