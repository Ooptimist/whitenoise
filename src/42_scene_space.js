'use strict';

const spaceBay = [62, 30, 146, 96, 15], lunarBay = [218, 41, 49, 55, 10];
const orbitalLand = [
  [-.85, .30, .61, .49], [-.51, -.38, .40, .68], [.78, .31, .89, .45], [.64, -.28, .39, .53],
  [1.73, .55, .72, .38], [2.12, -.47, .31, .24], [-2.34, .59, .44, .28], [-2.6, -.3, .33, .43],
];
const moonCraters = [[-.43,.32,.18],[.25,.06,.17],[.49,-.34,.23],[-.13,-.47,.10],[-.54,-.2,.12],
  [.66,.41,.10],[.03,.64,.11],[-1.12,.08,.22],[1.2,-.14,.25],[1.46,.38,.14],[-1.5,-.55,.16]];
const spaceOcean = ['#14213f','#1e3662','#24517d','#2c70a2','#4289ba','#64aace'];
const spaceLand = ['#192a40','#294754','#41666a','#62867a','#80a189','#a8b794'];
const spaceCloud = ['#22304d','#344c69','#5b7492','#9ab1c5','#cfdef0','#f1f7f3'];
const lunarColors = ['#21233a','#39384c','#525264','#727386','#9697a8','#c2c0c5','#e2dad0'];
const planetFrames = new WeakMap();

