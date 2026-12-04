'use strict';

const groveSkyStops=['groveSky','groveSkyMid','groveSkyLow'];
const groveBankLine=[[0,127],[21,124],[44,127],[69,120],[91,116],[116,119],[143,122],[166,119],[188,117],
  [211,119],[235,122],[257,118],[281,115],[302,119],[320,122]];
const groveBankY=x=>{
  for(let i=1;i<groveBankLine.length;i++){
    const [left,a]=groveBankLine[i-1],[right,b]=groveBankLine[i];
    if(x<=right)return lerp(a,b,smooth01(clamp((x-left)/(right-left),0,1)));
  }
  return groveBankLine.at(-1)[1];
};
const groveCaps=[
  {id:'groveLeft',x:53,y:138,r:41,h:68,tint:'groveCap',slope:-.09},
  {id:'groveRight',x:253,y:146,r:45,h:79,tint:'grovePink',slope:.085},
  {id:'groveSmall',x:194,y:143,r:16,h:22,tint:'groveCap'},
];
const groveSeats=sceneBenchSeats('groveBench',[103,124],149,163);
const groveStars=Array.from({length:17},(_,i)=>({
  x:86+(i*29)%151,y:4+(i*13)%50,p:i*2.27,opacity:i%5===0?.64:.42,big:i===9,
}));
const grovePath=[
  [166,98,169],[168,104,175],[169,110,180],[163,116,178],[150,121,172],
  [129,127,157],[122,133,149],[126,139,152],[143,145,175],
  [169,150,227],[213,155,270],[242,159,291],[257,165,308],[264,172,318],[254,181,333],
];
const grovePathClip=scenePolygonClip([[
  ...grovePath.map(([left,y])=>[left,y]),...grovePath.slice().reverse().map(([,y,right])=>[right,y]),
]]);

