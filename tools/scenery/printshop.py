"""Letterpress atelier. Local wall units face +Z before placement around the room."""
from .model import *
from .props import board
from .deep import group, disc, rim, chain, label

DECK,_,PLASTER,GILT,IRONWORK,PAPER,RUG,GLAZE,DIAL,NAME,TICKET,LEDGER=range(78,90)
PRINT,PROOF,STAMP,SHADE,PLANK,LETTERS=90,96,97,98,99,100
WALNUT,CHERRY,HONEY='583123','84472a','b76c37'
PATINA,GOLD,BLACK,WINE,CREAM='21443c','d39949','161d20','85332c','f4e2bc'
SPINES=['204544','a14b31','955b28','743129','3e302a','273947','726840']


def flat(m,x,y,z,w,d,tag,c=CREAM):
    m.quad((x-w/2,y,z+d/2),(x+w/2,y,z+d/2),(x+w/2,y,z-d/2),(x-w/2,y,z-d/2),c,tag)


def frame(m,x,y,z,w,h,art):
    m.box(x,y,z,w,h,.09,CREAM,PAPER)
    m.frame(x,y,z+.04,w,h,WALNUT,.125)
    m.frame(x,y,z+.102,w-.12,h-.12,GOLD,.028,GILT)
    label(m,x,y,z+.052,w-.36,h-.42,PRINT+art)


def bottle(m,x,y,z,h,c):
    r=h*.256
    m.lathe(x,y,z,[(0,r*.85),(.06*h,r),(.59*h,r),(.73*h,.54*r),(.92*h,.51*r),(.94*h,.67*r),(h,.67*r),(h,0)],c,IRONWORK,10)
    m.rod((x,y+h,z),(x,y+h*1.106,z),.46*r,HONEY,WOOD,n=8)
    m.rod((x,y+h*.16,z),(x,y+h*.49,z),r+.005,CREAM,PAPER,n=10)
    m.rod((x,y+h*.37,z),(x,y+h*.41,z),r+.008,WINE,n=10)


def books(m,x,y,z,w):
    while w>.16:
        b=min(w,m.rand(.13,.32))
        h=m.rand(.61,1.06)
        m.book(x+b/2,y,z+m.rand(-.041,.041),b-.012,h,m.pick(SPINES))
        x+=b
        w-=b


def flowers(m,x,y,z,s):
    m.lathe(x,y,z,[(0,.23*s),(.1*s,.27*s),(.43*s,.33*s),(.43*s,.36*s),(.52*s,.36*s),(.52*s,0)],'ae5534',PAINT)
    for i in range(16):
        a=i*2.4
        r=s*m.rand(.14,.57)
        top=(x+r*sin(a),y+s*m.rand(.88,1.64),z+r*cos(a))
        root=(x,y+s*.5,z)
        m.rod(root,top,.012*s,'56702a',n=4)
        for j in range(4):
            p=Vector(root).lerp(Vector(top),.25+j*.16)
            b=a+j*2
            m.leaf(p,p+Vector((.32*cos(b),m.rand(-.16,.24),.32*sin(b)))*s,.097*s,m.pick(['416132','678639','81913a','304a27']))
        if i%3:
            for j in range(5):
                b=j*tau/5
                m.ball(top[0]+.066*s*cos(b),top[1]+.036*s,top[2]+.066*s*sin(b),.083*s,.07*s,.081*s,['e8a944','ce4225','ffe4c1'][i%3],n=6)


