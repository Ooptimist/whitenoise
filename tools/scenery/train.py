"""Local passenger carriage. World coordinates are Y-up, the aisle faces +Z."""
from math import cos, sin, pi, tau
from mathutils import Vector
from .model import PAINT, WOOD, METAL, LIGHT, CLOTH, STONE, GLASS, LEAF, BARK, GRASS, SKY
from .props import board, printed, move, kumquat

MOQUETTE, WALL, LINO, LEATHER, RUBBER, PAPER, FRAME, ROAD, CAN, WOOL, ROOF, WINDOW, SHADE = range(78,91)
CREAM, RUBY, STEEL, RAIL, BRASS = 'e1d5bc','ae261d','a6aba6','596363','dcb36a'
INK, DARK, NUT, JADE = '1b2526','393329','74391f','225b59'
BAYS = [(-7.41,6.28),(-.645,5.99),(5.105,4.018)]
SEATS = [-8.79,-6,-1.93,.86,4.86]
V=Vector


def path(m,points,r,dye,kind=METAL,n=8):
    for a,b in zip(points,points[1:]):
        m.rod(a,b,r,dye,kind,n=n)


def disc(m,x,y,z,r,d,c,kind=METAL,n=24):
    m.rod((x,y,z-d*.5),(x,y,z+d*.5),r,c,kind,n=n)


def rounded(w,h,r,steps=6):
    out=[]
    for j in range(4):
        u=(w*.5-r)*(1 if j in (0,3) else -1)
        v=(h*.5-r)*(1 if j<2 else -1)
        for k in range(steps):
            a=(j+k/(steps-1))*pi*.5
            out.append((u+r*cos(a),v+r*sin(a)))
    return out


def rim(m,x,y,z,w,h,r,profile,col,kind=METAL):
    # Each profile ring shares its corner centre with the previous ring.
    verts,faces=[],[]
    for i,(inset,depth) in enumerate(profile):
        loop=rounded(w-2*inset,h-2*inset,r-inset)
        size=len(loop)
        for j,(u,v) in enumerate(loop):
            verts.append((x+u,y+v,z+depth))
            if i:
                a,b=size*i+j,size*i+(j+1)%size
                faces.extend([(a-size,b-size,b),(a-size,b,a)])
    m.mesh(verts,faces,col,kind)


def plaque(m,x,y,z,w,h,r,col,kind=PAINT):
    ring=rounded(w,h,r)
    m.mesh([(x,y,z)]+[(x+u,y+v,z) for u,v in ring],
           [[0,j+1,(j+1)%len(ring)+1] for j in range(len(ring))],col,kind)


def upholstered(m,x,y,z,w,h,d,c,kind,lean=0,seat=False):
    # Rounded rectangular cushion with a convex face, rolled edges and piping.
    verts,faces=[],[]
    def point(u,v,depth):
        return (x+u,y+depth,z-v) if seat else (x+u,y+v,z+depth-v*lean)
    for j,(scale,b) in enumerate([(.86,-.5),(.961,-.43),(1,-.22),(1,.191),(.974,.346),(.92,.451),
                                   (.8,.501),(.57,.532),(.316,.546),(.09,.55)]):
        ring=rounded(w*scale,h*scale,min(w,h)*.123*scale,7)
        n=len(ring)
        for i,(u,v) in enumerate(ring):
            a=j*n+i
            q=j*n+(i+1)%n
            verts.append(point(u,v,d*b))
            if j:
                faces.extend([[a-n,q-n,q],[a-n,q,a]])
        if j==4:
            seam=verts[-n:]
            path(m,seam+[seam[0]],.016,'91a89c' if kind==MOQUETTE else 'edd4a1',CLOTH,5)
    for i in range(1,n-1):
        faces.extend([(0,i+1,i),(n*j,n*j+i,n*j+i+1)])
    m.mesh(verts,faces,c,kind)


