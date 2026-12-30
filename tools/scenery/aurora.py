"""Aurora lake. Y up, the ice lies at -.16 below the walking path."""
from .model import *
from .deep import group, disc, rim, label, chain
from .props import board
from .watermill import beam
from .watermill_grove import fir

SNOW, SKYDOME, ROCK, BRASSWORK, ENAMEL, DIAL, GLOW, EMBER, RIME, TRACE = range(78,88)
RIDGE, RANGE, SUMMIT, ICE_CRACK, BUBBLE, STRIPE = range(88,94)
CEDAR, OILED, BIRCH, RED, BLUE, COLD = '96582d','553229','c98a48','ad422a','204353','d5e6fc'
COPPER='d59350'
V=Vector


def shore(x):
    return 2.32-.016*x*x+.193*sin(.65*x)+.104*sin(x*1.47)


def grade(x,z):
    # An oval basin, with an uninterrupted snow shelf under the equipment.
    d=min(z-shore(x)+max(0,abs(x)-10)**2*.016,5)
    far=-z-16.4+.012*x*x-.67*sin(.58*x)
    d=max(d,far,abs(x)-17.24)
    ridge=max(0,min(1,max((abs(x)-10)*.151,(z-7.6)*.161,(-z-16.)*.172)))
    return max(-.69,min(0,d*.399-.16))+ridge*(.77+.49*sin(.73*x+.32*z)+.24*sin(z*.82)+.14*cos(1.7*x-.63*z))


def snowrock(m,x,z,r):
    y=grade(x,z)-r*.143
    h=r*m.rand(.45,.79)
    a=m.rand(0,tau)
    ring=[(r*m.rand(.8,1.18)*cos(a+i*tau/8),r*.79*sin(a+i*tau/8)) for i in range(8)]
    for j,sections in enumerate((((-.49,.741),(.34,1.),(.81,.773),(.962,.533)),
                                 ((.652,.939),(.914,.869),(1.108,.491),(1.168,.01)))):
        pts=[];faces=[]
        for k,(dy,w) in enumerate(sections):
            for i,(dx,dz) in enumerate(ring):
                pts.append((x+w*dx,y+h*(dy+m.rand(-.093,.091)),z+w*dz))
                if k:
                    u,v=k*8+i,k*8+(i+1)%8
                    faces.extend([(u-8,u,v),(u-8,v,v-8)])
        m.mesh(pts,faces,COLD if j else m.pick(['405264','34404a','514f54']),SNOW if j else ROCK)


def mountains(m):
    # Ridges rise at either end of the pass. Vertical gullies share crest vertices.
    for layer in range(3):
        n=336
        v=[];fs=[]
        for i in range(n):
            a=i*tau/n
            b=a+.52*layer
            peaks=3.11*abs(sin(b*4+.67))
            h=3.59+layer*2.61+peaks+.84*sin(11*b)+.54*sin(26*b)+m.rand(-.48,.44)
            if layer==2:
                h+=4.34*max(0,cos(a-.464))**109+3.51*max(0,cos(a+.519))**116
            h-=max(0,cos(a))**44*(1.72+layer*.98)
            for j in range(12):
                t=j/11
                r=19.49+2.14*layer+6.2*t+.84*cos(13*b)+1.279*sin(24*b+.91*t)+m.rand(-.46,.46)
                v.append((r*sin(a),-1.9+(h*.746+1.9)*t**1.24+m.rand(-.24,.24),-r*cos(a)))
                if j:
                    k=i*12+j
                    l=(i+1)%n*12+j
                    fs.extend([(k-1,l-1,l),(k-1,l,k)])
        m.mesh(v,fs,['495d75','536986','61799a'][layer],RIDGE+layer)