def clock(m):
    x=.09
    board(m,x,5.71,.23,1.5,3.94,.51,WALNUT)
    for y,w in [(3.67,1.68),(3.55,1.41),(6.02,1.54),(7.66,1.57),(7.76,1.72)]:
        board(m,x,y,.27,w,.13,.66,CHERRY)
    m.box(x,4.89,.506,1.1,1.82,.048,BLACK)
    m.frame(x,4.89,.551,1.17,1.9,HONEY,.087)
    for i in (-1,1):
        m.rod((x+i*.674,4.01,.54),(x+i*.674,5.87,.54),.051,BRASS,GILT)
        m.ball(x+i*.64,7.97,.25,.116,.15,.116,CHERRY,WOOD)
    disc(m,x,6.82,.55,.891,.22,WALNUT,WOOD,48)
    rim(m,x,6.82,.684,.808,.073,GOLD,GILT,48)
    label(m,x,6.82,.676,1.546,1.546,DIAL)
    for pid,h,w in [(51,.432,.07),(52,.62,.039)]:
        k=len(m.rows)
        m.rod((x,6.72,.71),(x,6.82+h,.71),w,BLACK,end=.009,n=6)
        group(m,k,pid)
    disc(m,x,6.82,.75,.076,.088,GOLD,GILT)
    k=len(m.rows)
    m.rod((x,5.83,.61),(x,4.45,.61),.031,GOLD,GILT)
    disc(m,x,4.45,.613,.258,.08,GOLD,GILT,28)
    rim(m,x,4.45,.656,.213,.024,BRASS,GILT)
    group(m,k,53)


def glazing(m,x,w,n):
    for y,h in [(1.25,2.5),(8.94,1.28)]:
        m.box(x,y,-.2,w,h,.4,'a7b29a',PLASTER)
    label(m,x,5.4,-.138,w,5.8,GLAZE)
    for i in range(n+1):
        u=x+w*(i/n-.5)
        r=.226 if i in [0,n] else .112
        m.box(u,5.4,.003,r,6.03,.398,WALNUT,PLANK)
        m.box(u,5.4,.195,r*.57,6.03,.073,CHERRY,PLANK)
        m.box(u,5.4,.234,.025,5.74,.015,HONEY,PLANK)
        if i>0 and i<n:
            m.box(u,4.21,.257,.084,.311,.062,BRASS,GILT)
            disc(m,u,4.24,.32,.043,.11,GOLD,GILT)
    for y,h,d in [(2.5,.16,.48),(2.36,.13,.39),(6.18,.119,.31),(8.32,.23,.46),(8.5,.09,.62)]:
        m.box(x,y,.041,w+.39,h,d,WALNUT,WOOD)
        m.box(x,y,.055+d/2,w+.43,.039,.032,HONEY,WOOD)
    board(m,x,2.5,.342,w+.77,.135,1.09,CHERRY)
    # Gathered linen at the reveal, pinched by two matching sash ties.
    for side in [-1,1]:
        pts=[];idx=[]
        for j in range(17):
            v=j/16
            breadth=.46+1.09*(1-min(1,v/.69))**2+.37*max(0,(v-.7)/.3)
            for i in range(29):
                u=i/28
                a=u*tau*5
                pts.append((x+side*(w/2+.28-breadth*u),8.55-v*6.24+.06*v*sin(a),.43+(.067+.08*abs(v-.7))*sin(a)+.12*sin(v*5)))
                k=len(pts)-1
                if i*j: idx.extend([[k-30,k-29,k],[k-30,k,k-1]])
        m.mesh(pts,idx+[p[::-1] for p in idx],'d3ae74',CLOTH)
        m.box(x+side*(w/2+.04),4.26,.325,.55,.119,.24,BRASS,GILT)


def clothesline(m):
    def at(t):
        return (1.54+t*10.82,8.124-2.04*t*(1-t),.71)
    chain(m,[at(i/32) for i in range(33)],.022,'583921')
    for t in [0,1]:
        x,y,z=at(t)
        disc(m,x,y,.357,.067,.76,BRASS,GILT)
    for i in range(5):
        x,y,z=at(.097+i*.201)
        w=1.49 if i%2 else 1.596
        h=w*1.43
        sl=.11*(i-2)*.5
        for sign in [-1,1]:
            m.box(x+sign*.45,y+sign*sl*.45,.754,.094,.323,.12,HONEY,PLANK)
            disc(m,x+sign*.45,y+sign*sl*.45,.822,.036,.03,GOLD,GILT,6)
        k=len(m.rows)
        pts=[]; tex=[];faces=[]
        for j in range(11):
            v=j/10
            for side in [-1,1]:
                pts.append((x+side*w/2,y+.055-v*h+sl*side*w/2,.718+v*.11*sin(5*v+i+side)))
                tex.append((side*.5+.5,v))
            if j:
                a=2*j
                faces.extend([[a,a+1,a-1],[a,a-1,a-2]])
        m.mesh(pts,faces+[f[::-1] for f in faces],CREAM,PRINT+[2,0,1,4,3][i],tex)
        group(m,k,54+i)


