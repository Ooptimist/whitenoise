"""Open-air mountain bath. Metres, Y up, waterline at .024."""
from .model import *
from .props import board
from .pond import sheet

GROUND, _, ROCK, GRANITE, KAWARA, PAPER, NOREN, COPPER, BAMBOO, GLAZE = range(78,88)
CEDAR, RED, GREEN, FERN, FLOW, SPRAY, STEAM, COAL, TEA, PETAL = range(88,98)
V = Vector
UP = V((0,1,0))
DARK, POST, WOODEN, PINEWOOD = '39221b','653724','995234','d59858'
GILT, GOLD, SHADOW, TILE = 'b78949','f2b957','191819','3b444c'
WET, JADE, CREAM, MOSS = '43484a','60c0ae','fdf1d3','617434'


def radial(a):
    return V((cos(a),0,-sin(a)))


def line(m,pts,r,dye,tag=WOOD,n=6):
    for a,b in zip(pts,pts[1:]):
        m.rod(a,b,r,dye,tag,n=n)


def grid(m,nu,nv,point,dye,tag,both=False):
    v,uv,f=[],[],[]
    for j in range(nv+1):
        for i in range(nu+1):
            u,t=i/nu,j/nv
            k=len(v)
            v.append(point(u,t))
            uv.append((u,t))
            if i*j:f.extend([(k-nu-2,k-nu-1,k),(k-nu-2,k,k-1)])
    (sheet if both else m.mesh)(m,v,f,dye,tag,uv)


def rotate(m,start,x,z,yaw):
    for a in m.rows[start:]:
        u,v=a[:,:,0].copy(),a[:,:,2].copy()
        a[:,:,0]=x+u*cos(yaw)+v*sin(yaw)
        a[:,:,2]=z+v*cos(yaw)-u*sin(yaw)


def boulder(m,x,z,w,h,d,a=0,y=0,dye=None,kind=ROCK,n=12):
    # A leaning crown and common fracture directions across the five courses.
    v,f=[],[]
    roll,pitch=m.rand(-.23,.23),m.rand(-.16,.16)
    r=[m.rand(.86,1.16) for _ in range(n)]
    skew=m.rand(-.21,.21)
    for j,(height,radius) in enumerate([(-.54,.75),(.08,1.),(.59,.936),(.91,.708),(1.,.43)]):
        for i in range(n):
            b=tau*i/n
            q=r[i]*radius*m.rand(.959,1.05)
            tx=q*cos(b)/max(.1,abs(cos(b)))**.32
            tz=-q*sin(b)/max(.1,abs(sin(b)))**.32
            u=w*(tx+height*skew)
            t=d*tz
            v.append((x+u*cos(a)+t*sin(a),y+h*(height+roll*tx+pitch*tz+m.rand(-.05,.05)),z+t*cos(a)-u*sin(a)))
            if j:
                l=j*n+i
                k=j*n+(i+1)%n
                f.extend([(l-n,k-n,k),(l-n,k,l)])
    f.extend((4*n,4*n+i,4*n+i+1) for i in range(1,n-1))
    m.mesh(v,f,dye or m.pick(['706961','777469','474c4b','6a6862','5d5e58','777674']),kind)
    if y<=.01:m.feet.append((x,z,w,d))


def rim(a):
    b=1.+.056*sin(3*a+.52)+.039*cos(5*a)+.032*sin(8*a+.71)
    return -1.32+7.56*cos(a)*b,-.54-5.96*sin(a)*b


