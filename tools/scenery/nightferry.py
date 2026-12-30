"""Blue-hour river landing, Y up. The launch is modelled in local coordinates."""
from .model import *
from .props import board
from .pond import sheet

QUAY, SKYBOX, BANK, ROOF, BRONZE, ROPE, HULL, LAMP, GLASSLIT, BUOY, FLAG, WALKWAY, FAIRY = range(78,91)
PRINT=96
SHIP, BELL, BRIDGE, RIVER = 50,51,52,54
BLUE, RED, CREAM, INK, TEAL = '163044','c14228','f6e5c1','161d24','246066'
BRASS, BRICK, PLANK, BLACK, HEMP = 'bc8547','863734','975331','15191e','bb9364'
MINT, AMBER, GLASS, IRON, WALL = '78c8b4','ffcf7a','ffce80','35464c','606873'
POST='583521'
V=Vector
UP=V((0,1,0))


def chain(m,pts,r,c,tag=METAL,n=6):
    for a,b in zip(pts,pts[1:]):
        m.rod(a,b,r,c,tag,n=n)


def move(m,start,part):
    for a in m.rows[start:]:
        a[:,:,11]=part


def rotate(m,start,x,z,a):
    for row in m.rows[start:]:
        u,v=row[:,:,0].copy(),row[:,:,2].copy()
        row[:,:,0]=x+u*cos(a)+v*sin(a)
        row[:,:,2]=z+v*cos(a)-u*sin(a)


def disc(m,x,y,z,r,d,c,tag=METAL,n=20):
    m.rod((x,y,z-d/2),(x,y,z+d/2),r,c,tag,n=n)


def ring(m,x,y,z,r,t,color=BLACK,band=False,n=32):
    for j in range(n):
        a,b=tau*j/n,tau*(j+1)/n
        dye=CREAM if band and ((j+1)*4%n)<n*.24 else color
        m.rod((x+cos(a)*r,y+sin(a)*r,z),(x+cos(b)*r,y+sin(b)*r,z),t,dye,PAINT,n=8)


def print_panel(m,x,y,z,w,h,i,side=1):
    m.quad((x-w*side/2,y-h/2,z),(x+w*side/2,y-h/2,z),
           (x+w*side/2,y+h/2,z),(x-w*side/2,y+h/2,z),CREAM,PRINT+i)


def coil(m,x,y,z,r):
    for j in range(3):
        q=r-j*.084
        chain(m,[(x+q*cos(i*tau/24),y+.036+.02*j,z+q*sin(i*tau/24)) for i in range(25)],
              .047,HEMP,ROPE)


