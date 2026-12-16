"""blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_farm.py
Build the editable courtyard and the compressed WebGL mesh. No external assets.
"""
from pathlib import Path
from math import pi, sin, cos, exp, sqrt, atan2, hypot, tau
from random import Random
import sys
import gzip
import struct

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
PHOTO = '--photo' in sys.argv
OUT = ROOT / ('tools/out/photo' if PHOTO else 'tools/out/farm')
OUT.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = Random(1753)
u, pick = rng.uniform, rng.choice
V = Vector
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
# Author in metres, y up, positive z faces the viewer. Convert on entry into Blender.
STONE, WOOD, GRASS, LEAF, GLASS, FIRE, SLATE, PINE, BRASS, PATH, WATER, MOUNTAIN = range(12)
vertices, faces, colors, kinds, groups = [], [], [], [], []

# Camera-side trees must disappear as complete objects, even after batching.
tree_ranges = []
# Texture coordinates are stored separately from the editable mesh colors.
card_uv = []
TUFT, BARK, FLAME, BLOOM, WALL, HAY, EARTH, LIMESTONE = range(12,20)
def tag_tree(first, x, z):
    offset = sum(len(mesh.vertices) for mesh in groups)
    tree_ranges.append((offset+first,offset+len(vertices),x,z))

def rgb(c, gain=1):
    if isinstance(c, str):
        c = bytes.fromhex(c)
    return tuple(min(255, round(v * gain)) for v in c)

def shape(pts, polys, c, kind=STONE):
    off = len(vertices)
    vertices.extend((x,-z,y) for x,y,z in pts)
    faces.extend(tuple(off+i for i in face) for face in polys)
    colors.extend([rgb(c)] * len(pts))
    kinds.extend([kind] * len(pts))

def card(p, side, up, surface, rect, tint):
    """A twig or clump, with bottom center p, on a selected part of the scan."""
    start = len(vertices) + sum(len(mesh.vertices) for mesh in groups)
    left,top,right,bottom = rect
    if rng.random()<.5:
        left,right=right,left
    card_uv.append((start,left,top,right,bottom,round(255*u(.63,1))))
    shape([p-side,p+side,p+side+up,p-side+up],[(0,1,2,3)],tint,surface)

def group(name):
    me = bpy.data.meshes.new(name)
    me.from_pydata(vertices, [], faces)
    me.update()
    attr = me.color_attributes.new(name="Albedo", type="BYTE_COLOR", domain="POINT")
    rgba = np.ones((len(vertices),4), dtype=np.float32)
    rgba[:,:3] = np.array(colors)/255
    attr.data.foreach_set("color_srgb", rgba.ravel())
    me.attributes.new("Surface", "INT", "POINT").data.foreach_set("value", np.array(kinds, np.int32))
    obj = bpy.data.objects.new(name, me)
    scene.collection.objects.link(obj)
    me.materials.append(mat)
    groups.append(me)
    print(name, len(vertices), flush=True)
    vertices.clear()
    faces.clear()
    colors.clear()
    kinds.clear()

mat = bpy.data.materials.new("Courtyard • Albedo")
if not mat.use_nodes:
    mat.use_nodes = True
nodes = mat.node_tree.nodes
col = nodes.new('ShaderNodeVertexColor')
col.layer_name = 'Albedo'
col.location = (-500,200)
mat.node_tree.links.new(col.outputs[0], nodes.get('Principled BSDF').inputs['Base Color'])

def box(p, size, c, kind=WOOD, a=X, b=Y):
    a, b = V(a).normalized(), V(b).normalized()
    d = a.cross(b)
    v = [V(p)+a*i*size[0]/2+b*j*size[1]/2+d*k*size[2]/2
         for k in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    shape(v, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], c, kind)

def rod(p, q, r, c, kind=WOOD, end=None, n=8):
    p, q = V(p), V(q)
    axis = (q-p).normalized()
    x = axis.cross(Y if abs(axis.y)<.95 else X).normalized()
    z = axis.cross(x)
    rim = [x*cos(i*tau/n)+z*sin(i*tau/n) for i in range(n)]
    pts = [p+t*r for t in rim]+[q+t*(r if end is None else end) for t in rim]
    shape(pts, [tuple(reversed(range(n))), tuple(range(n,2*n))]+
          [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)], c, kind)

def beam(p, q, w, d, c, axis=Z):
    direction = V(q)-V(p)
    box((V(p)+V(q))*.5, (direction.length,w,d), c, WOOD, direction, V(axis).cross(direction))

def rock(p, rx, h, rz, c, kind=STONE, n=7):
    # Taper both edges for split fieldstone, slate pavers and rounded pottery.
    a = u(0,6)
    rim = [V((cos(a+i*tau/n)*rx*u(.85,1.1),0,sin(a+i*tau/n)*rz*u(.85,1.1))) for i in range(n)]
    pts = [V(p)+t*s+Y*(k+u(-.04,.04))*h for k,s in ((-.5,.74),(.18,1),(.48,.77)) for t in rim]
    fs = [tuple(range(n)), tuple(reversed(range(2*n,3*n)))]
    for k in (0,n):
        fs += [(k+i,k+n+i,k+n+(i+1)%n,k+(i+1)%n) for i in range(n)]
    shape(pts,fs,c,kind)

