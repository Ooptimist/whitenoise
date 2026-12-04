'use strict';

const printWindowPanes=[[28,27,53,27],[84,27,54,27],[28,57,53,28],[84,57,54,28]];
const printWindowPath=new Path2D();
for(const pane of printWindowPanes)printWindowPath.rect(...pane);
const printTownRidge=[[0,59],[16,57],[28,48],[38,44],[50,47],[59,44],[71,50],[87,56],
  [99,55],[116,49],[125,41],[137,45],[156,53],[179,54],[208,45],[233,48],[267,58],[320,56]];
const printOutsideBuildings=[
  [29,68,20,6,0],[48,65,16,8,1],[62,67,21,5,2],[96,70,18,5,1],[114,66,20,9,2],[134,68,17,6,0],
];
const printOutdoorDrops=(()=>{
  const R=seeded(956);
  return Array.from({length:37},()=>[R(),R(),R()]);
})();

function drawPrintWindowFrame(g) {
  const c=PAL;
  rect(g,21,20,124,73,c.inkShadow);
  rect(g,23,21,120,71,c.inkGrain);
  rect(g,24,22,117,67,c.inkBeam);
  rect(g,26,25,114,62,c.inkShadow);
  for(const [x,y,w,h] of printWindowPanes)rect(g,x,y,w,h,c.inkGlass);
  rect(g,24,54,117,1,c.inkCork);
  rect(g,82,26,1,60,c.inkGrain);
  rect(g,25,25,115,1,c.inkGrain);
  rect(g,21,88,124,2,c.inkCork);
  rect(g,19,90,128,2,c.inkGrain);
  rect(g,21,92,124,2,c.inkShadow);
  rect(g,78,55,10,1,c.inkBrass);
  rect(g,81,55,2,4,c.inkMetal);
}

function drawPrintExteriorSky(g,t,dn,cover) {
  const {dry,wet}=FARM.skyGradient;
  const sky=g.createLinearGradient(0,0,0,83);
  for(const [i,key] of dry.entries()) {
    const a=PAL_KEYS.indexOf(key)*3,b=PAL_KEYS.indexOf(wet[i])*3;
    const channels=[0,1,2].map(c=>Math.round(lerp(dn.table[a+c],dn.table[b+c],cover)));
    sky.addColorStop(i/2,'rgb('+channels.join(',')+')');
  }
  g.fillStyle=sky;g.fillRect(0,0,W,92);
  g.save();
  g.translate(0,9);
  drawSkyBodies(g,PRINTSHOP,dn,t);
  FARM.paintClouds(g,t,dn,cover);
  g.restore();
}

function drawPrintStreetTree(g,dn,x,y,scale) {
  const {day,season,snowCover}=dn;
  const bark=seasonOutsideColor(day,[102,91,79],[53,58,71],'distance',season);
  const branch=[[0,-21],[-9,-19],[7,-22],[-4,-29],[8,-29]];
  townPixelLine(g,x,y,x+1,y-27*scale,bark);
  townPixelLine(g,x+1,y,x+2,y-19*scale,bark);
  for(const [dx,dy] of branch)townPixelLine(g,x+1,y-(10+Math.abs(dy+20))*scale,x+dx*scale,y+dy*scale,bark);
  const leaf=seasonOutsideColor(day,[94,133,104],[42,64,72],'green',season);
  const light=seasonOutsideColor(day,[146,169,109],[58,78,76],'green',season);
  const autumn=seasonOutsideColor(day,[116,129,87],[68,70,66],'green',season);
  for(const [i,[dx,dy]] of branch.entries()) {
    const xx=Math.round(x+dx*scale),yy=Math.round(y+dy*scale);
    const leaves=1-smooth01((snowCover-(i%3)*.12-.24)/.53);
    if(leaves>.03) {
      g.globalAlpha=leaves;
      const w=Math.round((6+i%2)*scale*(1-.24*snowCover));
      farmOval(g,xx,yy,w,Math.round(4*scale),i%2?autumn:leaf);
      rect(g,xx-w+2,yy-2,w,1,light);
      px(g,xx-2,yy-3,light);px(g,xx+1,yy+1,leaf);
      if(i%2&&season.spring>.05) {
        g.globalAlpha=leaves*season.spring;
        rect(g,xx+1,yy-3,2,1,day>.55?'#e2c6c6':'#856f81');
      }
      g.globalAlpha=1;
    }
    seasonSnowLedge(g,xx-2,yy+(snowCover>.68?0:-3),5,1,snowCover,
      farmSeasonTone(dn,'farmSnow'),farmSeasonTone(dn,'farmSnowSlope'));
  }
}

