"""World-space extensions for six dioramas. Y up, dimensions in metres.

Tile row 11 uses the same 1/64 m packing as the waterfront. The silhouette,
colour, elevation and occlusion of the terrain all come from geometry.
"""
from math import sin, cos, pi, tau, sqrt
import numpy as np
from mathutils import Vector
from .model import Model

# The shader uses these finish IDs on row 11 only.
LAND, RIDGE, WATER, TRUNK, LEAVES, STONE, FLOWERS, METAL, LAMP, AIR = range(110,120)


def shell(m,n,distances,profile,finish,colour):
    """Join successive contours, with a welded north seam."""
    vertices=[]
    uv=[]
    for j,r in enumerate(distances):
        for i in range(n):
            a=tau*i/n
            radius,h,occlusion=profile(a,r)
            vertices.append((radius*sin(a),h,-radius*cos(a)))
            uv.append((occlusion,r))
    a=np.arange(n*(len(distances)-1))
    b=np.where(a%n==n-1,a-n+1,a+1)
    faces=np.stack([a,b,b+n,a,b+n,a+n],axis=1).reshape(-1,3)
    m.mesh(vertices,faces,colour,finish,uv)


def desert(m):
    # Wind coordinates. Each file of transverse dunes meanders independently.
    # Sample the slip faces separately so interpolation cannot round the brink.
    u=np.linspace(-306,306,366)
    rows=[]
    # Stagger the saddles, lee basins and large dune fields in depth.
    for k,v in enumerate([-303,-253,-226,-189,-151,-112,-71,-34,11,52,101,134,178,223,271,311]):
        phase=m.rand(0,tau)
        scale=m.rand(.81,1.25)
        ripple=u*scale*.065+phase
        bend=6.35*np.sin(ripple)+2.85*np.sin(ripple*1.93+v)+5.23*np.cos(.041*u+k)
        if v==-71:
            # A broad crescent above the courtyard, a saddle, then a second horn.
            bend=10*np.cos(.071*u+.47)+2.72*np.sin(.148*u+.61)
        span=.5+.5*np.cos(.074*u+phase+1.4*np.sin(.042*u))
        peak=4.5+6.7*span+2.17*np.cos(u*.037-k)+1.19*np.sin(u*.157+phase)
        if v==-71:peak=6.78+5.62*np.cos(u*.071+.26)+.84*np.sin(u*.128)
        if v==-34:peak=3.36+2.84*np.sin(.091*u-.62)
        if v==-112:peak=9.55+5.31*np.sin(.06*u+.29)
        crest=v+bend
        base=.94*np.sin(u*.078+k)+.49*np.sin(u*.169+phase)+.023*abs(v)
        rows.append((crest,base,peak))
    # Look along the ridgeline from the inn. Leave the forecourt level.
    wind=2.115
    points=[];coords=[]
    for (v0,b0,h0),(v1,b1,h1) in zip(rows,rows[1:]):
        # Keep the lee slope steep and the windward climb long and concave.
        gap=v1-v0
        lee=np.clip(h0*1.59,.12*gap,.51*gap)
        for t in (0,.022,.17,.46,.72,.91,1.,1.12,1.25,1.4,1.55,1.7,1.84,1.93,1.981,1.997):
            if t<=1:
                v=v0+t*lee
                y=b0+h0*(1-t)*(1-.17*t)
                face=1. if t<.91 else .42
            else:
                f=t-1
                v=v0+lee+(gap-lee)*f
                y=b0+(b1-b0)*f+h1*f**1.61
                face=0.
            x,z=u*cos(wind)-v*sin(wind),u*sin(wind)+v*cos(wind)
            r=np.hypot(x,z)
            w=np.clip((r-23)/23,0,1)
            y=-3.31+(2.42+y*(.89+.1*np.clip((r-63)/121,0,1)))*w*w*(3-2*w)
            points.append(np.stack([x,y,z],axis=1))
            coords.append(np.stack([w*face, .71+.29*np.clip((y-1)/9,0,1)],axis=1))
    n=len(u)
    i=np.arange(n*len(points)).reshape(-1,n)[:-1,:-1].ravel()[:,None]
    m.mesh(np.vstack(points),(i+[0,n,n+1,0,n+1,1]).reshape(-1,3),'dc924d',LAND,np.vstack(coords))


