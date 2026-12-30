"""Orbital observation module. Y up, service deck at zero, window toward -Z."""
import numpy as np
from math import sin, cos, pi, tau, hypot
from .model import PAINT, METAL, LIGHT, SKY
from .props import board, printed, move, kumquat

EARTH, MOON, DECK, CERAMIC, SOLAR, SCREEN, RUBBER, PLOT = range(78,86)
ICE, BLUE, AMBER = 'c0efff','36c4ff','ff9e42'
BLACK, GUN, STEEL, MILK, GOLD = '101822','354558','7a91a1','c5d2d9','c67936'


def turn(m,first,x,y,z,yaw=0,pitch=0,roll=0):
    for a in m.rows[first:]:
        u,v,w=[a[:,:,i].copy() for i in range(3)]
        v,w=cos(pitch)*v-sin(pitch)*w,sin(pitch)*v+cos(pitch)*w
        u,w=cos(yaw)*u+sin(yaw)*w,cos(yaw)*w-sin(yaw)*u
        a[:,:,0]=x+cos(roll)*u-sin(roll)*v
        a[:,:,1]=y+cos(roll)*v+sin(roll)*u
        a[:,:,2]=z+w


def octagon(w,h,b):
    return [(w,h-b),(w-b,h),(b-w,h),(-w,h-b),(-w,b-h),(b-w,-h),(w-b,-h),(w,b-h)]


def collar(m,w,h,cut,levels):
    # Sweep section around the eight facets. Positive offset is toward the axis.
    prev=None
    for inset,z,dye,tag in levels:
        ring=[(u,v+5.25,z) for u,v in octagon(w-inset,h-inset,cut-.57*inset)]
        if prev:
            for i in range(8):
                if i==6 and w>12:
                    continue
                m.quad(prev[i-1],prev[i],ring[i],ring[i-1],dye,tag,True)
        prev=ring


def beam(m,a,b,w,d,dye,tag=METAL):
    x,y,z=a
    u,v,_=b
    length=hypot(u-x,v-y)
    dx,dy=(u-x)/length*w*.5,(v-y)/length*w*.5
    pts=[(i+dy*s,j-dx*s,z+k*d*.5) for k in (-1,1) for i,j in ((x,y),(u,v)) for s in (-1,1)]
    m.mesh(pts,[[4,5,7],[4,7,6],[0,2,3],[0,3,1],[2,6,7],[2,7,3],
                [0,1,5],[0,5,4],[1,3,7],[1,7,5],[0,4,6],[0,6,2]],dye,tag)


def rail(m,a,b,r,c,tag=METAL):
    m.rod(a,b,r,c,tag,n=8)