function drawGroveCap(g,{x,y,r,h,tint,slope=0},press=0) {
  const c=PAL,top=y-h+press,s=Math.max(2.5,r*.15),lean=r*slope;
  const joint=r>25?-.062:.03;
  const stem=(u,v)=>[x+u*s+lean*(1-v),lerp(top,y,v)];
  const stalk=(points,color)=>bambooPolygon(g,points.map(([u,v])=>stem(u,v)),color);
  stalk([[-1.1,joint],[1,joint],[.88,.35],[.58,.67],[.88,.86],[1.65,.96],[1.29,1],[-1.58,1],[-1.43,.94],[-.91,.86],[-.66,.60],[-.83,.28]],c.groveStemDark);
  stalk([[-.91,.13],[.47,.13],[.24,.39],[.22,.66],[.51,.89],[1.13,.96],[-1.28,.96],[-.82,.85],[-.57,.60],[-.73,.32]],c.groveStem);
  stalk([[-.59,.15],[-.15,.16],[-.32,.55],[-.29,.85],[-.66,.95],[-1.01,.95],[-.62,.81],[-.53,.50]],c.groveCream);
  stalk([[.47,.14],[.84,.15],[.59,.51],[.53,.70],[1.02,.9],[.69,.93],[.24,.69]],c.groveStemShade);
  if(r>25){
    stalk([[-1.13,.27],[1,.28],[1.25,.35],[.42,.33],[.19,.38],[-.37,.34],[-1.24,.36]],c.groveCream);
    stalk([[-1.22,.36],[-.36,.34],[.19,.38],[1.25,.35],[.95,.39],[.17,.41],[-.47,.38]],c.groveStemShade);
  }
  const bell=r>30&&tint==='grovePink';
  const tall=bell?1.22:.88;
  const cap=(u,v)=>[x+lean+u*r,top+(v*(v<0?tall:1)+u*slope*.68)*r];
  const shape=(points,color)=>bambooPolygon(g,points.map(([u,v])=>cap(u,v)),color);
  shape([[-1,.06],[-.73,-.035],[-.12,-.08],[.50,-.06],[.84,-.005],
    [1,.06],[.91,.15],[.63,.22],[.29,.26],[.04,.24],[-.24,.26],[-.57,.21],[-.83,.16]],c.groveStemDark);
  shape([[-.96,.075],[-.67,-.015],[-.25,-.04],[.43,-.03],[.95,.075],[.79,.15],[.47,.2],
    [.19,.22],[-.05,.21],[-.24,.23],[-.55,.18],[-.81,.14]],c.groveGill);
  if(r>25)shape([[-.82,.104],[-.65,.133],[-.4,.163],[-.16,.125],[.02,.087],[.18,.126],[.42,.152],
    [.65,.13],[.83,.095],[.63,.176],[.36,.204],[.13,.201],[-.13,.211],[-.36,.201],[-.61,.172]],c.groveCream);
  for(let i=-7;i<=7;i++){
    const q=i/7,side=Math.sign(q);
    const p=cap(q*.92,.105+(1-Math.abs(q))*.104),mid=cap(q*.55+side*.025,.13+Math.abs(q)*.025);
    const root=cap(q*.17+side*.055,.071+Math.abs(q)*.012);
    townPixelLine(g,...p,...mid,i%3?c.groveGillSocket:c.groveCream);
    townPixelLine(g,...mid,...root,i%3?c.groveGillSocket:c.groveCream);
  }
  if(r>25){
    const socket=(points,color)=>bambooPolygon(g,points.map(([u,v])=>[x+lean+u*s,top+v*r]),color);
    socket([[-2.1,.041],[-1.51,.095],[-1.07,.167],[-.89,.263],[-.82,.345],[.73,.34],[.82,.257],
      [1.01,.158],[1.38,.106],[1.88,.055],[.87,.02],[-.88,.022]],c.groveStemShade);
    socket([[-1.61,.055],[-1.17,.111],[-.89,.163],[-.69,.231],[-.59,.336],[.31,.336],[.39,.231],
      [.58,.171],[.95,.112],[1.31,.056],[.65,.042],[-.74,.034]],c.groveStem);
    socket([[-1.30,.062],[-.92,.132],[-.66,.19],[-.46,.276],[-.43,.341],[-.04,.345],
      [-.11,.244],[-.31,.171],[-.63,.119],[-.92,.052]],c.groveCream);
  }
  const pink=tint!=='groveCap';
  if(bell){
    shape([[-1,.07],[-.87,-.07],[-.72,-.29],[-.63,-.48],[-.39,-.67],[-.20,-.75],[.025,-.77],
      [.27,-.70],[.46,-.58],[.60,-.37],[.72,-.14],[.86,-.02],[1,.08],[.82,.12],[.65,.085],[.43,.109],
      [.19,.053],[-.06,.083],[-.27,.046],[-.51,.092],[-.73,.068],[-.9,.118]],c.groveCapPlum);
    shape([[.12,-.74],[.28,-.69],[.46,-.57],[.60,-.35],[.73,-.13],[.86,-.015],[.97,.074],[.81,.111],
      [.62,.077],[.42,.100],[.50,.019],[.45,-.13],[.33,-.43],[.27,-.57]],c.groveCapPlumShade);
    shape([[-.75,-.22],[-.65,-.46],[-.46,-.63],[-.23,-.74],[-.05,-.75],[.14,-.69],
      [.08,-.62],[-.10,-.66],[-.31,-.60],[-.49,-.48],[-.59,-.35]],c.groveCapPlumLight);
    for(const [u,v,w] of [[-.44,-.40,5],[-.56,-.20,4],[-.21,-.53,6],[-.11,-.21,5],[.10,-.40,4],
      [.23,-.14,5],[.29,-.56,3],[-.29,-.09,3],[.57,-.065,4],[-.74,-.035,3]]){
      const [xx,yy]=cap(u,v);
      rect(g,xx,yy,w,2,c.groveCapPlumLight);rect(g,xx+1,yy-1,w-2,1,c.groveCapLilacLight);
    }
    return;
  }
  shape([[-1,.065],[-.84,-.197],[-.64,-.42],[-.34,-.55],[-.02,-.582],[.29,-.52],[.57,-.38],
    [.82,-.18],[1,.065],[.83,.104],[.56,.104],[.37,.061],[.12,.047],[-.19,.067],[-.44,.054],[-.69,.101],[-.86,.108]],c[tint]);
  shape([[.28,-.50],[.55,-.36],[.79,-.17],[.98,.063],[.81,.1],[.52,.087],[.34,.052],[.55,.022],[.62,-.05],
    [.52,-.23],[.42,-.31]],pink?c.grovePinkShade:c.groveCapShade);
  shape([[-.9,-.075],[-.77,-.23],[-.58,-.415],[-.34,-.53],[-.11,-.55],[.09,-.526],[.23,-.47],
    [.02,-.458],[-.19,-.49],[-.40,-.414],[-.63,-.329],[-.66,-.2]],pink?c.grovePinkLit:c.groveCapTop);
  const marks=[[-.65,-.21,2],[-.48,-.31,3],[-.28,-.42,2],[-.12,-.23,3],[.03,-.47,2],[.18,-.34,2],
    [.39,-.22,3],[.56,-.1,2],[-.46,-.09,2],[-.15,-.08,1],[.24,-.13,1]];
  for(const [u,v,size] of marks){
    if(r<23&&size<2)continue;
    const [xx,yy]=cap(u,v),w=Math.max(1,Math.floor(size*r/25));
    rect(g,xx-w/2,yy,w+1,1,pink?c.grovePinkLit:c.groveCapTop);
    if(w>1)rect(g,xx-w/2+1,yy-1,w-1,1,c.groveCream);
    if(w>3)px(g,xx+2,yy+1,c.groveGill);
  }
}

function drawGroveLeaf(g,x,y,rx,ry,side) {
  const c=PAL;
  const tip=x+side*rx;
  const p=(a,b)=>[x+side*rx*a,y+ry*b];
  bambooPolygon(g,[p(0,0),p(.14,-.55),p(.35,-.91),p(.63,-1),p(.79,-.88),p(1,-.65),
    p(.80,-.49),p(.69,-.19),p(.43,.04),p(.23,.12)],c.groveFern);
  bambooPolygon(g,[p(.05,-.04),p(.22,-.58),p(.43,-.86),p(.68,-.87),p(.91,-.65),p(.73,-.5),
    p(.51,-.21),p(.30,-.02)],c.groveLeaf);
  townPixelLine(g,x,y,tip,y-ry*.66,c.groveLeafLit);
  for(const at of [.28,.49,.68])
    townPixelLine(g,...p(at,-at*.65),...p(at+.08,-.86),c.groveLeafLit);
}

function drawGroveFern(g,x,y,size,phase) {
  const c=PAL;
  for(const [lean,height] of [[-.87,.73],[-.43,.99],[.12,1],[.54,.87],[.91,.58]]){
    const point=q=>[x+lean*size*q**1.4,y-size*(height*q-.17*q*q)];
    for(let i=1;i<=6;i++){
      const q=i/6,a=point((i-1)/6),b=point(q);
      townPixelLine(g,...a,...b,c.groveLeaf);
      if(i===6)continue;
      const w=size*(.26-q*.17),lift=w*.79;
      for(const s of [-1,1]){
        const [u,v]=b,tip=u+w*s,offset=lift*(s===phase?1:.79);
        bambooPolygon(g,[[u,v+1],[u+s*w*.23,v-offset*.72],[tip,v-offset],[tip-s*w*.26,v-offset*.37]],
          s===phase?c.groveLeafLit:c.groveFern);
      }
    }
  }
}