def basin(m):
    label(m,0,0,-31,2,2,SKYDOME)
    mountains(m)
    # Sample the two banks finely. The ice cuts the shore mesh at its actual level.
    xx=[-30,-26,-23,-21]+[i*.4 for i in range(-49,50)]+[21,23,26,30]
    zz=[-30,-26,-23,-21]+[i*.4 for i in range(-49,-20)]+[-7,-4,-3]+[i*.32 for i in range(-8,31)]+[11,13,15,17,19,22,25,28,30]
    n=len(xx)
    verts=[];faces=[]
    for j,z in enumerate(zz):
        for i,x in enumerate(xx):
            verts.append((x,grade(x,z),z))
            if i and j:
                k=j*n+i
                faces.extend([(k-n-1,k-1,k),(k-n-1,k,k-n)])
    m.mesh(verts,faces,'e0ebfc',SNOW)
    m.quad((-18,-.16,3.1),(18,-.16,3.1),(18,-.16,-18),(-18,-.16,-18),'427084',WATER)
    for i in range(82):
        a=tau*i/82
        x=22.38*sin(a)+m.rand(-1.19,1.19)
        z=-21.4*cos(a)+m.rand(-1.11,1.11)
        fir(m,x,grade(x,z),z,m.rand(2.47,5.32),False)
    for i in range(46):
        x=m.rand(-17.6,17.6)
        z=-17.41+.011*x*x-m.rand(.31,2.71)
        fir(m,x,grade(x,z),z,m.rand(1.69,3.8),False)
    for side in (-1,1):
        for i in range(14):
            x=side*m.rand(14.1,18.5)
            z=m.rand(-12,14)
            if grade(x,z)<-.1:x=side*18.03
            fir(m,x,grade(x,z),z,m.rand(3.6,7.72),i%4==0)
        for x,z,h in [(10.87,4.21,6.34),(12.74,1.74,5.09),(10.18,2.08,3.047),(13.44,6.83,7.76),(8.44,10.72,5.36)]:
            fir(m,x*side,grade(x*side,z),z,h,True)
        for i in range(42):
            x=m.rand(-17,17)
            z=shore(x)+m.rand(.046,.346) if side>0 else -16.38+.012*x*x+m.rand(-.67,.146)
            if side>0 and -5<x<4 and i%4!=0:continue
            snowrock(m,x,z,m.rand(.145,.83))
        for i in range(29):
            snowrock(m,side*m.rand(9.24,15.6),m.rand(.4,10.),m.rand(.31,1.041))
    for i in range(36):
        x=m.rand(-12,12)
        z=m.rand(-14.5,1.34)
        a=m.rand(0,tau)
        length=m.rand(.9,4.94)
        def fracture(x,z,a,r,depth):
            for j in range(7):
                a+=m.rand(-.56,.56)
                dx,dz=r*cos(a)/7,r*sin(a)/7
                w=(.009 if depth else .0036)*(1.2-j*.122)
                u,v=w*sin(a),-w*cos(a)
                m.quad((x-u,-.153,z-v),(x+u,-.153,z+v),(x+dx+u,-.153,z+dz+v),
                       (x+dx-u,-.153,z+dz-v),'b2dfec',ICE_CRACK,True)
                x+=dx
                z+=dz
                if depth and j in (2,5):fracture(x,z,a+m.pick([1.,-1.]),r*.32,0)
        fracture(x,z,a,length,1)
    for i in range(132):
        x=m.rand(-13,13)
        z=m.rand(-14.5,1.82)
        for j in range(4):
            r=m.rand(.014,.086)
            m.ball(x+m.rand(-.15,.15),-.158,z+m.rand(-.16,.16),r,.004,r*.84,'b5eeef',BUBBLE,6)


