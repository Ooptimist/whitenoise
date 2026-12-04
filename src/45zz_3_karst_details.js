'use strict';

function drawCaveRimstone(g) {
  const c=PAL,[x,y]=caveRimstone;
  const base=[[x-17,y-18],[x-8,y-23],[x+1,y-22],[x+9,y-18],[x+9,y-13],[x+18,y-8],
    [x+20,y+1],[x+12,y+7],[x-3,y+7],[x-15,y+3],[x-20,y-5]];
  bambooPolygon(g,base,c.caveWet);
  bambooPolygon(g,[[x-16,y-16],[x-9,y-22],[x+1,y-21],[x+7,y-16],[x+7,y-11],[x-2,y-8],[x-14,y-10]],c.caveClay);
  bambooPolygon(g,[[x-8,y-10],[x+2,y-13],[x+9,y-12],[x+11,y-7],[x+5,y-3],[x-7,y-4]],c.caveCut);
  bambooPolygon(g,[[x-14,y-2],[x-6,y-6],[x+7,y-4],[x+14,y-8],[x+18,y-3],[x+17,y+2],
    [x+11,y+5],[x-4,y+5],[x-14,y+2]],c.caveClay);
  const pools=[
    [[-14,-16],[-9,-20],[-1,-20],[5,-17],[4,-14],[-4,-11],[-12,-12]],
    [[-5,-9],[2,-11],[8,-10],[9,-7],[4,-5],[-4,-6]],
    [[-11,-1],[-4,-4],[7,-2],[14,-5],[16,-3],[15,1],[9,3],[-5,3],[-11,1]],
  ];
  for(const [j,shape] of pools.entries()) {
    const points=shape.map(([a,b])=>[x+a,y+b]);
    bambooPolygon(g,points,j===0?c.caveWaterShade:c.caveWaterLight);
    for(let i=1;i<points.length;i++) {
      const [a,b]=points[i-1],[aa,bb]=points[i];
      if(i<3||i>4)townPixelLine(g,a,b,aa,bb,j===0?c.caveVein:c.caveRib);
    }
  }
  for(const [a,b,w] of [[-13,-10,7],[-8,-3,6],[-12,4,9],[2,5,7]])rect(g,x+a,y+b,w,1,c.caveShelf);
  for(const [dx,dy] of [[-2,-13],[5,-6],[13,2]]) {
    townPixelLine(g,x+dx-1,y+dy,x+dx+1,y+dy+4,c.caveWet);
    townPixelLine(g,x+dx,y+dy,x+dx+2,y+dy+3,c.caveSilt);
  }
}

function paintCaveRimstoneMotion(g,t,strength) {
  if(strength<.06)return;
  const [x,y]=caveRimstone,c=PAL;
  for(const [i,[dx,dy,len]] of [[-2,-13,5],[5,-6,6],[13,2,7]].entries()) {
    const q=(t*(.52+i*.08)+i*.31)%1,w=2+Math.round(Math.sin(q*Math.PI)*(len-2)*strength);
    rect(g,x+dx,y+dy,w,1,c.caveRim);
    const step=Math.round(q*q*(3+i));
    townPixelLine(g,x+dx,y+dy+Math.max(0,step-1),x+dx+Math.round(step*.45),y+dy+step,
      q<.58?c.caveGlint:c.caveReflect);
  }
}