timber, oak, trim, brick = "4f3022", "905f3e", "dcb984", "95543c"
slates = ["49545b","51585c","545a58","626467","606264","4e5052","545051"]
stone = ["958b7d","827c72","b0a393","786e63","9f9382"]
leaves = ["526c29","769034","8a9a37","436333","627f30","718638"]
petals = ["fff4dc","de6875","eb9da2","ffa722","bd343a","9573ce"]

def roof(x,z,base,w,d,h,across=False,scale=1,red=False):
    # Overlapping courses with offset joints, individual ridge caps and exposed bargeboards.
    axis, slope = (Z,X) if across else (X,Z)
    center = V((x,base+h,z))
    for sign in (-1,1):
        run = sign*slope*d/2-Y*h
        normal = (sign*slope*h+Y*d/2).normalized()
        a = axis if axis.cross(normal).dot(run)>0 else -axis
        box(center+run/2, (w,.11*scale,run.length), timber, WOOD,a,normal)
        rows, cols = max(3,round(run.length/(.275*scale))),max(4,round(w/(.275*scale)))
        for j in range(rows):
            for i in range(cols+(j%2)):
                lo = max(0,i-(j%2)*.5)
                hi = min(cols,i+1-(j%2)*.5)
                v = center+a*w*((lo+hi)/2/cols-.5)+run*((j+.5)/rows)+normal*(.092*scale)
                tint = pick(["a34423","ad5136","963d25","ba6344"] if red else slates)
                box(v,(w*(hi-lo)/cols-.004,.045*scale,run.length/rows+.058*scale),
                    rgb(tint,u(.92,1.09)),SLATE,a,normal-run.normalized()*.105)
        for s in (-1,1):
            box(center+run/2+axis*s*w*.5,(.136*scale,.23*scale,run.length+.08),oak,WOOD,a,normal)
        box(center+run,(w+.14,.16*scale,.135*scale),timber,WOOD,axis,Y)
    m = round(w/(.42*scale))
    for i in range(m):
        p = center+axis*w*(i/m-.5)+Y*(.125*scale)
        rod(p,p+axis*(w/m-.006),.133*scale,brick if red else pick(slates),SLATE,n=10)

def gable(x,z,y,w,d,h,c):
    shape([(x+dx,y+dy,z+dz) for dz in (-d/2,d/2) for dx,dy in ((-w/2,0),(w/2,0),(0,h))],
          [(2,1,0),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],c)

def pane(x,y,z,w,h,side=0,shutters=False):
    a = (X, Z, -X, -Z)[side]
    front = a.cross(Y)
    p = V((x,y,z))
    def piece(dx,dy,dz,width,height,depth,c,k=WOOD):
        box(p+a*dx+Y*dy+front*dz,(width,height,depth),c,k,a,Y)
    piece(0,0,.02,w+.18,h+.2,.14,timber)
    piece(0,0,.101,w,h,.04,"668094",GLASS)
    for s in (-1,1):
        piece(s*w*.5,0,.15,.078,h+.08,.1,trim)
        piece(0,s*h*.5,.15,w+.08,.075,.1,trim)
        if shutters:
            for j in range(4):
                piece(s*(w*.5+.15+j*.115),0,.09,.109,h,.11,rgb("3e6861",u(.85,1.1)))
            for j in (-1,1):
                piece(s*(w*.5+.32),j*h*.36,.16,.46,.06,.04,"273d39")
    piece(0,0,.154,.046,h,.06,trim)
    for j in (-1,1):
        piece(0,j*h/6,.15,w,.04,.06,trim)
    piece(0,-h/2-.115,.15,w+.42,.13,.38,oak)

def lantern(x,y,z,r=.14):
    for s in (-1,1):
        rod((x,y+s*r,z),(x,y+s*1.4*r,z),r*1.3,"38281e",BRASS,r*.77)
    rod((x,y-r,z),(x,y+r,z),r,"ffbd67",GLASS)
    for i in range(4):
        a,b = x+r*cos(i*pi/2),z+r*sin(i*pi/2)
        rod((a,y-r,b),(a,y+r,b),.014,timber,n=4)

# Long plaster farmhouse, projecting timber gable and two pitched dormers.
x0,z0=-6.64,-7.02
box((x0,1.65,z0),(7.84,3.3,5.24),"ebdbb9",WALL if PHOTO else STONE)
for s in (-1,1):
    side=x0+s*3.92
    shape([(side,3.3,z0-2.62),(side,3.3,z0+2.62),(side,5.76,z0)],[(0,1,2)],"dfc8a1")
    for z in [-2.62,0,2.62]:
        box((side,1.7,z0+z),(.23,3.4,.23),timber)
    if s<0:
        for dz in (-1.35,1.35):
            pane(side,1.81,z0+dz,1.12,1.41,1,True)
        pane(side,4.04,z0,.82,.95,1)
    else:
        for dz in (-1.35,1.35):
            pane(side,1.81,z0+dz,1.12,1.41,3,True)
        pane(side,4.04,z0,.82,.95,3)
    for y in (.5,3.24):
        box((side,y,z0),(.22,.18,5.4),timber)
    for dx in (-2.44,2.44):
        pane(x0+dx,1.85,z0+2.62,1.28,1.58,0,True)
        box((x0+dx,.87,-4.16),(1.69,.26,.4),oak)
    box((x0+s*1.17,1.66,-4.37),(.17,3.32,.18),timber)
    beam((x0+1.18*s,2.43,-4.25),(x0+1.98*s,3.26,-4.25),.15,.17,timber)