def salon_seat(m,x,index):
    z=-6.51
    board(m,x,.224,z,2.18,.442,1.59,'323d40',RUBBER,b=.061)
    board(m,x,.489,z,2.54,.116,1.938,STEEL,METAL,b=.021)
    plaque(m,x,.261,z+.804,1.847,.238,.063,INK)
    for j in range(-12,13):
        m.box(x+.069*j,.262,z+.819,.022,.173,.024,RAIL,METAL)
    upholstered(m,x,.814,z+.066,2.538,2.049,.535,'226060',MOQUETTE,seat=True)
    upholstered(m,x,1.981,z-.697,2.475,2.209,.54,'1c5557',MOQUETTE,.137)
    # Separate bolsters and a fine welt along each side.
    for s in [-1,1]:
        u=x+1.078*s
        upholstered(m,u,1.853,z-.533,.291,1.765,.351,'205659',MOQUETTE,.16)
        a=x+s*1.272
        path(m,[(a,.485,z+.593),(a,.681,z+.78),(a,1.246,z+.78),(a,1.395,z+.669),
                (a,1.395,z-.551),(a,.83,z-.697)],.053,STEEL,n=10)
        board(m,a,1.463,z+.104,.174,.14,1.444,NUT,WOOD,b=.033,radius=.077)
        for dy in [.63,1.314]:
            disc(m,a,dy,z+.827,.039,.034,BRASS,n=10)
    for k in range(-3,4):
        u=x+.246*k
        path(m,[(u,1.147,z-.345),(u,1.733,z-.38),(u,2.51,z-.482)],.009,'12393d',CLOTH,4)
        disc(m,u,1.851,z-.368,.029,.028,'19484b',CLOTH,8)
    # The antimacassar follows the lean of the backrest.
    upholstered(m,x,2.756,z-.486,1.876,.606,.123,'f0ead6',WOOL,.137)
    plaque(m,x,2.775,z-.394,.62,.211,.042,JADE)
    printed(m,x,2.774,z-.386,.568,.177,index)


def bay(m,x,w):
    y=4.936
    # Real opening through the body, with a deep recess, gasket and aluminium reveal.
    for s in [-1,1]:
        for t in [-1,1]:
            u,v=x+s*w/2,y+t*1.763
            arc=[(u-s*.396*(1-cos(k*pi/16)),v-t*.396*(1-sin(k*pi/16)),-7.925) for k in range(9)]
            m.mesh([(u,v,-7.925)]+arc,[(0,k+1,k+2) if s*t<0 else (0,k+2,k+1) for k in range(8)],CREAM,WALL)
    rim(m,x,y,-7.947,w+.102,3.622,.48,[(0,0),(.036,.093),(.093,.121),(.148,.121),(.172,.072)],STEEL,METAL)
    rim(m,x,y,-7.947,w+.102,3.622,.48,[(.17,.072),(.206,.07),(.242,-.025),(.251,-.366)],INK,RUBBER)
    rim(m,x,y,-7.947,w+.102,3.622,.48,[(.248,-.364),(.272,-.506),(.323,-.535)],RAIL,METAL)
    rim(m,x,y,-8.515,w+.103,3.622,.48,[(.323,.03),(.282,-.024),(.158,-.028),(.053,.081)],STEEL,METAL)
    board(m,x,3.242,-7.918,w+.225,.154,1.017,'9a5d39',WOOD,b=.028)
    board(m,x,3.151,-7.838,w+.235,.062,.689,BRASS,METAL)
    m.rod((x-w*.469,6.393,-7.872),(x+w*.469,6.393,-7.872),.092,'ceb797',WOOL,n=14)
    length=.277 if x<0 else .471
    m.box(x,6.326-length/2,-7.887,w-.549,length,.042,'ddc7a1',WOOL)
    m.box(x,6.316-length,-7.859,w-.513,.043,.073,RAIL,METAL)
    for dx in [-.211,.211]:
        m.box(x+dx,3.411,-7.898,.041,.145,.107,STEEL,METAL)
    m.box(x,3.481,-7.882,.492,.042,.117,STEEL,METAL)
    for s in [-1,1]:
        u=x+s*(w*.5-.191)
        for v in [3.714,4.275,5.57,6.16]:
            disc(m,u,v,-7.82,.025,.032,RAIL,n=8)