def pressure_shell(m):
    # Continuous thick shell with chamfered shoulders, exposed service chases
    # and four internal compression rings.
    w,h,b=12.1,5.25,2.73
    collar(m,w,h,b,[(-.31,-8.8,GUN,METAL),(-.31,10.87,GUN,METAL),
                    (0,10.87,STEEL,METAL),(0,-8.8,'334151',CERAMIC)])
    m.box(0,-.235,1.1,19.21,.472,19.61,BLACK,RUBBER)
    m.box(0,-.023,1.05,18.81,.062,19.52,'324252',DECK)
    # Single panorama ring, inset gasket, inner light track, hard stops.
    outside=octagon(w,h,b)
    inside=octagon(9.18,4.085,1.82)
    for k in range(8):
        a,c,e,f=[(u,v+5.25,-8.24) for u,v in (outside[k-1],outside[k],inside[k],inside[k-1])]
        m.quad(a,c,e,f,'455464',CERAMIC,True)
    collar(m,9.18,4.085,1.82,[
        (-.68,-8.25,BLACK,METAL),(-.56,-7.94,BLACK,RUBBER),(-.45,-7.84,STEEL,METAL),
        (-.22,-7.84,'a9b8c2',CERAMIC),(-.182,-7.865,BLACK,RUBBER),(-.137,-7.85,ICE,LIGHT),
        (-.08,-7.84,STEEL,METAL),(.061,-8.047,GUN,METAL),(.084,-8.47,BLACK,RUBBER),
        (.147,-8.51,STEEL,METAL),(.172,-8.55,BLACK,RUBBER),(.172,-8.935,STEEL,METAL),
        (.272,-8.962,GUN,METAL),(.272,-9.04,BLACK,RUBBER),(-.6,-9.04,GUN,METAL),
        (-.65,-8.27,BLACK,METAL)])
    for i,(u,v) in enumerate(octagon(9.56,4.47,2.04)):
        x,y=octagon(9.56,4.47,2.04)[i-1]
        count=round(hypot(x-u,y-v)/1.26)
        for j in range(count):
            t=(j+.5)/count
            k,l=x*(1-t)+u*t,5.25+y*(1-t)+v*t
            m.rod((k,l,-7.851),(k,l,-7.797),.061,BLACK,METAL,n=6)
            m.rod((k,l,-7.795),(k,l,-7.791),.032,STEEL,n=6)
    for s in [-1,1]:
        for v in [-1,1]:
            for offset,dye,tag in [(0,GUN,METAL),(.15,AMBER,LIGHT)]:
                beam(m,(s*(7.48+offset),5.25+v*4.6,-7.782),
                     (s*(9.68+offset),5.25+v*2.4,-7.782),.10,.108,dye,tag)
        for i in range(3):
            x=s*(9.68+.274*i)
            for v in [-1,1]:
                y=5.25+v*(4.48-.274*i)
                rail(m,(x,y,-7.93),(x,y,10.66),.097,[GOLD,GUN,STEEL][i])
        for x in (2.98,8.55):
            m.box(s*x,10.395,1,.81,.19,19.56,BLACK,METAL)
            m.box(s*x,10.269,1,.393,.093,19.43,ICE,LIGHT)
        for j in range(8):
            z=-6.97+2.32*j
            m.box(s*11.974,5.25,z,.223,5,2.27,'596977',CERAMIC)
            for v in [-1,1]:
                m.box(s*11.782,5.25+v*2.21,z,.215,.41,2.23,BLACK,METAL)
                for k in range(12):
                    m.box(s*11.635,5.25+v*2.21,z-.917+.166*k,.087,.315,.059,STEEL)
                first=len(m.rows)
                board(m,0,0,0,3.12,.156,2.237,'718797',CERAMIC,b=.048)
                m.box(0,.087*v,0,2.26,.091,1.563,GUN,METAL)
                m.box(.91,.14*v,0,.053,.024,1.35,BLUE,LIGHT)
                turn(m,first,s*10.728,5.25-v*3.824,z,roll=s*v*pi/4)
        # Deck cable trays and recessed edge lighting
        for x in (3.085,8.32):
            m.box(s*x,.019,1,.322,.025,19.35,BLACK,RUBBER)
            for i in range(15):
                m.box(s*x,.036,-7.35+i*1.217,.084,.017,.991,BLUE if i%5 else AMBER,LIGHT)
                m.box(s*(x+.226),.023,-7.35+i*1.217,.16,.018,.036,STEEL)
    for z in [-7.47,-3.09,1.86,6.52,10.5]:
        collar(m,w,h,b,[(-.08,z-.22,GUN,METAL),(.313,z-.22,STEEL,METAL),
                        (.441,z-.116,MILK,CERAMIC),(.441,z+.116,GUN,METAL),
                        (.313,z+.22,MILK,CERAMIC),(-.08,z+.22,STEEL,METAL)])
    for i in range(5):
        x=(i-2)*3.01
        m.box(x,.544,-7.954,2.97,.579,.64,GUN,METAL)
        for j in range(17):
            m.box(x+.153*(j-8),.548,-7.624,.082,.338,.048,BLACK,RUBBER)
        m.box(x,.945,-7.58,2.87,.064,.072,BLUE,LIGHT)