for dx in (-2.45,0,2.45):
    pane(x0+dx,1.85,-9.64,1.22,1.48,2,True)
    box((x0+dx,.89,-9.84),(1.7,.24,.41),oak)
for z in (-9.65,-4.38):
    for y in (.47,3.23):
        box((x0,y,z),(8.13,.2,.22),timber)
for j in range(3):
    for i in range(20):
        for z in (-9.67,-4.38):
            rock((x0-3.88+(i+.2*(j%2))*.4,.09+j*.18,z),.279,.24,.2,pick(stone))
    for i in range(13):
        for x in (x0-3.93,x0+3.93):
            rock((x,.1+j*.18,z0-2.5+i*.41),.21,.24,.29,pick(stone))
roof(x0,z0,3.03,8.95,6.42,2.98)
for dx in (-2.36,2.36):
    x=x0+dx
    box((x,4.15,-5.82),(1.43,1.15,1.9),oak)
    gable(x,-5.82,4.72,1.43,1.9,.78,"c09b71")
    pane(x,4.22,-4.87,.88,.87)
    roof(x,-5.76,4.66,2.44,1.94,1.02,True,.75)
    for i in (-1,1):
        box((x+i*.664,4.21,-4.84),(.1,1.16,.12),timber)
for j in range(14):
    for i in (-1,1):
        box((-9.78+(i*.2 if j%2 else 0),4.65+j*.18,-7.25+(0 if j%2 else i*.2)),
            ((.397,.174,.799) if j%2 else (.799,.174,.397)),rgb(brick,u(.76,1.22)),STONE)
box((-9.78,7.14,-7.25),(1,.2,1),"756957",STONE)
for i in (-1,1):
    rod((-9.78+i*.21,7.24,-7.25),(-9.78+i*.21,7.71,-7.25),.16,brick,STONE,.18,12)
if PHOTO:
    # Flashings, gutters, downpipes and masonry caps at the eaves.
    for side in (-1,1):
        z=z0+side*3.245
        rod((x0-4.5,2.96,z),(x0+4.5,2.96,z),.083,"625c52",BRASS,n=14)
        for i in range(12):
            x=x0-4.31+i*.784
            rod((x,2.96,z),(x+.027,2.96,z),.094,"3f423f",BRASS,n=12)
        x=x0+side*3.94
        a=V((x,2.94,z))
        b=V((x,2.48,z-side*.4))
        c=V((x,.27,b.z))
        for p,q in [(a,b),(b,c),(c,c+Z*side*.32-Y*.14)]:
            rod(p,q,.072,"595954",BRASS,n=14)
        for y in (.47,1.74,2.41):
            rod((x,y,b.z),(x,y+.057,b.z),.085,"323534",BRASS)
    for s in (-1,1):
        for j in range(8):
            rock((x0+s*3.85,.31+j*.32,z0+2.61),.245,.30,.16,pick(stone),LIMESTONE,8)
group("01 • Slate cottage | 屋瓦与烟囱")

box((x0,1.53,-4.31),(1.62,2.65,.38),timber)
for i in range(8):
    box((x0+(i-3.5)*.153,1.49,-4.10),(.149,2.33,.09),rgb("456c63",u(.85,1.12)))
pane(x0,2.11,-4.04,.92,.64)
rod((x0+.44,1.21,-4),(x0+.44,1.21,-3.84),.077,"e2a442",BRASS)
for j in range(3):
    box((x0,.065+j*.12,-3.48-j*.28),(2.68-j*.19,.14, .92-j*.24),pick(stone),STONE)
gable(x0,-4.11,3.01,2.56,1.92,1.36,"e4d6b1")
roof(x0,-4.25,2.8,2.78,3.08,1.74,True,.77)
for s in (-1,1):
    x=x0+s*1.19
    box((x,1.58,-3.24),(.22,3.05,.22),timber)
    box((x,.34,-3.24),(.37,.65,.38),pick(stone),STONE)
    beam((x,2.42,-3.24),(x0+s*.54,3.06,-3.24),.14,.18,oak)
    beam((x,3.07,-3.09),(x0,4.32,-3.09),.138,.18,timber)
    lantern(x,2.08,-3.01)
box((x0,3.04,-3.11),(2.76,.16,.21),timber)
box((x0,3.65,-3.09),(.14,1.28,.13),timber)
group("02 • Porch | 木廊与灯具")