function drawCavePearlPool(g) {
  const [x,y]=cavePearlPool,c=PAL;
  const lip=[[x-12,y-1],[x-10,y-6],[x-3,y-10],[x+7,y-9],[x+13,y-6],[x+15,y-1],
    [x+10,y+3],[x,y+4],[x-10,y+2]];
  bambooPolygon(g,lip,c.caveWet);
  bambooPolygon(g,[[x-11,y-3],[x-4,y-8],[x+7,y-8],[x+12,y-5],[x+12,y-1],
    [x+7,y+2],[x-2,y+3],[x-9,y+1]],c.caveRib);
  bambooPolygon(g,[[x-9,y-3],[x-3,y-7],[x+7,y-7],[x+10,y-4],[x+9,y],[x+5,y+1],
    [x-2,y+1],[x-8,y]],c.caveWaterShade);
  rect(g,x-5,y-6,8,1,c.caveWaterLight);
  for(const [dx,dy,r] of [[-5,-2,1],[-1,-3,2],[3,-2,1],[6,-4,1]]) {
    farmOval(g,x+dx,y+dy+1,r,1,c.caveSilt);
    px(g,x+dx,y+dy,c.cavePearl);
    if(r===2)px(g,x+dx-1,y+dy,c.caveIvory);
  }
}

function drawCaveCrystals(g) {
  const c=PAL,x=140,y=153;
  drawCaveBoulder(g,x,y+1,16,6);
  for(const [dx,dy,h,w] of [[-6,0,5,3],[-3,1,8,3],[1,0,13,5],[5,0,7,3],[7,1,4,2]]) {
    const xx=x+dx,base=y+dy-2,peak=base-h;
    bambooPolygon(g,[[xx-w/2,base],[xx-w/2-1,peak+3],[xx+1,peak],[xx+w/2+1,peak+4],[xx+w/2,base]],c.caveClay);
    townPixelLine(g,xx,peak+1,xx-1,base-1,c.cavePearl);
    townPixelLine(g,xx+2,peak+4,xx+2,base,c.caveCut);
  }
}

function drawCaveTrailMarker(g) {
  const c=PAL;
  drawCaveBoulder(g,24,143,14,6);
  for(const [x,y,h] of [[17,139,14],[38,137,13]]) {
    rect(g,x,y-h,2,h,c.cavePlank);
    rect(g,x,y-h,1,h-1,c.caveSlat);
    px(g,x,y-h,c.caveIvory);
  }
  townPixelLine(g,18,130,27,134,c.caveCopper);
  townPixelLine(g,27,134,38,129,c.caveSlat);
  bambooPolygon(g,[[15,124],[23,123],[25,126],[23,129],[15,130]],c.cavePlank);
  townPixelLine(g,16,124,22,124,c.caveSlat);
  rect(g,17,126,5,1,c.caveIvory);px(g,21,125,c.caveIvory);px(g,21,127,c.caveIvory);
}

function drawCaveSurvey(g,progress=0) {
  const c=PAL,x=173,y=154;
  drawCaveBoulder(g,x,y+1,31,5);
  for(const [a,b] of [[x-14,y-5],[x+11,y-6],[x-16,y],[x+15,y]]) {
    rect(g,a,b-8,3,9,c.caveAbyss);
    rect(g,a+1,b-7,2,7,c.cavePlank);
  }
  bambooPolygon(g,[[x-18,y-8],[x+16,y-8],[x+11,y-15],[x-13,y-15]],c.caveSlat);
  rect(g,x-18,y-8,34,3,c.cavePlank);
  rect(g,x-16,y-8,30,1,c.caveCopper);
  const chart=[[x-10,y-10],[x+4,y-10],[x+1,y-14],[x-8,y-14]];
  bambooPolygon(g,chart,c.caveIvory);
  const page=smooth01((progress-.29)/.16)*(1-smooth01((progress-.57)/.18));
  if(page>.05)bambooPolygon(g,[chart[0],chart[1],[x+2,y-13-Math.round(page*6)],[x-6,y-14-Math.round(page*5)]],c.cavePearl);
  if(page<.32){
    townPixelLine(g,x-8,y-12,x-4,y-13,c.caveCut);
    townPixelLine(g,x-4,y-13,x-1,y-11,c.caveCut);
    px(g,x+1,y-12,c.caveMoss);
  }
  farmOval(g,x+7,y-12,3,2,c.caveAbyss);rect(g,x+5,y-13,3,2,c.caveWaterLight);
  px(g,x+6,y-13,c.cavePearl);townPixelLine(g,x+9,y-11,x+12,y-9,c.caveCopper);
}