def display(m,x,y,z,w,h,index,pitch=0):
    first=len(m.rows)
    board(m,0,0,-.1,w+.185,h+.197,.204,STEEL,METAL,b=.033)
    board(m,0,0,.023,w+.132,h+.135,.105,BLACK,RUBBER,b=.022)
    printed(m,0,0,.083,w,h,index)
    for s in [-1,1]:
        for t in [-1,1]:
            u=s*(w*.5+.036)
            v=t*(h*.5+.032)
            m.rod((u,v,.065),(u,v,.091),.019,STEEL,n=6)
    turn(m,first,x,y,z,pitch=pitch)


def knobs(m,x,y,z,s):
    for j in range(3):
        for k in range(6):
            u,v=x+k*.217*s,z+j*.194
            c=m.pick([BLACK,STEEL,BLACK,'536a77']) if j else (AMBER if k==1 else BLUE)
            m.box(u,y,v,.178,.085,.136,c,LIGHT if not j else CERAMIC)
    for j in range(3):
        u=x-(j+1)*.33*s
        m.lathe(u,y-.043,z+.228,[(0,.134),(.052,.134),(.066,.103),(.198,.103),(.211,.093),(.211,0)],STEEL,METAL,12)
        m.box(u,y+.175,z+.175,.026,.021,.085,AMBER,LIGHT)


def console(m,s):
    # Side stations toe in toward the centre, with distinct instruments, a
    # sloping pedestal, recessed knee space and a forward bank of breakers.
    start=len(m.rows)
    board(m,0,.118,0,5.682,.237,3.216,BLACK,METAL,b=.077,radius=.381)
    board(m,0,.277,0,5.504,.086,3.004,GUN,METAL)
    board(m,0,.318,0,5.473,.021,2.966,'1c2837',RUBBER)
    m.box(0,.224,1.595,4.82,.044,.039,BLUE,LIGHT)
    for k in range(16):
        m.box((k-7.5)*.18,.341,.241,.094,.033,1.984,GUN,METAL)
    for k in [-1,1]:
        for j in range(4):
            m.box(k*(1.721+.226*j),.341,1.281,.116,.036,.263,GOLD,METAL,.43)
    for x in [-2.12,2.12]:
        board(m,x,1.146,-.233,1.191,1.701,2.365,'63798b',CERAMIC,b=.109)
        board(m,x,1.154,.958,1.018,1.284,.148,BLACK,RUBBER)
        for j in range(11):
            m.box(x,.722+j*.087,1.055,.89,.032,.116,STEEL)
        m.box(x,1.793,1.051,.642,.062,.058,AMBER,LIGHT)
    board(m,0,1.208,-.952,3.436,1.861,.616,GUN,METAL,b=.081)
    for x in [-1.027,0,1.027]:
        rail(m,(x,.542,-.631),(x,1.89,-.631),.112,STEEL)
    board(m,0,2.019,0,6.207,.376,3.428,'8a9eaa',CERAMIC,b=.091,radius=.376)
    board(m,0,2.217,0,6.014,.126,3.251,'1a2534',METAL,b=.046,radius=.285)
    board(m,0,1.988,1.704,5.469,.235,.126,BLACK,RUBBER)
    for k in range(3):
        m.box((k-1)*1.715,1.979,1.774,1.587,.048,.034,BLUE if k!=1 else ICE,LIGHT)
    # Screen supports tie into the housing under each tilt hinge.
    for u in [-1.167,1.167]:
        rail(m,(u,2.19,-.954),(u,3.37,-1.1),.087,STEEL)
    display(m,0,3.297,-.796,3.13,1.865,0 if s<0 else 1,-.323)
    for t in [-1,1]:
        display(m,t*2.285,3.132,-.801,.979,1.593,(2 if t==s else 3)+(4 if s>0 else 0),-.32)
        m.box(2.295*t,2.496,-.869,.776,.436,.727,GUN,METAL)
        for j in range(6):
            m.box(2.272*t+.142*(j-2.5),2.312,.137,.096,.099,.211,AMBER if j==0 else GUN,LIGHT if j==0 else METAL)
        knobs(m,t*1.764,2.321,.689,t)
    display(m,0,2.361,.441,1.47,1.012,4 if s<0 else 5,-1.422)
    for i in range(10):
        m.box((i-4.5)*.15,2.304,1.316,.118,.07,.155,STEEL if i%5 else BLUE,METAL if i%5 else LIGHT)
    # Twin throttle handles or a guarded manual controller.
    for k in range(2):
        u=s*(1.108+.356*k)
        m.box(u,2.292,.146,.259,.03,.828,BLACK,RUBBER)
        rail(m,(u,2.284,.174),(u,2.648,.317),.047,STEEL)
        rail(m,(u-.15,2.65,.319),(u+.15,2.65,.319),.093,GOLD if s<0 else GUN)
    for t in [-1,1]:
        rail(m,(t*2.87,1.838,1.341),(t*2.87,1.838,1.969),.055,STEEL)
    rail(m,(-2.87,1.838,1.969),(2.87,1.838,1.969),.071,GUN)
    turn(m,start,s*6.595,0,.765,yaw=-s*.291)