function orbitalDelta(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
const redSpot = { lon: -.25, lat: -.36, width: .36, height: .145 };
const orbitFrameCount = 144;
function orbitalFrame(spin) { return ((Math.floor(spin/TAU*orbitFrameCount)%orbitFrameCount)+orbitFrameCount)%orbitFrameCount; }

// Both the belts and the storm use the same lighting ramp across Jupiter's disk.
const jupiterCloudColors = (() => {
  const base = orbitDestinations.jupiter.bands.map(hexToRgb);
  const rust = ['#392937','#674550','#92504a','#ad634a','#d58b67','#e8b591'].map(hexToRgb);
  return Array.from({ length: 13 }, (_, tint) => Array.from({ length: 17 }, (_, level) => {
    const value = level / 16 * (base.length - 1), lo = Math.floor(value), hi = Math.min(lo + 1, base.length - 1);
    const rgb = base[lo].map((c, i) => Math.round(lerp(
      lerp(c, base[hi][i], value - lo), lerp(rust[lo][i], rust[hi][i], value - lo), tint / 12)));
    return `rgb(${rgb.join(',')})`;
  }));
})();

function jupiterClouds(lon, lat, light, texture) {
  const x = orbitalDelta(lon, redSpot.lon) / redSpot.width;
  const y = (lat - redSpot.lat) / redSpot.height;
  const warpedY = y + x * .10 + .085 * Math.sin(x * 3.2 + y * 1.3);
  const angle = Math.atan2(warpedY, x);
  const radius = Math.hypot(x, warpedY) + .07 * Math.sin(angle * 3 + x) + texture * .48;
  const skirt = 1 - smooth01((radius - .64) / 1.37);

  // The belts bend around the vortex, then unravel into a wispy wake on one side.
  const tail = smooth01((-x - .54) / .68) * (1 - smooth01((-x - 1.4) / 2.5));
  const wave = Math.sin(x * 4.6 + y * 3) * .66 + Math.sin(x * 9.2 - y * 7) * .34;
  const wake = tail * (1 - smooth01((Math.abs(y - .22 + .2 * Math.sin(x * 3)) - .17) / 1.5));
  const cloudLat = lat - warpedY / (.27 + Math.abs(warpedY)) * .082 * skirt + wave * wake * .047;
  const cloudDrift = Math.sin(lon * 3 + cloudLat * 11) * .38;
  const belts = Math.sin(cloudLat * 27 + cloudDrift) * .13 + Math.cos(cloudLat * 13 + cloudDrift * .65) * .115;
  const curl = Math.sin(radius * 15 + angle * 1.7 + x * .91 + texture * 13);
  const filament = Math.sin(radius * 24 - angle * 2.1 + y * .88);
  const core = 1 - smooth01((radius - .48) / .76);
  const pigment = clamp(core * (.94 + curl * .08) + wake * (.14 + wave * .09), 0, 1);
  const band = lerp(belts, -.012 + belts * .18, core) + (curl * .054 + filament * .02) * skirt
    + Math.sin(lon * 17 + cloudLat * 36) * .04 + wave * wake * .035 + texture * .55;
  return jupiterCloudColors[Math.round(pigment * 12)][clamp(Math.round((.20 + light + band) * 15), 0, 16)];
}

function spaceAtmosphere(body, lon, lat, light, texture) {
  if (body.weather === 'jupiter') return jupiterClouds(lon, lat, light, texture);
  const drift = Math.sin(lon*3+lat*9)*.45;
  let band = Math.sin(lat*28+drift)*.13 + texture*.6;
  if (body.weather === 'venus') {
    const swirl = lat*10 + Math.sin(lon*3-lat*6)*1.8 + Math.sin(lon*6+lat*9)*.44;
    band = .10 + .12*Math.cos(swirl) + .045*Math.cos(swirl*2.7);
  } else if (body.weather === 'saturn') {
    band = .05*Math.sin(lat*32+drift*.13) + .07*Math.cos(lat*15) + texture*.18;
  } else if (body.weather === 'uranus') {
    band = .025*Math.cos(lat*15+drift*.2) + smooth01((lat-.58)/.62)*.27 + texture*.15;
  } else if (body.weather === 'neptune') {
    band = .045*Math.sin(lat*22+drift) + texture*.26;
    const x=orbitalDelta(lon,.25), y=lat+.28;
    if ((x/.27)**2+(y/.14)**2<1) return light>.35?'#465681':'#293c69';
    if (((x-.13)/.31)**2+((y-.19-Math.sin(x*11)*.02)/.048)**2<1) band+=.38;
  }
  return body.bands[clamp(Math.round((light+.20+band)*4.6),0,5)];
}

function spaceRock(body, lon, lat, light, texture) {
  let relief=.16*Math.cos(lon*3-lat*4)+texture*1.6;
  for (const [cx,cy,r] of moonCraters) {
    const q=Math.hypot(orbitalDelta(lon,cx),lat-cy)/r;
    if (q<.76) relief-=body.terrain==='mars' ? .10 : .24;
    else if (q<1.11) relief+=lat>cy ? .19 : -.10;
  }
  if (body.terrain==='mercury') {
    const basin=Math.hypot(orbitalDelta(lon,-.28),lat-.48);
    if (basin<.22) relief-=.28;
    else if (basin<.29) relief+=.25;
    else if (basin<.38) relief+=.10;
  } else if (body.terrain==='mars') {
    const volcano=Math.hypot(orbitalDelta(lon,-.51),lat-.29);
    if (volcano<.17) relief+=volcano<.048 ? -.13 : .22-volcano*.6;
    const canyon=orbitalDelta(lon,.08);
    if (Math.abs(canyon)<.53 && Math.abs(lat+.19+.06*Math.sin(canyon*10))<.035+texture*.2) relief-=.42;
    if (Math.abs(lat)>.94+texture && light>.05) return light>.45?'#f8dfc4':'#be9d94';
  }
  return (body.rock??lunarColors)[clamp(Math.round((light+relief+.20)*5.1),0,6)];
}

let earthSeasonFrames={key:-1,frames:new Map()};
function spacePlanet(body, spin, season) {
  const {radius}=body;
  if (!planetFrames.has(body)) planetFrames.set(body,new Map());
  let frames=planetFrames.get(body);
  if (body===orbitDestinations.earth && season) {
    const seasonKey=Math.round(season.key/3)%107;
    if(earthSeasonFrames.key!==seasonKey)earthSeasonFrames={key:seasonKey,frames:new Map()};
    frames=earthSeasonFrames.frames;
  }
  const key=orbitalFrame(spin);
  if (frames.has(key)) return frames.get(key);
  const { c, g } = makeCanvas(radius * 2 + 1, radius * 2 + 1);
  const angle=key/orbitFrameCount*TAU, ca=Math.cos(body.axis??0), sa=Math.sin(body.axis??0);
  const hemispheres=season && body===orbitDestinations.earth ? [false,true].map(south=>{
    const [a,b,c,d]=south?[season.autumn,season.winter,season.spring,season.summer]
      :[season.spring,season.summer,season.autumn,season.winter];
    const leafTones=[[102,145,90],[83,152,84],[186,113,63],[122,139,139]];
    return {snow:.38*d+.11*a,land:spaceLand.map(hex=>{
      const rgb=hexToRgb(hex);
      const l=(rgb[0]+rgb[1]+rgb[2])/3;
      const tint=rgb.map((v,i)=>Math.round(clamp(lerp(v,leafTones[0][i]*a+leafTones[1][i]*b+
        leafTones[2][i]*c+leafTones[3][i]*d+(l-119)*.86,.7),0,255)));
      return 'rgb('+tint.join(',')+')';
    })};
  }) : null;
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
    const nx = x / radius, ny = y / radius, rr = nx * nx + ny * ny;
    if (rr > (body.irregular ? .9 + .095*Math.cos(Math.atan2(ny,nx)*3) : 1)) continue;
    const z=Math.sqrt(1-rr), lon=Math.atan2(nx*ca+ny*sa,z)+angle, lat=Math.asin(nx*sa-ny*ca);
    const fractal = Math.sin(lon * 9 + lat * 9) * .06 + Math.sin(lon * 19 - lat * 13) * .035;
    const light = -nx * .61 - ny * .49 + z * .65;
    let color;
    if (body.bands) {
      color=spaceAtmosphere(body,lon,lat,light,fractal);
    } else if (body !== orbitDestinations.earth) {
      color=spaceRock(body,lon,lat,light,fractal);
    } else {
      const land = orbitalLand.some(([cx, cy, w, h]) =>
        (orbitalDelta(lon, cx) / w) ** 2 + ((lat - cy) / h) ** 2 <
        1 + Math.sin(lon * 13 + lat * 8) * .19 + fractal * 3.1);
      const cloud = Math.sin(lon * 6 + lat * 9 + Math.sin(lat * 5) * 2.5) * .45
        + Math.sin(lon * 13 - lat * 11) * .27 + Math.cos(lon * 3 + lat * 22) * .23;
      const tone = clamp(Math.round((light + .24 + fractal) * 4.3), 0, 5);
      const hemi=hemispheres?.[lat<0?1:0];
      const cap=Math.abs(lat)>1.24+(land?fractal:0)-(hemi?.snow??0)*(land?1:.43);
      color = (cloud > .57 || cap ? spaceCloud : land ? (hemi?.land??spaceLand) : spaceOcean)[tone];
      if (z < .33 && light > .11) color = light > .51 ? '#a8e1f1' : '#4f8fb7';
      if (land && light < -.19 && Math.sin(lon * 98 + lat * 117) * Math.cos(lon * 35 - lat * 73) > .88) color = '#ae8864';
    }
    px(g, x + radius, y + radius, color);
  }
  frames.set(key, c);
  return c;
}

