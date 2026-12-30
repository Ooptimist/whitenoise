"""Exterior masonry, trees and roads for the press district and river crossing.

Y-up metres throughout. Tile row 11 is reserved for the extended metric range
in the two DIO meshes. Compression happens only after Blender mesh creation.
"""
from .model import *
from .watermill import beam
from .watermill_grove import hardwood
from .projection import place
from .deep import disc

WALL, EAVES, FRAME, GLASS, STONEWORK, IRONWORK, GLOW, OFFICE, CROWN, ROAD, HILL, TILE, BARS, FOLIAGE, TRUNK = range(102,117)
X,Y,Z = Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))
CREAM='f0d5a9'
DARK='253a40'
SEA='30655d'
COPPER='b55336'


def district(m,k,section):
    for t in m.rows[k:]:
        t[:,:,8:10]=(section,11)


def plane_tree(m,x,y,z,h,side,spread=.72):
    k=len(m.rows)
    hardwood(m,x,y,z,h)
    for row in m.rows[k:]:
        row[:,:,0]=x+(row[:,:,0]-x)*spread
        row[:,:,2]=z+(row[:,:,2]-z)*spread
        row[:,:,10]=FOLIAGE if row[0,0,10]==LEAF else TRUNK
    district(m,k,side)


def hills(m,radius,height,section):
    k=len(m.rows)
    for i in range(3):
        r=radius*(.69+.145*i)
        def pt(j,t):
            a=j*tau/360
            crest=(.318+.165*i+.153*sin(a*9+2*i)+.128*cos(a*17+3*i)+.079*sin(a*29+i)+.045*sin(71*a)+.031*cos(117*a)+.013*sin(157*a))
            return ((r-(1-t)*r*.134)*sin(a),-11+(11+height*crest)*t,(r-(1-t)*r*.134)*cos(a))
        for j in range(360):
            m.quad(pt(j,0),pt(j,1),pt(j+1,1),pt(j+1,0),['48786a','60778a','8496aa'][i],HILL,True)
    district(m,k,section)


def pitched_roof(m,w,y,d,c):
    ridge=m.rand(.204,.316)*d
    for s in [-1,1]:
        a,b=w*.5+.34,d*.5+.396
        m.quad((-a,y,b*s),(a,y,b*s),(a,y+ridge,0),(-a,y+ridge,0),c,TILE,True)
        m.box(0,y-.086,s*(b-.082),a*2,.175,.2,'733624',EAVES)
        m.mesh([(s*w/2,y,-d/2),(s*w/2,y,d/2),(s*w/2,y+ridge,0)],[[0,1,2],[2,1,0]],CREAM,WALL)
        beam(m,(s*a,y,-b),(s*a,y+ridge,0),.162,.17,c,TILE)
        beam(m,(s*a,y,b),(s*a,y+ridge,0),.162,.17,c,TILE)
    m.rod((-a,y+ridge,0),(a,y+ridge,0),.126,c,TILE,n=8)
    for x in [-.32*w,.28*w]:
        z=m.rand(-1.,1.)
        m.box(x,y+ridge*.71,z,.724,ridge+.767,.694,'af7355',WALL)
        m.box(x,y+ridge*1.21+.39,z,.912,.133,.856,CREAM,EAVES)
        m.box(x,y+ridge*1.21+.521,z,.764,.151,.685,DARK,IRONWORK)
        for j in (-1,1):
            m.lathe(x+.192*j,y+ridge*1.21+.58,z,[(0,.133),(.35,.134),(.414,.176)],'a45a36',TILE,8)
    # Projecting dormer in the front slope, with a little gable cap.
    for x in (-.207*w,.201*w):
        v=y+ridge*.531
        m.box(x,v+.277,2.7,1.317,1.391,1.041,'dfbb85',WALL)
        m.box(x,v+.387,3.253,.839,.913,.111,'41616a',GLASS)
        m.box(x,v+.387,3.333,.064,.959,.073,CREAM,FRAME)
        m.box(x,v+.387,3.336,.873,.069,.073,CREAM,FRAME)
        m.box(x,v-.078,3.339,1.143,.121,.349,CREAM,FRAME)
        for s in (-1,1):
            beam(m,(x,v+1.377,2.76),(x+s*.841,v+.916,2.76),.134,1.596,'623826',EAVES)
        m.mesh([(x-.721,v+.949,3.238),(x+.721,v+.949,3.238),(x,v+1.381,3.238)],[[0,1,2],[2,1,0]],CREAM,FRAME)