def island(m):
    # Navigation table with a recessed circular chart and retaining rail.
    m.lathe(0,0,-2.61,[(0,1.79),(.112,1.79),(.213,1.693),(.246,1.271),
            (.42,1.124),(1.156,1.124),(1.358,1.819),(1.514,1.851),(1.566,1.781),
            (1.566,1.663),(1.523,1.597),(1.523,0)],GUN,METAL,64)
    for y,r,dye,kind in [(.263,1.364,ICE,LIGHT),(.627,1.16,STEEL,METAL),(1.382,1.836,BLUE,LIGHT)]:
        m.lathe(0,y,-2.61,[(0,r),(.054,r)],dye,kind,64)
    for j in range(32):
        t=j*tau/32
        m.box(1.136*sin(t),.876,-2.61+1.136*cos(t),.087,.357,.061,BLACK if j%4 else AMBER,RUBBER if j%4 else LIGHT,t)
    m.quad((-1.633,1.535,-.977),(1.633,1.535,-.977),(1.633,1.535,-4.243),(-1.633,1.535,-4.243),ICE,PLOT)
    for side in [-1,1]:
        for k in range(11):
            def pt(i):
                t=i*.129-.708
                return side*1.964*cos(t),1.537,-2.61+1.964*sin(t)
            rail(m,pt(k),pt(k+1),.051,STEEL)
            if k in [0,5,10]:
                x,y,z=pt(k)
                rail(m,pt(k),(x*.89,y-.128,-2.61+(z+2.61)*.89),.044,STEEL)