def bodywork(m):
    m.box(-.62,-.386,1.271,24.813,.691,19.63,INK,RUBBER)
    m.box(-.62,-.044,1.271,24.813,.088,19.63,'596a69',LINO)
    for y,h in [(1.587,3.174),(7.883,2.372)]:
        m.box(-.62,y,-8.223,24.813,h,.581,CREAM,WALL)
    low=-13.027
    for x,w in BAYS+[(11.787,0)]:
        high=x-w/2
        m.box((low+high)*.5,4.936,-8.223,high-low,3.534,.581,CREAM,WALL)
        if w:bay(m,x,w)
        low=x+w/2
    for y,h,d,c,k in [(.188,.368,.12,INK,RUBBER),(1.566,2.376,.055,'88a39b',WALL),
                       (2.834,.17,.13,JADE,WALL),(2.966,.045,.132,BRASS,METAL),
                       (3.092,.125,.125,NUT,WOOD),(6.818,.065,.081,STEEL,METAL),(8.512,.08,.073,BRASS,METAL)]:
        m.box(-.62,y,-7.926+d*.5,24.732,h,d,c,k)
    for y,h,c in [(.261,.481,RAIL),(1.369,1.724,'205558'),(2.432,.25,'ba833d'),(8.828,.283,RAIL)]:
        m.box(-.62,y,-8.539,24.828,h,.077,c,WALL)
    for x in [-12.977,11.758]:
        m.box(x,4.526,1.544,.36,9.052,18.97,'d9cdb6',WALL)
        m.box(x,9.16,1.544,.36,.237,18.97,'d9cdb6',ROOF)
        for y,h,col in [(.214,.417,INK),(1.571,2.274,'809891'),(2.78,.183,JADE),(2.915,.042,BRASS),
                        (3.046,.166,NUT),(8.391,.086,STEEL)]:
            m.box(x, y,1.476,.461,h,18.943,col,WOOD if col==NUT else WALL)
    for u in [-11.71,-3.988,2.87,7.336,10.53]:
        m.box(u,4.895,-7.912,.029,3.526,.047,'837f71',METAL)
    # Barrel vault with inset diffusers, end caps and continuous air returns.
    def arch(a):
        return -7.927+1.326*(1-cos(a)),8.237+1.017*sin(a)
    for j in range(12):
        z,y=arch(j*pi/24)
        v,h=arch((j+1)*pi/24)
        m.quad((-12.85,y,z),(11.67,y,z),(11.67,h,v),(-12.85,h,v),'e0d4b9',ROOF,True)
    m.quad((-12.87,9.253,-6.602),(11.66,9.253,-6.602),(11.66,9.253,11),(-12.87,9.253,11),'e6dfcb',ROOF)
    for x in [-12.794,11.575]:
        m.box(x,8.56,-7.32,.081,1.44,1.38,'baae99',ROOF)
    for z in [-5.79,-1.73,3.28,8.35]:
        for x in [-8.71,-.638,7.426]:
            board(m,x,9.195,z,7.552,.114,.676,RAIL,ROOF)
            board(m,x,9.117,z,7.308,.092,.485,'fff3d1',LIGHT)
        for i in range(4):
            m.box(-.62,9.228,z+.558+i*.082,24.423,.049,.036,INK,ROOF)
    for z in [-4.84,8.403]:
        board(m,-.62,.012,z,24.483,.021,.158,RAIL,METAL,b=.004)
        for i in [-1,1]:
            m.box(-.62,.027,z+.038*i,24.441,.012,.014,BRASS,METAL)
    for x in [-11.637,-4.009,2.879,7.315]:
        for i in range(6):
            m.box(x,4.108+i*.086,-7.883,.369,.036,.063,'555951',RUBBER)