def window(m,x,y,z,paint,rich,shutters):
    m.box(x,y,z,1.324,2.028,.128,DARK,GLASS)
    m.box(x,y-1.091,z+.139,1.684,.164,.437,CREAM,STONEWORK)
    m.box(x,y+1.055,z+.088,1.603,.132,.269,CREAM,FRAME)
    if not rich:return
    for s in [-1,1]:
        m.box(x+.697*s,y,z+.074,.106,2.056,.142,CREAM,FRAME)
        if shutters:
            u=x+s*1.022
            m.box(u,y,z+.098,.491,1.981,.165,paint,FRAME)
            for j in range(5):m.box(u,y-.79+j*.391,z+.191,.452,.047,.04,DARK,BARS)
    m.box(x,y,z+.094,.06,1.992,.069,CREAM,FRAME)
    for v in [-.331,.408]:m.box(x,y+v,z+.092,1.271,.057,.053,CREAM,FRAME)


def facade(m,w,h,d,paint,rich):
    trim=m.pick([SEA,'734339','295566','477050'])
    m.box(0,(h-5.1)*.5,0,w,h+5.1,d,paint,WALL)
    for i in range(3 if rich else 1):
        m.box(0,h-.118-i*3.424,0,w+.109,.225,d+.355,CREAM,EAVES)
    for s in [-1,1]:
        m.box(s*(w/2-.108),(h-5)*.5,d/2,.218,h+5,.201,CREAM,FRAME)
    for j in range(3):
        x=(j-1)*w*.305
        for i in range(3 if rich else 2):
            y=h-1.831-3.424*i
            if y< -4:continue
            window(m,x,y,d*.5,trim,rich,rich and j!=1)
        if rich:
            m.box(x,h-3.113,d*.5+.328,2.235,.143,.932,CREAM,STONEWORK)
            m.box(x,h-2.227,d*.5+.745,2.197,.067,.087,DARK,BARS)
            for i in range(9):
                m.box(x+(i-4)*.267,h-2.681,d*.5+.747,.037,.905,.045,DARK,BARS)
            for s in [-1,1]:m.box(x+s*1.07,h-2.225,d*.5+.372,.046,.061,.748,DARK,BARS)
            if j%2==0:
                m.box(x,h-2.812,d*.5+.401,1.66,.324,.331,COPPER,EAVES)
                for i in range(5):
                    m.ball(x+(i-2)*.298,h-2.522,d*.5+.488,.243,.211,.249,'48622c',FRAME,6)
                    m.ball(x+(i-2)*.298,h-2.387,d*.5+.594,.122,.122,.12,'d2393a',FRAME,6)
    pitched_roof(m,w,h,d,m.pick(['ac4c32','cf7041','874a39','985844']))


def spire(m,x,z):
    k=len(m.rows)
    m.box(0,2.246,0,3.742,14.519,3.742,'d0a676',WALL)
    for y in (6.951,9.59,12.442):m.box(0,y,0,4.205,.325,4.205,CREAM,EAVES)
    for a in [-1,1]:
        for b in [-1,1]:m.box(1.488*a,10.986,1.488*b,.645,2.962,.645,CREAM,FRAME)
        m.box(0,11.974,a*1.479,3.482,.482,.637,CREAM,EAVES)
        m.box(a*1.479,11.974,0,.637,.482,3.482,CREAM,EAVES)
    m.lathe(0,10.06,0,[(0,.802),(.312,.641),(.874,.53),(1.37,.229),(2.15,.131)],'c49645',IRONWORK)
    disc(m,0,8.25,1.895,1.054,.188,DARK,FRAME)
    disc(m,0,8.25,2.003,.893,.054,'fff0ce',GLOW)
    m.rod((-.441,8.736,2.058),(0,8.25,2.058),.065,DARK,BARS)
    m.rod((0,8.25,2.058),(.509,8.477,2.058),.058,DARK,BARS)
    m.lathe(0,12.53,0,[(0,2.371),(.409,1.816),(1.363,1.327),(5.439,.116),(6.82,.041)],'356057',FRAME,8)
    m.ball(0,18.26,0,.255,.29,.255,'ffb353',GLOW)
    for t in m.rows[k:]:
        # Short belfry, set below the sill on the downhill side of the square.
        v=t[:,:,1]
        t[:,:,1]=np.where(v>8.25,4.18+(v-8.25)*.395,v-4.07)
    place(m,k,(x,0,z),X,Y,Z)
    district(m,k,0)