def pool(m):
    n=120
    # Leave generous overlap below the stones. Vertex U controls the shallow shelf.
    pts=[(-1.32,.024,-.54)]
    for i in range(n):
        x,z=rim(i*tau/n)
        pts.append((x+.21*cos(i*tau/n),.024,z-.21*sin(i*tau/n)))
    m.mesh(pts,[(0,i+1,(i+1)%n+1) for i in range(n)],JADE,WATER,[(0,0)]+[(1,0)]*n)
    for i in range(38):
        a=i*tau/38
        x,z=rim(a)
        # Low, wide ledges at the two bathing steps.
        if i in (24,25,32,33):
            boulder(m,x,z,1.064,.141,.931,-a+pi/2,dye='918a77',kind=GRANITE)
            continue
        deep=sin(a)>.12
        h=m.rand(.59,1.48) if deep else m.rand(.239,.708)
        if i in (11,15,16):h*=1.13
        if x>3.75 and z< -2.16:h*=.34
        if i in (16,17,18,19,20,21,1,2):h*=.58
        boulder(m,x,z,m.rand(.857,1.34),h,m.rand(.724,1.156),a-pi/2)
        if i%3:
            boulder(m,x+1.034*cos(a),z-1.034*sin(a),m.rand(.35,.924),h*.73,.687,a-pi/2,n=9)
        if i%2:
            boulder(m,x-.659*cos(a),z+.659*sin(a),.614,.236,.371,a-pi/2,dye='484849',kind=GRANITE,n=8)
    # Slatted floating hinoki tray, ceramic tokkuri and two matching cups.
    x,z=-.922,1.158
    start=len(m.rows)
    board(m,x,.059,z,1.846,.134,1.303,WOODEN,WOOD,.036,.113)
    for j in range(6):
        board(m,x,.146,z-.489+j*.196,1.738,.062,.187,PINEWOOD,WOOD,.008)
    for s in (-1,1):
        board(m,x,.204,z+.617*s,1.84,.148,.071,WOODEN)
        board(m,x+s*.89,.204,z,.071,.148,1.205,WOODEN)
    m.lathe(x-.326,.174,z-.093,[(0,.147),(.048,.152),(.132,.217),(.311,.195),
        (.456,.14),(.536,.087),(.657,.083),(.691,.114),(.744,.094),(.732,.058),(.57,.051)],CREAM,GLAZE,24)
    for a,b in ((.223,.183),(.473,-.196)):
        m.lathe(x+a,.173,z+b,[(0,.087),(.045,.093),(.073,.124),(.209,.144),(.216,.113),(.083,.08)],CREAM,GLAZE,20)
        m.rod((x+a,.311,z+b),(x+a,.342,z+b),.108,'d58939',GLAZE,n=18)
    rotate(m,start,0,0,.127)
    for row in m.rows[start:]:
        row[:,:,11]=42
    for i in range(16):
        a=i*2.4
        x,z=rim(a)
        r=m.rand(.39,.788)
        maple_leaf(m,-1.32+(x+1.32)*r,.033,-.54+(z+.54)*r,m.rand(.072,.134),a,True)


def maple_leaf(m,x,y,z,r,a,floating=False):
    pts=[V((x,y,z))]
    for i in range(14):
        t=(i-6)*.399
        pts.append(pts[0]+radial(t+a)*r*(.34 if i%2 else 1.-abs(t)*.156)+UP*(.004+.008*sin(t)))
    m.mesh(pts,[(0,i,i+1) for i in range(1,14)],m.pick(['c63f15','ec8122','eeb434','c44412']),PETAL if floating else PAINT)
    if floating:m.rows[-1][:,:,6]=a