def shore(m):
    from .waterfront import river
    river(m)
    # Slipway and pier, with a much narrower footway connecting to the land.
    board(m,0,-.634,7.734,29.28,1.254,18.404,WALL,STONE,.043)
    for lo,hi,w in [(-1.441,16.92,14.59),(16.92,27.3,3.18)]:
        m.quad((-w,.06,hi),(w,.06,hi),(w,.06,lo),(-w,.06,lo),WALL,QUAY)
    for i in range(29):
        x=i*1.004-14.056
        board(m,x,.012,-1.34,.998,.213,.433,'94948b',STONE,.016)
        m.box(x,-.284,-1.527,.981,.409,.123,'413c39',STONE)
        if i%3==0:
            m.box(x,.122,-1.308,.577,.012,.105,'e2ad58',PAINT)
        if i%4==0:
            m.box(x,-.244,-1.646,.507,.667,.231,BLACK,PAINT)
    for s in (-1,1):
        board(m,14.508*s,-.026,7.941,.33,.272,18.135,'a89883',STONE)
        for j in range(10):
            m.rod((s*14.508,.076,-.106+1.823*j),(s*14.508,1.044,-.106+1.823*j),.066,IRON)
        for y in (.397,.681,1.034):
            m.rod((s*14.508,y,-.106),(s*14.508,y,16.324),.046,IRON)
    # Approach bridge. Its landward end meets the promenade at z=34 m.
    # The shader expands these stations and gives the deck a continuous grade.
    for s in (-1,1):
        def pt(x,y,j):
            return (s*x,y,16.92+10.38*j/20)
        for j in range(21):
            m.rod(pt(3.087,.044,j),pt(3.087,1.162,j),.058,TEAL,WALKWAY,n=6)
            if j%4==0:
                m.rod(pt(2.784,-2.3,j),pt(2.784,-.273,j),.362,WALL,WALKWAY,n=8)
            if j%5==3:
                m.rod(pt(3.087,.061,j),pt(3.087,3.33,j),.102,IRON,WALKWAY,n=6)
                m.rod(pt(3.087,3.29,j),pt(3.087,3.765,j),.234,AMBER,WALKWAY,n=6)
        for h in (.46,.826,1.142):
            m.rod(pt(3.087,h,0),pt(3.087,h,20),.042,IRON,WALKWAY,n=6)
        m.quad(pt(3.18,-.673,0),pt(3.18,-.673,20),pt(3.18,.06,20),pt(3.18,.06,0),WALL,WALKWAY,True)
        for j in range(7):
            x=(3.18+j*1.874)*s
            m.rod((x,.06,16.822),(x,1.069,16.822),.05,IRON,METAL,n=6)
        for y in (.541,1.053):
            m.rod((3.18*s,y,16.822),(14.508*s,y,16.822),.043,IRON)
    # Lower stone steps leading into the water.
    for i in range(4):
        board(m,.892,-.087-.165*i,-1.771-i*.526,3.147,.272,.552,'777b78',STONE)
    for x in (-13.53,-10.51,-4.023,-1.82,2.784,7.44,10.34,13.41):
        board(m,x,.196,-1.274,.598,.145,.531,IRON,METAL)
        m.lathe(x,.255,-1.274,[(0,.203),(.324,.159),(.361,.242),(.437,.259),(.487,.209),(.487,0)],IRON,METAL,12)
        for h in (.321,.397):
            m.rod((x,h,-1.274),(x,h+.061,-1.274),.21,HEMP,ROPE,n=12)
    for x,b in [(-13.53,-10.51),(-10.51,-4.023),(-4.023,-1.82),(7.44,10.34),(10.34,13.41)]:
        m.cable((x,.476,-1.274),(b,.476,-1.274),.257,.039,HEMP)
    coil(m,2.95,.064,-.422,.441)
    coil(m,8.986,.064,-.524,.57)


def lamp(m,x,z,h,lantern=False):
    # Fluted iron standards and enamel diffusers.
    if not lantern:
        m.lathe(x,0,z,[(0,.317),(.21,.317),(.28,.249),(.744,.207),(.84,.162),
            (1.07,.109),(h-.572,.081),(h-.481,.174),(h-.386,.247)],IRON,METAL,12)
        for y,r in [(.23,.281),(.793,.221),(1.11,.138),(h-.568,.139)]:
            m.rod((x,y,z),(x,y+.061,z),r,BRASS,BRONZE,n=14)
    m.lathe(x,h,z,[(-.437,.192),(-.378,.239),(-.317,.304),(-.287,0)],IRON,METAL,8)
    m.lathe(x,h,z,[(-.304,.213),(.223,.289)],AMBER,LAMP,8)
    for k in range(8):
        a=k*pi/4
        m.rod((x+.217*cos(a),h-.32,z+.217*sin(a)),(x+.304*cos(a),h+.234,z+.304*sin(a)),.023,INK,METAL,n=5)
    m.lathe(x,h,z,[(.214,0),(.214,.349),(.269,.364),(.427,.128),(.461,.101),(.516,.077),(.59,0)],TEAL,METAL,8)
    m.rod((x,h+.22,z),(x,h+.256,z),.378,BRASS,BRONZE,n=12)


def seat(m,x,z,width,y,arms=True):
    for j in range(5):
        board(m,x,y+.579,z+.34-.17*j,width,.116,.159,PLANK)
    for j in range(4):
        board(m,x,y+.79+.182*j,z-.414-j*.054,width,.149,.094,'a0592c')
    for i in (-1,1):
        u=x+i*(width*.5-.186)
        for side in (-1,1):
            v=z+.314*side
            board(m,u,y+.052,v,.284,.088,.211,IRON,METAL)
            m.rod((u,y,v),(u,y+.59,z+.206*side),.076,TEAL,METAL,n=8)
            m.rod((u,y+.167,v),(u,y+.478,z-.184*side),.038,TEAL,METAL,n=6)
        m.rod((u,y+.54,z-.313),(u,y+1.448,z-.647),.064,TEAL,METAL)
        for j in range(4):
            disc(m,u,y+.791+.182*j,z-.348-j*.054,.026,.032,BRASS,BRONZE,8)
        if arms:
            pts=[(u,y+.55,z+.304),(u,y+.793,z+.379),(u,y+.922,z+.286),(u,y+.953,z-.287),(u,y+.936,z-.476)]
            chain(m,pts,.052,TEAL,METAL,8)
            board(m,u,y+.982,z,.119,.054,.596,PLANK)