def shelf(m,x,y,w,mode):
    board(m,x,y,.55,w,.122,1.1,CHERRY)
    for i in (-1,1):
        u=x+i*(w/2-.34)
        m.rod((u,y-.77,.07),(u,y-.054,.93),.048,BLACK)
        m.box(u,y-.43,.063,.12,.78,.08,BLACK,METAL)
    if mode:
        books(m,x-w/2+.08,y+.063,.58,w-.18)
    else:
        for j in range(int(w/.52)):
            bottle(m,x-w/2+.31+j*.52,y+.061,.61,m.rand(.61,.956),m.pick(SPINES))


def wall(m,i,x0,z0,half):
    k=len(m.rows)
    cx,w=[(-6.46,10.52),(1.1,6.8),(4.2,9.1),(-2.55,7.2)][i]
    left,right=cx-w/2,cx+w/2
    glazing(m,cx,w,4 if i%2==0 else 3)
    for a,b in [(-half,left),(right,half)]:
        m.box((a+b)/2,4.79,-.2,b-a,9.58,.4,'a4ab94',PLASTER)
    m.box(0,1.09,.05,half*2,2.18,.132,'563323',PLANK)
    n=round(half*1.24)
    for j in range(n):
        u=2*half*((j+.5)/n-.5)
        m.box(u,1.12,.131,2*half/n-.16,1.61,.052,'69412e',PLANK)
        m.frame(u,1.12,.17,2*half/n-.24,1.52,WALNUT,.057)
    for y,h,d in [(.13,.26,.29),(.28,.062,.31),(2.098,.163,.262),(2.208,.062,.33),(8.82,.12,.24),(9.12,.49,.47),(9.44,.19,.77)]:
        m.box(0,y,.095,2*half,h,d,CHERRY if h<.13 else WALNUT,WOOD)
    for u in [-half+.15,half-.15]:
        m.box(u,4.76,.15,.39,9.52,.537,WALNUT,PLANK)
    if i==0:
        clock(m)
        clothesline(m)
        shelf(m,8.96,3.42,5.69,0)
        frame(m,2.58,3.784,.12,1.56,2.1,5)
        flowers(m,-10.48,2.57,.491,1.035)
        flowers(m,-2.4,2.57,.461,.847)
        books(m,-9.35,2.57,.504,1.47)
    else:
        flowers(m,left+.93,2.57,.491,1.08)
        for a,b in [(-half+.33,left-.39),(right+.39,half-.33)]:
            u=(a+b)/2
            if b-a>5:
                for j in range(3):
                    shelf(m,u,2.74+1.47*j,min(6.3,b-a-.32),j!=1)
                for j in range(3):
                    frame(m,u+1.68*(j-1),7.61,.095,1.28,1.76,(i+j)%6)
            elif i==2:
                m.box(u,3.417,.163,3.12,6.834,.31,PATINA,PLANK)
                m.frame(u,3.434,.348,3.19,6.89,WALNUT,.218)
                for y in (1.87,4.99):
                    for s in [-1,1]:
                        m.frame(u+.685*s,y,.339,1.054,2.69,'44695b',.106)
                disc(m,u+1.18,3.22,.47,.136,.251,GOLD,GILT)
                label(m,u,5.07,.404,1.92,.54,NAME)
            else:
                frame(m,u,5.66,.11,2.41,3.42,i)
                shelf(m,u,2.77,b-a-.28,0)
    # Assign wall + attachments the same cutaway key, independent of movement.
    for t in m.rows[k:]:
        x,z=t[:,:,0].copy(),t[:,:,2].copy()
        t[:,:,0]=x0+[x,z,-x,-z][i]
        t[:,:,2]=z0+[z,-x,-z,x][i]
        t[:,:,8:10]=(i,13)


