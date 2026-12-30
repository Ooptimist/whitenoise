"""Exercise all shared Blender scenes in Edge, including offline and idle modes."""
import argparse
import base64
import functools
import gzip
import math
import struct
import subprocess
import http.server
from pathlib import Path
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import DIORAMA_SCENES, DIST, RETIRED_SCENERY, model_files


def check_texture(original):
    from PIL import Image, ImageChops, ImageStat
    target = ROOT / 'dist/desktop' / original.with_suffix('.webp').name
    with Image.open(original) as reference, Image.open(target) as texture:
        assert texture.format == 'WEBP' and texture.size == reference.size
        error = ImageStat.Stat(ImageChops.difference(reference, texture)).rms
        assert max(error) < 12, (original, error)


def check_art_assets(offline):
    """A valid buffer of plain source cuboids is still a broken detailed scene."""
    src = ROOT / 'src'
    panels = set(RETIRED_SCENERY)
    assert panels.isdisjoint(model_files())
    if not offline:
        assert all(not (ROOT/'dist/desktop'/name).exists() for name in panels)
        meshes = [arg for name, path in model_files().items()
                  if name.endswith(('.bin', '.dio')) for arg in (str(path), name)]
        subprocess.run(['node', str(ROOT/'tools/pack_desktop_meshes.cjs'), '--verify',
                        str(ROOT/'dist/desktop'), *meshes], check=True)
    for scene in DIORAMA_SCENES:
        packed = (src / 'models' / f'{scene}.diorama.gz').read_bytes()
        raw = gzip.decompress(packed)
        magic, vertices, count, fixed, sheets = struct.unpack_from('<4sIIII', raw)
        assert magic == b'DIO1' and 0 < fixed <= count - sheets, scene
        end = 20 + 32 * vertices
        assert end + count * 4 == len(raw), scene
        # DIO1 stores tag and part as half floats in each 32-byte vertex.
        records = list(struct.iter_unpack('<hhh12xee10x', raw[20:end]))
        assert any(tag >= 64 for x, y, z, tag, part in records), scene
        # World geometry is encoded in 1/64 m units, not the near mesh's
        # 1/1024 m. Check relief and reach in both directions of each axis.
        extensions = {
            'desert': (79, 110, 235, 9), 'weatherstation': (79, 111, 240, 38),
            'deep': (79, 111, 48, 18), 'karst': (79, 111, 77, 8),
            'hotspring': (79, 111, 142, 24), 'greenhouse': (82, 114, 42, 7),
        }
        if scene in extensions:
            panel,finish,extent,relief = extensions[scene]
            assert not any(t==panel for x,y,z,t,_ in records),scene
            land=[(x,y,z) for x,y,z,t,_ in records if t==finish]
            assert len(land)>2500 and all(max(sign*p[a] for p in land)>extent*64
                        for a in (0,2) for sign in (-1,1)),scene
            assert max(p[1] for p in land)-min(p[1] for p in land)>relief*64,scene
            assert all(row==11 for row,t in struct.iter_unpack('<17xBe12x',raw[20:end])
                       if 110<=t<=119),scene
            assert sum(t==119 for x,y,z,t,_ in records)==(0 if scene=='karst' else 4)
            if scene=='karst':
                assert {y for x,y,z,t,_ in records if t==112}=={round(-.56*64)}
        if scene == 'study':
            # Exterior foliage must stay behind the brick face. Both the tree
            # trunks and the bases of the campus buildings need solid ground.
            leaves = [z for x, y, z, tag, part in records if tag in (71, 84)]
            assert leaves and max(leaves) < -9 * 1024
            turf = [(x, y, z) for x, y, z, tag, part in records if tag == 90]
            assert turf and max(y for x, y, z in turf) == 0
            xs, _, zs = zip(*turf)
            for material in (72, 80, 85):
                bases = [(x, z) for x, y, z, tag, part in records
                         if tag == material and z < -9 * 1024 and abs(y) < 12]
                assert bases and all(min(xs) <= x <= max(xs) and min(zs) <= z <= max(zs)
                                     for x, z in bases), material
            # Pendulum, both hands, fan head and rotor have distinct pivots.
            assert {8, 15, 16, 17, 18} <= {part for x, y, z, tag, part in records}
            assert any(tag == 146 and y == 0 for x, y, z, tag, part in records)  # New Year pot
            assert any(tag == 152 for x, y, z, tag, part in records)  # citrus fruit
        if scene == 'pond':
            surfaces = {tag for x, y, z, tag, part in records}
            assert {76, 80, 81, 93, 146, 152} <= surfaces  # water, pads, petals, stream, pot, fruit
            assert {2, 9, 11, 23, 34} <= {part for x, y, z, tag, part in records}
            water = {y for x, y, z, tag, part in records if tag == 76}
            assert water == {round(-.14 * 1024)}, water  # must match the reflection plane
            wheel = [y for x, y, z, tag, part in records if part == 11]
            assert min(wheel) < min(water) and max(wheel) > 3 * 1024
            assert min(y for x, y, z, tag, part in records if tag == 146) == round(.29 * 1024)
        if scene == 'train':
            # The root, footing and foundation move relative to a shared X
            # anchor. Check every group against the continuous verge, including
            # its most extreme position just before the +/-28 wrap.
            terrain = [(x/1024, z/1024) for x, y, z, tag, part in records if tag == 85]
            xs, zs = zip(*terrain)
            span = min(max(xs), -min(xs))
            bases = {}
            for x, y, z, tag, part, anchor in struct.iter_unpack('<hhh12xeee8x', raw[20:end]):
                if part not in (35, 36):
                    continue
                x, y, z = x/1024, y/1024, z/1024
                assert abs(x-anchor)+28 < span and min(zs) <= z <= max(zs), (x, z, anchor)
                if tag in (69, 72, 79):
                    key = (part, anchor)
                    elevation = min(1.94, .22 + (-z-8.56)*.181)
                    bases[key] = min(bases.get(key, 100), y-elevation)
            assert {part for part, anchor in bases} == {35, 36}
            assert all(-.29 < h <= .002 for h in bases.values()), bases
            assert {15, 16, 35, 36, 37} <= {part for x, y, z, tag, part in records}
            if not offline:
                sky = 'train-valley.webp'
                assert (ROOT / 'dist/desktop' / sky).read_bytes() == (src / 'models' / sky).read_bytes()
        if scene == 'watermill':
            assert {r[4] for r in records} == {0,50,51,52}
            assert {76,*range(78,93)} <= {r[3] for r in records}
            assert count*.86 < fixed < count-sheets and sheets == 42
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                assert (part!=0 or tag in (76,90,91,92)) == (i>=fixed)
                assert (tag==92) == (i>=count-sheets)
            # The buckets must dip into the river without striking the mill wall.
            wheel=[(x/1024,y/1024,z/1024) for x,y,z,tag,part in records if part==50]
            assert min(x for x,y,z in wheel)>-1.64
            assert -.69 < min(y for x,y,z in wheel) < -.46
            assert {y for x,y,z,tag,part in records if tag==76} == {round(-.46*1024)}
            # Real woody stems, hanging whips, conifer fans and three mountain meshes.
            from collections import Counter
            finishes=Counter(r[3] for r in records)
            assert all(finishes[t]>1500 for t in (71,72,74,87,96))
            for t in (93,94,95):
                ridge=[(x,y,z) for x,y,z,tag,part in records if tag==t]
                assert max(y for x,y,z in ridge)>6*1024
                assert all(max(sign*p[axis] for p in ridge)>22*1024
                           for axis in (0,2) for sign in (-1,1))
            assert finishes[82]>8000
        if scene == 'weatherstation':
            assert {r[4] for r in records} == {0,50,51,52,53}
            assert {78,*range(80,89), *range(90,96)} <= {r[3] for r in records}
            assert count*.91 < fixed < count and sheets==0
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                assert (part!=0 or tag in (91,92,93)) == (i>=fixed)
            # Surveyed summit relief, not just the rolling foreground.
            assert max(y for x,y,z,t,_ in records if t==111)>46*64
            assert len({y for x,y,z,t,_ in records if t==111})>1800
            # The meadow surrounds the station on every side. The instrument
            # shelf sits at Y=0, and the windsock starts on the swivel rim.
            turf=[(x,y,z) for x,y,z,tag,_ in records if tag==78]
            assert all(max(sign*p[axis] for p in turf)>30*1024 for axis in (0,2) for sign in (-1,1))
            assert all(y==0 for x,y,z in turf if math.hypot(x,z)<12.75*1024)
            sleeve=[(x,y,z) for x,y,z,tag,part in records if part==53]
            assert min(x for x,y,z in sleeve)==round(1.559*1024)
            assert max(x for x,y,z in sleeve)==round(4.679*1024)
            cups=[(x,y,z) for x,y,z,tag,part in records if part==50]
            assert min(y for x,y,z in cups)>8.55*1024
            for name in ('alpine-ground.png',):
                art=src/'models'/name
                assert art.read_bytes().startswith(b'\x89PNG')
                if not offline:
                    check_texture(art)
        if scene == 'projection':
            assert {r[4] for r in records} == {0,50,51,52}
            assert {*range(78,88),*range(90,96),101} <= {r[3] for r in records}
            assert count*.88 < fixed < count-sheets and sheets==24
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag,part=records[cursor][3:]
                assert (tag==85) == (i>=count-sheets)
                assert (part!=0 or tag in (79,84,85)) == (i>=fixed)
            # Verify throw against the exported gate, not just the JS constants.
            corners={(x,y,z) for x,y,z,tag,_ in records if tag==79}
            beam={(x,y,z) for x,y,z,tag,_ in records if tag==85}
            mouth={v for v in beam if v[2]>0}
            assert len(mouth)==len(corners)==4 and len(beam)==8
            assert all(min(math.dist(v,w) for w in beam)<5 for v in corners)
            center=lambda vs: [sum(a)/len(vs) for a in zip(*vs)]
            front=center(mouth)
            target=center(corners)
            # Rear of the cylindrical lamphouse and the exit pupil share an axis.
            axis=[(b-a)/math.dist(front,target) for a,b in zip(front,target)]
            rear=[a-4.12*1024*d for a,d in zip(front,axis)]
            ring={(x,y,z) for x,y,z,tag,_ in records if tag==66
                  and abs(math.dist((x,y,z),rear)-.431*1024)<1.5
                  and abs(sum((v-a)*d for v,a,d in zip((x,y,z),rear,axis)))<1.5}
            assert len(ring)==32 and math.dist(center(ring),rear)<1.5
            assert math.dist(front,(2.1*1024,3.67*1024,3*1024))<1
            assert math.dist(target,(-3.2*1024,4.88*1024,-8*1024))<1
            for name in ('cinema-films.png','cinema-posters.png'):
                art=src/'models'/name
                assert art.read_bytes().startswith(b'\x89PNG')
                if not offline:
                    check_texture(art)
        if scene == 'karst':
            waterline = round(-.56*1024)
            assert {y for _,y,_,tag,_ in records if tag==76} == {waterline}
            assert {r[4] for r in records} == {0,50,51,52,53}
            assert {76,78,*range(80,92),*range(93,98)} <= {r[3] for r in records}
            # Each end of the path has a dry top and slopes below the water.
            for sign in [-1,1]:
                heights=[y for x,y,z,tag,_ in records if tag==78 and x*sign>15*1024]
                assert min(heights)<waterline and max(heights)==0
            assert count*.92 < fixed < count-sheets and sheets>0
            cursor = 0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag,part = records[cursor][3:]
                assert (tag in (90,93)) == (i>=count-sheets)
                assert (part!=0 or tag in (76,83,86,90,93,112)) == (i>=fixed)
            for name in ('karst-limestone.png',):
                rock = src/'models'/name
                assert rock.read_bytes().startswith(b'\x89PNG')
                if not offline:
                    check_texture(rock)
        if scene == 'printshop':
            assert {y for x,y,z,tag,part in records if tag==78} == {0}
            assert {r[4] for r in records} == {0,*range(50,61)}
            tags = {r[3] for r in records}
            assert 79 not in tags  # no image behind any of the windows
            assert {78,*range(80,109),*range(111,117)} <= tags
            # Every facade is outside the room; the four streets have real depth.
            walls = {(x,z) for x,y,z,t,_ in records if t==102}
            assert all(abs(x)>13*64 or abs(z)>9*64 for x,z in walls)
            for coords in zip(*walls):
                assert min(coords)<-35*64 and max(coords)>35*64
            assert count*.8 < fixed < count-sheets and sheets>0
            cursor = 0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag,part = records[cursor][3:]
                assert (tag==85) == (i>=count-sheets)
                assert (part!=0 or tag==85) == (i>=fixed)
            for name in ('print-proofs.png',):
                photo = src/'models'/name
                assert photo.read_bytes().startswith(b'\x89PNG')
                if not offline:
                    check_texture(photo)
        if scene == 'deep':
            # Rock and coral are outside every pane of the elliptical gallery.
            assert all(x*x+(z/.826)**2>(14.7*1024)**2 for x,y,z,tag,_ in records if tag in (80,81))
            assert {y for x,y,z,tag,_ in records if tag==78} == {0,round(-.009*1024)}
            assert {78,80,81,82,83,84,85,*range(87,104)} <= {r[3] for r in records}
            assert {60,61,62,*range(70,75),76,77,80,81,*range(90,97)} <= {r[4] for r in records}
            assert count*.65 < fixed < count-sheets and sheets>0
            cursor = 0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag,part = records[cursor][3:]
                assert (92<=tag<=96) == (i>=count-sheets)
                assert (part!=0 or tag in (96,97,98)) == (i>=fixed)
        if scene == 'nightferry':
            # Extended-range geometry stores 64 units per metre. The river
            # follows both banks for 864 metres and has a finer mesh by the pier.
            river = [(x,y,z) for x,y,z,t,_ in records if t==76]
            assert {y for _,y,_ in river} == {round(-.376*64)}
            assert min(x for x,y,z in river)==-432*64 and max(x for x,y,z in river)==432*64
            for station in [-48,0,48]:
                depths = {z for x,y,z in river if x==station*64}
                assert min(depths)==-142*64 and max(depths)==34*64 and len(depths)>36
            assert all(z<=-142*64 or z>=34*64 for x,y,z,t,_ in records if t==109 and abs(x)<48*64)
            assert sum(r[3]==79 for r in records)==4  # only the sky quad
            water = round(-.376*1024)
            assert min(y for _,y,_,tag,_ in records if tag==84) < water
            assert {r[4] for r in records} == {0,50,51,52,54} and sheets==0
            assert {78,79,*range(81,91),*range(96,117)} <= {r[3] for r in records}
            cursor = 0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag,part = records[cursor][3:]
                assert (part!=0) == (i>=fixed)
                assert (part==54) == (tag==76)
        if scene == 'hotspring':
            # Only the rim extends onto the surrounding slope. The water plane
            # and its reflected camera must agree at the packed waterline.
            ground = [(x, y, z) for x, y, z, tag, _ in records if tag == 78]
            assert max(abs(x) for x,y,z in ground) == 30*1024
            assert max(abs(z) for x,y,z in ground) == 30*1024
            assert {y for x,y,z in ground if abs(x)<12*1024 and abs(z)<10*1024} == {0}
            assert {y for _,y,_,tag,_ in records if tag==76} == {round(.024*1024)}
            assert {tag for x,y,z,tag,part in records if part==42} == {65,87}
            boards = [(y,z) for _,y,z,t,_ in records if t==98]
            assert max(y for y,z in boards)==round(.009*1024)<round(.024*1024)
            assert len({z for y,z in boards if y==round(.009*1024)})==88
            assert {113,114,116} <= {t for x,y,z,t,_ in records}
            assert {88,89,90,91,92,93,94,95,97} <= {r[3] for r in records}
            assert sheets == 7*6 and count*.9 < fixed < count-sheets
            cursor = 0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag,part = records[cursor][3:]
                assert (tag==94) == (i>=count-sheets)
                assert (part==42 or tag in (76,84,92,93,94,95,97)) == (i>=fixed)
        if scene == 'desert':
            # The occupied yard stays level and continuous up to the first dunes.
            sand = [(x,y,z) for x,y,z,tag,_ in records if tag == 78]
            assert {(x,z) for x,y,z in sand if abs(x)==abs(z)==31*1024} == {
                (i*31*1024,j*31*1024) for i in (-1,1) for j in (-1,1)}
            assert {y for x,y,z in sand if abs(x)<15*1024 and abs(z)<12*1024} == {0}
            assert {78,*range(80,96)} <= {r[3] for r in records}
            # Both lee and windward slopes are present on the distant dunes.
            lee = [u for u,t in struct.iter_unpack('<12xe4xe12x',raw[20:end]) if t==110]
            assert min(lee)==0 and max(lee)==1
            # Only the moving branches, fabric, chime, water and seed shadow
            # should be drawn again for a stationary wallpaper.
            assert sheets == 6 and count*.74 < fixed < count-sheets
            cursor = 0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor += delta
                tag = records[cursor][3]
                assert (tag == 94) == (i >= count-sheets)
                assert (tag == 76 or 88 <= tag <= 95) == (i >= fixed)
        if scene == 'greenhouse':
            # Wall and roof panels must be transparent, drawn last and cut
            # away as complete bays together with their metal framing.
            bays = {84:set(), 85:set()}
            frames = set()
            for u,tag in struct.iter_unpack('<16xBxe12x',raw[20:end]):
                if tag in bays:
                    bays[tag].add(u)
                if tag == 66:
                    frames.add(u)
            assert bays == {84:{1,2,3,4},85:{5,6}} and set(range(1,7)) <= frames
            assert {78,79,80,81,83,86,87} <= {tag for x,y,z,tag,part in records}
            assert {y for x,y,z,tag,part in records if tag==81} == {0}
            indices = memoryview(raw)[end:].cast('i')
            cursor = 0
            for i, delta in enumerate(indices):
                cursor += delta
                tag,part = records[cursor][3:]
                assert (tag in bays) == (i >= count-sheets)
                assert (part == 40) == (fixed <= i < count-sheets)
            assert fixed < count-sheets < count
        if scene == 'bamboo':
            # Camera-side cutaway uses a single azimuth for a complete culm,
            # its twigs and its sprays. All sectors must carry actual foliage.
            sectors = {tag:set() for tag in (78,79,82)}
            roots = set()
            near, far = set(), set()
            for x,y,z,u,v,tag in struct.iter_unpack('<hhh10xBBe12x',raw[20:end]):
                if tag in sectors:
                    angle = u+16*v
                    sectors[tag].add(angle)
                    if tag == 78 and y <= 0:
                        roots.add(angle)
                        # Both the inner grove and the distant tree line must
                        # enclose the courtyard, even where the sun breaks in.
                        radius2 = (x/1024)**2 + (z/1024 + 1.6)**2
                        (near if radius2 < 20**2 else far).add(angle//16)
            assert roots == sectors[78] == sectors[79] == sectors[82]
            assert near == far == set(range(16))
            assert {8,9} <= {part for x,y,z,tag,part in records}
            assert {y for x,y,z,tag,part in records if tag==76} == {round(.061*1024)}
            assert sheets == 12 and {83,86,87,88,90} <= {tag for x,y,z,tag,part in records}
        if scene == 'laundry':
            # The entrance, machine doors and cooler glass must be drawn last.
            indices = memoryview(raw)[end:].cast('i')
            cursor = 0
            glass = set()
            for i, delta in enumerate(indices):
                cursor += delta
                tag = records[cursor][3]
                if i >= count-sheets:
                    glass.add(tag)
                elif i >= fixed:
                    assert tag not in (93,94,95)
            assert glass == {93,94,95}
            assert {15,16,24} <= {part for x,y,z,tag,part in records}
            loads = {}
            for x,y,z,tag,part,cx,cy,phase in struct.iter_unpack('<hhh12x5e4x',raw[20:end]):
                if part == 24:
                    assert tag == 108 and -6.05 < z/1024 < -5.31
                    loads.setdefault(round(cx,2),set()).add(phase)
            assert set(loads) == {-1.8,1.55,4.9} and min(map(len,loads.values())) == 7
            road = [(x,z) for x,y,z,tag,part in records if tag==87 and y==0]
            xs,zs = zip(*road)
            for surface in (72,85,92):
                roots = [(x,z) for x,y,z,tag,part in records if tag==surface and z<-9*1024 and abs(y)<12]
                assert roots and all(min(xs)<=x<=max(xs) and min(zs)<=z<=max(zs) for x,z in roots)
        if scene == 'space':
            # Tile row 15 is reserved for the eight mutually exclusive orbital systems.
            groups = [[] for _ in range(8)]
            for x,y,z,index,row,tag,part in struct.iter_unpack('<hhh10xBBee10x',raw[20:end]):
                if row == 15:
                    assert index < 8 and z < -9 * 1024
                    groups[index].append((x,y,z,tag,part))
            for index, group in enumerate(groups):
                expected = {78} if index < 2 else {78,79}
                if index in (5,6):
                    expected.add(86)
                assert {v[3] for v in group} == expected, index
            # Keep the spherical projections centred on Earth and the Moon.
            for material, center, radius in [(78, (-3.148, 4.895, -17.84), 4.456),
                                              (79, (7.571, 6.857, -20.41), 1.849)]:
                sphere = [(x/1024, y/1024, z/1024) for x,y,z,t,part in groups[2] if t == material]
                assert len(sphere) >= 1900
                for point in sphere:
                    distance = sum((a-b)**2 for a,b in zip(point,center))**.5
                    assert abs(distance-radius)<.002 and point[2]<-9.05, point
            assert {75, 80, 82, 83, 85, 146, 152} <= {tag for x,y,z,tag,part in records}
            assert any(part == 38 and tag >= 104 for x,y,z,tag,part in records)
            maps = 'mercury venus earth mars jupiter saturn uranus neptune clouds night moon phobos io titan titania triton rings'
            for name in maps.split():
                file = 'space-' + name + ('.png' if name in ('earth','rings') else '.jpg')
                texture = (src / 'models' / file).read_bytes()
                assert texture.startswith((b'\x89PNG', b'\xff\xd8')), file
                if not offline:
                    assert (ROOT / 'dist/desktop' / file).read_bytes() == texture
        if scene == 'airship':
            # A free-standing gondola has a keel, an envelope and two turning
            # propellers. No tabletop, rear sky wall or scrolling ball clouds.
            parts = {part for x,y,z,t,part in records}
            tags = {t for x,y,z,t,part in records}
            assert {5,8,9,11,22,39} <= parts and not {19,20} & parts
            assert {80,81,82,83,84,85} <= tags and not {78,79} & tags
            assert min(y for x,y,z,t,part in records) < -3*1024
            assert min(y for x,y,z,t,part in records if t==81) > 7*1024
            assert all(y==0 for x,y,z,t,part in records if t==80)
            assert {z > 2.4*1024 for x,y,z,t,part in records if part==39} == {False,True}
            sky = 'airship-clouds.webp'
            maps = (src / 'models' / sky).read_bytes()
            assert maps[8:16] == b'WEBPVP8L'
            if not offline:
                assert (ROOT / 'dist/desktop' / sky).read_bytes() == maps
        if scene == 'kiteroof':
            sky = 'kiteroof-sky.webp'
            band = (src/'models'/sky).read_bytes()
            assert band[:4] == b'RIFF' and band[8:12] == b'WEBP'
            if not offline:
                assert (ROOT/'dist/desktop'/sky).read_bytes()==band
            # Four sails and their lines, winder, two pigeons, awning and curtains.
            assert {r[4] for r in records} == {0,*range(50,58),*range(60,65)}
            assert {65,71,72,74,*range(78,102)} <= {r[3] for r in records}
            assert count*.82 < fixed < count-sheets and sheets==7*6
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                assert (tag==101)==(i>=count-sheets)
                assert (part!=0)==(fixed<=i<count-sheets)
                if 54<=part<=57:
                    assert tag==91
        if scene == 'glasshall':
            # The cached alpha draw must contain only the four static pieces.
            assert {r[4] for r in records} == {0,50,51,52,53,*range(55,60)}
            assert {65,71,72,74,*range(78,100),101} <= {r[3] for r in records}
            assert count*.99 < fixed < count-sheets and sheets > 30
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                assert (part!=0 or tag in (83,95,96)) == (i>=fixed)
                assert (tag in (83,95,96)) == (i>=count-sheets)
                if i>=count-sheets:
                    offset=i-(count-sheets)
                    assert (tag==83) == (offset<30)
                    if tag==83:
                        assert part==(0 if offset<24 else 53)
            name='glasshall-lancets.png'
            atlas=(src/'models'/name).read_bytes()
            assert struct.unpack_from('>IIBB',atlas,16)==(2048,1024,8,6)
            if not offline:
                assert (ROOT/'dist/desktop'/name).read_bytes()==atlas
        if scene == 'clocktower':
            from math import dist
            assert {r[4] for r in records} == {0,*range(50,62)}
            assert {65,*range(78,99)} <= {r[3] for r in records}
            assert count*.78 < fixed < count-sheets and sheets == 96*6
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                assert (part!=0 or tag in (95,96)) == (i>=fixed)
                assert (tag in (95,96)) == (i>=count-sheets)
            # Bearings in the UV channel must retain the common pitch after half-float export.
            axes={}
            for u,w,part in struct.iter_unpack('<12xee4xe10x',raw[20:end]):
                if part:
                    assert axes.setdefault(part,(u,w)) == (u,w)
            for a,b,n in [(50,51,47),(51,52,34),(52,53,34),(50,54,43)]:
                assert abs(dist(axes[a],axes[b])-.079*n)<.005
        if scene == 'glowgrove':
            assert {r[4] for r in records} == {0,50}
            assert {65,72,*range(78,99),100} <= {r[3] for r in records}
            assert count*.94 < fixed < count-sheets and sheets % 6 == 0
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                sprite=tag in (91,92,98,100)
                assert (part==50 or tag in (93,94) or sprite) == (i>=fixed)
                assert sprite == (i>=count-sheets)
            assert {x>0 for x,y,z,t,p in records if t==82 and y>5*1024} == {True,False}
        if scene == 'aurora':
            assert {r[4] for r in records} == {0,50,51,*range(60,92)}
            assert {72,74,76,*range(78,94),96} <= {r[3] for r in records}
            assert {y for x,y,z,tag,part in records if tag==76} == {round(-.16*1024)}
            assert count*.95 < fixed < count-sheets and sheets == 32*6
            # Keep sky, reflecting ice, chimes and live indicators out of the static cache.
            cursor=0
            for i,delta in enumerate(memoryview(raw)[end:].cast('i')):
                cursor+=delta
                tag,part=records[cursor][3:]
                assert (part!=0 or tag in (76,79,83,85)) == (i>=fixed)
                assert (tag==87) == (i>=count-sheets)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check_style_changes(page):
    """Exercise the real style buttons with cold models and delayed completions."""
    photo = page.locator('[data-val="photo"]')
    def wait_for_photo():
        page.wait_for_function("Farm3D.isEnabled() && Farm3D.getConfig().mode==='photo'")
        assert photo.get_attribute('aria-pressed') == 'true'
        assert photo.is_enabled()

    # A failed restoration should have a working fallback, without changing the preference.
    page.evaluate("""()=>{
        const load = Farm3D.loadCourtyard.bind(Farm3D);
        Farm3D.loadCourtyard = async () => {
            Farm3D.loadCourtyard = load;
            throw new Error('simulated load failure');
        };
        loadScene('farm');
    }""")
    assert page.evaluate("Farm3D.getConfig().mode==='cuboid' && Farm3D.getConfig().preferredMode==='photo'")
    assert photo.is_enabled()
    page.evaluate("loadScene('train')")
    wait_for_photo()

    # Switch modes while the next model is loading. Its completion must not win.
    page.evaluate("""()=>{
        const load = Farm3D.loadCourtyard.bind(Farm3D);
        Farm3D.loadCourtyard = async style => {
            Farm3D.loadCourtyard = load;
            await load(style);
            await new Promise(r=>window.completeStyle=r);
        };
        loadScene('town');
    }""")
    page.wait_for_function('!!window.completeStyle')
    page.locator('[data-val="splat"]').evaluate('el=>el.click()')
    page.evaluate("completeStyle()")
    assert page.evaluate("Farm3D.getConfig().mode==='splat'")
    assert photo.is_enabled()
    photo.evaluate('el=>el.click()')
    wait_for_photo()

    # Change maps while in 2D, then turn 3D back on.
    page.evaluate("setView3dEnabled(false,true); loadScene('laundry'); setView3dEnabled(true,true)")
    wait_for_photo()
    print('Passed style changes, failure recovery, delayed requests and 2D re-entry', flush=True)


def run(page, url, offline, gallery):
    errors, requests = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda req: requests.append(req.url.split('/')[-1])
            if req.url.endswith(RETIRED_SCENERY + ('.dio','.materials','kiteroof-sky.webp',
                    'airship-clouds.webp','print-proofs.webp','karst-limestone.webp','cinema-films.webp',
                    'cinema-posters.webp','alpine-ground.webp','glasshall-lancets.png')) else None)
    page.route('http://sound.localhost/**', lambda route: route.fulfill(
        path=ROOT/'dist/desktop-audio'/route.request.url.rsplit('/', 1)[-1],
        headers={'Access-Control-Allow-Origin': '*'}))
    page.goto(url)
    page.locator('#enter').click()
    # Festival overlays may request a separate full set of material layers.
    page.evaluate("setFestivalMode('off',false)")
    page.evaluate("loadScene('study')")
    page.locator('#view3dToggle').click()
    page.wait_for_function('window.Farm3D?.isEnabled()', timeout=60000)
    page.locator('#view3dPanelToggle').click()
    assert not requests
    page.evaluate('Farm3D.setPaused(true)')
    if not offline:
        page.route('**/study.dio', lambda route: route.fulfill(body='invalid mesh'), times=1)
        page.locator('[data-val="blender"]').click()
        page.wait_for_function('!document.querySelector(\'[data-val="blender"]\').disabled')
        assert page.evaluate("Farm3D.getConfig().mode==='cuboid'")
    if gallery:
        gallery.mkdir(parents=True, exist_ok=True)
        page.set_viewport_size(dict(width=1280, height=720))
        page.evaluate("setImmersive(true,false);setView3dPanelVisible(false);pets.forEach(p=>setPetOn(p,false))")
        page.wait_for_timeout(600)
    for scene in DIORAMA_SCENES:
        page.evaluate("""id=>{
            loadScene(id);
            Farm3D.setPaused(true);
            syncFarm3dLive();
        }""", scene)
        # The first map starts in blocks. Further maps inherit the last
        # selection, including a photo model that hasn't been fetched yet.
        first_scene = scene == DIORAMA_SCENES[0]
        if first_scene:
            assert page.evaluate('Farm3D.getConfig().mode==="cuboid"')
        for style in (('blender', 'photo') if first_scene else ('photo', 'blender')):
            button = page.locator(f'[data-val="{style}"]')
            assert not button.evaluate('el=>el.hidden'), scene
            if first_scene or style != 'photo':
                button.evaluate('el=>el.click()')
            else:
                assert button.get_attribute('aria-pressed') == 'true', scene
            page.wait_for_function('v=>Farm3D.getConfig().mode===v', arg=style, timeout=30000)
            assert button.get_attribute('aria-pressed') == 'true'
            if scene == 'kiteroof':
                # The mesh is shared, but only photo mode uses the real sky.
                panorama = page.evaluate("""()=>{
                    Farm3D.renderOnce();
                    const gl=document.getElementById('view3d').getContext('webgl2');
                    const post=gl.getParameter(gl.CURRENT_PROGRAM);
                    return gl.getUniform(post,gl.getUniformLocation(post,'uRoofSky'))[0];
                }""")
                assert panorama == int(style == 'photo')
            if scene == 'airship':
                # The sky stays behind the ship in both modes. Foreground mist
                # should never obscure the deck or pets in the photo view.
                sky, mist = page.evaluate("""()=>{
                    Farm3D.renderOnce();
                    const gl=document.getElementById('view3d').getContext('webgl2');
                    const post=gl.getParameter(gl.CURRENT_PROGRAM);
                    return ['uFlightSky','uFlightMist'].map(name=>
                        gl.getUniform(post,gl.getUniformLocation(post,name)));
                }""")
                assert sky and mist == (style == 'blender'), (style, sky, mist)
            if gallery:
                shot = page.evaluate("""()=>{
                    Farm3D.setConfig({cam:'persp',tod:'sync',res:0});
                    Farm3D.syncFromApp({clock:scene.defaultClock??14,season:1});
                    Farm3D.renderOnce();
                    return document.getElementById('view3d').toDataURL('image/jpeg',.95);
                }""")
                (gallery/f'{scene}-{style}.jpg').write_bytes(base64.b64decode(shot.split(',')[1]))
        if not offline:
            assert requests.count(scene+'.dio') == (2 if scene=='study' else 1)
            # Materials are decoded per map and shared by its two styles.
            assert requests.count('photo.materials') == DIORAMA_SCENES.index(scene) + 1, scene
            if scene == 'kiteroof':
                assert requests.count('kiteroof-sky.webp') == 1
            if scene == 'airship':
                assert requests.count('airship-clouds.webp') == 1
            if scene == 'weatherstation':
                for name in ('alpine-ground.webp',):
                    assert requests.count(name)==1
            if scene == 'projection':
                for name in ('cinema-films.webp','cinema-posters.webp'):
                    assert requests.count(name)==1
            if scene == 'karst':
                for name in ('karst-limestone.webp',):
                    assert requests.count(name)==1
            if scene == 'printshop':
                assert requests.count('print-proofs.webp') == 1
            if scene == 'glasshall':
                assert requests.count('glasshall-lancets.png') == 1
        result = page.evaluate("""()=>{
            Farm3D.setConfig({mode:'photo'});
            const gl=document.getElementById('view3d').getContext('webgl2');
            const draw=gl.drawElements, blit=gl.blitFramebuffer;
            let indices=0, copies=0;
            gl.drawElements=function(...args){indices+=args[1];draw.apply(this,args)};
            gl.blitFramebuffer=function(...args){copies++;blit.apply(this,args)};
            // Same animation time, camera and resolution on both paths.
            const now=performance.now();
            const read=()=>{
                const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
                gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);
                return data;
            };
            const frame=(budget=640*360)=>{
                indices=copies=0;
                Farm3D.renderAt(now,budget);
                return [indices,copies,gl.getError()];
            };
            Farm3D.setPaused(false);
            try {
                Farm3D.setConfig({cam:'persp',tod:'day',res:180});
                const first=frame(), reuse=frame();
                Farm3D.setConfig({yaw:.37,tod:'night'});
                const changed=frame(), again=frame(), full=frame(Infinity);
                const reference=read();
                frame(Infinity);
                const warm=frame(Infinity), active=frame(Infinity);
                const cached=read();
                let delta=0;
                for(let i=0;i<reference.length;i++)delta+=Math.abs(reference[i]-cached[i]);
                if(delta>reference.length*.001)throw Error(scene.id+' cache pixel drift '+delta);
                Farm3D.setConfig({yaw:.42});
                const moved=frame(Infinity);
                Farm3D.setConfig({mode:'cuboid'});
                const pixel=frame();
                Farm3D.setConfig({mode:'photo',cam:'persp',tod:'sync'});
                return [first,reuse,changed,again,full,pixel,warm,active,moved,gl.isContextLost()];
            } finally {
                gl.drawElements=draw;
                gl.blitFramebuffer=blit;
                Farm3D.setPaused(true);
            }
        }""")
        a, b, c, d, full, pixel, warm, active, moved, lost = result
        assert not lost and not any(r[2] for r in result[:-1]), (scene, result)
        assert a[0] > b[0] and c[0] > d[0] and full[0] > d[0], (scene, result)
        assert [r[1] for r in result[:6]] == [2, 2, 2, 2, 0, 0], (scene, result)
        assert pixel[0] == 0
        assert warm[1] == active[1] == 2 and active[0] == d[0], (scene, result)
        assert moved[1] == 0 and moved[0] >= full[0], (scene, result)
        print(scene, full[0], '->', d[0], 'indices', flush=True)
    # A retired mesh has to load again, while the chosen style stays selected.
    page.evaluate("loadScene('study')")
    assert page.evaluate("Farm3D.getConfig().preferredMode==='photo'")
    page.wait_for_function("Farm3D.getConfig().mode==='photo'")
    for style, destination in [('splat', 'pond'), ('cuboid', 'study'),
                               ('blender', 'train'), ('photo', 'pond')]:
        button = page.locator(f'[data-val="{style}"]')
        button.evaluate('el=>el.click()')
        page.wait_for_function('v=>Farm3D.getConfig().mode===v', arg=style)
        page.evaluate('id=>loadScene(id)', destination)
        assert page.evaluate('Farm3D.getConfig().preferredMode') == style
        page.wait_for_function('style=>Farm3D.getConfig().mode===style', arg=style)
        assert button.get_attribute('aria-pressed') == 'true'
    check_style_changes(page)
    assert not errors, errors
    assert set(RETIRED_SCENERY).isdisjoint(requests), requests
    if offline:
        assert not requests
    print('Passed all shared Blender maps, modes, redraw, recovery and idle cache', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--gallery', type=Path)
    opts = parser.parse_args()
    check_art_assets(opts.offline)
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0),
            functools.partial(Handler, directory=str(ROOT/'dist/desktop'))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True,
                args=['--mute-audio', '--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport=dict(width=940, height=630))
            run(page, DIST.as_uri() if opts.offline else f'http://127.0.0.1:{server.server_port}/',
                opts.offline, opts.gallery)
            browser.close()
        server.shutdown()