def weatherstation(m):
    # Khumbu relief, in metres. A compressed glacial foreland bridges the
    # playable shelf to the survey. No photo or height texture at runtime.
    from pathlib import Path
    import zlib
    raw=zlib.decompress(Path(__file__).with_name('khumbu.dem.z').read_bytes())
    samples=np.frombuffer(raw,'<i2').reshape(768,768).astype(float)

    def height(x,z):
        x,z=np.clip(x,0,766.99),np.clip(z,0,766.99)
        i,j=x.astype(int),z.astype(int)
        f,g=x-i,z-j
        return ((1-f)*samples[j,i]+f*samples[j,i+1])*(1-g)+((1-f)*samples[j+1,i]+f*samples[j+1,i+1])*g

    def shore(a,r):
        b=r+5.2*sin(7*a+.4)+2.31*cos(a*19)
        h=-3.65-.248*(b-24)+1.45*cos(a*13+.083*r)+.77*sin(a*26-r*.138)
        return r,h,.92
    shell(m,192,np.linspace(24,98,22),shore,LAND,'807854')
    shell(m,160,[27,154],lambda a,r:(r,-10.6,1),WATER,'407a8d')
    # Spend more samples on the far summit line than on the lake bed.
    n=832
    a,r=np.meshgrid(np.arange(n)*tau/n,np.r_[np.linspace(49,177,43),np.linspace(179,318,78)])
    x,z=np.sin(a)*r,-np.cos(a)*r
    u,v=x+320,z+315
    elev=height(u,v)
    apron=np.clip((r-55)/113,0,1)
    y=-16+(16+(elev-4800)*.0146)*apron
    y+=np.maximum(0.,1-abs(r-105-12*np.sin(7*a))/41)*(.75+1.36*np.sin(14*a+1))
    # Directional occlusion in gullies at multiple scales, calculated once.
    shadow=np.zeros_like(y)
    for step in (2,4,7,12,19,29,44,66,96):
        blocker=height(u-step*.866,v+step*.5)
        shadow=np.maximum(shadow,(blocker-elev)*.0146/step)
    shelter=1-np.clip((shadow-.46)*2.48,0,1)
    slope=np.hypot(height(u+1,v)-height(u-1,v),height(u,v+1)-height(u,v-1))*.0073
    uv=np.stack((shelter,1/np.sqrt(1+slope**2)),axis=-1)
    i=np.arange(r.size-n)
    j=np.where(i%n==n-1,i-n+1,i+1)
    faces=np.stack([i,j,j+n,i,j+n,i+n],axis=1).reshape(-1,3)
    m.mesh(np.stack((x,y,z),axis=-1).reshape(-1,3),faces,'99afc4',RIDGE,uv.reshape(-1,2))



def fir(m,x,h,z,size,dye):
    m.rod((x,h-.53,z),(x,h+size*.81,z),.028*size,'504239',TRUNK,.012*size,5)
    # Serrated branch whorls. The reach, droop and spacing vary by tree.
    pts=[];faces=[]
    spread=size*m.rand(.145,.237)
    lean=m.rand(-.071,.071)*size
    for layer in range(8):
        t=layer/8
        y=h+size*(.095+.854*t)
        r=spread*(1-t)**.754
        x0=x+lean*t*t
        for i in range(6):
            a=i*tau/6+layer*2.4+m.rand(-.18,.18)
            w=r*m.rand(.65,1.31)
            k=len(pts)
            pts.extend(((x0,y+size*.216,z),
                        (x0+.55*w*cos(a-.86),y+.19*w,z-.55*w*sin(a-.86)),
                        (x0+w*cos(a),y-m.rand(.02,.42)*w,z-w*sin(a)),
                        (x0+.67*w*cos(a+.93),y+.12*w,z-.67*w*sin(a+.93))))
            faces.extend(((k,k+1,k+2),(k,k+2,k+3)))
    m.mesh(pts,faces,dye,LEAVES)


