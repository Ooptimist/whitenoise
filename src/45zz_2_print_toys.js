'use strict';

const printScrap=[46,161],printBlocks=[96,148],printPaperBird=[291,156];
const printToyLayers=[makeCanvas(12,10),makeCanvas(27,16),makeCanvas(18,14)];

function printToyEase(u,start,end) {
  return smooth01((u-start)/(end-start));
}

function drawPrintScrap(g,x=printScrap[0],y=printScrap[1],roll=0) {
  const c=PAL;
  bambooPolygon(g,[[x-2,y-5],[x+1,y-6],[x+4,y-4],[x+3,y-1],[x+1,y],[x-3,y-1],[x-4,y-3]],c.inkNews);
  rect(g,x-2,y-4,5,2,c.inkPaper);
  rect(g,x-1,y-5,2,1,c.inkPaper);
  townPixelLine(g,x-2,y-3,x+1,y-2-(roll%2),c.inkGrain);
  px(g,x+2-(roll%3),y-1,c.inkWall);
}

function drawPrintLetterBlock(g,x,y,letter,tip) {
  const c=PAL;
  g.save();
  g.translate(x,y-1);
  if(tip)g.rotate(tip);
  bambooPolygon(g,[[-3,-3],[2,-3],[3,-5],[-2,-5]],c.inkCork);
  bambooPolygon(g,[[2,1],[4,-1],[4,-5],[2,-3]],c.inkRugShade);
  rect(g,-3,-3,6,4,c.inkGrain);
  rect(g,-2,-3,4,3,c.inkPaper);
  rect(g,-1,-3,1,3,c.inkLetter);
  rect(g,-1,-3,letter?3:2,1,c.inkLetter);
  if(!letter)rect(g,-1,-1,2,1,c.inkLetter);
  g.restore();
}

function drawPrintBlocks(g,spread=0,u=0) {
  const [x,y]=printBlocks;
  const wobble=Math.sin((u-.32)*42)*spread;
  drawPrintLetterBlock(g,x-2-Math.round(spread),y-1,0,-wobble*.42);
  drawPrintLetterBlock(g,x+5+Math.round(spread*2),y+2,1,wobble*.65);
}

function drawPrintPaperBird(g,x=printPaperBird[0],y=printPaperBird[1],wing=0,facing=1) {
  const c=PAL;
  g.save();
  g.translate(x,y);g.scale(facing,1);
  bambooPolygon(g,[[-6,-5],[-1,-3],[3,-4],[5,-7],[7,-5],[5,-4],[4,-1],[-2,0]],c.inkNews);
  bambooPolygon(g,[[-2,-1],[0,-5-wing],[4,-3],[2,-1]],c.inkPaper);
  townPixelLine(g,0,-5-wing,-1,-3,c.inkGlass);
  rect(g,5,-5,2,1,c.inkCork);px(g,4,-5,c.inkLetter);
  g.restore();
}

function paintPrintToyDepth(g,layer,x,y,depth,paint) {
  return drawPetOccluder(g,layer,x,y,depth,pixels=>{
    pixels.save();
    pixels.translate(-x,-y);
    paint(pixels);
    pixels.restore();
  });
}

function paintPrintToys(g,fx) {
  const job=fx.moment;
  const c=PAL,scrapActive=job?.playing&&job.def.id==='print-roll-paper';
  const blocksActive=job?.playing&&job.def.id==='print-stack-type';
  const birdActive=job?.playing&&job.def.id==='print-paper-bird';

  const roll=scrapActive?job.age/job.def.duration:0;
  const forward=printToyEase(roll,.24,.49),back=printToyEase(roll,.73,.93);
  const x=printScrap[0]+Math.round(20*(forward-back));
  const bounce=Math.round(2*Math.max(Math.sin(forward*Math.PI),Math.sin(back*Math.PI)));
  farmOval(g,x,printScrap[1]+1,4,1,c.inkBeam);
  const scrapMask=paintPrintToyDepth(g,printToyLayers[0],x-6,printScrap[1]-bounce-8,printScrap[1],
    layer=>drawPrintScrap(layer,x,printScrap[1]-bounce,Math.abs(x-printScrap[0])));

  const tap=blocksActive?job.age/job.def.duration:0;
  const spread=printToyEase(tap,.30,.45)*(1-printToyEase(tap,.69,.87));
  farmOval(g,printBlocks[0]+2,printBlocks[1]+2,8,1,c.inkBeam);
  const blockMask=paintPrintToyDepth(g,printToyLayers[1],printBlocks[0]-9,printBlocks[1]-10,printBlocks[1]+2,
    layer=>drawPrintBlocks(layer,spread,tap));

  const flap=birdActive?job.age/job.def.duration:0;
  const flight=clamp((flap-.27)/.56,0,1),arc=Math.sin(flight*Math.PI);
  const [bx,by]=printPaperBird;
  const birdX=bx+Math.round(arc*12+Math.sin(flight*TAU)*5);
  bambooPolygon(g,[[bx-9,by+2],[bx+8,by+2],[bx+6,by-2],[bx-7,by-2]],c.inkNews);
  rect(g,bx-7,by+1,13,1,c.inkPaper);
  farmOval(g,birdX,by,Math.max(2,6-Math.round(arc*4)),1,c.inkBeam);
  const wing=arc>.02?Math.round(Math.sin(flight*TAU*2)*2):0;
  const birdY=by-Math.round(arc*13);
  const birdMask=paintPrintToyDepth(g,printToyLayers[2],birdX-9,birdY-10,by,
    layer=>drawPrintPaperBird(layer,birdX,birdY,wing,flight>.5&&flight<.98?-1:1));
  fx.environment.toyMasks=[scrapMask,blockMask,birdMask];
}

function printToyAction(id,name,paint) {
  return scenePlayMoment(id,name,(x,y,fx)=>!(fx.moment?.playing&&fx.moment.def.id===id)&&printArtHit(paint,x,y),
    g=>paint(g));
}