def drawer(m,x,y,z,w,h):
    c=m.pick(['814326','8f4f2c','95512c','784224','94582f'])
    m.box(x,y,z,w,h,.093,c,WOOD)
    m.frame(x,y,z+.056,w-.085,h-.063,HONEY,.021)
    for s in [-1,1]:
        u=x+s*w*.318
        m.box(u,y,z+.084,.135,.092,.064,BRASS,GILT)
        m.rod((u-.096,y-.023,z+.116),(u+.096,y-.023,z+.116),.024,GOLD,GILT,n=6)
    m.box(x,y,z+.066,.49,h*.68,.034,GOLD,GILT)
    label(m,x,y,z+.088,.424,h*.51,TICKET)


def typecase(m):
    x=-7.78
    board(m,x,.153,-3.62,5.76,.28,2.43,WALNUT)
    for j in range(3):
        m.frame(x+(j-1)*1.837,1.342,-4.826,1.622,1.787,CHERRY,.104)
        m.box(x+(j-1)*1.837,1.342,-4.803,1.613,1.777,.092,WALNUT,PLANK)
    m.box(x,1.34,-3.62,5.62,2.18,2.33,'2e1b17',WOOD)
    for i in range(4):
        m.box(x+(i-1.5)*1.842,1.31,-2.424,.094,2.166,.114,CHERRY,PLANK)
    for i in range(7):
        for j in range(3):
            drawer(m,x+(j-1)*1.84,.442+i*.29,-2.414,1.702,.262)
    for y,w,h,c in [(2.349,5.74,.092,CHERRY),(2.46,5.959,.144,HONEY)]:
        board(m,x,y,-3.62,w,h,2.63,c)
    k=len(m.rows)
    m.box(x,2.598,-3.74,5.36,.124,1.89,WALNUT,WOOD)
    for j in range(5):
        m.box(x,2.764,-2.829-j*.457,5.4,.222,.053,HONEY,WOOD)
    for i in range(13):
        m.box(x+(i-6)*.442,2.76,-3.74,.041,.186,1.8,CHERRY,WOOD)
        if i==12: continue
        for j in range(4):
            u,v=x+(i-5.5)*.442,-3.056-j*.457
            for a in range(m.pick([1,2,3,3])):
                m.box(u+(a-1)*.124,2.741,v,.106,m.rand(.14,.234),.354,m.pick(['827e6d','494e4a','353833']),METAL)
            flat(m,u,2.869,v,.256,.292,LETTERS)
    for t in m.rows[k:]:
        y,z=t[:,:,1].copy()-2.53,t[:,:,2].copy()+2.798
        t[:,:,1]=2.53+cos(.41)*y-sin(.41)*z
        t[:,:,2]=-2.798+sin(.41)*y+cos(.41)*z
    for u in [x-2.48,x+2.48]:
        m.box(u,2.89,-4.34,.191,.748,.176,CHERRY,PLANK)


def legs(m,x,z,w,d,h):
    for i in (-1,1):
        for j in (-1,1):
            u,v=x+i*w/2,z+j*d/2
            m.lathe(u,0,v,[(h*a,b) for a,b in [(0,.122),(.09,.165),(.16,.096),(.54,.128),(.62,.178),(.68,.128),(.72,.155),(1,.155)]],CHERRY,PLANK,10)
            m.rod((u,.041,v),(u,.08,v),.169,BRASS,GILT)
        m.box(x+i*w/2,.24*h,z,.098,.11,d,WALNUT,WOOD)
    m.box(x,.24*h,z,w,.131,.1,WALNUT,WOOD)