function drawGroveDew(g) {
  drawGroveLeaf(g,156,113,28,10,-1);
  drawGroveLeaf(g,156,119,16,6,1);
  const c=PAL;
  townPixelLine(g,156,113,163,138,c.groveFern);
  townPixelLine(g,157,117,161,134,c.groveLeafLit);
  farmOval(g,142,139,13,3,c.groveLoam);
  bambooPolygon(g,[[129,135],[134,132],[150,133],[156,136],[153,140],[139,141],[132,139]],c.groveStone);
  farmOval(g,142,135,11,3,c.groveStoneLit);farmOval(g,142,135,9,2,c.groveWater);
  rect(g,136,135,5,1,c.groveCream);rect(g,145,136,5,1,c.groveFern);
}

function drawGroveBench(g) {
  const c=PAL;
  // The two bent roots hold the seat and curve up into the armrests.
  for(const [x,side] of [[97,-1],[129,1]]){
    const p=(u,v)=>[x+side*u,149+v];
    bambooPolygon(g,[p(-4,-7),p(1,-10),p(5,-11),p(8,-9),p(7,-5),p(4,-3),p(3,2),p(5,5),p(8,7),
      p(3,8),p(-1,6),p(-2,3),p(-1,-2),p(-2,-4),p(-5,-5)],c.groveVineDark);
    bambooPolygon(g,[p(-4,-7),p(1,-9),p(5,-10),p(7,-8),p(6,-6),p(4,-7),p(2,-5),
      p(1,1),p(2,4),p(5,7),p(2,7),p(-1,5),p(-1,2),p(1,-3),p(-2,-5)],c.groveVineMid);
    townPixelLine(g,...p(-1,-8),...p(5,-9),c.groveVineLight);
  }
  const back=[[91,142],[93,138],[96,135],[102,132],[109,131],[116,132],[121,132],[128,134],[133,137],[136,142]];
  for(let i=1;i<back.length;i++){
    const [x,y]=back[i-1],[u,v]=back[i];
    townPixelLine(g,x,y+2,u,v+2,c.groveVineDark);
    townPixelLine(g,x,y+1,u,v+1,c.groveVineMid);
    townPixelLine(g,x,y,u,v,c.groveVineLight);
  }
  for(const [x,y,dir,w,h] of [[99,138,-1,8,7],[105,135,-1,9,8],[111,135,1,9,7],
    [117,136,1,9,8],[124,137,1,9,6],[128,141,1,7,5]]){
    bambooPolygon(g,[[x,y],[x+dir*2,y-h*.62],[x+dir*w*.67,y-h],[x+dir*w,y-h*.85],
      [x+dir*w*.67,y-h*.28],[x+dir*3,y+1]],c.groveVineMid);
    townPixelLine(g,x,y,x+dir*(w-2),y-h+2,c.groveVineLight);
  }
  bambooPolygon(g,[[90,146],[96,143],[103,142],[113,144],[123,142],[131,143],[136,146],[137,149],
    [132,152],[122,153],[113,152],[104,153],[94,151],[90,149]],c.groveVineDark);
  for(const x of [103,123]){
    const y=146;
    bambooPolygon(g,[[x-12,y],[x-8,y-3],[x-3,y-4],[x+4,y-3],[x+11,y],[x+10,y+2],[x+4,y+4],
      [x-5,y+4],[x-10,y+3]],c.groveCapJade);
    bambooPolygon(g,[[x-11,y],[x-7,y-2],[x-2,y-3],[x+4,y-2],[x+9,y],[x+4,y+1],
      [x-5,y+2],[x-10,y+1]],c.groveCapJadeLight);
    townPixelLine(g,x-8,y+2,x+8,y+1,c.groveVineMid);
    for(const offset of [-4,1,5])townPixelLine(g,x+offset,y+1,x+offset+2,y-1,c.groveVineLight);
  }
  for(const [x,y] of [[91,142],[107,133],[123,132],[135,143]]){
    px(g,x-1,y,c.groveCapLilac);px(g,x+1,y,c.groveCapLilac);px(g,x,y-1,c.groveCapLilacLight);px(g,x,y,c.groveCream);
  }
}

