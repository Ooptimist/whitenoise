'use strict';

sceneMoments.cabin = [
  momentDefinition('carry-firewood','叼柴添火','叼起柴篮里的一根木柴，送到炉边，火苗短暂变旺。',[[291,150,-1]],[
    momentTrack('twig',[0,300,136,-.25],[.18,295,140,.1],[.32,'a',-4,-7,0],[.64,'a',-4,-7,-.18],[.81,254,132,.23],[1,251,122,.4,.9,.1]),
  ],{duration:5,needs:'先点燃壁炉',available:()=>itemById.fire.on,
    transfer:{at:.49,to:[264,141,-1]},
    events:[[.82,()=>{itemById.fire.excite=1.4;}]],
    front(g,u){if(u>.76)momentAccent(g,252,111,(u-.76)*3.5,PAL.y,12);}}),
  momentDefinition('fog-pawprint','窗雾上按爪印','抬起爪子在玻璃上印一下，手印慢慢又被雾气盖住。',[[82,138,-1]],[
  ],{gestures:['stretch'],duration:5.2,preview:{season:3,focus:[56,52,107,142]},linger:6,
    pose:u=>{
      const step=smooth01(u/.13)*smooth01((1-u)/.13);
      const sill=smooth01((u-.14)/.19)*smooth01((.88-u)/.14);
      return {dy:-Math.round(step*27+sill*29)};
    },
    back(g){rect(g,73,112,20,2,PAL.T);rect(g,74,114,18,3,PAL.wd1);
      rect(g,75,117,2,20,PAL.wd3);rect(g,89,117,2,20,PAL.wd3);rect(g,77,130,12,2,PAL.wd2);},
    front(g,u){paintCabinPawOnGlass(g,smooth01((u-.3)/.20));},
    trace:g=>paintCabinPawOnGlass(g,.65)}),
  momentDefinition('hide-under-blanket','钻进毯角','掀起毯子一角钻进去，只露出耳朵和鼻尖。',[[172,155,-1]],[
    momentTrack('blanket',[0,167,150,0,1.15],[.2,167,147,-.34,1.2],[.45,171,149,.06,1.28],[.77,171,149,.02,1.21],[1,167,151,0,1.16]),
  ],{gestures:['look'],pose:u=>({hidden:u>.36&&u<.83,shadow:u<.36||u>.83}),
    front(g,u,job){if(u>.36&&u<.83){const p=job.actors[0].pet;rect(g,p.x-6,150+Math.round(Math.sin(u*15)),3,2,petStyles[p.spr].fur);px(g,p.x-7,151,PAL.dk2);}}}),
  momentDefinition('pass-coaster','给同伴递杯垫','一只把杯垫推给同伴，另一只把杯子放稳。',[[181,156,1],[198,155,-1]],[
    momentTrack('coaster',[0,'a',4,-3,0,1],[.28,'a',5,-3,0,1],[.55,'b',-5,-4,.04,1],[1,'b',-5,-4,0,1]),
    momentTrack('cup',[0,'b',-1,-7,0,.8,0],[.58,'b',-1,-7,0,.8,0],[.72,'b',-5,-6,0,.8,1],[1,'b',-5,-6,0,.8,1]),
  ],{gestures:['reach','reach']}),
];

function paintCabinPawOnGlass(g,amount) {
  if(amount<=0)return;
  g.save();g.globalAlpha*=amount*.69;
  farmOval(g,76,62,8,6,PAL.trGlassDark);
  paintMomentSprite(g,'paw',76,62,-.19,1.4);
  g.restore();
}

