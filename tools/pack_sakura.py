"""Build the sakura material atlas with the same Canvas/WebP pipeline as the farm scans.
Source photographs, credits and download parameters are in src/models/README.md.
"""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'tools/out/garden/sources'
PACK = """async sources => {
  const photos = await Promise.all(sources.map(async src=>{
    const img=new Image();
    img.src='data:image/jpeg;base64,'+src;
    await img.decode();
    return img;
  }));
  // Rectangles in the reference contact sheets. Four dense inflorescences,
  // eight sprays from the weeping cherry and four pendant tips.
  const tiles=[
    [0,141,531,184,183],[0,283,484,203,171],[0,239,357,183,173],[0,325,237,163,218],
    [1,186,224,182,142],[1,276,198,204,111],[1,392,324,191,104],[1,118,292,167,133],
    [1,280,306,156,162],[1,71,353,128,153],[1,484,251,198,113],[1,256,377,139,140],
    [2,192,407,168,244],[2,301,417,213,205],[1,265,392,82,213],[1,139,338,99,208]
  ];
  const target=Object.assign(document.createElement('canvas'),{width:1024,height:1024});
  const ctx=target.getContext('2d',{willReadFrequently:true});
  const sat=n=>Math.max(0,Math.min(1,n));
  for(const [i,[id,cx,cy,w,h]] of tiles.entries()) {
    const image=photos[id], scale=image.width/(id===1?700:510);
    const dx=(i%4)*256, dy=Math.floor(i/4)*256;
    ctx.drawImage(image,(cx-w/2)*scale,(cy-h/2)*scale,w*scale,h*scale,dx,dy,256,256);
    const tile=ctx.getImageData(dx,dy,256,256), pixels=tile.data;
    for(let k=0;k<pixels.length;k+=4) {
      const [r,g,b]=[pixels[k],pixels[k+1],pixels[k+2]];
      const x=((k/4)%256-127.5)/128, y=(Math.floor(k/1024)-127.5)/128;
      const t=Math.atan2(x,y);
      const d=Math.hypot(x,y);
      const edge=.82+.058*Math.sin(7*t+i)+.042*Math.sin(13*t+2*i)+.03*Math.sin(23*t);
      // Opacity is driven by sky separation and petal luminance; the ragged
      // rim removes clipped branches when two sprays overlap at a shallow angle.
      const pink=sat((r-b+6)/24)*sat((r-g+9)/22);
      const ink=sat((r-(id===1?75:95)+Math.max(0,r-g)*.27)/65);
      const alpha=pink*ink*sat((edge+.13-d+(.6-ink)*-.21)*8);
      const lum=(.46*r+.32*g+.22*b)/255;
      const v=sat(lum*(id===1?.94:1.03)+.083);
      const warm=sat((r-g)/100);
      pixels[k]=255*sat(v+.143+.11*warm);
      pixels[k+1]=255*sat(v*.93-.11*warm);
      pixels[k+2]=255*sat(v*.976+.018*warm);
      pixels[k+3]=255*alpha;
    }
    ctx.putImageData(tile,dx,dy);
  }
  return target.toDataURL('image/webp',.93).split(',')[1];
}"""

if __name__ == '__main__':
    sources = [base64.b64encode((SRC / f'sakura{i}.jpg').read_bytes()).decode() for i in (4,5,2)]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge', headless=True)
        data = browser.new_page().evaluate(PACK, sources)
        browser.close()
    (ROOT / 'src/models/garden-sakura.webp').write_bytes(base64.b64decode(data))
