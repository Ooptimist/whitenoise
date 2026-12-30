"""Static riverside trees, understorey and relief. Y is up, north is -Z."""
from math import atan2, cos, pi, sin, tau
from mathutils import Vector as V
from .model import BARK, LEAF, PINE

ROOT, WILLOW, BLOOM, REED = range(86,90)
UP = V((0,1,0))
BROWNS = ['5c4130','684938','674633','48392a']
GREENS = ['557634','799343','587e3e','60803e','8e9d49']


def radial(a):
    return V((cos(a),0,sin(a)))


def tag_tree(m,start,x,z):
    # Quantize only the bearing used by the foreground cutaway, never the trunk.
    k=round(atan2(x,z+1.6)*256/tau)%256
    for t in m.rows[start:]:
        t[:,:,8:10]=(k%16,k//16)


def limb(m,points,radii,dye,sides=7,tag=BARK):
    """A continuous tapered branch with a transported cross section."""
    verts=[];fs=[]
    axis=V((0,0,1))
    for i,(pt,r) in enumerate(zip(points,radii)):
        d=(points[min(len(points)-1,i+1)]-points[max(0,i-1)]).normalized()
        axis-=d*axis.dot(d)
        if axis.length<.01:axis=d.orthogonal()
        axis.normalize()
        cross=d.cross(axis)
        for j in range(sides):
            a=tau*j/sides
            verts.append(pt+(axis*cos(a)+cross*sin(a))*(r*(1+.092*cos(5*a+i*.323))))
            if i:
                k=i*sides+j
                l=i*sides+(j+1)%sides
                fs.extend([(k-sides,l-sides,l),(k-sides,l,k)])
    m.mesh(verts,fs,dye,tag)


def frond(m,start,d,width,dye,tag,tilt):
    # Bent boughs with the same individual leaf/needle scans as the farm.
    side=d.cross(UP).normalized()
    w=(side*cos(tilt)+side.cross(d.normalized())*sin(tilt))*width
    mid=start+d*.51+UP*(.119*d.length)
    tip=start+d
    region=m.pick([(.004,.02,.454,.55),(.004,.516,.477,.997),(.445,.016,.849,.626)]
                  if tag==LEAF else [(.387,.39,.735,.78),(.634,.421,.976,.836),(.189,.02,.49,.318)])
    u,v,r,b=region
    if m.rand(0,1)<.5:u,r=r,u
    faces=[[0,1,3],[0,3,2],[2,3,5],[2,5,4]]
    m.mesh([start-w*.68,start+w*.68,mid-w,mid+w,tip-w*.74,tip+w*.74],
           faces+[f[::-1] for f in faces],dye,tag,[(u,b),(r,b),(u,(b+v)/2),(r,(b+v)/2),(u,v),(r,v)])


def blade(m,p,d,w,col,tag):
    side=d.cross(UP).normalized()*w
    mid=p+d*.39+UP*(w*.48)
    m.mesh([p,mid-side,p+d,mid+side],[[0,1,2],[2,3,0],[2,1,0],[0,3,2]],col,tag)


def fir(m,x,y,z,h,near):
    k=len(m.rows)
    foot=V((x,y-.24,z))
    top=foot+V((m.rand(-.55,.55),h,m.rand(-.44,.44)))
    limb(m,[foot,foot.lerp(top,.34),top],[.027*h,.016*h,.012],m.pick(BROWNS))
    dye=m.pick(['36543e','3d6349','415f48','526845','395a43'])
    # A spiral of overlapping, ridged branch fans holds the conifer silhouette
    # even when individual needles disappear in a distant mip level.
    count=105 if near else 81
    for j in range(count):
        f=j/count
        a=j*2.4+m.rand(-.112,.112)
        u=radial(a)
        v=radial(a+pi*.5)
        r=h*(.206-.191*f)*m.rand(.756,1.21)
        p=foot.lerp(top,.12+.877*f)
        crown=p+UP*h*(.106-.059*f)
        shoulder=p+u*r*.53+UP*h*.014
        tip=p+u*r+UP*r*(.44*f-.305)
        side=v*r*.427
        pts=[crown,p+side*.59,shoulder,tip+side*.77-UP*r*.066,tip,
             tip-side*.77-UP*r*.074,p-side*.59]
        fs=[[0,1,2],[2,1,3],[2,3,4],[2,4,5],[2,5,6],[2,6,0]]
        m.mesh(pts,fs,m.pick([dye,'2b533e','354f39','375c45','506748']),96)
    count=92 if near else 52
    for j in range(count):
        a=j*2.4+m.rand(-.184,.184)
        f=j/count
        p=foot.lerp(top,.149+.849*f)
        r=h*(.259-.224*f)*m.rand(.71,1.22)
        d=(radial(a)+UP*(f*.77-.36))*r
        if near and j%3==0:
            limb(m,[p,p+d*.66],[.038,.007],'543722',4)
        frond(m,p,d,r*.66,dye,PINE,m.rand(-1.26,1.26))
    tag_tree(m,k,x,z)


def hardwood(m,x,y,z,h,willow=False):
    k=len(m.rows)
    foot=V((x,y-.22,z))
    a=m.rand(0,tau)
    lean=radial(a)*h*.117
    trunk=[foot,foot+UP*h*.106,foot+UP*h*.327+lean*.48,foot+UP*h*.533+lean,foot+UP*h*.796+lean*.662]
    bark=m.pick(BROWNS)
    limb(m,trunk,[h*s for s in (.083,.048,.041,.029,.013)],bark,10)
    for i in range(6):
        u=radial(a+i*1.047)
        limb(m,[trunk[1],foot+u*h*.072+UP*.239,foot+u*h*.164],[h*.031,h*.024,.018],bark,5,ROOT)
    for i in range(11):
        f=i/11
        b=a+i*2.4
        start=trunk[2].lerp(trunk[3],min(1,2*f))
        if f>.5:start=trunk[3].lerp(trunk[4],f*2-1)
        reach=h*(.38-.235*f)*m.rand(.74,1.16)
        elbow=start+radial(b)*reach*.47+UP*h*m.rand(.09,.177)
        end=elbow+radial(b+.29)*reach*.51+UP*h*(.149-.122*f)
        limb(m,[start,elbow,end],[.022*h,.013*h,.036],bark,6)
        for j in range(4):
            angle=b+m.rand(-1.42,1.42)
            tip=end+radial(angle)*h*m.rand(.082,.19)+UP*h*m.rand(-.031,.107)
            root=elbow.lerp(end,j/3)
            limb(m,[root,tip],[.051,.013],bark,4)
            dye=m.pick(GREENS)
            for l in range(6 if not willow else 3):
                axis=(radial(l*2.4+b)+UP*m.rand(-.72,.79))*h*m.rand(.144,.248)
                frond(m,tip-axis*.15,axis,h*.127,dye,LEAF,m.rand(-1.39,1.39))
            if willow:
                for l in range(3):
                    u=radial(angle+2.1*l)
                    v=u.cross(UP)
                    length=min(tip.y-y-.56,m.rand(.19,.56)*h)
                    def whip(t):
                        return tip+u*(.713*(1-(1-t)**4))+UP*(.216*sin(t*4.3)-length*t*t)+v*(.194*t*t)
                    limb(m,[whip(j/6) for j in range(7)],[.019,.015,.011,.009,.008,.006,.003],'77873e',3,WILLOW)
                    for j in range(16):
                        t=(j+m.rand(.19,.83))/16
                        d=v*m.rand(.126,.347)*(1 if j%2 else -1)+u*m.rand(-.165,.186)-UP*m.rand(.18,.436)
                        blade(m,whip(t),d,.049,dye,WILLOW)
    tag_tree(m,k,x,z)


def herb(m,x,y,z,h,reed=False,flowers=False):
    p=V((x,y,z))
    dye=m.pick(GREENS)
    for i in range(11 if reed else 8):
        u=radial(i*2.4+x*.71)
        d=u*h*m.rand(.13,.67)+UP*h*m.rand(.231,.963)
        blade(m,p+u*.068,d,h*(.026 if reed else .045),dye,REED)
    if reed and m.rand(0,1)<.45:
        top=p+UP*h*1.18+radial(x+z)*.18
        limb(m,[p,top],[.015,.009],dye,4,REED)
        limb(m,[top,top+UP*h*.21],[.031,.024],'875533',5,BLOOM)
    if flowers:
        top=p+UP*h*.88
        limb(m,[p,top],[.018,.011],dye,4,REED)
        tint=m.pick(['faf2dc','fcbd34','df4e34','f8d38c','eee1d3'])
        for j in range(6):
            blade(m,top,radial(j*tau/6)*.098+UP*.054,.046,tint,BLOOM)


def ridges(m):
    # Nested radial terrain meshes with a lower pass behind the wheel.
    for layer in range(3):
        v=[];fs=[]
        n=216
        for i in range(n):
            a=tau*i/n
            b=a+layer*1.736
            h=5.6+3.37*layer+1.66*sin(b*4)+1.217*sin(b*7.0)+.67*sin(b*19)+.42*sin(b*37)+m.rand(-.41,.41)
            h-=max(0,cos(a-.13))**27*3.24
            for j in range(8):
                t=j/7
                r=18.36+layer*2.36+6.972*t+sin(13*b)*1.31+m.rand(-.426,.426)
                v.append((r*sin(a),-2.1+(h+2.1)*t+m.rand(-.42,.42),-r*cos(a)))
                if j:
                    k=i*8+j
                    l=(i+1)%n*8+j
                    fs.extend([(k-1,l-1,l),(k-1,l,k)])
        m.mesh(v,fs,['436343','536d64','748286'][layer],93+layer)