def inlet(m):
    # Bamboo aqueduct, dark bore and a tapered free jet following a parabola.
    for x in (-9.94,-8.24):
        m.rod((x,-.29,-2.61),(x,2.093,-2.61),.139,'95824b',BAMBOO,n=14)
        for y in (1.29,1.358,1.42):
            m.rod((x,y,-2.61),(x,y+.048,-2.61),.171,'5a4327',WOOD,n=12)
    p=V((-10.18,1.89,-2.377))
    end=V((-6.683,1.554,-2.377))
    axis=(end-p).normalized()
    m.rod(p,end,.253,'b5984f',BAMBOO,.219,24)
    for t in (.088,.12,.426,.695,.937):
        q=p.lerp(end,t)
        m.rod(q,q+axis*.064,.269-.035*t,'77632e',BAMBOO,n=20)
    m.rod(end,end+axis*.009,.165,'32291a',WOOD,n=24)
    def flow(u,t):
        b=t*tau
        rad=.136-.067*u+.018*sin(7*b+19*u)
        return end+V((1.073*u+.017+rad*cos(b)*u,-.049-1.54*u*u+rad*cos(b)*(1.-u),rad*sin(b)))
    grid(m,32,14,flow,'b4eee6',FLOW,True)
    for j in range(43):
        d=radial(j*2.4)*m.rand(.071,.44)
        r=m.rand(.017,.054)
        m.ball(-5.593+d.x,.071,-2.377+d.z,r,r*1.37,r,'dcf5e5',SPRAY,6)
        m.rows[-1][:,:,6]=j*.618%1
    # Separate translucent plumes, billboarded around their own feet.
    for x,y,z,w,h in [(-5.213,0,-1.84,4.24,2.819),(-2.47,0,-3.686,6.4,3.226),(1.949,0,-2.917,5.85,2.814),
                       (3.152,0,.661,4.22,1.666),(-4.016,0,1.51,4.76,1.404),(-.84,0,-.22,6.31,1.959),
                       (9.171,1.652,2.16,1.127,1.178)]:
        m.quad((x-w/2,y+.04,z),(x+w/2,y+.04,z),(x+w/2,y+h,z),(x-w/2,y+h,z),'ffffef',STEAM)
        m.rows[-1][:,:,12:15]=[x,y,z]


def paper_lamp(m,x,y,z):
    m.rod((x,y+.503,z),(x,3.718,z),.023,DARK)
    m.lathe(x,y,z,[(-.526,.166),(-.491,.239),(-.37,.302),(0,.35),(.347,.302),(.477,.24),(.503,.203)],'ffdba2',LIGHT,24)
    for i in (-1,1):
        m.rod((x,y+i*.498-.058,z),(x,y+i*.498+.058,z),.215,DARK,WOOD,n=16)
    for i in range(-5,6):
        r=.356-.105*(i/5)**2
        m.rod((x,y+i*.087,z),(x,y+i*.087+.014,z),r,'af5724',WOOD,n=18)


def screen(m,x,z,a,w,count):
    start=len(m.rows)
    m.box(0,2.168,0,w,3.214,.12,POST,WOOD)
    for i in range(count):
        step=w/count
        c=step*(i+.5)-w*.5
        m.box(c,2.306,.072,step-.092,2.36,.047,'ffcf88',PAPER)
        for j in range(5):
            m.box(c+(j-2)*step*.241,2.278,.12,.067 if j%4==0 else .031,2.83,.056,DARK,WOOD)
        for j in range(8):
            m.box(c,1.157+.327*j,.11,step,.041,.077,DARK,WOOD)
        for j in range(6):
            m.box(c+(j-2.5)*step/6,.882,.112,step/6-.012,.456,.067,WOODEN,WOOD)
    for h in (.617,1.129,3.483,3.729):
        m.box(0,h,.148,w+.092,.109,.151,POST,WOOD)
    rotate(m,start,x,z,a)