def hotspring(m):
    # Two interlocking forested spurs, lower in the centre of the ravine.
    def foot(a,r):
        t=min(1,(r-19)/22)
        ridge=.54+.21*sin(a*5-.19+r*.043)+.17*cos(9*a+r*.056)+.074*cos(a*22)
        h=-2.44+t*(2.37+(r-24)*(.142+.236*ridge)+1.41*sin(a*14+r*.083))
        return r,h,.72+.28*ridge
    shell(m,224,np.linspace(19,107,31),foot,LAND,'224331')
    # Broken crowns. Each tuft has a skewed lower skirt and a scalloped top.
    # Keep low branches at the edge of the drip line to screen the bare bank.
    def crown(x,y,z,r,h,dye):
        # Recess the core, then grow leaf sprays out from the last branch forks.
        # Like the mill trees, each spray has its own axis and bent midrib.
        from .watermill_grove import frond
        origin=Vector((x,y,z))
        for j in range(11):
            a=j*2.4
            axis=Vector((cos(a)*r*.89,h*(j/10-.46),sin(a)*r*.89))
            frond(m,origin+axis*.38,axis*.95,r*m.rand(.44,.84),dye,FLOWERS,m.rand(-1.31,1.31))
        r*=.86
        h*=.84
        pts=[];faces=[]
        for j,(size,level) in enumerate(((.17,-.56),(.93,-.23),(1,.12),(.72,.45),(.14,.64))):
            for i in range(8):
                a=tau*i/8+j*.26
                w=r*size*m.rand(.85,1.14)
                pts.append((x+cos(a)*w,y+h*(level+m.rand(-.146,.148)),z-sin(a)*w))
                if j:
                    k=8*j+i;l=8*j+(i+1)%8
                    faces.extend(((k-8,l-8,l),(k-8,l,k)))
        m.mesh(pts,faces,dye,LEAVES)
    for i in range(184):
        a=i*2.4
        r=m.rand(27,72)
        h=m.rand(5.8,13.72)
        fir(m,r*sin(a),foot(a,r)[1]-1.53,-r*cos(a),h,
            m.pick(['26463a','193e34','335448','2f5b46','305745']))
    for i in range(116):
        a=i*2.4
        r=m.rand(24,49)
        x,z=r*sin(a),-r*cos(a)
        h=foot(a,r)[1]
        size=m.rand(3.13,8.86)
        tip=(x,h+size,z)
        m.rod((x,h-1.7,z),tip,.168,'493b2f',TRUNK,.078,5)
        palette=m.pick([('43612c','607433','6a8437'),('447136','538638','54743b'),
                        ('37592d','2c5538','366546'),('69682a','8c7029','a05520')])
        for j in range(5):
            t=2.4*j+i
            w=size*m.rand(.27,.46)
            p=(x+cos(t)*w*.69,h+size*(.58+j*.073),z+sin(t)*w*.69)
            m.rod((x,h+size*.41,z),p,.089,'543927',TRUNK,.033,4)
            crown(*p,w,w*1.52,m.pick(palette))
    # Scrub growing on the slope immediately beyond the bamboo fence.
    for i in range(115):
        a=i*2.4
        r=m.rand(15.6,25.36)
        x,z=r*sin(a),-r*cos(a)
        size=m.rand(1.17,2.83)
        crown(x,.49*size,z,size,1.67*size,m.pick(['3c652d','365e2b','506b2a','3a6a34']))
    for k in range(3):
        def ridge(a,t):
            r=75+k*47+12*sin(a*5+k)+t*38
            p=a+k*1.57+.04*t
            h=19+k*12+6*sin(p*6)+2.38*sin(p*12)+1.33*cos(p*27)+.78*sin(p*74)
            return r,-7+(h+7)*t**.92,.79+.21*cos(9*p)
        shell(m,290,np.linspace(0,1,12),ridge,RIDGE,'345747')



def extend(model,name):
    # Separate seed so the near props don't move when refining a horizon.
    m=Model(name+'-landscape',model.body[:0],model.sheets[:0])
    builders[name](m)
    if name!='karst':
        # Covers empty sky or open water only. No scenery is mapped onto it.
        m.quad((-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),'8abada',AIR)
    landscape=np.concatenate(m.rows)
    landscape[:,:,8:10]=(0,11)
    model.rows.append(landscape)


def editable(scene,mesh,faces,name):
    import bpy
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    ids=np.empty(len(mesh.loops),dtype=np.int32)
    mesh.loops.foreach_get('vertex_index',ids)
    ids=ids.reshape(-1,3)
    for i,title in enumerate(('Terrain','Relief','Water','Trunks','Canopy','Stone','Flowers','Iron','Lanterns')):
        mask=(faces[:,9]==11)&(faces[:,10]==LAND+i)
        if mask.any():
            obj.vertex_groups.new(name=title).add(np.unique(ids[mask]).tolist(),1.,'REPLACE')
    scene.render.resolution_percentage=50