def shelter(m):
    # Timber and green painted steel with a deep, patinated standing seam roof.
    x,z=-7.276,2.174
    board(m,x,.151,z,7.426,.193,4.59,'8d8a81',STONE,.04)
    board(m,x,.256,z,7.273,.124,4.471,'565454',STONE)
    board(m,x,.138,4.768,6.99,.156,.627,'9a8979',STONE)
    for s in (-1,1):
        for side in (-1,1):
            u=x+s*3.278
            v=z+side*1.937
            board(m,u,1.944,v,.227,3.316,.234,TEAL,METAL)
            board(m,u,.469,v,.418,.438,.428,WALL,STONE)
            for h in (.754,2.976,3.397):
                board(m,u,h,v,.337,.097,.344,BRASS,BRONZE)
            for k in range(2):
                chain(m,[(u-s*k*.941*(1.-cos(a*pi/16)),2.521+.917*sin(a*pi/16),
                          v-side*(1-k)*.916*(1.-cos(a*pi/16))) for a in range(9)],.054,TEAL,METAL)
            m.rod((u,2.758,v),(u-s*.573,3.446,v),.042,BRASS,BRONZE,n=6)
        board(m,x,3.538,z+1.954*s,7.334,.182,.252,TEAL,METAL)
        board(m,x+s*3.276,3.582,z,.211,.141,4.905,TEAL,METAL)
    board(m,x,1.911,.387,6.464,3.186,.29,POST,WOOD)
    for i in range(32):
        for s in (-1,1):
            m.box(x-3.073+i*.198,1.887,.388+s*.167,.187,3.129,.059,m.pick([POST,'874627','703923']),WOOD)
    # Service window with a metal counter grille and a station clock.
    board(m,-8.495,2.073,.662,2.917,1.783,.171,TEAL,METAL)
    m.box(-8.495,2.066,.768,2.664,1.584,.062,GLASS,GLASSLIT)
    for j in range(7):
        m.box(-9.831+j*.445,2.067,.836,.055,1.645,.072,POST,WOOD)
    for h in (1.298,2.47,2.888):
        m.box(-8.495,h,.821,2.736,.084,.103,POST,WOOD)
    board(m,-8.495,1.234,.971,3.151,.126,.837,PLANK)
    for j in range(5):
        m.box(-9.68+j*.269,1.696,.891,.027,.736,.034,BRASS,BRONZE)
    board(m,-5.471,2.093,.702,2.223,1.724,.164,BRASS,BRONZE)
    print_panel(m,-5.471,2.093,.796,2.116,1.625,1)
    board(m,x,3.839,4.877,3.986,.786,.152,BRASS,BRONZE)
    print_panel(m,x,3.839,4.959,3.888,.689,0)
    for u in (x-1.351,x+1.351):
        m.rod((u,3.686,4.134),(u,3.777,4.905),.067,TEAL,METAL)
    for s in (-1,1):
        v=z+s*2.65
        # Rounded fascia and joinery behind the eaves.
        for j in range(7):
            t=j/7
            h=5.102-1.693*t+.341*t*t
            b=5.102-1.693*(t+1/7)+.341*(t+1/7)**2
            for i in range(22):
                u=x+(i-11)*.367
                m.quad((u,h,z+s*t*2.65),(u+.366,h,z+s*t*2.65),(u+.366,b,z+s*(t+1/7)*2.65),
                       (u,b,z+s*(t+1/7)*2.65),m.pick(['32616a','32525b','2e545b']),ROOF,True)
            m.box(x,h-.128,z+s*t*2.65,7.958,.097,.102,POST,WOOD)
        for i in range(23):
            u=x+(i-11)*.367
            ridge=[(u,5.109-1.693*t+.341*t*t,z+s*2.65*t) for t in np.linspace(0,1,8)]
            chain(m,ridge,.043,'43656b',ROOF)
            if not i%2:
                chain(m,[(a,h-.092,c) for a,h,c in ridge],.087,PLANK,WOOD)
        board(m,x,3.723,v,8.207,.188,.142,TEAL,METAL)
        m.rod((x-4.123,3.647,v+s*.079),(x+4.123,3.647,v+s*.079),.063,BRASS,BRONZE)
        u=x+s*3.241
        sheet(m,[(u,3.536,z-2.237),(u,3.536,z+2.237),(u,5.112,z)],[[0,1,2]],POST,WOOD)
        for j in range(7):
            m.box(u+s*.081,3.883,z+(j-3)*.39,.121,.349,.294,GLASS,GLASSLIT)
        m.rod((x+s*2.559,3.782,3.74),(x+s*2.559,3.246,3.74),.022,IRON)
        lamp(m,x+s*2.559,3.74,2.778,True)
        strand=[]
        for j in range(13):
            f=j/12
            u=x+s*(.227+3.739*f)
            h=3.589-.142*f-.211*sin(f*pi)
            strand.append((u,h,4.838))
            if j%2:
                m.rod((u,h,4.839),(u,h-.084,4.839),.027,INK,METAL,n=5)
                m.ball(u,h-.115,4.839,.049,.064,.049,'ffe1a2',FAIRY,7)
        chain(m,strand,.014,INK,METAL,5)
    m.rod((x-4.126,5.086,z),(x+4.126,5.086,z),.125,TEAL,METAL,n=16)
    board(m,x,2.186,.087,4.716,1.522,.134,TEAL,METAL)
    print_panel(m,x,2.186,.011,4.539,1.357,2,-1)
    seat(m,x,2.93,4.127,.318)
    # Pendant clock faces both directions, suspended from the end truss.
    m.rod((-4.243,3.278,4.232),(-3.126,3.278,4.232),.042,BRASS,BRONZE)
    m.rod((-3.267,3.28,4.232),(-3.267,2.967,4.232),.039,TEAL,METAL)
    disc(m,-3.267,2.513,4.232,.501,.193,TEAL,METAL,32)
    for s in (-1,1):
        ring(m,-3.267,2.513,4.232+s*.11,.456,.036,BRASS,False,28)
        print_panel(m,-3.267,2.513,4.232+s*.114,.886,.886,3,s)


