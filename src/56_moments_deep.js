'use strict';

{
  const torch=makeCanvas(14,8);
  drawDeepTorch(torch.g,7,4);
  momentImages.deepTorch=torch.c;
  const bottle=makeCanvas(11,13);
  drawDeepSampleBottle(bottle.g,5,6);
  momentImages.deepSample=bottle.c;
}

function deepMomentReach(u,start,end) {
  return smooth01((u-start)/.13)*smooth01((end-u)/.11);
}

function deepCableWork(u) {
  return smooth01((u-.20)/.62);
}

function drawDeepTorchPool(g,u,job) {
  if(u<.30||u>.74)return;
  if(!momentPose(job.actors[0].pet))return;
  const [x,y,angle]=momentTrackAt(job.def.tracks[0],job,u);
  const dx=Math.cos(angle),dy=Math.sin(angle),startX=x+dx*5,startY=y+dy*5;
  const endX=x+dx*32,endY=y+dy*32;
  const power=deepMomentReach(u,.30,.74);
  g.save();g.clip(deepFloorClip);
  g.globalCompositeOperation='screen';
  g.beginPath();g.moveTo(startX,startY);
  g.lineTo(endX-dy*9,endY+dx*9);g.lineTo(endX+dy*8,endY-dx*8);g.closePath();
  g.clip();
  const beam=g.createLinearGradient(startX,startY,endX,endY);
  beam.addColorStop(0,`rgba(231,242,197,${.41*power})`);
  beam.addColorStop(.70,`rgba(231,242,197,${.22*power})`);
  beam.addColorStop(1,'rgba(231,242,197,0)');
  g.fillStyle=beam;g.fillRect(startX-8,startY-10,56,48);
  g.restore();
  if(endY>153&&endY<H+4){
    g.save();g.clip(deepFloorClip);g.globalCompositeOperation='screen';
    g.translate(endX,endY);g.scale(1,.38);
    const pool=g.createRadialGradient(0,0,0,0,0,14);
    pool.addColorStop(0,`rgba(236,248,214,${.45*power})`);
    pool.addColorStop(1,'rgba(236,248,214,0)');
    g.fillStyle=pool;g.fillRect(-14,-14,28,28);
    g.restore();
  }
}

function playDeepCableReel() {
  playScenePropSound({id:'deep-cable-reel-01',gain:0.45},null,AE.bus);
}

sceneMoments.deep=[
  momentDefinition('log-deep-jelly','记录发光水母','宠物靠近记录台，水母游近玻璃，屏幕收录一段回波。',[[272,149,-1]],[],{
    duration:5.4,gestures:['look'],preview:{clock:20.25,focus:[162,45,302,159]},
    events:[[.28,()=>{
      fx.environment.jellyAt=time;
      sceneMomentAccent('deepSonar',itemById.sonar);
    }]],
    front(g,u){
      if(u>.28&&u<.62)momentAccent(g,274,103,(u-.28)/.34,PAL.deepBubble,6);
    }
  }),
  momentDefinition('deep-try-torch','试用潜水手电','宠物从装备柜取出手电，扫过脚边，再把它放回卡扣。',[[92,143,-1]],[
    momentTrack('deepTorch',
      [0,...deepTorchDock,0,1,0],[.18,...deepTorchDock,0,1,0],[.19,...deepTorchDock,0,1,1],
      [.33,'a',-5,-9,.51],[.47,'a',-4,-7,.86],[.66,'a',-4,-7,.41],
      [.77,'a',-5,-9,.35],[.9,...deepTorchDock,0],[.93,...deepTorchDock,0,1,0]),
  ],{
    duration:5.3,gestures:['look'],preview:{clock:20.25,focus:[44,98,126,178]},
    back:drawDeepTorchPool,
  }),
  momentDefinition('deep-read-guide','翻一页海洋图鉴','宠物在水母与鳐鱼之间翻页，对应的生物从中央舷窗经过。',[[247,171,-1]],[],{
    duration:5.7,gestures:['reach'],preview:{clock:20.25,focus:[132,61,266,180]},
    events:[[.43,()=>{
      const e=fx.environment;
      e.guidePage=1-e.guidePage;
      e.guideAt=time;
      playCabinPropSound('page');
    }]],
  }),
  momentDefinition('deep-inspect-sample','查看海底样本','宠物从靠墙的托架拿起一瓶沉积物，端详一下，再轻轻放回原处。',[[219,142,-1]],[
    momentTrack('deepSample',
      [0,...deepSampleSlot,0,1,0],[.22,...deepSampleSlot,0,1,0],[.23,...deepSampleSlot,0,1,1],
      [.40,'a',-6,-10,.08],[.57,'a',-6,-12,-.11],[.66,'a',-6,-9,.06],
      [.84,...deepSampleSlot,0],[.88,...deepSampleSlot,0,1,0]),
  ],{
    duration:5.2,gestures:['look'],preview:{clock:20.25,focus:[187,98,248,157]},
    events:[[.87,()=>playScenePropSound({id:'deep-sample-jar-01',gain:0.15},null,AE.bus)]],
  }),
  momentDefinition('deep-coil-cable','两只宠物一起收线','两只宠物分站卷线盘两侧，松开的缆线逐渐被卷回盘上。',[[46,174,1],[88,170,-1]],[],{
    duration:6.1,gestures:['look','look'],preview:{clock:20.25,focus:[29,137,105,180]},
    pose(u,i){
      return i===0?{dx:3*deepMomentReach(u,.09,.95),dy:-2*deepMomentReach(u,.09,.95)}:{dx:-3*deepCableWork(u)};
    },
    events:[[.30,playDeepCableReel],[.51,playDeepCableReel],[.71,playDeepCableReel]],
    front(g,u){
      if(u<=.11||u>=.89)return;
      const slack=1-deepCableWork(u);
      const startX=deepCableHub[0]+6,startY=deepCableHub[1]+3;
      const endX=startX+slack*15,endY=startY+slack*9;
      const midX=lerp(startX,endX,.5),midY=lerp(startY,endY,.5)+slack*5;
      townPixelLine(g,startX,startY,midX,midY,PAL.deepHull);
      townPixelLine(g,midX,midY,endX,endY,PAL.deepHull);
      townPixelLine(g,startX,startY-1,midX,midY-1,PAL.deepOchre);
      townPixelLine(g,midX,midY-1,endX,endY-1,PAL.deepOchre);
    }
  }),
];