def equipment(m):
    for s in [-1,1]:
        # Flanking instrument bays, pipes, and coolant tanks
        for j in range(3):
            x=s*(10.061+.476*j)
            m.lathe(x,1.77,-7.328,[(0,.099),(.39,.194),(4.873,.194),(5.228,.094)],MILK if j!=1 else GOLD,METAL,16)
            for y in (2.33,5.69,6.311):
                m.lathe(x,y,-7.328,[(0,.218),(.144,.218)],GUN,METAL)
        for y in [1.798,7.002]:
            m.box(s*10.564,y,-7.639,1.692,.241,1.112,GUN,METAL)
            for k in range(6):
                m.box(s*10.55+(k-2.5)*.232,y,-7.061,.135,.154,.069,STEEL,METAL)
        display(m,s*10.482,4.537,-6.963,1.57,2.29,9 if s<0 else 10)
        for y in [3.147,5.976]:
            m.box(s*10.482,y,-7.031,1.693,.194,.37,BLACK,METAL)
            for k in range(7):
                m.box(s*10.482+.211*(k-3),y,-6.832,.131,.066,.071,AMBER if k<2 else ICE,LIGHT)
        # Recessed inspection panels with protective handles and vent slots
        for k in [-1,1]:
            z=-.62+k*1.054
            board(m,s*11.721,5.23,z,.183,3.485,1.867,GUN,METAL,b=.038)
            board(m,s*11.607,5.23,z,.108,3.338,1.761,'708491',CERAMIC,b=.035)
            for j in range(8):
                m.box(s*11.528,6.057+j*.081,z,.061,.043,1.333,BLACK,RUBBER)
            for j in [-1,1]:
                rail(m,(s*11.557,5.093+j*.299,z+k*.656),(s*11.384,5.093+j*.299,z+k*.656),.043,STEEL)
            rail(m,(s*11.384,4.794,z+k*.656),(s*11.384,5.392,z+k*.656),.056,GOLD)
            m.box(s*11.537,3.951,z,.064,.066,1.46,BLACK)
        # Pressure doors in sidewall service modules
        first=len(m.rows)
        board(m,0,4.424,0,4.44,6.244,.498,GUN,METAL,b=.162)
        for j in [-1,1]:
            board(m,j*.819,4.42,.311,1.6,5.166,.227,'8595a0',CERAMIC,b=.089)
            for k in range(4):
                m.box(j*1.342,2.58+k*1.22,.457,.368,.281,.145,BLACK,RUBBER)
            m.box(j*.207,4.258,.475,.062,4.248,.079,STEEL,METAL)
            rail(m,(j*.398,3.45,.519),(j*.398,4.202,.519),.061,BLACK)
        for r,z,c in [(1.017,.427,BLACK),(.881,.539,STEEL),(.794,.588,BLACK),(.753,.606,'163347')]:
            m.rod((0,5.263,z),(0,5.263,z+.116),r,c,METAL,n=48)
        display(m,0,7.038,.369,2.454,.546,11 if s<0 else 14)
        turn(m,first,s*11.732,0,-5.342,yaw=-s*pi*.5)
        for k in range(3):
            board(m,s*11.604,5.077,3.009+k*2.273,.63,4.573,2.138,GUN,CERAMIC,b=.056)
            for j in range(7):
                m.box(s*11.223,3.413+.522*j,3.009+k*2.273,.144,.451,1.956,STEEL,METAL)
                m.box(s*11.126,3.413+.522*j,3.009+k*2.273,.069,.11,.75,BLACK,RUBBER)
    # Secured beverage dispenser
    x=-7.85
    board(m,x,1.126,-5.749,2.043,2.219,1.404,GUN,METAL,b=.071)
    board(m,x,2.374,-5.74,2.359,.291,1.758,MILK,CERAMIC,b=.087)
    board(m,x,3.221,-6.219,1.838,1.411,.657,BLACK,METAL,b=.11)
    board(m,x,3.843,-5.889,1.947,.631,1.258,STEEL,METAL,b=.122)
    display(m,x,3.862,-5.181,1.555,.362,12)
    m.box(x,3.496,-5.478,1.721,.05,.325,AMBER,LIGHT)
    for t in [-1,1]:
        u=x+t*.43
        m.lathe(u,2.521,-5.51,[(0,.206),(.411,.241),(.453,.241),(.454,0)],MILK,CERAMIC,24)
        m.lathe(u,2.974,-5.51,[(0,.247),(.062,.247),(.072,0)],BLACK,RUBBER,24)
        m.lathe(u,3.341,-5.51,[(0,.079),(.24,.121)],GUN,METAL)

def remote_arm(m):
    x,z=7.58,-5.8
    m.lathe(x,0,z,[(0,1.13),(.185,1.13),(.244,.948),(.459,.874),(.601,.779),(.603,0)],STEEL,METAL,32)
    m.lathe(x,.351,z,[(0,.934),(.099,.892)],AMBER,LIGHT,32)
    p=[(x,.49,z),(x,1.387,z),(x+1.475,3.174,z),(x-.048,4.664,z),(x-.827,4.113,z)]
    for i,(u,v,w) in enumerate(p):
        if i==3:first=len(m.rows)
        for r,d,c,kind in [(.384,.729,GUN,METAL),(.282,.815,STEEL,METAL),(.191,.845,BLACK,RUBBER),(.1,.876,AMBER,LIGHT)]:
            m.rod((u,v,w-d/2),(u,v,w+d/2),r*(.69 if i==4 else 1),c,kind,n=16)
        if i:
            rail(m,p[i-1],p[i],.227 if i<4 else .144,MILK if i==2 else GOLD,CERAMIC)
            rail(m,(p[i-1][0],p[i-1][1],w+.237),(u,v,w+.237),.051,BLACK)
    for s in [-1,1]:
        rail(m,(u,v,w),(u+s*.237,v-.238,w),.065,STEEL)
        rail(m,(u+s*.237,v-.238,w),(u+s*.151,v-.447,w),.047,GUN)
    move(m,first,p[2],38)