const groveForms={
  parasol:[[-1,.04],[-.91,-.23],[-.69,-.57],[-.42,-.85],[-.14,-1],[.17,-.96],[.47,-.78],
    [.73,-.5],[.89,-.22],[1,.04],[.74,.095],[.47,.052],[.15,.085],[-.15,.032],[-.46,.081],[-.76,.06]],
  bell:[[-1,.09],[-.78,-.08],[-.62,-.57],[-.44,-.86],[-.20,-1],[.14,-.97],[.39,-.82],
    [.56,-.52],[.65,-.19],[.8,.018],[1,.09],[.68,.16],[.39,.115],[.13,.18],[-.14,.109],[-.46,.17],[-.72,.115]],
  fan:[[-1,.013],[-.92,-.32],[-.73,-.56],[-.50,-.75],[-.23,-.91],[.09,-1],[.39,-.96],
    [.66,-.83],[.91,-.58],[1,-.29],[.92,-.12],[.71,-.079],[.47,.03],[.19,.048],[-.12,.10],[-.52,.086]],
  hood:[[-.93,.09],[-.88,-.4],[-.71,-.73],[-.45,-.91],[-.12,-1],[.23,-.90],[.53,-.70],
    [.78,-.34],[.90,.07],[.63,.095],[.27,.04],[-.04,.11],[-.42,.085],[-.72,.145]],
};
const groveCapColors={
  jade:['groveCapJade','groveCapJadeLight','groveCapJadeShade'],
  plum:['groveCapPlum','groveCapPlumLight','groveCapPlumShade'],
  amber:['groveCapAmber','groveCapAmberLight','groveCapAmberShade'],
  lilac:['groveCapLilac','groveCapLilacLight','groveCapLilacShade'],
  rose:['groveSporeRose','groveSporeRim','groveSporeClay'],
  blue:['groveSporeTeal','groveSporeFarRim','groveSporeCapShade'],
  mist:['groveSporeFar','groveSporeFarRim','groveSporeCapShade'],
};
const groveFarCaps=[
  [-3,112,53,16,.53,.06,'parasol','mist'],[13,113,48,14,.74,-.13,'bell','blue'],[32,114,57,19,.39,.15,'fan','mist'],
  [49,113,45,13,.61,-.13,'hood','rose'],[68,113,53,16,.43,-.13,'parasol','mist'],[90,115,42,15,.51,.1,'fan','blue'],
  [108,113,44,16,.69,-.09,'hood','mist'],[126,115,32,13,.59,.07,'bell','mist'],[142,112,41,17,.51,-.08,'parasol','rose'],
  [155,114,27,11,.52,.13,'bell','mist'],[175,111,31,13,.56,-.09,'hood','blue'],
  [187,113,38,17,.42,.10,'fan','rose'],[205,115,37,14,.64,-.12,'bell','mist'],[223,111,51,16,.63,.1,'hood','blue'],
  [242,113,43,17,.46,-.07,'parasol','mist'],[258,110,60,19,.54,.06,'fan','rose'],
  [271,112,54,16,.68,.12,'hood','mist'],[286,109,51,15,.49,-.15,'parasol','blue'],
  [303,112,57,15,.52,.05,'fan','mist'],[321,112,60,16,.56,-.12,'bell','mist'],
];
const groveMidCaps=[
  [-5,120,78,24,.50,-.16,'fan','mist'],[17,118,54,16,.78,-.07,'hood','blue'],[32,118,75,24,.48,.10,'parasol','blue'],
  [59,117,56,15,.88,.08,'bell','lilac'],[86,115,55,17,.50,-.14,'fan','mist'],[104,114,64,21,.67,-.1,'hood','blue'],
  [122,115,37,16,.67,.14,'bell','jade'],[133,115,53,18,.46,-.10,'parasol','rose'],[145,114,21,8,.62,-.03,'hood','mist'],
  [154,110,32,10,.63,.06,'bell','lilac'],[180,111,36,13,.46,-.1,'fan','mist'],[190,113,23,10,.64,.06,'parasol','blue'],
  [211,116,62,24,.50,-.13,'fan','lilac'],[236,116,55,18,.78,.07,'bell','mist'],[255,115,65,21,.55,-.13,'parasol','rose'],
  [277,112,51,17,.70,.1,'hood','blue'],[294,113,70,21,.64,-.08,'parasol','mist'],[314,114,64,22,.64,.13,'bell','lilac'],
];
// Short caps fill the gaps between the larger stems in the back of the grove.
const groveThicket=(()=>{
  const random=seeded(2381),forms=['parasol','bell','hood','fan'];
  return [
    {y:108,height:19,step:12,colors:['blue','mist','mist','rose']},
    {y:113,height:15,step:10,colors:['mist','rose','blue','lilac']},
    {y:118,height:10,step:9,colors:['blue','rose','jade','mist']},
    {y:121,height:5,step:10,colors:['mist','lilac','blue','jade']},
  ].map(({y,height,step,colors},layer)=>{
    const row=[];
    for(let x=-step;x<W+step;x+=step){
      const a=x+(random()-.5)*step*.81+layer*3;
      const base=y+(groveBankY(a)-120)*.33+(random()-.5)*4;
      const h=height*(.58+random()*.85);
      row.push([a,base,h,step*(.76+random()*.63),.29+random()*.51,(random()-.5)*.29,
        forms[Math.floor(random()*forms.length)],colors[Math.floor(random()*colors.length)]]);
    }
    return row.sort((a,b)=>a[1]-b[1]);
  });
})();
const groveNearCaps=[
  [-8,132,93,32,.64,-.16,'fan','jade'],[37,124,89,24,.73,-.11,'bell','lilac'],
  [78,122,84,32,.44,.13,'fan','jade'],[94,124,45,14,.71,.10,'hood','amber'],[112,125,56,20,.76,-.14,'bell','plum'],
  [139,128,28,13,.55,.11,'parasol','amber'],[195,121,46,22,.53,-.12,'fan','jade'],
  [220,124,76,25,.57,.12,'hood','lilac'],[242,125,49,16,.57,-.13,'bell','amber'],
  [271,123,94,29,.47,-.11,'fan','rose'],[304,127,61,18,.80,-.15,'hood','plum'],[321,128,97,33,.63,.12,'parasol','jade'],
];
const groveUndergrowth=[
  [24,132,9,6,.65,.16,'bell','lilac'],[30,133,5,4,.56,-.11,'parasol','plum'],
  [58,128,6,4,.60,.12,'parasol','lilac'],[64,130,8,5,.72,-.16,'bell','jade'],
  [81,126,8,5,.66,.10,'bell','amber'],[86,128,5,4,.63,.10,'hood','rose'],
  [133,123,5,4,.78,-.10,'hood','jade'],[147,119,6,5,.60,.13,'fan','lilac'],
  [185,123,7,5,.52,-.11,'fan','rose'],[200,130,6,5,.62,-.11,'parasol','jade'],
  [205,131,11,6,.73,.15,'bell','lilac'],[211,132,5,4,.65,-.08,'hood','plum'],
  [230,129,6,4,.60,.11,'bell','lilac'],[269,132,7,6,.49,-.11,'fan','amber'],
  [273,134,5,4,.74,.08,'hood','lilac'],[294,132,8,5,.58,.18,'bell','jade'],
  [309,134,7,5,.52,-.10,'fan','rose'],
];
const groveBackdropCasters=groveNearCaps.map((m,i)=>({
  id:`groveBack${i}`,y:m[1],shadowAlpha:.47,petOcclusion:false,
}));