def luggage(m,x,y,z,w,h,d,col):
    board(m,x,y+h/2,z,w,h,d,col,CLOTH,.037,.115)
    for j in (-1,1):
        board(m,x+j*w*.316,y+h/2,z,.092,h+.017,d+.021,POST)
        board(m,x+j*w*.316,y+h*.535,z+d*.51,.093,.117,.033,BRASS,BRONZE)
        for side in (-1,1):
            board(m,x+j*(w/2-.077),y+h*.5+side*(h*.5-.059),z,.176,.121,d+.019,BRASS,BRONZE)
    board(m,x,y+h*.617,z,w+.014,.03,d+.033,INK,METAL)
    chain(m,[(x-.16,y+h,z),(x-.147,y+h+.096,z),(x+.147,y+h+.096,z),(x+.16,y+h,z)],.026,POST)


def boxes(m,x,y,z,w,h,d):
    board(m,x,y+h/2,z,w,h,d,'663a25')
    for i in range(8):
        m.box(x+(i-3.5)*w/8,y+h*.5,z,w/8-.009,h,d+.037,m.pick([PLANK,'b07341','a56942']),WOOD)
    for s in (-1,1):
        board(m,x+s*(w*.5-.134),y+h*.5,z,.178,h+.034,d+.102,IRON,METAL)
        board(m,x,y+h*.5+s*(h*.5-.081),z,w+.021,.161,d+.124,PLANK)
        for side in (-1,1):
            disc(m,x+s*(w*.5-.134),y+h*.5+side*(h*.5-.081),z+d/2+.071,.027,.036,IRON,n=6)
    print_panel(m,x,y+.5*h,z+d*.5+.024,.584,.332,5)