def suitcase(m,x,base,z,w,h,d,c,soft=False):
    front=z+d*.5
    y=base+h*.5
    if soft:
        board(m,x,y,z,w,h,d,c,WOOL,b=.114,radius=.216)
        board(m,x,y-.082,front,w*.763,h*.558,.123,c,WOOL,b=.042)
        m.box(x,y+.073,front+.066,w*.698,.029,.017,BRASS,METAL)
        m.box(x+w*.218,y+.005,front+.082,.051,.134,.021,BRASS,METAL)
    else:
        board(m,x,y,z,w,h,d,c,LEATHER,b=.074,radius=.124)
        for side in [-1,1]:
            for v in [-1,1]:
                u=x+side*(w*.5-.116)
                yy=y+v*(h*.5-.114)
                board(m,u,yy,front-.081,.204,.179,.171,'824d2f',LEATHER,b=.039)
                disc(m,u,yy,front+.012,.027,.037,BRASS,n=8)
        m.box(x,y+.011,front+.003,w-.09,.021,.02,'361a13',LEATHER)
        for s in [-1,1]:
            u=x+s*w*.303
            board(m,u,y,z,.129,h+.023,d+.037,'754127',LEATHER,b=.013)
            for t in [-1,1]:
                m.box(u+.041*t,y,front+.023,.006,h-.039,.008,'c09255')
            m.frame(u,y+.051,front+.053,.152,.149,BRASS,.023,METAL)
            disc(m,u,y-.124,front+.04,.014,.027,BRASS,n=6)
        plaque(m,x,y+.121,front+.026,.444,.222,.027,BRASS,METAL)
        printed(m,x,y+.121,front+.033,.391,.189,10)
    for s in ([-1,1] if soft else [0]):
        v=z+.194*s
        path(m,[(x-.247,base+h-.023,v),(x-.22,base+h+.133,v),(x-.143,base+h+.181,v),
                (x+.143,base+h+.181,v),(x+.22,base+h+.133,v),(x+.247,base+h-.023,v)],
             .036,DARK,LEATHER)
        for t in [-1,1]:
            board(m,x+.242*t,base+h,v,.133,.047,.137,BRASS,METAL,b=.014)


def luggage_rack(m):
    for i in range(8):
        z=-7.739+i*.206
        m.rod((-11.59,6.983,z),(10.37,6.983,z),.044,STEEL,n=10)
    for x in [-11.52,-7.006,-3.911,.544,3.008,7.276,10.33]:
        m.box(x,7.267,-7.874,.151,.924,.192,RAIL,METAL)
        board(m,x,6.892,-6.993,.122,.106,1.899,STEEL,METAL)
        path(m,[(x,7.664,-7.868),(x,7.102,-6.19),(x,6.863,-6.086),
                (x,6.768,-6.201),(x,6.768,-7.881)],.054,STEEL,n=10)
    for y,r in [(7.157,.045),(6.809,.081)]:
        m.rod((-11.62,y,-6.113),(10.395,y,-6.113),r,STEEL,n=12)
    for x in [-11.516,-3.595,6.526]:
        m.rod((x,0,-5.39),(x,6.714,-5.39),.061,STEEL,n=16)
        path(m,[(x,6.697,-5.39),(x,6.807,-5.478),(x,6.811,-6.163)],.068,STEEL)
        for y,r,h in [(0,.169,.071),(.073,.101,.143),(1.348,.077,.872),(6.568,.086,.159)]:
            m.lathe(x,y,-5.39,[(0,r),(h,r)],RAIL if h<.8 else NUT,METAL if h<.8 else LEATHER,12)
    for x in [-9.11,-6.03,-1.88,.824,4.71,6.144]:
        m.rod((x-.118,6.809,-6.113),(x+.118,6.809,-6.113),.096,NUT,LEATHER,n=14)
        first=len(m.rows)
        for v in [-.056,.056]:
            m.box(x,6.492,-6.113+v,.139,.637,.031,'72432c',LEATHER)
        for y in [6.626,6.345]:
            disc(m,x,y,-6.027,.031,.037,BRASS,n=8)
        for i in range(24):
            def grip(a):
                return x+.226*cos(a),5.97+.249*sin(a),-6.113
            m.rod(grip(i*tau/24),grip((i+1)*tau/24),.048,'eeddb6',FRAME,n=7)
        move(m,first,(x,6.809,-6.113),37)
    suitcase(m,-8.649,7.027,-7.014,2.401,1.149,1.162,'942d26')
    suitcase(m,-5.008,7.027,-6.951,1.508,1.053,1.016,'246667',True)
    suitcase(m,4.795,7.027,-6.917,2.061,1.009,1.119,'c99453')
    suitcase(m,5.091,1.109,-6.242,1.031,.794,.683,'af6836',True)
    suitcase(m,-10.796,.001,-5.546,1.035,1.141,.788,'853529')