function drawGroveDistantCap(g,[x,y,h,r,dome,tilt,form,tint],depth) {
  const c=PAL,top=y-h,ax=x+tilt*r*.67;
  const pt=(u,v)=>[ax+r*u,top+r*(v+u*tilt)];
  const shape=(points,color)=>bambooPolygon(g,points.map(([u,v])=>pt(u,v)),color);
  const [cap,rim,shade]=groveCapColors[tint].map(key=>c[key]);
  const s=Math.max(1.2,r*(form==='hood'?.19:.122)),bend=tilt*h*.23;
  const root=Math.min(6,h*.27),shine=Math.min(5,h*.3);
  const under=form==='bell'?.27:.21;
  bambooPolygon(g,[[ax-s,top],[ax+s,top],[x+bend+s*.7,y-h*.34],[x+s*.74,y-root],[x+s*1.54,y],
    [x-s*1.55,y],[x-s*.81,y-root],[x+bend-s*.68,y-h*.38]],depth===2?c.groveSporeShade:c.groveSporeStem);
  bambooPolygon(g,[[ax-s*.76,top+shine*.8],[ax-s*.13,top+shine],[x+bend-s*.16,y-h*.34],[x-s*.11,y-root],
    [x-s*.63,y-1],[x-s*1.21,y-1],[x-s*.68,y-root],[x+bend-s*.48,y-h*.34]],c.groveSporeStemLit);
  shape([[-1,.055],[-.71,-.065],[-.15,-.12],[.57,-.075],[1,.035],[.83,.14],[.46,under*.9],
    [.09,under],[-.23,under*.95],[-.61,under*.74],[-.86,.135]],depth===2?c.groveSporeGill:c.groveSporeStemLit);
  if(depth===2)for(const u of [-.77,-.54,-.27,.06,.30,.57,.79]){
    townPixelLine(g,...pt(u,under*(1-Math.abs(u)*.56)),...pt(u*.28,.11),c.groveSporeShade);
  }
  const outline=groveForms[form].map(([u,v])=>pt(u,v<0?v*dome:v));
  bambooPolygon(g,outline,cap);
  if(depth){
    g.save();g.clip(scenePolygonClip([outline]));
    const [a,b,d]=groveForms[form].slice(2,5);
    shape([[a[0]-.12,a[1]*dome+.09],[a[0],a[1]*dome],[b[0],b[1]*dome],[d[0]+.21,d[1]*dome],
      [d[0]+.29,d[1]*dome+.08],[d[0],d[1]*dome+.11],[b[0],b[1]*dome+.13],[a[0]-.09,a[1]*dome+.19]],rim);
    if(depth===2){
      shape([[.22,-dome*1.08],[.66,-dome*.96],[1.19,.11],[.53,.16],[.56,.03],[.46,-dome*.20],[.48,-dome*.47]],shade);
      const marks=form==='fan'?[[-.57,-.36],[-.23,-.61],[.13,-.75],[.45,-.59]]:
        [[-.47,-.45],[-.19,-.62],[.08,-.34],[.31,-.53],[-.64,-.19]];
      for(const [i,[u,v]] of marks.entries()){
        const [a,b]=pt(u,v*dome);
        rect(g,a,b,r>20&&i%2===0?3:2,1,rim);
      }
    }
    g.restore();
  }
}

function drawGroveMushroomField(g) {
  const c=PAL;
  for(let x=0;x<W;x++){
    const rim=Math.round(groveBankY(x)*.40+53+Math.sin(x*.026)*3);
    rect(g,x,rim,1,146-rim,c.groveMist);
  }
  groveFarCaps.forEach(m=>drawGroveDistantCap(g,m,0));
  for(let x=0;x<W;x++){
    const rim=Math.round(groveBankY(x)*.64+34+Math.sin(x*.061)*1.4);
    rect(g,x,rim,1,146-rim,c.groveSporeBank);
    const edge=rim+3+Math.round(Math.sin(x*.158)*1.4);
    rect(g,x,edge,1,146-edge,c.groveSporeBankShade);
  }
  groveThicket[0].forEach(m=>drawGroveDistantCap(g,m,0));
  groveMidCaps.forEach(m=>drawGroveDistantCap(g,m,1));
  for(const [i,row] of groveThicket.slice(1).entries()){
    row.forEach(m=>drawGroveDistantCap(g,m,i?1:0));
  }
}

function drawGroveRock(g,x,y,w,h) {
  const c=PAL;
  bambooPolygon(g,[[x-w,y],[x-w*.80,y-h*.6],[x-w*.22,y-h],[x+w*.56,y-h*.88],[x+w,y-1],[x+w*.51,y+2],[x-w*.46,y+1]],c.groveLoam);
  bambooPolygon(g,[[x-w*.80,y-h*.6],[x-w*.22,y-h],[x+w*.55,y-h*.88],[x+w*.87,y-2],[x+w*.14,y-2],[x-w*.46,y-1]],c.groveStone);
  rect(g,x-w*.41,y-h+1,w,1,c.groveStoneLit);
  rect(g,x-w*.84,y,w*.71,1,c.groveMoss);
}

