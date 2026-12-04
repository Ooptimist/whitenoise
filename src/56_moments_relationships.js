'use strict';

function relationDefinition(id,name,detail,tracks,options={}) {
  return momentDefinition(id,name,detail,[],tracks,{relation:true,...options});
}

petRelations.push(
  relationDefinition('keep-seat','伙伴留座','一只先坐下，轻拍旁边，熟悉的伙伴过来并排坐。',[
    momentTrack('sparkle',[0,'b',-3,0,0,.7,0],[.25,'b',-3,0,0,.7,1],[.46,'b',-3,0,0,.6,0],[1,'b',-3,0,0,.6,0]),
  ],{auto:true,gestures:['sit','sit'],duration:4.7,
    pose:(u,i)=>i?{dx:Math.round(7*smooth01((.62-u)/.34))}:null}),
  relationDefinition('high-and-low','高低互助','团团先够到高处的物件，栗栗或吨吨在下面接。',[
    momentTrack('knickknack',[0,'a',3,-20,0,.8],[.31,'a',3,-18,0,.86],[.49,'a',5,-13,-.4,.85],[.68,'b',-4,-6,.35,.87],[1,'b',-4,-6,0,.87]),
  ],{gestures:['stretch','reach'],species:[['petRabbit'],['petCorgi','petCapybara']],
    pose:(u,i)=>i?null:{dy:-Math.round(Math.sin(Math.PI*smooth01(u/.75))*8)}}),
  relationDefinition('wait-for-friend','慢下来等搭档','走得快的回头等，慢的走近后再一块走。',[
  ],{auto:true,gestures:['look','look'],duration:5.3,species:[[],['petCapybara']],
    commitWalk:true,motion:(u,i)=>i?u>.10:u<.18||u>.61,
    face:(u,i)=>i||u<.2||u>.61?1:-1,
    pose:(u,i)=>({dx:Math.round(i?12*smooth01((u-.10)/.5)+10*smooth01((u-.61)/.39):
      4*smooth01(u/.18)+11*smooth01((u-.61)/.39)),dy:0}),
    front(g,u,job){const {pet}=job.actors[0];if(u>.4&&u<.7)momentAccent(g,pet.x+3,pet.y-13,(u-.4)/.3,PAL.X,5);}}),
  relationDefinition('energetic-and-calm','一动一静','一只蹦着玩，趴着的伙伴等球滚近了才用爪推回去。',[
    momentTrack('ball',[0,'a',5,-5,0,.84],[.27,'a',5,-5,.2,.84],[.51,'b',-5,-4,2.4,.84],[.68,'b',-5,-4,2.5,.84],
      [.87,'a',5,-5,4.65,.84],[1,'a',5,-5,4.7,.84]),
  ],{gestures:['hop','sit'],duration:4.5}),
  relationDefinition('dry-a-friend','帮同伴擦水','把干毛巾推给伙伴，帮它抖掉背上的水珠。',[
    momentTrack('towel',[0,'a',5,-8,0,1],[.34,'a',5,-8,-.2,1],[.56,'b',-2,-8,.07,1],[.72,'b',0,-7,-.15,1],[1,'b',1,-5,0,.88]),
    momentTrack('drop',[0,'b',0,-12,0,.5,0],[.58,'b',0,-12,0,.55,0],[.72,'b',7,-12,.2,.51,1],[.9,'b',12,-2,.46,.49,0],[1,'b',12,-2,.46,.49,0]),
  ],{gestures:['rub','sit'],front(g,u,job){const p=job.actors[1].pet;if(u>.58)momentAccent(g,p.x,p.y-8,(u-.58)*3,PAL.X,9);}}),
  relationDefinition('pass-a-keepsake','互相递小物件','两只靠近后把小物件传给对方，接稳后带走。',[
    momentTrack('shell',[0,'a',4,-7,-.2,.93],[.38,'a',7,-8,.13,.93],[.55,'b',-5,-8,.19,.93],[.81,'b',-4,-7,0,.9],[1,'b',-4,-6,0,.9]),
  ],{auto:true,gestures:['reach','reach'],pose:(u,i)=>({dx:i?Math.round(smooth01((u-.66)/.25)*7):0})}),
  relationDefinition('share-sun','挨着晒太阳','两只都看中暖和的位置，一只先趴下，另一只绕半圈挨着它睡。',[
  ],{gestures:['nap','nap'],duration:5.2,
    pose:(u,i)=>i?{dx:Math.round(Math.sin(u*Math.PI)*5),dy:Math.round(Math.sin(u*Math.PI*2)*2)}:null,
    front(g,u,job){const [a,b]=job.actors.map(r=>r.pet);if(u>.47){const t=u*job.def.duration;
      drawPetNapZ(g,a.x,a.y-16,t);drawPetNapZ(g,b.x,b.y-15,t+.45);}}}),
  relationDefinition('copy-my-gesture','模仿动作','一只轻轻跳一下，另一只慢半拍照着做。',[
  ],{auto:true,gestures:['wave','wave'],duration:3.8,
    pose:(u,i)=>({dy:-Math.round(3*Math.sin(Math.PI*smooth01((u-(i?.32:.1))/.38))),dx:i?-1:1}),
    front(g,u,job){job.actors.forEach(({pet},i)=>momentAccent(g,pet.x,pet.y-12,(u-(i?.48:.25))*4,PAL.w,6));}}),
  relationDefinition('find-lost-object','分头找物件','小东西滚掉后各找一边，找到的伙伴叼回来。',[
    momentTrack('knickknack',[0,'a',4,-4,0,.82],[.22,'a',6,-1,1.4,.82],[.46,'b',8,-1,4.5,.82],[.63,'b',8,-1,4.5,.82],
      [.81,'b',-4,-8,.2,.82],[1,'a',4,-7,0,.82]),
  ],{gestures:['look','reach'],duration:5.4,
    face:(u,i)=>u>.59?(i?-1:1):(i?1:-1),
    pose:(u,i)=>({dx:Math.round(Math.sin(u*Math.PI)*7)*(i?1:-1),dy:Math.round(Math.sin(u*TAU)*2)})}),
  relationDefinition('look-together','一起看发现','第一只发现划过的小亮点，另一只顺着它的视线一起抬头。',[
    momentTrack('sparkle',[0,'a',-12,-19,0,.76,0],[.17,'a',-12,-19,0,.76,0],[.25,'a',-6,-22,.1,.78,1],
      [.6,'b',5,-24,.33,.77,1],[.85,'b',13,-20,.47,.6,0],[1,'b',13,-20,.47,.6,0]),
  ],{auto:true,gestures:['look','look'],face:u=>u<.42?-1:1,duration:4.8}),
  relationDefinition('tidy-up-together','一起收尾','一只推球，另一只把篮子扶稳，把东西收好再散开。',[
    momentTrack('basket',[0,'b',3,-2,0,1.1],[.65,'b',3,-2,0,1.1],[1,'b',3,-2,0,1.1]),
    momentTrack('ball',[0,'a',4,-4,0,.86],[.24,'a',6,-4,.3,.86],[.65,'b',-2,-4,3.2,.85],
      [.81,'b',3,-9,4,.81],[.93,'b',3,-4,4.4,.5,0],[1,'b',3,-4,4.4,.5,0]),
  ],{gestures:['reach','reach'],duration:4.8}),
  relationDefinition('same-moment','默契彩蛋','两只同时回头，又正好同时跳了一下，愣一下才各走各的。',[
  ],{auto:true,gestures:['wave','wave'],duration:3.4,
    face:(u,i)=>u<.22||u>.75?(i?1:-1):(i?-1:1),
    pose:(u,i)=>({dx:Math.round(3*Math.sin(u*Math.PI)**2)*(i?-1:1),
      dy:-Math.round(2*Math.sin(Math.PI*smooth01((u-.19)/.57)))}),
    front(g,u,job){const a=job.actors[0].pet,b=job.actors[1].pet;
      momentAccent(g,(a.x+b.x)/2,Math.min(a.y,b.y)-16,(u-.41)*4,PAL.studyPaper,5);}})
);