def vending(m):
    x,z=8.817,-7.014
    front=z+.814
    board(m,x,.143,z,2.537,.286,1.551,INK,RUBBER)
    board(m,x,2.238,z,2.567,4.064,1.627,RUBY,LEATHER,b=.071,radius=.129)
    board(m,x,4.293,z,2.622,.123,1.662,'842020',FRAME)
    plaque(m,x,3.895,front+.014,2.259,.452,.082,'f0ddbf',LIGHT)
    printed(m,x,3.89,front+.025,2.115,.411,6)
    u=x-.264
    plaque(m,u,2.517,front+.013,1.788,2.051,.076,INK)
    rim(m,u,2.517,front+.026,1.841,2.106,.125,[(0,0),(.041,.066),(.077,.073),(.088,.036)],STEEL)
    for j in range(3):
        y=1.61+j*.638
        board(m,u,y,front+.103,1.651,.067,.228,STEEL,METAL)
        m.box(u,y+.541,front+.029,1.617,.037,.028,'ffdda1',LIGHT)
        for k in range(5):
            a=u+(k-2)*.309
            v=front+.123
            h=.413 if j!=1 else .447
            dye=['c83121','3b8277','e39324','2a5366','f2d9a5'][(k+j*3)%5]
            m.lathe(a,y+.039,v,[(0,.093),(.035,.109),(.304,.109),(h-.047,.062 if j==1 else .104),(h,.057 if j==1 else .091)],dye,CAN,12)
            m.lathe(a,y+h+.029,v,[(0,.069 if j==1 else .099),(.035,.07 if j==1 else .096),(.035,0)],STEEL,METAL,12)
            m.lathe(a,y+.113,v,[(0,.112),(.103,.112)],'f7e4b3',WOOL,12)
            printed(m,a,y+.179,v+.113,.153,.109,12+2*((j+k)%2))
            disc(m,a,y,front+.218,.031,.029,'b9ff9a' if k!=3 else 'ff9834',LIGHT,8)
    u=x+.932
    plaque(m,u,2.611,front+.031,.412,1.561,.064,INK,RUBBER)
    printed(m,u,3.036,front+.043,.323,.279,11)
    for j in range(4):
        for i in range(3):
            disc(m,u+.096*(i-1),2.387+.109*j,front+.053,.033,.043,STEEL,n=8)
    m.box(u,2.051,front+.053,.325,.071,.036,STEEL,METAL)
    plaque(m,x,.948,front+.017,1.874,.609,.079,INK,RUBBER)
    board(m,x,1.146,front+.097,1.68,.12,.123,RAIL,METAL)
    board(m,x,.721,front+.096,1.811,.071,.157,STEEL,METAL)
    for i in range(12):
        m.box(x+(i-5.5)*.135,.46,front+.021,.082,.121,.033,'681717',RUBBER)