def press_streets(m):
    # The atelier is on the first floor. Four real streets meet under its windows.
    k=len(m.rows)
    m.box(0,-5.622,0,161,1.058,161,'8e826f',ROAD)
    m.box(0,-2.622,1.175,27.912,5.119,20.561,'b19b7f',STONEWORK)
    district(m,k,5)
    for side,(u,v) in enumerate([(X,Z),(-Z,X),(-X,-Z),(Z,-X)]):
        radius=[25.4,29.7,27.3,29.5][side]
        k=len(m.rows)
        m.box(0,-5.038,0,43,.331,12,'c5af88',STONEWORK)
        for j in range(-3,4):
            x=j*6.25
            m.lathe(x,-4.895,5.28,[(0,.182),(.79,.122),(4.874,.076),(5.127,.32)],DARK,IRONWORK,7)
            m.ball(x,.38,5.28,.285,.388,.285,'ffeeac',GLOW,8)
        place(m,k,-v*radius,u,Y,v)
        district(m,k,side)
        for row in range(2):
            for j in range(-2-row,3+row):
                k=len(m.rows)
                w=9.58 if row==0 else 10.12
                a=w*j+(1.752 if row else 0)
                h=m.rand(2.1,6.87)+row*1.31
                if side==0:
                    if row:
                        h=[1.681,2.996,.517,.661,3.15,2.31,1.031][j+3]
                        if j==-1:a-=2.16
                    else:
                        h=[3.136,4.351,3.881,4.314,2.957][j+2]
                        # The street opens into the square between these facades.
                        if j<=-1:a-=6.317
                        if j==0:a-=.48
                elif row:h-=2.51
                facade(m,w-.129,h,7.25,m.pick(['d08b65','e2c19a','dd9e58','c87851','f7dbad','cd9e6e']),row==0)
                place(m,k,u*a-v*(radius+row*14+m.rand(.0,.912)),u,Y,v)
                district(m,k,side)
        for j in (-1,1):
            tree=u*(j*15.87)-v*(radius-7.45)
            plane_tree(m,tree.x,-5.186,tree.z,10.53 if j<0 else 8.24,side,.55)
    plane_tree(m,-8.331,-5.094,-18.687,7.828,0,.829)
    plane_tree(m,-4.928,-5.122,-16.581,7.06,0,.678)
    spire(m,-11.253,-48.461)
    k=len(m.rows)
    for j in range(17):
        t=j/16
        p=(-12.129+t*8.106,3.766-3.663*t*(1-t),-22.02+.951*t)
        if j:m.rod(last,p,.021,DARK,BARS,n=5)
        if j%2:
            m.rod(p,(p[0],p[1]-.154,p[2]),.049,DARK,BARS,n=6)
            m.ball(p[0],p[1]-.201,p[2],.086,.114,.086,'ffe6a2',GLOW,7)
        last=p
    district(m,k,0)
    hills(m,92,6.8,6)


def editable_city(scene,mesh,faces,press):
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    section=faces[:,8].astype(int)
    groups=np.where(faces[:,9]==11,section+20,0)
    if press:
        groups[faces[:,9]==13]=10+section[faces[:,9]==13]
        groups[(tag==101)|(tag==85)]=5
        names={0:'Letterpress workshop',5:'Runtime glass and sky',10:'Clock wall',11:'West wall',
               12:'Entrance',13:'East wall',14:'Ceiling',20:'Market square',21:'West street',
               22:'South street',23:'East street',25:'Pavement',26:'Hills'}
        prefix='Atelier'
    else:
        groups[tag==79]=5
        names={0:'Landing',5:'Runtime sky',20:'North shore',21:'South shore',22:'Upstream bridge',
               23:'Port cranes',24:'Ridges',50:'Ferry',51:'Buoy',52:'Ramp',54:'River'}
        prefix='Quay'
    groups[part!=0]=part[part!=0]
    for i in np.unique(groups):names.setdefault(i,'Mechanism '+str(i))
    split_objects(scene,mesh,tag,groups,names,{},prefix)
    if press:
        for name in ['Entrance','South street','Ceiling']:
            scene.objects[name].hide_render=scene.objects[name].hide_viewport=True
    else:
        scene.objects['Ferry'].location=(4.96,6.38,0)
        scene.objects['Buoy'].location=(-1.55,3.373,0)