def lantern(m,x,y,z,s):
    def turn(sections,c,kind=METAL):
        m.lathe(x,y,z,[(a*s,r*s) for a,r in sections],c,kind,16)
    turn([(0,.01),(0,.293),(.057,.321),(.156,.271),(.202,.224)],IRON)
    turn([(.153,.281),(.18,.312),(.224,.271)],BIRCH,BRASSWORK)
    turn([(.199,.214),(.329,.263),(.566,.213),(.779,.187)],'ffb354',GLOW)
    turn([(.763,.226),(.813,.327),(.866,.268),(.927,.142),(1.065,.139),(1.092,.017)],IRON)
    turn([(.874,.274),(.955,.223),(.972,.139)],COLD,RIME)
    for side in (-1,1):
        chain(m,[(x+s*d*side,y+s*h,z) for d,h in [(.231,.138),(.331,.292),(.331,.697),(.21,.909)]],.034*s,IRON)
    rim(m,x,y+s*.939,z,.296*s,.017*s,COPPER,BRASSWORK,20)
    for i in range(6):
        a=i*tau/6
        m.rod((x+.25*s*cos(a),y+.224*s,z+.25*s*sin(a)),(x+.213*s*cos(a),y+.796*s,z+.213*s*sin(a)),.012*s,IRON,n=5)


def lookout(m):
    x,z=-7.24,3.032
    for dx in (-1.104,1.104):
        for dz in (-.55,.55):
            m.box(x+dx,.392,z+dz,.191,.961,.174,OILED,WOOD)
            m.box(x+dx,.14,z+dz,.245,.186,.238,IRON,METAL)
    for side in (-1,1):
        beam(m,(x-side*1.1,.171,z+.541),(x+side*1.1,.706,z+.541),.126,c=CEDAR)
        board(m,x,.733,z+.671*side,2.71,.199,.135,OILED)
    for i in range(7):
        board(m,x,.896,z+(i-3)*.231,2.803,.163,.224,m.pick([CEDAR,BIRCH,'99552c']))
    board(m,x,.995,z-.57,2.687,.109,.479,COLD,RIME,.039)
    lantern(m,x-1.01,.98,z+.27,.78)
    # Brass spotting scope with a split clamp and tripod head.
    x+=.312
    for i in range(3):
        a=2*pi*i/3
        foot=(x+.614*cos(a),.962,z+.57*sin(a))
        m.rod(foot,(x,2.146,z),.048,BIRCH,WOOD,.077,8)
    m.lathe(x,2.055,z,[(0,.19),(.096,.207),(.186,.123),(.37,.12)],IRON,METAL)
    a=V((x,2.497,z))
    d=V((-.701,.391,-.592)).normalized()
    for lo,hi,r,c,tag in [(-.96,-.662,.089,IRON,METAL),(-.71,-.19,.128,BIRCH,BRASSWORK),
                          (-.27,.77,.178,BLUE,ENAMEL),(.734,.969,.212,BIRCH,BRASSWORK),
                          (.962,.991,.169,'256694',GLASS),(-.147,.049,.203,IRON,METAL)]:
        m.rod(a+d*lo,a+d*hi,r,c,tag,n=20)
    for t in (-.237,.389,.659):
        m.rod(a+d*t,a+d*(t+.041),.184,'e7b868',BRASSWORK,n=20)


def chimes(m):
    x,z=-4.27,3.136
    board(m,x-.538,1.244,z,.172,2.56,.19,OILED)
    board(m,x,2.436,z,1.73,.171,.236,CEDAR)
    board(m,x,2.546,z,1.831,.123,.289,COLD,RIME,.049)
    beam(m,(x-.538,1.881,z),(x-.101,2.43,z),.116,c=CEDAR)
    for h in (.211,.436,1.894,2.428):
        m.box(x-.538,h,z,.19,.073,.218,IRON,METAL)
    for i,(xx,y,s) in enumerate([(-4.23,1.492,1.),(-3.673,1.688,.794)]):
        k=len(m.rows)
        chain(m,[(xx,2.371,z),(xx,y+.438*s,z)],.018,IRON)
        rim(m,xx,y+.434*s,z,.073,.023,BIRCH,BRASSWORK,12)
        m.lathe(xx,y,z,[(h*s,r*s) for h,r in [(0,.194),(.044,.21),(.128,.149),(.342,.124),(.395,.073),(.402,.01)]],
                'd29a46',BRASSWORK,24)
        m.ball(xx,y-.019,z,.041,.096,.041,IRON,METAL,8)
        m.lathe(xx,y,z,[(.072*s,.191*s),(.094*s,.18*s)],'7c4422',BRASSWORK)
        group(m,k,50+i)


