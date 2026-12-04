'use strict';

const bambooRearShade=makeCanvas(W,H);
const bambooRearSoftShade=makeCanvas(W,H);
const bambooLocalShade=makeCanvas(W,H);
const bambooLanternPaint=makeCanvas(W,H);
let bambooRearMasks,bambooLanternProjection,bambooRearShadeKey='';

function bambooLanternLightField() {
  if(bambooLanternProjection)return bambooLanternProjection;
  const lamp={x:bambooLantern.x,y:bambooLantern.y,height:22,rx:47,ry:25,poolY:bambooLantern.y+1};
  const props=BAMBOO.casters.filter(c=>c.id!=='lantern'&&c.y>=bambooGroundY&&c.y<=171&&
    !['hall','pavilion','stairLeft','stairRight'].includes(c.id));
  const casters=props.map(c=>makeLaundryLightCaster([c.y,g=>g.drawImage(casterHoverShape(c),0,0)]));
  bambooLanternProjection=makeLaundryPointLight(lamp,casters,bambooGroundY);
  return bambooLanternProjection;
}

function drawBambooRearShadows(g,fx,items,t,dn) {
  const sh=dn.shadow;
  if(sh.alpha<.02)return;
  if(!bambooRearMasks) {
    bambooRearMasks=bambooMidStalks.filter((stalk,i)=>i%3!==0||stalk.x>187).map(stalk=>{
      const {c,g}=makeCanvas(W,H);
      bambooCulm(g,stalk,bambooMidTones);
      return {baseY:stalk.base,image:c};
    });
  }
  const v=lightVector(sh),key=[sh.src,Math.round(v.kx*300),Math.round(v.ky*300)].join('|');
  if(key!==bambooRearShadeKey) {
    bambooRearShadeKey=key;
    const {g:shape,c}=bambooRearShade;
    const {g:soft}=bambooRearSoftShade;
    const ray={x:v.kx*.92,y:.045+v.ky*.96};
    paintLaundryParallelShadows(shape,ray,bambooRearMasks);
    tintLaundryLightMask(shape,sh.src==='moon'?'#536b86':'#708683');
    soft.clearRect(0,0,W,H);
    soft.save();
    soft.filter='blur(.9px)';
    soft.globalAlpha=.81;
    soft.drawImage(c,0,0);
    soft.filter='none';soft.globalAlpha=1;
    soft.globalCompositeOperation='destination-out';
    for(const prop of BAMBOO.casters)soft.drawImage(casterHoverShape(prop),0,0);
    soft.globalAlpha=.72;soft.fill(bambooPondClip);
    soft.restore();
    soft.clearRect(0,0,W,bambooGroundY);
  }
  const moon=sh.src==='moon',amount=fx.environment.lampGlow*dn.lit;
  const art=moon&&amount>.02?maskBambooLampFromShadow(bambooRearSoftShade.c,amount):bambooRearSoftShade.c;
  g.save();g.globalCompositeOperation='multiply';g.globalAlpha=sh.alpha*(moon?.61:.69);
  g.drawImage(art,0,0);g.restore();
}

function maskBambooLampFromShadow(image,amount) {
  const {c,g}=bambooLocalShade;
  g.clearRect(0,0,W,H);
  g.drawImage(image,0,0);
  g.save();
  g.globalCompositeOperation='destination-out';g.globalAlpha=amount*.92;
  g.drawImage(bambooLanternLightField().field,0,0);
  g.restore();
  return c;
}

function bambooMoonShadow(scene,silhouette,night) {
  const amount=night*fx.environment.lampGlow;
  return amount>.02?maskBambooLampFromShadow(silhouette,amount):silhouette;
}

function drawBambooLanternFloor(g,power) {
  if(power<.025)return;
  const {c,g:layer}=bambooLanternPaint;
  layer.clearRect(0,0,W,H);
  layer.drawImage(bambooLanternLightField().field,0,0);
  tintLaundryLightMask(layer,'#f5c77c');
  g.save();g.globalCompositeOperation='screen';g.globalAlpha=power*.44;
  g.drawImage(c,0,0);g.restore();
}
