"""Build both street styles with Blender 5.3. Pass -- --photo for the PBR version."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_scenery import *

# Fixed world coordinates match mapX, mapZ and the sidewalk step in Farm3D.
PAINT, PAVING, BULB, ROAD, DISTANT, HOUR, MINUTE, TRAM, CAB, STEEL = range(20,30)
iron, brass, ivory, black = '273036','d99b50','f3dfbb','211c20'
jade, wine, blue = '245956','943932','425f73'
F=-4.85
sides=(-1,1)

def block(x,y,z,w,h,d,c,kind=PAINT):
    box((x,y,z),(w,h,d),c,kind)

def ring(x,y,z,r,t,c,kind=PAINT,n=24):
    def pt(i):
        return (x+r*sin(tau*i/n),y+r*cos(tau*i/n),z)
    for i in range(n):
        rod(pt(i),pt(i+1),t,c,kind,n=5)

def letters(label,x,y,z,w,h,c):
    # Convert a centred, extruded shop sign to the same packed geometry as its trim.
    font=bpy.data.curves.new('Sign','FONT')
    font.body=label
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.space_character=1.18
    font.extrude=.012
    font.resolution_u=4
    obj=bpy.data.objects.new('Sign',font)
    scene.collection.objects.link(obj)
    deps=bpy.context.evaluated_depsgraph_get()
    obj=obj.evaluated_get(deps)
    mesh=obj.to_mesh()
    pts=np.array([v.co[:] for v in mesh.vertices])
    pts-=(pts.min(axis=0)+pts.max(axis=0))*.5
    pts*=np.array([w,h,.027])/np.ptp(pts,axis=0)
    shape(pts+[x,y,z],[tuple(f.vertices) for f in mesh.polygons],c,PAINT)
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj.original,do_unlink=True)
    bpy.data.curves.remove(font)

def planter(x,y,z,w):
    block(x,y,z,w,.18,.32,'734232',WOOD)
    block(x,y+.08,z,w+.055,.05,.36,'af6945',PAINT)
    for i in range(round(w*5)):
        p=(x-w*.41+i*w*.82/max(1,round(w*5)-1),y+.15,z)
        spray(p,.24,15,pick(leaves),.064)
        spray((p[0],y+.27,z+.087),.15,10,pick(petals),.059,BLOOM)

def window(x,y,z,w,h,trim,shutters=False,background=False):
    block(x,y,z,w+.21,h+.22,.13,trim)
    block(x,y,z+.072,w,h,.052,'617678',DISTANT if background else GLASS)
    for side in sides:
        block(x+side*(w/2+.09),y,z+.085,.076,h+.22,.14,'deceb0')
        if shutters:
            a=x+side*(w*.5+.29)
            block(a,y,z+.066,.31,h+.1,.106,trim)
            for j in range(12):
                block(a,y+(j-5.5)*h/12,z+.13,.27,.037,.053,rgb(trim,1.25))
    block(x,y,z+.125,.05,h,.066,trim)
    block(x,y+h*.18,z+.124,w,.059,.063,trim)
    block(x,y-h*.5-.09,z+.087,w+.42,.13,.34,'ddc9aa')
    block(x,y+h*.5+.13,z+.057,w+.37,.116,.25,'f0dcba')

def bakery_loaf(x,y,z):
    rock((x,y,z),.215,.21,.108,'d99143',PAINT,10)
    for i in (-1,0,1):
        rod((x+i*.098-.022,y+.061,z+.057),(x+i*.098+.023,y+.011,z+.098),.013,'ffe094',PAINT,n=5)

def cup(x,y,z):
    rod((x,y,z),(x,y+.16,z),.073,'f7e1b4',PAINT,.105,12)
    rod((x,y+.16,z),(x,y+.163,z),.087,'451d10',PAINT,n=12)
    ring(x+.104,y+.084,z,.041,.014,'ffebce',n=10)

def shop(x,w,cafe):
    trim=jade if cafe else wine
    plaster='f6e2b8' if cafe else 'df956f'
    accent='40877d' if cafe else 'b94338'
    top=6.37 if cafe else 6.06
    mid=F-2.08
    roof='455563' if cafe else '934a39'
    # Recess the ground floor to make room for real display shelves.
    block(x,1.65,mid-.44,w,3,3.28,'52342b',WOOD)
    block(x,(top+3.06)/2,mid,w,top-3.06,4.16,plaster,WALL)
    for sign in sides:
        xx=x+sign*(w/2-.15)
        block(xx,1.68,mid,.3,3.02,4.16,trim)
        for j in range(8):
            block(xx,3.3+j*.36,F+.025,.38 if j%2 else .52,.349,.14,'e7c8a6')
        for k in range(2):
            for a in (-1,1):
                z=mid+k*1.92-.96
                xx=x+sign*(w/2+.03)
                y=1.65 if a==-1 else 4.54
                block(xx,y,z,.12,1.76,1.16,trim)
                block(xx+sign*.065,y,z,.054,1.55,1.,'628194',GLASS)
                block(xx+sign*.106,y,z,.07,1.58,.055,trim)
                block(xx+sign*.106,y+.24,z,.07,.058,1.,trim)
                block(xx,y-.9,z,.46,.13,1.34,ivory)
                window(x+sign*w*.27,y,F-4.29,1.13,1.48,trim)
    for y,h,extra,col in ((.29,.25,.19,'907e69'),(2.97,.18,.24,trim),(3.18,.13,.31,ivory),
                            (top-.29,.105,.12,ivory),(top-.115,.09,.29,trim),(top,.16,.49,ivory)):
        block(x,y,mid,w+extra,h,4.16+extra,col)
    for i in range(17):
        block(x+(i-8)*w/17,top-.2,F+.111,.125,.222,.27,ivory)
    # Pitched roofs, individually laid rows, ridge caps, chimney and copper downspouts.
    for sign in sides:
        v=V((0,1.46,-2.37*sign))
        for j in range(10):
            n=13
            for k in range(n):
                p=V((x+(k-(n-1)/2)*(w+.45)/n,top+.08,mid+2.37*sign))+v*((j+.5)/10)
                box(p,((w+.45)/n-.006,v.length/10+.014,.094),rgb(roof,u(.83,1.13)),SLATE,X,v)
        rod((x+sign*w*.493,.24,F+.17),(x+sign*w*.493,top,F+.17),.052,'856343',PAINT)
        for level in (1.,2.7,4.3,5.6):
            block(x+sign*w*.493,level,F+.17,.135,.065,.14,iron)
    rod((x-w*.5-.25,top+1.53,mid),(x+w*.5+.25,top+1.53,mid),.127,roof,PAINT)
    for dx in (-1.68,1.63):
        block(x+dx,top+1.15,mid-.48,.56,1.74,.59,'91523b',PAINT)
        block(x+dx,top+2.,mid-.48,.7,.18,.75,'c8ae90')
        for a in sides:
            rod((x+dx+a*.146,top+2.09,mid-.48),(x+dx+a*.146,top+2.34,mid-.48),.11,brick,PAINT)
    # Three sash windows with shutters, flower boxes and wrought iron balustrade.
    for i in (-1,0,1):
        xx=x+i*w*.316
        window(xx,4.61,F,1.04,1.73,trim,True)
        block(xx,5.68,F+.11,.24,.22,.29,'f9ebcd')
        planter(xx,3.79,F+.3,1.31)
        if i==0:
            block(xx,3.52,F+.31,1.88,.13,.88,ivory)
            for k in range(11):
                rod((xx+(k-5)*.168,3.54,F+.71),(xx+(k-5)*.168,4.25,F+.71),.019,iron,PAINT,n=5)
            block(xx,4.25,F+.71,1.78,.056,.077,iron)
            for a in sides:
                block(xx+a*.84,4.25,F+.356,.056,.057,.71,iron)
    # Projecting fascia, gilded lettering and striped scalloped awnings.
    block(x,2.942,F+.184,w+.06,.575,.31,trim)
    for y in (2.695,3.189):
        block(x,y,F+.345,w-.05,.023,.035,brass)
    letters('CAFE' if cafe else 'BAKERY',x,2.94,F+.374,2.22 if cafe else 3.04,.331,'ffdc8a')
    block(x,1.4,F,1.18,2.45,.24,trim)
    block(x,1.54,F+.132,.879,1.82,.074,'4b7583',GLASS)
    block(x,1.48,F+.198,.034,1.77,.043,trim)
    for y in (1.7,2.18,.87):
        block(x,y,F+.198,.906,.038,.051,trim)
    rod((x+.379,1.05,F+.234),(x+.379,1.399,F+.234),.032,brass,PAINT)
    block(x,.23,F+.345,1.37,.142,.68,'b49d83')
    for a in sides:
        xx=x+a*(w*.25+.21)
        span=w*.5-.84
        block(xx,1.52,F-.69,span,1.99,.045,'8c6852',GLASS)
        block(xx,.45,F-.25,span,.59,1.01,trim)
        for j in range(2):
            y=.76+j*.52
            block(xx,y,F-.16,span,.067,.77,'aa7751',WOOD)
            for i in range(3):
                px=xx+(i-1)*span*.285
                if cafe:
                    cup(px,y+.043,F+.037)
                    rod((px+.23,y+.039,F-.21),(px+.23,y+.33,F-.21),.091,'ab7344',PAINT)
                else:
                    bakery_loaf(px,y+.125,F+.036)
        for i in (-1,0,1):
            block(xx+i*span*.5,1.6,F+.163,.069,1.81,.086,trim)
        block(xx,1.91,F+.17,span,.062,.097,trim)
        rod((xx,2.01,F-.102),(xx,2.59,F-.102),.018,iron,PAINT)
        rod((xx,1.98,F-.102),(xx,2.17,F-.102),.26,brass,PAINT,.08,16)
        rock((xx,1.978,F-.102),.115,.188,.115,'ffe2a3',BULB)
        span+=.196
        v=V((0,-.54,1.08))
        for j in range(9):
            px=xx+(j-4)*span/9
            col=accent if j%2==0 else ivory
            box((px,2.356,F+.54),(span/9,v.length,.037),col,PAINT,X,v)
            block(px,2.027,F+1.087,span/9,.147,.036,col)
            pts=[(px+.5*span/9*cos(t*pi/10),1.959-.116*sin(t*pi/10),F+1.105) for t in range(11)]
            shape(pts,[tuple(range(11))],col,PAINT)
    group('01 • Café | 咖啡馆' if cafe else '02 • Bakery | 面包店')

shop(-6.47,5.52,True)
shop(5.96,6.06,False)

# Curved copper station canopy with slatted bench, rivets and enamel station plate.
cx,cz=-.32,-.93
for a in sides:
    x=cx+a*1.36
    for y,r,h in ((.16,.14,.32),(1.41,.06,2.2),(2.46,.126,.19)):
        rod((x,y-h/2,cz-.47),(x,y+h/2,cz-.47),r,iron,PAINT)
    rod((x,1.97,cz-.47),(x,2.54,cz+.68),.036,iron,PAINT)
    block(cx+a*.91,.23,cz,.09,.46,.54,iron)
    block(cx+a*.91,.76,cz-.25,.081,.79,.101,iron)
    block(cx,2.47,cz+a*.84,3.42,.104,.08,jade)
for i in range(-2,3):
    block(cx,.492,cz+i*.112,2.49,.08,.099,'ac7047',WOOD)
    block(cx,.847+i*.131,cz-.286,2.49,.114,.073,'b27646',WOOD)
for i in range(-6,7):
    ang=i*.099
    box((cx,1.365+1.427*cos(ang),cz+1.427*sin(ang)),(3.38,.063,.145),'548686',PAINT,X,(0,cos(ang),sin(ang)))
    for k in range(-2,3):
        box((cx+k*.823,1.365+1.427*cos(ang),cz+1.427*sin(ang)),(.071,.104,.147),iron,PAINT,X,(0,cos(ang),sin(ang)))
block(cx,2.398,cz+.876,1.54,.354,.067,ivory)
block(cx,2.398,cz+.912,1.49,.303,.029,blue)
letters('TRAM  07',cx,2.398,cz+.953,1.145,.168,ivory)
# Cat asleep on the bench.
for x,y,rx,h,col in ((.379,.691,.337,.37,'bc7841'),(.582,.833,.174,.316,'cc854c'),(.634,.794,.118,.14,ivory)):
    rock((x,y,-.85),rx,h,.172,col,PAINT,12)
for a in sides:
    rod((.59+a*.108,.934,-.84),(.59+a*.13,1.08,-.837),.074,'b26837',PAINT,.008)
    block(.59+a*.063,.86,-.681,.065,.019,.014,black)
# Cast iron street lights.
for x in (-2.04,2.295,-11.6,11.6):
    z=-2.57
    for y,h,r,r2,col in ((.16,.32,.22,.17,iron),(.48,.2,.17,.09,iron),(.66,2.375,.092,.058,iron),
                         (.68,.078,.12,.12,brass),(2.86,.056,.115,.116,brass),(3,.14,.09,.236,iron),
                         (3.14,.56,.182,.279,'ffe3a2'),(3.7,.061,.36,.35,iron),(3.761,.246,.342,.046,iron),(4,.117,.059,.025,brass)):
        rod((x,y,z),(x,y+h,z),r,col,BULB if y==3.14 else PAINT,r2,8)
    for j in range(6):
        d=V((cos(j*tau/6),0,sin(j*tau/6)))
        rod(V((x,3.14,z))+d*.185,V((x,3.7,z))+d*.274,.022,iron,PAINT)
# Post box.
x,z=1.51,.39
for y,h,r,r2,col in ((0,.125,.352,.35,iron),(.125,.222,.304,.274,iron),(.347,1.06,.271,.276,'bd3123'),
                     (1.36,.079,.34,.34,'8c241b'),(1.439,.165,.329,.14,'c53422')):
    rod((x,y,z),(x,y+h,z),r,col,PAINT,r2,20)
block(x,1.145,z+.27,.384,.079,.052,black)
block(x,1.212,z+.291,.43,.055,.115,wine)
block(x,.831,z+.27,.268,.247,.041,ivory)
for j in range(3):
    block(x,.766+.054*j,z+.293,.189,.012,.009,iron)
# Cantilever street clock, pivot also used by the runtime clock hands.
qx,qy,qz=-3.06,4.01,-4.39
block(qx-.58,qy+.87,qz-.15,1.37,.077,.088,iron)
rod((qx,qy+.51,qz-.15),(qx,qy+.88,qz-.15),.039,brass,PAINT)
rod((qx,qy,qz-.24),(qx,qy,qz),.548,iron,PAINT,n=36)
rod((qx,qy,qz),(qx,qy,qz+.014),.482,ivory,PAINT,n=36)
ring(qx,qy,qz+.021,.479,.023,brass,n=32)
for i in range(12):
    t=i*pi/6
    box((qx+.383*sin(t),qy+.383*cos(t),qz+.032),(.032,.087 if i%3 else .136,.027),iron,PAINT,(cos(t),-sin(t),0),(sin(t),cos(t),0))
group('03 • Station | 车站与路灯')

# Bistro terrace, cake stand, folding menu board and bicycle with spokes.
for x in (-7.76,-5.13):
    z=-2.64
    for y,h,r,c in ((.17,.065,.283,iron),(.23,.708,.047,iron),(.904,.091,.48,'b37b4f')):
        rod((x,y,z),(x,y+h,z),r,c,PAINT,n=18)
    for a in sides:
        cup(x+a*.238,1.003,z)
        u0=x+a*.718
        rod((u0,.556,z),(u0,.63,z),.239,'a06d45',WOOD,n=14)
        for b in sides:
            rod((u0+a*.172,.17,z+b*.163),(u0+a*.217,1.16,z+b*.153),.028,iron,PAINT)
            rod((u0-a*.163,.17,z+b*.165),(u0-a*.141,.59,z+b*.149),.023,iron,PAINT)
        for k in range(3):
            block(u0+a*.212,.898+.115*k,z,.055,.094,.417,'ab7046',WOOD)
    rod((x,1.,z),(x,1.25,z),.076,blue,PAINT,.044)
    spray((x,1.31,z),.105,15,'ea8268',.077,BLOOM)
block(-9.14,.78,-2.126,.741,1.134,.12,oak,WOOD)
block(-9.14,.78,-2.05,.631,1.009,.041,'242e2d')
letters('MENU',-9.14,1.09,-2.015,.497,.101,ivory)
for j in range(6):
    block(-9.14,.467+.082*j,-2.019,u(.25,.47),.011,.025,ivory)
for x in (3.58,4.705):
    ring(x,.57,-2.41,.375,.037,iron)
    ring(x,.57,-2.41,.329,.013,'b8ad93')
    for j in range(12):
        rod((x,.57,-2.41),(x+.337*sin(j*pi/6),.57+.337*cos(j*pi/6),-2.41),.008,'acac99',PAINT,n=4)
pts=[(3.58,.57),(4.04,.55),(3.91,1.06),(4.56,1.08),(4.705,.57),(4.53,1.287)]
for i,j in ((0,1),(1,2),(0,2),(1,3),(2,3),(3,4),(3,5)):
    rod((*pts[i],-2.41),(*pts[j],-2.41),.034,'386671',PAINT)
block(3.892,1.096,-2.41,.318,.081,.164,timber,WOOD)
block(4.53,1.287,-2.41,.052,.054,.48,iron)
ring(4.04,.55,-2.34,.113,.023,iron,n=12)
for x in (8.28,9.77,-10.68):
    planter(x,.304,-2.264,1.445)
group('04 • Terrace | 露天座椅与单车')

# Staggered limestone flags with narrow joints and granite curb.
block(0,-.128,0,55,.25,53,'58585b',ROAD)
block(0,.046,-5.56,35,.092,7.47,'867f74',PAVING)
for j in range(14):
    for k in range(-18,19):
        block(k*.79+.395*(j%2),.124,-2.186-j*.517,.781,.072,.508,rgb('b7aea1',u(.84,1.061)),PAVING)
for k in range(-24,25):
    block(k*.994,.087,-1.853,.986,.174,.246,rgb('ccc3b8',u(.85,1.07)),PAVING)
    for z in (-1.585,5.62):
        block(k*.994,.004,z,.98,.016,.256,'797777',PAVING)
    if k%3==0:
        block(k,.004,2.94,1.32,.015,.082,'dbc898')
for x in (-8.1,6.4):
    block(x,.005,-1.351,1.065,.017,.38,iron)
    for i in range(17):
        block(x+(i-8)*.06,.017,-1.351,.023,.023,.359,'555453')
for a in (-1,1):
    block(0,.394,-10.761+a*.517,38,.118,.079,'8e867d')
for i in range(-31,32):
    block(.613*i,.177,-10.761,.23,.35,1.67,'69534a',WOOD)
for z in (-10.85,-10.57):
    block(0,3.706,z,40,.016,.016,iron)
for i in range(-3,4):
    block(i*5.75+2.9,2.16,-11.62,.108,4.32,.106,iron)
    block(i*5.75+2.9,3.76,-10.95,.074,.071,1.67,iron)
group('05 • Pavement | 石板路与轨道')

# A second, staggered street seen through the opening behind the tram.
def house(x,z,w,h,far=False):
    start=len(vertices)
    c=pick(['cda783','cfb89a','b47a60','9b9993','bfad9e','e6c8a0'])
    col=pick(['454d54','7b5247','44545a'])
    block(x,h*.5,z-1.6,w,h,3.2,c,WALL)
    block(x,h,z-1.6,w+.154,.195,3.41,ivory)
    block(x,h+.43,z-1.6,w+.12,.86,3.36,col)
    block(x+w*.32,h+1.,z-1.309,.539,1.2,.67,c)
    for j in range(max(1,int(h/2.05))):
        for i in (-1,0,1):
            xx=x+i*w*.296
            y=h-1.239-2.05*j
            if far:
                block(xx,y,z,.785,1.196,.079,pick(['49545b','565b60','47434a']),DISTANT)
                block(xx,y-.618,z,.937,.076,.186,ivory)
            else:
                window(xx,y,z,.84,1.31,col,background=True)
    tag_tree(start,x,z)
for i in range(-5,6):
    house(i*4.426+1.7,-13.266,4.38,u(4.86,8.05))
    house(i*4.79,-18.34,4.775,u(8.31,12.47),True)
    house(i*4.79,18.81,4.775,u(5.52,10.71),True)
for a in sides:
    house(a*13.44,-5.823,5.76,6.61)
    house(a*18.734,-4.756,4.74,7.874)
start=len(vertices)
block(-.86,6.01,-17.82,2.527,11.97,2.48,'c6b192',WALL)
for y in (9.023,11.87):
    block(-.86,y,-17.82,2.81,.202,2.84,ivory)
for x in (-1.378,-.342):
    block(x,10.51,-16.53,.61,1.57,.063,iron)
    rod((x,11.29,-16.612),(x,11.29,-16.488),.305,iron,PAINT,n=14)
rod((-.86,11.97,-17.82),(-.86,15.48,-17.82),1.87,'415b5e',PAINT,.073,8)
rod((-.86,15.48,-17.82),(-.86,16.27,-17.82),.048,brass,PAINT)
tag_tree(start,-.86,-17.82)
group('06 • Skyline | 屋顶和钟楼')

def street_tree(x,z,h):
    start=len(vertices)
    p=V((x,0,z))
    rod(p,p+Y*2.746,.207,timber,BARK,.112,10)
    for j in range(8):
        a=2.4*j
        d=V((sin(a),0,cos(a)))
        q=p+Y*u(1.86,2.509)
        b=q+Y*(h*.287)+d*u(.5,1.109)
        rod(q,b,.101,timber,BARK,.043)
        for k in range(4):
            t=u(0,tau)
            v=b+V((cos(t)*.748,u(.34,1.47),sin(t)*.789))
            rod(b,v,.048,oak,BARK,.016,6)
            for i in range(4):
                w=v+V((u(-.5,.5),u(.04,.97),u(-.5,.5)))
                rod(v,w,.023,oak,BARK,.008,5)
                spray(w,.894,68 if PHOTO else 43,pick(leaves),.19)
    tag_tree(start,x,z)
for x,z in [(-10.272,-3.643),(10.21,-3.41),(-2.65,-8.09),(2.19,-8.75),(-9,9),(9.72,10.23)]:
    street_tree(x,z,6.7 if abs(x)>5 else 4.7)
group('07 • Plane trees | 行道树')

# All cars and their fittings share one moving range. The renderer translates
# them together after the opaque layer, without baking them into the road.
for x in (-3.97,0,3.97):
    z=-10.76
    for y,h,w,d,c in ((.82,.36,3.69,1.41,iron),(1.32,.825,3.788,1.508,'b53422'),
                      (2.289,1.126,3.785,1.49,'ebce98'),(2.854,.146,3.93,1.635,'304849'),
                      (3.016,.203,3.45,1.31,'58615e')):
        block(x,y,z,w,h,d,c,TRAM)
    for a in sides:
        for i in range(-2,3):
            block(x+i*.717,2.28,z+a*.761,.611,.86,.067,'364957',CAB)
            block(x+i*.717,2.481,z+a*.806,.631,.04,.056,iron,TRAM)
        block(x,1.574,z+a*.758,3.78,.079,.039,brass,TRAM)
        block(x+a*1.895,2.27,z,.036,.822,1.217,'537076',CAB)
        rod((x+a*1.18,.701,z-.671),(x+a*1.18,.701,z+.671),.265,iron,STEEL,n=12)
    for i in sides:
        rod((x+i*.631,3.101,z),(x,3.66,z),.021,iron,STEEL)
group('08 • Tram | 电车')
for k,l,d in ((HOUR,.241,.056),(MINUTE,.359,.084)):
    block(qx,qy+l/2,qz+d,.037,l,.028,iron,k)
group('09 • Hands | 街钟指针')
if PHOTO:
    export('town-photo','town','小镇街角-写实.blend')
else:
    export('town','town','小镇街角-美术.blend')