def bench(m):
    x,z=5.126,4.303
    for side in (-1,1):
        xx=x+side*1.331
        board(m,xx,.069,z,.317,.179,1.21,OILED)
        for dz in (-.443,.443):
            board(m,xx,.422,z+dz,.157,.723,.161,IRON,METAL)
        board(m,xx,.69,z,.191,.135,1.259,IRON,METAL)
        beam(m,(xx,.441,z-.448),(xx,1.73,z-.714),.143,c=OILED)
        board(m,xx,1.086,z,.193,.105,1.167,CEDAR)
        m.rod((xx,.762,z+.423),(xx,1.071,z+.423),.046,IRON)
    for j in range(5):
        board(m,x,.79,z+(j-2)*.21,3.459,.123,.207,m.pick([CEDAR,'af653a',BIRCH]))
    for j in range(3):
        board(m,x,1.148+j*.222,z-.502-j*.042,3.476,.201,.118,CEDAR)
        for s in (-1,1):disc(m,x+s*1.327,1.148+j*.222,z-.43-j*.042,.036,.023,IRON,n=8)
    board(m,x,1.714,z-.582,3.573,.112,.206,COLD,RIME,.039)
    board(m,x,.866,z-.382,3.397,.064,.268,COLD,RIME)
    # Plaid wool blanket follows the seat, bends over the lip and hangs down.
    profile=[(-.4,.91),(.26,.901),(.494,.91),(.551,.875),(.583,.76),(.593,.51),(.613,.389)]
    for i in range(16):
        def point(i,j):
            dz,h=profile[j]
            return (x+.374+i*.047,h+.016*sin(i*1.62),z+dz+.033*sin(i*.938)*j/6)
        for j in range(len(profile)-1):
            m.quad(point(i,j+1),point(i+1,j+1),point(i+1,j),point(i,j),RED,CLOTH,True)
        f=point(i,6)
        m.rod(f,(f[0]+.013,f[1]-.099,f[2]+.028),.012,'dcc190',CLOTH,n=4)


def instrument(m):
    x,z=.065,4.174
    for side in (-1,1):
        xx=x+.57*side
        board(m,xx,.067,z,.135,.117,1.711,OILED)
        chain(m,[(xx,.069,z+.776),(xx,.097,z+.959),(xx,.216,z+1.043),(xx,.34,z+1.049)],.057,'986630',BRASSWORK)
        board(m,xx,.18,z,.126,.166,1.127,IRON,METAL)
    for i in range(6):board(m,x,.282,z+(i-2.5)*.207,1.663,.14,.202,CEDAR)
    board(m,x,.817,z,1.374,.941,.962,OILED)
    board(m,x,.834,z+.473,1.251,.751,.084,BLUE,ENAMEL)
    for i in (-1,1):
        for j in (-1,1):disc(m,x+i*.565,.834+j*.303,z+.529,.027,.03,BIRCH,BRASSWORK,n=8)
        board(m,x+i*.682,.823,z,.054,.923,.952,CEDAR)
        board(m,x+i*.623,1.292,z,.137,.062,.997,IRON,METAL)
    board(m,x,1.323,z-.176,1.44,.128,.579,COLD,RIME,.048)
    for i in range(6):
        board(m,x+.358,.579+i*.055,z+.532,.381,.026,.046,'13202c',METAL)
    disc(m,x-.197,.857,z+.555,.309,.083,IRON)
    rim(m,x-.197,.857,z+.607,.278,.027,'e5ad56',BRASSWORK)
    label(m,x-.197,.857,z+.615,.528,.528,DIAL)
    disc(m,x+.354,1.036,z+.564,.124,.096,'d9a361',BRASSWORK)
    disc(m,x+.354,1.036,z+.632,.095,.072,IRON)
    m.lathe(x+.502,1.288,z-.24,[(0,.096),(.193,.086),(.238,.032),(1.049,.021)],BRASS,BRASSWORK)
    m.ball(x+.502,2.349,z-.24,.053,.054,.053,'ff7d32',EMBER)
    chain(m,[(x-.681,.617,z),(x-1.046,.398,z-.167),(x-1.319,.034,z-.762),(x-1.63,.027,2.87)],.029,IRON)
    m.lathe(x-1.63,0,2.87,[(0,.191),(.066,.229),(.151,.165),(.156,0)],'8398a5',METAL)