def ryokan(m):
    x,z=8.394,-6.984
    m.feet.extend([(x,z,5.169,4.531),(x,-1.953,2.281,.762)])
    board(m,x,.142,z,8.524,.71,6.19,'494443',GRANITE,.059)
    board(m,x,.464,z+.183,9.615,.168,7.484,DARK)
    for j in range(24):
        board(m,x,.566,z+3.822-.313*j,9.591,.101,.304,m.pick([WOODEN,'af6b42','b6704a']),WOOD,.011)
    for i in (-1,1):
        screen(m,x,z+2.65*i,0 if i==1 else pi,7.955,6)
        screen(m,x+3.971*i,z,pi*.5*i,5.317,4)
        for u in (-4.587,-1.286,1.286,4.587):
            a=x+u
            b=z+3.508*i
            m.box(a,2.055,b,.209,3.811,.221,POST,WOOD)
            for h,w in ((.32,.379),(.723,.281),(3.599,.344),(3.751,.476)):
                board(m,a,h,b,w,.189,w,SHADOW if h<1 else WOODEN)
            if abs(u)>4:
                board(m,a,.143,b,.494,.38,.494,'69645a',GRANITE)
                for j in (-1,1):
                    m.rod((a,3.036,b),(a+j*.708,3.75,b),.075,POST,WOOD,n=8)
        for h in (3.803,3.966):
            board(m,x,h,z+3.57*i,10.118,.184,.286,DARK if h>3.9 else POST)
        for j in range(3):
            board(m,x,.086+.19*j,z+i*(5.086-.49*j),3.72,.188,.514,WOODEN,WOOD)
        for j in (-1,1):
            for h in (.98,1.443):
                board(m,x+j*3.367,h,z+3.723*i,2.607,.087,.124,POST)
            for k in range(9):
                m.box(x+j*(2.156+.292*k),.988,z+3.723*i,.068,.891,.073,POST,WOOD)
        for u in range(-15,16):
            m.box(x+u*.326,3.62,z+i*3.53,.082,.162,.658,WOODEN,WOOD)
    for i in (-1,1):
        paper_lamp(m,x+i*3.79,2.881,-3.07)
    m.rod((x-1.607,3.469,-3.256),(x+1.607,3.469,-3.256),.048,PINEWOOD,WOOD)
    for k in (-1,0,1):
        def curtain(u,t):
            a=k+u-.5
            return (x+k*.834+(u-.5)*.807,3.502-1.398*t+.087*sin(a*4.7)*t,
                    -3.256+.051*sin(a*12.)+t*.083)
        start=len(m.rows)
        grid(m,14,6,curtain,'164455',NOREN,True)
        m.rows[start][:,:,6]=(m.rows[start][:,:,6]+k+1)/3
    # Hipped tiled roof, flared eaves, ridge caps and exposed rafters.
    m.box(x,4.012,z,10.189,.196,7.872,DARK,WOOD)
    for i in range(4):
        a=pi/2*i
        length,span,tip=(5.686,4.561,2.487) if i%2==0 else (4.561,5.686,0)
        def roof(u,t):
            b=(2*u-1)*(length*(1.-t)+tip*t)
            y=4.09+1.364*t+1.063*t*t+.504*(1-t)*abs(u*2-1)**4
            return V((b,y,span*(1-t)+(2.487*t if i%2 else 0)))
        start=len(m.rows)
        grid(m,24,12,roof,TILE,KAWARA,True)
        count=42 if i%2==0 else 34
        for j in range(count+1):
            line(m,[roof(j/count,t/8) for t in range(9)],.061,'53606a',KAWARA,6)
            p=roof(j/count,0)
            m.rod(p-V((0,0,.088)),p+V((0,0,.119)),.097,TILE,KAWARA,n=10)
        for j in range(12):
            line(m,[roof(t/16,j/12)-UP*.019 for t in range(17)],.042,'273239',KAWARA,5)
        for shift,dye in [(.138,DARK),(.242,WOODEN)]:
            line(m,[roof(t/24,0)-UP*shift for t in range(25)],.092,dye,WOOD)
        line(m,[roof(0,t/12)+UP*.073 for t in range(13)],.153,TILE,KAWARA,10)
        rotate(m,start,x,z,a)
    board(m,x,6.638,z,5.523,.272,.418,TILE,KAWARA)
    m.rod((x-2.926,6.863,z),(x+2.926,6.863,z),.147,TILE,KAWARA,n=12)