sceneMoments.study = [
  momentDefinition('roll-pen','滚笔接力','让笔沿桌沿滚过去，另一只宠物伸爪挡住。',[[112,155,1],[140,155,-1]],[
    momentTrack('pen',[0,117,118,.25],[.23,117,118,.25],[.54,130,118,2.7],[.69,135,118,3.9],[.83,136,118,4.1],[1,136,118,4.1]),
  ],{gestures:['reach','reach'],pose:u=>({dy:-Math.round(29*smooth01(u/.20)*smooth01((1-u)/.19))}),
    front(g,u){if(u>.62&&u<.79)momentAccent(g,136,118,(u-.62)/.17,PAL.studyPaper,4);}}),
  momentDefinition('file-library-card','借阅卡归档','拿起盖好章的借阅卡，塞回盒子，只留一个小角。',[[58,151,-1]],[
    momentTrack('card',[0,'a',-4,-7,0,.8],[.23,'a',-4,-8,-.1,.85],[.49,44,77,-.4,.81],[.67,41,78,.10,.8],
      [.83,41,80,.04,.78,.74],[.94,41,81,.04,.67,0],[1,41,81,0,.6,0]),
  ],{gestures:['stretch'],front(g,u){if(u>.82)rect(g,41,78,3,1,PAL.studyCard);}}),
  momentDefinition('lamplight-shadow','台灯下做手影','抬爪张合，让墙上的手影也跟着动。',[[148,158,-1]],[
  ],{gestures:['wave'],needs:'先打开书桌台灯',available:()=>itemById.lamp.on,preview:{on:['lamp'],clock:20},
    pose:u=>({dy:-Math.round(34*smooth01(u/.18)*smooth01((1-u)/.17))}),
    front(g,u){if(u<.16||u>.84)return;const x=147,y=84,open=2+Math.round(3*Math.sin(u*29)**2);
      g.save();g.globalAlpha=.62;
      farmOval(g,x,y,5,3,PAL.dk2);for(const dx of [-4,0,4])townPixelLine(g,x+dx,y-1,x+dx*1.5,y-open,PAL.dk2);
      g.restore();}}),
  momentDefinition('hold-book-page','帮同伴压书页','风扇吹起书角时，一只压住，另一只继续翻页。',[[92,155,1],[111,155,-1]],[
    momentTrack('book',[0,95,115,0,1.2],[.25,95,115,-.03,1.2],[.52,95,115,.03,1.2],[1,95,115,0,1.2]),
    momentTrack('card',[0,97,115,0,.68,0],[.26,97,115,0,.68,1],[.42,96,111,-.3,.68,1],[.55,92,113,.27,.68,1],[.72,91,115,.02,.62,0],[1,91,115,0,.62,0]),
  ],{needs:'先打开风扇',available:()=>itemById.fan.on,preview:{on:['fan']},pose:u=>({dy:-Math.round(32*smooth01(u/.18)*smooth01((1-u)/.2))})}),
];

sceneMoments.train = [
  momentDefinition('draw-on-train-glass','用爪子画雨窗','沿车窗抹出一道痕迹，水珠斜着滑过把它填回去。',[[143,160,1]],[
  ],{needs:'先打开雨打车窗',available:()=>itemById.rain.on,preview:{rain:true,focus:[125,61,170,166]},
    gestures:['rub'],duration:4.6,pose:u=>({dy:-Math.round(64*smooth01(u/.27)*smooth01((1-u)/.22))}),
    front(g,u){const draw=smooth01((u-.26)/.31);if(!draw)return;
      g.save();g.globalAlpha=smooth01((1-u)/.34)*.78;
      const path=[[146,77],[150,73],[154,70],[158,71],[162,73]];
      for(let i=1;i<path.length && i<=Math.ceil(draw*4);i++)townPixelLine(g,...path[i-1],...path[i],PAL.trGlassDark);
      for(let i=0;i<3;i++){const d=(u*3+i*.32)%1;townPixelLine(g,162+i*3-d*10,63+d*16,161+i*3-d*10,65+d*16,PAL.X);}
      g.restore();}}),
  momentDefinition('touch-train-strap','从座椅旁够吊环','从座椅旁伸爪够吊环，让它摆两下，再坐回去。',[[152,159,1]],[
  ],{gestures:['stretch'],duration:4.3,pose:u=>{
    const seat=smooth01(u/.17)*smooth01((1-u)/.18);
    const upper=smooth01((u-.18)/.22)*smooth01((.84-u)/.18);
    return {dx:Math.round(upper*2),dy:-Math.round(seat*33+upper*56)};
  },
    front(g,u){if(u<.27||u>.78)return;const swing=Math.round(Math.sin(u*43)*3*smooth01((.82-u)/.23));
      townPixelLine(g,153,33,153+swing,47,PAL.n);
      rect(g,150+swing,47,6,1,PAL.L);rect(g,150+swing,51,6,1,PAL.L);
      rect(g,150+swing,48,1,3,PAL.tr3);rect(g,155+swing,48,1,3,PAL.tr3);}}),
  momentDefinition('catch-luggage-scarf','接行李架滑落的围巾','围巾随车厢摇晃滑落，一只抬头提醒，另一只接住并叠好。',[[177,160,1],[194,160,-1]],[
    momentTrack('scarf',[0,182,26,-.27],[.28,182,26,-.17],[.51,186,85,.8],[.64,'b',-3,-14,1.1],[.76,'b',-4,-11,.2],[.89,'b',-5,-8,0,.69],[1,'b',-5,-8,0,.69]),
  ],{gestures:['wave','reach'],duration:5,
    pose:(u,i)=>({dy:-Math.round((i===0?10:21)*smooth01(u/.24)*smooth01((1-u)/.27))})}),
  momentDefinition('tunnel-reflection','过隧道看倒影','窗外暗下来时看见彼此的倒影，出隧道后重新看清风景。',[[61,160,1],[82,160,-1]],[
  ],{gestures:['look','look'],needs:'让列车开起来再过隧道',available:()=>itemById.rail.on,preview:{on:['rail'],focus:[12,34,257,166]},duration:5.8,
    pose:u=>({dy:-Math.round(21*smooth01(u/.22)*smooth01((1-u)/.22))}),
    front(g,u,job){const shade=smooth01((u-.15)/.27)*smooth01((.93-u)/.24);
      g.save();g.beginPath();TRAIN_WIN.forEach(pane=>g.rect(...pane));g.clip();
      g.globalAlpha=shade*.90;rect(g,0,30,W,57,PAL.dk2);
      g.globalAlpha=shade*.43;
      job.actors.forEach(({pet},i)=>drawSpr(g,SPR[pet.spr][0],59+i*19,78,i===0));
      g.restore();}}),
];