def studio_light(scene,models,press):
    import bpy
    from .preview import pack_scans
    prefix='Atelier' if press else 'Quay'
    def inputs(t):return bpy.data.materials[f'{prefix} finish {t}'].node_tree.nodes.get('Principled BSDF').inputs
    pack_scans(models,prefix,{WOOD:0,STONEWORK:2,WALL:6,FOLIAGE:14,TRUNK:10})
    for tag in ([GLOW] if press else [GLOW,85,86]):
        node=inputs(tag)
        node['Emission Color'].default_value=(1,.468,.108,1)
        node['Emission Strength'].default_value=4
    if not press:
        water=inputs(WATER)
        water['Roughness'].default_value=.117
        water['Metallic'].default_value=.57
        nodes=bpy.data.materials['Quay finish 76'].node_tree
        bump=nodes.nodes.new('ShaderNodeBump')
        noise=nodes.nodes.new('ShaderNodeTexNoise')
        coord=nodes.nodes.new('ShaderNodeTexCoord')
        noise.inputs['Scale'].default_value=1.96
        bump.inputs['Strength'].default_value=.32
        bump.inputs['Distance'].default_value=.048
        nodes.links.new(coord.outputs['Object'],noise.inputs[0] if noise.inputs[0].name=='Vector' else noise.inputs['Vector'])
        nodes.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        nodes.links.new(bump.outputs['Normal'],water['Normal'])
    scene.world=bpy.data.worlds.new('Sky')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.635,.81,1.,1.) if press else (.134,.221,.42,1.)
    sun=next(o for o in scene.objects if o.type=='LIGHT')
    sun.rotation_euler=(-.83,-.51,.36)
    sun.data.energy=5.5 if press else 1.79
    sun.data.angle=.043
    scene.camera.location=(-.731,-19.81,7.166) if press else (-1.13,-22.445,7.51)
    scene.camera.rotation_euler=(Vector((0,1.6,3.38 if press else 2.31))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=27.08
    scene.camera.data.clip_end=750
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=16
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'


# Inland river. Positive X points upstream. Two continuous banks carry the
# promenade, warehouses and the inland portions of both bridge decks.
NORTH,SOUTH=-142.,34.


def bend(x):
    return 14*(1-cos(max(0.,abs(x)-58.)*.018))*(1 if x>0 else -.53)


def offices(m,x,z,w,h,d,signature=False):
    c=m.pick(['536b7d','475f71','728288','80969d','7c756b','546679','435467'])
    design=round(x*1.74+z*3.11)%5
    levels=[(0,.68,1),(.68,.89,.891),(.89,1.,.736)] if signature else (
        [(0,.74,1),(.74,1,.735)] if design==0 else [(0,1.,1.)])
    for y0,y1,f in levels:
        m.box(x,.8+h*(y0+y1)*.5,z,w*f,h*(y1-y0),d*f,c,OFFICE)
        m.box(x,.826+h*y1,z,w*f+.25,.27,d*f+.25,'88bcbc' if not signature else 'ffc260',CROWN if (signature or design in [2,4]) else FRAME)
        for s in [-1,1]:
            for t in [-1,1]:
                m.box(x+s*(w*f*.5-.081),.8+h*(y0+y1)*.5,z+t*d*f*.5,.265,h*(y1-y0),.259,'a69b88',FRAME)
        if design==1 or signature:
            for j in range(1,6):
                m.box(x+w*f*(j/6-.5),.8+h*(y0+y1)*.5,z+d*f*.5,.171,h*(y1-y0),.119,'537087',FRAME)
        if design==3:
            for j in range(1,5):
                m.box(x,.8+h*(y0+(y1-y0)*j/5),z,w*f+.46,.364,d*f+.46,'858583',EAVES)
        if signature:
            for i in range(4):
                m.box(x+w*f*(i-1.5)*.227,.8+h*(y0+y1)*.5,z+d*f*.5,.168,h*(y1-y0),.151,'edb86b',CROWN)
    m.box(x,.8+h+.499,z,w*.52,1.,d*.597,DARK,IRONWORK)
    if signature or h>26:
        m.rod((x,h+1.8,z),(x,h+7.18,z),.337,'aaa49a',IRONWORK,.06,n=7)
        m.ball(x,h+7.18,z,.173,.204,.173,'ff3521',GLOW,6)


def bank(m,side):
    z0,sign=(SOUTH,1) if side else (NORTH,-1)
    k=len(m.rows)
    for a in range(-432,432,12):
        b=a+12
        def p(x,y,r):return (x,y,z0+sign*r+bend(x))
        for y,r,t,s,c,mat in [(-3.,0,.596,0,'635750',STONEWORK),(.586,-.046,.831,-.046,'c4b696',EAVES),
                               (.814,-.069,.813,8,'998a7b',ROAD),(.813,8,.81,137,'727764',ROAD)]:
            m.quad(p(a,y,r),p(b,y,r),p(b,t,s),p(a,t,s),c,mat,True)
        if abs(a)>241:continue
        if not (side and -12<=a<=0):
            for y in [1.183,1.814]:
                m.rod(p(a,y,.638),p(b,y,.638),.046,DARK,BARS,n=4)
            for j in range(5):
                m.rod(p(a+2.4*j,.811,.638),p(a+2.4*j,1.819,.638),.071,DARK,BARS,n=4)
        x=a+4.
        u=p(x,.79,1.58)
        m.lathe(*u,[(0,.154),(.597,.137),(.662,.091),(3.328,.063),(3.517,.249)],DARK,IRONWORK,6)
        m.ball(x,4.534,u[2],.263,.344,.263,'ffe3a1',GLOW,7)
        m.box(x,4.896,u[2],.491,.104,.484,DARK,IRONWORK)
    for j in range(-14,15):
        x=j*14.01+(5.9 if not side else 0)
        if abs(x+103)<7 or abs(x-124)<7:continue
        z=z0+sign*13+bend(x)
        w=m.rand(9.774,13.721)
        h=m.rand(3.32,7.18)
        c=m.pick(['956553','757b79','bb9263','8b5344','bfa782','63514e'])
        if (not side and j in (-5,-2,1,4,7)) or (side and j in (-2,2,5)):continue
        m.box(x,h*.5+.711,z,w,h,7.562,c,WALL)
        m.box(x,h+.871,z,w+.35,.312,7.889,'c3ad92',FRAME)
        if j%3:
            for sign0 in (-1,1):
                u=z+sign0*4.043
                m.quad((x-w*.53,h+1,u),(x+w*.53,h+1,u),(x+w*.53,h+2.844,z),(x-w*.53,h+2.844,z),'804c37',TILE,True)
                m.mesh([(x+w*.5*sign0,h+.9,z-4),(x+w*.5*sign0,h+.9,z+4),(x+w*.5*sign0,h+2.844,z)],[[0,1,2],[0,2,1]],c,WALL)
            m.box(x+.32*w,h+2.36,z,.86,2.25,.8,c,WALL)
        else:
            m.box(x,h+1.427,z,w*.48,1.27,3.921,'70665c',IRONWORK)
        for l in range(6):
            u=x+w*(l-2.5)*.153
            m.box(u,2.347,z-sign*3.78,w*.113,2.424,.211,'355265',GLASS)
            if h>5.87:m.box(u,5.419,z-sign*3.78,w*.089,1.678,.211,'38515c',GLASS)
        m.box(x,3.858,z-sign*3.87,w,.314,1.441,'713c2b',TILE)
    for row in (0,1):
        for j in range(-19,20):
            x=j*14.47+(row*6.2)+m.rand(-1.53,1.53)
            if abs(x+103)<10 or abs(x-124)<9:continue
            if not side and (abs(x-23)<12 or (-48<x< -26 and not row)):continue
            z=z0+sign*(31+row*26+m.rand(-5,4))+bend(x)
            h=(m.rand(6.61,18.12) if not row else m.rand(10.1,24.1))*(.843+.251*sin(x*.092))
            offices(m,x,z,m.rand(7.119,11.942),h,m.rand(8.1,13.97))
    if not side:offices(m,23,-193,11.15,29.726,10.831,True)
    district(m,k,side)
    # Lanterns are staggered between the taller poles on the lower promenade.
    k=len(m.rows)
    for j in range(-15,16):
        x=j*12.+10.
        if side and abs(x)<6:continue
        z=z0+sign*.418+bend(x)
        m.box(x,1.334,z,.427,1.05,.396,DARK,IRONWORK)
        m.box(x,1.772,z,.483,.227,.451,'ffba69',GLOW)
    district(m,k,side)
    # Small setbacks and a third, hazier row of stepped silhouettes.
    if not side:
        k=len(m.rows)
        for j in range(-13,14):
            x=22.73*j+6
            if abs(x-23)<18:continue
            h=12.9+7.413*sin(j*1.826)+8.852*sin(j*4.531)
            if h>6:
                offices(m,x,-233.+6.31*sin(j*.74),12.317,h+6,11.7)
        district(m,k,side)
    # Near trees use leaf sprays; beyond that radius group the crowns in lobes.
    for i in range(-19,20):
        x=i*8.274+m.rand(-1.7,1.7)
        z=z0+sign*6.529+bend(x)
        if abs(x+103)<5 or abs(x-124)<5 or (side and abs(x)<5):continue
        if abs(x)<18 or (abs(x)<52 and i%3==0):
            plane_tree(m,x,.761,z,m.rand(5.,8.4),side,.65)
        else:
            k=len(m.rows)
            m.rod((x,.784,z),(x,4.937,z),.189,'50382a',TRUNK,.101,n=5)
            from .watermill_grove import frond
            for j in range(11):
                angle=j*2.41
                base=Vector((x,3.246+.26*j,z))
                tip=base+Vector((1.518*sin(angle),1.41,1.533*cos(angle)))
                m.rod(base,tip,.078,'50382a',TRUNK,.027,n=4)
                for l in (0,1,2):
                    axis=Vector((1.56*sin(angle+l*2),m.rand(-1.415,1.801),1.52*cos(angle+l*2)))
                    frond(m,tip-axis*.186,axis,1.084,m.pick(['425c3c','5d733b','4e6639']),LEAF,m.rand(-1.29,1.29))
            for t in m.rows[k:]:
                if t[0,0,10]==LEAF:t[:,:,10]=FOLIAGE
            district(m,k,side)


def crossing(m,x,cable):
    k=len(m.rows)
    z0=NORTH+bend(x)
    length=SOUTH-NORTH
    c='547584' if cable else '8d6352'
    deck=9.23 if cable else 7.946
    def pt(y,z,offset=0):return (x+offset,y,z+z0)
    m.box(x,deck-.686,z0+.5*length,6.766,1.372,length+5,c,STONEWORK)
    m.box(x,deck-.117,z0+.5*length,7.312,.271,length+5,CREAM,EAVES)
    for j in range(5):
        z=j*length/4
        m.box(*pt((deck-3.21)*.5,z),6.3,deck+.818,2.328,'83735c',STONEWORK)
        m.box(*pt(deck-1.586,z),6.748,.813,3.271,'bdaf91',STONEWORK)
        for s in [-1,1]:
            m.lathe(*pt(-1,z,s*3.14),[(0,1.172),(3.314,1.172),(3.52,.914),(7.59,.764)],'997d62',STONEWORK,8)
            if cable and j in [1,3]:
                m.rod(pt(deck,z,s*2.849),pt(31,z,s*2.849),.819,CREAM,FRAME,.391,n=8)
                m.ball(*pt(31.34,z,s*2.849),.267,.287,.265,'ff4625',GLOW,6)
                for u in [-1,1]:
                    for i in range(1,10):
                        m.rod(pt(30-i*1.63,z,s*2.852),pt(deck,z+u*i*length/37.,s*2.852),.079,CREAM,BARS,n=4)
        if j==4 or cable:continue
        for i in range(18):
            def arch(l,dy,side):
                t=(i+l)*pi/18
                return pt(1.261+5.432*sin(t)+dy,z+(1.-cos(t))*length/8,side)
            for s in [-3.,3.]:
                beam(m,arch(0,0,s),arch(1,0,s),.76,.672,'bca584',STONEWORK)
                if i%2==0:m.rod(arch(0,0,s),(x+s,deck-.66,arch(0,0,s)[2]),.174,c,FRAME,n=5)
    for sign in (-1,1):
        u=3.143*sign
        m.rod(pt(deck+.94,0,u),pt(deck+.94,length,u),.075,DARK,BARS,n=5)
        m.rod(pt(deck-.46,0,u*1.1),pt(deck-.46,length,u*1.1),.062,'faa257',CROWN,n=5)
        for i in range(49):
            z=i*length/48
            m.rod(pt(deck,z,u),pt(deck+1.,z,u),.064,DARK,BARS,n=4)
            if i%4==0:
                m.rod(pt(deck,z,u),pt(deck+3.,z,u),.111,DARK,BARS,n=6)
                m.ball(*pt(deck+3.193,z,u),.24,.316,.241,'ffdeb5',GLOW,6)
    # The raised deck descends to the streets on both banks.
    for end,direction in [(0,-1),(length,1)]:
        for i in range(6):
            a,b=i/6,(i+1)/6
            p=pt(deck*(1-a)+.86*a,end+direction*(2+52*a))
            q=pt(deck*(1-b)+.86*b,end+direction*(2+52*b))
            m.box(x,min(p[1],q[1])*.5,(p[2]+q[2])*.5,5.628,min(p[1],q[1]),8.811,c,STONEWORK)
            for s in (-3.27,3.27):
                beam(m,(x+s,p[1]-.44,p[2]),(x+s,q[1]-.44,q[2]),.911,.887,c,STONEWORK)
            m.quad((x-3.61,*p[1:]),(x+3.61,*p[1:]),(x+3.61,*q[1:]),(x-3.61,*q[1:]),DARK,ROAD,True)
    district(m,k,2)


def river(m):
    from .deep import label
    label(m,0,0,-29,2,2,79)
    k=len(m.rows)
    # Fine wave mesh at the landing, stretched intervals toward the banks.
    # Shared edge vertices keep the water continuous all the way to the bends.
    stations=[*range(-432,-48,12),-48,-42,-37,-33,-30,-28,*range(-26,27),
              28,30,33,37,42,*range(48,433,12)]
    depths=[NORTH,-121,-103,-89,-74,-65,-57,-50,-44,-39,-35,-32,-29,-27,-25,-23,
            *range(-21,10),11,13,16,20,26,SOUTH]
    verts=[(x,-.376,z+bend(x)) for z in depths for x in stations]
    faces=[]
    width=len(stations)
    for j in range(len(depths)-1):
        for i in range(width-1):
            k0=j*width+i
            faces.extend([(k0,k0+width,k0+1),(k0+1,k0+width,k0+width+1)])
    m.mesh(verts,faces,'28536c',WATER)
    district(m,k,7)
    for row in m.rows[k:]:row[:,:,11]=54
    bank(m,0)
    bank(m,1)
    crossing(m,-103,False)
    crossing(m,124,True)
    hills(m,378,36,4)
    # Lattice slewing cranes behind the old freight sheds.
    k=len(m.rows)
    for x in (71,87,105):
        z=NORTH-6+bend(x)
        for s in (-1,1):
            beam(m,(x+s*2.1,.814,z),(x+s*.54,10.,z),.684,.634,'955639',IRONWORK)
        m.box(x,10.,z,3.189,2.154,3.388,'d27438',FRAME)
        a,b=Vector((x,10.,z-6)),Vector((x+6,15.,z+12))
        for u in (a,b):beam(m,u,(x,16.,z),.106,.106,DARK,BARS)
        beam(m,a,b,.531,.528,'cc7038',FRAME)
        beam(m,(x,10.,z),(x,16.,z),.262,.264,DARK,BARS)
        m.ball(x,16.,z,.179,.182,.18,'ff4723',GLOW,6)
        m.rod(b,b-Y*9,.043,DARK,BARS,n=5)
    district(m,k,3)