def toro(m,x,z,h):
    def section(points,dye,kind=GRANITE,n=8):
        m.lathe(x,0,z,[(u*h,v*h) for u,v in points],dye,kind,n)
    section([(-.08,.265),(.112,.26),(.148,.192),(.214,.142),(.281,.113),(.392,.132),(.428,.208),(.475,.28),(.514,.28),(.541,.214),(.541,0)],'8a8877')
    section([(.54,.156),(.769,.156)],'ffcd73',LIGHT)
    for i in range(6):
        q=V((x,0,z))+radial(i*tau/6)*.166*h
        m.rod(q+UP*.532*h,q+UP*.786*h,h*.029,'565349',GRANITE,n=6)
    section([(.736,0),(.736,.217),(.785,.393),(.822,.409),(.828,.334),(.911,.158),(.946,.11),(.95,.051)],'6d7166',GRANITE,6)
    section([(.948,.065),(.995,.098),(1.047,.089),(1.138,0)],'85816e',GRANITE,12)
    m.feet.append((x,z,h*.31,h*.31))


def facilities(m):
    for x,z,h in [(-9.931,1.18,2.527),(5.63,-1.879,2.407),(-3.988,-7.528,2.791),(11.839,4.364,1.834)]:
        toro(m,x,z,h)
    # Cedar soaking bucket with discrete staves, hoops and rolled cloth.
    x,z=7.796,4.621
    m.lathe(x,-.006,z,[(0,.454),(.858,.561),(.863,.506),(.176,.43),(.176,0)],WOODEN,WOOD,24)
    for j in range(24):
        d=radial(j*tau/24)
        m.rod(V((x,.037,z))+d*.452,V((x,.853,z))+d*.555,.014,POST,WOOD,n=4)
    for h,r in [(.136,.478),(.655,.552)]:
        m.lathe(x,h,z,[(0,r),(.079,r+.009)],GILT,COPPER,24)
    m.rod((x,.569,z),(x,.596,z),.485,'547771',GLAZE,n=24)
    m.feet.append((x,z,.614,.614))
    for i in (-1,1):
        board(m,8.14+i*1.584,.277,6.818,.217,.612,1.108,POST)
    for j in range(4):
        board(m,8.14,.64,6.334+.321*j,4.578,.142,.313,WOODEN)
    m.feet.append((8.14,6.818,2.431,.797))
    for side in (-1,1):
        m.feet.append((8.14+side*1.584,6.818,.304,.672))
    for j in range(3):
        board(m,9.14+j*.038,.792+j*.139,6.874,1.312,.154,.879,CREAM if j!=1 else '4f888a',CLOTH,.056,.11)
    for i in (-1,1):
        x=-9.387+i*1.157
        m.feet.append((x,5.642,.414,.626))
        board(m,x,.073,5.642,.459,.184,.895,DARK)
        m.rod((x,.086,5.642),(x,1.766,5.642),.073,WOODEN,WOOD)
    m.rod((-10.79,1.647,5.642),(-7.976,1.647,5.642),.077,PINEWOOD,WOOD)
    for x,col in [(-9.897,'ece0c6'),(-8.891,'527e84')]:
        def towel(u,t):
            return (x+.842*(u-.5),1.754-2.334*abs(t-.5)+.036*sin(u*10.27),
                    5.642+.137*np.tanh(19*(t-.5))+.047*sin(16.6*u))
        grid(m,13,16,towel,col,CLOTH,True)
    # Hibachi and cast-iron tetsubin rest on a trivet.
    x,z=9.171,2.16
    m.feet.append((x,z,.974,.974))
    m.lathe(x,-.039,z,[(0,.67),(.174,.609),(.239,.783),(.586,.758),(.709,.836),
        (.778,.852),(.778,.674),(.579,.581),(.579,0)],'65554b',GRANITE,12)
    for i in range(24):
        p=V((x,.611,z))+radial(i*2.4)*m.rand(.13,.561)
        m.ball(*p,.127,.144,.115,m.pick(['e2490d','ffd256','5d231a']),COAL,6)
    for i in range(3):
        p=V((x,.58,z))+radial(i*tau/3)*.342
        m.rod(p,p+UP*.415,.047,IRON,METAL,n=6)
    m.lathe(x,.916,z,[(0,.24),(.092,.419),(.246,.494),(.387,.484),(.531,.363),(.559,.257),
        (.602,.312),(.652,.208),(.688,.051),(.729,.071),(.77,.025)],'383432',METAL,32)
    line(m,[V((x+.419*cos(i*pi/17),1.308+.756*sin(i*pi/17),z)) for i in range(18)],.041,SHADOW,METAL)
    m.rod((x-.306,1.124,z),(x-.782,1.573,z),.157,IRON,METAL,.076,12)