function spacePath(g, [x, y, w, h, r]) {
  g.beginPath();
  g.moveTo(x + r,y); g.lineTo(x + w - r,y); g.lineTo(x + w,y + r);
  g.lineTo(x + w,y + h - r); g.lineTo(x + w - r,y + h); g.lineTo(x + r,y + h);
  g.lineTo(x,y + h - r); g.lineTo(x,y + r); g.closePath();
}

function spacePlate(g, box, color) {
  spacePath(g, box);
  g.fillStyle = color; g.fill();
}

const {canvas:spaceSky,stars:spaceTwinklingStars} = (() => {
  const { c, g } = makeCanvas(W, H);
  const R = seeded(917);
  const stars = [];
  for (let y = 22; y < 127; y++) for (let x = 60; x < 270; x++) {
    const band = Math.max(0, 1 - Math.abs(y - (x * .36 + 21 + Math.sin(x * .055) * 9)) / 26);
    const level = .38 + .24 * Math.sin(x * .073 + y * .089) + R() * .15;
    const shade = Math.min(4, Math.floor(band * level * 6));
    px(g,x,y,['#11182e','#161f39','#1b2947','#253252','#2d3a5a'][shade]);
  }
  for (let i = 0; i < 200; i++) {
    const x = 64 + Math.floor(R() * 205), y = 26 + Math.floor(R() * 101);
    const bright = i % 15 === 0;
    if (bright || i % 6 === 0) {
      stars.push({x,y,phase:i*2.4,speed:.95+(i%7)*.17,bright});
    } else {
      px(g,x,y,i % 5 === 0 ? '#8197b7' : '#4e6386');
    }
    if (i % 42 === 0) { px(g,x+1,y,'#526e92'); px(g,x,y-1,'#526e92'); }
  }
  // Leave a few softly pulsing stars around the satellite's silhouette.
  stars.push(
    {x:229,y:53,phase:1.2,speed:1.05,bright:false},
    {x:253,y:51,phase:2.8,speed:1.35,bright:true},
    {x:257,y:80,phase:4.8,speed:1.12,bright:false},
    {x:232,y:85,phase:1.9,speed:1.48,bright:true},
  );
  return {canvas:c,stars};
})();

function drawSpaceStars(g,t) {
  for (const {x,y,phase,speed,bright} of spaceTwinklingStars) {
    const pulse=(.5+.5*Math.sin(t*speed+phase))**2;
    g.globalAlpha=bright ? .43+pulse*.50 : .25+pulse*.43;
    px(g,x,y,bright ? '#e0eaf2' : '#a9c3df');
    if (bright && pulse>.72) {
      g.globalAlpha=(pulse-.72)*.72;
      px(g,x+1,y,'#b7d2ec'); px(g,x,y-1,'#b7d2ec');
    }
  }
  g.globalAlpha=1;
}

const spaceFragmentPasses = [
  {start:9,duration:7.2,from:[51,48],to:[275,64],icy:false,companions:false},
  {start:52,duration:6,from:[275,81],to:[53,103],icy:true,companions:true},
  {start:101,duration:7.8,from:[50,109],to:[274,74],icy:false,companions:true},
];

function drawSpaceFragments(g,skyAge) {
  const age=skyAge%150;
  const pass=spaceFragmentPasses.find(({start,duration})=>age>=start&&age<start+duration);
  if (!pass) return;
  const p=(age-pass.start)/pass.duration;
  const x=Math.round(lerp(pass.from[0],pass.to[0],p));
  const y=Math.round(lerp(pass.from[1],pass.to[1],p));
  const [shadow,stone,facet,lit]=pass.icy
    ? ['#284355','#597b92','#86aabf','#bbccd6']
    : ['#354057','#665c68','#937f7b','#beab95'];
  rect(g,x-2,y-2,4,1,stone); rect(g,x-3,y-1,7,2,stone);
  rect(g,x-2,y+1,5,1,shadow); rect(g,x-1,y+2,3,1,shadow);
  rect(g,x-2,y-2,3,1,lit); rect(g,x-3,y-1,3,1,facet);
  px(g,x+3,y,shadow); px(g,x+1,y-1,shadow); px(g,x+2,y,facet);
  if (pass.companions) {
    const trailing=x+(pass.from[0]<pass.to[0] ? -11 : 11);
    rect(g,trailing,y-3,2,1,facet); px(g,trailing+1,y-2,stone);
    px(g,trailing-3,y+3,facet);
  }
}