def provisions(m):
    x,z=7.565,4.527
    board(m,x,.326,z,1.393,.687,.984,CEDAR)
    for i in range(6):
        board(m,x,.098+i*.11,z+.489,1.373,.108,.061,m.pick([CEDAR,'a6683a']))
    board(m,x,.721,z,1.489,.124,1.076,OILED)
    for s in (-1,1):
        board(m,x+s*.521,.389,z,.083,.807,1.09,IRON,METAL)
    board(m,x,.659,z+.565,.151,.213,.054,COPPER,BRASSWORK)
    x-=.281
    m.lathe(x,.797,z,[(0,.168),(.029,.19),(.62,.19),(.689,.127),(.718,.127)],RED,ENAMEL)
    m.lathe(x,1.446,z,[(0,.16),(.202,.157),(.219,0)],'c4c9c6',METAL)
    m.lathe(x+.624,.793,z+.117,[(0,.158),(.249,.177),(.282,.186),(.286,.152),(.234,.148),(.234,0)],'5893a2',ENAMEL)
    rim(m,x+.822,.945,z+.12,.091,.022,'5396a3',ENAMEL,14)
    x,z=8.15,3.197
    board(m,x,.647,z,.176,1.341,.173,OILED)
    board(m,x,1.226,z,.711,.117,.706,CEDAR)
    for s in (-1,1):
        beam(m,(x,.79,z),(x+.281*s,1.219,z),.073,c=CEDAR)
    lantern(m,x,1.287,z,1.114)
    for x,z in [(-9.32,3.776),(-2.593,2.976),(2.221,3.184),(9.35,2.693)]:
        board(m,x,.493,z,.141,1.021,.145,OILED)
        for y,c in ((.663,RED),(.767,'fff5db'),(.871,RED)):
            m.box(x,y,z,.151,.108,.153,c,STRIPE)
        m.ball(x,1.003,z,.145,.101,.147,COLD,RIME,8)
    for x,z in [(8.986,3.95),(-9.04,4.07)]:
        for s in (-1,1):
            start=(x+s*.107,0,z)
            tip=(x+s*.397,2.852,z-.29)
            beam(m,start,tip,.151,.074,RED if s==1 else BIRCH,ENAMEL)
            chain(m,[tip,(tip[0],2.99,z-.258),(tip[0],3.064,z-.149)],.064,IRON)
            board(m,x+s*.219,1.136,z-.043,.143,.368,.159,IRON,METAL)


def compose(m):
    m.body=m.body[:0]
    basin(m)
    lookout(m)
    chimes(m)
    instrument(m)
    bench(m)
    provisions(m)
    # A bounded set of transient prints, updated from 2D trail positions.
    k=len(m.rows)
    for i in range(32):
        label(m,0,-1,0,.27,.31,TRACE)
        m.rows[-1][:,:,11]=60+i
    m.sheets=np.concatenate(m.rows[k:])
    del m.rows[k:]