def broadleaf(m,x,z,h):
    foot=Vector((x,-.64,z))
    trunk=foot+Vector((m.rand(-.55,.55),h*.47,m.rand(-.57,.57)))
    m.rod(foot,trunk,h*.036,'655444',TRUNK,.17,7)
    tint=m.pick(['466b2e','507b39','397343','678336','49742f'])
    for j in range(7):
        a=j*2.4
        tip=trunk+Vector((cos(a)*.268,m.rand(.19,.49),sin(a)*.268))*h
        m.rod(trunk,tip,.13,'64513b',TRUNK,.058,5)
        # irregular clusters and a fringe of individual leaf sprays
        m.ball(*tip,h*.254,h*.214,h*.266,tint,LEAVES,6)
        v=[];tri=[]
        for k in range(27):
            az=k*2.4
            up=m.rand(-.95,1)
            r=h*m.rand(.18,.29)*sqrt(1-up*up)
            t=tip+Vector((cos(az)*r,up*.235*h,sin(az)*r))
            axis=Vector((cos(az),m.rand(-.8,.8),sin(az)))*(.094*h)
            side=Vector((-sin(az),m.rand(-.75,.75),cos(az)))*(.061*h)
            i=len(v)
            v.extend([t-axis,t-side,t+axis,t+side])
            tri.extend([(i,i+1,i+2),(i,i+2,i+3)])
        m.mesh(v,tri+[f[::-1] for f in tri],m.pick([tint,'7e9940','518449','779639']),LEAVES)


def greenhouse(m):
    def orchard(a,r):
        t=max(0,r-26)
        return r,-.39+t*(.066+.074*sin(a*5+.041*r)+.051*cos(a*12)),1
    shell(m,144,[.01,8,14,20,25,29,37,43,53,62,74,87,102,134],orchard,LAND,'629043')
    for j in range(48):
        a=j*2.4
        r=m.rand(22,42)
        if abs(sin(a)*r)<4:continue
        broadleaf(m,sin(a)*r,cos(a)*r,m.rand(5.9,11.2))
    for i in range(114):
        a=i*2.4
        r=m.rand(42,70)
        fir(m,r*sin(a),orchard(a,r)[1]-1.9,-r*cos(a),m.rand(6,15),'365a3a')
    for s in (-1,1):
        for k in (-1,1):
            for j in range(21):
                x=s*(2.8+.092*j)
                z=k*(11.83+j*.699)
                m.ball(x,.03,z,.81,.495,.631,'4c752a',LEAVES,6)
                for l in range(6):
                    m.ball(x+m.rand(-.62,.62),m.rand(.35,.633),z+m.rand(-.31,.31),.152,.173,.162,
                           m.pick(['ca5277','f3c870','e5b7c8','aea8f6']),FLOWERS,4)
            for j in range(3):
                x,z=s*(2.97+j*.69),k*(12.24+j*5.62)
                m.rod((x,-.41,z),(x,2.06,z),.081,'263729',METAL,.052,8)
                m.lathe(x,2.04,z,[(0,0),(.133,.21),(.63,.243),(.73,0)],'ffce76',LAMP,6)
                m.lathe(x,2.678,z,[(0,0),(0,.353),(.17,.114),(.274,0)],'263729',METAL,6)
        # Wrought iron rose arch framing the walk, with stone bases.
        for z in (s*18.3,s*19.7):
            for x in (-2.15,2.15):
                m.box(x,-.014,z,.62,.8,.64,'998061',STONE)
                m.rod((x,.14,z),(x,2.85,z),.076,'294034',METAL,n=6)
            for j in range(19):
                a=j*pi/18
                p=(2.15*cos(a),2.85+1.68*sin(a),z)
                if j:m.rod(last,p,.082,'253629',METAL,n=6)
                if z*s<19:
                    m.rod(p,(p[0],p[1],s*19.7),.04,'253629',METAL,n=5)
                    if j%6!=3:m.ball(*p,.353,.268,.534,'628324',LEAVES,6)
                last=p