function drawGroveBlossoms(g,x,y,size,c) {
  for(const [dx,dy] of [[-4,-4],[0,-7],[4,-5]]){
    const u=x+dx*size,v=y+dy*size;
    townPixelLine(g,x,y,u,v,c.groveFern);
    rect(g,u-2,v-1,5,2,dx?c.grovePinkLit:c.groveCream);
    px(g,u,v-2,dx?c.groveViolet:c.groveCream);px(g,u,v,c.groveGold);
    px(g,lerp(u,x,.6)+1,lerp(v,y,.55),c.groveLeafLit);
  }
}

function drawGroveSeasonFlowers(g,_fx,_items,_t,dn) {
  const {spring,summer}=dn.season;
  if(spring+summer<.025)return;
  const colors=Object.fromEntries(['groveFern','grovePinkLit','groveCream','groveViolet','groveGold','groveLeafLit']
    .map(key=>[key,farmSeasonTone(dn,key)]));
  g.save();
  for(const [x,y,size] of [[18,168,.72],[62,160,.72],[115,131,.53],[166,154,.57],[214,149,.63],[281,150,.78],[306,177,1]]){
    g.globalAlpha=spring*.88+summer*.73;
    drawGroveBlossoms(g,x,y,size,colors);
  }
  g.globalAlpha=spring*.94;
  for(const [x,y,size] of [[34,173,.74],[46,147,.5],[84,170,.65],[156,173,.73],
    [179,143,.52],[226,152,.63],[275,142,.62],[295,168,.77]]){
    drawGroveBlossoms(g,x,y,size,colors);
  }
  g.restore();
}

function drawGroveTerrain(g,R) {
  const c=PAL;
  for(let x=0;x<W;x++){
    const bank=Math.round(groveBankY(x));
    const shallows=2+Math.round(1.3*Math.sin(x*.112)+.8*Math.sin(x*.27));
    rect(g,x,bank,1,H-bank,c.groveFloor);
    rect(g,x,bank,1,shallows,c.groveMoss);
    if(Math.sin(x*.23)+Math.sin(x*.051)>.1)px(g,x,bank+shallows,c.groveLeaf);
  }
  for(const [x,y,w,h] of [[14,135,32,7],[64,143,33,8],[95,132,18,5],[176,140,25,7],
    [237,143,43,9],[289,146,41,9],[20,172,32,10],[122,175,50,10],[196,173,45,9]]){
    bambooPolygon(g,[[x-w,y],[x-w*.8,y-h*.6],[x-w*.25,y-h],[x+w*.05,y-h*.78],[x+w*.55,y-h],
      [x+w,y-h*.21],[x+w*.8,y+h*.45],[x+w*.31,y+h*.36],[x-w*.22,y+h*.59]],c.groveMoss);
    rect(g,x-w*.61,y+h*.46,w*.77,1,c.groveLeaf);
  }
  const pathSide=grovePath.map(([l,y,r])=>[l-Math.min(3,(y-97)*.13),y+1,r+Math.min(3,(y-97)*.13)]);
  bambooPolygon(g,[...pathSide.map(([l,y])=>[l,y]),...pathSide.slice().reverse().map(([,y,r])=>[r,y])],c.groveEdge);
  g.save();g.clip(grovePathClip);
  rect(g,116,98,204,82,c.grovePath);
  rect(g,151,98,30,7,c.groveSporeStemLit);
  rect(g,151,105,35,6,c.groveMist);
  rect(g,149,111,36,7,c.groveSandDark);
  for(const [x,y,w] of [[161,123,19],[135,135,17],[156,145,27],[209,155,34],[282,166,48],[260,176,48]]){
    bambooPolygon(g,[[x-w,y],[x-w*.57,y-2],[x+w*.31,y-2],[x+w,y],[x+w*.48,y+1],[x-w*.31,y+2]],c.groveSandLit);
  }
  for(let i=0;i<68;i++){
    const y=118+R()*62,x=123+R()*199,w=1+R()*(1+(y-117)*.064);
    rect(g,x,y,w,1,i%4?c.groveSandDark:c.groveCream);
  }
  g.restore();
  for(const [x,y,w] of [[118,120,12],[134,122,6],[147,114,9],[159,116,7],[178,114,7],[187,121,12],
    [206,123,16],[242,127,12],[279,124,15],[307,127,10],[24,132,16],[71,129,10]]){
    for(let i=0;i<4;i++){
      const u=x+(R()-.5)*w*2,v=y+(R()-.5)*4;
      rect(g,u,v,2+R()*5,1,i%2?c.groveLeaf:c.groveMoss);
      if(i===2)drawGroveRock(g,u,v,1+R()*2,1);
    }
  }
  for(const [x,y,w,h] of [[117,138,4,3],[173,146,4,2],[218,151,5,3],[248,154,6,3],[265,159,4,2],
    [252,178,9,4],[73,154,7,4],[23,144,7,3],[300,151,9,4],[165,164,10,4],[37,169,10,4]]){
    drawGroveRock(g,x,y,w,h);
  }
  for(const [x,y,s,side] of [[12,159,22,1],[29,173,18,-1],[58,161,15,1],[78,133,14,-1],
    [151,147,11,1],[168,132,12,-1],[210,144,13,1],[281,155,17,1],[304,173,22,-1],[188,175,12,-1]]){
    drawGroveFern(g,x,y,s,side);
  }
  for(const [x,y,s] of [[66,173,1],[80,159,.73],[106,175,.83],[147,157,.7],[181,168,.9],[236,144,.5],[294,159,.82]]){
    bambooPolygon(g,[[x-4*s,y+1],[x-2*s,y-2*s],[x+3*s,y-3*s],[x+5*s,y-1],[x+s,y+1]],c.groveSandDark);
    townPixelLine(g,x-2*s,y,x+3*s,y-2*s,c.groveWood);
  }
  for(const [x,y,w] of [[48,153,13],[68,164,11],[118,169,14],[153,172,20],[210,170,22],[289,158,9]]){
    for(let i=0;i<4;i++){
      const u=x+(R()-.5)*w,v=y+(R()-.5)*4;
      townPixelLine(g,u,v,u-1,v-2,c.groveFern);px(g,u+1,v-1,c.groveLeafLit);
    }
  }
}