def fittings(m):
    x,y,z=2.838,5.453,-7.727
    disc(m,x,y,z,.452,.411,RAIL,n=56)
    disc(m,x,y,z+.211,.426,.049,BRASS,n=56)
    disc(m,x,y,z+.241,.39,.026,CREAM,FRAME,52)
    printed(m,x,y,z+.267,.772,.772,5)
    for part,length,w in [(15,.217,.024),(16,.298,.014)]:
        first=len(m.rows)
        v=z+.294+.017*(part-15)
        m.rod((x,y-.046,v),(x,y+length,v),w,INK,METAL,.007,7)
        move(m,first,(x,y,v),part)
    disc(m,x,y,z+.333,.034,.052,RUBY,n=14)
    # Emergency case and hammer at the first window pillar.
    for u in [-11.451,-4.001]:
        m.box(u,4.972,-7.835,.404,.966,.193,'ad2f24',FRAME)
        m.box(u,4.946,-7.724,.315,.721,.052,'712422',RUBBER)
        m.rod((u,4.643,-7.629),(u,5.143,-7.629),.042,'d64820',FRAME,n=8)
        m.rod((u-.133,5.176,-7.629),(u+.133,5.176,-7.629),.055,STEEL,n=8)
        printed(m,u,5.721,-7.886,.541,.402,9)
    for y,h in [(5.283,1.414),(6.377,.437)]:
        m.box(8.815,y,-7.855,2.518,h,.204,RAIL,METAL)
    printed(m,8.815,5.283,-7.743,2.416,1.309,7)
    for i in range(28):
        m.box(7.681+.084*i,6.38,-7.742,.045,.293,.038,INK,RUBBER)
    # Cup with folded lid, plus a windowsill planter.
    x,z=-4.967,-7.723
    m.lathe(x,3.319,z,[(0,.123),(.408,.16)],'e6cb97',WOOL,18)
    m.lathe(x,3.401,z,[(0,.138),(.221,.157)],'916243',WOOL,18)
    m.lathe(x,3.712,z,[(0,.178),(.039,.178),(.047,.156),(.082,.153),(.083,0)],DARK,RUBBER)
    x=6.463
    m.lathe(x,3.319,z,[(0,.129),(.231,.197),(.264,.177),(.276,0)],'ba734c',FRAME)
    for i in range(31):
        a=i*2.4
        r=.283-.006*i
        m.leaf((x,3.573,z),(x+r*cos(a),3.641+.012*i,z+r*sin(a)),.081,m.pick(['377653','76a36c','508659']))
    # Sliding end door, route displays and a service panel. Build local XY then turn.
    for s in [-1,1]:
        first=len(m.rows)
        z=0
        board(m,0,3.296,.114,3.186,6.546,.231,'859d95',FRAME,b=.066)
        m.frame(0,3.367,.243,3.391,6.629,RAIL,.141,METAL)
        for k in [-1,1]:
            m.box(k*1.429,3.31,.243,.044,6.501,.062,STEEL,METAL)
        for y in [1.041,1.163,2.371]:
            m.box(0,y,.244,2.77,.037,.031,RAIL,METAL)
        plaque(m,0,4.492,.249,2.224,2.774,.36,'2c4246',WINDOW)
        rim(m,0,4.492,.253,2.395,2.94,.451,[(0,0),(.049,.064),(.131,.073),(.153,.026)],INK,RUBBER)
        path(m,[(1.227,2.062,.231),(1.227,2.13,.389),(1.227,3.083,.389),(1.227,3.147,.231)],.054,STEEL)
        board(m,0,7.39,.136,3.964,.899,.27,INK,RUBBER)
        printed(m,0,7.39,.283,3.78,.74,8)
        board(m,0,.04,.23,3.52,.071,.617,STEEL,METAL)
        for j in range(13):
            m.box(3.661,5.776+.073*j,.091,2.449,.03,.107,RAIL,METAL)
        m.box(3.638,4.044,.082,2.973,2.246,.158,RAIL,METAL)
        printed(m,3.638,4.044,.173,2.826,2.117,15)
        for a in m.rows[first:]:
            a[:,:,0],a[:,:,2]=(11.568 if s>0 else -12.787)-s*a[:,:,2],-4.301+s*a[:,:,0]

