"""Model parts shared by the reading room and lotus pond."""
from math import sin, cos, pi
from mathutils import Vector
from .model import WOOD, METAL, CLOTH, STONE, BARK

ENAMEL, PAPER, FRUIT = 82, 83, 88
GILT, MILK = 'e4b062', 'f3e4c8'


def board(m, x,y,z,w,h,d, dye, kind=WOOD, b=.025, radius=None):
    """Chamfered rim with quarter-round corners, including the underside."""
    b = min(b,h*.39,w*.12,d*.12)
    r = min(w*.46,d*.46,radius or b*1.66)
    v, f = [], []
    for j,(dy,inset) in enumerate([(-h/2,b),(-h/2+b,0),(h/2-b,0),(h/2,b)]):
        for s in range(4):
            sx = 1 if s in (0,3) else -1
            sz = -1 if s < 2 else 1
            for k in range(4):
                a = (s+k/3)*pi/2
                v.append((x+sx*(w/2-r)+(r-inset)*cos(a),y+dy,z+sz*(d/2-r)-(r-inset)*sin(a)))
        for i in range(16):
            a, c = j*16+i, j*16+(i+1)%16
            if j:
                f.extend([(a-16,c-16,c),(a-16,c,a)])
            if 0 < i < 15 and j in (0,3):
                f.append((0,c,a) if j==0 else (48,a,c))
    m.mesh(v,f,dye,kind)


def printed(m,x,y,z,w,h,index):
    # UV runs top-to-bottom, as in the HTML canvas.
    u,v = index%4/4,index//4/4
    m.mesh([(x-w/2,y-h/2,z),(x+w/2,y-h/2,z),(x+w/2,y+h/2,z),(x-w/2,y+h/2,z)],
           [[0,1,2],[0,2,3]],MILK,PAPER,[(u,v+.25),(u+.25,v+.25),(u+.25,v),(u,v)])


def move(m,first,pivot,part):
    # Dynamic parts need the pivot field, so keep their tint in the unused UVs.
    for a in m.rows[first:]:
        rgb=a[0,0,12:15]
        a[:,:,6]=round(rgb[0]*31)*32+round(rgb[1]*31)
        a[:,:,7]=rgb[2]
        a[:,:,10]+=40
        a[:,:,11]=part
        a[:,:,12:15]=pivot


def pot(m,x,y,z,s,col):
    profile=[(0,.29),(.04,.32),(.081,.32),(.12,.29),(.18,.36),(.55,.43),(.57,.46),
             (.69,.461),(.71,.4),(.658,.38),(.62,.378),(.62,0)]
    m.lathe(x,y,z,[(s*h,s*r) for h,r in profile],col,ENAMEL,28)
    m.lathe(x,y,z,[(.58*s,.465*s),(.604*s,.465*s)],GILT,METAL,28)
    m.rod((x,y+.623*s,z),(x,y+.64*s,z),s*.381,'362921',STONE,n=24)


def kumquat(m,x,base_y,z,scale=1.):
    first=len(m.rows)
    pot(m,x,0,z,1.38,'902f21')
    for y,r in [(.16,.46),(.39,.542),(.71,.594)]:
        m.lathe(x,y,z,[(0,r),(.031,r+.006)],GILT,METAL,24)
    printed(m,x,.534,z+.587,.42,.42,13)
    trunk=[(x,.873,z),(x-.091,1.23,z+.036),(x+.06,1.55,z),(x,2.14,z-.065),(x+.16,2.78,z)]
    for j in range(4):
        m.rod(trunk[j],trunk[j+1],.095-j*.016,'644127',BARK,.079-j*.016)
    for i in range(15):
        a=i*2.4
        reach=m.rand(.63,.91)*(1.-i*.034)
        axis=Vector((cos(a),0,sin(a)))
        origin=Vector(trunk[2 if i<8 else 3])
        fork=origin+axis*(reach*.49)+Vector((0,.236,0))
        crown=Vector((x,1.87+i*.078,z))+axis*reach
        m.rod(origin,fork,.045,'583821',BARK,.029,6)
        m.rod(fork,crown,.031,'715131',BARK,.014,6)
        for j in range(4):
            b=a+m.rand(-1.41,1.41)
            tip=crown+Vector((.26*cos(b),m.rand(-.18,.34),.26*sin(b)))
            m.rod(crown,tip,.015,'57602d',BARK,.008,5)
            for k in range(7):
                u=b+k*2.4
                base=crown.lerp(tip,(k+1)/7)
                end=base+Vector((.28*cos(u),m.rand(-.173,.202),.28*sin(u)))
                m.leaf(base,end,m.rand(.056,.091),m.pick(['205438','286036','344d20','668a32','466e2d','78993a']))
            if j==0 or (j==2 and i%2==0):
                r=m.rand(.091,.139)
                m.rod(tip,tip-Vector((0,.108,0)),.012,'53632b',BARK,n=5)
                m.ball(tip.x,tip.y-.07-r,tip.z,r,r*1.08,r,m.pick(['fc780e','ff9b15','ffb028','e56414']),FRUIT,12)
                for k in range(4):
                    u=k*pi*.5
                    m.leaf(tip-Vector((0,.068,0)),tip+Vector((.057*cos(u),-.09,.057*sin(u))),.021,'365522')
        if i in [2,6,10,14]:
            px,py,pz=crown
            m.rod(crown,(px,py-.34,pz),.009,'e7bc69',CLOTH,n=4)
            m.lathe(px,py-.52,pz,[(0,.041),(.14,.019),(.18,.032)],'d12319',CLOTH,7)
            m.ball(px,py-.338,pz,.036,.044,.036,GILT,METAL,6)
    for a in m.rows[first:]:
        if scale != 1:
            a[:,:,0]=x+(a[:,:,0]-x)*scale
            a[:,:,2]=z+(a[:,:,2]-z)*scale
        a[:,:,1]=base_y+a[:,:,1]*scale
        a[:,:,10]+=64  # Season-only geometry, hidden outside Spring Festival.
