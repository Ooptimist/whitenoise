'use strict';

function sceneTileDepthScale(y,farY) {
  return .38+.62*(y-farY)/(H-farY);
}

function sceneTileFloor(g,rows,vanishX,width,[dark,mid,light,joint]) {
  const border=(column,y)=>vanishX+column*width*sceneTileDepthScale(y,rows[0]);
  for(let i=1;i<rows.length;i++){
    const top=rows[i-1],bottom=rows[i];
    for(let j=-15;j<15;j++){
      const x=border(j,top),xx=border(j,bottom);
      if(Math.max(x,xx)<-width||Math.min(x,xx)>W)continue;
      const shade=((j+i)%4+4)%4;
      bambooPolygon(g,[[x,top],[border(j+1,top),top],[border(j+1,bottom),bottom],[xx,bottom]],
        shade===0?dark:shade===2?light:mid);
      townPixelLine(g,x,top,xx,bottom,joint);
    }
    rect(g,0,bottom-1,W,1,joint);
  }
}

function scenePolygonClip(polygons) {
  const path=new Path2D();
  for(const [first,...rest] of polygons){
    path.moveTo(...first);
    for(const point of rest)path.lineTo(...point);
    path.closePath();
  }
  return path;
}

function workshopWaterOutline(g,path,foreground) {
  g.fillStyle=PAL.w;
  g.fill(path);
  g.save();
  g.globalCompositeOperation='destination-out';
  foreground(g);
  g.restore();
}

function sceneReel(g,x,y,r,angle,[dark,mid,edge],spokes=5) {
  pixCircle(g,x,y,r,dark);pixCircle(g,x,y,r-1,edge);pixCircle(g,x,y,r-3,dark);
  for(let i=0;i<spokes;i++){
    const a=angle+i*TAU/spokes;
    const xx=x+Math.cos(a)*(r-2),yy=y+Math.sin(a)*(r-2);
    townPixelLine(g,x,y,xx,yy,mid);
    px(g,xx,yy,edge);
  }
  pixCircle(g,x,y,2,edge);px(g,x,y,dark);
}

function sceneMomentAccent(name,item) {
  if(!item?.on||!item.src||!AE.ctx||state.muted)return;
  const accent=item.src.acc.find(candidate=>candidate.type===name);
  if(accent&&(accent.recording||item.def.recording?.oneShot)) {
    playSourceAccent(item,name,AE.ctx.currentTime+.02);
    return;
  }
  ACCENTS[name](item.src.gain,AE.ctx.currentTime+.02);
}

function sceneWorkshopPull(fx,id,grab,down,hold,release) {
  const action=fx.moment;
  if(!action?.playing||action.def.id!==id)return 0;
  const u=action.age/action.def.duration;
  return smooth01((u-grab)/(down-grab))*smooth01((release-u)/(release-hold));
}

function sceneWorkshopCasterHit(map,id,x,y) {
  return !!map.casters.find(c=>c.id===id)?.own?.[y*W+x];
}