function spaceInner([x,y,w,h,r]) { return [x+5,y+5,w-10,h-10,r-3]; }

function spaceWindow(g, box) {
  spacePlate(g, box, '#202c44');
  const [x,y,w,h,r] = box;
  spacePlate(g,[x+1,y+1,w-2,h-2,r-1],'#8499ad');
  spacePlate(g,[x+2,y+2,w-4,h-4,r-1],'#4c617b');
  spacePlate(g,spaceInner(box),'#11182e');
  rect(g,x+r+3,y+1,w-2*r-6,1,'#cadae6');
  rect(g,x+r+3,y+h-3,w-2*r-6,1,'#31435f');
  for (const bx of [x+r,x+w-r-2]) for (const by of [y+3,y+h-5]) {
    rect(g,bx,by,2,2,'#25344b'); px(g,bx,by,'#a3bccb');
  }
}

function drawOrbitRings(g,x,y,front,system) {
  const saturn=system==='saturn', tilt=saturn ? -.27 : 1.34;
  const colors=['#745e59','#cab28d','#daccac','#bfa784','#887487'];
  for (const r of saturn?[33,34,35,36,37,38,39,40,41,44,45,46,47,48,49,50]:[35,39,41]) {
    g.beginPath(); g.ellipse(x,y,r,r*(saturn ? .39 : .32),tilt,front?0:Math.PI,front?Math.PI:TAU);
    g.strokeStyle=saturn?colors[Math.min(colors.length-1,Math.floor((r-33)/3.4))]:'#6eacb487'; g.lineWidth=1; g.stroke();
  }
}

function drawOrbit(g,t,meteor,nav,skyAge,season) {
  const progress=nav.previous ? clamp(nav.age/orbitJumpDuration,0,1) : 1;
  const planet=orbitDestinations[progress<.5 ? nav.previous : nav.current];
  const spinAge=(progress<.5 ? nav.departureSpin : nav.spinAge) ?? 0;
  for (const [index,box] of [spaceBay,lunarBay].entries()) {
    g.save();
    spacePath(g,spaceInner(box)); g.clip();
    g.drawImage(spaceSky,0,0);
    drawSpaceStars(g,t);
    const moon=index===1, body=moon?planet.moon:planet;
    const x=moon?242:134, y=moon?68:78;
    if (body) {
      const {radius}=body;
      if (body.rings) drawOrbitRings(g,x,y,false,body.rings);
      if (!moon && !body.rings) {
        const glow=g.createRadialGradient(x,y,radius-2,x,y,radius+9);
        glow.addColorStop(0,planet.tint+'80'); glow.addColorStop(.32,planet.tint+'50'); glow.addColorStop(1,planet.tint+'00');
        g.fillStyle=glow; g.fillRect(x-radius-10,y-radius-10,(radius+10)*2,(radius+10)*2);
      }
      const spin=spinAge*(body.spin ?? (moon ? .029 : .052))+(body.initialSpin??.6);
      g.drawImage(spacePlanet(body,spin,season),x-radius,y-radius);
      if (body.rings) drawOrbitRings(g,x,y,true,body.rings);
    }
    if (!moon) {
      const p = (t % 28) / 7;
      if (planet === orbitDestinations.earth && p < 1) {
        const sx=Math.round(68+p*143), sy=Math.round(56-p*12);
        rect(g,sx-6,sy,13,1,'#728fae'); rect(g,sx-6,sy-1,4,3,'#517fae'); rect(g,sx+3,sy-1,4,3,'#517fae');
        rect(g,sx-1,sy-1,3,3,'#c5d3dc'); px(g,sx,sy-2,'#e1d4a6');
      }
      if (meteor.on && meteor.flashT > .46) {
        const p = (.9-meteor.flashT) / .44, mx = 189-p*91, my = 45+p*28;
        townPixelLine(g,mx,my,mx+14,my-5,'#886e8f'); townPixelLine(g,mx,my,mx+6,my-2,'#f4c59c');
      }
    }
    drawSpaceFragments(g,skyAge);
    g.globalAlpha=.16;
    townPixelLine(g,box[0]+12,box[1]+24,box[0]+24,box[1]+12,'#e2f4ff');
    if (progress < 1) {
      const flare=Math.sin(Math.PI*progress)**2;
      g.globalAlpha=flare;
      rect(g,box[0],box[1],box[2],box[3],'#253950');
      for (let i=0;i<12;i++) {
        const sx=box[0]+(i*31+progress*box[2]*2)%box[2], sy=box[1]+(i*17)%box[3];
        rect(g,sx,sy,3+flare*(i%3+1)*7,1,i%3?'#93adc5':'#e4eaf2');
      }
    }
    g.restore();
  }
}