def furniture(m):
    seat(m,-2.49,5.783,3.549,.06)
    for x in (-2.143,8.013):
        lamp(m,x,-.536,3.593)
    for x in (-13.138,13.138):
        lamp(m,x,5.173,3.853)
    # Maritime service locker, handrail rack and canvas-bound life belt.
    for x in (9.93,11.882):
        board(m,x,1.411,.426,.131,2.718,.121,TEAL,METAL)
    board(m,10.906,2.673,.472,2.239,.171,.225,TEAL,METAL)
    board(m,10.906,1.696,.449,1.33,1.738,.114,BLUE,METAL)
    ring(m,10.906,1.746,.665,.628,.157,'ec471b',True)
    ring(m,10.906,1.746,.675,.841,.032,CREAM,False,24)
    for j in range(4):
        a=j*pi/2
        m.rod((10.906+.69*cos(a),1.746+.69*sin(a),.697),
              (10.906+.861*cos(a),1.746+.861*sin(a),.671),.038,CREAM,ROPE)
    boxes(m,9.682,.072,2.065,1.976,1.006,1.534)
    boxes(m,11.658,.071,2.173,1.625,.841,1.429)
    luggage(m,9.43,1.115,2.237,1.307,.632,.799,'704333')
    # Passenger luggage and binoculars in reach of the waiting bench.
    luggage(m,-9.837,.071,5.973,1.421,.91,.889,'66321e')
    luggage(m,-8.488,.071,6.113,.929,.564,.723,'41625b')
    for x in (-10.013,-9.717):
        m.rod((x,1.086,5.789),(x,1.114,6.236),.121,IRON,METAL,.086,14)
        disc(m,x,1.113,6.246,.056,.031,'41586a',PAINT)
    # A low chart table, timetable and folded paper boat from the pixel scene.
    x,z=7.608,5.628
    for i in (-1,1):
        for j in (-1,1):
            m.box(x+i*.978,.524,z+j*.467,.105,.996,.115,TEAL,METAL)
    board(m,x,1.027,z,2.386,.171,1.335,PLANK)
    for j in range(4):
        m.box(x+.389,1.133+.027*j,z,.694,.025,.899,CREAM,PAINT,.057*j)
    for k in (-1,1):
        sheet(m,[(x-1.067,1.431,z),(x-.142,1.431,z),(x-.436,1.121,z+k*.182),
                 (x-.835,1.121,z+k*.182),(x-.618,1.602,z)],[[0,1,2],[0,2,3],[4,3,2]],'fff8de',PAINT)
    # Gangway hinges on the pier rather than levitating at the gunwale.
    start=len(m.rows)
    for j in range(14):
        m.box(4.96,.152+.057*j,-1.389-.213*j,1.71,.121,.219,'976644',WOOD)
    for x in (4.14,5.78):
        for h in (.127,1.048):
            m.rod((x,h,-1.267),(x,h+.808,-4.273),.046,'a29a7d',METAL)
        for j in range(5):
            m.rod((x,.134+.202*j,-1.267-.749*j),(x,1.048+.202*j,-1.267-.749*j),.037,IRON)
    move(m,start,BRIDGE)
    for x in (4.146,5.774):
        disc(m,x,.147,-1.259,.126,.368,INK)


def buoy(m):
    k=len(m.rows)
    m.lathe(0,0,0,[(-.698,.393),(-.18,.656),(.059,.653),(.143,.554),(.236,.452),(.236,0)],RED,PAINT,24)
    m.lathe(0,0,0,[(-.223,.676),(-.109,.676)],CREAM,PAINT,24)
    for i in range(4):
        u,v=cos(i*pi/2),sin(i*pi/2)
        m.rod((u*.439,.191,v*.439),(u*.171,1.361,v*.171),.038,RED,PAINT,n=6)
    m.lathe(0,0,0,[(.483,.217),(.524,.212),(.719,.141),(.857,.138),(.911,.047),(1.286,.028)],BRASS,BRONZE,16)
    m.rod((0,1.284,0),(0,1.426,0),.244,RED,PAINT)
    m.ball(0,1.552,0,.134,.2,.134,'ff7d4f',BUOY,10)
    move(m,k,BELL)


