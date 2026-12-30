"""Giant mushroom glade. Coordinates in metres, Y up, front +Z."""
from .model import *
from .deep import label
from .props import board

MOSS, SKYBOX, CAP, STEM, GILLS, VEIL, SCALES, LIP, STONE, PAD, FERN, BLADE = range(78,90)
BUD, SPORE, HALO, DROP, RIPPLE, FLOWER, VINE, PEARL, SPARK, SEED, BLOOM = range(90,101)
SCARLET,ROSE,AQUA,HONEY,MAUVE,BLUE='d74625','b2468a','269897','ef8727','754695','3969ac'
SHADES=[SCARLET,ROSE,AQUA,HONEY,MAUVE,BLUE]
V=Vector
UP=V((0,1,0))


def radial(a):
    return V((cos(a),0,-sin(a)))


def trail(z):
    return 1.32+2.55*sin(.468*z-.707)+.38*z


def floor_y(x,z):
    side=max(0.,abs(x)-8.73)
    back=max(0.,-z-3.45)
    front=max(0.,z-7.61)
    bump=.57+.26*sin(.823*x-.324*z)+.16*cos(x*.52+z)+.096*sin(1.53*x+1.14*z)
    edge=min(1.,max(0.,abs(x-trail(z))-1.12)*.54)
    return min(4.5,(side*.34+back*.254+front*.24)*bump)*edge


def ring_mesh(m,rings,n,fn,dye,tag):
    pts=[];uv=[];faces=[]
    for j,row in enumerate(rings):
        for i in range(n+1):
            a=tau*i/n
            pts.append(fn(a,*row))
            uv.append((i/n,row[0]))
            if i and j:
                k=len(pts)-1
                faces.extend([(k-n-2,k-n-1,k),(k-n-2,k,k-1)])
    m.mesh(pts,faces,dye,tag,uv)