function drawPrintshopExterior(g,t,dn,fx) {
  const {day,lit,season,snowCover}=dn,cover=fx.environment.cloudCover;
  const tone=(a,b,role='distance')=>seasonOutsideColor(day,a,b,role,season);
  const snow=farmSeasonTone(dn,'farmSnow'),snowShade=farmSeasonTone(dn,'farmSnowSlope');
  g.save();
  g.clip(printWindowPath);
  drawPrintExteriorSky(g,t,dn,cover);
  sceneRidge(g,printTownRidge,83,tone([149,176,177],[62,81,112]));
  bambooPolygon(g,[[28,48],[38,44],[50,47],[59,44],[65,46],[56,48],[49,53],[45,49],[36,48]],
    tone([179,194,188],[72,93,125]));
  bambooPolygon(g,[[105,53],[116,49],[125,41],[137,45],[145,49],[128,45],[121,51],[117,49]],
    tone([177,195,193],[76,98,128]));
  const horizon=tone([124,154,140],[48,69,91]);
  const distant=seeded(615);
  for(let x=24;x<146;x+=4) {
    const y=69+Math.floor(distant()*5);
    sceneWoodlandFir(g,x,y,5+Math.floor(distant()*7),horizon,
      tone([147,170,147],[54,81,96]),horizon,x%4);
  }
  rect(g,25,77,117,13,tone([156,160,141],[58,66,82],'ground'));
  if(snowCover>.01) {
    g.globalAlpha=snowCover*.92;
    rect(g,25,79,117,9,snowShade);
    rect(g,29,80,38,2,snow);rect(g,91,84,45,2,snow);
    g.globalAlpha=1;
  }
  for(const [x,y,w,r,i] of printOutsideBuildings) {
    const wall=[
      tone([186,157,130],[82,72,83]),tone([207,187,151],[77,76,89]),tone([170,162,139],[63,75,89]),
    ][i];
    const roof=tone([119,115,119],[52,56,77]);
    rect(g,x,y,w,19,wall);
    rect(g,x+w-3,y,3,19,tone([147,135,124],[57,63,80]));
    const peak=x+Math.floor(w*.43);
    bambooPolygon(g,[[x-2,y+1],[peak-2,y-r],[peak+2,y-r],[x+w+2,y+1]],roof);
    townPixelLine(g,x-2,y+1,x+w+1,y+1,tone([94,103,110],[35,47,65]));
    townPixelLine(g,x+1,y-1,peak-1,y-r+1,tone([154,148,143],[67,68,88]));
    if(i!==1)rect(g,x+w-6,y-r,2,4,wall);
    if(snowCover>.01) {
      g.globalAlpha=snowCover;
      bambooPolygon(g,[[x-2,y],[peak-2,y-r],[peak+2,y-r],[x+w+1,y],[x+w-4,y-1],[peak,y-r+2],[x+2,y]],snow);
      g.globalAlpha=1;
    }
    for(let wx=x+3;wx<x+w-4;wx+=6) {
      const litWindow=lit>.48&&(wx+i)%4!==0;
      rect(g,wx,y+4,3,5,litWindow?(lit>.86?'#bd9568':'#8c8278'):tone([108,142,150],[52,73,93]));
      px(g,wx+1,y+5,litWindow?'#d1ae7a':tone([154,180,174],[71,89,101]));
      rect(g,wx-1,y+9,5,1,wall);
    }
  }
  drawPrintStreetTree(g,dn,75,84,1);
  drawPrintStreetTree(g,dn,109,95,.79);
  townPixelLine(g,26,84,141,84,tone([134,144,139],[53,64,83]));
  // The weather and reflections share the same pane clip as the landscape.
  for(const [x,y,length] of [[30,29,12],[86,29,8],[30,59,6],[86,59,13]]) {
    g.globalAlpha=.12+.1*day;
    rect(g,x,y,1,length,'#cedfe7');rect(g,x+2,y,7,1,'#d3e6ea');
  }
  g.globalAlpha=1;
  if(fx.season.snowfall>.035)drawSceneSnowfall(g,dn,t,fx.season.snowfall*.75);
  if(fx.rainI>.025) {
    for(const [a,b,c] of printOutdoorDrops) {
      const fall=(b+t*(.28+.43*c))%1;
      const x=25+Math.round(a*116-fall*5),y=Math.round(22+fall*70);
      g.globalAlpha=fx.rainI*(.13+.22*c);
      townPixelLine(g,x,y,x-1,y+3+Math.floor(c*5),'#c5dce8');
    }
  }
  g.restore();
}