# Village well: individual staggered voussoirs, crank, rope and stave bucket.
wx,wz=.0625,-.573
for j in range(6):
    for i in range(15):
        a=(i+.5*(j%2))*tau/15
        t=V((cos(a),0,sin(a)))
        box(V((wx,.093+.185*j,wz))+t*.925,(.391,.181,.29 if j<5 else .4),
            rgb(pick(stone),u(.9,1.1)),STONE,Y.cross(t),Y)
rod((wx,.24,wz),(wx,.26,wz),.85,"41616a",WATER,n=24)
for s in (-1,1):
    x=wx+s*.95
    box((x,1.85,wz),(.19,2.61,.22),oak)
    for k in (-1,1):
        beam((x,2.05,wz),(x,2.62,wz+k*.74),.11,.16,oak,X)
    box((x,2.57,wz),(.18,.15,2.19),timber)
roof(wx,wz,2.39,2.83,2.68,1.04,scale=.81)
rod((-1.24,1.91,wz),(1.42,1.91,wz),.117,timber,n=12)
rod((1.34,1.91,wz),(1.34,1.51,wz),.052,oak)
rod((1.34,1.51,wz),(1.61,1.51,wz),.064,oak)
for i in range(11):
    rod((i*.04-.2,1.91,wz),(i*.04-.163,1.91,wz),.163,"c39966",n=12)
rod((wx,1.91,wz+.14),(wx,.26,wz+.14),.019,trim)
def barrel(x,y,z,r,h):
    for i in range(16):
        a=i*tau/16
        t=V((cos(a),0,sin(a)))
        box(V((x,y+h/2,z))+t*r,(r*.384,h,.053),rgb(oak,u(.74,1.17)),WOOD,Y.cross(t),Y)
    for f in (.14,.86):
        rod((x,y+h*f-.025,z),(x,y+h*f+.025,z),r+.046,"444141",BRASS,n=16)
    rod((x,y+.73*h,z),(x,y+.75*h,z),r,"3d3021",n=16)
barrel(.36,1.11,.29,.193,.39)
barrel(-9.96,0,-3.66,.42,1.04)
barrel(-10.82,0,-3.94,.32,.8)
# Kennel with recessed entrance.
kx,kz=-3.25,-.57
for i in range(10):
    for s in (-1,1):
        box((kx+s*.89,.785,kz+(i-4.5)*.208),(.122,1.57,.202),rgb(oak,u(.83,1.18)))
    x=kx+(i-4.5)*.18
    ht=1.54 if abs(i-4.5)>2 else .31
    box((x,1.54-ht/2,kz+1.04),(.177,ht,.123),rgb(oak,u(.84,1.17)))
box((kx,.69,kz+.85),(1.22,1.38,.09),"281d19")
gable(kx,kz,1.53,1.89,2.14,.88,"a37550")
roof(kx,kz,1.38,2.66,2.39,1.18,True,.7,True)
for s in (-1,1):
    box((kx+s*.45,.62,kz+1.123),(.13,1.25,.16),trim)
    box((kx+s*.88,.72,kz+1.074),(.14,1.48,.2),timber)
    beam((kx+s*1.22,1.35,kz+1.39),(kx,2.56,kz+1.39),.13,.12,trim)
box((kx,1.24,kz+1.13),(1.04,.15,.17),trim)
box((kx,.086,kz+1.19),(1.96,.15,.63),oak)
box((kx,1.72,kz+1.144),(.82,.3,.095),timber)
rod((kx-.18,1.72,kz+1.21),(kx+.18,1.72,kz+1.21),.048,"efd4a1")
for dx in (-.18,.18):
    for dy in (-.044,.044):
        rod((kx+dx,1.72+dy,kz+1.2),(kx+dx,1.72+dy,kz+1.24),.065,"efd4a1")
box((-1.91,.55,.51),(.12,1.1,.12),oak)
lantern(-1.91,1.24,.51,.158)
group("03 • Well and kennel | 石井和犬舍")

fx,fz=2.875,2.373
rock((fx,.01,fz),1.39,.058,1.31,"5d4f42",n=17)
for i in range(15):
    a=i*tau/15
    rock((fx+1.04*cos(a),.126,fz+1.04*sin(a)),.29,u(.29,.48),.29,pick(stone))
for i in range(9):
    v=V((cos(i*2.4),0,sin(i*2.4)))
    p=V((fx,.17,fz))
    rod(p+v*.87,p-v*.27+Y*u(.2,.58),.117,rgb(timber,u(.57,1)),n=7)
if PHOTO:
    for i in range(6):
        a=i*pi/6
        card(V((fx,.21,fz)), V((cos(a),0,sin(a)))*u(.52,.75), Y*u(1.1,1.65),
             FLAME, (0,0,1,1), "e79932")
for i in range(0 if PHOTO else 32):
    p=V((fx+u(-.4,.4),.22,fz+u(-.4,.4)))
    rod(p,p+Y*u(.32,1.14)+X*u(-.18,.18),u(.08,.24),pick(["ffaa1c","ff6712","ffde73"]),FIRE,.012,6)
for x,z in [(5,2.91),(4.53,.71),(1.12,3.82)]:
    rod((x,0,z),(x,.57,z),.36,timber,BARK if PHOTO else WOOD,end=.31,n=10)
    rod((x,.567,z),(x,.585,z),.291,trim,n=10)