function paintGlowGrove(g,R,_dry,only) {
  const c=PAL,cap=groveCaps.find(m=>m.id===only);
  if(cap){drawGroveCap(g,cap);return;}
  if(only==='groveDew'){drawGroveDew(g);return;}
  if(only==='groveBench'){drawGroveBench(g);return;}
  if(only?.startsWith('groveBack')){drawGroveDistantCap(g,groveNearCaps[Number(only.slice(9))],2);return;}
  if(only&&only!=='mask')return;
  drawGroveMushroomField(g);
  drawGroveTerrain(g,R);
  for(const cap of groveNearCaps){
    const [x,y,,r]=cap;
    farmOval(g,x+r*.09,y,r*.34,2,c.groveLoam);
    drawGroveDistantCap(g,cap,2);
  }
  for(const cap of groveUndergrowth){
    const [x,y,,r]=cap;
    farmOval(g,x,y,r*.61,1.2,c.groveLoam);
    drawGroveDistantCap(g,cap,1);
  }
  for(const [x,y,r,h,tint] of [[105,126,9,14,'groveViolet'],[175,122,9,13,'grovePink'],
    [284,139,10,18,'groveCap'],[301,149,10,19,'groveViolet'],
    [19,149,11,15,'groveViolet'],[37,148,7,11,'grovePink'],[72,151,10,17,'groveViolet'],
    [11,171,7,12,'grovePink'],[315,171,8,12,'groveViolet']]){
    farmOval(g,x,y,r,2,c.groveLoam);
    drawGroveCap(g,{x,y,r,h,tint});
  }
  for(const {x,y,r} of groveCaps){
    farmOval(g,x+1,y+1,r*.52,3,c.groveLoam);
    for(const side of [-1,1])drawGroveRock(g,x+side*r*.32,y+side,Math.max(3,r*.13),Math.max(2,r*.08));
  }
  drawGroveLeaf(g,280,153,25,11,1);drawGroveLeaf(g,280,154,11,6,-1);
  drawGroveLeaf(g,10,159,25,14,1);
  farmOval(g,114,156,25,2,c.groveLoam);
  drawGroveCap(g,groveCaps[0]);drawGroveCap(g,groveCaps[1]);drawGroveDew(g);drawGroveBench(g);
}

function grovePool(g,x,y,rx,ry,strength,color) {
  g.save();
  g.translate(x,y);g.scale(rx,ry);
  const falloff=g.createRadialGradient(0,0,0,0,0,1);
  falloff.addColorStop(0,`rgba(${color},${strength})`);
  falloff.addColorStop(.5,`rgba(${color},${strength*.38})`);
  falloff.addColorStop(1,`rgba(${color},0)`);
  g.fillStyle=falloff;g.fillRect(-1,-1,2,2);
  g.restore();
}

function glowGroveLamps(g,_fx,items,t,dn) {
  const power=items.lantern.vis*smooth01((dn.dark-.24)/.73);
  if(power<.02)return;
  g.save();
  g.globalCompositeOperation='screen';
  for(const [i,{x,y,r,h,slope=0}] of groveCaps.entries()){
    const p=power*(i===2?.55:1)*(.94+.045*Math.sin(t*1.3+i*3)+.015*Math.sin(t*4.7+i));
    const center=x+r*slope, lip=y-h+r*.14, warm=i===1?'255,170,154':'255,186,112';
    grovePool(g,center,lip+r*.09,r*1.17,r*.39,p*.45,warm);
    grovePool(g,center,lip,r*.78,r*.118,p*.57,'255,218,157');
    grovePool(g,x,y+2,r*.94,r*.27,p*.30,warm);
  }
  g.restore();
}