const spaceInk = { edge:'#23314a', shell:'#526981', rim:'#8ca5b9', pale:'#c9dce2', deep:'#172740', blue:'#24405a', cyan:'#78d8e1', amber:'#dfae70', black:'#102036' };
function spaceScrews(g,x,y,w,h) {
  for(const sx of [x+3,x+w-4]) for(const sy of [y+3,y+h-4]) {
    px(g,sx,sy,spaceInk.edge); px(g,sx,sy-1,spaceInk.rim);
  }
}
function spaceVent(g,x,y,w) {
  const k=spaceInk;
  spacePlate(g,[x,y,w,11,3],k.edge); rect(g,x+3,y+1,w-6,1,k.rim);
  for(let i=4;i<w-3;i+=3) rect(g,x+i,y+4,1,4,k.shell);
  px(g,x+w-5,y+8,k.cyan);
}
function spaceConsole(g,x,y) {
  const k=spaceInk;
  spacePlate(g,[x,y,94,32,5],k.edge);
  spacePlate(g,[x+2,y+1,90,24,4],k.shell);
  rect(g,x+6,y+1,79,1,k.pale);
  rect(g,x+5,y+25,84,5,k.deep);
  for(let i=0;i<3;i++) {
    const sx=x+7+i*27;
    rect(g,sx,y+5,23,12,k.deep); rect(g,sx+1,y+6,21,10,k.black);
    rect(g,sx,y+17,23,1,k.rim);
    for(let j=0;j<5;j++) px(g,sx+j*4,y+21,j===0?k.amber:k.rim);
  }
  spaceScrews(g,x,y,94,32);
}

const spaceHelmBounds = [8,141,98,36,5];
const spaceHelmActions = orbitKeys.map(({id,x,y,w,h}) => ({
  name:orbitDestinations[id].name,
  hit:(px,py)=>spaceInBox(px,py,[x,y,w,h]),
  tip:()=>'',
  activate:fx=>jumpOrbit(fx.environment.orbit,id),
  outline:g=>spacePlate(g,[x,y,w,h,2],'#fff'),
}));

function drawOrbitIcon(g,planet,cx,cy,size) {
  const offset=(size-1)/2;
  if (planet.rings==='saturn') townPixelLine(g,cx-7,cy+1,cx+7,cy-2,'#82745e');
  if (planet.rings==='uranus') townPixelLine(g,cx-3,cy-5,cx+3,cy+5,'#588c9a');
  g.drawImage(spacePlanet(planet,planet.initialSpin??.6),cx-offset,cy-offset,size,size);
  if (planet.rings==='saturn') {
    townPixelLine(g,cx-7,cy+1,cx-6,cy+3,'#c2a982');
    townPixelLine(g,cx-6,cy+3,cx+4,cy+1,'#ddc388');
    townPixelLine(g,cx+4,cy+1,cx+7,cy-2,'#c2a982');
  }
  if (planet.rings==='uranus') townPixelLine(g,cx-4,cy-5,cx+2,cy+5,'#8fc8ce');
}

function spaceHelm(g) {
  const k=spaceInk, [x,y,w,h]=spaceHelmBounds;
  spacePlate(g,[x-2,y+30,w+4,8,4],'#1b2a42');
  spacePlate(g,spaceHelmBounds,k.edge);
  spacePlate(g,[x+2,y+1,w-4,h-4,4],k.shell);
  spacePlate(g,[x+4,y+2,w-8,h-6,3],'#2a4158');
  rect(g,x+10,y+1,w-20,1,k.rim);
  spaceScrews(g,x,y,w,h);
  for (const key of orbitKeys) {
    const {id,x,y,w,h,size}=key, planet=orbitDestinations[id];
    const cx=x+10, cy=y+6;
    spacePlate(g,[x,y,w,h,2],'#45637b');
    spacePlate(g,[x+1,y+1,w-2,h-2,1],'#142842');
    rect(g,x+3,y+h-2,3,1,'#345972');
    drawOrbitIcon(g,planet,cx,cy,size);
    px(g,x+w-4,y+h-3,'#426d80');
  }
  rect(g,x+7,y+32,w-14,2,k.deep);
  for (let i=0;i<5;i++) px(g,x+w-17+i*2,y+32,i===0?k.amber:k.rim);
}

function drawSpaceHelmStatus(g,nav) {
  const {x,y,w,h}=orbitKeys.find(key=>key.id===nav.current);
  const k=spaceInk, ink=nav.previous?k.amber:k.cyan;
  rect(g,x+2,y,w-4,1,ink);
  rect(g,x+2,y+h-1,w-4,1,ink);
  rect(g,x,y+2,1,h-4,ink); rect(g,x+w-1,y+2,1,h-4,ink);
  px(g,x+w-4,y+h-3,ink);
  if (nav.previous) {
    rect(g,16,174,Math.round(68*clamp(nav.age/orbitJumpDuration,0,1)),1,ink);
  } else {
    rect(g,16,174,10,1,ink);
    rect(g,28,174,3,1,'#477a8c');
  }
}