def fence(p,q,count):
    p,q=V(p),V(q)
    delta=(q-p)/count
    for i in range(count+1):
        v=p+delta*i
        box(v+Y*.735,(.19,1.47,.185),rgb(oak,u(.8,1.12)))
        box(v+Y*1.47,(.243,.065,.239),timber)
        if i==count: break
        for h in (.44,1.13):
            beam(v+Y*h,v+Y*h+delta,.157,.105,rgb(oak,u(.8,1.1)),delta.cross(Y))
        if i%3==0:
            beam(v+Y*.43,v+Y*1.14+delta,.105,.081,oak,delta.cross(Y))
fence((-2.36,0,-5.3),(9.88,0,-5.3),6)
fence((10.32,0,-3.71),(11.73,0,8.38),6)
fence((-11.74,0,-4.75),(-11.74,0,8.97),7)
if PHOTO:
    # Seasoned logs in a lean-to along the rear fence.
    for j in range(7):
        for i in range(11-j//3):
            r=u(.095,.143)
            p=V((4.04+i*.273+j*.027,r+.213*j,-4.43+u(-.13,.12)))
            rod(p-Z*.49,p+Z*.48,r,"806148",BARK,r*.92,11)
            rod(p+Z*.48,p+Z*.485,r*.81,rgb(trim,u(.67,1)),WOOD,n=10)
    for j in range(10):
        beam((3.79+j*.32,1.68,-3.55),(3.79+j*.32,1.82,-5.02),.064,.314,oak,X)
for i in range(0 if PHOTO else 6):
    x=4.58+(i%3)*.92+(i//3)*.29
    y=.36+(i//3)*.7
    box((x,y,-4.29),(.91,.69,1.24),rgb("d5ab5f",u(.87,1.13)),GRASS)
    for s in (-1,1):
        box((x+.27*s,y,-4.29),(.029,.702,1.253),timber)
        for j in range(14):
            z=-3.65-u(0,.1)
            rod((x+u(-.35,.35),y-.35,z),(x+u(-.41,.41),y+.32,z),.012,trim,n=3)
for j in range(6):
    for i in range(8-j//2):
        p=V((-2.31+.295*i+(j//2)*.145,.15+j*.26,-4.67))
        rod(p-Z*.43,p+Z*.42,.155,timber,n=9)
        rod(p+Z*.42,p+Z*.429,.125,rgb(trim,u(.72,1.12)),n=9)
group("04 • Fireside | 篝火与围栏")

# The flat navigation plane grades continuously into an undulating meadow.
def path(z):
    return -6.72+.22*(z+3.3)+.55*sin(z*.57+1)
def elevation(x,z):
    d=max(0,abs(x)-10.8,-z-9.9,z-10)
    return -.024+min(1,d*.32)*(.15+.53*sin(x*.46+z*.31)+.34*cos(x*.73-z*.23)+.18*cos(x*1.43)) + max(0,-z-10)*.165

def soil(x,z):
    if z>=-3.74 and abs(x-path(z))<1.1+.17*sin(z*1.53): return "b0936b"
    if hypot(x-fx,z-fz)<1.96 or hypot(x-wx,z-wz)<1.69: return "948051"
    return pick(["758539","839544","8e984c","798c3c","879747"])
def grid(xs,zs,point,tint,kind):
    start=len(vertices)
    for j,z in enumerate(zs):
        for i,x in enumerate(xs):
            p=point(x,z)
            vertices.append((p[0],-p[2],p[1]))
            kinds.append(kind)
            colors.append(rgb(tint(*p)))
            if i and j:
                k=start+i+j*len(xs)
                faces.append((k-len(xs)-1,k-1,k,k-len(xs)))
axis=[-58,-42,-34,-29,-25,-22,-20]+[i/5 for i in range(-91,92)]+[20,22,25,29,34,42,58]
grid(axis,axis,lambda x,z:(x,elevation(x,z),z),lambda x,y,z: soil(x,z),GRASS)
for j in range(48):
    z=-2.9+.512*j
    for sign in (-1,1):
        x=path(z)+sign*u(.24,.46)
        rock((x,.002,z+u(-.09,.09)),u(.34,.52),u(.048,.1),u(.24,.33),pick(stone),PATH)
    for i in range(7):
        x=path(z)+pick([-1,1])*u(.75,1.22)
        rock((x,-.004,z+u(-.24,.24)),u(.03,.135),.07,u(.04,.14),pick(stone),PATH,5)
# Distant ridges wrap around the orbit camera.
for layer in range(0 if PHOTO else 3):
    def ridge(a,t):
        r=27+layer*11+t*5+2*cos(9*a)
        peak=6+layer*4+2.3*sin(7*a+layer)+1.8*sin(13*a)+.83*cos(34*a+layer)+u(-.63,.63)
        return (sin(a)*r,-2+(peak+2)*t,-cos(a)*r)
    grid([i*tau/600 for i in range(601)],[j/12 for j in range(13)],ridge,
         lambda x,y,z: ["44604b","536361","647078"][layer],MOUNTAIN)
group("05 • Valley | 山谷与石板路")

def spray(p,r,count,c,sz,kind=LEAF):
    if PHOTO:
        if kind==LEAF:
            for i in range(max(5,round(count*.32))):
                a=u(0,tau)
                dir=V((cos(a),u(-.67,.96),sin(a)))
                side=V((-sin(a),u(-.39,.39),cos(a)))
                tip=V(p)+dir*r*u(.02,.73)
                card(tip, side*min(r*.36,sz*1.9),
                     (dir+Y*.44)*min(.69*r,sz*3.51),LEAF,
                     pick([(.004,.02,.454,.55),(.004,.516,.477,.997),(.445,.016,.849,.626)]),c)
        else:
            for i in range(max(1,count//3)):
                q=V(p)+V((u(-r,r),u(-r,r),u(-r,r)))
                a=u(0,tau)
                b=V((cos(a),.5,sin(a)))
                t=Y.cross(b)
                for j in range(5):
                    d=b*cos(j*tau/5)+t*sin(j*tau/5)
                    v=d.cross(Y)*sz*.4
                    shape([q,q+d*sz*.74+v,q+d*sz+Y*sz*.4,q+d*sz*.74-v],[(0,1,2,3)],c,BLOOM)
        return
    # Irregular sprays, with a dark interior and sunlit new growth at the tips.
    p=V(p)
    for _ in range(count):
        a=u(0,tau)
        dy=u(-1,1)
        v=V((cos(a)*sqrt(1-dy*dy),dy*.81,sin(a)*sqrt(1-dy*dy)))*u(.3,1)
        q=p+v*r
        l=u(.63,1.31)*sz
        d=V((cos(a),u(-1.44,1.28),sin(a)))*l
        b=V((-sin(a),u(-.85,.85),cos(a)))*l*.58
        shape([q-d,q+b,q+d,q-b],[(0,1,2,3)],rgb(c,u(.72,1.21)*(.91+v.y*.32)),kind)

def tree(x,z,h):
    first=len(vertices)
    base=V((x,elevation(x,z),z))
    if PHOTO:
        def branch(p,d,r,level):
            q=p+d
            rod(p,q,r,rgb("715441",u(.76,1.21)),BARK,r*.69,n=12 if level>1 else 6)
            if level==0:
                spray(q,.67,53,pick(leaves),.126)
                return
            phase=u(0,tau)
            for i in range(3 if level>1 else 4):
                a=phase+i*2.4
                tip=d.normalized()*.62+V((cos(a),u(-.22,.67),sin(a)))
                branch(q,tip.normalized()*d.length*u(.6,.83),r*.51,level-1)
        trunk=base+Y*h*.22-X*.22
        rod(base,trunk,h*.058,"75523e",BARK,h*.042,16)
        for j in range(8):
            a=j*2.4
            d=V((cos(a),0,sin(a)))
            rod(base+Y*.83,base+d*u(.7,1.24),.226,"60412e",BARK,.035)
            branch(trunk, (d*u(.48,1.18)+Y*u(.54,1.75)).normalized()*h*u(.19,.294),h*.022,3)
        branch(trunk, Y*h*.39, h*.024,3)
        tag_tree(first,x,z)
        return
    joint=base+Y*h*.315-X*.32
    rod(base,joint,h*.07,"473326",WOOD,h*.042,12)
    for i in range(9):
        a=i*2.4
        t=V((cos(a),0,sin(a)))
        rod(base+Y*.9,base+t*u(.75,1.42),.245,"513821",WOOD,.063)
        fork=joint+t*h*u(.115,.237)+Y*h*u(.15,.39)
        rod(joint,fork,h*.037,timber,WOOD,h*.021)
        for j in range(5):
            b=a+j*2.4
            tip=fork+V((cos(b)*.154,u(.05,.255),sin(b)*.154))*h
            rod(fork,tip,h*.019,timber,WOOD,.036,6)
            for k in range(4):
                q=tip+V((u(-.87,.87),u(-.4,.61),u(-.77,.77)))
                spray(q,h*u(.074,.149),83,pick(leaves),.157)
    tag_tree(first,x,z)
tree(8,-3.52,8.87)
tree(-14.12,-5.9,7.84)
tree(14.3,3.1,6.65)
# Wind chime hanging from the oak.
beam((7.96,3,-3.52),(6.36,3.8,-3.04),.12,.11,timber)
rod((6.36,3.8,-3.04),(6.36,2.86,-3.04),.023,trim)
rod((6.36,2.86,-3.04),(6.36,2.77,-3.04),.28,oak)
for i in range(7):
    x,z=6.36+.219*sin(i*tau/7),-3.04+.219*cos(i*tau/7)
    rod((x,2.8,z),(x,1.94+.23*sin(i),z),.035,"d7b068",BRASS)
group("06 • Old oak | 橡树与风铃")

def fir(x,z,h,near):
    first=len(vertices)
    y=elevation(x,z)-.29
    if PHOTO:
        rod((x,y,z),(x,y+h,z),.019*h,"54402e",BARK,.016,8)
        for i in range(17 if near else 11):
            t=i/(17 if near else 11)
            r=h*(.189-.152*t)
            for j in range(9 if near else 6):
                a=i*2.4+j*tau/9+u(-.22,.22)
                d=V((cos(a),0,sin(a)))
                q=V((x,y+h*(.2+t*.786)+u(-.15,.15),z))
                along=(d+Y*(t*.52-.3))*r*u(.91,1.29)
                for tilt in (-1,1):
                    side=(Y.cross(d)+Y*tilt*.71)*r*.44
                    card(q,side,along,PINE,pick([(.387,.39,.735,.78),(.634,.421,.976,.836),(.189,.02,.49,.318)]),"385239")
        tag_tree(first,x,z)
        return
    rod((x,y,z),(x,y+h,z),.026*h,"473931",WOOD,.025,6)
    tint=pick(["294638","395441","293e35","39533b","354939","344f49"])
    for i in range(14 if near else 8):
        t=i/(14 if near else 8)
        r=h*(.185-.14*t)
        count=11 if near else 7
        for j in range(count):
            a=j*tau/count+i*2.4
            d=V((cos(a),0,sin(a)))
            b=Y.cross(d)
            p=V((x,y+h*(.19+t*.72)+u(-.04,.04)*h,z))
            q=p+d*r*u(.73,1.19)
            c=rgb(tint,u(.71,1.09)+t*.24)
            crown=p+Y*h*(.098 if near else .155)
            shape([crown,q-b*r*.28,q-Y*r*.25+d*.18,q+b*r*.28],
                  [(0,1,2),(0,2,3)],c,PINE)
            if near:
                for side in (-1,1):
                    root=crown.lerp(q,.52)
                    tip=q+b*r*side*u(.22,.49)-Y*r*u(.16,.47)
                    shape([root,tip,q],[(0,1,2)],rgb(c,u(.83,1.16)),PINE)
    tag_tree(first,x,z)
if PHOTO:
    for j in range(26):
        x=-17+j*1.36+u(-.42,.42)
        fir(x,u(-16,-10.7),u(5.7,11.5),True)
for i in range(44 if PHOTO else 228):
    x,z=u(-29,29),u(-27,-10.65)
    fir(x,z,u(3.8,8.2),z>-16 and abs(x)<19)
for i in range(34 if PHOTO else 125):
    a=u(0,tau)
    r=u(21,28)
    fir(r*sin(a),r*cos(a),u(3.7,7.4),False)
group("07 • Woodland | 冷杉林")

def bush(x,y,z,r,palette=None):
    spray((x,y+r*.51,z),r,round(126*r+37),pick(leaves),min(.151,r*.29))
    if palette:
        for i in range(round(12*r)+2):
            a=u(0,tau)
            p=(x+cos(a)*r*.81,y+r*u(.68,1.32),z+sin(a)*r*.81)
            spray(p,r*.167,14,pick(palette),r*.074,STONE)
for i in range(170):
    x,z=u(-17,17),u(-10.5,-6.24)
    if -11.41<x<-2: continue
    bush(x,elevation(x,z),z,u(.53,1.61))
for i in range(125):
    x,z=pick([-1,1])*u(11.87,15),u(-8,15)
    bush(x,elevation(x,z),z,u(.42,1.33),petals if i%5==0 else None)
for x,z in [(-8.8,-3.16),(-4.63,-3.8),(-10.87,-2.6),(2.57,-4.45),(7.71,-2.1),
            (9.62,-2.38),(-2.24,-3.73),(-9.97,5.92),(8.97,6.41),(-1.41,9.96),(5.89,9.44)]:
    for j in range(6):
        bush(x+u(-.96,.96),-.05,z+u(-.47,.47),u(.33,.79),pick([petals[:3],petals[-1:],None]))
for s in (-1,1):
    for i in range(8):
        bush(x0+s*2.44+(i-3.5)*.182,.93,-4.01,.23,petals[:3])
    for i in range(34):
        bush(x0+s*3.88+u(-.17,.17),u(0,3.02),-4.25,u(.156,.37))
# Meadow tussocks and mixed wildflowers. Keep the main paths clear.
group("08 • Borders | 绣球与窗台花箱")
for i in range(18100 if PHOTO else 23000):
    x,z=u(-15.5,15.5),u(-11,16)
    if ((-10.6<x<-2.54 and -9.66<z<-4.1) or (z>-3.57 and abs(x-path(z))<u(.83,1.23))
        or hypot(x-fx,z-fz)<1.43 or hypot(x-wx,z-wz)<1.21): continue
    p=V((x,elevation(x,z),z))
    edge=max(abs(x)*.108,z*.127,-z*.22)
    size=u(.074,.192)*(1 if edge<.91 else 2.24)
    tint=pick(["869633","748937","849643","adac4d","939b3d"])
    if PHOTO:
        size*=u(1.04,1.46)
        for j in range(2):
            a=u(0,tau)
            side=V((sin(a),0,cos(a)))*size*u(.76,1.37)
            card(p,side,Y*size, TUFT,pick([(.195,.746,.476,.889),(.575,.75,.814,.876),(.198,.889,.449,.996)]),tint)
    for j in range(0 if PHOTO else 4):
        a=u(0,tau)
        d=V((sin(a),0,cos(a)))
        q=p+d*u(.016,.117)
        b=d.cross(Y)*u(.012,.034)
        shape([q-b,q+b,q+d*size*.52+Y*size*u(.56,1.28)],[(0,1,2)],rgb(tint,u(.77,1.25)),GRASS)
    if rng.random()<(.097 if edge>.81 else .015):
        q=p+Y*size*1.4
        shape([p-X*.012,p+X*.012,q],[(0,1,2)],"566923",GRASS)
        spray(q,.056,5,pick(petals),.035,STONE)
group("09 • Meadow | 草丛和野花")

def mesh_arrays(mesh):
    n=len(mesh.vertices)
    p=np.empty(n*3,np.float32)
    mesh.vertices.foreach_get("co",p)
    p=p.reshape((-1,3))[:,[0,2,1]]
    p[:,2]*=-1
    rgba=np.empty(n*4,np.float32)
    mesh.color_attributes["Albedo"].data.foreach_get("color_srgb",rgba)
    color=rgba.reshape((-1,4))[:,:3]
    kind=np.empty(n,np.int32)
    mesh.attributes["Surface"].data.foreach_get("value",kind)
    mesh.calc_loop_triangles()
    tri=np.empty(len(mesh.loop_triangles)*3,np.int32)
    mesh.loop_triangles.foreach_get("vertices",tri)
    return p,color,kind,tri.reshape((-1,3))

def bake_contact(p,kind,tri):
    # A local voxel approximation of sky visibility, sampled at two radii.
    dims=np.array([256,96,256])
    coords=(p+np.array([16,.5,16],np.float32))*8
    def indices(pts):
        return tuple(pts.astype(np.int32).clip(0,dims-1).T)
    occ=np.zeros(dims,np.float32)
    solid=~np.isin(kind,[GRASS,LEAF,FIRE,MOUNTAIN,PATH,PINE,TUFT,FLAME,BLOOM])
    t=tri[solid[tri[:,0]]]
    a,b,c=coords[t].transpose(1,0,2)
    for i in range(9):
        for j in range(9-i):
            occ[indices(a+(b-a)*(i/8)+(c-a)*(j/8))]=1
    ao=np.ones(len(p),np.float32)
    for radius,strength in [(2,.82),(5,.91)]:
        for axis in range(3):
            v=occ.swapaxes(0,axis)
            pad=np.pad(v,((radius+1,radius),(0,0),(0,0))).cumsum(axis=0)
            v[:]=(pad[2*radius+1:]-pad[:-2*radius-1])/(2*radius+1)
        ao-=occ[indices(coords+np.array([0,1,0]))]*strength
    return ao.clip(.53,1)

arrays=[mesh_arrays(me) for me in groups]
p,color,kind=[np.concatenate(parts) for parts in zip(*[a[:3] for a in arrays])]
offsets=np.cumsum([0]+[len(a[0]) for a in arrays[:-1]])
tri=np.concatenate([a[3]+off for off,a in zip(offsets,arrays)]).astype('<u4')
color*=(.24+.76*bake_contact(p,kind,tri))[:,None]
# 12 bytes/vertex: 2mm units, sRGB, surface ID and signed tree center (quarter metres).
packed=np.zeros((len(p),12),np.uint8)
assert abs(p).max()<65.535
packed[:,:6]=np.ascontiguousarray(np.rint(p*500).astype('<i2')).view(np.uint8).reshape(-1,6)
packed[:,6:9]=np.rint(color*255)
packed[:,9]=kind
for first,last,x,z in tree_ranges:
    packed[first:last,10:12]=np.rint([4*x,4*z]).astype(np.int8).view(np.uint8)
if PHOTO:
    for i,l,t,r,b,k in card_uv:
        packed[i:i+4,6:8]=np.rint(np.array([[l,b],[r,b],[r,t],[l,t]])*255)
        packed[i:i+4,8]=k
raw=struct.pack('<4sII',b'YRD2',len(p),tri.size)+packed.tobytes()
raw+=bytes(-len(raw)%4)+np.diff(tri.ravel(),prepend=np.uint32(0)).astype('<u4').tobytes()
asset=ROOT/'src/models'/('photo.mesh.gz' if PHOTO else 'courtyard.mesh.gz')
asset.parent.mkdir(exist_ok=True)
asset.write_bytes(gzip.compress(raw,compresslevel=6,mtime=0))
print('Export',len(p),len(tri),asset.stat().st_size,flush=True)
bpy.ops.object.camera_add(location=(-6,-20,9))
cam=bpy.context.object
cam.rotation_euler=(V((-.9,1.65,1.96))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=36
scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(6,-4,10))
sun=bpy.context.object
sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy=3
sun.data.angle=.08
scene.world=bpy.data.worlds.new("Valley sky")
scene.world.color=(.38,.5,.68)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
if PHOTO:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from farm_photo_materials import bind_materials
    bind_materials(scene, groups, packed)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/('林间小院.blend' if PHOTO else '乡间小院.blend')),compress=True)