# Destination order matches the eight buttons in 42_planets.js. Radii are
# chosen for the observation window; compression and pole orientation vary.
# name, radius, polar/equatorial ratio, pole tilt about X and Z, longitude,
# companion and its radius
ORBITS = (
    ('mercury',3.31,1.,.04,.024,.162,None,0),
    ('venus',4.151,1.,.128,-.069,-.18,None,0),
    ('earth',4.456,1.,0.,0.,.145,'moon',1.849),
    ('mars',3.794,.994,.146,.234,.031,'phobos',1.54),
    ('jupiter',4.755,.935,-.06,.082,-.105,'io',1.674),
    ('saturn',3.212,.904,.394,-.263,.067,'titan',1.725),
    ('uranus',3.212,.977,.436,1.372,-.181,'titania',1.565),
    ('neptune',4.088,.983,.088,.253,.091,'triton',1.617),
)
RING = 86


def ellipsoid(m,center,radius,flattening,pitch,roll,offset,dye,kind,n):
    first=len(m.rows)
    m.ball(0,0,0,radius,radius*flattening,radius,dye,kind,n)
    for a in m.rows[first:]:
        # UVs before axial rotation. Unwrap the longitude discontinuity per
        # triangle and use the midpoint longitude at either pole.
        xyz=a[:,:,:3]
        u=.5+np.arctan2(xyz[:,:,0],xyz[:,:,2])/tau
        u[np.ptp(u,axis=1)>.5]+=u[np.ptp(u,axis=1)>.5]<.5
        y=xyz[:,:,1]/(radius*flattening)
        pole=abs(y)>.99998
        u[pole]=((np.roll(u,1,axis=1)+np.roll(u,-1,axis=1))*.5)[pole]
        a[:,:,6]=u+offset
        a[:,:,7]=.5-np.arcsin(np.clip(y,-1,1))/pi
    turn(m,first,*center,pitch=pitch,roll=roll)


def orbit_geometry(m):
    from pathlib import Path
    for idx,(name,r,flat,tilt,roll,offset,moon,mr) in enumerate(ORBITS):
        start=len(m.rows)
        center=(-3.148,4.895,-17.84)
        other=(7.571,6.857,-20.41)
        ellipsoid(m,center,r,flat,tilt,roll,offset,'2057ae',EARTH,96)
        if name in ('saturn','uranus'):
            first=len(m.rows)
            bands=[(1.125,2.214)] if name=='saturn' else [(1.207,1.221),(1.288,1.306),(1.369,1.391)]
            for a,b in bands:
                for j in range(144):
                    def point(t,d):
                        return (r*d*cos(t*tau/144),0,r*d*sin(t*tau/144))
                    m.mesh([point(j,a),point(j,b),point(j+1,b),point(j+1,a)],
                           [(0,1,2),(0,2,3),(2,1,0),(3,2,0)],'dfc896',RING,
                           [(0,.48),(1,.48),(1,.52),(0,.52)])
            turn(m,first,*center,pitch=tilt,roll=roll)
        if moon=='phobos':
            with np.load(Path(__file__).with_name('phobos.npz')) as rock:
                a=np.zeros((*rock['xyz'].shape[:2],16),'f4')
                a[:,:,:3]=rock['xyz']*mr
                a[:,:,6:8]=rock['uv']
                a[:,:,10]=MOON
                a[:,:,12:15]=.61
                a[:,:,15]=.98
                m.rows.append(a)
            turn(m,len(m.rows)-1,*other,pitch=-.34,roll=.77)
        elif moon:
            # Voyager only mapped parts of the ice moons. Face the observed
            # southern terrain toward the window.
            pitch=-1.025 if moon in ('titania','triton') else 0
            ellipsoid(m,other,mr,1,pitch,.11 if pitch else 0,0,'bab8b3',MOON,64)
        for a in m.rows[start:]:
            a[:,:,8:10]=(idx,15)  # contiguous indexed range for this destination