function spacePump(g) {
  const k=spaceInk;
  rod(g,36,59,43,59,k.rim,k.shell); rod(g,43,59,43,39,k.rim,k.shell);
  rect(g,39,38,8,4,k.shell);
  spacePlate(g,[13,56,27,59,6],k.edge);
  spacePlate(g,[15,57,23,54,5],k.shell);
  rect(g,18,62,4,42,k.rim); rect(g,19,63,1,39,k.pale);
  for(const y of [69,99]) { rect(g,13,y,27,4,k.deep); rect(g,15,y,23,1,k.rim); }
  pixCircle(g,27,84,8,k.edge); pixCircle(g,27,84,6,k.pale);
  for(const x of [24,27,30]) px(g,x,81,k.shell);
  rect(g,19,113,15,4,k.edge); px(g,34,105,k.amber);
}
function spaceComm(g) {
  const k=spaceInk;
  g.save(); g.translate(26,0);
  rod(g,196,110,196,100,k.rim,k.shell); px(g,196,99,k.amber);
  spacePlate(g,[189,106,50,27,5],k.edge);
  spacePlate(g,[190,107,48,24,4],k.shell);
  rect(g,194,111,28,13,k.deep);
  for(let x=195;x<222;x+=5) rect(g,x,112,1,11,k.blue);
  rect(g,195,118,26,1,k.blue);
  for(const y of [112,116,120]) { rect(g,226,y,4,2,k.deep); px(g,227,y,k.cyan); }
  rect(g,195,127,33,1,k.rim); spaceScrews(g,189,107,50,25);
  g.restore();
}
function spaceCoffee(g) {
  const k=spaceInk;
  spacePlate(g,[148,131,27,25,4],k.edge); rect(g,150,133,23,2,k.pale);
  rect(g,150,135,22,13,k.shell); rect(g,152,137,12,12,k.deep);
  rect(g,155,139,6,2,k.black); rect(g,153,147,10,2,k.shell); px(g,154,147,k.rim);
  rect(g,165,136,5,8,k.blue); px(g,167,138,k.amber);
  rect(g,150,151,22,2,k.rim);
}
function spaceArmPose(t,item,goal) {
  const run=item?.vis ?? 0;
  let a=-2.48+Math.sin(t*.67)*.4*run, b=-2.9+Math.sin(t*.46+1)*.63*run;
  if (goal) {
    const dx=goal.x-300,dy=goal.y-38,heading=Math.atan2(dy,dx);
    const reach=clamp(Math.hypot(dx,dy),3,33.6);
    a=heading+Math.acos(clamp((18**2+reach**2-16**2)/(36*reach),-1,1));
    b=heading-Math.acos(clamp((16**2+reach**2-18**2)/(32*reach),-1,1));
  }
  const ex=300+Math.cos(a)*18, ey=38+Math.sin(a)*18;
  const tx=ex+Math.cos(b)*16, ty=ey+Math.sin(b)*16;
  return {ex,ey,tx,ty,b};
}

function spaceArmTip(t,item) {
  const {tx,ty}=spaceArmPose(t,item,null);
  return {x:tx,y:ty};
}

function spaceArm(g,t,item,goal) {
  const k=spaceInk, {ex,ey,tx,ty,b}=spaceArmPose(t,item,goal);
  spacePlate(g,[290,33,21,12,4],k.edge); rect(g,294,34,13,2,k.rim);
  rod(g,300,38,ex,ey,k.rim,k.edge); rod(g,ex,ey,tx,ty,k.pale,k.shell);
  pixCircle(g,Math.round(ex),Math.round(ey),3,k.edge); pixCircle(g,Math.round(ex),Math.round(ey),2,k.amber);
  for(const j of [-1,1]) {
    const jaw=goal?.grip ? .39 : .74;
    rod(g,tx,ty,tx+Math.cos(b+j*jaw)*5,ty+Math.sin(b+j*jaw)*5,k.rim,k.deep);
  }
  pixCircle(g,300,38,3,k.shell); px(g,300,37,k.cyan);
}

const spaceParts = {
  air(g) { spaceVent(g,20,14,31); spaceVent(g,119,14,30); spaceVent(g,224,15,31); },
  beep(g) { spaceConsole(g,218,143); },
  pump: spacePump,
  meteor(g) { for (const box of [spaceBay,lunarBay]) spacePlate(g,box,spaceInk.deep); spacePlate(g,[204,128,10,7,2],spaceInk.edge); },
  comm: spaceComm,
  coffee: spaceCoffee,
  arm(g,it,fx,t,target) {
    if (target?.npc) drawNpcSprite(g,target.npc,it.excite);
    else spaceArm(g,t,it,spaceCargoGoal(fx.environment.play.cargo));
  },
};
const spaceHitMasks = new Map();
function spacePartHit(id,x,y) {
  const moving=id==='arm';
  if(!spaceHitMasks.has(id)) spaceHitMasks.set(id,makeCanvas(W,H,{willReadFrequently:true}));
  const mask=spaceHitMasks.get(id);
  const item=itemById[id];
  const key=moving?Math.floor(time*20):0;
  if(mask.key!==key) {
    mask.key=key;
    mask.g.clearRect(0,0,W,H);
    spaceParts[id](mask.g,item,fx,time);
    mask.pixels=mask.g.getImageData(0,0,W,H).data;
  }
  return mask.pixels[(y*W+x)*4+3]>70;
}

