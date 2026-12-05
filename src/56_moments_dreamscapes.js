'use strict';

sceneMoments.aurora=[
  momentDefinition('follow-snow-prints','沿雪岸散步','宠物沿湖岸慢慢走，薄雪上的脚印一枚枚留下，再慢慢淡去。',[[77,155,1]],[],{
    duration:5.7,gestures:['look'],motion:u=>u>.12&&u<.92,commitWalk:true,
    preview:{clock:22.2,season:3,focus:[46,88,183,169]},
    pose(u){
      const walk=smooth01((u-.08)/.87);
      return {dx:walk*84,dy:Math.sin(walk*Math.PI)*5};
    },
    events:[[.27,()=>sceneMomentAccent('snowDust',itemById.wind)],[.64,()=>sceneMomentAccent('snowDust',itemById.wind)]],
  }),
];

sceneMoments.glowgrove=[
  momentDefinition('bounce-mushroom','踩一下弹弹菇','宠物跳上矮菌盖，菌盖微微下陷再弹回，周围飘出细细的孢子。',[[191,153,1]],[],{
    duration:4.5,gestures:['look'],preview:{clock:19.45,focus:[148,90,235,160]},
    pose(u){
      const up=smooth01((u-.12)/.23)*smooth01((.89-u)/.24);
      const bounce=Math.sin(Math.PI*clamp((u-.39)/.14,0,1))*7;
      return {dx:up*3,dy:-up*37+bounce,shadow:up<.2};
    },
    events:[[.39,()=>{
      fx.environment.sporesAt=time;
      playScenePropSound({id:'aurora-powder-rustle-01',gain:1.21},null,AE.bus);
    }]],
    front(g,u){
      const spread=(u-.39)/.54;
      if(spread<0||spread>1)return;
      for(let i=0;i<18;i++){
        const q=spread-i*.013,a=i*2.399;
        if(q<0||Math.sin(q*4+i)<-.48)continue;
        g.globalAlpha=(1-spread)*.83;
        px(g,194+Math.cos(a)*q*(15+i),116-Math.sin(q*2.1)*(9+i%9)+Math.sin(a)*q*9,
          i%3?PAL.groveLight:PAL.grovePink);
      }
    },
  }),
];

sceneMoments.clocktower=[
  momentDefinition('wind-the-small-clock','给小钟上弦','宠物靠近上弦摇柄，小钟重新走起来。',[[296,156,-1]],[],{
    duration:4.9,gestures:['reach'],preview:{clock:16.05,focus:[222,98,311,163]},
    events:[[.28,()=>sceneMomentAccent('clockTeeth',itemById.gears)],
      [.57,()=>{fx.environment.smallStarted=true;playScenePropSound({id:'cabin-clock-01',gain:.12},null,AE.bus);}]],
    front(g,u) {
      if(u>.54&&u<.83)momentAccent(g,270,113,(u-.54)/.29,PAL.clockGold,6);
    },
  }),
];

sceneMoments.glasshall=[
  momentDefinition('browse-stained-glass-book','翻阅彩窗图谱','宠物走到阅览台前翻一页，看看不同的彩窗花纹。',[[247,161,1]],[],{
    duration:4.2,gestures:['look'],preview:{clock:14.65,focus:[223,107,288,174]},
    events:[[.38,()=>{
      const e=fx.environment;
      e.bookFlipAt=time;
      e.bookPage=(e.bookPage+1)%hallBookLeaves.length;
      playCabinPropSound('page');
    }]],
  }),
  momentDefinition('follow-stained-light','找一块彩色阳光','宠物看着彩色光斑，走到相邻的光影里坐一会儿。',[[149,151,1]],[],{
    duration:5.5,gestures:['sit'],motion:u=>u>.24&&u<.67,commitWalk:true,
    available:()=>state.dn?.day>.23,needs:'等白天的彩窗透进阳光',preview:{clock:14.65,focus:[102,67,220,167]},
    pose(u){
      const q=smooth01((u-.23)/.45);
      return {dx:q*28,dy:6*q+Math.sin(q*Math.PI)*3};
    },
    events:[[.40,()=>sceneMomentAccent('hallEcho',itemById.echo)]],
  }),
];

sceneMoments.kiteroof=[
  momentDefinition('fly-a-kite-together','两只宠物一起放风筝','一只守着线轴，另一只跑到开阔处，风筝借风升起来。',[[122,155,1],[174,154,1]],[],{
    duration:6.6,gestures:['look','look'],transfer:{at:.27,to:[216,165,1],index:1},
    events:[[.20,()=>sceneMomentAccent('kiteLine',itemById.line)],[.51,()=>sceneMomentAccent('kiteCloth',itemById.cloth)]],
    preview:{clock:12.25,focus:[102,19,230,173]},
  }),
];