def deep(m):
    from .karst import stone
    def trench(a,r):
        x,z=r*sin(a),-r*cos(a)
        crag=sin(5*a+.063*r)+.6*cos(a*12-.11*r)+.49*sin(a*29+.17*r)
        h=-4-.14*(r-20)+max(0,r-24)*(.13+.29*crag)
        return r,h,.7+.29*sin(x*.77+z*.23)
    shell(m,264,np.linspace(13,109,43),trench,LAND,'1c4a56')
    for j in range(138):
        a=j*2.4
        r=m.rand(28,86)
        x,z=sin(a)*r,-cos(a)*r
        # Off-centre cleft, with room for the ray and the shoals.
        edge=1-.87*max(0,cos(a-.04))**28
        top=m.rand(7,24)*edge*(.64+.36*abs(sin(3*a+1)))
        w=m.rand(2.1,6.7)
        for k in range(3):
            stone(m,x,-10+k*(top+10)/3,z,w*(1-.12*k),(top+10)*.41,w*.95,
                  m.pick(['235164','264d57','243e53']),RIDGE,9)
            x+=m.rand(-1,1)
        if r<46:
            for l in range(5):
                u=x+m.rand(-1.5,1.5)
                y=top-1.91
                for b in range(4):
                    m.ball(u+b*.151,y+b*.262,z,1.14-.18*b,.196,.613,
                           m.pick(['5d7470','817260','356f75']),FLOWERS,6)


def karst(m):
    # Four tributaries extend from the existing pillars. Vaults taper and bend
    # independently, with ledges and calcite curtains rooted in each section.
    from .karst import LEVEL,stone,deposit
    for l in range(4):
        start=len(m.rows)
        def centre(r):
            return 3.6*sin((r-18)*.087+l*.31)+.0031*(r-20)**2*(-1 if l%2 else 1)
        def width(r):
            return (1 if l==0 else .74)*(9.48+1.75*sin(r*.271+l)+1.11*cos(r*.412)+max(0,23-r)*.65)
        v=[];tri=[]
        n=37
        for i in range(86):
            r=15+i*.897
            for j in range(n):
                a=pi*j/(n-1)
                h=width(r)+m.rand(-.58,.58)+.446*sin(a*17+r*.79)
                x=centre(r)+h*cos(a)
                y=-2.65+(h+3.74+1.86*cos(r*.341))*sin(a)
                v.append((x,y,-r))
                if i and j:
                    b=i*n+j
                    tri.extend([(b-n-1,b-n,b),(b-n-1,b,b-1)])
        m.mesh(v,tri+[(c,b,a) for a,b,c in tri],'77685c',RIDGE)
        for j in range(36):
            r=18+j*1.88
            for sign in (-1,1):
                x=centre(r)+sign*width(r)
                stone(m,x,.014,-r,m.rand(1.64,3.81),m.rand(1.46,6.92),m.rand(2.18,4.7),'897e6b',STONE,7)
                if j%2:
                    deposit(m,x-sign*1.8,-1,-r,.78,m.rand(2.06,7.41),n=6)
            for k in range(4):
                x=centre(r)+m.rand(-.75,.75)*width(r)
                deposit(m,x,width(r)+3.64,-r+m.rand(-.83,.83),m.rand(.18,.94),-m.rand(4.41,9.147),n=6)
        # Close the last turn with an overlapping calcite spur, never a flat cap.
        for j in range(9):
            stone(m,centre(86)+(j-4)*2.79,3.6,-85+2*sin(j*.77),4.71,14.81,4.22,'6b7e77',STONE,10)
        for r in (29,47,63):
            for j in range(19):
                a=(j+.5)*pi/19
                w=width(r)*.78
                x=centre(r)+cos(a)*w
                y=-1.4+sin(a)*(w+3.11)
                stone(m,x,y,-r,1.46,1.87,1.46,'6c7069',STONE,6)
                if 3<j<16:
                    deposit(m,x,y+.71,-r,.316,-m.rand(2.23,3.93),n=5)
        # Extend the river in the same plane, avoiding coincident shore faces.
        m.quad((-18,LEVEL, -30.45),(18,LEVEL,-30.45),(18,LEVEL,-95),(-18,LEVEL,-95),'236560',WATER)
        for row in m.rows[start:]:
            if row[0,0,10]==81:row[:,:,10]=STONE
            for _ in range(l):
                row[:,:,[0,2]]=row[:,:,[2,0]]*[-1,1]



builders={fn.__name__:fn for fn in (desert,weatherstation,hotspring,greenhouse,deep,karst)}
SCENES=frozenset(builders)