function spaceCabin(g) {
  const k=spaceInk;
  rect(g,0,0,W,H,'#354963');
  for(let y=33;y<140;y+=29) for(let x=2;x<W-5;x+=42) {
    spacePlate(g,[x,y,39,26,4],'#405570');
    rect(g,x+5,y+1,29,1,'#5e748f'); rect(g,x+5,y+24,29,1,'#30435d');
    spaceScrews(g,x,y,39,26);
  }
  rect(g,0,0,W,13,k.edge); rect(g,0,8,W,3,k.shell);
  for(const x of [13,88,163,238]) {
    rect(g,x,4,58,3,k.deep); rect(g,x+3,5,51,1,k.cyan);
    rect(g,x+9,6,39,1,'#628b9f');
  }
  for(const x of [3,54,212,314]) {
    rect(g,x,13,4,129,k.edge); rect(g,x+1,16,1,124,k.rim);
    for(let y=28;y<140;y+=26) px(g,x+2,y,k.pale);
  }
  rect(g,4,135,312,4,k.edge); rect(g,4,135,312,1,k.rim);
  rect(g,0,140,W,40,'#26364f');
  for(let x=-10;x<340;x+=28) townPixelLine(g,160+(x-160)*.83,141,x,179,'#455876');
  for(const y of [151,163,176]) rect(g,0,y,W,1,k.edge);
  for(let x=118;x<204;x+=8) rect(g,x,174,4,1,k.amber);
  spacePlate(g,[271,57,40,79,8],k.edge);
  spacePlate(g,[273,59,36,75,7],k.rim);
  spacePlate(g,[275,61,32,70,6],k.deep);
  spacePlate(g,[277,62,28,67,5],k.shell);
  rect(g,290,65,2,61,k.edge);
  rect(g,285,83,12,8,k.edge); rect(g,287,85,7,3,k.cyan);
  for(let i=0;i<5;i++) rect(g,281+i*4,113,2,7,k.blue);
  spaceScrews(g,274,62,34,66);
  spacePlate(g,[108,128,71,10,3],k.edge); rect(g,111,129,64,1,k.rim);
  rect(g,116,131,11,5,k.blue); rect(g,130,131,9,5,k.amber);
  rect(g,113,154,78,3,k.shell); rect(g,113,154,78,1,k.rim);
  spacePlate(g,[204,128,10,7,2],k.edge); rect(g,206,130,6,3,'#733f56');
  for(const box of [spaceBay,lunarBay]) spaceWindow(g,box);
  for(const id of ['air','beep','pump','comm','coffee']) spaceParts[id](g);
  spaceHelm(g);
}

let spaceCabinLayer;
function drawSpaceHelmet(g,p,img) {
  const k=spaceInk, rx=Math.ceil(img.width/2)+2, top=-img.height-3, bottom=-1;
  const shape=[-rx,top,rx*2,bottom-top,4];
  g.save();
  spacePath(g,shape);
  g.strokeStyle='#243b58'; g.lineWidth=2; g.stroke();
  g.strokeStyle='#a7e1ee'; g.lineWidth=1; g.stroke();
  rect(g,-rx+4,top+2,4,1,'#eefaff');
  px(g,-rx+3,top+3,'#c5f3f6');
  rect(g,-rx,bottom-4,2,4,k.shell); rect(g,rx-1,bottom-4,2,4,k.shell);
  rect(g,-rx+3,bottom,rx*2-6,1,k.pale);
  px(g,rx,bottom-2,k.amber);
  g.restore();
}

function drawSpaceLooseGear(g,t) {
  const k=spaceInk;
  const ax=Math.round(202+Math.sin(t*.46)*5), ay=Math.round(141+Math.cos(t*.37)*3);
  const bx=ax+7, by=ay-2+Math.round(Math.sin(t*.52)*3);
  townPixelLine(g,ax,ay,bx,by,k.amber); px(g,ax,ay,k.pale); px(g,bx,by,k.deep);
}