def grade(z):
    return min(1.94,max(.22,.22+(-z-8.56)*.181))


def passing(m,first,x,part):
    # Preserve UVs for the scanned foliage. Store the common wrap point
    # with a packed colour, so a whole house crosses the seam together.
    for a in m.rows[first:]:
        rgb=a[0,0,12:15]
        a[:,:,13]=round(rgb[0]*31)*32+round(rgb[1]*31)
        a[:,:,12]=x
        a[:,:,11]=part


def ground_shadow(m,x,z,w,d):
    # Follow the slope at both edges. The shader shades the same moving turf
    # as the ground below and fades to it at the perimeter.
    def corner(s,t):
        v=z+t*d
        return x+s*w,grade(v)+.009,v
    m.quad(corner(-1,1),corner(1,1),corner(1,-1),corner(-1,-1),'ffffff',SHADE)


def countryside(m):
    # Continuous embankment at the train, graded verge, then a level meadow.
    for a,b in [(-8.56,-11.1),(-11.1,-18.063),(-18.063,-31.81)]:
        m.quad((-31.87,grade(a),a),(31.87,grade(a),a),(31.87,grade(b),b),(-31.87,grade(b),b),'677a3d',ROAD)
    m.box(0,-.417,-8.653,63.68,1.266,.173,'595544',ROAD)
    for side in [-31.82,31.82]:
        m.quad((side,-2,-31.79),(side,-2,-8.53),(side,31,-8.53),(side,31,-31.79),'8dc9e7',SKY,True)
    m.quad((-31.83,-2,-31.78),(31.83,-2,-31.78),(31.83,31,-31.78),(-31.83,31,-31.78),'86c1dc',SKY,True)
    # Catenary poles and cantilevers. Wires extend beyond the moving supports.
    for x in [-20.5,-6.5,7.5,21.5]:
        first=len(m.rows)
        z=-10.737
        y=grade(z)
        m.rod((x,y-.118,z),(x,6.684,z),.083,'696456',BARK,.054,9)
        m.lathe(x,y-.096,z,[(0,.163),(.551,.145),(.667,.091)],'a39c8c',STONE,10)
        for v in [5.476,6.238]:
            m.box(x,v,z,.153,.081,1.923,RAIL,METAL)
            for s in [-1,1]:
                u=z+s*.802
                for k in range(3):
                    m.lathe(x,v+.048+.053*k,u,[(0,.046),(.031,.079),(.049,.041)],'afae8e',FRAME,8)
                m.rod((x,v-.369,z),(x,v,u),.019,RAIL,n=5)
        passing(m,first,x,35)
    for v in [5.681,6.443]:
        for z in [-9.935,-11.539]:
            m.rod((-31.5,v,z),(31.5,v,z),.016,'54544e',RUBBER,n=6)
    for x in [-25,-20,-14.4,-12.7,-5.4,-3.18,3.67,12.9,16.4,18.14,25.4]:
        first=len(m.rows)
        z=m.rand(-17.11,-13.68)
        h=m.rand(2.049,3.66)
        y=grade(z)
        ground_shadow(m,x-.168,z,1.6,.91)
        m.rod((x,y-.161,z),(x+.109,y+h*.882,z),.087,'624c39',BARK,.027,8)
        for j in range(7):
            a=j*2.4
            tip=V((x+.55*cos(a),y+h*(.511+.064*j),z+.534*sin(a)))
            m.rod((x+.048,y+h*.361,z),tip,.04,'594538',BARK,.012,6)
            for k in range(6):
                t=k*2.4
                c=tip+V((.394*cos(t),m.rand(-.239,.363),.401*sin(t)))
                u=V((cos(t),m.rand(-.247,.248),sin(t)))*m.rand(.466,.775)
                v=V((.107,.649,.051))
                m.quad(c-u-v,c+u-v,c+u+v,c-u+v,m.pick(['4f7030','709249','5f7732','8a9738']),LEAF,True)
        passing(m,first,x,36)
    for x,z,w,h in [(-21,-24,2.652,1.492),(-18.5,-24.62,1.693,1.219),
                    (-12.643,-25.815,2.566,1.263),(7.792,-25.469,2.539,1.397),
                    (10.841,-26.854,2.327,1.336),(20.247,-23.755,3.231,1.561)]:
        first=len(m.rows)
        y=grade(z)
        ground_shadow(m,x-.32,z,w*.5+1.31,2.019)
        m.box(x,y+.043,z,w+.186,.237,2.123,'8d8176',STONE)
        m.box(x,y+h*.5,z,w,h,1.983,'e4d4b4' if x>0 else 'c0ac8d',WALL)
        for s in [-1,1]:
            u=x+s*w*.5
            m.mesh([(u,y+h-.017,z-1),(u,y+h-.017,z+1),(u,y+h+.716,z)],
                   [(0,1,2),(2,1,0)],'edd7b6',WALL)
            a,b=x-w*.5-.137,x+w*.5+.137
            v=z+s*1.226
            m.quad((a,y+h-.095,v),(b,y+h-.095,v),(b,y+h+.736,z),(a,y+h+.736,z),'8c4330' if x<9 else '555051',WOOD,True)
            m.box(x,y+h-.227,z+s*1.019,w+.136,.096,.117,'714637',WOOD)
            m.box(x,y+h-.114,v,w+.315,.092,.063,'5f3928',WOOD)
            for d in [-1,1]:
                m.box(u,y+h*.52,z+d*.49,.076,.443,.301,INK,GLASS)
            m.box(x+s*w*.284,y+h*.555,z+1.011,.389,.516,.073,'394e54',GLASS)
            f=x+s*w*.284
            m.box(f,y+h*.555,z+1.051,.022,.516,.031,'eeeece')
            m.box(f,y+h*.555+.077,z+1.051,.39,.024,.031,'eee0c4')
            for t in [-1,1]:
                m.box(f+t*.283,y+h*.555,z+1.038,.154,.542,.06,'574638',WOOD)
                m.box(f,y+h*.555+t*.276,z+1.063,.48,.048,.132,'bbaa98',STONE)
            for k in range(6):
                m.box(x-w*.446+k*w*.178,y+h-.161,z+s*1.083,.068,.123,.226,'5f4534',WOOD)
        m.box(x,y+.443,z+.999,.426,.884,.079,NUT,WOOD)
        m.box(x+.433,y+h+.581,z-.176,.183,.899,.24,'884331',WOOD)
        passing(m,first,x,36)
    for i in range(65):
        x=(i-32)*.861
        first=len(m.rows)
        z=m.rand(-20.02,-18.44)
        m.spray(x,grade(z)-.165,z,2.68,m.rand(.714,1.703),'547331',LEAF)
        passing(m,first,x,36)
    for i in range(94):
        x=-27.66+i*.592
        first=len(m.rows)
        z=m.rand(-16.92,-12.275)
        m.spray(x,grade(z)-.127,z,1.67,m.rand(.742,1.553),'658443',GRASS)
        passing(m,first,x,36)


def compose(m):
    m.body=m.body[:0]
    bodywork(m)
    for i,x in enumerate(SEATS):
        salon_seat(m,x,i)
    luggage_rack(m)
    fittings(m)
    vending(m)
    countryside(m)
    kumquat(m,-4.61,0,-2.46,.772)

