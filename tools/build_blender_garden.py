"""Sakura tea garden. Build with Blender, adding -- --photo for the scanned version."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_scenery import *

# Same projection as the walking map. In particular, do not move the stepping
# stones, tree, lily pads or bench without moving their 2D counterparts.
def mx(x): return (x-160)*.07
def mz(y): return (y-88)*16/92-5.6

INK, SAND, LAMP, PETAL, PAPER = 20,21,22,23,24
FLOW, TUBE, SPOUT, POUR, KETTLE, DRIP, KOI = 30,43,44,45,46,47,48
dark,cedar,pale='38231f','985134','d29254'
sage,reed,fern='89944a','c2ba66','476445'
indigo,iron,red='243c53','27272b','b53723'
slate='394659'
sides=(-1,1)

def line(ps,r,c,k=WOOD,n=6):
    for a,b in zip(ps,ps[1:]): rod(a,b,r,c,k,n=n)

def lathe(x,z,profile,c,k=STONE,n=12):
    pts=[(x+r*cos(i*tau/n),y,z+r*sin(i*tau/n)) for y,r in profile for i in range(n)]
    fs=[(j+i,j+i+n,j+(i+1)%n+n,j+(i+1)%n) for j in range(0,len(pts)-n,n) for i in range(n)]
    shape(pts,fs,c,k)

def bamboo(a,b,r,c=sage,n=4,k=INK):
    a,b=V(a),V(b)
    rod(a,b,r,c,k,r*.962)
    d=(b-a).normalized()
    for j in range(n):
        p=a.lerp(b,(j+.4)/n)
        rod(p,p+d*.035,r*1.089,reed,k)

def lantern(x,y,z):
    rod((x,y+.42,z),(x,3.98,z),.018,dark)
    lathe(x,z,[(y-.445,.147),(y-.35,.287),(y-.19,.367),(y+.19,.367),
               (y+.35,.287),(y+.445,.147)],'ff763e',LAMP,16)
    for s in sides:
        rod((x,y+s*.415,z),(x,y+s*.51,z),.186,iron,INK,n=16)
    for i in range(-4,5):
        h=y+i*.084
        r=.378-max(0,abs(i)-2)*.039
        lathe(x,z,[(h-.009,r),(h+.009,r)],red,INK,16)
    rod((x,y-.86,z),(x,y-.51,z),.057,red,INK,.019)

# An engawa on stone pads with paper shoji, threshold and a hanging indigo noren.
for x in (4.47,6.71,9.07,11.43):
    for z in (-10.11,-6.6,-5.29):
        rock((x,.19,z),.326,.471,.32,pick(stone))
        box((x,2.402,z),(.217,4.21,.217),dark)
        for y,w in ((.77,.27),(3.81,.32),(4.12,.438)):
            box((x,y,z),(w,.159,w),cedar)
for y,z in ((.529,-5.23),(3.982,-5.29),(4.31,-6.6),(4.31,-10.11)):
    box((7.95,y,z),(7.67,.217,.242),dark)
for i in range(21):
    box((7.95,.669,-10.174+i*.251),(7.56,.129,.239),rgb(cedar,u(.74,1.12)))
for i in range(2):
    box((6.396,.122+i*.269,-4.212-i*.516),(3.495,.246,.556),pick(stone),STONE)
box((7.95,2.34,-10.122),(7.142,3.39,.158),'eee1c0',WALL)
for x in (4.466,11.426):
    box((x,2.373,-8.33),(.133,3.32,3.486),'d7c097',WALL)
    for y in (.871,1.327,3.515):box((x,y,-8.33),(.24,.11,3.51),cedar)
for i in range(6):
    x=5.04+1.164*i
    if i in (2,3):continue
    box((x,2.375,-6.674),(1.17,3.158,.065),'f1d9ac',PAPER)
    for j in range(6):
        box((x+(j-2.5)*.229,2.375,-6.607),(.068 if j in (0,5) else .032,3.181,.068),cedar)
    for j in range(10):
        box((x,.882+j*.331,-6.576),(1.157,.033,.072),dark)
    box((x,1.048,-6.514),(1.114,.424,.076),cedar)
    box((x,1.048,-6.462),(.945,.317,.047),dark)
for i in range(5):
    x=6.957+i*.457
    pts=[(x+(.5-j/5)*.438,3.923-t*(1.23+.056*sin(i*1.7)), -6.32+.066*sin(j+2*i)+.07*t)
         for t in (0,1) for j in range(6)]
    shape(pts,[(j,j+1,j+7,j+6) for j in range(5)],indigo,INK)
    box((x,2.82,-6.152),(.426,.031,.021),trim,INK)
    for j in range(5):
        a=tau*j/5
        p=V((x,3.276,-6.151))
        rod(p,p+V((sin(a),cos(a),0))*.128,.019,'f5deb4',INK,.052,6)
lantern(4.922,3.086,-5.015)
lantern(10.036,3.086,-5.015)
group('01 • Engawa | 茶室、格扇与门帘')

# Hipped tiled roof. Each course follows a concave sweep with lifted corners.
def eave(t,h):
    return V((7.95+t*(2.803+1.867*h),6.684-3.624*h+1.193*h*h+.582*h*t**6,-7.92+3.89*h))
for s in sides:
    def roof(t,h):
        x,y,z=eave(t,h)
        return V((x,y,-7.92+s*(z+7.92)))
    for j in range(10):
        for i in range(24):
            t=-1+i/12
            pts=[roof(t+dt/12,(j+dh)/10) for dt,dh in ((0,0),(1,0),(1,1),(0,1))]
            shape(pts,[(0,1,2,3)],rgb(slate,u(.79,1.11)),SLATE)
            rod(pts[0],pts[3],.066,slate,SLATE,n=6)
            rod(pts[2],pts[3],.021,dark,INK,n=4)
            if j==9:
                p=pts[3]
                rod(p,p+s*Z*.127,.096,slate,SLATE,n=10)
                rod(p+s*Z*.127,p+s*Z*.149,.052,'76818a',INK)
                beam(p-Y*.188,pts[2]-Y*.188,.256,.167,dark)
                beam(p-Y*.091,roof(t,.63)-Y*.131,.136,.149,cedar)
        a,b=j/10,(j+1)/10
        shape([roof(s,a),roof(s,b),roof(s,b)-Z*(7.78*b*s),roof(s,a)-Z*(7.78*a*s)],
              [(0,1,2,3)],slate,SLATE)
    for side in sides:
        line([roof(side,j/10)+Y*.052 for j in range(11)],.131,slate,SLATE)
    if s==1:
        for side in sides:beam(roof(side,1)-Y*.16,roof(side,1)-Z*7.78-Y*.16,.246,.133,dark,X)
for y,r,c in ((6.688,.244,slate),(6.919,.081,'71808c')):
    rod((4.758,y,-7.92),(11.142,y,-7.92),r,c,SLATE,n=12)
group('02 • Kawara | 曲瓦、脊饰与飞檐')

# Tea service, tetsubin stove, glass wind bell and kusari-doi.
box((8.18,1.19,-5.694),(2.46,.121,.848),dark)
for x in (7.21,9.143):
    box((x,.938,-5.693),(.184,.435,.708),cedar)
for x in (7.414,7.792,8.161):
    lathe(x,-5.563,[(1.254,.079),(1.267,.098),(1.42,.128),(1.42,.108),(1.31,.069)],'b1cfc4',INK)
lathe(8.902,-5.68,[(1.251,.243),(1.438,.29),(1.463,.266)],iron,INK)
lathe(8.902,-5.68,[(1.41,.236),(1.461,.21)],'d95827',LAMP)
# Stone lantern facing the water.
lx,lz=3.78,.66
lathe(lx,lz,[(-.09,.574),(.144,.584),(.25,.332),(.408,.231),(1.04,.174),
             (1.217,.384),(1.29,.514),(1.393,.488),(1.43,.31)],'888476',STONE,8)
box((lx,1.736,lz),(.541,.639,.541),'ffda8b',LAMP)
for a in sides:
    for b in sides:box((lx+a*.304,1.739,lz+b*.304),(.135,.72,.135),'7c786a',STONE)
lathe(lx,lz,[(2.069,.441),(2.179,.809),(2.238,.79),(2.356,.483),(2.615,.173),
             (2.724,.109),(2.797,.179),(3.019,.005)],'68685d',STONE,6)
# Hollow bamboo water feature. Pivot and spout match the animation shader.
for z in (-.975,-.585):
    bamboo((1.54,.07,z),(1.54,1.524,z),.068)
rod((1.54,1.245,-1.071),(1.54,1.245,-.501),.048,dark)
rock((1.54,.114,-.78),.466,.368,.375,'787470')
rock((1.536,.462,-.78),.239,.48,.223,'858472')
rock((2.533,.055,-.78),.286,.419,.288,'676558')
bamboo((.56,.04,-.78),(.56,2.841,-.78),.106)
bamboo((.44,2.654,-.78),(1.334,2.561,-.78),.087,reed,2)
for j in range(4):
    rod((.56,2.451+j*.041,-.78),(.56,2.485+j*.041,-.78),.115,dark,INK)
# Bell and rain chain.
rod((6.441,4.006,-4.491),(6.441,3.357,-4.491),.014,dark,INK)
lathe(6.441,-4.491,[(3.121,.173),(3.3,.146),(3.37,.034)],'8ecac2',INK)
beam((10.795,4.367,-4.231),(10.795,4.127,-3.16),.135,.091,dark,X)
rod((10.795,4.12,-3.16),(10.795,3.91,-3.16),.022,iron,INK)
for j in range(18):
    y=4.-j*.171
    lathe(10.795,-3.16,[(y-.16,.045),(y,.121),(y+.012,.115)],'754132',INK,7)
lathe(10.795,-3.16,[(0,.358),(.521,.55),(.564,.526),(.564,.439),(.375,.35)],'978977')
# Low bench, garden stool, wicker basket and the little fish-food box.
for x in (-5.51,-4.01):
    for z in (-2.772,-2.224):box((x,.364,z),(.139,.731,.148),dark)
    box((x,.658,-2.498),(.215,.128,.938),cedar)
for i in range(4):box((-4.76,.793,-2.839+i*.229),(2.084,.14,.217),rgb(cedar,u(.75,1.21)))
for j in range(7):
    lathe(-6.23,-2.345,[(.03+j*.069,.251+j*.015),(.091+j*.069,.257+j*.015)],pick([pale,oak]),INK)
line([(-6.23+.349*cos(a*pi/12),.456+.411*sin(a*pi/12),-2.345) for a in range(13)],.029,oak)
box((-3.43,.26,1.53),(.791,.51,.468),cedar)
box((-3.43,.54,1.53),(.836,.079,.529),dark)
# Rake, ceramic tanuki with a straw hat, and a small lantern under the sakura.
rod((10.729,.167,-1.709),(11.32,1.989,-3.32),.043,pale)
box((10.729,.17,-1.709),(.783,.078,.088),cedar)
for i in range(8):box((10.427+i*.086,.086,-1.684),(.029,.172,.037),pale)
tx,tz=5.81,-3.315
lathe(tx,tz,[(0,.196),(.149,.29),(.339,.267),(.536,.171),(.669,.264),(.819,.221),(.837,.019)],'68432e',INK)
rod((tx,.268,tz+.164),(tx,.268,tz+.304),.153,'dbbf91',INK,n=12)
lathe(tx,tz,[(.81,.351),(.841,.368),(.955,.091),(.97,0)],pale,INK)
for side in sides:
    x=tx+side*.108
    rod((x,.676,tz+.19),(x,.676,tz+.254),.092,iron,INK,n=10)
    rod((x,.694,tz+.25),(x,.694,tz+.271),.03,'fff1ce',INK)
x,z=-8.964,-2.827
box((x,.443,z),(.389,.672,.391),'ffd699',LAMP)
for y in (.082,.819):box((x,y,z),(.564,.114,.57),dark)
for a in sides:
    for b in sides:box((x+a*.208,.443,z+b*.21),(.046,.671,.046),dark)
group('03 • Roji | 石灯笼、鹿威与茶席')

# Bamboo paling, half-open wicket and rope bindings.
for l,r in ((-15,-4.27),(-2.59,4.53)):
    for i in range(round((r-l)/.19)):
        x=l+.19*i
        bamboo((x,-.07,-6.54),(x,u(2.24,2.51),-6.54),.087,pick([sage,reed,'9c9649','aba04e']),3)
    for y in (.366,1.862):
        bamboo((l,y,-6.362),(r,y,-6.362),.106,cedar,9)
    for i in range(4):
        x=l+(r-l)*i/3
        rod((x,0,-6.297),(x,2.639,-6.297),.123,dark)
        for y in (.366,1.862):
            for s in sides:rod((x-.147,y+s*.139,-6.17),(x+.147,y-s*.139,-6.17),.026,trim,INK)
for i in range(7):
    p=V((-4.27+.157*i,.157,-6.24+.185*i))
    bamboo(p,p+Y*1.629,.085)
for y in (.284,1.656):bamboo((-4.34,y,-6.306),(-3.176,y,-4.959),.091,cedar)
box((-4.256,1.469,-6.003),(.413,.661,.105),cedar)
for i in range(3):box((-4.243,1.31+i*.146,-5.94),(.21,.061,.019),trim,INK)
group('04 • Yotsume | 竹垣与小门')

# Two water courses are inset into the ground. y=0 is the walk plane.
def brook(z):
    t=max(0,min(1,(z-mz(86))/(mz(179)-mz(86))))
    x=mx(201-14*t+6*sin(t*tau*1.05))
    w=.07*(4+t*9+1.3*sin(t*11))
    return x-w,x+w

def pond(z):
    h=(z-mz(152))/3.4783
    w=4.21*sqrt(max(0,1-h*h))*(1+.024*sin(5*z))
    x=-4.24+.151*sin(z*.954)
    return x-w,x+w

def ribbon(rows,c,k):
    pts=[p for row in rows for p in row]
    shape(pts,[(j,j+2,j+3,j+1) for j in range(0,len(pts)-2,2)],c,k)

rows=[-28,-14]+[mz(65+i*.5) for i in range(266)]+[17,27]
beds=[[] for _ in range(6)]
for z in rows:
    a,b=pond(z)
    l,r=brook(z)
    for bed,left,right,yl,yr in zip(beds,(-26,a,b,l-.11,r,r+.11),(a,b,l-.11,l,r+.11,26),
                                    (0,-.195,0,0,-.164,0),(0,-.195,0,-.164,0,0)):
        bed.append(((left,yl,z),(right,yr,z)))
for bed,c,k in zip(beds,['829348','29595e','829348','676556','676556','d3bd99'],[GRASS,WATER,GRASS,STONE,STONE,SAND]):
    ribbon(bed,c,k)
for side in (0,1):
    ribbon([[(pond(z)[side],0,z),(pond(z)[side],-.237,z)] for z in rows if mz(132)<=z<=mz(172)],'596550',STONE)
# Flat tobi-ishi lead the eye to the veranda. Three crossing stones stay passable.
for i in range(13):
    z=-3.278+i*1.108
    x=6.381+.869*sin(z*.58)
    rock((x,-.072,z),u(.666,1.02),.248,.56,pick(stone),n=10)
for x in (187,197,207):
    rock((mx(x),-.096,mz(124)),.416,.359,.581,pick(stone),n=9)
for x,z,w,h in ((7.97,4.43,.819,1.24),(8.641,4.73,.469,.69),(8.421,3.829,.338,.479),
                (10.886,8.04,1.02,1.92),(10.228,8.297,.441,.41)):
    rock((x,h*.255,z),w,h,w*.717,'595a56',n=9)
group('05 • Karesansui | 白砂、飞石与苔地')

# The tree is rooted at the original 2D obstacle. Sweep ridged, tapered
# cross-sections along each limb instead of stacking cylinders at one fork.
pinks=['e7899f','f8bbc1','faafbf','ffd8d9','fff2ec','ef9bb1']
def limb(path,n=9):
    pts,fs=[],[]
    ps=[V(p[:3]) for p in path]
    axis=Z
    for j,p in enumerate(ps):
        tangent=(ps[min(len(ps)-1,j+1)]-ps[max(0,j-1)]).normalized()
        side=tangent.cross(axis).normalized()
        axis=side.cross(tangent).normalized()
        for k in range(n):
            a=tau*k/n+j*.098
            r=path[j][3]*(1+.094*sin(5*a)+.06*sin(3*a+j*.46))
            pts.append(p+r*(axis*cos(a)+side*sin(a)))
            if j:
                i=(j-1)*n+k
                h=(j-1)*n+(k+1)%n
                fs.append((i,h,h+n,i+n))
    fs.append(tuple(range(len(pts)-n,len(pts))))
    shape(pts,fs,'734635',BARK)
    return ps

# Forks at different heights leave two landing branches in front of the crown.
main=limb([(-7.92,-.161,-4.04,.722),(-7.96,.314,-4.05,.539),(-7.962,.96,-4.096,.405),
           (-7.821,1.646,-4.166,.376),(-7.464,2.139,-4.131,.392),(-7.183,2.784,-4.062,.308),
           (-7.376,3.438,-4.208,.246),(-7.091,4.291,-4.456,.208),(-6.716,4.996,-4.481,.16),
           (-6.747,6.16,-4.213,.113),(-6.223,7.268,-4.229,.048)],14)
for j in range(8):
    a=j*2.4
    d=V((sin(a),0,cos(a)))
    p=main[0]
    limb([(*main[2],.183),(*(p+d*.453+Y*.412),.196),(*(p+d*.72+Y*.229),.112),
          (*(p+d*u(1.17,1.8)+Y*.114),.014)],7)
for spots in (((40,72),(29,69),(18,68)),((69,65),(80,62),(88,58))):
    ps=[(mx(x),(98-y)*.113-.093,-2.146) for x,y in spots]
    limb([(*main[4],.145),(-7.136,2.662,-3.221,.117),(-7.251,2.783,-2.413,.098),
          (*ps[0],.084),(*ps[1],.064),(*ps[2],.038),(ps[2][0]+.129,ps[2][1]+.31,-2.287,.01)])
left=limb([(*main[4],.271),(-8.418,2.953,-4.221,.219),(-8.991,3.673,-4.466,.201),
           (-10.383,3.925,-4.378,.167),(-11.365,4.57,-4.184,.113),(-12.454,4.673,-3.798,.042)])
right=limb([(*main[5],.247),(-6.418,3.022,-4.151,.203),(-5.645,3.812,-4.124,.168),
            (-4.68,4.015,-4.029,.147),(-3.478,4.718,-4.496,.093),(-2.239,4.78,-4.308,.031)])
high=limb([(*main[6],.166),(-8.207,4.201,-3.929,.137),(-8.674,5.405,-3.723,.091),
           (-8.425,6.23,-3.246,.048)])

# Atlas rows are close blossoms, broad flowering boughs, and hanging tips.
# The third packed channel stores exposure within the canopy independently
# of the azimuth of a two-sided spray, so rotating never flips its shading.
def spray_card(p,side,up,tile,exposure):
    # Lift flowers above the flight paths. Other shoots hang lower.
    gap=max(0.,min(1.,(p.z+4.25)*.7))
    for x,y,w in [(-9.016,4.552,1.37),(-5.739,5.097,1.394)]:
        rise=max(0.,y+.39*abs(up.y)-p.y)
        p=p+Y*rise*gap*min(1,max(0.,(w+.48-abs(p.x-x))/.64))
    l,t=(tile%4)*.25,(tile//4)*.25
    c=pick(pinks)
    flip=rng.random()<.5
    n=2 if max(up.length,side.length)>.81 else 1
    bend=side.cross(up).normalized()*.166*min(side.length,up.length)
    def uv(a,b):
        return l+.005+.24*(1-a if flip else a),t+.005+.24*(1-b)
    def pt(a,b):
        x,y=a-.5,b-.5
        return p+side*x*(1.-.23*y)+up*y+bend*(1.-3.*(x*x+y*y))-Y*(.156*side.length*x*x)
    for i in range(n):
        for j in range(n):
            a,b=i/n,j/n
            d,e=(i+1)/n,(j+1)/n
            start=len(vertices)+sum(len(m.vertices) for m in groups)
            lo,bot=uv(a,b)
            hi,top=uv(d,e)
            card_uv.append((start,lo,top,hi,bot,round(255*min(1,max(.18,exposure)))))
            shape([pt(a,b),pt(d,b),pt(d,e),pt(a,e)],[(0,1,2,3)],c,PETAL)

def spray_tip(p,span,exposure,pendant=False):
    a=u(0,tau)
    across=V((cos(a),u(-.38,.38),sin(a))).normalized()
    normal=Y.cross(across).normalized()
    main_tile=pick((14,15)) if pendant else pick((4,5,6,7,8,9,11))
    width=span*(.46 if pendant else 1.16)
    height=span*(1.32 if pendant else .89)
    spray_card(p,across*width,(Y+normal*u(-.5,.5))*height,main_tile,exposure)
    spray_card(p,normal*width,(Y+across*u(-.49,.49))*height,main_tile^1,exposure*.97)
    if not pendant:
        spray_card(p+Y*.094,across*width,(normal+Y*.21)*span*1.12,pick((4,6,8,10)),exposure)
    # Small, sharply focused tufts interrupt the outline and hide card edges.
    for j in range(9):
        d=across*cos(j*1.63)+normal*sin(j*1.63)
        q=p+d*width*u(.24,.49)+Y*height*u(-.46,.462)
        size=u(.266,.562)
        spray_card(q,(Y.cross(d)+Y*u(-.4,.4))*size,(Y+d*u(-.75,.72))*size,
                   pick((0,1,2,3,12,13)),exposure+u(-.08,.21))
    if pendant:
        # Fine pendant sprays with buds at the tip, hanging from a thin twig.
        a=p-Y*height*.32
        b=a+normal*.128-Y*u(.347,.976)
        limb([(*a,.015),(*a.lerp(b,.52),.011),(*b,.004)],4)
        for j in range(6):
            q=a.lerp(b,j/5)+across*((-1)**j)*.061
            r=u(.118,.216)*(1.23-.114*j)
            spray_card(q,across*r,Y*r,pick((0,1,2,3,12,13)),exposure+.183)
            spray_card(q,normal*r,Y*r,pick((0,1,2,3)),exposure+.191)

def bough(start,x,y,z,w,h):
    end=V((x,y,z))
    elbow=start.lerp(end,.483)+V((u(-.34,.34),-.134,u(-.494,.494)))
    limb([(*start,.101),(*elbow,.081),(*end.lerp(elbow,.35),.06),(*end,.011)],7)
    for i in range(10):
        a=2.4*i+x
        d=V((cos(a)*w,0,sin(a)*w*.769))
        p=end+d*u(.527,.934)+Y*h*u(-.37,.42)
        anchor=end.lerp(p,.55)+Y*.306
        q=p+d*.145-Y*u(.284,.651)
        limb([(*end,.046),(*anchor,.034),(*p,.024),(*q,.008)],5)
        glow=.529+.27*(p.y-3.68)/4.28+.137*(p.y-end.y)+u(-.108,.115)
        spray_tip(p,u(1.04,1.573),glow)
        if i%2==0:
            spray_tip(anchor,u(1.086,1.512),glow+.097)
        # Outer tips trail down at the sides. Keep a window around the NPCs.
        if i%3 and (q.y>5.67 or q.x>-4.19 or q.x<-10.46 or q.z<-4.45):
            length=u(.545,1.101)
            tip=q+d*.06-Y*length*.373
            spray_tip(tip,length,glow-.073,True)

for spec in (
    (left[4],-12.156,4.804,-3.751,1.661,1.31),
    (left[3],-10.674,5.447,-5.328,1.894,1.34),
    (left[2],-10.269,5.834,-2.584,1.658,1.228),
    (high[2],-10.142,6.742,-4.374,1.474,1.25),
    (high[2],-8.477,7.385,-5.547,1.754,1.376),
    (high[3],-8.641,6.673,-2.319,1.721,1.231),
    (main[8],-7.669,5.142,-6.579,1.731,1.305),
    (main[9],-6.916,7.899,-4.074,1.821,1.477),
    (main[8],-6.724,5.761,-1.78,1.683,1.196),
    (main[9],-5.017,7.382,-3.16,1.69,1.361),
    (right[2],-5.216,5.569,-5.862,1.92,1.503),
    (right[3],-4.436,5.372,-2.614,1.591,1.269),
    (main[8],-3.956,6.617,-5.187,1.721,1.33),
    (right[4],-2.719,5.844,-3.914,1.631,1.24),
    (right[5],-1.247,4.981,-4.227,1.38,1.054),
    (right[4],-2.772,4.86,-2.706,1.21,1.029),
):
    bough(*spec)
group('06 • Shidarezakura | 垂樱与栖枝')

# The view beyond the wicket and return path around the garden.
for j in range(33):
    a=j*tau/33
    x,z=sin(a)*u(15,21),cos(a)*u(15,21)
    fir(x,z,u(5.1,12.43),False,0)
for j in range(37):
    a=j*tau/37
    x,z=sin(a)*39,cos(a)*39
    h=u(4,12)
    rod((x,-2,z),(x,h,z),u(7.,11.),'4d6868',MOUNTAIN,u(.31,1.74),13)
for i in range(49):
    x=u(-15.5,15.5)
    z=u(-13.1,-8.29)
    if 3.2<x<12.76:continue
    first=len(vertices)
    h=u(3.,7.5)
    bamboo((x,-.11,z),(x+.294,h,z),.076,pick([sage,fern,'608052']),11)
    for j in range(4):
        spray((x+u(-.496,.521),h-j*.62,z),1.,32,pick(leaves),.259)
    tag_tree(first,x,-15.)
group('07 • Beyond | 竹林与远山')

# A broken stone lip, moss, irises and fallen petals.
for j in range(55):
    a=j*tau/55
    x=-4.24+4.238*cos(a)
    z=mz(152)+3.468*sin(a)
    s=u(.24,.64)
    rock((x,.011,z),s,s*u(.45,1.077),s*.83,pick(stone),n=9)
    if j%4==0:rock((x,s*.296,z),s*.857,s*.27,s*.724,'789542',INK)
for j in range(108):
    z=-7.+j*.181
    x=brook(z)[j%2]
    if abs(z-.67)<.69:continue
    rock((x,-.06,z),.181,u(.198,.436),u(.186,.321),pick(stone))
for j in range(75):
    x=u(-13.7,2.624)
    z=u(-6.037,-5.339)
    if -4.52<x<-2.39:continue
    spray((x,.41,z),u(.49,.897),42,pick(leaves),.254)
    if j%3:spray((x,.793,z+.251),.353,23,pick(pinks),.108,BLOOM)
for i in range(1450):
    x,z=u(-13.,2.533),u(-6.5,11.)
    l,r=brook(z)
    a,b=pond(z)
    if a<x<b or x>l:continue
    edge=min(abs(x-l),abs(x-a),abs(x-b))
    if edge>.699 and z>-4.55 and x>-9.12 and rng.random()<.93:continue
    if edge<.073:continue
    grass_clump(V((x,.012,z)),u(.139,.511),.92)
for x,z in ((-8.5,6.8),(-2.33,2.43),(-.16,6.304),(-.316,9.273),(-9.034,4.181),(.679,-2.247),(-11.,-3.51)):
    for j in range(24):
        p=V((x+u(-.379,.334),.015,z+u(-.367,.366)))
        q=p+Y*u(.392,.914)+X*u(-.31,.316)
        shape([p-X*.037,p+X*.036,q],[(0,1,2)],pick(leaves),INK)
        if j%6==0:spray(q,.109,13,'9e83d6',.136,BLOOM)
for j in range(737):
    x,z=rng.gauss(-6.234,3.117),rng.gauss(-1.454,3.214)
    a,b=pond(z)
    if x>brook(z)[0] or z<-6.51:continue
    p=V((x,-.086 if a<x<b else .017,z))
    s=u(.024,.079)
    d=V((sin(j),.08,cos(j)))*s
    t=d.cross(Y)*.587
    shape([p-d,p+t,p+d,p-t],[(0,1,2,3)],pick(pinks),BLOOM)
for x,y,r in [(86,146,6),(132,158,7),(63,155,6),(142,146,5),(115,141,5),(69,147,4),(99,165,5)]:
    for j in range(3):
        p=V((mx(x)+j*.337,-.074+j*.018,mz(y)+j*.101))
        rad=r*.08/(1+.306*j)
        pts=[p]+[p+V((cos(a*.401),.041,sin(a*.401)))*rad for a in range(15)]
        shape(pts,[(0,k+1,k) for k in range(1,15)],pick(['558133','79a14c','59864d']),INK)
for x,y in ((72,149),(122,145),(141,158)):
    p=V((mx(x),-.063,mz(y)))
    for j in range(24):
        d=V((sin(j*2.4),0,cos(j*2.4)))*(.291-j*.008)
        t=d.cross(Y)*.469
        q=p+d*.678+Y*(.059+j*.008)
        shape([p,q-t,p+d+Y*(.148+j*.011),q+t],[(0,1,2,3)],pick(pinks[1:5]),BLOOM)
    rod(p,p+Y*.297,.086,'ffba43',INK)
group('08 • Hanami | 苔石、鸢尾、睡莲与落樱')

# Small live batch. Pivot-local koi, tip-local water jets and only two water ribbons.
for spans in (pond,brook):
    ribbon([[(x,-.113,z) for x in spans(z)] for z in rows if spans==brook or mz(132)<=z<=mz(172)],'276366',FLOW)
for i,(c,patch) in enumerate((('fff5da','f85d21'),('fd6f29','f4cf73'),('333441','fff3de'))):
    k=KOI+i
    for j,(x,r,r1) in enumerate(((-.36,.026,.091),(-.179,.091,.132),(.014,.132,.119),(.191,.119,.06))):
        rod((x,0,0),(x+.182,0,0),r,c if j%2 else patch,k,r1)
    for s in sides:
        shape([(-.31,0,0),(-.514,0,s*.142),(-.49,0,0)],[(0,1,2)],c,k)
        shape([(.112,0,0),(-.113,0,s*.208),(-.052,0,0)],[(0,1,2)],patch,k)
        rod((.241,.058,s*.067),(.241,.089,s*.067),.023,iron,k)
bamboo((1.256,1.245,-.78),(2.542,1.245,-.78),.117,reed,3,TUBE)
rod((2.538,1.245,-.78),(2.553,1.245,-.78),.091,dark,TUBE)
for k in (SPOUT,POUR):
    rod((0,0,0),(0,1,0),.024,'a2d9dc',k,.016,5)
rod((6.441,3.16,-4.491),(6.441,2.831,-4.491),.016,pale,BRASS)
box((6.441,2.595,-4.491),(.168,.482,.021),'ffdb9f',BRASS)
for i in range(4):
    rod((10.795,.578+i*.109,-3.16),(10.795,.657+i*.109,-3.16),.022,'c3dbea',DRIP)
lathe(8.902,-5.68,[(1.456,.172),(1.539,.284),(1.751,.293),(1.862,.202),(1.881,.048),(1.932,.026)],iron,KETTLE,18)
line([(8.902+.29*cos(j*pi/16),1.675+.487*sin(j*pi/16),-5.68) for j in range(17)],.023,iron,KETTLE)
rod((8.682,1.632,-5.68),(8.438,1.878,-5.68),.089,iron,KETTLE,.049)
group('09 • Water music | 活水、锦鲤、竹筒与铁壶')
def bind_sakura(meshes,packed):
    # The generated .blend carries its own texture; no online dependency.
    blossom=bpy.data.materials.new('Sakura • Kyoto')
    if not blossom.use_nodes:blossom.use_nodes=True
    nodes=blossom.node_tree.nodes
    connect=blossom.node_tree.links.new
    surface=nodes.get('Principled BSDF')
    tex=nodes.new('ShaderNodeTexImage')
    tex.location=(-590,180)
    tex.image=bpy.data.images.load(str(ROOT/'src/models/garden-sakura.webp'))
    tex.image.pack()
    coords=nodes.new('ShaderNodeUVMap')
    coords.uv_map='Sakura UV'
    coords.location=(-815,180)
    connect(coords.outputs[0],tex.inputs[0])
    connect(tex.outputs['Color'],surface.inputs['Base Color'])
    connect(tex.outputs['Alpha'],surface.inputs['Alpha'])
    mesh=meshes[5]
    offset=sum(len(m.vertices) for m in meshes[:5])
    rows=packed[offset:offset+len(mesh.vertices)]
    mesh.materials.append(blossom)
    layer=mesh.uv_layers.new(name='Sakura UV')
    for face in mesh.polygons:
        if rows[face.vertices[0],9]!=PETAL:continue
        face.material_index=len(mesh.materials)-1
        for i in face.loop_indices:
            row=rows[mesh.loops[i].vertex_index]
            layer.uv[i].vector=(row[6]/255.,1.-row[7]/255.)
    mesh.update()

export('garden-photo' if PHOTO else 'garden','garden','樱花庭院-'+('写实' if PHOTO else '美术')+'.blend',bind_sakura)