def editable(scene,mesh,faces):
    """Give both bells independent pivots and keep the valley walls editable."""
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    x=faces[:,0]
    groups=np.select([x<-5.97,x<-3,x<2.04,x<6.901],[1,2,3,4],0)
    names={0:'Provisions and skis',1:'Lookout',2:'Chime post',3:'Hydrophone',4:'Bench',
           5:'Runtime proxies',50:'Large bell',51:'Small bell',76:'Lake ice',78:'Snowdrifts',
           80:'Shore stones',88:'Foothills',89:'Pass',90:'Peaks',91:'Ice fractures',92:'Bubbles'}
    for t in (76,78,80,88,89,90,91,92):groups[tag==t]=t
    groups[np.isin(tag,[SKYDOME,TRACE])]=5
    for pid in (50,51):groups[part==pid]=pid
    tree=np.isin(tag,[BARK,PINE,96])
    groups[tree]=100+faces[tree,8]+faces[tree,9]*16
    origins={50:(-4.23,-3.136,2.371),51:(-3.673,-3.136,2.371)}
    split_objects(scene,mesh,tag,groups,names,origins,'Lake')
    for i,t in enumerate((88,89,90)):
        scene.objects[names[t]].scale=(1.42+i*.33,1.42+i*.33,1.)


def luminous_arc(scene,k):
    """A static, folded emissive volume boundary for Cycles material preview."""
    import bpy
    name='Auroral veil '+str(k+1)
    mesh=bpy.data.meshes.new(name)
    pts=[];fs=[];colors=[]
    rng=Random(332+k)
    steps=[(-.024,0.),(-.008,.076),(0.,.93),(.014,1.),(.041,.573),(.092,.227),(.149,.089),(.242,0.)]
    m=len(steps)
    for i in range(961):
        a=(i/960-.5)*1.63
        b=a+.237*k
        t=k*1.42
        f=b+.074*sin(9*b+t*.61)+.021*sin(18*b-.51*t)
        foot=.131+.064*k+.065*sin(6*f+.66*t+.34)+.021*sin(15*f-.82*t)
        r=106.+k*34+7.1*sin(a*19.)+4.6*cos(a*43.)
        bright=rng.uniform(.44,1.)*(.82+.19*sin(a*72.)+.26*cos(a*27.+k))
        for j,(u,opacity) in enumerate(steps):
            pts.append((r*sin(a-.17*u),r*cos(a)-22,6.3+(foot+u)*r))
            tone=Vector((.037,.91,.492)).lerp(Vector((.423,.088,.971)),min(1.,max(0.,u*12.-.28)))
            colors.append((*tone*bright,opacity))
            if i and j:
                v=i*m+j
                fs.append((v-m-1,v-1,v,v-m))
    mesh.from_pydata(pts,[],fs)
    mesh.color_attributes.new(name='Flux',type='FLOAT_COLOR',domain='POINT').data.foreach_set(
        'color',np.asarray(colors,dtype='f4').ravel())
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mat=bpy.data.materials.new(name)
    mesh.materials.append(mat)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    col=nodes.new('ShaderNodeVertexColor')
    col.layer_name='Flux'
    col.location=(-530,0)
    emitter=nodes.new('ShaderNodeEmission')
    emitter.location=(-295,-105)
    clear=nodes.new('ShaderNodeBsdfTransparent')
    clear.location=(-295,73)
    mix=nodes.new('ShaderNodeMixShader')
    mix.location=(0,95)
    link(col.outputs['Color'],emitter.inputs['Color'])
    link(col.outputs['Alpha'],mix.inputs[0])
    link(clear.outputs[0],mix.inputs[1])
    link(emitter.outputs[0],mix.inputs[2])
    link(mix.outputs[0],nodes.get('Material Output').inputs['Surface'])
    obj.visible_shadow=False
    obj.visible_diffuse=False