def desk(m):
    x=-1.79
    legs(m,x,-1.89,4.44,1.814,1.68)
    m.box(x,1.339,-1.89,4.817,.453,2.062,WALNUT,WOOD)
    for j in range(3):
        drawer(m,x+(j-1)*1.562,1.34,-.815,1.51,.364)
    board(m,x,1.666,-1.89,5.19,.217,2.496,'9b5a31')
    board(m,x,1.799,-1.664,2.76,.042,1.63,PATINA,CLOTH)
    board(m,x,1.861,-1.691,1.826,.081,1.257,'703321',CLOTH)
    for i in [-1,1]:
        m.box(x+i*.446,1.94,-1.69,.86,.084,1.188,CREAM,PAPER)
        flat(m,x+i*.446,1.989,-1.69,.85,1.18,LEDGER)
    flat(m,-1.129,1.997,-1.37,.361,.361,STAMP)
    k=len(m.rows)
    m.lathe(.218,1.78,-1.22,[(0,.165),(.09,.165),(.14,.066),(.246,.072),(.38,.14),(.478,.09),(.48,0)],WINE,WOOD)
    m.rod((.218,1.78,-1.22),(.218,1.87,-1.22),.168,GOLD,GILT)
    group(m,k,59)
    # Brayer and its fork rest on the back edge of the blotter.
    m.rod((-2.71,1.902,-2.778),(-1.916,1.902,-2.778),.124,BLACK,IRONWORK)
    chain(m,[(-2.774,1.91,-2.769),(-2.774,1.91,-2.53),(-1.853,1.91,-2.53),(-1.853,1.91,-2.769)],.028,BRASS,GILT)
    m.rod((-2.298,1.91,-2.532),(-2.298,2.003,-2.296),.061,HONEY,WOOD,.082)
    for j in range(4):
        bottle(m,-4.04+j*.369,1.775,-2.681,.55,SPINES[j])
    board(m,.277,1.811,-2.034,.626,.073,.429,BLACK,METAL)
    m.box(.277,1.864,-2.034,.571,.042,.372,WINE,CLOTH)
    for i in range(3):
        m.rod((-.656+i*.109,1.854,-1.22),(-.581+i*.109,1.854,-2.197),.028,[WINE,HONEY,BLACK][i])
    m.lathe(-3.629,1.775,-1.746,[(0,.313),(.077,.32),(.119,.236),(.166,.101),(.638,.046),(.71,.12),(.805,.048),(1.11,.048)],GOLD,GILT)
    for s in [-1,1]:
        m.rod((-3.629,2.79,-1.746),(-3.629+s*.554,3.06,-1.56),.033,GOLD,GILT)
    board(m,-3.629,3.081,-1.56,1.221,.417,.678,'114330',SHADE,.119,.18)
    board(m,-3.629,2.884,-1.56,1.247,.057,.702,GOLD,GILT)
    board(m,-3.629,2.842,-1.56,1.146,.044,.609,CREAM,LIGHT)
    legs(m,-1.82,2.11,3.106,.721,.647)
    board(m,-1.82,.616,2.11,3.676,.157,1.127,CHERRY)
    board(m,-1.82,.74,2.11,3.566,.148,1.064,'77372a',CLOTH,.053)
    for i in range(19):
        disc(m,-3.423+i*.178,.744,2.648,.028,.012,GOLD,GILT,6)