const SPACE = {
  id:'space', name:'星际空间站', seed:101, pageBg:'#182338',
  daynight:false, night:0, rain:false, wind:false,
  sub:'失重 · 环绕轨道', float:true, petGear:drawSpaceHelmet, petGearPadding:3, dynamicHover:true,
  walkBehind:true, walk:{x0:10,y0:19,x1:310,y1:173},
  obstacles:[{x:spaceHelmBounds[0],y:169,w:spaceHelmBounds[2],h:11},{x:217,y:169,w:96,h:11}],
  actions:[...spacePlayActions,...spaceHelmActions],
  environment:{
    create() {
      return {skyAge:0,orbit:{current:'earth',previous:null,age:orbitJumpDuration,spinAge:0,departureSpin:0},play:createSpacePlay()};
    },
    update(dt,fx,_byId,_pets,t) {
      const nav=fx.environment.orbit;
      fx.environment.skyAge+=dt;
      nav.spinAge+=dt;
      if (nav.previous && (nav.age+=dt)>=orbitJumpDuration) nav.previous=null;
      updateSpacePlay(fx.environment.play,dt,t);
    },
    posePet:poseSpacePet, steadyPet:p=>!!p.spaceRail, finishPetDrag:finishSpacePetDrag, drawPetAccessory:drawSpacePetPlay,
  },
  hitShapes:Object.fromEntries(Object.keys(spaceParts).map(id=>[id,(x,y)=>spacePartHit(id,x,y)])),
  hoverShapes:spaceParts,
  paint(g) { rect(g,0,0,W,H,PAL.n); },
  overlay(g,layer,{t,dt,byId,fx}) {
    const play=fx.environment.play;
    if (layer==='front') { drawSpacePlay(g,play,t,true,fx.season); return true; }
    if(layer!=='back')return false;
    if (!spaceCabinLayer) {
      spaceCabinLayer = makeCanvas(W,H);
      spaceCabin(spaceCabinLayer.g);
    }
    g.drawImage(spaceCabinLayer.c,0,0);
    drawOrbit(g,t,byId.meteor,fx.environment.orbit,fx.environment.skyAge,fx.season);
    drawSpaceHelmStatus(g,fx.environment.orbit);
    drawSpacePlay(g,play,t,false,fx.season);
    spaceArm(g,t,byId.arm,spaceCargoGoal(play.cargo));
    drawSpaceLooseGear(g,t);
    const k=spaceInk, pump=byId.pump;
    const ang=-2.3+(pump.on?Math.sin(pump.kph/pump.def.knock*Math.PI)*1.1:0);
    rod(g,27,84,27+Math.cos(ang)*5,84+Math.sin(ang)*5,'#a9525c',k.edge);
    px(g,27,84,k.edge);
    const consoleX=218;
    for(let i=0;i<21;i++) px(g,consoleX+8+i,153+Math.round(Math.sin(t*5+i*.54)*2),'#74cabb');
    for(let i=0;i<6;i++) {
      const h=2+Math.floor((1+Math.sin(t*2+i*1.8+consoleX))*3);
      rect(g,consoleX+35+i*3,158-h,2,h,k.cyan);
    }
    for(let i=0;i<18;i++) if((i+Math.floor(t*5))%7<4) px(g,consoleX+63+i,151+i%4,i%4?k.rim:k.amber);
    if(byId.beep.aT>.0 && byId.beep.on) rect(g,consoleX+5,144,83,1,k.cyan);
    if(byId.comm.on) {
      for(let i=0;i<25;i++) px(g,221+i,118+Math.round(Math.sin(i*.69+t*9)*(byId.comm.aT>0?4:1.25)),'#8ddab5');
      px(g,253,116,k.cyan);
    }
    if(byId.air.on) for(const x of [20,119,224]) px(g,x+6+Math.floor(t*7)%15,x===224?20:19,k.cyan);
    if(byId.meteor.on && byId.meteor.flashT>0) rect(g,206,130,6,3,Math.floor(t*12)%2?'#e7907f':'#a95362');
    if(byId.coffee.on && byId.coffee.bT>0 && Math.random()<dt*12)
      fx.smoke.push({x:158+rand(-1,1),y:144,vy:6,t:0,life:1.35,p:rand(TAU),a:.7,c:PAL.L});
    return true;
  },
  sources:[
    {id:'air',name:'循环风',x:139,y:19,ambient:true,base:.45,bed:['air'],accents:[],color:'#94b0c2',tip:['点击关掉循环风','点击打开循环风']},
    {id:'beep',name:'仪器提示',x:263,y:154,r:100,base:.5,bed:[],accents:[{type:'beep',every:3.6}],color:'#73eff7',fade:.2,tip:['点击让仪器安静','点击让仪器响起来']},
    {id:'pump',name:'气泵',x:27,y:84,r:96,base:.55,bed:[],accents:[],knock:1.5,knockAcc:'pump',color:'#c9d3d9',tip:['点击让气泵停下','点击启动气泵']},
    {id:'meteor',name:'陨石敲舱',x:132,y:76,r:110,base:.6,bed:[],accents:[{type:'thump',every:9}],color:'#ef7d57',fade:.2,tip:['点击让陨石停一停','点击听陨石敲舱壁']},
    {id:'comm',name:'通讯静电',x:235,y:118,ambient:true,base:.45,bed:['static'],accents:[{type:'radio',every:7,keepAnimation:true}],color:'#a7f070',fade:.6,tip:['点击关掉通讯','点击接通通讯']},
    {id:'coffee',name:'咖啡机',x:158,y:144,r:80,base:.5,bed:[],accents:[{type:'hiss',every:16}],color:'#c98b5e',fade:.3,tip:['点击让咖啡机歇一会儿','点击煮一杯咖啡']},
    {id:'arm',name:'机械臂',x:300,y:38,r:130,base:.5,bed:[],accents:[{type:'servo',every:6}],color:'#ffcd75',fade:.4,tip:['点击让机械臂停下','点击让机械臂干活'],
      npc:{kind:'drone',spr:'drone',n:1,area:{x:267,y:109,w:29,h:25},perch:true}},
  ],
  pets:scenePetSpawns([32,47],[50,128],[92,108],[280,110],[165,33],[188,142],[255,38],[82,127],[133,166]),
};
SCENES.push(SPACE);