def foliage(m,p,axis,w,kind,dye,slant):
    # Folded sprays with cut silhouettes. Alternate pairs grow from a shared stem.
    width=w*(axis.cross(UP).normalized()*cos(slant)+UP*sin(slant))
    v=[p,p+axis] if kind==FERN else []
    faces=[]
    count=7 if kind==FERN else 5 if kind==CEDAR else 4
    for j in range(count):
        t=j/count
        root=p+t*axis+UP*(w*.082*sin(t*pi))
        r=(1-.57*t)*(.37 if kind==CEDAR else .43)
        for side in (-1,1):
            i=len(v)
            tip=root+axis*(.24-.08*t)+width*r*side-UP*(.11*w if kind==CEDAR else .022)
            v.extend((root,tip,root+axis*(1.21/count)+width*.038*side))
            faces.append((i,i+1,i+2))
            if kind!=FERN:
                v.append(tip+axis*.104+UP*.037)
                faces.append((i+2,i+1,i+3))
    if kind==FERN:
        v.append(p+width*.034)
        faces.append((0,1,len(v)-1))
    colour={RED:'ae3820',GREEN:'619231',FERN:'618735',CEDAR:'22503e'}[kind]
    m.mesh(v,faces+[(c,b,a) for a,b,c in faces],colour,kind)
    m.rows[-1][:,:,12:15]*=np.array([int(dye[i:i+2],16)/165 for i in (0,2,4)])


def tree_sector(m,start,x,z):
    # A complete tree is cut away as a single unit when it obscures the bath.
    sector=round(np.arctan2(x,z+1.6)*256/tau)%256
    for row in m.rows[start:]:
        row[:,:,11]=100+sector


def maple(m,x,z,h,lean,dye):
    first=len(m.rows)
    base=V((x,-.283,z))
    def stem(t):
        return base+V((lean*t+.37*sin(5*t),h*t,.356*sin(t*8.14)))
    for j in range(10):
        m.rod(stem(j/10),stem((j+1)/10),.36-.029*j,'42322a',BARK,.338-.029*j,10)
    for j in range(13):
        t=.242+j*.055
        p=stem(t)
        a=j*2.4
        mid=p+radial(a)*(1.6-t)+UP*m.rand(.521,1.27)
        b=mid+radial(a+.309)*m.rand(.379,1.41)+UP*m.rand(.244,1.127)
        m.rod(p,mid,.166*(1-t)+.033,DARK,BARK,.098)
        m.rod(mid,b,.103,DARK,BARK,.043)
        for k in range(6):
            angle=a+m.rand(-1.653,1.653)
            start=mid.lerp(b,k/5)
            tip=start+radial(angle)*m.rand(.488,1.19)+UP*m.rand(.12,.77)
            m.rod(start,tip,.044,DARK,BARK,.017,5)
            for l in (-1,0,1):
                axis=radial(angle+l*.991)*m.rand(1.021,1.679)+UP*m.rand(-.657,.727)
                foliage(m,tip,axis,m.rand(1.,1.817),dye,m.pick(['d59662','fed288','c98954','ffd894']) if dye==RED else 'bac886',m.rand(-1.14,1.14))


    tree_sector(m,first,x,z)