sceneMoments.laundry = [
  momentDefinition('match-laundry-socks','把袜子配成一双','两只各找来一只袜子，配好后叠成一双。',[[201,172,1],[229,172,-1]],[
    momentTrack('sockRose',[0,194,171,0,1],[.31,'a',5,-8,-.3],[.55,213,162,.15],[.89,214,160,.14,.9],[1,214,160,.14,.9]),
    momentTrack('sockRose',[0,242,168,.6],[.35,'b',-4,-8,.05],[.63,217,162,.02],[.89,216,159,.14,.91],[1,216,159,.14,.91]),
  ],{duration:4.8,linger:14,trace:g=>{paintMomentSprite(g,'sockRose',214,160,.14,.9);paintMomentSprite(g,'sockRose',216,159,.14,.91);},
    front(g,u){momentAccent(g,215,157,(u-.77)*5,PAL.studyPaper,6);}}),
  momentDefinition('put-away-umbrella','把湿伞放回伞篓','举起伞走到门边，让伞尖最后滴进篓底。',[[118,160,-1]],[
    momentTrack('umbrella',[0,'a',-4,-5,2.8],[.32,'a',-4,-7,2.8],[.59,112,151,3.04],[.78,111,147,3.12],[1,111,145,3.12]),
    momentTrack('drop',[0,'a',-4,-2,0,.5,0],[.3,'a',-4,-2,0,.5,1],[.42,'a',-4,1,0,.43,0],[.68,111,148,0,.56,1],[.88,111,154,0,.4,0],[1,111,155,0,.4,0]),
  ],{preview:{rain:true},pose:u=>({dx:-Math.round(8*smooth01(u/.56))}),
    front(g,u){if(u>.26&&u<.58)momentWater(g,112+11*(.52-u),158,(u*5)%1,PAL.airCloudMid);}}),
  momentDefinition('fold-towel-together','合作叠毛巾','一只按住毛巾边角，另一只把两边折起来。',[[220,168,1],[237,170,-1]],[
    momentTrack('towel',[0,228,152,0,1.6],[.35,228,151,-.1,1.54],[.57,228,151,.12,1.06],[.78,228,151,0,.86],[1,228,151,0,.86]),
    momentTrack('towel',[0,233,152,0,.9,0],[.29,233,152,0,.9,.8],[.63,228,149,-.28,.72,.91],[.82,228,149,0,.68,0],[1,228,149,0,.68,0]),
  ],{gestures:['reach','reach'],duration:4.7,linger:17,trace:g=>paintMomentSprite(g,'towel',228,151,0,.86)}),
  momentDefinition('catch-dryer-ball','追跑走的烘干球','烘干球从取衣口弹下来，挡停后再拨回篮里。',[[203,166,1]],[
    momentTrack('dryerBall',[0,227,127,0,.74,0],[.18,227,128,0,.74,1],[.35,219,155,1.1,.82],[.51,210,162,2.8,.86],[.62,209,162,3,.86],[.83,217,159,4,.86],[1,223,156,4.5,.84]),
    momentTrack('basket',[0,225,157,0,.85],[1,225,157,0,.85]),
  ],{gestures:['hop'],auto:true,front(g,u){if(u>.36&&u<.61)momentShadow(g,219-(u-.36)*36,164,4);}}),
];

// A small take-away cup is reused by the cabin and by the shared hand-off actions.
{
  const {c,g}=makeCanvas(7,7);
  rect(g,1,2,5,4,PAL.wd2);rect(g,2,1,4,1,PAL.studyPaper);
  rect(g,2,2,3,3,PAL.trCream);px(g,5,3,PAL.T);px(g,5,4,PAL.studyPaper);
  momentImages.cup=c;
}