def press(m):
    x=4.443
    for y,w,h,d,c in [(.14,4.34,.28,3.641,BLACK),(.32,4.124,.095,3.42,PATINA),(.91,3.814,1.131,3.116,PATINA),(1.549,4.331,.221,3.914,BLACK),(1.696,4.489,.144,4.073,CHERRY)]:
        board(m,x,y,-1.62,w,h,d,c,WOOD if c==CHERRY else IRONWORK,.046,.121)
    for s in [-1,1]:
        u=x+s*.929
        m.box(u,.94,-.035,1.48,.806,.098,'16312d',IRONWORK)
        m.frame(u,.94,.021,1.501,.82,'416459',.071,IRONWORK)
        m.frame(u,.94,.024,1.32,.658,GOLD,.022,GILT)
        for j in range(5):
            m.box(u, .725+j*.107,.028,.783,.043,.041,BLACK,METAL)
        for i in [-1,1]:
            v=-1.854+i*.656
            u=x+s*1.519
            m.lathe(u,1.768,v,[(0,.386),(.15,.386),(.22,.291),(.354,.244),(.532,.221),(2.189,.179),(2.33,.232),(2.412,.291),(2.557,.298)],PATINA,IRONWORK,18)
            for a,b,r in [(.153,.221,.326),(.369,.422,.264),(2.243,2.321,.241),(2.414,2.488,.31)]:
                m.rod((u,a+1.768,v),(u,b+1.768,v),r,GOLD,GILT,n=16)
            m.lathe(u,4.817,v,[(0,.186),(.114,.16),(.161,.097),(.214,.144),(.359,.093),(.386,0)],GOLD,GILT)
    for y,w,h,d,c in [(4.321,3.896,.147,2.161,BLACK),(4.416,3.841,.042,2.058,GOLD),(4.628,3.738,.417,2.016,PATINA),(4.863,3.807,.12,2.084,BLACK)]:
        board(m,x,y,-1.854,w,h,d,c,GILT if c==GOLD else IRONWORK)
    m.ball(x,4.871,-1.852,1.372,.493,.9,PATINA,IRONWORK,24)
    m.lathe(x,5.319,-1.85,[(0,.342),(.117,.368),(.149,.199),(.283,.131),(.324,.184),(.427,.128),(.449,0)],GOLD,GILT,18)
    m.box(x,4.66,-.789,2.374,.532,.07,GOLD,GILT)
    label(m,x,4.66,-.748,2.31,.488,NAME)
    for s in [-1,1]:
        for a in [1.351,1.623]:
            disc(m,x+s*a,4.637,-.825,.077,.146,GOLD,GILT,8)
    for y in [2.385,2.93,3.475]:
        m.rod((x-1.21,y,-2.522),(x+1.21,y,-2.522),.256,'252020',IRONWORK,n=24)
    k=len(m.rows)
    for i in range(12):
        y=3.067+i*.137
        m.rod((x,y,-1.246),(x,y+.121,-1.246),.266 if i%2 else .323,'838476' if i%2 else BLACK,METAL,n=16)
    for y,w,h,c in [(3.09,1.078,.224,GOLD),(2.922,2.041,.154,PATINA),(2.779,2.461,.17,BLACK),(2.644,2.349,.109,BRASS)]:
        board(m,x,y,-1.304,w,h,1.353,c,GILT if c in [GOLD,BRASS] else IRONWORK)
    group(m,k,60)
    for u in [x-1.151,x+1.151]:
        m.box(u,1.862,-.615,.207,.181,3.31,BRASS,GILT)
    board(m,x,1.96,-.518,2.43,.151,3.109,BLACK,IRONWORK)
    m.box(x,2.056,-.355,1.731,.044,2.524,CREAM,PAPER)
    flat(m,x,2.087,-.355,1.533,2.322,PROOF)
    for j in range(10):
        disc(m,x+(j-4.5)*.421,1.533,.349,.051,.078,GOLD,GILT,8)
    # Counterweighted hand lever and wooden handle.
    disc(m,2.928,3.578,-.924,.216,.313,GOLD,GILT)
    m.rod((2.928,3.578,-.821),(1.169,4.176,-.673),.096,BLACK,IRONWORK,.044)
    m.rod((1.366,4.108,-.703),(.797,4.32,-.646),.093,CHERRY,WOOD,.138)
    m.ball(.806,4.32,-.646,.145,.145,.145,BRASS,GILT)
    # Flywheel shaft, double rim, curved tapered spokes and offset crank pin.
    cx,cy,z=7.569,2.656,-.851
    m.rod((5.968,cy,-1.66),(cx,cy,-1.66),.229,BLACK,IRONWORK)
    board(m,cx,.071,-1.761,2.04,.142,1.034,BLACK,IRONWORK)
    disc(m,cx,cy,-1.491,.226,1.353,'949180')
    for s in [-1,1]:
        board(m,cx+s*.61,.083,-1.761,.544,.166,.89,BLACK,IRONWORK)
        board(m,cx+s*.61,.179,-1.761,.467,.093,.719,PATINA,IRONWORK)
        m.rod((cx+s*.61,.171,-1.761),(cx,cy,-1.761),.206,PATINA,IRONWORK,.132)
    k=len(m.rows)
    for r,b,c,t in [(1.724,.131,PATINA,IRONWORK),(1.768,.06,GOLD,GILT),(1.601,.032,BRASS,GILT)]:
        rim(m,cx,cy,z+(0 if t==IRONWORK else .109),r,b,c,t,64)
    for j in range(8):
        a=j*tau/8
        path=[(cx+r*cos(a+r*.235),cy+r*sin(a+r*.235),z) for r in [.21,.64,1.108,1.688]]
        for l,(p,q) in enumerate(zip(path,path[1:])):
            m.rod(p,q,[.115,.091,.067][l],PATINA,IRONWORK,[.091,.067,.123][l])
        disc(m,*path[-1][:2],z+.117,.053,.087,GOLD,GILT,8)
    disc(m,cx,cy,z,.394,.51,PATINA,IRONWORK,28)
    for j,r in enumerate([.32,.246,.167,.093]):
        disc(m,cx,cy,z+.254+j*.064,r,.083,[GOLD,BLACK,GOLD,BLACK][j],GILT,8 if j==3 else 24)
    disc(m,cx+1.041,cy+.249,z+.313,.094,.726,HONEY,WOOD)
    disc(m,cx+1.041,cy+.249,z+.683,.113,.069,GOLD,GILT)
    group(m,k,50)


