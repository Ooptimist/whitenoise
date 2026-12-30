"""Build Forest Camp in Blender. Use -- --photo for the scan-based forest."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_scenery import *

# Non-wood colours, illuminated glass, stream and drifting coals.
CANVAS, BULB, STREAM, SPARK = 20,22,30,31
sides=(-1,1)
metal,cord,cream,coal='283335','ddbc83','f2d99a','362920'
fz=2.22
def line(points,r,c,kind=CANVAS,n=5):
    for a,b in zip(points,points[1:]):
        rod(a,b,r,c,kind,n=n)

def log(a,b,r,c='673e27'):
    a,b=V(a),V(b)
    along=(b-a).normalized()
    rod(a,b,r,c,BARK if PHOTO else WOOD,r*.962,13)
    for p,d in ((a,-along),(b,along)):
        for k,(rad,col) in enumerate(((.88,'d49d59'),(.63,'a5723e'),(.564,'ce975a'),(.24,'b5804d'))):
            rod(p+d*(.005*k),p+d*(.005*k+.005),r*rad,col,CANVAS,n=13)

def lamp(x,y,z,r=.152):
    def at(k):return (x,y+r*k,z)
    for lo,hi,rad,tip,col,kind in ((0,.52,1.,.92,metal,CANVAS),(.52,.68,1,.74,'b28543',CANVAS),
            (.68,2.16,.77,.645,'ffda81',BULB),(2.16,2.44,1.14,.635,metal,CANVAS),
            (2.44,2.79,.64,.47,metal,CANVAS),(2.79,2.94,.7,.66,'c6a163',CANVAS)):
        rod(at(lo),at(hi),r*rad,col,kind,r*tip,14)
    for a in sides:
        rod((x+a*r*.89,y+r*.49,z),(x+a*r*.89,y+r*2.33,z),r*.103,metal,CANVAS)
    line([(x+r*cos(t*pi/12),y+r*(2.27+1.57*sin(t*pi/12)),z) for t in range(13)],.012,metal)

def tent(x,z,yaw,color,lining):
    # Local frame pitched toward the fire. The cloth sags between tension points.
    right=V((cos(yaw),0,-sin(yaw)))
    front=right.cross(Y)
    def at(dx,y,d):return V((x,y,z))+right*dx+front*d
    def panel(p,size,c):box(at(*p),size,c,CANVAS,right,Y)
    def skin(side,u0,v):
        wrink=.047*sin(v*18+u0*4)*u0**3+.025*sin(v*36)*u0
        dip=sin(pi*v)
        return at(side*(2.04*u0-.085*sin(u0*pi)*dip+wrink),
                  3.03-2.82*u0-.159*dip-.123*sin(pi*u0)+.027*sin(28*v+u0)*u0,1.79-v*3.58)
    panel((0,.097,0),(4.045,.17,3.55),lining)
    panel((0,.191,0),(3.92,.043,3.48),'865841')
    for side in sides:
        for j in range(18):
            for i in range(7):
                a,b=i/7,(i+1)/7
                l,r=j/18,(j+1)/18
                pts=[skin(side,a,l),skin(side,b,l),skin(side,b,r),skin(side,a,r)]
                shape(pts,[(0,1,2,3) if side>0 else (3,2,1,0)],rgb(color,.97+.033*sin(j*1.08)),CANVAS)
        for i in (0,.35,.7,1):
            line([skin(side,i,j/18) for j in range(19)],.029 if i in (0,1) else .016,lining)
        for j in (0,6,12,18):
            line([skin(side,i/7,j/18) for i in range(8)],.023,lining)
            foot=skin(side,1,j/18)
            peg=foot+right*side*(.68 if j in (0,18) else .44)+front*(.41-.82*j/18)
            rod(foot,peg,.017,cord,CANVAS)
            rod(peg-Y*.23,peg+Y*.065+right*side*.04,.048,timber)
            rod(skin(side,.59,j/18),peg,.012,cord,CANVAS)
        # Triangular back and folded flaps frame the open doorway.
        shape([at(0,3.03,-1.77),at(side*2.04,.18,-1.77),at(0,.18,-1.77)],[(0,1,2)],lining,CANVAS)
        apex=at(0,3.03,1.79)
        peak=at(0,2.269,1.803)
        foot=at(2.02*side,.195,1.79)
        fold=at(1.144*side,.891,1.94)
        lip=at(.956*side,.191,1.846)
        shape([apex,foot,peak,fold,lip],[(0,1,3),(0,3,2),(3,1,4)],rgb(color,1.04),CANVAS)
        shape([peak,fold,at(.92*side,.204,1.77),lip],[(0,1,2),(2,1,3)],lining,CANVAS)
        line([peak,fold,lip],.041,cream)
        rod(at(side*1.13,.158,1.84),at(0,2.44,1.84),.036,timber)
        rod(at(side*.76,2.09,1.845),at(side*.898,2.09,1.845),.044,cream,CANVAS)
        # Sleeping pads, contrasting quilts and rolled pillows.
        panel((side*.501,.261,-.258),(.859,.111,2.14),'334a45')
        panel((side*.501,.352,-.46),(.863,.102,1.37),'55716c' if side==1 else 'b48652')
        for k in range(5):
            panel((side*.501,.411,-.96+.228*k),(.867,.018,.032),lining)
        rod(at(side*.858,.433,-1.15),at(side*.148,.433,-1.15),.155,cream,CANVAS,n=12)
    rod(at(0,.226,-1.7),at(0,3.26,-1.7),.049,oak)
    line([at(0,3.27,1.83),at(0,2.281,1.83)],.037,oak,WOOD)
    rod(at(-.38,2.2,1.87),at(.38,2.2,1.87),.083,lining,CANVAS)
    panel((0,.028,2.227),(1.918,.053,1.116),'805032')
    for i in range(7):
        panel(((i-3)*.233,.058,2.227),(.084,.014,1.093),'d2a465')
    lamp(*at(.12,.218,.66),.127)

tent(-7.219,.27,.285,'c85531','793126')
group('01 • Ember | 赤陶色帐篷')
tent(7.15,.66,-.329,'e8af50','945928')
group('02 • Honey | 蜜黄色帐篷')

# Fire pit, split logs and the log seats on either side.
rod((0,.012,fz),(0,.064,fz),.905,'42382f',CANVAS,n=27)
for i in range(17):
    a=i*tau/17
    rock((cos(a)*.998,.147,fz+sin(a)*.989),u(.206,.288),u(.255,.458),.23,pick(stone))
for j in range(22):
    a=u(0,tau)
    rock((u(.14,.74)*cos(a),.091,fz+u(.19,.719)*sin(a)),.121,.123,.129,coal,CANVAS)
for j in range(7):
    a=j*tau/7
    d=V((cos(a),0,sin(a)))
    p=V((0,.183,fz))
    log(p+d*.781,p-d*.131+Y*u(.262,.661),.113,'482a1f')
for side in sides:
    center=V((side*2.134,.337,4.95))
    d=V((.978,0,side*.16))
    log(center-d,center+d,.253)
    for end in sides:
        q=center+end*.659*d-Y*.231
        log(q-Z*.32,q+Z*.32,.118)
    lamp(-5.569 if side<0 else 5.5,.01,2.815 if side<0 else 3.205,.225)
# Camp kitchen with a kettle, cups and a folded blanket.
kx=1.512
for a in sides:
    for b in sides:
        box((kx+a*.488,.259,fz+b*.284),(.095,.518,.096),timber)
for j in (-1,0,1):
    box((kx,.524,fz+j*.277),(1.345,.11,.261),oak)
for y,h,r,r2,c in ((.58,.269,.252,.244,'506166'),(.849,.089,.244,.174,metal),(.938,.066,.185,.061,'748786'),(1.004,.048,.057,.056,timber)):
    rod((kx,y,fz),(kx,y+h,fz),r,c,CANVAS,r2,18)
line([(kx+.22*cos(j*pi/13),.904+.342*sin(j*pi/13),fz) for j in range(14)],.022,metal)
rod((kx-.166,.722,fz),(kx-.373,.972,fz),.098,'445353',CANVAS,.047)
for a in sides:
    x=kx+.466*a
    rod((x,.581,fz+.19),(x,.782,fz+.19),.105,cream,CANVAS,.111,14)
    rod((x,.782,fz+.19),(x,.789,fz+.19),.092,coal,CANVAS,n=12)
    line([(x+.098*a+.057*a*sin(j*pi/8),.69+.061*cos(j*pi/8),fz+.19) for j in range(9)],.012,cream)
group('03 • Hearth | 火塘与茶具')


# Trail sign, gear crate, bedroll and woodpile.
sx,sz=-1.719,-2.655
rod((sx,0,sz),(sx,1.773,sz),.083,timber)
for i in sides:
    y=1.266+i*.217
    box((sx,y,sz+.082),(1.426,.327,.119),oak)
    for s in sides:
        rod((sx+i*.593,y,sz+.162),(sx+i*.392,y+s*.098,sz+.162),.029,cream,CANVAS)
    rod((sx+i*.573,y,sz+.162),(sx-i*.39,y,sz+.162),.025,cream,CANVAS)
for j in range(4):
    box((4.596,.11+j*.175,-.235),(1.248,.163,.845),rgb(oak,u(.81,1.19)))
for x in (4.097,5.09):
    box((x,.424,-.235),(.086,.861,.886),metal,CANVAS)
box((4.596,.776,-.235),(1.299,.101,.878),oak)
rod((3.961,1.023,-.235),(5.23,1.023,-.235),.19,'3d6057',CANVAS,n=16)
for x in (4.13,5.08):
    rod((x,1.023,-.235),(x+.067,1.023,-.235),.202,'bb7e40',CANVAS,n=16)
for j in range(4):
    for i in range(5-j):
        p=V((3.82+.29*i+.138*j,.142+.245*j,.708+u(-.091,.091)))
        log(p-Z*.421,p+Z*.422,.138)
# Catenary strings supported by two poles just behind the tents.
for side in sides:
    x=side*4.15
    rod((x,0,-2.02),(x,4.631,-2.02),.071,timber,WOOD,.048,10)
    rod((x,4.391,-2.02),(x,4.55,-2.02),.076,cord,CANVAS)
for a,b,sag,n in [((-9.61,4.92,-3.12),(-4.15,4.48,-2.02),.71,8),
                   ((-4.15,4.48,-2.02),(4.15,4.48,-2.02),1.23,13),
                   ((4.15,4.48,-2.02),(9.61,4.85,-3.12),.69,8)]:
    def wire(t):return V(a).lerp(V(b),t)-Y*(4*sag*t*(1-t))
    line([wire(i/(2*n)) for i in range(2*n+1)],.014,metal,n=4)
    for i in range(n):
        p=wire((i+.5)/n)
        rod(p,p-Y*.088,.03,metal,CANVAS)
        rod(p-Y*.088,p-Y*.153,.035,cream,BULB,.079,8)
        rod(p-Y*.153,p-Y*.25,.079,cream,BULB,.028,8)
group('04 • Canopy lights | 灯串与行装')

def bank(x):
    return 6.19+.38*sin(x*1.13)+.1*sin(x*2.68)
def path(z):
    return .58+1.14*sin(-z*.52+.04)+.31*sin(z*1.1)
def ground(x,z):
    slope=max(0.,-z-4.2,abs(x)-11)*.139
    return -.012+slope*(1+.24*sin(x*1.56)+.24*cos(z*1.34))+.027*sin(.91*x)*cos(z*.64)
def strip(rows,kind,c):
    pts=[p for row in rows for p in row]
    w=len(rows[0])
    quads=[]
    for j in range(len(rows)-1):
        for i in range(w-1):
            k=j*w+i
            quads.append((k,k+w,k+w+1,k+1))
    shape(pts,quads,c,kind)
xs=[i*.4 for i in range(-78,79)]
rows=[[(x,ground(x,z),z) for x in xs] for z in [j*.5 for j in range(-60,10)]]
for d,h in [(-.98,0),(-.39,-.014),(0,-.09),(.22,-.285),(.47,-.68)]:
    rows.append([(x,ground(x,bank(x)+d)+h,bank(x)+d) for x in xs])
strip(rows,GRASS,'87974e')
strip([[(x,ground(x,bank(x)+d)+h,bank(x)+d) for x in xs] for d,h in
       ((-.42,.012),(-.21,-.023),(.05,-.09),(.26,-.26),(.48,-.682))],PATH,'9c805a')
strip([[(x,-.52 if j==0 else ground(x,j+10),j+10+sin(x)*.36) for x in xs] for j in range(21)],GRASS,'637c45')
for i in range(18):
    z=-.69-i*.53
    x=path(z)+u(-.284,.289)
    rock((x,ground(x,z)+.021,z),u(.27,.61),.077,u(.212,.356),pick(stone),PATH,8)
for i in range(265):
    x=u(-14,14)
    z=bank(x)+u(-.34,1.04)
    r=u(.043,.169) if i>41 else u(.24,.671)
    if abs(x)<3.45:r*=.49
    rock((x,-.125-(z-bank(x))*.13,z),r,r*1.24,r*.89,pick(stone),PATH,8)
for i in range(83):
    x=u(-13,13)
    z=9.83+.36*sin(x)+u(-.12,.576)
    r=u(.18,.6)
    rock((x,-.14,z),r,r*1.27,r,pick(stone),PATH)
group('05 • Banks | 溪滩与林径')

# An oak on either side, with a branch ending at campOwlPerch.
for side in sides:
    x=side*9.625
    p=V((x,0,-3.24))
    elbow=p+Y*2.63+Z*.149-X*.22*side
    top=p+Y*5.69+Z*.067
    for i in range(9):
        d=X*cos(i*.698)+Z*sin(i*.698)
        rod(p+Y*.906,p+d*u(.81,1.34),.294,timber,BARK,.038)
    rod(p,elbow,.524,'614329',BARK,.38,14)
    rod(elbow,top,.39,'735032',BARK,.248,12)
    tip=p+V((-side*2.086,2.919,1.506))
    mid=p+V((-side*1.499,2.806,1.214))
    rod(elbow,mid,.158,timber,BARK,.097)
    rod(mid,tip-X*side*.54,.096,timber,BARK,.061)
    for j in range(13):
        a=j*2.39
        fork=top+V((cos(a)*1.62,u(-.43,1.48),sin(a)*1.65))
        rod(elbow.lerp(top,u(.24,.86)),fork,.196,timber,BARK,.082)
        for k in range(5):
            t=u(0,tau)
            end=fork+V((cos(t)*1.3,u(-.12,1.92),sin(t)*1.25))
            rod(fork,end,.078,timber,BARK,.026,7)
            for i in range(5):
                q=end+V((u(-.651,.651),u(-.51,.93),u(-.6,.6)))
                rod(end,q,.031,oak,BARK,.012,5)
                spray(q,.981,66 if PHOTO else 37,pick(leaves),.21)
group('06 • Oaks | 林缘与猫头鹰栖枝')

for j in range(22):
    x=-18+j*1.71+u(-.27,.27)
    z=u(-14,-9.71)
    fir(x,z,u(7.4,14.67),True,ground(x,z))
for i in range(64 if PHOTO else 116):
    x,z=u(-26,26),u(-26,-13.9)
    fir(x,z,u(6.87,14.),False,ground(x,z))
for side in sides:
    for i in range(22):
        x,z=side*u(11.84,21),u(-11,15)
        fir(x,z,u(6.22,11.6),i<9,ground(x,z))
for i in range(24):
    x,z=u(-20,20),u(12.84,22.78)
    fir(x,z,u(6.,11.79),False,ground(x,z))
group('07 • Woodland | 松杉林')
# Ferns and undergrowth with scattered flowers in the clearings.
for i in range(215):
    x,z=u(-13,13),u(-9.48,-4.35)
    if abs(x-path(z))<1.39:continue
    r=u(.44,1.24)
    spray((x,ground(x,z)+r*.51,z),r,96,pick(leaves),.188)
for i in range(86):
    x,z=pick(sides)*u(8.87,13.),u(-4.68,5.68)
    r=u(.32,.98)
    spray((x,r*.44,z),r,79,pick(leaves),.15)
    spray((x,r*.83,z),r*.65,32,pick(petals),.089,BLOOM)
for j in range(61):
    x=pick(sides)*u(3.1,12.47)
    z=bank(x)-u(.219,.78)
    for i in range(9):
        base=V((x+u(-.14,.14),-.08,z+u(-.071,.071)))
        a=i*2.39
        d=V((cos(a),0,sin(a)))
        tip=base+d*u(.09,.51)+Y*u(.28,.85)
        rod(base,tip,.013,'728040',CANVAS,.004,n=4)
        if i%3==0:rod(tip,tip+Y*.16,.029,'915031',CANVAS)
for i in range(121):
    x=pick(sides)*u(3.2,11.8)
    z=u(-3.31,5.79)
    if abs(abs(x)-7.18)<2.47 and z<3.35:continue
    p=V((x,ground(x,z),z))
    for j in range(7):
        a=j*2.4
        d=V((cos(a),0,sin(a)))
        b=Y.cross(d)
        tip=p+d*u(.24,.56)+Y*u(.17,.49)
        mid=(p+tip)*.5+Y*.146
        shape([p,mid+b*.089,tip,mid-b*.089,mid],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],pick(leaves),CANVAS)
group('08 • Understory | 蕨丛与芦苇')

for i in range(13700 if PHOTO else 15200):
    x,z=u(-14,14),u(-10,6.49)
    if (z>bank(x)-.24 or (abs(abs(x)-7.16)<2.06 and -1.51<z<2.57)
        or (z<.85 and abs(x-path(z))<u(.63,1.09)) or hypot(x,z-fz)<u(1.29,2.59)): continue
    edge=max(abs(x)*.112,-z*.206)
    grass_clump(V((x,ground(x,z),z)),u(.09,.218)*(1 if edge<.91 else 1.79),edge)
# Dynamic surfaces are omitted from Cycles and the static background cache.
strip([[(x,-.187,z) for x in xs] for z in (5.41,10.99)],STREAM,'407b77')
if PHOTO:
    for i in range(8):
        a=i*pi/8
        card(V((0,.178,fz)),V((cos(a),0,sin(a)))*u(.617,.884),Y*u(1.34,2.08),FLAME,(0,0,1,1),'ffa724')
else:
    for i in range(38):
        p=V((u(-.41,.41),.17,fz+u(-.32,.32)))
        rod(p,p+Y*u(.39,1.481)+X*u(-.23,.23),u(.109,.26),pick(['ffaa1c','ff6712','ffde73']),FIRE,.011,6)
for i in range(38):
    p=V((u(-.44,.44),u(.64,3.48),fz+u(-.39,.39)))
    rod(p,p+Y*u(.027,.094),u(.009,.022),'ffad36',SPARK,.004,n=4)
group('09 • Clearing | 草地、溪水和火星')

if PHOTO:
    export('camp-photo','camp','森林营地-写实.blend')
else:
    export('camp','camp','森林营地-美术.blend')