def exterior(m):
    for i in range(3):
        first=len(m.rows)
        m.quad((-31.8,-30.8,-31.8),(31.8,-30.8,-31.8),(31.8,31.8,-31.8),(-31.8,31.8,-31.8),'060919',SKY)
        turn(m,first,0,0,0,yaw=[0,pi/2,-pi/2][i])
    # Relay with gold thermal blanket, dish and two folding photovoltaic wings.
    first=len(m.rows)
    m.box(0,0,0,.631,.823,.647,GOLD,METAL)
    for i in range(7):
        m.box(0,-.357+i*.119,.342,.647,.041,.039,'e4af62',METAL)
    rail(m,(-2.41,0,0),(2.41,0,0),.049,STEEL)
    for s in [-1,1]:
        for k in range(3):
            x=s*(.836+k*.732)
            m.box(x,0,0,.716,.83,.086,STEEL,METAL)
            m.quad((x-.33,-.38,.052),(x+.33,-.38,.052),(x+.33,.38,.052),(x-.33,.38,.052),'345bb1',SOLAR)
    rail(m,(0,.386,0),(0,.912,0),.037,STEEL)
    m.lathe(0,.549,0,[(0,.091),(.103,.246),(.249,.364),(.256,.358),(.112,.24),(.03,0)],MILK,METAL,24)
    turn(m,first,4.36,3.448,-16.537,yaw=-.22,pitch=.316,roll=.248)


def compose(m):
    m.body=m.body[:0]
    m.sheets=m.sheets[:0]
    pressure_shell(m)
    for s in [-1,1]:
        console(m,s)
    equipment(m)
    remote_arm(m)
    island(m)
    exterior(m)
    kumquat(m,2.53,.01,.346,.646)
    orbit_geometry(m)


def planet_materials(mesh,faces,coords,folder):
    import bpy
    slots=np.zeros(len(faces),dtype='i4')
    mesh.polygons.foreach_get('material_index',slots)
    for idx,(name,_,_,_,_,_,moon,_) in enumerate(ORBITS):
        for tag,body in [(EARTH,name),(MOON,moon),(RING,'rings')]:
            sel=(faces[:,10]==tag)&(faces[:,8]==idx)&(faces[:,9]==15)
            if not sel.any() or (tag==RING and name!='saturn'):
                continue
            file='space-'+body+('.png' if body in ('earth','rings') else '.jpg')
            mat=bpy.data.materials.new(file)
            mat.use_nodes=True
            tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
            tex.location=(-460,140)
            tex.image=bpy.data.images.load(str(folder/file))
            tex.image.pack()
            shader=mat.node_tree.nodes.get('Principled BSDF')
            mat.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
            if tag==RING:
                mat.node_tree.links.new(tex.outputs['Alpha'],shader.inputs['Alpha'])
            slots[sel]=len(mesh.materials)
            mesh.materials.append(mat)
    coords[np.repeat(faces[:,9]==15,3),1]=1.-coords[np.repeat(faces[:,9]==15,3),1]
    mesh.polygons.foreach_set('material_index',slots)


def station_objects(scene,mesh,faces):
    """Split export-only Blender objects so alternate planets never overlap."""
    import bpy
    import bmesh
    sel=faces[:,9]==15
    for idx,label in [(-1,'space')]+[(i,o[0]) for i,o in enumerate(ORBITS)]:
        keep=~sel if idx<0 else sel & (faces[:,8]==idx)
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm,geom=[bm.faces[int(i)] for i in np.flatnonzero(~keep)],context='FACES')
        part=mesh.copy()
        bm.to_mesh(part)
        bm.free()
        obj=bpy.data.objects.new(label,part)
        scene.collection.objects.link(obj)
        obj.hide_viewport=obj.hide_render=idx not in (-1,2)
    bpy.data.meshes.remove(mesh)