def stock(m,x,y,z,w,h,art):
    for i in range(6):
        m.box(x+m.rand(-.025,.025),y+h*(i+.5)/6,z,w,h/6,w*1.421,m.pick(['d6ad7a','e5c99b',CREAM]),PAPER,m.rand(-.036,.036))
    flat(m,x,y+h+.007,z,w*.87,w*1.32,PRINT+art)


def compose(m):
    m.body=m.body[:0]
    label(m,0,4,0,2,2,101)
    from .waterfront import press_streets
    press_streets(m)
    flat(m,0,0,1.175,27.8,20.45,DECK,'97623e')
    for i,args in enumerate([(0,-8.75,13.6),(-13.6,1.175,9.925),(0,11.1,13.6),(13.6,1.175,9.925)]):
        wall(m,i,*args)
    k=len(m.rows)
    m.box(0,9.728,1.175,27.94,.34,20.6,'946645',WOOD)
    for j in range(7):
        m.box(0,9.21,-8.371+j*3.16,27.14,.727,.522,WALNUT,WOOD)
    for x in [-8.979,9.891]:
        m.pendant(x,7.03,-1.944,9.38,.773,PATINA)
        for j in range(4):
            m.rod((x,7.615+.096*j,-1.944),(x,7.684+.096*j,-1.944),.177-.024*j,GOLD,GILT)
    for t in m.rows[k:]:
        t[:,:,8:10]=(4,13)
    typecase(m)
    desk(m)
    press(m)
    flowers(m,-11.681,0,-3.719,1.871)
    flowers(m,11.617,0,-5.817,1.573)
    for x,z,h in [(10.464,-.576,1.163),(9.923,1.299,.709)]:
        board(m,x,h/2,z,1.972,h,1.683,CHERRY)
        for i in [-1,1]:
            m.box(x+i*.696,h/2,z,.096,h+.014,1.715,BLACK,METAL)
        m.box(x,h*.605,z+.858,.663,.192,.067,GOLD,GILT)
        label(m,x,h*.605,z+.897,.59,.148,TICKET)
        stock(m,x,h+.015,z,1.139,.556,3 if h<1 else 1)
    flat(m,.42,.021,5.968,11.49,5.839,RUG,WINE)
    for i in range(6):
        m.box(-4.536+.176*i,.129,2.959+.173*sin(i*1.71),.218,.258,.221,HONEY,WOOD,i*.3)
    for i in range(3):
        x,z=-7.757+.286*i,5.545+.426*sin(i*3.73)
        m.box(x,.029+i*.032,z,.613,.031,.844,CREAM,PAPER,i*.49)
    flat(m,-7.746,.052,5.55,.479,.703,PRINT+2)
    for s in [-1,1]:
        pts=[(8.47,.011,4.389),(8.57,.521,4.309),(8.67,.203,4.557),(8.639,.25,5.144),(8.639+.613*s,.718,4.943)]
        faces=[[0,1,2],[0,2,3],[2,3,4]]
        m.mesh(pts,faces+[f[::-1] for f in faces],CREAM,PAPER)
    # A thin leather edge makes the mat readable at floor level.
    for s in [-1,1]:
        m.box(.42+s*5.743,.013,5.968,.033,.027,5.842,CREAM,CLOTH)
    m.sheets=np.concatenate([t for t in m.rows if t[0,0,10]==GLAZE])
    m.rows=[t for t in m.rows if t[0,0,10]!=GLAZE]



def editable(scene,mesh,faces):
    from .waterfront import editable_city
    editable_city(scene,mesh,faces,True)


def preview_materials(scene,models):
    from .waterfront import studio_light
    studio_light(scene,models,True)