def cedar(m,x,z,h):
    first=len(m.rows)
    m.rod((x,-.48,z),(x,h,z),h*.029,'513f34',BARK,.028,8)
    for j in range(58):
        t=.122+.857*j/58
        axis=radial(j*2.4)*(.551+h*.342*(1.-t)**.726)*m.rand(.738,1.219)
        p=V((x,h*t,z))
        foliage(m,p,axis+UP*(t-.663),axis.length*.968+.59,CEDAR,
                m.pick(['5a8381','8aada3','749774','7ca394']),m.rand(-1.32,1.32))


    for j in range(8):
        foliage(m,V((x,h-.951,z)),radial(j*2.4)*.387+UP*1.416,.82,CEDAR,'7b9a86',.37)
    tree_sector(m,first,x,z)


def garden(m):
    # Offset tree lines leave an uninterrupted view into the misty pass.
    for i in range(31):
        a=tau*i/31
        x,z=18.62*cos(a),-17.87*sin(a)
        if z<0 and -9<x<5:continue
        cedar(m,x+m.rand(-1.,1.),z+m.rand(-1.,1.),m.rand(6.74,13.72))
    for x,z,h in [(-10.6,-11.78,9.7),(-7.76,-12.95,6.151),(3.771,-13.74,8.81),
                  (1.64,-14.47,5.415),(13.67,-5.61,11.1)]:
        cedar(m,x,z,h)
    for x,z,h,lean,dye in [(-11.98,-3.87,7.524,1.995,RED),(14.74,-1.489,6.28,-.194,GREEN),
        (-14.44,4.601,5.71,-.97,GREEN),(2.641,-9.966,4.696,-1.122,RED),
        (13.713,-11.361,8.116,-.651,RED),(-7.38,15.187,7.6,-1.4,RED)]:
        maple(m,x,z,h,lean,dye)
    # Low bamboo screen with paired bindings, still lets the valley show.
    for j in range(46):
        x=-11.54+j*.315
        high=1.41+.081*sin(j*2.427)
        m.rod((x,-.39,-8.741),(x,high,-8.741),.145,m.pick(['aa8a54','876a3d','967946']),BAMBOO,n=9)
        if j%9==0:
            m.rod((x,-.134,-8.47),(x,1.768,-8.47),.162,POST,WOOD)
            for h in (.461,1.191,1.636):
                m.rod((x,h,-8.47),(x,h+.092,-8.47),.183,SHADOW,WOOD)
    for h in (.482,1.24):
        m.rod((-11.891,h,-8.568),(2.919,h,-8.568),.099,'d1aa68',BAMBOO)
    for j in range(178):
        a=j*2.4
        x,z=(14.76+m.rand(-1.19,1.67))*cos(a),(12.34+m.rand(-1.487,1.741))*sin(a)
        if j<43:x,z=m.rand(-11.25,2.55),m.rand(-8.21,-7.43)
        # Clear the walkable forecourt, the foot of the veranda and rear stairs.
        if z>6.:z+=2.157
        if abs(x)<10.77 and z>5.71:z=max(z,12.56)
        if 2.7<x<13.73 and -13.12<z< -1.8:z=-14.17
        if j%3==0:
            height=m.rand(.624,1.682)
            if j<43:height*=.524
            if z>5.:height*=.291
            boulder(m,x,z,m.rand(.737,1.391),height,.88,a,n=8)
        for i in range(6):
            p=V((x+m.rand(-.672,.672),-.106,z+m.rand(-.497,.497)))
            axis=radial(i*2.4)*m.rand(.395,1.527)+UP*m.rand(.61,1.55)
            foliage(m,p,axis,axis.length*.754,FERN if i%2 else GREEN,
                    m.pick(['818e4d','a7bf74','90ab72','769957']),m.rand(-1.,1.))
    for i in range(50):
        a=i*tau/50
        if sin(a)<-.398:continue
        x,z=rim(a)
        p=V((x,0,z))+radial(a)*1.092
        for j in range(5):
            axis=radial(a+1.4*j)*m.rand(.337,.961)+UP*m.rand(.309,.957)
            # Keep the landing and the first step clear of the taller ferns.
            if p.x>4.6 and p.z<-.76:continue
            foliage(m,p,axis,axis.length*.686,FERN,'c9d997',m.rand(-1.31,1.31))
    for j in range(136):
        x,z=m.rand(-12.172,12.115),m.rand(-8.54,10.376)
        if ((x+1.32)/8.64)**2+((z+.54)/6.8)**2>1:
            maple_leaf(m,x,.012,z,m.rand(.076,.183),j*2.4)