const GLOW_GROVE={
  id:'glowgrove',name:'巨菇灯径',pageBg:'#51766c',seed:616,defaultClock:19.45,daynight:true,groundY:109,
  subs:{lantern:['菌盖微光','苔藓小径']},
  stream:false,walkBehind:true,nightMax:.24,stars:groveStars,starColor:'#b1cef1',
  skyGradient:{dry:groveSkyStops,wet:groveSkyStops,y1:108},
  nightC:{groveSky:'#152246',groveSkyMid:'#26375b',groveSkyLow:'#536084',groveMist:'#56637d',groveHaze:'#425d70',
    groveFloor:'#3a575a',groveLoam:'#30444d',groveFern:'#2e5556',groveMoss:'#476861',groveLeaf:'#50746b',
    groveLeafLit:'#6d8a76',grovePath:'#827485',groveEdge:'#665968',groveSandLit:'#9a8790',groveSandDark:'#746576',
    groveStone:'#5c6273',groveStoneLit:'#7f7c89',groveCap:'#a15c76',groveCapShade:'#694d65',grovePink:'#976c9c',
    grovePinkShade:'#685578',grovePinkLit:'#c38ba8',groveCapTop:'#ce807d',groveGill:'#b78c86',
    groveCream:'#b9a1a2',groveStem:'#a88688',groveStemShade:'#776680',groveStemDark:'#61516c',groveLight:'#ffdc99',
    groveWood:'#795364',groveWoodLit:'#a47775',groveWoodDark:'#533f5a',groveGold:'#b48d7d',groveWater:'#598a99',
    groveSporeFar:'#555d7e',groveSporeFarRim:'#737b91',
    groveSporeStem:'#525d76',groveSporeRose:'#776078',groveSporeLilac:'#605b82',groveSporeTeal:'#456776',
    groveSporeRim:'#89788d',groveSporeShade:'#484c6c',groveSporeClay:'#5d4d6c',
    groveSporeStemLit:'#667183',groveSporeGill:'#76687e',groveSporeCapShade:'#515674',
    groveCapJade:'#477f85',groveCapJadeLight:'#79afa8',groveCapJadeShade:'#365563',
    groveCapPlum:'#80639c',groveCapPlumLight:'#b78bc9',groveCapPlumShade:'#514671',
    groveCapAmber:'#a27479',groveCapAmberLight:'#cd9a9c',groveCapAmberShade:'#74566d',
    groveCapLilac:'#8e82b0',groveCapLilacLight:'#ba9dc5',groveCapLilacShade:'#625c89',
    groveVineDark:'#314d5b',groveVineMid:'#436962',groveVineLight:'#6e8b77',
    groveSporeBank:'#526e7c',groveSporeBankShade:'#47626e',groveGillSocket:'#8c6376'},
  walk:{x0:11,y0:151,x1:310,y1:175},obstacles:[{x:91,y:151,w:46,h:6},{x:178,y:139,w:32,h:6}],
  casters:[...groveCaps.map(m=>({id:m.id,y:m.y})),...groveBackdropCasters,{id:'groveDew',y:139},{id:'groveBench',y:157}],petOcclusion:{},
  pets:scenePetSpawns([77,163],[223,162],[153,166],[281,164],[12,168],[113,172],[201,169],[250,158],[300,174]),
  paint:paintGlowGrove,seats:groveSeats,
  actions:[scenePlayMoment('bounce-mushroom','踩一下弹弹菇',
    (x,y)=>sceneWorkshopCasterHit(GLOW_GROVE,'groveSmall',x,y),g=>drawGroveCap(g,groveCaps[2])),
    ...sceneBenchActions(groveSeats,drawGroveBench,'坐到藤蔓长凳上').map((action,i)=>({
      ...action,hit:(x,y)=>action.hit(x,y)||(y<136&&(i===0?x<=113:x>113)&&sceneWorkshopCasterHit(GLOW_GROVE,'groveBench',x,y)),
    }))],
  hitShapes:{lantern:(x,y)=>groveCaps.slice(0,2).some(m=>sceneWorkshopCasterHit(GLOW_GROVE,m.id,x,y)),
    dew:(x,y)=>sceneWorkshopCasterHit(GLOW_GROVE,'groveDew',x,y)},
  hoverShapes:{lantern:g=>drawGroveCap(g,groveCaps[state.px<W/2?0:1]),dew:drawGroveDew,
    insects:g=>drawGroveLeaf(g,280,153,25,11,1),wind:g=>drawGroveLeaf(g,10,159,25,14,1)},
  sources:[
    {id:'dew',name:'叶尖落水',x:142,y:132,r:123,base:.33,bed:[],accents:[{type:'caveDrip',every:5.6}],color:'#89c7c4',petReact:false},
    {id:'insects',name:'苔藓间虫鸣',x:281,y:146,r:108,base:.22,bed:[],accents:[{type:'cricket',every:9}],hit:{x:278,y:141,w:29,h:15},color:'#b0c48a',ripple:false},
    {id:'wind',name:'叶片窸窣',x:23,y:147,r:123,base:.24,bed:['air'],accents:[{type:'kiteCloth',every:12}],hit:{x:9,y:143,w:28,h:17},color:'#89a6a0'},
    {id:'lantern',name:'菌灯与细虫',x:53,y:82,base:.13,ambient:true,bed:[],accents:[{type:'cricket',every:13}],
      color:'#efbc9b',ripple:false,tip:['熄灭菌灯','点亮菌灯']},
  ],
  lights:groveCaps.flatMap(({x,y,r,h})=>[
    {x,y:y-h+r*.17,r,rx:r*1.17,ry:r*.72,item:'lantern',dark:true,soft:true,a:.58},
    {x,y:y+1,r,rx:r*1.16,ry:r*.34,item:'lantern',dark:true,soft:true,a:.45},
  ]),
  environment:{create:()=>({sporesAt:-100}),ground:drawGroveSeasonFlowers,glow:glowGroveLamps},
  overlay(g,layer,{raw,t,fx,byId,dn}){
    if(layer!=='back')return false;
    const elapsed=t-fx.environment.sporesAt,press=4*Math.sin(Math.PI*clamp(elapsed/.68,0,1));
    drawGroveCap(g,groveCaps[2],press);
    if(byId.dew.vis>.1){
      const q=(t*.43)%1;
      if(q<.51)rect(g,129+q*24,106+q*q*112,1,2,PAL.groveCream);
      else if(q<.91)momentWater(g,141,135,(q-.51)/.4,PAL.groveWater);
    }
    if(byId.insects.vis>.12&&dn.dark>.45)for(let i=0;i<Math.round(4+4*dn.season.summer-4*dn.season.winter);i++){
      const x=19+(i*49)%281+Math.sin(t*.54+i)*8,y=87+(i*19)%69+Math.sin(t*.71+i)*5;
      const glow=smooth01((Math.sin(t*1.17+i*2.1)-.33)/.67);
      if(glow<.1)continue;
      grovePool(raw,x+.5,y+.5,3.2,3.2,glow*.21,'255,220,128');
      if(glow>.45)px(g,x,y,PAL.groveLight);
    }
    return true;
  },
};
SCENES.push(GLOW_GROVE);
