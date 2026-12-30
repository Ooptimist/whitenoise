"""Rebuild the Khumbu elevation grid (not a scenery texture).

Mapzen Terrain Tiles via AWS Open Data, global GMTED2010 and SRTM
terrain data courtesy of the U.S. Geological Survey. See src/models/README.md.
Only needed when regenerating the bundled height samples. Requires Pillow.
"""
from array import array
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
import sys
import urllib.request
import zlib
from PIL import Image

X,Y=1518,859
N=256
COUNT=3
ZOOM=11


def tile(xy):
    x,y=xy
    url=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png'
    with urllib.request.urlopen(url,timeout=30) as response:
        pixels=Image.open(BytesIO(response.read())).convert('RGB')
    assert pixels.size==(N,N)
    rgb=pixels.tobytes()
    return array('h',(r*256+g-32768 for r,g in zip(rgb[::3],rgb[1::3])))


def main():
    width=N*COUNT
    heights=array('h',[0])*width**2
    coords=[(i,j) for i in range(X-1,X+2) for j in range(Y-1,Y+2)]
    with ThreadPoolExecutor(4) as pool:
        for (x,y),pixels in zip(coords,pool.map(tile,coords)):
            for row in range(N):
                start=(y-Y+1)*N*width+row*width+(x-X+1)*N
                heights[start:start+N]=pixels[row*N:(row+1)*N]
    print(min(heights),max(heights))
    assert min(heights)>0 and 8200<max(heights)<8900
    if sys.byteorder!='little':
        heights.byteswap()
    (Path(__file__).parent/'scenery'/'khumbu.dem.z').write_bytes(zlib.compress(heights.tobytes(),9))


if __name__=='__main__':
    main()