def preview_materials(scene,models):
    import bpy
    from .preview import pack_scans
    pack_scans(models,'Lake',{WOOD:0,ROCK:2,BARK:10,PINE:15,RIDGE:2,RANGE:2,SUMMIT:2})
    def finish(t):
        return bpy.data.materials[f'Lake finish {t}'].node_tree.nodes.get('Principled BSDF').inputs
    for tag,metal,rough in [(WATER,.683,.098),(BRASSWORK,.75,.243),(METAL,.68,.374),
                            (ENAMEL,.26,.21),(SNOW,.02,.852)]:
        finish(tag)['Metallic'].default_value=metal
        finish(tag)['Roughness'].default_value=rough
    for t,c,s in [(GLOW,(1,.46,.123,1),6.),(EMBER,(.1,1.,.76,1),1.),(DIAL,(1.,.53,.21,1),.56)]:
        finish(t)['Emission Color'].default_value=c
        finish(t)['Emission Strength'].default_value=s
    scene.world=bpy.data.worlds.new('Polar night')
    scene.world.use_nodes=True
    nodes=scene.world.node_tree.nodes
    link=scene.world.node_tree.links.new
    coords=nodes.new('ShaderNodeTexCoord')
    coords.location=(-1020,246)
    stars=nodes.new('ShaderNodeTexVoronoi')
    stars.location=(-811,246)
    stars.inputs['Scale'].default_value=47.
    stars.inputs['Randomness'].default_value=1.
    link(coords.outputs['Normal'],stars.inputs['Vector'])
    ramp=nodes.new('ShaderNodeValToRGB')
    ramp.location=(-482,296)
    ramp.color_ramp.elements[0].color=(1.3,1.7,2.3,1)
    ramp.color_ramp.elements[1].position=.059
    ramp.color_ramp.elements[1].color=(.011,.033,.096,1)
    link(stars.outputs['Distance'],ramp.inputs[0])
    link(ramp.outputs[0],nodes.get('Background').inputs['Color'])
    # Snow accumulates on the upper sides of branch fans, with exposed tips.
    mat=bpy.data.materials['Lake finish 96']
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    geom=nodes.new('ShaderNodeNewGeometry')
    geom.location=(-1082,85)
    split=nodes.new('ShaderNodeSeparateXYZ')
    split.location=(-839,112)
    link(geom.outputs['Normal'],split.inputs[0])
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=5.74
    noise.location=(-805,-131)
    link(geom.outputs['Position'],noise.inputs[0])
    mask=nodes.new('ShaderNodeMath')
    mask.operation='MULTIPLY_ADD'
    mask.location=(-578,125)
    mask.inputs[1].default_value=.4
    link(split.outputs[2],mask.inputs[0])
    link(noise.outputs[0],mask.inputs[2])
    cover=nodes.new('ShaderNodeValToRGB')
    cover.location=(-351,182)
    link(mask.outputs[0],cover.inputs[0])
    cover.color_ramp.elements[0].position=.56
    cover.color_ramp.elements[0].color=(.016,.045,.051,1)
    cover.color_ramp.elements[1].position=.937
    cover.color_ramp.elements[1].color=(.773,.846,.994,1)
    link(cover.outputs[0],finish(96)['Base Color'])
    scene.view_settings.exposure=.37
    sun=next(o for o in scene.objects if o.type=='LIGHT')
    sun.data.energy=1.18
    sun.data.color=(.439,.657,1.)
    sun.data.angle=.089
    for x,y,z,energy in [(-8.25,1.39,3.302,101),(8.15,1.84,3.197,127),(.065,1.,4.889,9)]:
        lamp=bpy.data.lights.new('Amber','POINT')
        lamp.energy=energy
        lamp.color=(1,.441,.128)
        lamp.shadow_soft_size=.215
        obj=bpy.data.objects.new('Amber',lamp)
        obj.location=(x,-z,y)
        scene.collection.objects.link(obj)
    for k in (0,1):luminous_arc(scene,k)
    scene.camera.location=(.83,-22.16,6.3)
    scene.camera.rotation_euler=(V((0,1.6,4.99))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=27.08
    scene.camera.data.clip_end=300
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'