def terrace(m):
    # Continuous timber boards across the level apron, set below the waterline.
    # The edge bevels are real faces. UV.x holds the same contact field as the bank.
    starts=[]
    row_width=.43
    for lane in range(44):
        z=-8.74+lane*row_width
        x=-12.81
        while x<12.79:
            end=min(x+(4.92 if x> -12.81 else (1.821,4.91,3.42)[lane%3]),12.81)
            profile=[(.004,-.042),(.004,.001),(.013,.009),(row_width-.013,.009),
                     (row_width-.004,.001),(row_width-.004,-.042)]
            # Subdivide along the board only for soft occlusion below stones.
            steps=max(1,round((end-x)/.28))
            v=[];idx=[]
            for j in range(steps+1):
                for i,(dz,h) in enumerate(profile):
                    k=len(v)
                    v.append((x+.004+(end-x-.008)*j/steps,h,z+dz))
                    if i*j:idx.extend([(k-7,k-6,k),(k-7,k,k-1)])
            m.mesh(v,idx,m.pick(['bb8b60','c3936d','b98661','c59469','bd895e']),98)
            starts.append(m.rows.pop())
            x=end
    deck=np.concatenate(starts)
    x,z=deck[:,:,0],deck[:,:,2]
    shade=np.ones_like(x)
    for a,b,w,d in m.feet:
        if d>0 and w>0:
            shade*=1.-.62*np.exp(-((x-a)/w)**2-((z-b)/d)**2)
    deck[:,:,6]=shade
    m.rows.append(deck)



def terrain(m):
    axis=np.r_[np.linspace(-30,-13,21)[:-1],np.linspace(-13,13,143),np.linspace(13,30,21)[1:]]
    x,z=np.meshgrid(axis,axis)
    verge=np.clip(np.maximum(abs(x)-12.922,abs(z)-10.634)/10,0,1)
    y=verge**2*(1.76+1.11*np.sin(x*.486+z*.263)+.783*np.cos(z*.834))
    shade=np.ones_like(x)
    for a,b,w,d in m.feet:
        shade*=1.-.719*np.exp(-((x-a)/w)**2-((z-b)/d)**2)
    v=np.stack([x,y,z],axis=-1).reshape(-1,3)
    n=x.shape[1]
    idx=np.arange(x.size).reshape(x.shape)[:-1,:-1].ravel()[:,None]
    m.mesh(v,(idx+[0,n,n+1,0,n+1,1]).reshape(-1,3),WET,GROUND,np.stack([shade,verge],axis=-1).reshape(-1,2))



def compose(m):
    m.body=m.body[:0]
    m.feet=[]
    pool(m)
    inlet(m)
    ryokan(m)
    facilities(m)
    garden(m)
    terrain(m)
    terrace(m)
    m.sheets=np.concatenate([a for a in m.rows if a[0,0,10]==STEAM])
    m.rows=[a for a in m.rows if a[0,0,10]!=STEAM]