def ferry(m):
    start=len(m.rows)
    # Loft the steel shell through a fine stem, a broad midship and rounded stern.
    frames=[(-6.521,.039,.564),(-6.159,.741,.35),(-5.656,1.286,.19),(-4.964,1.72,.094),
            (-4.256,1.973,.021),(-3.454,2.081,0),(-2.22,2.105,0),(-.956,2.105,0),
            (.956,2.105,0),(2.726,2.105,0),(3.894,2.06,.013),(4.938,1.92,.045),
            (5.486,1.63,.086),(5.734,1.16,.097),(5.811,.664,.119),(5.822,.013,.131)]
    def edge(i,s,h,k=1.):
        x,w,rise=frames[i]
        return V((x*(.64+.36*k),h+rise*(.731+.269*k),s*w*k))
    for s in (-1,1):
        for j in range(len(frames)-1):
            for h,b,r,q,col in [(-1.11,-.274,.789,.941,BRICK),(-.274,.423,.941,1.,BLUE),
                                (.423,.514,1.,1.,'de914c'),(.514,.813,1.,1.,TEAL),(.813,.927,1.,1.,CREAM)]:
                m.quad(edge(j,s,h,r),edge(j+1,s,h,r),edge(j+1,s,b,q),edge(j,s,b,q),col,HULL,True)
            m.rod(edge(j,s,.568),edge(j+1,s,.568),.071,INK,METAL,n=7)
            if j!=7 or s<0:
                for h,c in [(1.217,IRON),(1.58,CREAM)]:
                    m.rod(edge(j,s,h),edge(j+1,s,h),.027,c,PAINT,n=5)
        for i in range(len(frames)):
            m.rod(edge(i,s,.892),edge(i,s,1.585),.036,CREAM,PAINT,n=6)
        for i in range(5,12):
            if i in (7,8):continue
            p=edge(i,s,.049)
            for off in (-1,1):
                m.rod(p+V((off*.172,.789,s*.027)),p+V((off*.103,.238,s*.136)),.023,HEMP,ROPE,n=5)
            ring(m,p.x,p.y,p.z+s*.114,.264,.091,BLACK,False,16)
        for x in (-4.151,-3.112,-2.074,2.911,3.831):
            z=s*(1.949 if x<-4 else 2.037)
            disc(m,x,.181,z,.136,.097,BRASS,BRONZE,12)
            disc(m,x,.181,z+s*.054,.089,.017,INK,PAINT,12)
    for i in range(len(frames)-1):
        m.quad(edge(i,1,.927),edge(i+1,1,.927),edge(i+1,-1,.927),edge(i,-1,.927),'926644',WOOD)
    # Walk-through opening aligned to the ramp, ten lit window bays.
    for s in (-1,1):
        p=s*2.184
        board(m,p,1.851,0,3.236,1.876,3.025,CREAM,HULL,.061,.212)
        for h,col in [(1.138,TEAL),(1.349,RED),(2.634,BLUE)]:
            board(m,p,h,0,3.251,.163 if h!=1.349 else .084,3.038,col,HULL,.021,.226)
        for side in (-1,1):
            for j in range(4):
                x=p+(j-1.5)*.708
                board(m,x,2.012,side*1.52,.643,.869,.083,TEAL,METAL,.022)
                board(m,x,2.016,side*1.567,.529,.732,.029,GLASS,GLASSLIT,.009)
                m.box(x,2.19,side*1.592,.561,.041,.052,BLUE,METAL)
                m.box(x,1.627,side*1.598,.671,.049,.107,BRASS,BRONZE)
                m.box(x+.158,1.94,side*1.592,.024,.574,.042,IRON,METAL)
            for j in (-1,0,1):
                m.box(s*3.812,2.011,j*.811,.062,.92,.689,TEAL,METAL)
                m.box(s*3.852,2.011,j*.811,.033,.823,.544,GLASS,GLASSLIT)
            m.rod((s*.546,.93,1.494*side),(s*.546,2.733,1.494*side),.056,BLUE)
        print_panel(m,p,1.168,1.528,1.516,.293,4)
    board(m,0,2.78,0,8.498,.217,3.718,TEAL,HULL,.052,.53)
    board(m,0,2.929,0,8.406,.114,3.656,CREAM,HULL,.033,.538)
    board(m,-1.869,3.493,0,3.033,1.139,2.796,CREAM,HULL,.075,.315)
    board(m,-1.869,4.096,0,3.469,.142,3.214,TEAL,HULL,.036,.439)
    for s in (-1,1):
        for j in (-1,0,1):
            m.box(-1.872+j*.863,3.554,s*1.41,.777,.695,.078,BLUE)
            m.box(-1.872+j*.863,3.548,s*1.451,.669,.594,.024,GLASS,GLASSLIT)
            m.box(-3.389,3.554,j*.757,.071,.698,.683,BLUE)
            m.box(-3.431,3.554,j*.757,.023,.582,.566,'bfe4df',GLASSLIT)
        for j in range(7):
            u=-.269+.714*j
            m.rod((u,2.952,1.66*s),(u,3.49,1.66*s),.023,CREAM,PAINT,n=5)
        for y in (3.205,3.481):
            m.rod((-.28,y,1.66*s),(4.029,y,1.66*s),.023,CREAM,PAINT,n=5)
        ring(m,.764,3.219,1.715*s,.29,.078,RED,True,20)
        m.ball(-2.883,4.248,1.269*s,.116,.131,.116,'ff5739' if s==1 else '32fbc8',LAMP)
    # Eyebrows and wipers over the bridge glazing, a horn and ventilators.
    for s in (-1,1):
        m.rod((-3.32,3.984,s*1.533),(-.476,3.984,s*1.533),.047,BRASS,BRONZE)
        for j in (-1,0,1):
            u=-1.872+j*.863
            m.rod((u-.154,3.214,1.489*s),(u+.119,3.692,1.489*s),.017,IRON,METAL,n=5)
            m.rod((u+.103,3.39,1.492*s),(u+.125,3.802,1.492*s),.015,INK,METAL,n=5)
        m.lathe(3.326,2.981,s*.877,[(0,.128),(.402,.127),(.481,.217),(.577,.218),(.627,0)],TEAL,HULL,10)
    m.rod((-2.813,4.177,0),(-2.813,4.438,0),.049,IRON)
    m.rod((-2.749,4.407,0),(-3.321,4.407,0),.086,BRASS,BRONZE,.184)
    m.rod((-3.321,4.407,0),(-3.346,4.407,0),.153,INK)
    m.lathe(1.794,2.956,0,[(0,.534),(.126,.511),(1.409,.431),(1.51,.459)],RED,HULL,20)
    for y,r,h,c in [(3.271,.52,.181,CREAM),(4.202,.468,.368,INK),(4.535,.498,.103,IRON)]:
        m.rod((1.794,y,0),(1.794,y+h,0),r,c,METAL,n=20)
    m.rod((-1.8,4.159,0),(-1.8,5.964,0),.051,CREAM,PAINT,.029)
    m.rod((-2.49,5.301,0),(-1.113,5.301,0),.033,CREAM,PAINT,n=7)
    m.ball(-1.8,5.946,0,.092,.11,.092,AMBER,LAMP)
    for x,y in [(-5.983,1.623),(1.629,4.402)]:
        m.cable((-1.8,5.751,0),(x,y,0),.187,.013,INK)
    for j in range(12):
        u,v=j/12,(j+1)/12
        m.quad((-1.8+u,5.475,0),(-1.8+v,5.475,0),(-1.8+v,5.908,0),(-1.8+u,5.908,0),RED,FLAG,True)
    for j in range(8):
        y=1.161+.221*j
        m.rod((4.131,y,-.337),(4.131,y,.337),.032,IRON,n=6)
    for z in (-.337,.337):
        m.rod((4.131,.906,z),(4.131,3.284,z),.034,CREAM,PAINT,n=6)
    for x,z in ((4.649,-.936),(4.702,.944),(-4.544,.812),(-4.544,-.812)):
        m.lathe(x,1.0,z,[(0,.153),(.283,.134),(.314,.194),(.36,.188),(.361,0)],IRON,METAL,10)
    move(m,start,SHIP)


def compose(m):
    m.body=m.body[:0]
    m.sheets=m.sheets[:0]
    shore(m)
    shelter(m)
    furniture(m)
    buoy(m)
    ferry(m)


def editable(scene,mesh,faces):
    from .waterfront import editable_city
    editable_city(scene,mesh,faces,False)


def preview_materials(scene,models):
    from .waterfront import studio_light
    studio_light(scene,models,False)