def switch(m,start,bearing):
    for batch in m.rows[start:]:
        batch[:,:,8:10]=[bearing%16,bearing//16]


def mushroom(m,x,z,h,r,color,dome=.65,lean=.23,tip=0,lod=1,spring=False):
    """Connect the bent stipe to the cap. Raised scales follow its actual profile."""
    start=len(m.rows)
    y=floor_y(x,z)-min(.39,h*.082)
    phase=m.rand(0,tau)
    seed=m.rand(-.074,.074)
    close=lod==0
    n=(168,40,20,10)[lod]
    leanZ=seed*h
    def axis(v):
        return V((x+lean*v*v+.052*h*sin(v*pi),y+h*v,z+leanZ*v))
    def stalk(a,v,w):
        ribs=1.+.086*cos(7*a+v*2.1+phase)+.042*sin(11*a-v*2.4)
        return axis(v)+radial(a)*r*w*ribs
    profile=[(0,.432),(.107,.296),(.263,.209),(.527,.159),(.691,.151),(.878,.171),(1,.252)]
    ring_mesh(m,profile if lod<2 else profile[::2],(42,15,9,6)[lod],stalk,'e9bd95',STEM)
    if lod<2:
        def skirt(a,v,w):
            wave=.084*sin(a*18+phase)+.041*cos(29*a)
            return stalk(a,v+wave*(.915-v)*.67,w*(1.+wave))
        ring_mesh(m,[(.724,.284),(.743,.272),(.804,.181),(.873,.148)],n,skirt,'ffd9aa',VEIL)
    if close:
        for i in range(13):
            a=i*2.4
            q=axis(.148)+radial(a)*(.151*r)
            root=axis(0)+radial(a)*m.rand(.51,.72)*r
            m.rod(q,root,.117*r,'b37b51',STEM,end=.023*r,n=8)
    center=axis(1)
    def cap(a,v,t):
        b=a+phase
        w=r*v*(1.+.041*sin(3*b)+.026*cos(5*b)+.009*sin(13*a))
        u=cos(a)*w
        d=-sin(a)*w*.937
        ripple=.042*sin(3*b)+.033*cos(5*b)+.012*sin(11*a+phase)+.004*sin(27*a)
        return center+V((u+seed*r*(1.-v),r*(t+ripple*v*v)+d*tip+u*seed,d))
    # Gills radiate out from the stalk. Lower pleats, rolled hem and skin share the rim.
    def folds(a,v,t):
        return cap(a,v,t-.036*(.5-.5*cos(84*a))*sin(pi*(v-.151)/.849))
    ring_mesh(m,[(.108,-.034),(.305,-.111),(.703,-.126),(.941,-.071),(.994,-.019)] if lod<2 else
                [(.132,-.048),(.994,-.019)],336 if close else n,folds,'ffce91',GILLS)
    ring_mesh(m,[(.994,-.019),(1.,0),(.998,.033)] if lod<2 else [(.994,-.019),(.998,.033)],336 if close else n,cap,'ffd599',LIP)
    top=[(.998,.033),(.981,.104*dome+.033),(.921,.294*dome+.033),(.813,.523*dome+.033),
         (.667,.735*dome+.033),(.476,.878*dome+.033),(.299,.956*dome+.033),(.147,.99*dome+.033),(0.,dome+.033)]
    if lod>=2 and color in (AQUA,MAUVE):
        top=[(.998,.033),(.944,.112),(.814,.179),(.683,.198),(.538,.203),(.398,.211),(.259,.269),(.152,.346),(0.,.371)]
    if lod>=2 and color in (HONEY,BLUE):
        top=[(.998,.033),(.914,.073),(.86,.163),(.81,.332),(.79,.436),(.664,.733),(.59,.838),(.413,.944),(0.,1.03)]
    ring_mesh(m,top if lod<2 else top[::2],n,cap,color,CAP)
    if lod<=1:
        for i in range(163 if close else 11):
            v=m.rand(.246,.956)
            a=i*2.399+m.rand(-.125,.125)
            (v1,t1),(v2,t2)=next((u,w) for u,w in zip(top,top[1:]) if u[0]>=v>=w[0])
            t=t1+(v-v1)*(t2-t1)/(v2-v1)
            w=m.rand(.011,.05)
            pts=[cap(a,v,t+w*.48)]
            for k in range(8):
                q=k*tau/8
                dv=w*.69*sin(q)*m.rand(.66,1.14)
                pts.append(cap(a+w*cos(q)/v,v+dv,t+dv*(t2-t1)/(v2-v1)-.005))
            m.mesh(pts,[(0,1+(j+1)%8,1+j) for j in range(8)],m.pick(['fff1ca','f0bc94','ffdcba']),SCALES)
    if close:
        for j in range(3):
            base=m.rand(0,tau)
            pts=[]
            for i in range(43):
                v=.126+i*.012
                a=base+v*6.1
                u=stalk(a,v,.322-.252*v)
                pts.append(u)
                if i%2==0:
                    e=u+radial(a+.581*(-1)**(i//2))*.278-UP*.184
                    m.leaf(u,e,m.rand(.071,.159),m.pick(['447e49','466445','557e43']),FERN)
            coiled(m,pts,.018,'565938',VINE,5)
        for i in range(28):
            a=i*tau/28+.05*sin(i)
            root=cap(a,m.rand(.718,.914),-.073)
            d=m.rand(.481,1.95)
            q=root
            for j in range(1,7):
                p=root+V((.081*sin(j*.94+a*2),-d*j/6,.053*cos(j*.74+a)))
                m.rod(q,p,.011,'8c633f',VINE,n=4)
                if j in (2,4) and d>1.04:
                    m.leaf(q,q+V((.158*(-1)**(i+j//2),-.21,.081)),.084,'559541',FERN)
                q=p
            m.ball(*q,.057,.112,.057,'ffcd77' if x<0 else 'ff99b4',PEARL,8)
            m.glints.append((q,.82,.91,HALO,'ff9046' if x<0 else 'ff609d'))
        m.glints.append((center+V((0,-.27,r*.983)),r*2.64,r*1.63,BLOOM,'ff8d45' if x<0 else 'ff739f'))
    if spring:
        for batch in m.rows[start:]:batch[:,:,11]=50
    if x*x+(z+1.6)**2>11.2**2:
        from math import atan2
        switch(m,start,(round(atan2(x,z+1.6)*256/tau)%256)%255)
    else:
        switch(m,start,255)


def colony(m):
    # Large foreground specimens lean back, exposing the ribbed underside.
    mushroom(m,-7.39,-.697,6.59,3.49,SCARLET,.656,-.197,.261,0)
    mushroom(m,7.194,-.937,7.072,3.58,ROSE,.796,.223,.245,0)
    mushroom(m,2.244,1.33,1.59,1.073,SCARLET,.59,.043,.017,1,True)
    for x,z,h,r,c,d in [(-10.95,-4.17,3.08,1.56,AQUA,.43),(-5.91,-5.89,3.71,1.883,MAUVE,.76),
                        (4.61,-6.17,3.77,2.047,AQUA,.447),(9.4,-6.3,5.02,1.92,HONEY,.862),
                        (-9.23,3.11,2.,1.19,MAUVE,.579),(9.666,3.68,1.741,.89,SCARLET,.464),
                        (-2.866,-5.192,1.94,1.265,HONEY,.39),(5.47,1.1,1.081,.713,MAUVE,.92)]:
        mushroom(m,x,z,h,r,c,d,m.rand(-.349,.31),.125,1)
    for row,(dist,count) in enumerate([(12.89,16),(17.84,25),(23.04,31),(27.6,38)]):
        for i in range(count):
            a=tau*(i+.33*row+m.rand(-.19,.19))/count
            if row==0 and cos(a)<-.959:continue
            x=dist*sin(a)
            z=-1.4+dist*cos(a)
            h=m.rand(4.13,10.7)+row*.84
            if row==0 and abs(x)<4:h*=.62
            if row==0 and abs(x)>9 and z<1.66:h*=.714
            mushroom(m,x,z,h,m.rand(1.46,2.81),m.pick(SHADES),m.rand(.39,1.08),
                     m.rand(-1.,1.),m.rand(-.22,.23),2)
    for i in range(69):
        a=tau*i/69
        d=m.rand(9.35,17.27)
        x,z=d*sin(a),d*cos(a)-1.46
        if abs(x-trail(z))<2.19 or (z>1 and abs(x)<10):continue
        mushroom(m,x,z,m.rand(1.13,3.07),m.rand(.531,1.193),m.pick(SHADES),m.rand(.37,.98),m.rand(-.39,.39),.118,2)


def coiled(m,points,r,c,tag=VINE,n=8):
    # Round organic section following a curved centreline.
    pts=[];faces=[]
    for i,p in enumerate(points):
        d=(V(points[min(i+1,len(points)-1)])-V(points[max(i-1,0)])).normalized()
        if i==0:u=d.orthogonal().normalized()
        v=d.cross(u).normalized()
        u=v.cross(d)
        for j in range(n):
            a=j*tau/n
            pts.append(V(p)+(u*cos(a)+v*sin(a))*(r[i] if isinstance(r,list) else r))
            if i:
                k=i*n+j;l=i*n+(j+1)%n
                faces.extend([(k-n,l-n,l),(k-n,l,k)])
    m.mesh(pts,faces,c,tag)


def moss_stone(m,x,z,r,flat=False):
    y=floor_y(x,z)-.024
    depth=r*m.rand(.56,.95)
    h=r*m.rand(.34,.76) if not flat else .095
    phase=m.rand(0,tau)
    def section(a,v,w):
        w*=1.+.083*sin(3*a+phase)+.048*cos(5*a+phase)
        return (x+r*w*cos(a),y+h*(v+.079*sin(a*3.1)*w),z-depth*w*sin(a))
    ring_mesh(m,[(-.53,.733),(.35,1.),(.831,.882),(1.,.607),(1.093,0)],10,section,
              m.pick(['727578','73625c','5f6663','88746b']),STONE if not flat else PAD)


def fern(m,x,z,h,fronds):
    y=floor_y(x,z)-.046
    for i in range(fronds):
        u=radial(i*2.399+m.rand(-.21,.21))
        side=u.cross(UP)
        s=h*m.rand(.623,1.05)
        def pt(t):
            return V((x,y,z))+s*(u*t**1.42+UP*(1.41*t-.884*t*t))
        dye=m.pick(['266048','599044','347563','698c37','359258'])
        coiled(m,[pt(j/4) for j in range(5)],.011*s,'789e48',FERN,4)
        for j in range(8):
            t=.216+j*.097
            for sign in (-1,1):
                b=pt(t)
                q=b+s*(u*.167+side*sign*.227*(1.22-t)+UP*.049)
                side2=u.cross(q-b).normalized()*.038*s
                mid=b.lerp(q,.474)
                m.quad(b,mid+side2,q,mid-side2,dye,FERN,True)


def sprig(m,x,z,w):
    y=floor_y(x,z)-.046
    for i in range(8):
        u=radial(2.4*i)
        side=u.cross(UP)
        b=V((x,y,z))
        q=b+w*(u*m.rand(.32,1.13)+UP*m.rand(.42,1.51))
        a=b.lerp(q,.46)+UP*.219*w
        v=side*w*m.rand(.108,.242)
        m.mesh([b,a+v,a+UP*.071*w,a-v,q],
               [[0,1,2],[0,2,3],[1,4,2],[2,4,3],[2,1,0],[3,2,0],[2,4,1],[3,4,2]],
               m.pick(['1c553e','356740','487e40','367755','79a940']),BLADE)


def fairy_ring(m,x,z,s,c):
    for i in range(m.rng.randint(3,6)):
        v=radial(i*2.4)*s*m.rand(.13,.481)
        base=V((x+v.x,floor_y(x+v.x,z+v.z)-.064,z+v.z))
        h=s*m.rand(.32,1.03)
        r=h*m.rand(.211,.441)
        top=base+v*.33+UP*h
        coiled(m,[base,base+v*.294+UP*h*.61,top],[.049*h,.025*h,.034*h],'ffdb9d',STEM,5)
        m.lathe(*top,[(0,0),(-.047*r,r),(r*.31,r*.96),(r*.741,r*.64),(r*.95,0)],c,BUD,10)
        if i==0:m.glints.append((top+V((0,r*.26,r*.27)),r*7,r*6,HALO,c))


def woodland(m):
    n=89
    pts=[];fs=[]
    for j in range(n):
        z=(j-n//2)*.67
        for i in range(n):
            x=(i-n//2)*.67
            pts.append((x,floor_y(x,z),z))
            if i and j:
                k=j*n+i
                fs.extend([(k-n-1,k-1,k),(k-n-1,k,k-n)])
    m.mesh(pts,fs,'487349',MOSS)
    label(m,0,0,-30,2,2,SKYBOX)
    for i in range(56):
        z=9.7-i*.386
        x=trail(z)
        if (z-1.38)**2+(x-2.21)**2<1.51:continue
        moss_stone(m,x+m.rand(-.286,.276),z,m.rand(.288,.482),True)
    for i in range(215):
        z=m.rand(-13,11.5)
        x=m.rand(-16.2,16.2)
        if abs(x-trail(z))<1.45 or (-6.3<x<6.4 and z>-.87):continue
        moss_stone(m,x,z,m.rand(.31,1.369))
    for i in range(395):
        z=m.rand(-12,10)
        x=m.rand(-14,14)
        if abs(x-trail(z))<1.113 or (-6.1<x<6 and z>-.2) or (abs(x)<9 and z>3.29):continue
        sprig(m,x,z,m.rand(.291,1.017))
    for i in range(230):
        z=m.rand(-8,8.38)
        x=trail(z)+m.pick([-1,1])*m.rand(1.047,1.474)
        if z>-.71 and (-5.02<x<1.31 or z>3.69):continue
        sprig(m,x,z,m.rand(.106,.247))
    for x,z,h in [(-9.19,2.91,1.36),(-6.48,1.33,1.24),(-8.86,5.37,1.64),(-5.26,3.97,.91),
                  (-3.44,-.39,1.473),(4.29,.58,1.073),(7.83,2.249,1.42),(9.23,4.7,1.73),
                  (1.36,-3.18,1.29),(-6.672,6.174,1.09),(6.28,6.286,1.223)]:
        fern(m,x,z,h,6)
    for i in range(68):
        x,z=m.rand(-13,13),m.rand(-9.46,7.39)
        if abs(x-trail(z))<1.42 or (abs(x)<6.38 and z>-.41):continue
        fairy_ring(m,x,z,m.rand(.297,1.048),m.pick(['49d9cc','ffb04d','fa6591','9e87f9']))
    for x,z,c in [(-5.16,3.726,'56f5de'),(4.18,3.376,'ffa851'),(-7.35,4.61,'ff8945'),
                  (-2.08,.047,'ffab4b'),(6.037,2.731,'ff6a99'),(.56,1.581,'56efec')]:
        fairy_ring(m,x,z,.846,c)
    for x,z,c in [(-6.37,5.88,'ff9954'),(6.399,6.21,'5be3d7'),(-4.74,7.72,'55effa'),(-1.23,7.442,'ffc552')]:
        fairy_ring(m,x,z,.621,c)
    for i in range(344):
        x,z=m.rand(-9.3,9.3),m.rand(3.21,9.11)
        if abs(x-trail(z))<1.23 or (-5.46<x<1.7 and 3.<z<5.13):continue
        sprig(m,x,z,m.rand(.067,.229) if z<7.18 else m.rand(.191,.511))
    for x,z in [(-5.33,7.64),(-2.06,8.71),(6.121,7.29),(-8.61,5.489),(8.21,5.361)]:
        fern(m,x,z,1.018,5)
    for i in range(184):
        x,z=m.rand(-10.9,10.9),m.rand(-7.2,7.39)
        if abs(x-trail(z))<1.24 or (abs(x)<5.5 and z>.27):continue
        y=floor_y(x,z)+m.rand(.219,.588)
        m.rod((x,floor_y(x,z)-.043,z),(x,y,z),.009,'457445',FERN,n=4)
        c=m.pick(['f1ae52','f4a299','edce99','c697ed'])
        for j in range(5):
            b=V((x,y,z))
            m.leaf(b,b+radial(j*tau/5)*.113+UP*.06,.044,c,FLOWER)


def seat(m):
    x,z=-3.282,3.896
    for j in range(5):
        board(m,x,.827,z+(j-2)*.217,3.15,.143,.212,m.pick(['99552e','b4723b','995631']),WOOD,.041)
    for s in (-1,1):
        for d in (-1,1):
            u=x+s*1.279
            v=z+.393*d
            path=[(u+.26*s,-.09,v+d*.14),(u+.056*s,.249,v),(u,.611,v),(u,.89,v),
                  (u+s*.138,1.141,v),(u+s*.374,1.225,v),(u+s*.417,1.056,v),(u+s*.322,.994,v)]
            coiled(m,path,[.189,.143,.106,.098,.085,.073,.062,.041],'754125',BARK,10)
        board(m,u,.718,z,.214,.16,1.031,'583222')
        board(m,u+.29*s,1.211,z,.203,.089,.971,'c08345')
    for k in range(2):
        coiled(m,[(x+1.565*cos(a*pi/24),.841+(.924-.166*k)*sin(a*pi/24)**.81,z-.522-.097*sin(a*pi/24)) for a in range(25)],
               .069,'7d4722',BARK,10)
    for j in range(13):
        u=j/6-1
        board(m,x+u*1.21,1.152-.13*u*u,z-.594,.164,.608-.28*u*u,.092,'b46a34')
        m.ball(x+u*1.21,1.319-.241*u*u,z-.532,.025,.025,.019,BRASS,METAL,6)
    for i in range(37):
        a=i*.086
        b=V((x+1.58*cos(a),.845+.929*sin(a)**.81,z-.482))
        q=b+V((.164*cos(i),.189*sin(i),.078))
        m.leaf(b,q,.067,'589c3f',FERN)
        if i%6==0:m.ball(*q,.041,.052,.041,'ffaf65',PEARL,6)


def spring_well(m):
    x,z=-.972,1.428
    def stone(a,v,w):
        w*=1.+.052*sin(3*a)+.024*cos(5*a)
        return x+w*cos(a),v+.021*cos(a*6),z-w*sin(a)*.723
    ring_mesh(m,[(-.18,.642),(.13,.973),(.37,.927),(.49,.817),(.49,.718),(.26,.606),(.17,0)],
              34,stone,'757364',STONE)
    m.lathe(x,.424,z,[(0,.707),(0,0)],'5797ad',RIPPLE,48)
    m.rows[-1][:,:,2]=z+(m.rows[-1][:,:,2]-z)*.72
    for i in range(7):
        a=i*2.42
        b=V((-.064,0,z-.232))
        q=b+radial(a)*m.rand(.22,.57)+UP*m.rand(.87,1.99)
        if i==0:q=V((-.176,2.174,z))
        mid=b.lerp(q,.47)+V((.16,.24,.128))
        coiled(m,[b,b.lerp(mid,.71),mid,mid.lerp(q,.47),q],.031,'598e43',FERN)
        v=(radial(a)*m.rand(.38,.846)+UP*.327) if i else V((-.866,-.093,0))
        u=v.cross(UP).normalized()
        w=.476 if i else .692
        def blade(t,k):
            return q+v*t+u*w*k*sin(t*pi)**.733+UP*(.26*sin(pi*t)-.128*abs(k)*sin(pi*t))
        for j in range(12):
            for sign in (-1,1):
                t=j/12
                m.quad(blade(t,0),blade(t,sign),blade(t+1/12,sign),blade(t+1/12,0),'549444',FERN,True)
        coiled(m,[blade(j/12,0) for j in range(13)],.013,'b1cf69',FERN,4)
    m.ball(-1.042,2.045,z,.066,.109,.066,'89eef3',DROP,10)


def compose(m):
    m.body=m.body[:0]
    m.glints=[]
    woodland(m)
    colony(m)
    seat(m)
    spring_well(m)
    for i in range(247):
        a=i*2.4
        r=m.rand(.7,14.2)
        q=V((r*cos(a),m.rand(.21,6.67),-2.64+r*sin(a)*.663))
        w=m.rand(.162,.62)
        m.glints.append((q,w,w,SPORE,'ffbf62' if i%4 else '55ffef'))
    for i in range(26):
        m.glints.append((V((2.244+.057*i,1.91,1.33)),.285,.285,SPARK,'ffbd51'))
    k=len(m.rows)
    for p,w,h,tag,dye in m.glints:
        label(m,*p,w,h,tag)
        # Billboards store their world anchor in the spare pivot channels.
        m.rows[-1][:,:,12:15]=p
        red,green,blue=color(dye)
        m.rows[-1][:,:,8:10]=[0 if red<.56 else 1 if green<.52 else 2,0]
    m.sheets=np.concatenate(m.rows[k:])
    del m.rows[k:]


def editable(scene,mesh,faces):
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    bearing=(faces[:,8]+16*faces[:,9]).astype(int)
    groups=np.zeros(len(tag),dtype=int)
    names={0:'Moss and plants',1:'Canopy left',2:'Canopy right',3:'Path',4:'Dew basin',
           5:'Runtime glow sprites',6:'Living bench',7:'Bank rocks',8:'Little lanterns',9:'Understory caps',
           50:'Spring mushroom'}
    groups[np.isin(tag,[WOOD,METAL,BARK])]=6
    groups[tag==PAD]=3
    groups[tag==STONE]=7
    groups[np.isin(tag,[DROP,RIPPLE])]=4
    groups[np.isin(tag,[BUD,STEM,PEARL,VINE])]=8
    groups[bearing==255]=9
    groups[(bearing==255)&(faces[:,0]<-4)&(faces[:,2]>-4.56)&(faces[:,2]<2.69)]=1
    groups[(bearing==255)&(faces[:,0]>3)&(faces[:,2]>-4.56)&(faces[:,2]<2.69)]=2
    far=np.isin(tag,[CAP,STEM,VEIL,GILLS,LIP]) & (bearing!=255) & (bearing!=224)
    groups[far]=100+bearing[far]
    groups[np.isin(tag,[SKYBOX,HALO,SPORE,SPARK,BLOOM])]=5
    groups[part==50]=50
    # In Cycles the glowing lamellae are a vertex-coloured light source.
    # Keep the mesh and its visibility masks identical to the game export.
    color=mesh.color_attributes['Albedo'].data
    rgb=np.empty((len(groups),3,4),'f4')
    color.foreach_get('color',rgb.ravel())
    for group_id,dye in [(1,(1.,.433,.094)),(2,(1.,.189,.366)),(50,(1.,.297,.106))]:
        rgb[(groups==group_id)&np.isin(tag,[GILLS,LIP]),:,:3]=dye
    distant=(groups>=100)&np.isin(tag,[GILLS,LIP,STEM])
    rgb[distant,:,:3]*=[.108,.189,.317]
    color.foreach_set('color',rgb.ravel())
    split_objects(scene,mesh,tag,groups,names,{50:(2.244,-1.33,0)},'Grove')


def preview_materials(scene,models):
    import bpy
    from .preview import pack_scans
    pack_scans(models,'Grove',{MOSS:4,PAD:2,STONE:2,WOOD:0,BARK:10})
    for t,s in [(GILLS,.78),(LIP,.744),(BUD,.881),(PEARL,5.4),(SCALES,.39),(RIPPLE,.43)]:
        mat=bpy.data.materials[f'Grove finish {t}']
        shader=mat.node_tree.nodes.get('Principled BSDF').inputs
        color=next(n for n in mat.node_tree.nodes if n.type=='VERTEX_COLOR')
        mat.node_tree.links.new(color.outputs[0],shader['Emission Color'])
        shader['Emission Strength'].default_value=s
    # Use the same 84 radial folds as the WebGL material.
    mat=bpy.data.materials[f'Grove finish {GILLS}']
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    coord=nodes.new('ShaderNodeTexCoord')
    coord.location=(-1121,-169)
    uv=nodes.new('ShaderNodeSeparateXYZ')
    uv.location=(-933,-169)
    link(coord.outputs['UV'],uv.inputs[0])
    def math_node(x,y,op,a,b=0):
        node=nodes.new('ShaderNodeMath')
        node.location=(x,y)
        node.operation=op
        link(a,node.inputs[0])
        node.inputs[1].default_value=b
        return node.outputs[0]
    angle=math_node(-743,-100,'MULTIPLY',uv.outputs[0],84*tau)
    wave=math_node(-546,-100,'COSINE',angle)
    ribs=math_node(-351,-100,'MULTIPLY',wave,.39)
    strength=math_node(-143,-100,'ADD',ribs,.568)
    output=nodes.get('Principled BSDF')
    output.location=(361,111)
    nodes.get('Material Output').location=(673,111)
    link(strength,output.inputs['Emission Strength'])
    for t in (CAP,STEM,VEIL):
        mat=bpy.data.materials[f'Grove finish {t}']
        nodes=mat.node_tree.nodes
        link=mat.node_tree.links.new
        output=nodes.get('Principled BSDF')
        output.inputs['Roughness'].default_value=.317 if t==CAP else .598
        output.inputs['Subsurface Weight'].default_value=.067
        attr=next(n for n in nodes if n.type=='VERTEX_COLOR')
        attr.location=(-502,168)
        texture=nodes.new('ShaderNodeTexNoise')
        texture.location=(-541,-115)
        texture.inputs['Scale'].default_value=18.3
        texture.inputs['Detail'].default_value=4.6
        coords=nodes.new('ShaderNodeTexCoord')
        coords.location=(-947,-121)
        scale=nodes.new('ShaderNodeVectorMath')
        scale.operation='MULTIPLY'
        scale.location=(-761,-121)
        scale.inputs[1].default_value=(.57,.57,.491) if t==CAP else (.81,.81,.082)
        link(coords.outputs['Object'],scale.inputs[0])
        link(scale.outputs[0],texture.inputs['Vector'])
        pigment=nodes.new('ShaderNodeMixRGB')
        pigment.location=(-262,191)
        pigment.blend_type='MULTIPLY'
        pigment.inputs[0].default_value=.851
        link(attr.outputs[0],pigment.inputs[1])
        link(texture.outputs[0],pigment.inputs[2])
        link(pigment.outputs[0],output.inputs['Base Color'])
        relief=nodes.new('ShaderNodeBump')
        relief.location=(-244,-134)
        relief.inputs['Strength'].default_value=.273
        relief.inputs['Distance'].default_value=.016
        link(texture.outputs[0],relief.inputs['Height'])
        link(relief.outputs[0],output.inputs['Normal'])
    # A low-density volume separates the background fruiting bodies in Cycles.
    bpy.ops.mesh.primitive_cube_add(size=2,location=(0,0,8))
    air=bpy.context.object
    air.name='Cool forest mist'
    air.scale=(31,31,16)
    air.display_type='WIRE'
    fog=bpy.data.materials.new('Spore haze')
    fog.use_nodes=True
    air.data.materials.append(fog)
    nodes=fog.node_tree.nodes
    nodes.remove(nodes.get('Principled BSDF'))
    volume=nodes.new('ShaderNodeVolumeScatter')
    volume.inputs['Color'].default_value=(.296,.687,.926,1.)
    volume.inputs['Density'].default_value=.02
    fog.node_tree.links.new(volume.outputs[0],nodes.get('Material Output').inputs['Volume'])
    scene.world=bpy.data.worlds.new('Twilight')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.046,.126,.217,1)
    sun=next(o for o in scene.objects if o.type=='LIGHT')
    sun.data.energy=.941
    sun.data.color=(.553,.766,1.)
    sun.data.angle=.27
    for x,y,z,c,e in [(-7.65,4.81,-.54,(1,.364,.121),381),(7.44,5.14,-.811,(1,.23,.379),398),
                      (-1.43,2.96,1.51,(.14,.791,1.),71),(2.292,1.24,1.57,(1,.453,.154),48)]:
        lamp=bpy.data.lights.new('Mycelium','POINT')
        lamp.energy=e
        lamp.color=c
        lamp.shadow_soft_size=.624
        obj=bpy.data.objects.new('Mycelium',lamp)
        obj.location=(x,-z,y)
        scene.collection.objects.link(obj)
    scene.camera.location=(.67,-20.54,5.63)
    scene.camera.rotation_euler=(V((0,1.6,3.81))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=27.08
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'
