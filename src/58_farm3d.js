/* ==========================================================================
   乡间小院 · 3D 像素化微缩箱庭引擎 (WebGL2) — 22×22 宽敞正方形庭院 + 18只实时行走宠物
   基于 codepawl/creator-generalist 两条 3D 像素化路线：
     1) cuboid — build-minecraft-model-from-image (规整方块 + 旋转斜梁 + 1 texel/unit 像素贴图)
     2) splat  — make-pixel-splats (网格采样圆点点云 + 预烘焙 AO + 低分辨率像素缓冲)
   严格按原版 2D 乡间小院 (320×180, 可行走区 x:6..314, y:88..178) 1:1 映射空间结构，
   所有宠物实时在 3D 草地上行走、遮挡、受篝火/昼夜光照，并支持点击 3D 地面呼唤宠物前往。
   ========================================================================== */
window.Farm3D = (() => {
  'use strict';

  /* ==================== 精确 2D ↔ 3D 空间坐标映射 ==================== */
  // 26×26 宽敞正方形底座：X ∈ [-13, +13], Z ∈ [-15, +11]（中心 z = -2.0）
  // 庭院可行走区：2D x ∈ [0..320] → 3D X ∈ [-10.0, +10.0]；2D y ∈ [88..178] → 3D Z ∈ [-5.6, +10.0]
  // 农舍主屋背檐最深到 Z ≈ -8.65，后方山脉严格置于 Z ∈ [-15.0, -9.6]，确保屋后留出充裕草坪绝不穿模！
  const BOARD_SIZE = 26.0;
  const BOARD_CENTER_Z = -2.0;
  const BOARD_MIN_X = -13.0, BOARD_MAX_X = 13.0;
  const BOARD_MIN_Z = -15.0, BOARD_MAX_Z = 11.0;
  const SUPPORTED_SCENES = new Set([
    'farm', 'town', 'camp', 'sea', 'cabin', 'garden', 'study', 'pond', 'train', 'space',
    'airship', 'laundry', 'bamboo', 'desert', 'nightferry', 'greenhouse', 'hotspring',
    'deep', 'printshop', 'karst', 'projection', 'weatherstation', 'watermill',
    'aurora', 'glowgrove', 'clocktower', 'glasshall', 'kiteroof',
  ]);
  let currentSceneId = 'farm';
  const Z_MAPS = {
    farm: [88, 90, 15.6, -5.6], town: [96, 84, 15.6, -4.8], camp: [100, 80, 15.6, -4.8],
    sea: [112, 68, 12.2, -1.4], cabin: [130, 50, 13.4, -4.6], garden: [88, 92, 16.0, -5.6],
    study: [144, 36, 11.2, -1.4], pond: [82, 98, 16.4, -5.8], train: [150, 30, 10.6, -1.2],
    space: [19, 154, 7.6, -3.6], airship: [150, 30, 10.6, -0.4], laundry: [148, 32, 11.4, -1.2],
    bamboo: [120, 60, 12.8, -2.4], desert: [134, 46, 11.2, -0.8], nightferry: [140, 40, 9.6, 0.8],
    greenhouse: [132, 48, 11.8, -1.4], hotspring: [152, 28, 4.6, 5.8], deep: [138, 42, 11.4, -1.0],
    printshop: [130, 50, 12.2, -1.8], karst: [148, 32, 6.2, 4.2], projection: [140, 40, 8.0, 2.2],
    weatherstation: [134, 46, 11.4, -1.0], watermill: [138, 42, 7.8, 2.8],
    aurora: [108, 72, 13.2, -2.8], glowgrove: [126, 54, 12.6, -2.2],
    clocktower: [142, 38, 11.4, -1.0], glasshall: [138, 42, 12.0, -1.6], kiteroof: [144, 36, 11.4, -1.0],
  };
  function mapX(px) {
    const t = (px - 160) / 160;
    if (currentSceneId === 'farm') return t * 10.0;
    if (currentSceneId === 'town') return t * 10.2;
    if (currentSceneId === 'sea' || currentSceneId === 'garden' || currentSceneId === 'pond') return t * 11.2;
    return t * 10.6;
  }
  function mapZ(py) {
    const [y0, span, zSpan, zOff] = Z_MAPS[currentSceneId] || Z_MAPS.farm;
    return ((py - y0) / span) * zSpan + zOff;
  }
  const polarTracks=new Float32Array(32*4);
  function polarFoot(px,py){
    const x=mapX(px), edge=live.polar?.edge?.(px)??(146-.00083*(px-160)**2);
    const bank=2.32-.016*x*x+.193*Math.sin(.65*x)+.104*Math.sin(1.47*x);
    const dz=(py-edge)*(py<edge?.285:.157);
    return [x,.015-.16*clamp01(1-dz/.4),bank+dz];
  }
  function unmapX(wx) {
    let sx = 10.6;
    if (currentSceneId === 'farm') sx = 10.0;
    else if (currentSceneId === 'town') sx = 10.2;
    else if (currentSceneId === 'sea' || currentSceneId === 'garden' || currentSceneId === 'pond') sx = 11.2;
    return (wx / sx) * 160 + 160;
  }
  function unmapY(wz) {
    const [y0, span, zSpan, zOff] = Z_MAPS[currentSceneId] || Z_MAPS.farm;
    return ((wz - zOff) / zSpan) * span + y0;
  }
  // The hinoki bench projects further into the walking lane than the 2D
  // obstacle. Compress that lane around its front and undo it for picking.
  function bathPathZ(x,z,inverse=false) {
    const start=mapZ(158), end=mapZ(175), back=mapZ(152);
    const clear=start+1.24*clamp01((x-4.38)/1.13);
    const a=inverse ? clear : start, b=inverse ? start : clear;
    if(z<=back || z>=end)return z;
    if(z<a)return back+(z-back)*(b-back)/(a-back);
    return b+(z-a)*(end-b)/(end-a);
  }
  // Warp the short lane behind the luggage to the front step of the shelter.
  // The inverse keeps the 2D drag target and the 3D pet at the same spot.
  function harborPathZ(x,z,inverse=false){
    const w=clamp01((-x-3.1)/.83);
    const lo=mapZ(143),hi=mapZ(153),front=mapZ(161),end=mapZ(174);
    const a=lerp(lo,4.58,w),b=lerp(hi,5.31,w),c=lerp(front,6.76,w);
    if(!inverse){
      if(z<hi)return lerp(a,b,(z-lo)/(hi-lo));
      if(z<front)return lerp(b,c,(z-hi)/(front-hi));
      return lerp(c,end,(z-front)/(end-front));
    }
    if(z<b)return lerp(lo,hi,(z-a)/(b-a));
    if(z<c)return lerp(hi,front,(z-b)/(c-b));
    return lerp(front,end,(z-c)/(end-c));
  }
  const TOWN_WALK_HEIGHT = .16, TOWN_WALK_BACK = -9.35;
  function groundYAt(wx, wz) {
    if(currentSceneId==='nightferry' && isCourtyard())
      return Math.abs(wx+7.276)<3.73 && wz>-.1 && wz<4.4 ? .318 : .06;
    if (currentSceneId === 'town') return wz <= -1.8 ? TOWN_WALK_HEIGHT + .02 : .02;
    if (currentSceneId === 'cabin') {
      if (wx > 3.3 && wx < 8.6 && wz > -6.9 && wz < -4.4) return 0.22;
      return (wx > -4.6 && wx < 4.4 && wz > -2.1 && wz < 7.7) ? 0.06 : 0.02;
    }
    if (currentSceneId==='bamboo' && isCourtyard()) {
      // Match base() in bamboo.py, including the two different stair rises.
      const hall=Math.abs(wx-6.6), tower=Math.abs(wx+6.8);
      if(hall<4.86 && wz>=-6.79 && wz<.073)return 1.087;
      if(tower<3.42 && wz>=-5.02 && wz<.614)return .69;
      if(hall<2.57 && wz>=.073 && wz<1.879)
        return (4-Math.floor((wz+.005)/.469))*.2174+(hall>2.27?.166:0.);
      if(tower<1.69 && wz>=.614 && wz<1.478)
        return (2-Math.floor((wz-.54)/.469))*.23+(tower>1.395?.166:0.);
      if(((wx+8.04)/3.86)**2+((wz-5.666)/3.14)**2<1)return .134;
      return .055;
    }
    if (currentSceneId === 'pond') {
      if (wz >= 5.5) return 0.30;
      if (Math.abs(wx - 1.47) <= 2.1 && wz >= -5.9) return 0.30;
      if (wz <= -5.6) return 0.04;
      if (wx <= -5.8 && wz >= -1.5) return 0.20;
      return 0.02;
    }
    return 0.02;
  }

  /* ==================== 精确对齐乡间小院色板 ==================== */
  const HEX = {
    roofLit: '#cc5467', roof: '#b13e53', roofDark: '#8f2f45', roofDeep: '#5c1f32',
    wellRoofLit: '#7189a3', wellRoof: '#566c86', wellRoofDark: '#333c57',
    plasterLit: '#f7f3e8', plaster: '#e9dfc8', plasterShade: '#cfc3ab',
    woodLit: '#d9a473', woodTop: '#c9a66b', wood: '#c98b5e', woodMid: '#a56e48',
    woodShade: '#7a4a32', woodDark: '#5e3a28', woodInk: '#2e1e1a',
    chimneyLit: '#be575e', chimney: '#a8434b', chimneyDark: '#7a2f3b',
    ink: '#1a1c2c', cream: '#f2e8cf', bone: '#f6efe0', boneShade: '#d5c8ad',
    grassLit: '#6db884', grassBright: '#63b363', grass: '#4f9c69', grassShade: '#3a7f55', grassDeep: '#2a6345',
    leafLit: '#6cb885', leafBright: '#509e69', leaf: '#3b8056', leafDark: '#2a6f4e',
    dirtLit: '#caa26b', dirt: '#a88450', dirtDark: '#7d5b37', soilEdge: '#5b3f2b',
    stoneLit: '#c4bdb2', stone: '#a9a29a', stoneShade: '#7c7770', stoneDark: '#585450',
    waterLit: '#7fd0f2', water: '#41a6f6', waterDark: '#295b96',
    winDayLit: '#a9d9ee', winDay: '#6baee0', winFrame: '#5e3a28',
    cushion: '#b8494c', cushionStripe: '#e8c47a',
    bowl: '#4f8a8a', bowlLit: '#70aaaa', bowlDark: '#345e62', kibble: '#6b4228',
    lanternMetal: '#333c57', lanternGlow: '#ffe082',
    fireCore: '#fff3a8', fireMid: '#ffcd75', fireOut: '#ef7d57',
    hayLit: '#e8c46e', hay: '#cfa04c', hayDark: '#9e7232',
    dogFur: '#d98a4c', dogLit: '#eba667', dogShade: '#a65d32', dogCream: '#f6ead4', dogCollar: '#b13e53',
    catFur: '#e59a54', catStripe: '#b36630',
    chickWhite: '#f5f2ea', chickBeak: '#ef7d57', chickComb: '#c94952',
    flowerY: '#ffcd75', flowerP: '#f4a4b8',
    mtnFarLit: '#94c9be', mtnFar: '#79b7ab', mtnFarShade: '#609992',
    mtnMidLit: '#71bd78', mtnMid: '#5ba96b', mtnMidShade: '#44895d',
    mtnNearLit: '#4f9c69', mtnNear: '#3c7f55', mtnNearShade: '#2a6244',
    pineDark: '#2a5f47', pineMid: '#3a7a58', pineLit: '#549c69',
  };

  function hexToRgb(h) {
    return [
      parseInt(h.slice(1, 3), 16) / 255,
      parseInt(h.slice(3, 5), 16) / 255,
      parseInt(h.slice(5, 7), 16) / 255,
    ];
  }
  function norm3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  /* ==================== 矩阵工具 ==================== */
  const Mat4 = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        }
      }
      return o;
    },
    inv(m) {
      const o = new Float32Array(16);
      const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],
            a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
      const b00=a00*a11-a01*a10, b01=a00*a12-a02*a10, b02=a00*a13-a03*a10,
            b03=a01*a12-a02*a11, b04=a01*a13-a03*a11, b05=a02*a13-a03*a12,
            b06=a20*a31-a21*a30, b07=a20*a32-a22*a30, b08=a20*a33-a23*a30,
            b09=a21*a32-a22*a31, b10=a21*a33-a23*a31, b11=a22*a33-a23*a32;
      let det = b00*b11 - b01*b10 + b02*b09 + b03*b08 - b04*b07 + b05*b06;
      if (Math.abs(det) < 1e-8) return null;
      det = 1 / det;
      o[0]=(a11*b11-a12*b10+a13*b09)*det; o[1]=(a02*b10-a01*b11-a03*b09)*det;
      o[2]=(a31*b05-a32*b04+a33*b03)*det; o[3]=(a22*b04-a21*b05-a23*b03)*det;
      o[4]=(a12*b08-a10*b11-a13*b07)*det; o[5]=(a00*b11-a02*b08+a03*b07)*det;
      o[6]=(a32*b02-a30*b05-a33*b01)*det; o[7]=(a20*b05-a22*b02+a23*b01)*det;
      o[8]=(a10*b10-a11*b08+a13*b06)*det; o[9]=(a01*b08-a00*b10-a03*b06)*det;
      o[10]=(a30*b04-a31*b02+a33*b00)*det; o[11]=(a21*b02-a20*b04-a23*b00)*det;
      o[12]=(a11*b07-a10*b09-a12*b06)*det; o[13]=(a00*b09-a01*b07+a02*b06)*det;
      o[14]=(a31*b01-a30*b03-a32*b00)*det; o[15]=(a20*b03-a21*b01+a22*b00)*det;
      return o;
    },
    persp(fov, asp, n, f) {
      const t = 1 / Math.tan(fov * 0.5), nf = 1 / (n - f);
      return new Float32Array([
        t / asp, 0, 0, 0,
        0, t, 0, 0,
        0, 0, (f + n) * nf, -1,
        0, 0, 2 * f * n * nf, 0,
      ]);
    },
    ortho(l, r, b, t, n, f) {
      return new Float32Array([
        2 / (r - l), 0, 0, 0,
        0, 2 / (t - b), 0, 0,
        0, 0, -2 / (f - n), 0,
        -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1,
      ]);
    },
    lookAt(eye, tgt, up) {
      let zx = eye[0] - tgt[0], zy = eye[1] - tgt[1], zz = eye[2] - tgt[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([
        xx, yx, zx, 0,
        xy, yy, zy, 0,
        xz, yz, zz, 0,
        -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
        -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
        -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
        1,
      ]);
    },
    trs(pos, rot, scl) {
      const [rx, ry, rz] = rot;
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const cy = Math.cos(ry), sy = Math.sin(ry);
      const cz = Math.cos(rz), sz = Math.sin(rz);
      const m00 = (cy * cz + sy * sx * sz) * scl[0];
      const m01 = (cx * sz) * scl[0];
      const m02 = (-sy * cz + cy * sx * sz) * scl[0];
      const m10 = (-cy * sz + sy * sx * cz) * scl[1];
      const m11 = (cx * cz) * scl[1];
      const m12 = (sy * sz + cy * sx * cz) * scl[1];
      const m20 = (sy * cx) * scl[2];
      const m21 = (-sx) * scl[2];
      const m22 = (cy * cx) * scl[2];
      return new Float32Array([
        m00, m01, m02, 0,
        m10, m11, m12, 0,
        m20, m21, m22, 0,
        pos[0], pos[1], pos[2], 1,
      ]);
    },
  };

  /* ==================== 状态 ==================== */
  const cfg = {
    mode: 'cuboid',   // 'cuboid' | 'splat'
    photoPets: true,
    cam: 'iso',       // 'iso' | 'persp' | 'front'
    tod: 'sync',      // 'sync' | 'day' | 'sunset' | 'night'
    res: 0,           // 180 | 240 | 360 | 0（原生）
    outline: false,
    dither: false,
    spin: false,
    bright: 1.0,      // 画面亮度倍率（0.3 ~ 1.2）：天空与场景受光面一起变，篝火、灯笼、亮窗等自发光像素不变
    yaw: -0.46,       // 偏正面略带等轴测纵深，一眼看清与 2D 一致的左屋右树空间关系！
    pitch: 0.48,
    zoom: 1.0,
  };

  const detailedScenes = new Set(['farm', 'town', 'camp', 'sea', 'cabin', 'garden', 'study', 'pond', 'train', 'space', 'airship', 'laundry', 'bamboo', 'desert', 'nightferry', 'greenhouse', 'hotspring', 'deep', 'printshop', 'karst', 'projection', 'weatherstation', 'watermill', 'aurora', 'glowgrove', 'clocktower', 'glasshall', 'kiteroof']);
  const SEASONAL_SCENES = new Set(['farm', 'town', 'camp', 'sea', 'garden', 'pond', 'bamboo', 'watermill', 'glowgrove', 'kiteroof']);
  const SCENE_IDX = {
    train: 1, space: 2, airship: 3, laundry: 4,
    bamboo: 5, desert: 6, nightferry: 7, greenhouse: 8,
    hotspring: 9, deep: 10, printshop: 11, karst: 12,
    projection: 13, weatherstation: 14, watermill: 15, aurora: 16,
    glowgrove: 17, clocktower: 18, glasshall: 19, kiteroof: 20,
  };
  const farmModels = new Map(), farmLoads = new Map();
  // One selected style for the session. Meshes and cameras stay map-specific.
  let modelStyle = null;
  let sharedScans, fullScans, sakuraTexture, dioramaSun;
  function fullMaterials() {
    if (!sharedScans) {
      const pending = sharedScans = loadFarmMaterials(gl);
      pending.then(scans=>{
        if (sharedScans === pending) fullScans = scans;
      },()=>{
        if (sharedScans === pending) sharedScans = null;
      });
    }
    return sharedScans;
  }
  function releaseFullMaterials() {
    sharedScans?.then(({layers,pano})=>{
      gl.deleteTexture(layers);
      if (pano) gl.deleteTexture(pano);
    },()=>{});
    sharedScans = fullScans = null;
  }
  let suspendedView = null, reclaimTimer = 0, lowMemory = false;
  const dioramaMeshes = new Map();
  // Blender and photo may alias one mesh. Evict by owner, never by style key.
  const recentModels = new Set();
  // Driver compilation can take seconds even on a second visit. Keep a
  // separate, short history of linked programs without the VAOs or maps.
  const retiredPrograms = new Map();
  function touchModel(model) {
    if (!model) return;
    recentModels.delete(model);
    recentModels.add(model);
  }
  function trimModels(keepProgram = enabled && !lowMemory) {
    // Keep both styles of the active map. Backtracking only requires a
    // linked program, not the previous map's textures and vertex buffers.
    for (const model of recentModels) {
      if (model.scene === currentSceneId ||
          farmLoads.has(styleKey('photo',model.scene)) ||
          farmLoads.has(styleKey('blender',model.scene))) continue;
      for (const [key, item] of farmModels) if (item === model) farmModels.delete(key);
      if (model.diorama) {
        dioramaMeshes.delete(model.scene);
        if (keepProgram) {
          retiredPrograms.set(model.scene,model.program);
          model.program = null;
        }
      }
      recentModels.delete(model);
      model.dispose();
    }
    if (!farmLoads.size) {
      if (sharedScans && !festivalDioramaColors[live.festival] &&
          ![...recentModels].some(m=>m.usesFullScans)) releaseFullMaterials();
      if (dioramaSun && !dioramaMeshes.size) {
        dioramaSun.dispose();
        dioramaSun = null;
      }
      if (sakuraTexture && currentSceneId !== 'garden') {
        sakuraTexture.then(tex=>gl.deleteTexture(tex),()=>{});
        sakuraTexture=null;
      }
    }
    // Match the former desktop backtracking window (one recent complete
    // model plus three programs). Wallpaper/idle retain no inactive links.
    const programLimit = keepProgram ? 4 : 0;
    while (retiredPrograms.size > programLimit) {
      const [scene,program] = retiredPrograms.entries().next().value;
      retiredPrograms.delete(scene);
      gl.deleteProgram(program);
    }
  }
  const dioramaCameras = new Map();
  function dioramaView(id) {
    const [yaw,pitch,zoom] = {
      study:[-0.048,0.203,1.109], pond:[.081,.298,.966], train:[-.146,.112,1.334], space:[0,.111,1.169],
      airship:[-.246,.151,.556], laundry:[-0.051,0.184,1.247], bamboo:[.086,.183,.815],
      desert:[-.117,.169,.876], nightferry:[-.047,.168,.844], greenhouse:[-.039,.135,1.063],
      hotspring:[-.128,.253,.872], deep:[.026,.134,.987], printshop:[-.034,.175,.975],
      karst:[-.044,.219,.948], projection:[-.249,.186,.951], weatherstation:[-.124,.159,.964],
      watermill:[.154,.214,.978], aurora:[.035,.055,.891], glowgrove:[.029,.084,.956],
      clocktower:[-.016,.134,1.086], glasshall:[-.009,.129,.974], kiteroof:[-.006,.157,.975],
    }[id];
    return {yaw,pitch,zoom};
  }
  function styleKey(style, scene=currentSceneId) { return scene+'/'+style; }
  function currentModel() {
    if (!modelStyle) return null;
    const key = styleKey(modelStyle);
    return farmModels.get(key) || (suspendedView?.key === key ? suspendedView : null);
  }

  // Keep the composited last frame and camera, not the offscreen render
  // targets. Let a quick alt-tab return without a mesh upload.
  function scheduleReclaim() {
    clearTimeout(reclaimTimer);
    if (initialized && (paused || !enabled)) reclaimTimer = setTimeout(parkScene, 8000);
  }
  function parkScene() {
    if (enabled && !paused || !initialized || gl.isContextLost()) return;
    if (preparing || farmLoads.size) return scheduleReclaim();
    const selected = currentModel();
    if (selected && selected !== suspendedView) {
      suspendedView = { key:styleKey(modelStyle), scene:currentSceneId,
        diorama:selected.diorama, triangles:selected.triangles, cloudSea:!!selected.cloudSea };
    }
    for (const model of recentModels) {
      if (model === selected && model.diorama) {
        // Retain just this linked shader to avoid a driver compile on wake.
        retiredPrograms.set(model.scene,model.program);
        model.program = null;
      }
      model.dispose();
    }
    farmModels.clear();
    recentModels.clear();
    dioramaMeshes.clear();
    releaseFullMaterials();
    dioramaSun?.dispose();
    dioramaSun=null;
    sakuraTexture?.then(tex=>gl.deleteTexture(tex),()=>{});
    sakuraTexture=null;
    if (fbo) {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(colorTex);
      gl.deleteTexture(metaTex);
      gl.deleteRenderbuffer(depthRb);
      fbo=colorTex=metaTex=depthRb=null;
    }
    for (const [key,entry] of Object.entries(sceneCache)) {
      if (entry.cuboidBatch === cuboidBatch) continue;
      releaseSceneBatch(entry);
      delete sceneCache[key];
    }
    for (const tex of petAtlasFestCache.values()) gl.deleteTexture(tex);
    petAtlasFestCache.clear();
    gl.flush();
  }

  function wakeScene(view) {
    if (view.loading) return;
    view.loading = true;
    window.Farm3D.loadCourtyard(modelStyle).catch(error=>{
      console.warn('恢复场景模型失败',error);
    }).finally(()=>{
      if (suspendedView !== view) return;
      suspendedView = null;
      if (enabled && view.key === styleKey(modelStyle)) {
        notifyStats();
        if (paused && !document.hidden) renderFrame(performance.now());
      }
      if (paused || !enabled) scheduleReclaim();
    });
  }
  function isCourtyard() { return !!currentModel(); }
  function renderMode() { return isCourtyard() ? modelStyle : cfg.mode; }
  const photoCamera = { cam: 'persp', yaw: -.38, pitch: .36, zoom: 1.05 };
  const streetView = { yaw:-.348, pitch:.354, zoom:.99 };
  const gardenView = {yaw:-.064,pitch:.607,zoom:.971};
  const gardenCamera = {cam:'persp',...gardenView};
  const cabinView = {yaw:-.26,pitch:.416,zoom:.998};
  const cabinCamera = {cam:'persp',...cabinView};
  const seaView = {yaw:-.258,pitch:.426,zoom:.971};
  const seaCamera = {cam:'persp',...seaView};
  const campView = {yaw:-.279,pitch:.467,zoom:1.01};
  const campCamera = {cam:'persp',...campView};
  const townCamera = { cam:'persp', ...streetView };
  function camera() {
    if (currentModel()?.diorama) {
      if (!dioramaCameras.has(currentSceneId))
        dioramaCameras.set(currentSceneId,{cam:'persp',...dioramaView(currentSceneId)});
      return dioramaCameras.get(currentSceneId);
    }
    if (currentSceneId==='town' && isCourtyard()) return townCamera;
    if (currentSceneId==='garden' && isCourtyard()) return gardenCamera;
    if (currentSceneId==='cabin' && isCourtyard()) return cabinCamera;
    if (currentSceneId==='sea' && isCourtyard()) return seaCamera;
    if (currentSceneId==='camp' && isCourtyard()) return campCamera;
    return renderMode()==='photo' ? photoCamera : cfg;
  }
  function releaseBackgrounds(except) {
    for (const model of farmModels.values()) if (model!==except) model.releaseBackdrop();
  }
  // The rear wall and its props share a culling pivot at z=-16 m.
  function cabinBackVisible() { return -16*Math.cos(cameraYaw())<=10.5; }
  function cameraYaw() {
    const pose = camera();
    return pose.yaw + (isCourtyard() && !currentModel().diorama && pose.cam !== 'front' ? .21 : 0);
  }
  // 仅在用户尚未手选画质时，为精细模型开启原生精度。
  const qualityOverrides = {};
  function syncQualityDefaults() {
    const fine = detailedScenes.has(currentSceneId) && renderMode() !== 'splat';
    Object.assign(cfg, { res: fine ? 0 : 240, outline: !fine, dither: !fine }, qualityOverrides);
  }

  const live = {
    clock: 15,
    season: 0,
    fireOn: true,
    rainOn: false,
    rainStrength: .65,
    snowOn: false,
    chimeOn: true,
    beaconOn: true, shore:null, cabin:null, garden:null,
    armOn: true, armPhase: 0, orbit: 2, orbitStart: 0,
    trainOn: true,
    fanOn: true,
    clockOn: true,
    roof:null, hall:null, loft:null, glade:null, polar:null, mill:null, alpine:null, cinema:null, grotto:null, letterpress:null, abyss:null, wharf:null, onsen:null, caravan:null, windTime:0,
    trainT: 0,
    trainScroll: 0,
    airshipScroll: 0,
    cafeOn: true,
    bakeryOn: true,
    pets: [],         // 来自主程序的实时宠物列表 [{ spr, frame, x, y, facing, scale, hopY, active }]
    decors: [],       // 来自主程序的实时场景小摆件 [{ uid, id, x, y, lit }]
    festival: 'none', // 当前场景生效的节日装扮（如 'spring'）
    clickRing: null,  // { wx, wz, t }
  };

  let enabled = false;
  let initialized = false;
  let canvas = null;
  let gl = null;
  let paused = document.hidden || window.__desktopMinimized === true;
  let lastT = 0;
  let animTime = 0;
  let onStatsCallback = null;
  let onGroundClickCallback = null;
  let lastVP = null;

  // GL 资源（多场景缓存：farm / town 各自缓存 GPU 批次，切换零卡顿）
  let atlasCanvas = null, actx = null, atlasTex = null;
  let petAtlasTex = null, petBaseAtlasCanvas = null, petAtlasSlots = [], petSpriteMap = new Map();
  const petAtlasFestCache = new Map();
  let cuboids = [];
  let customTris = []; // 斜面多面体三角面（用于自然尖顶/棱面 3D 像素山脉与远坡松树）
  let cuboidBatch = null, festivalBatch = null;
  let splatBatch = null;
  const sceneCache = {};
  let cuboidProg = null, splatProg = null, postProg = null, weatherProg = null, petProg = null, shadowProg = null, beamProg = null;
  let castShadowProg = null;
  let cuboidVSObj = null, shaderSrcs = null;
  const cuboidProgCache = new Map();
  let emptyVao = null, weatherVao = null, rainVao = null, beamVao = null, weatherCount = 0;
  let petVao = null, petVbo = null, shadowVao = null, shadowVbo = null;
  let fbo = null, colorTex = null, metaTex = null, depthRb = null;
  let fbW = 0, fbH = 0;

  const ATLAS_SIZE = 256;
  const TILE = 16;
  const TILE_WORLD = 1.35;

  /* ==================== 1. 建筑与地形像素图集 ==================== */
  // 小院和街角共用图集最后 23 格，避免影响其他场景共用的木板、叶片和山石。
  const farmSwatches = {
    grassTop: ['#628b5d'], dirt: ['#ac8860', '#b48f68'],
    wood: ['#be8354', '#c88d5b'], darkWood: ['#704333', '#804f38'],
    plaster: ['#f5e3bf', '#eddab4'], stone: ['#968d80', '#a5988b'],
    paleStone: ['#b7a990'], slate: ['#68616a'], roof: ['#a94b3c'],
    tileLight: ['#b75842'], ridge: ['#913d36'], wellRoof: ['#4a6376'],
    blueTile: ['#627f90'], leaf: ['#538146', '#5d8948'], newLeaf: ['#6b9151', '#769957'],
    deepLeaf: ['#38664a'], mtnFar: ['#82a6ac'], mtnMid: ['#628e79'],
    mtnNear: ['#507958'], pine: ['#355f52'], brass: ['#e9ae5b'],
    shutter: ['#447876'], straw: ['#c89240', '#d7a44c'],
  };
  const farmTiles = Object.fromEntries(Object.keys(farmSwatches).map((name, i) =>
    [name, [(i + 9) % 16, 14 + Math.floor((i + 9) / 16)]]));

  function buildAtlas() {
    atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = ATLAS_SIZE;
    atlasCanvas.height = ATLAS_SIZE;
    actx = atlasCanvas.getContext('2d');
    actx.imageSmoothingEnabled = false;

    const px = (tx, ty, x, y, color, w = 1, h = 1) => {
      actx.fillStyle = color;
      actx.fillRect(tx * TILE + x, ty * TILE + y, w, h);
    };
    const fill = (tx, ty, color) => px(tx, ty, 0, 0, color, TILE, TILE);
    const drawWood = (tx, ty, base, hi, seam, knot) => {
      fill(tx, ty, base);
      for (let r = 0; r < 4; r++) {
        const y = r * 4;
        px(tx, ty, 0, y, hi, 16, 1);
        px(tx, ty, 0, y + 3, seam, 16, 1);
        const vx = (r * 7 + 3) % 14 + 1;
        px(tx, ty, vx, y, seam, 1, 4);
        px(tx, ty, (vx + 5) % 13 + 1, y + 1, knot, 3, 1);
        px(tx, ty, (vx + 10) % 14 + 1, y + 2, hi, 2, 1);
      }
    };
    const drawTiles = (tx, ty, lit, base, dark) => {
      fill(tx, ty, base);
      for (let r = 0; r < 4; r++) {
        const y = r * 4, off = (r % 2) * 2;
        px(tx, ty, 0, y, lit, 16, 1);
        px(tx, ty, 0, y + 3, dark, 16, 1);
        for (let x = 0; x < 16; x += 4) {
          const sx = (x + off) % 16;
          px(tx, ty, sx, y + 1, dark, 1, 2);
          px(tx, ty, (sx + 1) % 16, y, lit, 2, 1);
          px(tx, ty, (sx + 2) % 16, y + 2, dark, 1, 1);
        }
      }
    };

    // Row 0
    drawWood(0, 0, HEX.wood, HEX.woodLit, HEX.woodShade, HEX.woodMid);         // 0,0 木板墙
    drawTiles(1, 0, HEX.roofLit, HEX.roof, HEX.roofDark);                      // 1,0 红瓦
    (function (tx, ty) {                                                       // 2,0 屋脊
      fill(tx, ty, HEX.roofDark);
      px(tx, ty, 0, 0, HEX.roofLit, 16, 2); px(tx, ty, 0, 14, HEX.roofDeep, 16, 2);
      for (let x = 0; x < 16; x += 4) { px(tx, ty, x, 2, HEX.roofDeep, 1, 12); px(tx, ty, x + 1, 3, HEX.roof, 2, 9); }
    })(2, 0);
    drawWood(3, 0, HEX.woodShade, HEX.woodMid, HEX.woodDark, HEX.woodInk);     // 3,0 深木梁
    (function (tx, ty) {                                                       // 4,0 木踏板
      fill(tx, ty, HEX.woodMid);
      px(tx, ty, 0, 0, HEX.woodTop, 16, 2); px(tx, ty, 0, 14, HEX.woodDark, 16, 2);
      for (let x = 2; x < 16; x += 5) px(tx, ty, x, 2, HEX.woodDark, 1, 12);
    })(4, 0);
    (function (tx, ty) {                                                       // 5,0 草地顶面
      fill(tx, ty, HEX.grass);
      for (const [x, y, c] of [
        [1,2,HEX.grassLit],[4,1,HEX.grassBright],[8,3,HEX.grassShade],[12,2,HEX.grassLit],
        [2,6,HEX.grassShade],[6,5,HEX.grassLit],[10,7,HEX.grassBright],[14,6,HEX.grassShade],
        [1,10,HEX.grassBright],[5,11,HEX.grassShade],[9,10,HEX.grassLit],[13,12,HEX.grassBright],
        [3,14,HEX.grassLit],[7,13,HEX.grassShade],[11,15,HEX.grassLit],[15,10,HEX.grassShade],
      ]) px(tx, ty, x, y, c, 2, 1);
    })(5, 0);
    (function (tx, ty) {                                                       // 6,0 草剖面
      fill(tx, ty, HEX.dirtDark); px(tx, ty, 0, 12, HEX.soilEdge, 16, 4);
      for (let x = 0; x < 16; x++) {
        const h = 3 + ((x * 5 + 2) % 3);
        px(tx, ty, x, 0, HEX.grassLit, 1, 1); px(tx, ty, x, 1, HEX.grass, 1, h - 1); px(tx, ty, x, h, HEX.grassShade, 1, 1);
      }
      px(tx, ty, 3, 8, HEX.dirt, 2, 2); px(tx, ty, 10, 7, HEX.soilEdge, 3, 2);
      px(tx, ty, 6, 11, HEX.dirt, 2, 1); px(tx, ty, 13, 10, HEX.dirt, 2, 2);
    })(6, 0);
    (function (tx, ty) {                                                       // 7,0 黄土路
      fill(tx, ty, HEX.dirt);
      for (let i = 0; i < 18; i++) px(tx, ty, (i * 7 + 3) % 14, (i * 5 + 1) % 14, i % 3 === 0 ? HEX.dirtLit : HEX.dirtDark, 2, 1);
    })(7, 0);
    (function (tx, ty) {                                                       // 8,0 深室内
      fill(tx, ty, HEX.ink); for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y, '#25263a', 16, 1);
    })(8, 0);
    (function (tx, ty) {                                                       // 9,0 狗垫
      fill(tx, ty, HEX.cushion);
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y, HEX.cushionStripe, 16, 1);
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, HEX.cushionStripe, 1, 16);
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) px(tx, ty, x, y, HEX.cream, 1, 1);
    })(9, 0);
    (function (tx, ty) {                                                       // 10,0 砌石
      fill(tx, ty, HEX.stone);
      for (let r = 0; r < 4; r++) {
        const y = r * 4, off = (r % 2) * 4;
        px(tx, ty, 0, y, HEX.stoneLit, 16, 1); px(tx, ty, 0, y + 3, HEX.stoneDark, 16, 1);
        for (let x = 0; x < 16; x += 8) {
          px(tx, ty, (x + off) % 16, y, HEX.stoneDark, 1, 4);
          px(tx, ty, (x + off + 2) % 16, y + 1, HEX.stoneShade, 4, 2);
        }
      }
    })(10, 0);
    (function (tx, ty) {                                                       // 11,0 骨头木牌
      fill(tx, ty, HEX.woodDark); px(tx, ty, 1, 1, HEX.woodMid, 14, 14); px(tx, ty, 2, 2, HEX.wood, 12, 12);
      px(tx, ty, 3, 5, HEX.bone, 2, 2); px(tx, ty, 3, 9, HEX.bone, 2, 2);
      px(tx, ty, 11, 5, HEX.bone, 2, 2); px(tx, ty, 11, 9, HEX.bone, 2, 2);
      px(tx, ty, 4, 6, HEX.bone, 8, 4); px(tx, ty, 5, 9, HEX.boneShade, 6, 1);
    })(11, 0);
    (function (tx, ty) {                                                       // 12,0 青瓷狗碗
      fill(tx, ty, HEX.bowl); px(tx, ty, 0, 0, HEX.bowlLit, 16, 3); px(tx, ty, 0, 12, HEX.bowlDark, 16, 4); px(tx, ty, 3, 5, HEX.cream, 3, 2);
    })(12, 0);
    (function (tx, ty) {                                                       // 13,0 狗粮
      fill(tx, ty, HEX.woodDark);
      for (let y = 1; y < 15; y += 3) for (let x = 1; x < 15; x += 3) px(tx, ty, x, y, (x + y) % 2 ? HEX.kibble : HEX.woodMid, 2, 2);
    })(13, 0);
    (function (tx, ty) {                                                       // 14,0 提灯玻璃
      fill(tx, ty, HEX.lanternGlow);
      px(tx, ty, 0, 0, HEX.lanternMetal, 16, 2); px(tx, ty, 0, 14, HEX.lanternMetal, 16, 2);
      px(tx, ty, 0, 0, HEX.lanternMetal, 2, 16); px(tx, ty, 14, 0, HEX.lanternMetal, 2, 16);
      px(tx, ty, 5, 5, '#fff9d6', 6, 6);
    })(14, 0);
    (function (tx, ty) {                                                       // 15,0 深铁件
      fill(tx, ty, HEX.lanternMetal); px(tx, ty, 0, 0, '#566c86', 16, 3); px(tx, ty, 0, 13, HEX.ink, 16, 3);
    })(15, 0);

    // Row 1
    (function (tx, ty) {                                                       // 0,1 小狗毛
      fill(tx, ty, HEX.dogFur); px(tx, ty, 2, 3, HEX.dogLit, 3, 2); px(tx, ty, 9, 2, HEX.dogLit, 4, 2); px(tx, ty, 5, 9, HEX.dogShade, 3, 2);
    })(0, 1);
    (function (tx, ty) {                                                       // 1,1 小狗脸
      fill(tx, ty, HEX.dogFur); px(tx, ty, 0, 0, HEX.dogLit, 16, 3);
      px(tx, ty, 2, 9, HEX.dogCream, 12, 7); px(tx, ty, 4, 7, HEX.dogCream, 8, 3);
      px(tx, ty, 3, 6, HEX.ink, 2, 2); px(tx, ty, 3, 6, '#ffffff', 1, 1);
      px(tx, ty, 11, 6, HEX.ink, 2, 2); px(tx, ty, 11, 6, '#ffffff', 1, 1);
      px(tx, ty, 7, 12, '#e58796', 2, 2);
    })(1, 1);
    (function (tx, ty) { fill(tx, ty, HEX.dogCream); px(tx, ty, 0, 12, '#dfd0b4', 16, 4); })(2, 1);
    (function (tx, ty) { fill(tx, ty, HEX.dogCollar); px(tx, ty, 6, 4, '#ffcd75', 4, 8); })(3, 1);
    (function (tx, ty) { fill(tx, ty, HEX.bone); px(tx, ty, 0, 12, HEX.boneShade, 16, 4); })(4, 1);
    (function (tx, ty) { fill(tx, ty, HEX.flowerY); px(tx, ty, 5, 5, '#ef7d57', 6, 6); })(5, 1);
    (function (tx, ty) { fill(tx, ty, HEX.flowerP); px(tx, ty, 5, 5, HEX.flowerY, 6, 6); })(6, 1);
    (function (tx, ty) {                                                       // 7,1 农舍白墙
      fill(tx, ty, HEX.plaster); px(tx, ty, 0, 0, HEX.plasterLit, 16, 2); px(tx, ty, 0, 14, HEX.plasterShade, 16, 2);
      px(tx, ty, 3, 5, HEX.plasterLit, 4, 2); px(tx, ty, 10, 9, HEX.plasterShade, 3, 2);
    })(7, 1);
    (function (tx, ty) {                                                       // 8,1 窗格
      fill(tx, ty, HEX.winDay); px(tx, ty, 2, 2, HEX.winDayLit, 5, 5); px(tx, ty, 9, 2, HEX.winDayLit, 4, 4);
      px(tx, ty, 0, 0, HEX.winFrame, 16, 2); px(tx, ty, 0, 14, HEX.winFrame, 16, 2);
      px(tx, ty, 0, 0, HEX.winFrame, 2, 16); px(tx, ty, 14, 0, HEX.winFrame, 2, 16);
      px(tx, ty, 7, 0, HEX.winFrame, 2, 16); px(tx, ty, 0, 7, HEX.winFrame, 16, 2);
    })(8, 1);
    (function (tx, ty) {                                                       // 9,1 木门
      fill(tx, ty, HEX.woodMid);
      px(tx, ty, 0, 0, HEX.woodDark, 16, 1); px(tx, ty, 0, 0, HEX.woodDark, 1, 16); px(tx, ty, 15, 0, HEX.woodDark, 1, 16);
      px(tx, ty, 5, 1, HEX.woodDark, 1, 15); px(tx, ty, 10, 1, HEX.woodDark, 1, 15);
      px(tx, ty, 2, 4, HEX.woodLit, 2, 8); px(tx, ty, 7, 4, HEX.woodLit, 2, 8); px(tx, ty, 12, 8, '#ffcd75', 2, 2);
    })(9, 1);
    (function (tx, ty) {                                                       // 10,1 红砖烟囱
      fill(tx, ty, HEX.chimney);
      for (let r = 0; r < 4; r++) {
        const y = r * 4, off = (r % 2) * 4;
        px(tx, ty, 0, y + 3, HEX.chimneyDark, 16, 1);
        px(tx, ty, off, y, HEX.chimneyDark, 1, 4); px(tx, ty, (off + 8) % 16, y, HEX.chimneyDark, 1, 4);
        px(tx, ty, (off + 2) % 16, y + 1, HEX.chimneyLit, 4, 1);
      }
    })(10, 1);
    drawTiles(11, 1, HEX.wellRoofLit, HEX.wellRoof, HEX.wellRoofDark);         // 11,1 水井石板顶
    (function (tx, ty) {                                                       // 12,1 橡树叶冠
      fill(tx, ty, HEX.leaf);
      for (const [x, y, c] of [
        [1,1,HEX.leafLit],[5,2,HEX.leafBright],[10,1,HEX.leafLit],[13,4,HEX.leafDark],
        [2,6,HEX.leafDark],[6,5,HEX.leafLit],[11,7,HEX.leafBright],[3,10,HEX.leafBright],
        [8,11,HEX.leafDark],[12,12,HEX.leafLit],[1,14,HEX.leafDark],[6,13,HEX.leafBright],
      ]) px(tx, ty, x, y, c, 3, 2);
    })(12, 1);
    (function (tx, ty) {                                                       // 13,1 井水/水洼
      fill(tx, ty, HEX.water); px(tx, ty, 2, 3, HEX.waterLit, 5, 2); px(tx, ty, 9, 9, HEX.waterLit, 4, 2); px(tx, ty, 4, 12, HEX.waterDark, 6, 2);
    })(13, 1);
    (function (tx, ty) {                                                       // 14,1 草垛
      fill(tx, ty, HEX.hay);
      for (let y = 0; y < 16; y += 2) { px(tx, ty, (y * 3) % 12, y, HEX.hayLit, 4, 1); px(tx, ty, (y * 5 + 4) % 13, y + 1, HEX.hayDark, 3, 1); }
    })(14, 1);
    (function (tx, ty) {                                                       // 15,1 篝火火焰
      fill(tx, ty, HEX.fireOut); px(tx, ty, 2, 3, HEX.fireMid, 12, 11); px(tx, ty, 5, 6, HEX.fireCore, 6, 8);
    })(15, 1);

    // Row 2
    (function (tx, ty) {                                                       // 2,2 橘猫脸
      fill(tx, ty, HEX.catFur); px(tx, ty, 6, 0, HEX.catStripe, 4, 3);
      px(tx, ty, 3, 6, HEX.ink, 2, 3); px(tx, ty, 3, 6, '#ffffff', 1, 1);
      px(tx, ty, 11, 6, HEX.ink, 2, 3); px(tx, ty, 11, 6, '#ffffff', 1, 1);
      px(tx, ty, 7, 10, '#f4a4b8', 2, 2);
    })(2, 2);
    (function (tx, ty) { fill(tx, ty, '#a7f070'); px(tx, ty, 0, 0, '#d8ffb0', 16, 3); px(tx, ty, 0, 13, '#63b363', 16, 3); })(3, 2);
    (function (tx, ty) { fill(tx, ty, '#e8edf2'); px(tx, ty, 0, 12, '#c0ccd8', 16, 4); })(4, 2);
    (function (tx, ty) {                                                       // 5,2 柴火断面
      fill(tx, ty, HEX.woodDark);
      for (let y = 1; y < 14; y += 5) for (let x = 1; x < 14; x += 5) {
        px(tx, ty, x, y, HEX.woodTop, 4, 4); px(tx, ty, x + 1, y + 1, HEX.woodMid, 2, 2);
      }
    })(5, 2);
    (function (tx, ty) {                                                       // 6,2 小鸡身
      fill(tx, ty, HEX.chickWhite); px(tx, ty, 0, 12, '#dcd6c8', 16, 4);
      px(tx, ty, 3, 5, HEX.ink, 2, 2); px(tx, ty, 11, 5, HEX.ink, 2, 2);
    })(6, 2);
    (function (tx, ty) { fill(tx, ty, HEX.chickComb); px(tx, ty, 0, 10, HEX.chickBeak, 16, 6); })(7, 2);
    // 远/中/近三层像素山脉纹理 + 远山小松树纹理（Row 2: 8..11）
    const drawMtn = (tx, ty, lit, base, shade) => {
      fill(tx, ty, base);
      px(tx, ty, 0, 0, lit, 16, 2);
      px(tx, ty, 0, 14, shade, 16, 2);
      for (let i = 0; i < 12; i++) {
        px(tx, ty, (i * 5 + 1) % 13, (i * 3 + 2) % 12, i % 2 ? lit : shade, 3, 2);
      }
    };
    drawMtn(8, 2, HEX.mtnFarLit, HEX.mtnFar, HEX.mtnFarShade);   // 8,2 远山雾青
    drawMtn(9, 2, HEX.mtnMidLit, HEX.mtnMid, HEX.mtnMidShade);   // 9,2 中山青绿
    drawMtn(10, 2, HEX.mtnNearLit, HEX.mtnNear, HEX.mtnNearShade); // 10,2 近林深绿
    drawMtn(11, 2, HEX.pineLit, HEX.pineMid, HEX.pineDark);      // 11,2 山坡松针

    // 小镇街角。路面和人行道贴图保持低对比度，以免远景出现密集的明暗格纹。
    fill(0, 3, '#556577');
    fill(1, 3, '#afaaa0');
    for (let y = 0; y < 16; y += 8) {
      px(1, 3, 0, y, '#a39f98', 16, 1);
      px(1, 3, y, y, '#a39f98', 1, 8);
    }
    (function (tx, ty) {                                                       // 2,3 城市街角底座切面（石沿+混凝土+深岩基）
      fill(tx, ty, '#4f5d70');
      px(tx, ty, 0, 0, '#cbd4d8', 16, 2);
      px(tx, ty, 0, 2, '#97b3c4', 16, 2);
      px(tx, ty, 0, 11, '#31394a', 16, 5);
      for (let x = 2; x < 15; x += 6) px(tx, ty, x, 5, '#627187', 3, 2);
      for (let x = 4; x < 15; x += 7) px(tx, ty, x, 9, '#3d4759', 4, 2);
    })(2, 3);
    fill(3, 3, '#245452'); // 咖啡馆门框
    fill(4, 3, '#437c75'); // 绿篷布
    fill(5, 3, '#214b47');
    // 16 像素宽的字标，四个字母各占三列。
    const cafe = ['111011101110111','100010101000100','100011101100110','100010101000100','111010101000111'];
    cafe.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        if (line[x] === '1') px(5, 3, x, 1 + y * 3, '#fff1c8', 1, 3);
      }
    });
    fill(6, 3, '#ebc689'); // 面包房墙面
    fill(7, 3, '#ad5040'); // 红篷布
    fill(8, 3, '#944b38');
    fill(9, 3, '#46637a'); // 橱窗。框和横撑由立体构件绘制。
    px(9, 3, 0, 0, '#6a8b9b', 16, 5);
    for (let y = 0; y < 10; y++) px(9, 3, 11-y, y, '#83a4b1', 2, 1);
    (function (tx, ty) {                                                       // 10,3 咖啡馆青灰屋顶
      fill(tx, ty, '#3c6b6a'); px(tx, ty, 0, 0, '#508b8b', 16, 2); px(tx, ty, 0, 14, '#274848', 16, 2);
      for (let y = 4; y < 14; y += 4) px(tx, ty, 0, y, '#305756', 16, 1);
    })(10, 3);
    fill(11, 3, '#406d69'); // 铜绿金属屋面
    fill(12, 3, '#b53d43'); // 邮筒搪瓷
    (function (tx, ty) {                                                       // 13,3 远景楼房中层（蓝灰墙 + 夜晚暖亮小窗）
      fill(tx, ty, '#7e92a6');
      px(tx, ty, 0, 0, '#9eb2c4', 16, 2);
      for (let y = 3; y < 14; y += 4) for (let x = 2; x < 14; x += 4) {
        const lit = ((x * 3 + y * 5) % 7) < 3;
        px(tx, ty, x, y, lit ? '#5498d8' : '#56687c', 2, 2);
      }
    })(13, 3);
    (function (tx, ty) {                                                       // 14,3 远景楼房远层（淡雾蓝灰）
      fill(tx, ty, '#9eb2c4');
      px(tx, ty, 0, 0, '#bccdd9', 16, 2);
      for (let y = 4; y < 14; y += 5) for (let x = 2; x < 14; x += 5) {
        const lit = ((x * 5 + y * 3) % 7) < 3;
        px(tx, ty, x, y, lit ? '#6ba6dc' : '#76899d', 2, 2);
      }
    })(14, 3);
    (function (tx, ty) {                                                       // 15,3 铁道枕木与钢轨
      fill(tx, ty, '#7c7770');
      for (let x = 1; x < 16; x += 4) px(tx, ty, x, 1, '#3b3338', 2, 14);
      px(tx, ty, 0, 3, '#c9d3d9', 16, 2);
      px(tx, ty, 0, 11, '#c9d3d9', 16, 2);
    })(15, 3);

    // Row 4: 电车、菜单黑板、雨水槽、玻璃雨棚、时钟、单车、斑马虚线、井盖、小鸟
    (function (tx, ty) {                                                       // 0,4 末班电车车厢（奶油+青绿腰线+亮窗）
      fill(tx, ty, '#efe6d2');
      px(tx, ty, 0, 0, '#c6ccd1', 16, 2);
      px(tx, ty, 0, 10, '#3f8b93', 16, 4);
      px(tx, ty, 0, 14, '#2c3242', 16, 2);
      for (let x = 2; x < 14; x += 4) px(tx, ty, x, 4, '#6aaee0', 3, 5);
    })(0, 4);
    (function (tx, ty) {                                                       // 1,4 咖啡馆黑板菜单
      fill(tx, ty, '#7a4a32'); px(tx, ty, 2, 2, '#283040', 12, 12);
      px(tx, ty, 4, 4, '#f2e8cf', 8, 1); px(tx, ty, 4, 7, '#ffcd75', 6, 1); px(tx, ty, 4, 10, '#f2e8cf', 7, 1);
    })(1, 4);
    (function (tx, ty) {                                                       // 2,4 路边排水沟/铁箅子
      fill(tx, ty, '#2d374c'); px(tx, ty, 0, 0, '#5c7189', 16, 2); px(tx, ty, 0, 14, '#5c7189', 16, 2);
      for (let x = 2; x < 15; x += 3) px(tx, ty, x, 3, '#4c5e78', 1, 10);
    })(2, 4);
    fill(3, 4, '#69899e'); // 站亭弧形顶
    (function (tx, ty) {                                                       // 4,4 复古街角时钟
      fill(tx, ty, '#333c57'); px(tx, ty, 2, 2, '#f4efe0', 12, 12);
      px(tx, ty, 7, 4, '#1a1c2c', 2, 5); px(tx, ty, 7, 7, '#b13e53', 5, 2);
    })(4, 4);
    (function (tx, ty) {                                                       // 5,4 复古蓝绿单车/铁件
      fill(tx, ty, '#508384'); px(tx, ty, 0, 0, '#72a7a8', 16, 3); px(tx, ty, 0, 13, '#334d54', 16, 3);
    })(5, 4);
    fill(6, 4, '#bcb9ac'); // 路面标线
    fill(7, 4, '#3c495a'); // 铸铁
    (function (tx, ty) {                                                       // 8,4 雨棚小蓝鸟
      fill(tx, ty, '#658eae'); px(tx, ty, 4, 4, '#d9e8f5', 8, 6); px(tx, ty, 6, 6, '#1a1c2c', 2, 2);
    })(8, 4);

    // ==================== Row 5: 森林营地 & 海边灯塔 专用像素材质 ====================
    fill(0, 5, '#b45544'); // 陶红帆布
    fill(1, 5, '#bb925d'); // 卡其帆布
    fill(2, 5, '#302630'); // 帐篷入口内壁
    (function (tx, ty) {                                                       // 3,5 森林深绿松针
      fill(tx, ty, '#2e644b');
      for (let y = 0; y < 16; y += 4) {
        px(tx, ty, 0, y, '#43815e', 16, 2);
        px(tx, ty, 0, y + 3, '#1f4938', 16, 1);
        for (let x = (y % 8 === 0 ? 1 : 3); x < 15; x += 4) px(tx, ty, x, y + 1, '#589b6f', 2, 1);
      }
    })(3, 5);
    fill(4, 5, '#316e76'); // 营地溪水
    px(4, 5, 2, 4, '#44858a', 5, 1);
    px(4, 5, 10, 13, '#397e82', 4, 1);
    (function (tx, ty) {                                                       // 5,5 金色沙滩顶面
      fill(tx, ty, '#e8d19c');
      for (const [x, y, c] of [
        [2,2,'#f4e3b6'],[7,4,'#d6ba80'],[12,3,'#f4e3b6'],[4,8,'#d6ba80'],
        [10,7,'#f4e3b6'],[14,10,'#d6ba80'],[3,13,'#f4e3b6'],[9,12,'#d6ba80'],[13,14,'#f4e3b6'],
      ]) px(tx, ty, x, y, c, 2, 1);
    })(5, 5);
    (function (tx, ty) {                                                       // 6,5 沙滩箱庭剖面
      fill(tx, ty, '#c9a66b');
      px(tx, ty, 0, 0, '#f0dca8', 16, 2); px(tx, ty, 0, 2, '#e0c58a', 16, 3);
      px(tx, ty, 0, 10, '#6a5b4e', 16, 6);
      for (let x = 2; x < 15; x += 5) px(tx, ty, x, 7, '#a88450', 3, 2);
      for (let x = 1; x < 15; x += 6) px(tx, ty, x, 12, '#4d4642', 4, 2);
    })(6, 5);
    (function (tx, ty) {                                                       // 7,5 深邃蔚蓝大海
      fill(tx, ty, '#327496');
      for (let y = 2; y < 16; y += 5) {
        const off = (y * 3) % 10;
        px(tx, ty, off, y, '#4a93b5', 5, 1);
        px(tx, ty, (off + 7) % 12, y + 2, '#245878', 4, 1);
      }
      px(tx, ty, 3, 6, '#9ed7e6', 3, 1); px(tx, ty, 10, 12, '#9ed7e6', 3, 1);
    })(7, 5);
    (function (tx, ty) {                                                       // 8,5 浅海碧波与白浪花
      fill(tx, ty, '#56a8ba');
      px(tx, ty, 0, 1, '#98dce3', 16, 2);
      px(tx, ty, 2, 6, '#e6f5f8', 6, 1); px(tx, ty, 9, 10, '#e6f5f8', 5, 1);
      px(tx, ty, 1, 13, '#3c8da1', 14, 2);
    })(8, 5);
    fill(9, 5, '#bb4145'); // 灯塔朱红条带
    (function (tx, ty) {                                                       // 10,5 灯塔纯白粉墙
      fill(tx, ty, '#edf1f4'); px(tx, ty, 0, 0, '#ffffff', 16, 2); px(tx, ty, 0, 14, '#cdd6dc', 16, 2);
      px(tx, ty, 4, 6, '#dce4ea', 3, 2); px(tx, ty, 11, 9, '#dce4ea', 3, 2);
    })(10, 5);
    (function (tx, ty) {                                                       // 11,5 椰树环纹树干
      fill(tx, ty, '#8d5e3c');
      for (let y = 0; y < 16; y += 4) {
        px(tx, ty, 0, y, '#aa764f', 16, 1); px(tx, ty, 0, y + 3, '#633e25', 16, 1);
      }
    })(11, 5);
    (function (tx, ty) {                                                       // 12,5 热带椰叶
      fill(tx, ty, '#3f8f4d');
      for (let x = 0; x < 16; x += 4) {
        px(tx, ty, x, 0, '#5eb261', 2, 16); px(tx, ty, x + 3, 0, '#296336', 1, 16);
      }
      px(tx, ty, 0, 7, '#76c76e', 16, 2);
    })(12, 5);
    fill(13,5,'#cb6048'); // 伞布的白色分片由几何面绘制
    (function (tx, ty) {                                                       // 14,5 海蓝白条沙滩垫
      fill(tx, ty, '#4a8e9c');
      for (let y = 2; y < 15; y += 4) px(tx, ty, 0, y, '#f0e4cc', 16, 2);
      px(tx, ty, 0, 0, '#d8c5a2', 16, 1); px(tx, ty, 0, 15, '#d8c5a2', 16, 1);
    })(14, 5);
    (function (tx, ty) {                                                       // 15,5 海边蓝绿小渔船
      fill(tx, ty, '#4b8fa8');
      px(tx, ty, 0, 0, '#7ab8cc', 16, 3); px(tx, ty, 0, 11, '#2f5d70', 16, 5);
      px(tx, ty, 0, 7, '#e8dcc4', 16, 2);
    })(15, 5);

    // ==================== Row 6: 雪山木屋 室内专用像素材质 ====================
    (function (tx, ty) {                                                       // 0,6 木屋原木横板墙（柔和低噪暖杉木）
      fill(tx, ty, '#8b6040');
      for (let r = 0; r < 4; r++) {
        const y = r * 4;
        px(tx, ty, 0, y, '#9c6e4b', 16, 1);
        px(tx, ty, 0, y + 3, '#724d33', 16, 1);
      }
    })(0, 6);
    (function (tx, ty) {                                                       // 1,6 木屋暖棕拼花地板
      drawWood(tx, ty, '#a47650', '#b3835b', '#875e3d', '#946845');
    })(1, 6);
    (function (tx, ty) {                                                       // 2,6 木屋底座切面
      fill(tx, ty, '#4a3326');
      px(tx, ty, 0, 0, '#9e704a', 16, 2); px(tx, ty, 0, 2, '#6d4a34', 16, 3);
      px(tx, ty, 0, 11, '#2c1e18', 16, 5);
      for (let x = 2; x < 15; x += 6) px(tx, ty, x, 6, '#5e4130', 4, 2);
    })(2, 6);
    (function (tx, ty) {                                                       // 3,6 奶油菱纹编织地毯（低对比细织纹）
      fill(tx, ty, '#eadcc3');
      px(tx, ty, 0, 0, '#e0d0b5', 16, 1); px(tx, ty, 0, 8, '#e3d4ba', 16, 1);
      for (const [x, y] of [[3,3],[11,3],[7,7],[3,11],[11,11]]) {
        px(tx, ty, x, y, '#d5c1a3', 2, 1);
      }
    })(3, 6);
    (function (tx, ty) {                                                       // 4,6 酒红地毯镶边（低噪织锦红）
      fill(tx, ty, '#963b4b'); px(tx, ty, 0, 0, '#a64758', 16, 2); px(tx, ty, 0, 14, '#7d2f3e', 16, 2);
      for (let x = 2; x < 15; x += 4) px(tx, ty, x, 7, '#b55666', 2, 1);
    })(4, 6);
    (function (tx, ty) {                                                       // 5,6 暖砖红褶皱窗帘（柔和垂感布纹）
      fill(tx, ty, '#a95850');
      for (let x = 0; x < 16; x += 4) {
        px(tx, ty, x, 0, '#b8685f', 2, 16); px(tx, ty, x + 3, 0, '#8d4640', 1, 16);
      }
    })(5, 6);
    (function (tx, ty) {                                                       // 6,6 窗外蓝天白雪青松
      fill(tx, ty, '#62a4e2');
      px(tx, ty, 0, 11, '#eef4fa', 16, 5);
      // 两棵雪松剪影
      px(tx, ty, 4, 4, '#245944', 2, 8); px(tx, ty, 3, 6, '#245944', 4, 6); px(tx, ty, 2, 9, '#245944', 6, 3);
      px(tx, ty, 3, 6, '#eef4fa', 3, 1); px(tx, ty, 2, 9, '#eef4fa', 4, 1);
      px(tx, ty, 11, 5, '#2d6850', 2, 7); px(tx, ty, 10, 8, '#2d6850', 4, 4); px(tx, ty, 10, 8, '#eef4fa', 3, 1);
    })(6, 6);
    (function (tx, ty) {                                                       // 7,6 壁炉灰石砖（柔和细砌块）
      fill(tx, ty, '#959ba4');
      for (let r = 0; r < 4; r++) {
        const y = r * 4, off = (r % 2) * 4;
        px(tx, ty, 0, y, '#a4aab3', 16, 1); px(tx, ty, 0, y + 3, '#828892', 16, 1);
        for (let x = off; x < 16; x += 8) px(tx, ty, x, y, '#828892', 1, 4);
      }
    })(7, 6);
    (function (tx, ty) {                                                       // 8,6 满架彩色书柜
      fill(tx, ty, '#4c3325');
      for (let r = 0; r < 3; r++) {
        const y = r * 5 + 1;
        px(tx, ty, 1, y + 4, '#6e4b36', 14, 1);
        const cols = ['#b1464a', '#49828c', '#d4a657', '#e8dec8', '#56805a', '#7c5678'];
        for (let i = 0; i < 6; i++) px(tx, ty, 2 + i * 2, y + (i % 2), cols[(i + r * 2) % cols.length], 2, 4 - (i % 2));
      }
    })(8, 6);
    (function (tx, ty) {                                                       // 9,6 复古铸铁暖气片
      fill(tx, ty, '#626975');
      for (let x = 1; x < 15; x += 3) {
        px(tx, ty, x, 1, '#9ca4b0', 2, 14); px(tx, ty, x, 1, '#c0c8d4', 1, 13);
      }
      px(tx, ty, 0, 2, '#7b8391', 16, 2); px(tx, ty, 0, 12, '#7b8391', 16, 2);
    })(9, 6);
    (function (tx, ty) {                                                       // 10,6 老式胡桃木收音机
      fill(tx, ty, '#6d432b'); px(tx, ty, 1, 1, '#8c5a3c', 14, 14);
      px(tx, ty, 2, 3, '#4a2d1c', 7, 10);
      for (let y = 4; y < 13; y += 2) px(tx, ty, 3, y, '#c9a66b', 5, 1);
      px(tx, ty, 10, 4, '#242938', 4, 4); px(tx, ty, 11, 5, '#ffd982', 2, 2);
      px(tx, ty, 10, 10, '#e0b45a', 2, 2); px(tx, ty, 13, 10, '#e0b45a', 2, 2);
    })(10, 6);
    (function (tx, ty) {                                                       // 11,6 复古落地摆钟
      fill(tx, ty, '#462d1f'); px(tx, ty, 1, 1, '#66432e', 14, 14);
      px(tx, ty, 3, 2, '#f2e8cf', 10, 6); px(tx, ty, 7, 3, '#1a1c2c', 2, 3); px(tx, ty, 7, 5, '#b13e53', 4, 1);
      px(tx, ty, 4, 9, '#23202e', 8, 6); px(tx, ty, 7, 9, '#e0b45a', 2, 4); px(tx, ty, 6, 12, '#ffcd75', 4, 2);
    })(11, 6);
    (function (tx, ty) {                                                       // 12,6 装裱雪山风景画
      fill(tx, ty, '#7a5034'); px(tx, ty, 2, 2, '#6a90b5', 12, 12);
      px(tx, ty, 3, 7, '#dfe9f2', 4, 4); px(tx, ty, 6, 5, '#eef5fa', 5, 6);
      px(tx, ty, 2, 10, '#36634e', 12, 4); px(tx, ty, 10, 3, '#ffd982', 2, 2);
    })(12, 6);
    (function (tx, ty) {                                                       // 13,6 摇椅蓝绿软垫（细腻绒布）
      fill(tx, ty, '#4b8287'); px(tx, ty, 0, 0, '#5a9499', 16, 2); px(tx, ty, 0, 14, '#3e6e73', 16, 2);
      for (let x = 3; x < 15; x += 5) px(tx, ty, x, 5, '#558d92', 2, 5);
    })(13, 6);
    (function (tx, ty) {                                                       // 14,6 铸铁茶壶/黑铁件
      fill(tx, ty, '#2d3242'); px(tx, ty, 2, 2, '#4a5268', 5, 4); px(tx, ty, 0, 13, '#1a1d29', 16, 3);
    })(14, 6);
    (function (tx, ty) {                                                       // 15,6 针织青蓝围巾（柔和织纹）
      fill(tx, ty, '#4d8e96');
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y, '#5fa3ab', 16, 1);
      px(tx, ty, 0, 12, '#e6dac4', 16, 2);
    })(15, 6);

    // ==================== Row 7: 樱花庭院 & 海滩小道具 专用像素材质 ====================
    (function (tx, ty) {                                                       // 0,7 日式苔藓庭院草地
      fill(tx, ty, '#6e8c57');
      for (const [x, y, c] of [
        [2,2,'#82a367'],[8,3,'#5a7545'],[13,2,'#82a367'],[4,7,'#5a7545'],
        [10,8,'#82a367'],[2,12,'#82a367'],[7,13,'#5a7545'],[12,11,'#82a367'],
      ]) px(tx, ty, x, y, c, 2, 2);
    })(0, 7);
    (function (tx, ty) {                                                       // 1,7 日式庭院箱庭切面
      fill(tx, ty, '#5b4536');
      px(tx, ty, 0, 0, '#82a367', 16, 2); px(tx, ty, 0, 2, '#627e4d', 16, 2);
      px(tx, ty, 0, 11, '#3d3c42', 16, 5);
      for (let x = 2; x < 15; x += 5) px(tx, ty, x, 6, '#755a45', 3, 2);
    })(1, 7);
    (function (tx, ty) {                                                       // 2,7 枯山水耙纹白砂
      fill(tx, ty, '#d6c8b0');
      for (let y = 0; y < 16; y += 4) {
        px(tx, ty, 0, y, '#e6dac4', 16, 1); px(tx, ty, 0, y + 2, '#ae9d84', 16, 1);
      }
    })(2, 7);
    (function (tx, ty) {                                                       // 3,7 盛放樱花粉花簇
      fill(tx, ty, '#f4a8be');
      for (const [x, y, c] of [
        [1,1,'#ffd0de'],[6,2,'#e2839e'],[11,1,'#fff0f5'],[3,5,'#fff0f5'],
        [8,6,'#ffd0de'],[13,5,'#e2839e'],[2,10,'#e2839e'],[7,10,'#fff0f5'],
        [12,11,'#ffd0de'],[4,14,'#ffd0de'],[10,14,'#e2839e'],
      ]) px(tx, ty, x, y, c, 3, 2);
    })(3, 7);
    (function (tx, ty) {                                                       // 4,7 日式青竹篱笆
      fill(tx, ty, '#719a5f');
      for (let x = 0; x < 16; x += 4) {
        px(tx, ty, x, 0, '#8fb878', 2, 16); px(tx, ty, x + 3, 0, '#537544', 1, 16);
      }
      px(tx, ty, 0, 4, '#b88b55', 16, 2); px(tx, ty, 0, 11, '#b88b55', 16, 2);
    })(4, 7);
    (function (tx, ty) {                                                       // 5,7 日式茶室青瓦顶
      drawTiles(tx, ty, '#5b718c', '#455770', '#2d3b4f');
    })(5, 7);
    (function (tx, ty) {                                                       // 6,7 日式和纸障子门（夜间暖光！）
      fill(tx, ty, '#f4ebd8');
      for (let x = 0; x < 16; x += 5) px(tx, ty, x, 0, '#7a4e32', 1, 16);
      for (let y = 0; y < 16; y += 5) px(tx, ty, 0, y, '#7a4e32', 16, 1);
      px(tx, ty, 0, 15, '#5e3a28', 16, 1); px(tx, ty, 15, 0, '#5e3a28', 1, 16);
    })(6, 7);
    (function (tx, ty) {                                                       // 7,7 茶室靛蓝暖帘
      fill(tx, ty, '#3d748a');
      px(tx, ty, 0, 0, '#5995ab', 16, 2); px(tx, ty, 7, 3, '#234252', 2, 13);
      px(tx, ty, 2, 6, '#e6edf0', 3, 3); px(tx, ty, 11, 6, '#e6edf0', 3, 3);
    })(7, 7);
    (function (tx, ty) {                                                       // 8,7 翡翠锦鲤池塘水
      fill(tx, ty, '#3f7c87');
      px(tx, ty, 2, 3, '#5da0ab', 6, 1); px(tx, ty, 9, 8, '#5da0ab', 5, 1);
      px(tx, ty, 3, 12, '#2d5d69', 7, 2); px(tx, ty, 11, 4, '#a2d9df', 2, 1);
    })(8, 7);
    (function (tx, ty) {                                                       // 9,7 翠绿荷叶与粉荷花
      fill(tx, ty, '#4b8e52'); px(tx, ty, 2, 2, '#69b06a', 10, 10);
      px(tx, ty, 6, 5, '#f6a2be', 4, 4); px(tx, ty, 7, 6, '#fff0f5', 2, 2);
    })(9, 7);
    (function (tx, ty) {                                                       // 10,7 可爱信乐烧狸猫像
      fill(tx, ty, '#8f694e'); px(tx, ty, 4, 7, '#ece0ca', 8, 7);
      px(tx, ty, 2, 1, '#5e3f2b', 12, 3);
      px(tx, ty, 5, 5, '#1a1c2c', 2, 2); px(tx, ty, 9, 5, '#1a1c2c', 2, 2);
    })(10, 7);
    (function (tx, ty) {                                                       // 11,7 春日石灯笼灰石
      fill(tx, ty, '#9ca3a9'); px(tx, ty, 0, 0, '#bec5cb', 16, 2); px(tx, ty, 0, 14, '#70787f', 16, 2);
      px(tx, ty, 3, 5, '#7e9969', 3, 2); px(tx, ty, 10, 9, '#858d94', 4, 2);
    })(11, 7);
    (function (tx, ty) {                                                       // 12,7 鹿威子青竹筒
      fill(tx, ty, '#82b554'); px(tx, ty, 0, 0, '#a6d66e', 16, 3); px(tx, ty, 0, 13, '#5a8436', 16, 3);
      px(tx, ty, 7, 0, '#5a8436', 2, 16);
    })(12, 7);
    (function (tx, ty) {                                                       // 13,7 蓝白游泳圈
      fill(tx, ty, '#3f84d6'); for (let x = 0; x < 16; x += 8) px(tx, ty, x, 0, '#f2f6fa', 4, 16);
    })(13, 7);
    (function (tx, ty) {                                                       // 14,7 珊瑚白游泳圈
      fill(tx, ty, '#e06953'); for (let x = 0; x < 16; x += 8) px(tx, ty, x, 0, '#f2f6fa', 4, 16);
    })(14, 7);
    (function (tx, ty) {                                                       // 15,7 救生圈/白海鸥
      fill(tx, ty, '#f4f7fa'); px(tx, ty, 0, 0, '#d64c4c', 4, 16); px(tx, ty, 12, 0, '#d64c4c', 4, 16);
    })(15, 7);

    // ==================== Row 8: 自习室 & 夏日荷塘 专用像素材质 ====================
    (function (tx, ty) {                                                       // 0,8 自习室浅豆灰墙面
      fill(tx, ty, '#c0bfb0');
      px(tx, ty, 0, 0, '#d4d3c4', 16, 2); px(tx, ty, 0, 14, '#9fa194', 16, 2);
      px(tx, ty, 3, 6, '#cbcabc', 4, 2); px(tx, ty, 10, 9, '#b1b0a1', 4, 2);
    })(0, 8);
    (function (tx, ty) {                                                       // 1,8 自习室灰绿护墙板
      fill(tx, ty, '#899996');
      px(tx, ty, 0, 0, '#b5c2be', 16, 2); px(tx, ty, 0, 14, '#5f6f6d', 16, 2);
      for (let x = 2; x < 14; x += 6) {
        px(tx, ty, x, 3, '#6e7e7b', 5, 10); px(tx, ty, x + 1, 4, '#9babaa', 3, 8);
      }
    })(1, 8);
    (function (tx, ty) {                                                       // 2,8 软木公告栏（自习/借阅便签）
      fill(tx, ty, '#6e4a31'); px(tx, ty, 1, 1, '#a6825c', 14, 14);
      px(tx, ty, 2, 2, '#eee7d6', 5, 8); px(tx, ty, 3, 4, '#5a6370', 3, 1); px(tx, ty, 3, 6, '#5a6370', 3, 1);
      px(tx, ty, 8, 2, '#bcd2c6', 4, 6); px(tx, ty, 9, 4, '#46615a', 2, 1);
      px(tx, ty, 13, 2, '#d49aa2', 2, 5);
      px(tx, ty, 8, 9, '#f0e2b8', 6, 5); px(tx, ty, 9, 11, '#7a5238', 4, 1);
    })(2, 8);
    (function (tx, ty) {                                                       // 3,8 橡木自习桌板
      drawWood(tx, ty, '#b68e65', '#cfa77c', '#8b6645', '#a27b54');
    })(3, 8);
    (function (tx, ty) {                                                       // 4,8 复古祖母绿银行家台灯罩
      fill(tx, ty, '#2c7c64'); px(tx, ty, 0, 0, '#49a686', 16, 3); px(tx, ty, 0, 13, '#1a5243', 16, 3);
      px(tx, ty, 3, 4, '#66c2a0', 6, 3);
    })(4, 8);
    (function (tx, ty) {                                                       // 5,8 复古青绿电风扇网罩
      fill(tx, ty, '#3a6f78'); px(tx, ty, 2, 2, '#5a97a0', 12, 12);
      px(tx, ty, 4, 4, '#244a52', 8, 8);
      px(tx, ty, 7, 2, '#9ec9cc', 2, 12); px(tx, ty, 2, 7, '#9ec9cc', 12, 2);
      px(tx, ty, 6, 6, '#dbe8e6', 4, 4);
    })(5, 8);
    (function (tx, ty) {                                                       // 6,8 地板铸铁通风口格栅
      fill(tx, ty, '#282f3f'); px(tx, ty, 0, 0, '#727e91', 16, 2); px(tx, ty, 0, 14, '#727e91', 16, 2);
      for (let x = 2; x < 15; x += 3) px(tx, ty, x, 2, '#5c687a', 1, 12);
    })(6, 8);
    (function (tx, ty) {                                                       // 7,8 摊开的精装书页
      fill(tx, ty, '#f4ede0'); px(tx, ty, 0, 0, '#6e4930', 16, 2); px(tx, ty, 0, 14, '#6e4930', 16, 2);
      px(tx, ty, 7, 1, '#b5a790', 2, 14); px(tx, ty, 9, 2, '#c44b52', 1, 11);
      for (let y = 4; y < 13; y += 3) { px(tx, ty, 2, y, '#9b9488', 4, 1); px(tx, ty, 11, y, '#9b9488', 3, 1); }
    })(7, 8);
    (function (tx, ty) {                                                       // 8,8 金黄夏日麦田
      fill(tx, ty, '#deb761');
      for (let x = 0; x < 16; x += 2) {
        px(tx, ty, x, 0, '#f4d37c', 1, 6);
        px(tx, ty, x + 1, 3, '#c49844', 1, 10);
        px(tx, ty, x, 11, '#a67b30', 1, 5);
      }
    })(8, 8);
    (function (tx, ty) {                                                       // 9,8 嫩绿垂柳细叶帘
      fill(tx, ty, '#6db54f');
      for (let x = 0; x < 16; x += 3) {
        px(tx, ty, x, 0, '#9ae06a', 2, 14);
        px(tx, ty, x + 2, 2, '#4a8538', 1, 14);
      }
      px(tx, ty, 0, 14, '#a6e874', 16, 2);
    })(9, 8);
    (function (tx, ty) {                                                       // 10,8 荷塘栈桥木板
      drawWood(tx, ty, '#b58354', '#cf9c6a', '#7c5331', '#996a40');
    })(10, 8);
    (function (tx, ty) {                                                       // 11,8 翡翠荷塘与盛开粉荷
      fill(tx, ty, '#3f7d86');
      px(tx, ty, 2, 6, '#4b9452', 12, 8); px(tx, ty, 4, 7, '#6ab568', 8, 5);
      px(tx, ty, 5, 2, '#f794b4', 6, 5); px(tx, ty, 6, 1, '#ffd4e4', 4, 3); px(tx, ty, 7, 4, '#ffd975', 2, 2);
    })(11, 8);
    (function (tx, ty) {                                                       // 12,8 湿润木水车辐条
      fill(tx, ty, '#6f482e');
      px(tx, ty, 0, 0, '#916240', 16, 2); px(tx, ty, 0, 14, '#472b1a', 16, 2);
      for (let x = 2; x < 15; x += 4) px(tx, ty, x, 2, '#472b1a', 1, 12);
    })(12, 8);
    (function (tx, ty) {                                                       // 13,8 田边草帽稻草人
      fill(tx, ty, '#3d6b6c');
      px(tx, ty, 2, 1, '#e6c26e', 12, 4); px(tx, ty, 4, 5, '#f0d8a8', 8, 5);
      px(tx, ty, 5, 6, '#1a1c2c', 2, 2); px(tx, ty, 9, 6, '#1a1c2c', 2, 2);
      px(tx, ty, 3, 10, '#c44b52', 10, 2);
    })(13, 8);
    (function (tx, ty) {                                                       // 14,8 木百叶窗帘
      fill(tx, ty, '#a3764d');
      for (let y = 0; y < 16; y += 3) { px(tx, ty, 0, y, '#c49669', 16, 1); px(tx, ty, 0, y + 2, '#734e2f', 16, 1); }
    })(14, 8);
    (function (tx, ty) {                                                       // 15,8 室内木构底座切面
      fill(tx, ty, '#6e5c4c');
      px(tx, ty, 0, 0, '#a8835e', 16, 2); px(tx, ty, 0, 2, '#826b56', 16, 3);
      px(tx, ty, 0, 11, '#312924', 16, 5);
    })(15, 8);

    // ==================== Row 9: 列车车厢 & 星际空间站 专用像素材质 ====================
    (function (tx, ty) {                                                       // 0,9 复古列车奶油白车壁
      fill(tx, ty, '#dcd6c6'); px(tx, ty, 0, 0, '#efeadc', 16, 2); px(tx, ty, 0, 14, '#b3ad9d', 16, 2);
      px(tx, ty, 0, 8, '#c8c2b2', 16, 1);
    })(0, 9);
    (function (tx, ty) {                                                       // 1,9 列车过道磨砂深灰蓝地板
      fill(tx, ty, '#3b4e59');
      for (let i = 0; i < 18; i++) px(tx, ty, (i * 5 + 1) % 15, (i * 7 + 2) % 15, i % 2 ? '#516774' : '#2a3842', 1, 1);
    })(1, 9);
    (function (tx, ty) {                                                       // 2,9 列车青蓝丝绒座椅
      fill(tx, ty, '#3b7984'); px(tx, ty, 0, 0, '#559aa3', 16, 2); px(tx, ty, 0, 14, '#27555e', 16, 2);
      for (let y = 4; y < 13; y += 4) for (let x = 2; x < 15; x += 4) px(tx, ty, x, y, '#6cb0b8', 1, 1);
    })(2, 9);
    (function (tx, ty) {                                                       // 3,9 红色饮料自动售货机正面
      fill(tx, ty, '#b63c48'); px(tx, ty, 1, 1, '#d14d58', 14, 14);
      px(tx, ty, 2, 2, '#f5efe0', 9, 8); // 发光饮料橱窗
      const dr = ['#4692d6','#f2c254','#64b868','#e06852'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) px(tx, ty, 3 + c * 2, 3 + r * 2, dr[(r + c) % 4], 1, 2);
      px(tx, ty, 12, 3, '#262d3d', 2, 6); px(tx, ty, 12, 4, '#ffd982', 2, 1);
      px(tx, ty, 2, 11, '#262d3d', 11, 3);
    })(3, 9);
    (function (tx, ty) {                                                       // 4,9 列车银灰推拉车门
      fill(tx, ty, '#bfc6cc'); px(tx, ty, 2, 2, '#2a3345', 12, 6); px(tx, ty, 4, 3, '#52657d', 2, 4);
      px(tx, ty, 2, 9, '#e2ddd0', 12, 5); px(tx, ty, 1, 8, '#e6b85c', 2, 3);
    })(4, 9);
    (function (tx, ty) {                                                       // 5,9 复古红皮行李箱
      fill(tx, ty, '#a83e4b'); px(tx, ty, 0, 0, '#c45260', 16, 2); px(tx, ty, 4, 0, '#e0b45a', 2, 16);
      px(tx, ty, 10, 0, '#e0b45a', 2, 16); px(tx, ty, 7, 6, '#f2e8cf', 2, 3);
    })(5, 9);
    (function (tx, ty) {                                                       // 6,9 车顶日光灯管
      fill(tx, ty, '#b4bcc4'); px(tx, ty, 1, 4, '#fff4d4', 14, 8); px(tx, ty, 2, 6, '#ffffff', 12, 4);
    })(6, 9);
    (function (tx, ty) {                                                       // 7,9 车厢线路图告示牌
      fill(tx, ty, '#c6d4cc'); px(tx, ty, 0, 0, '#6a7882', 16, 1); px(tx, ty, 0, 15, '#6a7882', 16, 1);
      px(tx, ty, 2, 4, '#d65454', 12, 2); px(tx, ty, 2, 8, '#46829e', 10, 2); px(tx, ty, 3, 12, '#5a6e7a', 9, 1);
    })(7, 9);
    (function (tx, ty) {                                                       // 8,9 空间站舱壁装甲板
      fill(tx, ty, '#3e4e66');
      px(tx, ty, 0, 0, '#586d8a', 16, 1); px(tx, ty, 0, 15, '#263144', 16, 1);
      px(tx, ty, 0, 0, '#586d8a', 1, 16); px(tx, ty, 15, 0, '#263144', 1, 16);
      px(tx, ty, 2, 2, '#6d84a3', 1, 1); px(tx, ty, 13, 2, '#6d84a3', 1, 1);
      px(tx, ty, 2, 13, '#6d84a3', 1, 1); px(tx, ty, 13, 13, '#6d84a3', 1, 1);
    })(8, 9);
    (function (tx, ty) {                                                       // 9,9 空间站轨道甲板格栅地板
      fill(tx, ty, '#2c394f');
      px(tx, ty, 0, 0, '#445773', 16, 1); px(tx, ty, 0, 0, '#445773', 1, 16);
      px(tx, ty, 8, 0, '#202a3b', 1, 16); px(tx, ty, 0, 8, '#202a3b', 16, 1);
    })(9, 9);
    (function (tx, ty) {                                                       // 10,9 空间站青金全息遥测屏幕
      fill(tx, ty, '#36465e'); px(tx, ty, 1, 2, '#141d2e', 14, 10);
      // 波形与柱状图
      px(tx, ty, 2, 7, '#4ef2d6', 2, 1); px(tx, ty, 4, 5, '#4ef2d6', 2, 2); px(tx, ty, 6, 7, '#4ef2d6', 2, 2);
      px(tx, ty, 9, 6, '#49b8ff', 1, 5); px(tx, ty, 11, 4, '#49b8ff', 1, 7); px(tx, ty, 13, 7, '#ffbe55', 1, 4);
      px(tx, ty, 3, 13, '#ffbe55', 2, 1); px(tx, ty, 7, 13, '#4ef2d6', 2, 1); px(tx, ty, 11, 13, '#49b8ff', 2, 1);
    })(10, 9);
    (function (tx, ty) {                                                       // 11,9 深空星野舷窗
      fill(tx, ty, '#0a1020'); px(tx, ty, 3, 4, '#e6f0ff', 1, 1); px(tx, ty, 11, 3, '#bcd6ff', 1, 1);
      px(tx, ty, 7, 11, '#fff3cc', 1, 1); px(tx, ty, 13, 12, '#e6f0ff', 1, 1);
    })(11, 9);
    (function (tx, ty) {                                                       // 12,9 3D 蔚蓝地球表面（海洋+陆地+白云）
      fill(tx, ty, '#3176b8');
      px(tx, ty, 2, 3, '#6fa66c', 6, 5); px(tx, ty, 9, 8, '#7bb374', 5, 5);
      px(tx, ty, 4, 2, '#e6f0f8', 5, 2); px(tx, ty, 10, 5, '#e6f0f8', 4, 2); px(tx, ty, 2, 11, '#d8e6f2', 5, 2);
      px(tx, ty, 0, 14, '#22528a', 16, 2);
    })(12, 9);
    (function (tx, ty) {                                                       // 13,9 3D 环形山月球表面
      fill(tx, ty, '#b7c1cc'); px(tx, ty, 2, 2, '#dce3eb', 6, 4);
      px(tx, ty, 4, 7, '#7c8796', 4, 4); px(tx, ty, 5, 8, '#95a0b0', 2, 2);
      px(tx, ty, 11, 4, '#8893a3', 3, 3); px(tx, ty, 10, 11, '#7c8796', 3, 2);
    })(13, 9);
    (function (tx, ty) {                                                       // 14,9 空间站生命维持气压罐
      fill(tx, ty, '#4f6078'); px(tx, ty, 3, 2, '#697e99', 10, 12);
      px(tx, ty, 5, 5, '#e6edf4', 6, 6); px(tx, ty, 7, 6, '#d64c4c', 2, 3);
    })(14, 9);
    (function (tx, ty) {                                                       // 15,9 空间站金属舱体切面
      fill(tx, ty, '#2b364a'); px(tx, ty, 0, 0, '#4d607d', 16, 2); px(tx, ty, 0, 11, '#161c29', 16, 5);
      for (let x = 2; x < 15; x += 5) px(tx, ty, x, 5, '#3b4a63', 3, 2);
    })(15, 9);

    // ==================== Row 10: 飞艇/洗衣店/竹林寺/沙漠驿站/夜渡/温室/温泉/深海 ====================
    (function (tx, ty) {                                                       // 0,10 飞艇红白条纹气囊
      fill(tx, ty, '#c9685d');
      for (let x = 0; x < 16; x += 8) px(tx, ty, x, 0, '#f2e6cf', 4, 16);
      px(tx, ty, 0, 14, '#8f3f39', 16, 2);
    })(0, 10);
    (function (tx, ty) {                                                       // 1,10 绵软白云海
      fill(tx, ty, '#e6eff7');
      px(tx, ty, 0, 0, '#ffffff', 16, 4); px(tx, ty, 2, 7, '#cddced', 10, 4); px(tx, ty, 0, 13, '#adc3dc', 16, 3);
    })(1, 10);
    (function (tx, ty) {                                                       // 2,10 滚筒洗衣机正面
      fill(tx, ty, '#dce2e6'); px(tx, ty, 1, 1, '#526573', 14, 3); px(tx, ty, 2, 2, '#5ad4e6', 2, 1); px(tx, ty, 11, 1, '#f0f4f7', 3, 3);
      px(tx, ty, 3, 5, '#7e8f9c', 10, 10); px(tx, ty, 4, 6, '#2e4152', 8, 8);
      px(tx, ty, 5, 10, '#6bb0c9', 6, 3); px(tx, ty, 6, 8, '#d96e62', 3, 2);
    })(2, 10);
    (function (tx, ty) {                                                       // 3,10 洗衣店白瓷砖墙
      fill(tx, ty, '#e0e6e1');
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y + 3, '#bbc7c0', 16, 1);
      for (let x = 0; x < 16; x += 8) px(tx, ty, x, 0, '#bbc7c0', 1, 16);
    })(3, 10);
    (function (tx, ty) {                                                       // 4,10 朱红寺院木格门
      fill(tx, ty, '#9e3b3f'); px(tx, ty, 0, 0, '#692428', 16, 2); px(tx, ty, 0, 14, '#692428', 16, 2);
      for (let x = 2; x < 14; x += 4) { px(tx, ty, x, 2, '#be5255', 2, 12); px(tx, ty, x, 6, '#e0b45a', 2, 1); }
    })(4, 10);
    (function (tx, ty) {                                                       // 5,10 古铜大钟
      fill(tx, ty, '#b09358'); px(tx, ty, 0, 0, '#d1b575', 16, 3); px(tx, ty, 0, 13, '#786136', 16, 3);
      for (let x = 2; x < 15; x += 4) px(tx, ty, x, 7, '#e6ce8e', 2, 2);
    })(5, 10);
    (function (tx, ty) {                                                       // 6,10 沙漠土坯夯土墙
      fill(tx, ty, '#d9ab83'); px(tx, ty, 0, 0, '#edc39d', 16, 2); px(tx, ty, 0, 14, '#b0815b', 16, 2);
      px(tx, ty, 3, 6, '#c2936c', 5, 1); px(tx, ty, 10, 10, '#c2936c', 4, 1);
    })(6, 10);
    (function (tx, ty) {                                                       // 7,10 沙漠赤陶条纹遮阳篷
      fill(tx, ty, '#b85c48');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#e3926c', 2, 16);
      px(tx, ty, 0, 14, '#853c30', 16, 2);
    })(7, 10);
    (function (tx, ty) {                                                       // 8,10 西域花纹地毯
      fill(tx, ty, '#3f6375'); px(tx, ty, 0, 0, '#94444d', 16, 2); px(tx, ty, 0, 14, '#94444d', 16, 2);
      for (const [x, y] of [[3,7],[7,7],[11,7]]) px(tx, ty, x, y, '#ebd09a', 2, 2);
    })(8, 10);
    (function (tx, ty) {                                                       // 9,10 静谧夜渡港湾海水
      fill(tx, ty, '#23364a');
      px(tx, ty, 2, 3, '#3c5773', 6, 1); px(tx, ty, 9, 8, '#5a7896', 5, 1); px(tx, ty, 3, 13, '#192838', 7, 2);
    })(9, 10);
    (function (tx, ty) {                                                       // 10,10 夜渡客船暖窗船舱
      fill(tx, ty, '#c9c2b2'); px(tx, ty, 0, 11, '#8c4547', 16, 5);
      for (let x = 2; x < 14; x += 4) px(tx, ty, x, 4, '#ffd982', 3, 5);
    })(10, 10);
    (function (tx, ty) {                                                       // 11,10 温室铁框玻璃窗
      fill(tx, ty, '#2c414f'); px(tx, ty, 0, 0, '#1c2833', 16, 2); px(tx, ty, 0, 0, '#1c2833', 2, 16);
      px(tx, ty, 4, 4, '#517382', 4, 6); px(tx, ty, 10, 3, '#3c5866', 4, 8);
    })(11, 10);
    (function (tx, ty) {                                                       // 12,10 温室热带盆栽绿叶
      fill(tx, ty, '#3d8a4d'); px(tx, ty, 2, 2, '#62b86a', 5, 5); px(tx, ty, 9, 3, '#d6668d', 4, 4);
      px(tx, ty, 0, 12, '#a85d44', 16, 4);
    })(12, 10);
    (function (tx, ty) {                                                       // 13,10 乳青温泉矿泉水
      fill(tx, ty, '#3a7e82'); px(tx, ty, 2, 3, '#6fb3b8', 7, 2); px(tx, ty, 7, 9, '#c6e6e6', 6, 2);
      px(tx, ty, 1, 13, '#2b6166', 10, 2);
    })(13, 10);
    (function (tx, ty) {                                                       // 14,10 深海荧光水母海景
      fill(tx, ty, '#15344a'); px(tx, ty, 0, 11, '#1d445c', 16, 5);
      px(tx, ty, 4, 3, '#c484c9', 5, 3); px(tx, ty, 5, 6, '#87d4e6', 1, 4); px(tx, ty, 7, 6, '#87d4e6', 1, 4);
      px(tx, ty, 11, 8, '#5eb8c9', 3, 2);
    })(14, 10);
    (function (tx, ty) {                                                       // 15,10 深海观测站钢板甲板
      fill(tx, ty, '#2c3b4d'); px(tx, ty, 0, 0, '#44576e', 16, 1); px(tx, ty, 0, 15, '#1b2533', 16, 1);
      for (let i = 0; i < 12; i++) px(tx, ty, (i * 5 + 2) % 14, (i * 7 + 3) % 14, '#3d4f66', 1, 1);
    })(15, 10);

    // ==================== Row 11: 印刷工坊/溶洞/放映室/气象站/水磨坊/极光 ====================
    (function (tx, ty) {                                                       // 0,11 复古墨绿铸铁印刷机
      fill(tx, ty, '#2f5a55'); px(tx, ty, 0, 0, '#4b8079', 16, 2); px(tx, ty, 0, 14, '#1b3836', 16, 2);
      px(tx, ty, 3, 6, '#d9b060', 10, 2);
    })(0, 11);
    (function (tx, ty) {                                                       // 1,11 工坊暖灰石膏砖墙
      fill(tx, ty, '#ab9b88');
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y + 3, '#8a7a68', 16, 1);
      px(tx, ty, 4, 1, '#c2b3a0', 6, 2);
    })(1, 11);
    (function (tx, ty) {                                                       // 2,11 悬挂版画印刷样张
      fill(tx, ty, '#efe7d6'); px(tx, ty, 0, 0, '#785238', 16, 1);
      px(tx, ty, 4, 4, '#466478', 8, 5); px(tx, ty, 3, 11, '#8c8376', 10, 1); px(tx, ty, 3, 13, '#8c8376', 7, 1);
    })(2, 11);
    (function (tx, ty) {                                                       // 3,11 溶洞紫灰钟乳石岩
      fill(tx, ty, '#6b5d6e'); px(tx, ty, 0, 0, '#8c7b8f', 16, 3); px(tx, ty, 0, 13, '#473c4d', 16, 3);
      px(tx, ty, 4, 5, '#594c5e', 3, 6); px(tx, ty, 11, 4, '#7d6e82', 3, 7);
    })(3, 11);
    (function (tx, ty) {                                                       // 4,11 溶洞幽青地下暗河
      fill(tx, ty, '#22535e'); px(tx, ty, 2, 4, '#3b7c8a', 6, 1); px(tx, ty, 8, 10, '#529ca8', 5, 1);
      px(tx, ty, 1, 13, '#163842', 12, 2);
    })(4, 11);
    (function (tx, ty) {                                                       // 5,11 老戏院酒红暗紫吸音墙
      fill(tx, ty, '#4d3547');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#66485e', 1, 16);
      px(tx, ty, 0, 0, '#8f7056', 16, 2); px(tx, ty, 0, 14, '#301f2d', 16, 2);
    })(5, 11);
    (function (tx, ty) {                                                       // 6,11 发光电影银幕（黄昏灯塔影片！）
      fill(tx, ty, '#c98ca8'); px(tx, ty, 0, 5, '#f2c88c', 16, 4); px(tx, ty, 0, 9, '#467a8a', 16, 7);
      px(tx, ty, 11, 5, '#f4f7fa', 2, 6); px(tx, ty, 11, 6, '#d64c4c', 2, 2); px(tx, ty, 11, 9, '#d64c4c', 2, 1);
      px(tx, ty, 3, 11, '#a6dce3', 4, 1);
    })(6, 11);
    (function (tx, ty) {                                                       // 7,11 戏院红绒座椅
      fill(tx, ty, '#7e3243'); px(tx, ty, 0, 0, '#a3465a', 16, 3); px(tx, ty, 0, 13, '#541e2b', 16, 3);
    })(7, 11);
    (function (tx, ty) {                                                       // 8,11 气象站蓝色太阳能板
      fill(tx, ty, '#2a4a70');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#8eb0d4', 1, 16);
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y, '#8eb0d4', 16, 1);
    })(8, 11);
    (function (tx, ty) {                                                       // 9,11 橙白条纹风向袋
      fill(tx, ty, '#db6340');
      for (let x = 4; x < 14; x += 6) px(tx, ty, x, 0, '#f4ecde', 3, 16);
    })(9, 11);
    (function (tx, ty) {                                                       // 10,11 高原青苔草甸
      fill(tx, ty, '#6a7e54');
      for (const [x, y, c] of [[2,3,'#829968'],[8,5,'#526340'],[12,2,'#829968'],[4,11,'#526340'],[10,12,'#829968']]) px(tx, ty, x, y, c, 2, 2);
    })(10, 11);
    (function (tx, ty) {                                                       // 11,11 河谷水磨坊木瓦顶
      drawTiles(tx, ty, '#ab7c60', '#8c6149', '#614130');
    })(11, 11);
    (function (tx, ty) {                                                       // 12,11 麻布面粉粮袋
      fill(tx, ty, '#ccb086'); px(tx, ty, 0, 0, '#e3ca9f', 16, 3); px(tx, ty, 0, 13, '#967a56', 16, 3);
      px(tx, ty, 4, 7, '#a84848', 8, 2);
    })(12, 11);
    (function (tx, ty) {                                                       // 13,11 极光冰湖镜面冰
      fill(tx, ty, '#5b728a'); px(tx, ty, 2, 3, '#89a6c2', 7, 1); px(tx, ty, 6, 9, '#5dd9a8', 6, 2);
      px(tx, ty, 1, 13, '#3c4e63', 12, 2);
    })(13, 11);
    (function (tx, ty) {                                                       // 14,11 极光翡翠紫光幕
      fill(tx, ty, '#278274');
      for (let x = 0; x < 16; x += 3) {
        px(tx, ty, x, 0, '#9f72ff', 2, 5);
        px(tx, ty, x, 5, '#62f5b0', 2, 7);
        px(tx, ty, x + 1, 12, '#3ad49c', 2, 4);
      }
    })(14, 11);
    (function (tx, ty) {                                                       // 15,11 极地月夜雪地
      fill(tx, ty, '#9eb1c7'); px(tx, ty, 2, 2, '#c5d6e8', 6, 2); px(tx, ty, 8, 9, '#7a8fa6', 6, 2);
    })(15, 11);

    // ==================== Row 12: 巨菇灯径/老钟塔/彩窗光廊/风筝台 ====================
    (function (tx, ty) {                                                       // 0,12 红斑荧光大蘑菇伞盖
      fill(tx, ty, '#b04e50'); px(tx, ty, 0, 0, '#d46c6c', 16, 2); px(tx, ty, 0, 14, '#7d3438', 16, 2);
      for (const [x, y] of [[2,4],[9,3],[6,9],[12,10]]) px(tx, ty, x, y, '#f5dbb8', 3, 2);
    })(0, 12);
    (function (tx, ty) {                                                       // 1,12 紫斑荧光大蘑菇伞盖
      fill(tx, ty, '#7f5496'); px(tx, ty, 0, 0, '#a87ac0', 16, 2); px(tx, ty, 0, 14, '#563669', 16, 2);
      for (const [x, y] of [[3,3],[10,5],[5,10],[12,11]]) px(tx, ty, x, y, '#ebd0f8', 3, 2);
    })(1, 12);
    (function (tx, ty) {                                                       // 2,12 青绿荧光大蘑菇伞盖
      fill(tx, ty, '#447d7a'); px(tx, ty, 0, 0, '#66aba5', 16, 2); px(tx, ty, 0, 14, '#2c5454', 16, 2);
      for (const [x, y] of [[2,5],[9,4],[6,10]]) px(tx, ty, x, y, '#c0f2e8', 3, 2);
    })(2, 12);
    (function (tx, ty) {                                                       // 3,12 发光蘑菇暖黄菌褶
      fill(tx, ty, '#fff0c4');
      for (let x = 0; x < 16; x += 3) px(tx, ty, x, 0, '#d9b372', 1, 16);
    })(3, 12);
    (function (tx, ty) {                                                       // 4,12 巨型罗马数字钟塔表盘
      fill(tx, ty, '#4d3a2c'); px(tx, ty, 2, 2, '#ece2cc', 12, 12);
      px(tx, ty, 7, 3, '#262020', 2, 5); px(tx, ty, 7, 7, '#262020', 5, 2);
      px(tx, ty, 7, 2, '#a88446', 2, 1); px(tx, ty, 7, 13, '#a88446', 2, 1);
      px(tx, ty, 2, 7, '#a88446', 1, 2); px(tx, ty, 13, 7, '#a88446', 1, 2);
    })(4, 12);
    (function (tx, ty) {                                                       // 5,12 黄铜机械大齿轮
      fill(tx, ty, '#c99c4e'); px(tx, ty, 0, 0, '#edd27e', 16, 2); px(tx, ty, 0, 14, '#7d5b28', 16, 2);
      px(tx, ty, 5, 5, '#2b3645', 6, 6); px(tx, ty, 7, 7, '#c99c4e', 2, 2);
    })(5, 12);
    (function (tx, ty) {                                                       // 6,12 钟塔暖砂岩砖墙
      fill(tx, ty, '#a89076');
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y + 3, '#826d58', 16, 1);
      px(tx, ty, 5, 1, '#c2aa8e', 5, 2);
    })(6, 12);
    (function (tx, ty) {                                                       // 7,12 圣殿浅灰大理石地砖
      fill(tx, ty, '#d2d9e0'); px(tx, ty, 0, 0, '#e8eef5', 16, 1);
      px(tx, ty, 0, 15, '#a2acb8', 16, 1); px(tx, ty, 8, 0, '#b5bfcc', 1, 16);
    })(7, 12);
    (function (tx, ty) {                                                       // 8,12 哥特灰白石柱壁
      fill(tx, ty, '#c2cad4'); px(tx, ty, 0, 0, '#dfe5ed', 16, 2); px(tx, ty, 0, 14, '#949eab', 16, 2);
      for (let x = 2; x < 15; x += 4) px(tx, ty, x, 2, '#d5dce6', 1, 12);
    })(8, 12);
    (function (tx, ty) {                                                       // 9,12 哥特瑰丽彩绘玫瑰花窗
      fill(tx, ty, '#2b3242');
      for (let y = 1; y < 15; y += 2) for (let x = 1; x < 15; x += 2) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        const c = d < 2.2 ? '#f7e094' : d < 4.4 ? ((x + y) % 4 === 0 ? '#e682a6' : '#64a8e0') : d < 6.6 ? ((x % 4 === 1) ? '#b85692' : '#4ba68c') : '#546ec4';
        px(tx, ty, x, y, c, 2, 2);
      }
      for (let i = 0; i < 16; i += 4) { px(tx, ty, i, 0, '#262b38', 1, 16); px(tx, ty, 0, i, '#262b38', 16, 1); }
    })(9, 12);
    (function (tx, ty) {                                                       // 10,12 哥特侧翼彩色花窗
      fill(tx, ty, '#2b3242');
      const cols = ['#5472c7', '#c26094', '#4ca189', '#e6b25c', '#8264ba'];
      for (let y = 1; y < 15; y += 3) for (let x = 2; x < 14; x += 3) {
        px(tx, ty, x, y, cols[(x + y) % cols.length], 2, 2);
      }
      px(tx, ty, 7, 0, '#262b38', 2, 16);
    })(10, 12);
    (function (tx, ty) {                                                       // 11,12 管风琴银管与琴键
      fill(tx, ty, '#573a2a');
      for (let x = 2; x < 14; x += 2) px(tx, ty, x, 2, x % 4 ? '#dfe6ee' : '#a8b4c2', 1, 8);
      px(tx, ty, 2, 11, '#f5f2ea', 12, 2);
    })(11, 12);
    (function (tx, ty) {                                                       // 12,12 盛夏天台暖黄石砖地
      fill(tx, ty, '#bab091'); px(tx, ty, 0, 0, '#d4cab0', 16, 1); px(tx, ty, 0, 15, '#8f866b', 16, 1);
      px(tx, ty, 8, 0, '#9c9378', 1, 16);
    })(12, 12);
    (function (tx, ty) {                                                       // 13,12 彩色菱形风筝
      fill(tx, ty, '#e06b62'); px(tx, ty, 0, 8, '#f5d27a', 8, 8); px(tx, ty, 8, 0, '#59a8b2', 8, 8);
      px(tx, ty, 7, 0, '#f5efe0', 2, 16); px(tx, ty, 0, 7, '#f5efe0', 16, 2);
    })(13, 12);
    (function (tx, ty) {                                                       // 14,12 夏日小镇陶瓦斜顶
      drawTiles(tx, ty, '#de9b78', '#c47e5c', '#91573d');
    })(14, 12);
    (function (tx, ty) {                                                       // 15,12 天台粉白条纹凉棚布
      fill(tx, ty, '#db968f');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#f4ead6', 2, 16);
      px(tx, ty, 0, 14, '#b37069', 16, 2);
    })(15, 12);

    // ==================== Row 13: 节日装扮专用像素材质（春节红灯笼/春联/横批/福字/鞭炮/金桔） ====================
    (function (tx, ty) {                                                       // 0,13 春节发光红宫灯
      fill(tx, ty, '#c9383b');
      px(tx, ty, 0, 0, '#362c38', 16, 2); px(tx, ty, 2, 1, '#e8be5a', 12, 2);
      px(tx, ty, 0, 14, '#362c38', 16, 2); px(tx, ty, 2, 13, '#d4a13f', 12, 2);
      px(tx, ty, 0, 3, '#94252c', 2, 10); px(tx, ty, 14, 3, '#94252c', 2, 10);
      px(tx, ty, 4, 3, '#e85b48', 8, 10);
      px(tx, ty, 6, 4, '#f8a858', 4, 8);
      px(tx, ty, 7, 5, '#fff4cf', 2, 5);
      px(tx, ty, 5, 3, '#a82b32', 1, 10); px(tx, ty, 10, 3, '#a82b32', 1, 10);
    })(0, 13);
    (function (tx, ty) {                                                       // 1,13 春联红底金字
      fill(tx, ty, '#bd2f34');
      px(tx, ty, 0, 0, '#362c38', 16, 1); px(tx, ty, 0, 15, '#362c38', 16, 1);
      px(tx, ty, 0, 0, '#362c38', 1, 16); px(tx, ty, 15, 0, '#362c38', 1, 16);
      px(tx, ty, 2, 1, '#d8a440', 12, 1); px(tx, ty, 2, 14, '#d8a440', 12, 1);
      for (const y of [3, 6, 9, 12]) {
        px(tx, ty, 4, y, '#f8df84', 8, 1);
        px(tx, ty, 6, y + 1, '#e2b24e', 4, 1);
      }
    })(1, 13);
    (function (tx, ty) {                                                       // 2,13 门楣横批红底金字
      fill(tx, ty, '#bd2f34');
      px(tx, ty, 0, 0, '#362c38', 16, 1); px(tx, ty, 0, 15, '#362c38', 16, 1);
      px(tx, ty, 0, 0, '#362c38', 1, 16); px(tx, ty, 15, 0, '#362c38', 1, 16);
      px(tx, ty, 1, 1, '#d8a440', 14, 1); px(tx, ty, 1, 14, '#d8a440', 14, 1);
      for (const x of [3, 6, 9, 12]) {
        px(tx, ty, x, 5, '#f8df84', 2, 6);
        px(tx, ty, x - 1, 7, '#e2b24e', 3, 2);
      }
    })(2, 13);
    (function (tx, ty) {                                                       // 3,13 红底金边像素「福」字牌
      fill(tx, ty, '#c43238');
      px(tx, ty, 0, 0, '#362c38', 16, 1); px(tx, ty, 0, 15, '#362c38', 16, 1);
      px(tx, ty, 0, 0, '#362c38', 1, 16); px(tx, ty, 15, 0, '#362c38', 1, 16);
      px(tx, ty, 1, 1, '#e0ad48', 14, 1); px(tx, ty, 1, 14, '#e0ad48', 14, 1);
      px(tx, ty, 1, 1, '#e0ad48', 1, 14); px(tx, ty, 14, 1, '#e0ad48', 1, 14);
      // 精致像素「福」字金纹
      px(tx, ty, 4, 3, '#f9e28c', 8, 2);
      px(tx, ty, 4, 6, '#f9e28c', 2, 7);
      px(tx, ty, 7, 6, '#f9e28c', 5, 2);
      px(tx, ty, 7, 9, '#f9e28c', 5, 4);
      px(tx, ty, 9, 10, '#c43238', 1, 2);
    })(3, 13);
    (function (tx, ty) {                                                       // 4,13 编织红金小鞭炮串
      fill(tx, ty, '#4a2628');
      px(tx, ty, 3, 0, '#e0ad48', 10, 3);
      for (let y = 3; y < 15; y += 2) {
        const off = (y % 4 === 3) ? 1 : 3;
        px(tx, ty, off, y, '#d83b3e', 11, 2);
        px(tx, ty, off + 2, y, '#f26a52', 4, 1);
        px(tx, ty, 7, y, '#f8df84', 2, 1);
      }
    })(4, 13);
    (function (tx, ty) {                                                       // 5,13 年宵金桔盆栽绿叶果
      fill(tx, ty, '#3f6e47');
      px(tx, ty, 0, 0, '#5a945b', 16, 4); px(tx, ty, 0, 12, '#2d5034', 16, 4);
      for (const [x, y] of [[2,3],[10,2],[6,7],[12,9],[3,11],[8,12]]) {
        px(tx, ty, x, y, '#f2a43c', 3, 3);
        px(tx, ty, x, y, '#ffe484', 2, 1);
      }
    })(5, 13);
    (function (tx, ty) {                                                       // 6,13 圣诞松枝花环
      fill(tx, ty, '#5e3a28');
      px(tx, ty, 2, 2, '#325a3c', 12, 12); px(tx, ty, 3, 3, '#4c8452', 10, 10);
      px(tx, ty, 5, 5, '#5e3a28', 6, 6);
      px(tx, ty, 5, 1, '#c9383b', 6, 3); px(tx, ty, 7, 2, '#f5da7d', 2, 1);
      px(tx, ty, 3, 9, '#f5da7d', 2, 2); px(tx, ty, 11, 8, '#e8584a', 2, 2);
    })(6, 13);
    (function (tx, ty) {                                                       // 7,13 圣诞红金礼物盒
      fill(tx, ty, '#c9383b');
      px(tx, ty, 0, 0, '#e8584a', 16, 3); px(tx, ty, 0, 13, '#8f252c', 16, 3);
      px(tx, ty, 6, 0, '#f5da7d', 4, 16); px(tx, ty, 0, 6, '#f5da7d', 16, 4);
      px(tx, ty, 7, 7, '#fff6d6', 2, 2);
    })(7, 13);
    (function (tx, ty) {                                                       // 8,13 圣诞松绿红丝带礼盒
      fill(tx, ty, '#3f764c');
      px(tx, ty, 0, 0, '#5a9964', 16, 3); px(tx, ty, 0, 13, '#2b5435', 16, 3);
      px(tx, ty, 6, 0, '#d84044', 4, 16); px(tx, ty, 0, 6, '#d84044', 16, 4);
      px(tx, ty, 7, 7, '#f5da7d', 2, 2);
    })(8, 13);
    (function (tx, ty) {                                                       // 9,13 雪人积雪
      fill(tx, ty, '#f1f6fc');
      px(tx, ty, 0, 11, '#d8e5f0', 16, 5);
      px(tx, ty, 0, 15, '#bfcedf', 16, 1);
    })(9, 13);
    (function (tx, ty) {                                                       // 10,13 发光大金星/金灯
      fill(tx, ty, '#e8b03e');
      px(tx, ty, 2, 2, '#f8dc76', 12, 12); px(tx, ty, 5, 5, '#fff8da', 6, 6);
    })(10, 13);
    (function (tx, ty) {                                                       // 11,13 万圣发光笑脸南瓜
      fill(tx, ty, '#c95c24');
      px(tx, ty, 2, 1, '#e67c32', 12, 14); px(tx, ty, 6, 1, '#f29e44', 4, 14);
      px(tx, ty, 0, 0, '#446e48', 16, 2);
      px(tx, ty, 3, 5, '#fff4be', 3, 3); px(tx, ty, 10, 5, '#fff4be', 3, 3);
      px(tx, ty, 3, 10, '#fff4be', 10, 3); px(tx, ty, 6, 10, '#c95c24', 2, 2);
    })(11, 13);
    (function (tx, ty) {                                                       // 12,13 万圣发光小幽灵
      fill(tx, ty, '#efe8fb'); px(tx, ty, 0, 13, '#c8b4ea', 16, 3);
      px(tx, ty, 4, 5, '#2d2438', 2, 3); px(tx, ty, 10, 5, '#2d2438', 2, 3);
      px(tx, ty, 7, 9, '#f29cb8', 2, 2);
    })(12, 13);
    (function (tx, ty) {                                                       // 13,13 中秋暖黄玉兔月灯
      fill(tx, ty, '#d89b38');
      px(tx, ty, 0, 0, '#6e4c28', 16, 2); px(tx, ty, 0, 14, '#6e4c28', 16, 2);
      px(tx, ty, 2, 2, '#f5d272', 12, 12); px(tx, ty, 5, 4, '#fff7d4', 6, 8);
    })(13, 13);
    (function (tx, ty) {                                                       // 14,13 元宵/七夕樱粉星灯
      fill(tx, ty, '#cf6688');
      px(tx, ty, 0, 0, '#803852', 16, 2); px(tx, ty, 0, 14, '#803852', 16, 2);
      px(tx, ty, 2, 2, '#f5a8c4', 12, 12); px(tx, ty, 5, 4, '#ffeaf2', 6, 8);
    })(14, 13);
    (function (tx, ty) {                                                       // 15,13 元宵天青花灯
      fill(tx, ty, '#568ab8');
      px(tx, ty, 0, 0, '#365878', 16, 2); px(tx, ty, 0, 14, '#365878', 16, 2);
      px(tx, ty, 2, 2, '#9cd2f0', 12, 12); px(tx, ty, 5, 4, '#e8f8ff', 6, 8);
    })(15, 13);
    // Row 14: 端午艾草/香囊/粽子 + 万圣/七夕紫光晶 + 中秋金桂
    (function (tx, ty) {                                                       // 0,14 端午艾草菖蒲束
      fill(tx, ty, '#386242');
      for (let x = 2; x < 14; x += 3) px(tx, ty, x, 1, '#689e64', 2, 14);
      px(tx, ty, 1, 7, '#c9383b', 14, 2); px(tx, ty, 6, 7, '#f5da7d', 4, 2);
    })(0, 14);
    (function (tx, ty) {                                                       // 1,14 端午五彩香囊
      fill(tx, ty, '#c9383b');
      px(tx, ty, 0, 3, '#f5da7d', 16, 2); px(tx, ty, 0, 6, '#568ab8', 16, 2);
      px(tx, ty, 0, 9, '#5d925c', 16, 2); px(tx, ty, 0, 12, '#f6efe4', 16, 2);
    })(1, 14);
    (function (tx, ty) {                                                       // 2,14 端午竹篮青叶粽子
      fill(tx, ty, '#c4964c'); px(tx, ty, 0, 8, '#966c32', 16, 8);
      px(tx, ty, 2, 2, '#3d6e46', 5, 6); px(tx, ty, 9, 2, '#4f8a52', 5, 6);
      px(tx, ty, 4, 4, '#f6efe4', 2, 2); px(tx, ty, 11, 4, '#f6efe4', 2, 2);
    })(2, 14);
    (function (tx, ty) {                                                       // 3,14 万圣紫光蘑菇 / 七夕星紫灯
      fill(tx, ty, '#6f4eb4');
      px(tx, ty, 2, 2, '#a984ec', 12, 10); px(tx, ty, 5, 4, '#eadcff', 6, 5);
      px(tx, ty, 0, 13, '#4b3280', 16, 3);
    })(3, 14);
    (function (tx, ty) {                                                       // 4,14 中秋金桂花丛
      fill(tx, ty, '#447048');
      for (const [x, y] of [[2,2],[9,3],[5,7],[12,6],[3,11],[10,12]]) {
        px(tx, ty, x, y, '#f5d468', 3, 2); px(tx, ty, x, y, '#fff6cc', 1, 1);
      }
    })(4, 14);
    (function (tx, ty) {
      fill(tx, ty, '#f3dfb5');
      px(tx, ty, 0, 0, '#d65a54', 16, 2);
      for (const y of [4, 7, 10]) px(tx, ty, 3, y, y % 2 ? '#735844' : '#9c774d', 9, 1);
      px(tx, ty, 10, 12, '#c24d48', 3, 2);
    })(5, 14);
    (function (tx, ty) {
      fill(tx, ty, '#40664a');
      for (let y = 1; y < 15; y++) px(tx, ty, 16 - y, y, '#6b9c61', y - 1, 1);
      px(tx, ty, 0, 10, '#ebd397', 16, 1);
      px(tx, ty, 7, 9, '#fff5ce', 2, 2);
    })(6, 14);
    fill(7, 14, '#ea813a'); // 雪人胡萝卜鼻子
    fill(8, 14, '#922a37'); // 国庆日期牌
    px(8, 14, 1, 2, '#d94b4e', 14, 12);
    px(8, 14, 3, 5, '#ffdc8a', 1, 6);
    px(8, 14, 6, 5, '#ffdc8a', 4, 6);
    px(8, 14, 7, 6, '#d94b4e', 2, 4);
    px(8, 14, 11, 10, '#ffdc8a', 1, 1);
    px(8, 14, 13, 5, '#ffdc8a', 1, 6);

    for (const [name, [base, fleck]] of Object.entries(farmSwatches)) {
      const [u, v] = farmTiles[name];
      fill(u, v, base);
      if (fleck) {
        for (const [x, y] of [[2, 4], [9, 2], [6, 11], [13, 8], [0, 14]]) {
          px(u, v, x, y, fleck, 2, 1);
        }
      }
    }

    atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* ==================== 2. 打包全部 18 只手绘像素宠物帧到 3D 宠物图集 ==================== */
  // 树梢的猫头鹰单独画两帧。加宽眼圈和胸羽，缩小后仍能辨认睁眼和睡姿。
  function campOwlSprite(asleep) {
    const ink = { k:'#332836', b:'#815040', t:'#bb7445', h:'#e1a064',
      c:'#ffe7b8', w:'#fff8de', a:'#f2a139', e:'#251e30' };
    const rows = [
      '..k.........k..',
      '..kk.kkkkk.kk..',
      '..ktkhttthktk..',
      '.kbhhhtbthhhtk.',
      '.ktccccbcccctk.',
      asleep ? '.kcccccwccccck.' : '.kccwecwcewcck.',
      asleep ? '.kckkkcwckkkck.' : '.kceeecwceeeck.',
      asleep ? '.kbcccaaacccbk.' : '.kbceeaaaeecbk.',
      '.kbtccchccctbk.',
      '.kbbhccccchbbk.',
      '.ktbctchctcbtk.',
      '..kbcccccccbk..',
      '...kbchchcbk...',
      '....kkkkkkk....',
      '....aa...aa....',
    ];
    const c = document.createElement('canvas');
    c.width = 15; c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((row,y) => {
      for (let x=0;x<row.length;x++) {
        if (!ink[row[x]]) continue;
        g.fillStyle = ink[row[x]];
        g.fillRect(x,y,1,1);
      }
    });
    return c;
  }

  function buildPetSpriteAtlas() {
    petSpriteMap.clear();
    if (typeof SPR === 'undefined') return;
    const AW = 512, AH = 512;
    const c = document.createElement('canvas');
    c.width = AW; c.height = AH;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    petAtlasSlots = [];
    petAtlasFestCache.clear();

    // 为每只宠物顶部预留 4px（放圣诞帽/巫师帽/星发卡）、左右各预留 2px（放围巾飘尾），3D 绝不裁切！
    const padX = 2, padTop = 4;
    let cx = 2, cy = 2, rowH = 0;
    const extras={owl:[campOwlSprite(false),campOwlSprite(true)],gull:SPR.gull};
    // Desktop loads the renderer separately from the main script.
    if (typeof gardenBirdWings!=='undefined') {
      for (const bird of ['gardenBlueBird','gardenAmberBird'])
        extras[bird]=[...SPR[bird].slice(0,3),...gardenBirdWings[bird]];
      extras.gardenChameleon=chameleonFrames.flat();
      extras.gardenFrog=[...SPR.frog.slice(0,3),gardenFrogLeap,gardenFrogWater];
    }
    if (typeof cabinCatCurl!=='undefined') {
      extras.cabinCat=[SPR.cat[0],SPR.cat[1],cabinCatCurl,cabinCatStretch,cabinCatAwake];
      extras.cabinPenguin=penguinFrames;
    }
    for (const key of [...Object.keys(SPR).filter(k=>k.startsWith('pet')), ...Object.keys(extras)]) {
      const frames = extras[key] || SPR[key];
      if (!Array.isArray(frames)) continue;
      frames.forEach((img, fi) => {
        if (!img || !img.width || !img.height) return;
        const w = img.width, h = img.height;
        const cellW = w + padX * 2, cellH = h + padTop;
        if (cx + cellW + 2 > AW) { cx = 2; cy += rowH + 2; rowH = 0; }
        if (cy + cellH + 2 > AH) return;
        g.drawImage(img, cx + padX, cy + padTop);
        if (key.startsWith('pet')) petAtlasSlots.push({ key, fi, cx, cy, w, h, cellW, cellH, img });
        petSpriteMap.set(key + ':' + fi, {
          u0: cx / AW, v0: cy / AH,
          u1: (cx + cellW) / AW, v1: (cy + cellH) / AH,
          w: cellW, h: cellH,
        });
        cx += cellW + 2;
        if (cellH > rowH) rowH = cellH;
      });
    }
    // 将全部 24 种小摆件精灵也打包进同一张 512×512 像素图集，支持 3D 箱庭同步显示！
    if (typeof DECOR_DEFS !== 'undefined' && typeof drawDecorItem === 'function') {
      cx = 2; cy += rowH + 4; rowH = 0;
      const w = 36, h = 30;
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      const tg = tmp.getContext('2d');
      tg.imageSmoothingEnabled = false;
      for (const def of DECOR_DEFS) {
        if (cx + w + 2 > AW) { cx = 2; cy += rowH + 2; rowH = 0; }
        if (cy + h + 2 > AH) break;
        tg.clearRect(0, 0, w, h);
        drawDecorItem(tg, {
          uid: 0, id: def.id, def, x: 18, y: 28, pop: 0, slots: [],
          wiggleT: 0, dip: 0, tilt: 0.25, spin: 0.4, spinBoost: 0,
          ballPhase: 0.5, ballSwing: 0, food: 5, playing: true, stokeT: 0, rippleT: 0,
          burstT: 0, swayBoost: 0,
        }, 'all', 0, true);
        g.drawImage(tmp, cx, cy);
        petSpriteMap.set('decor:' + def.id, {
          u0: cx / AW, v0: cy / AH,
          u1: (cx + w) / AW, v1: (cy + h) / AH,
          w, h,
        });
        cx += w + 2;
        if (h > rowH) rowH = h;
      }
    }

    petBaseAtlasCanvas = c;
    const uploadAtlas = src => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    petAtlasTex = uploadAtlas(c);
  }

  /* 按需惰性烘焙任意节日的 3D 宠物换装图集（春节围巾/圣诞帽/巫师帽/金桂/汤圆/五彩绳/星发卡） */
  function getActivePetAtlasTex() {
    const fest = live.festival;
    if (!fest || fest === 'none' || !petBaseAtlasCanvas || typeof drawPetFestivalGear !== 'function') {
      return petAtlasTex;
    }
    if (petAtlasFestCache.has(fest)) return petAtlasFestCache.get(fest);
    const cs = document.createElement('canvas');
    cs.width = petBaseAtlasCanvas.width;
    cs.height = petBaseAtlasCanvas.height;
    const gs = cs.getContext('2d');
    gs.imageSmoothingEnabled = false;
    gs.drawImage(petBaseAtlasCanvas, 0, 0);
    for (const s of petAtlasSlots) {
      gs.save();
      gs.beginPath();
      gs.rect(s.cx, s.cy, s.cellW, s.cellH);
      gs.clip();
      gs.translate(s.cx + 2 + (s.w >> 1), s.cy + 4 + s.h);
      drawPetFestivalGear(gs, { spr: s.key, state: s.fi < 2 ? 'walk' : 'sit', anim: s.fi * 0.13 }, s.img, s.fi, fest);
      gs.restore();
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cs);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (petAtlasFestCache.size >= 2) {
      const oldest = petAtlasFestCache.keys().next().value;
      gl.deleteTexture(petAtlasFestCache.get(oldest));
      petAtlasFestCache.delete(oldest);
    }
    petAtlasFestCache.set(fest, tex);
    return tex;
  }

  // 两座微缩场景共用的实体构件，材质由各场景传入。
  function miniatureParts(T) {
    function addBox(pos, size, tiles, opt = {}) {
      cuboids.push({
        pos, size,
        rot: opt.rot || [0, 0, 0],
        tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
        tag: opt.tag || 0,
        stretch: !!opt.stretch,
        part: opt.part || 0,
        pivot: opt.pivot || [0, 0, 0],
        pathEdges: opt.pathEdges,
      });
    }

    // 沿任意轴生成带端盖的锥台。屋脊、树枝、井架与摆动部件共用同一批三角面。
    function rod(a, b, r0, r1, tile, cap = tile, sides = 8, tag = 0, part = 0, pivot = null) {
      const axis = norm3(b.map((v, i) => v - a[i]));
      const u = axis[0] === 0 && axis[2] === 0 ? [1, 0, 0] : norm3([axis[2], 0, -axis[0]]);
      const v = [-axis[1] * u[2], axis[0] * u[2] - axis[2] * u[0], axis[1] * u[0]];
      const ring = (p, r) => Array.from({ length: sides }, (_, j) => {
        const t = j * 2 * Math.PI / sides;
        return p.map((x, i) => x + r * (Math.cos(t) * u[i] + Math.sin(t) * v[i]));
      });
      const lo = ring(a, r0), hi = ring(b, r1), center = mix3(a, b, .5);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        pushSceneTri(lo[i], lo[j], hi[i], tile, tag, center, null, part, pivot);
        pushSceneTri(hi[i], hi[j], lo[j], tile, tag, center, null, part, pivot);
        pushSceneTri(lo[i], lo[j], a, cap, tag, center, null, part, pivot);
        pushSceneTri(hi[i], hi[j], b, cap, tag, center, null, part, pivot);
      }
    }

    // 屋面由错缝搭接的瓦片组成。沿脊线排瓦，落水方向逐排抬高下沿。
    function tiledRoof(x, y, z, width, run, rise, rows, cols, acrossZ = false, blue = false) {
      const at = (u, h, v) => acrossZ ? [x + v, y + h, z + u] : [x + u, y + h, z + v];
      const angle = Math.atan2(rise, run), length = Math.hypot(run, rise);
      const base = blue ? T.wellRoof : T.roof, light = blue ? T.blueTile : T.tileLight;
      const trim = blue ? T.metal : T.ridge;
      const thick = width > 4 ? .16 : .105;
      for (const side of [-1, 1]) {
        const rot = acrossZ ? [0, 0, -side * angle] : [side * angle, 0, 0];
        const dims = (w, h, d) => acrossZ ? [d, h, w] : [w, h, d];
        addBox(at(0, -rise / 2, side * run / 2), dims(width, thick, length),
          [T.darkWood, T.darkWood, trim, T.darkWood, T.darkWood, T.darkWood], { rot });
        for (const end of [-1, 1]) {
          addBox(at(end * width / 2, -rise / 2, side * run / 2),
            dims(.095, thick + .075, length + .09), trim, { rot, tag: 3 });
        }
        const step = width / cols;
        for (let row = 0; row < rows; row++) {
          const offset = row % 2 * .5, f = (row + .5) / rows;
          for (let col = 0; col < cols + offset; col++) {
            const left = Math.max(0, col - offset), right = Math.min(cols, col + 1 - offset);
            const u = ((left + right) / 2 - cols / 2) * step;
            const pos = at(u, thick * .65 - rise * f, side * run * f);
            const size = dims((right - left) * step - .018, .075, length / rows + .045);
            const tilt = angle - .096;
            addBox(pos, size, (col + row * 3) % 5 === 1 ? light : base,
              { rot: acrossZ ? [0, 0, -side * tilt] : [side * tilt, 0, 0], tag: 3 });
          }
        }
      }
      const radius = thick * .92;
      rod(at(-width / 2 - .1, thick * .73, 0), at(width / 2 + .1, thick * .73, 0),
        radius, radius, light, trim, 10, 3);
    }

    return { addBox, rod, tiledRoof };
  }

  const festivalTiles = {
      ...farmTiles, step: [4,0], interior: [8,0],
      cushion: [9,0], sign: [11,0], bowl: [12,0], kibble: [13,0], lantern: [14,0], metal: [15,0],
      dogFur: [0,1], dogFace: [1,1], dogCream: [2,1], collar: [3,1], bone: [4,1],
      flowerY: [5,1], flowerP: [6,1], win: [8,1], door: [9,1], chimney: [10,1],
      water: [13,1], fire: [15,1], catFace: [2,2], smoke: [4,2],
      redLantern: [0,13], couplet: [1,13], banner: [2,13], fuDiamond: [3,13], firecracker: [4,13], kumquat: [5,13],
      wreath: [6,13], giftRed: [7,13], giftGreen: [8,13], snowmanSnow: [9,13], xmasStar: [10,13],
      pumpkin3d: [11,13], ghostCharm: [12,13], moonLantern: [13,13], pinkLantern: [14,13], cyanLantern: [15,13],
      mugwort: [0,14], sachet: [1,14], zongzi: [2,14], violetGlow: [3,14], goldOsmanthus: [4,14],
      riddle: [5,14], zongziLeaf: [6,14], carrot: [7,14], nationalSign: [8,14],
    };

  function festivalParts(T) {
    const { addBox, rod } = miniatureParts(T);
    // 纸灯沿纵向旋出灯腹。灯芯沿用原有灯光标记，灯罩、铜盖和流苏共用吊点。
    function addFestivalLantern(pivot, tile, tag, s = 1, tail = null) {
      const [x,y,z] = pivot;
      const at = (down,dx=0,dz=0) => [x+dx*s,y-down*s,z+dz*s];
      const trim = (a,b,r0,r1,t=T.brass) => rod(at(a),at(b),r0*s,r1*s,t,t,12,0,31,pivot);
      trim(0,.215,.017,.017,T.darkWood);
      if(tile===T.ghostCharm) {
        addSceneSphere(...at(.398),.226*s,.244*s,.2*s,6,10,T.snowmanSnow,0,31,pivot);
        trim(.39,.648,.222,.258,T.snowmanSnow);
        for(const dx of [-.09,.09]) addSceneSphere(...at(.372,dx,.182),.035*s,.05*s,.028*s,4,6,T.interior,0,31,pivot);
        for(let j=0;j<8;j++) addSceneSphere(...at(.633,.18*Math.cos(j*.785),.18*Math.sin(j*.785)),.095*s,.094*s,.092*s,4,6,T.snowmanSnow,0,31,pivot);
        return;
      }
      const round=tag===17 || tag===16;
      const radius=round ? .302 : .245, half=tag===17 ? .284 : .246;
      const mid=.17+half, bottom=mid+half;
      const sides=round ? 16 : 8;
      const profile=round ? [.48,.76,.934,1,.934,.76,.48] : [.65,1,1,1,.65];
      const center=at(mid);
      addBox(center,[.19*s,.26*s,.19*s],tile,{part:31,pivot,tag,stretch:true});
      const point=(i,j)=>{
        const a=i*2*Math.PI/sides, r=radius*profile[j];
        return at(.17+2*half*j/(profile.length-1),r*Math.cos(a),r*Math.sin(a));
      };
      for(let j=0;j<profile.length-1;j++) for(let i=0;i<sides;i++) {
        const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);
        const v=j/(profile.length-1),w=(j+1)/(profile.length-1);
        pushSceneTri(a,b,c,tile,tag+30,center,[[0,v],[1,v],[0,w]],31,pivot);
        pushSceneTri(c,b,d,tile,tag+30,center,[[0,w],[1,v],[1,w]],31,pivot);
      }
      trim(.104,.159,.091,.18,T.darkWood);
      trim(.148,.196,.179,.184);
      trim(bottom-.026,bottom+.02,.18,.165);
      trim(bottom+.02,bottom+.069,.151,.072,T.darkWood);
      trim(bottom+.065,bottom+.133,.018,.021);
      if(tail===T.riddle) {
        addBox(at(bottom+.25),[.14*s,.285*s,.023*s],tail,{stretch:true,part:31,pivot});
      } else {
        trim(bottom+.113,bottom+.161,.045,.031);
        for(let i=-1;i<=1;i++)
          rod(at(bottom+.15,i*.014),at(bottom+.335-.03*Math.abs(i),i*.046),.018*s,.023*s,
            tail||T.brass,T.brass,5,0,31,pivot);
      }
    }

    // 纸鸢的折面、竹骨、飘尾和弧形牵线在同一风场中运动。
    function festivalKite(anchor, center, lantern) {
      const [x,y,z]=center;
      const at=(u,v,d=0)=>[x+u+.21*v,y+v-.18*u,z-.29*v+d];
      const spar=(a,b,w,tile)=>rod(a,b,w,w,tile,tile,5,0,30,center);
      const silk=(a,b,c,tile,tag=0)=>{
        pushSceneTri(a,b,c,tile,tag,null,null,30,center);
        pushSceneTri(c,b,a,tile,tag,null,null,30,center);
      };
      const corners=lantern
        ? [at(-.36,.74),at(.36,.74),at(.75,.39),at(.75,-.38),at(.36,-.76),at(-.36,-.76),at(-.75,-.38),at(-.75,.39)]
        : [at(0,.87),at(.79,0),at(0,-1.075),at(-.79,0)];
      const knot=at(0,0,.179);
      for(let i=0;i<corners.length;i++) {
        const a=corners[i],b=corners[(i+1)%corners.length];
        const inner=mix3(knot,a,.87),next=mix3(knot,b,.87);
        const tone=lantern ? 50 : (i===0||i===3 ? 52:53);
        silk(knot,inner,next,T.plaster,tone);
        silk(inner,a,b,T.plaster,51);
        silk(inner,b,next,T.plaster,51);
        spar(a,b,.016,T.darkWood);
        if(!lantern) spar(knot,a,.022,T.wood);
      }
      if(lantern) {
        for(const s of [-1,1]) {
          spar(at(-.35,s*.75,.02),at(.35,s*.75,.02),.079,T.brass);
          spar(at(-.26,s*.855,.02),at(.26,s*.855,.02),.047,T.darkWood);
          const rib=[at(s*.17,.69,.036),at(s*.37,0,.148),at(s*.17,-.69,.036)];
          for(let j=0;j<2;j++) spar(rib[j],rib[j+1],.025,T.brass);
        }
        const jewel=at(0,0,.207);
        for(const s of [-1,1]) silk(at(0,.29,.18),at(s*.237,0,.182),at(0,-.29,.18),T.plaster,51);
        spar(jewel,at(0,0,.235),.072,T.couplet);
      }
      let last=anchor;
      for(let i=1;i<=18;i++) {
        const t=i/18,q=mix3(anchor,knot,t);
        q[0]-=.48*Math.sin(t*Math.PI);q[1]-=.32*Math.sin(t*Math.PI);
        spar(last,q,.022,T.plaster);
        last=q;
      }
      for(const side of [-1,1]) {
        const tail=(i,w)=>at(side*(.046+i*.023)+.25*Math.sin(i*.63)+i*.066+w,
          (lantern ? -.85 : -1.03)-i*.173,.085*Math.sin(.64*i));
        for(let i=0;i<10;i++) {
          const a=tail(i,-.039),b=tail(i,.039),c=tail(i+1,-.039),d=tail(i+1,.039);
          const tint=side===1?50:(lantern?51:52);
          silk(a,b,c,T.plaster,tint);
          silk(c,b,d,T.plaster,tint);
        }
      }
    }
    function addFestivalFlowerPot(x, z, tiles) {
      rod([x,.012,z],[x,.305,z],.187,.27,T.roof,T.dirt,10);
      rod([x,.247,z],[x,.304,z],.282,.282,T.tileLight,T.dirt,10);
      for (const [i, tile] of tiles.entries()) {
        const dx = (i - 1) * .19, dz = i % 2 ? -.11 : .06;
        const y = i % 2 ? .70 : .55;
        rod([x,.269,z],[x+dx,y,z+dz],.036,.021,T.deepLeaf);
        for(let j=0;j<6;j++) {
          const a=j*Math.PI/3;
          addSceneSphere(x+dx+.096*Math.cos(a),y+.083*Math.sin(a),z+dz-.046*Math.sin(a),.072,.074,.06,4,6,tile);
        }
        addSceneSphere(x+dx,y,z+dz+.044,.073,.068,.066,4,6,T.brass);
      }
    }

    function pumpkin(px,py,pz,r) {
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        addSceneSphere(px+.49*r*Math.cos(a),py,pz+.49*r*Math.sin(a),.53*r,.79*r,.53*r,6,8,T.carrot);
      }
      rod([px,py+.63*r,pz],[px+.14*r,py+1.14*r,pz],.152*r,.104*r,T.deepLeaf);
      for(let s of [-1,1]) addBox([px+s*.305*r,py+.17*r,pz+r*.967],[.25*r,.23*r,.127*r],T.xmasStar,{tag:17,rot:[0,0,s*.36]});
      for(let i=-1;i<=1;i++) addBox([px+i*.243*r,py+r*(-.264+.1*Math.abs(i)),pz+r*.946],[.238*r,.114*r,.114*r],T.interior);
    }
    function rabbit(rx,rz) {
      addBox([rx, .07, rz], [.75, .13, .40], T.wood);
      addSceneSphere(rx-.11,.362,rz,.354,.312,.266,8,12,T.snowmanSnow);
      addSceneSphere(rx+.17,.598,rz,.261,.252,.236,8,12,T.snowmanSnow);
      addSceneSphere(rx-.398,.294,rz,.109,.103,.114,5,8,T.snowmanSnow);
      for(const s of [-1,1]) {
        addSceneSphere(rx+.162+s*.115,.923,rz,.084,.237,.081,7,8,T.snowmanSnow);
        addSceneSphere(rx+.162+s*.115,.947,rz+.051,.044,.161,.036,6,8,T.flowerP);
        addSceneSphere(rx+.178+s*.106,.612,rz+.214,.032,.043,.029,4,6,T.interior);
      }
      addSceneSphere(rx+.185,.549,rz+.232,.033,.024,.027,4,6,T.flowerP);
    }
    function bell(x,z) {
      for (const dx of [-.64, .64]) addBox([x + dx, .82, z], [.16, 1.64, .16], T.darkWood);
      addBox([x, 1.63, z], [1.60, .16, .52], T.cyanLantern, { stretch: true });
      const pin=[x,1.58,z];
      const turn=(a,b,r,t,tile=T.brass)=>rod([x,a,z],[x,b,z],r,t,tile,tile,16,0,31,pin);
      turn(1.24,1.58,.037,.032,T.metal);
      turn(1.126,1.35,.24,.106);
      turn(.83,1.126,.321,.24);
      turn(.718,.83,.432,.321);
      turn(.69,.736,.443,.443,T.wood);
      turn(.57,.69,.074,.049,T.darkWood);
      addSceneSphere(x,.55,z,.111,.105,.111,5,8,T.brass,0,31,pin);
    }
    return { addFestivalLantern, festivalKite, addFestivalFlowerPot, pumpkin, bell, rabbit };
  }

  /* ==================== 3. 按 2D 原画 1:1 空间结构搭建 22×22 乡间小院 ==================== */
  function buildFarmSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = festivalTiles;
    const { addFestivalLantern, festivalKite, addFestivalFlowerPot, pumpkin, bell, rabbit } = festivalParts(T);
    const { addBox, rod, tiledRoof } = miniatureParts(T);

    // 草皮与土层之间留一条薄边，压低剖面纹理的对比度。
    addBox([0, -.78, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.16, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.23, BOARD_CENTER_Z], [BOARD_SIZE - .06, .15, BOARD_SIZE - .06], T.dirt);

    // 连续的土路，边界共用顶点，避免重叠的矩形路段闪烁。末端收在草坪前沿。
    const path = [[54,95,1.3],[56,100,1.26],[62,108,1.38],[69,116,1.48],
      [71,122,1.56],[68,132,1.60],[69,138,1.68],[74,148,1.80],[83,158,2.04],
      [92,167,2.22],[97,174,2.38],[99,180,2.54],[101,184,2.62]];
    const edge = path.map(([px, py, w]) => [-1, 1].map(side =>
      [mapX(px) + side * w / 2, .012, Math.min(BOARD_MAX_Z, mapZ(py))]));
    // 点云模式下地面粒子的直径大于路面和草地的高差，路带内不再铺草。
    addBox([0, -.10, BOARD_CENTER_Z], [BOARD_SIZE, .20, BOARD_SIZE], T.grassTop, { tag: 1, pathEdges: edge });
    for (let i = 1; i < edge.length; i++) {
      const [a,b] = edge[i-1], [c,d] = edge[i];
      pushSceneTri(a, c, b, T.dirt, 11);
      pushSceneTri(b, c, d, T.dirt, 11);
    }
    for (const [px, py, w, d] of [[108,127,1.32,.94],[161,121,1.26,1.38],[206,134,1.16,1.04]]) {
      addSceneSphere(mapX(px), 0, mapZ(py), w, .024, d, 4, 12, T.dirt, 11);
    }
    for (const [px, py, pw] of [[33,141,1.5],[135,151,1.7],[260,159,2.0],[90,104,1.1]]) {
      addSceneSphere(mapX(px), .008, mapZ(py), pw / 2, .018, pw * .3, 4, 10, T.water, 8);
    }
    for (const [i, dx] of [[1,-.06],[2,.08],[3,-.10],[4,.12],[5,-.13],[7,.1],[9,-.2],[10,.14]]) {
      const [px, py, w] = path[i];
      addSceneSphere(mapX(px) + dx, .014, mapZ(py), w * .24, .036, .28, 4, 7, T.stone, 11);
    }

    /* ---------- 3. 农舍主屋（严格对齐 2D: x=14..86 中心50, 前墙 y=95） ---------- */
    const hx = mapX(50);          // -6.875
    const hFrontZ = mapZ(95);     // -4.39
    const hDepth = 3.60;
    const hz = hFrontZ - hDepth * 0.5; // -6.19
    const hW = 4.65;

    // 石砌地基
    addBox([hx, 0.18, hz], [hW + 0.22, 0.36, hDepth + 0.24], T.stone);
    // 白墙主体
    addBox([hx, 1.54, hz], [hW, 2.38, hDepth], T.plaster);
    // 四角深木柱 + 前后横梁
    for (const sx of [-hW * 0.5, hW * 0.5]) {
      for (const sz of [-hDepth * 0.5, hDepth * 0.5]) {
        addBox([hx + sx, 1.56, hz + sz], [0.22, 2.42, 0.22], T.darkWood);
      }
    }
    addBox([hx, 2.70, hFrontZ + 0.02], [hW + 0.16, 0.14, 0.16], T.darkWood);
    addBox([hx, 2.70, hz - hDepth * 0.5 - 0.02], [hW + 0.16, 0.14, 0.16], T.darkWood);
    // 正门（2D x=54）
    const doorX = mapX(54);
    addBox([doorX, 1.06, hFrontZ + 0.04], [1.02, 1.52, 0.10], T.darkWood);
    addBox([doorX, 1.04, hFrontZ + 0.08], [0.84, 1.40, 0.08], T.door, { stretch: true });
    addBox([doorX, 0.15, hFrontZ + 0.34], [1.34, 0.26, 0.54], T.stone);
    // 前墙两扇窗（2D x=30, x=74）+ 两侧窗
    for (const wpx of [30, 74]) {
      const wx0 = mapX(wpx);
      addBox([wx0, 1.60, hFrontZ + 0.04], [1.02, 0.90, 0.10], T.darkWood);
      addBox([wx0, 1.60, hFrontZ + 0.08], [0.84, 0.72, 0.08], T.win, { stretch: true, tag: 4 });
      addBox([wx0, 1.12, hFrontZ + 0.14], [1.10, 0.10, 0.24], T.wood);
    }
    for (const sx of [-hW * 0.5 - 0.04, hW * 0.5 + 0.04]) {
      addBox([hx + sx, 1.60, hz], [0.10, 0.84, 0.98], T.darkWood);
      addBox([hx + sx + Math.sign(sx) * 0.03, 1.60, hz], [0.08, 0.68, 0.80], T.win, { stretch: true, tag: 4 });
    }
    // 左窗台橘猫（2D x=30）
    const catX = mapX(30);
    addBox([catX, 1.32, hFrontZ + 0.15], [0.36, 0.32, 0.24],
      [T.dogFur, T.dogFur, T.dogFur, T.dogFur, T.catFace, T.dogFur], { stretch: true });
    addBox([catX - 0.11, 1.51, hFrontZ + 0.15], [0.09, 0.11, 0.09], T.dogFur, { stretch: true });
    addBox([catX + 0.11, 1.51, hFrontZ + 0.15], [0.09, 0.11, 0.09], T.dogFur, { stretch: true });

    // 实心山墙与木桁架，侧窗和前窗用同一组青绿百叶、浅色窗楣。
    for (const s of [-1, 1]) {
      const x = hx + s * hW / 2;
      pushSceneTri([x,2.72,hz-1.8], [x,2.72,hz+1.8], [x,3.99,hz],
        T.plaster, 0, [hx,2.72,hz]);
      addBox([x,2.71,hz], [.17,.16,3.76], T.darkWood);
      addBox([x,3.34,hz], [.14,1.22,.14], T.darkWood);
      addBox([x,1.12,hz], [.34,.11,1.24], T.wood);
      for (const dir of [-1,1]) {
        addBox([x,3.18,hz+dir*.6], [.13,1.37,.11], T.darkWood, { rot: [-dir*.99,0,0] });
        addBox([x+s*.09,1.6,hz+dir*.61], [.10,.84,.24], T.shutter);
      }
      for (const u of [-1.85,-1.25,-.62,0,.62,1.25,1.85]) {
        addBox([hx+u,2.62,hz+s*2.02],[.11,.13,.58],T.wood,{rot:[s*.55,0,0]});
      }
    }
    for (const px of [30, 74]) {
      const x = mapX(px);
      addBox([x,2.08,hFrontZ+.13],[1.23,.095,.22],T.wood);
      for (const side of [-1,1]) {
        addBox([x+side*.60,1.6,hFrontZ+.074],[.19,.85,.09],T.shutter);
      }
    }
    addBox([doorX, .075, hFrontZ+.75],[1.53,.15,.38],T.paleStone);
    addBox([doorX, .294, hFrontZ+.34],[1.40,.07,.57],T.paleStone);
    addSceneSphere(doorX+.29,1.01,hFrontZ+.14,.054,.054,.06,4,8,T.brass);
    // 门廊不遮挡门上的节日装饰。
    for (const side of [-1,1]) {
      addBox([doorX+side*.55,2.08,hFrontZ+.27],[.09,.09,.50],T.darkWood,{rot:[-.56,0,0]});
    }
    addBox([doorX,2.23,hFrontZ+.35],[1.57,.12,.83],T.shutter,{rot:[.24,0,0],tag:3});
    addBox([doorX,2.14,hFrontZ+.74],[1.61,.10,.09],T.wood);
    tiledRoof(hx, 4.09, hz, 5.55, 2.36, 1.42, 6, 13);

    // 老虎窗后半嵌入主屋顶，檐下的暖光由原有昼夜系统控制。
    const dormerX = hx - 1.04, dormerZ = hz + 1.56;
    addBox([dormerX,3.63,dormerZ-.56],[1.06,.82,1.12],T.plaster);
    pushSceneTri([dormerX-.53,4.02,dormerZ], [dormerX+.53,4.02,dormerZ],
      [dormerX,4.44,dormerZ], T.plaster,0);
    const rearZ = dormerZ - 1.12;
    pushSceneTri([dormerX+.53,4.02,rearZ], [dormerX-.53,4.02,rearZ],
      [dormerX,4.44,rearZ], T.plaster,0);
    addBox([dormerX,3.75,dormerZ+.036],[.69,.61,.08],T.darkWood);
    addBox([dormerX,3.75,dormerZ+.082],[.58,.53,.04],T.win,{stretch:true,tag:4});
    addBox([dormerX,3.43,dormerZ+.085],[.86,.078,.23],T.wood);
    tiledRoof(dormerX,4.48,dormerZ-.55,1.47,.69,.51,2,4,true);

    // 侧窗花箱
    const boxX = hx - hW / 2 - .18;
    addBox([boxX,.99,hz],[.32,.23,1.14],T.wood);
    addBox([boxX,1.10,hz],[.37,.07,1.20],T.darkWood);
    for (const dz of [-.38,0,.38]) {
      addSceneSphere(boxX,1.16,hz+dz,.21,.13,.24,4,7,T.leaf,2);
      addSceneSphere(boxX-.12,1.26,hz+dz,.083,.07,.09,4,6,dz ? T.flowerY : T.flowerP);
    }

    // 农舍右侧红砖烟囱 + 飘升柔烟
    const cx = mapX(73), cz = hz - 0.58;
    addBox([cx, 4.10, cz], [0.74, 1.42, 0.74], T.chimney);
    addBox([cx, 4.74, cz], [.84,.12,.84], T.ridge);
    addBox([cx, 4.88, cz], [.92,.15,.92], T.slate);
    addBox([cx, 4.96, cz], [.58,.03,.58], T.interior);
    for (const [part, r] of [[6,.18],[7,.25]]) {
      addSceneSphere(cx,5.15,cz,r,r*.85,r,5,8,T.smoke,7,part,[cx,4.96,cz]);
    }
    const wpX = mapX(96), wpZ = mapZ(91);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) {
        const x = wpX + (i - (3 - row) / 2) * .28, y = .15 + row * .24;
        const end = wpZ + .54 + .06 * ((i + row) % 3);
        rod([x,y,wpZ-.56], [x,y,end], .14, .135, T.darkWood, T.wood);
      }
    }

    /* ---------- 4. 后排木栏杆与灌木丛（2D x=104..238, y=89..91） ---------- */
    const railZ = mapZ(90); // -5.25
    for (let px = 106; px <= 236; px += 18) {
      addBox([mapX(px), 0.42, railZ], [0.14, 0.84, 0.14], T.wood);
    }
    const railX0 = mapX(104), railX1 = mapX(238);
    addBox([(railX0 + railX1) * 0.5, 0.62, railZ], [railX1 - railX0, 0.11, 0.09], T.wood);
    addBox([(railX0 + railX1) * 0.5, 0.30, railZ], [railX1 - railX0, 0.11, 0.09], T.wood);

    function addBush(x, z, s = 1) {
      addSceneSphere(x, .28*s, z, .59*s,.44*s,.52*s, 5,8,T.leaf,2);
      addSceneSphere(x-.39*s, .19*s, z+.12*s, .35*s,.32*s,.35*s, 4,7,T.deepLeaf,2);
      addSceneSphere(x+.36*s, .24*s, z+.18*s, .39*s,.35*s,.32*s, 5,7,T.newLeaf,2);
    }
    for (const [bpx, bpy, bs] of [
      [112, 87, 1.2], [128, 86, 1.1], [150, 87, 1.3], [172, 86, 1.15],
      [198, 87, 1.25], [220, 86, 1.15], [8, 92, 1.15], [312, 92, 1.2],
    ]) {
      addBush(mapX(bpx), mapZ(bpy) - 0.55, bs);
    }

    /* ---------- 5. 精致 3D 狗屋（严格对齐 2D: x=92..124 中心108, y=102..128） ---------- */
    const kx = mapX(108);         // -3.25
    const kz = mapZ(117);         // -0.57（门前在 mapZ(128) ≈ +1.33，与农舍隔着宽敞小径与草地！）
    addBox([kx, 0.08, kz], [2.16, 0.16, 2.24], T.darkWood);
    addBox([kx, 0.08, kz + 1.18], [1.62, 0.13, 0.34], T.step);
    // 凹陷拱门空腔四墙
    addBox([kx, 0.72, kz - 1.00], [2.04, 1.22, 0.18], [T.wood, T.wood, T.wood, T.wood, T.interior, T.wood]);
    addBox([kx - 0.93, 0.72, kz], [0.18, 1.22, 1.94], [T.interior, T.wood, T.wood, T.wood, T.wood, T.wood]);
    addBox([kx + 0.93, 0.72, kz], [0.18, 1.22, 1.94], [T.wood, T.interior, T.wood, T.wood, T.wood, T.wood]);
    addBox([kx, 0.16, kz - 0.04], [1.72, 0.06, 1.80], T.interior);
    addBox([kx - 0.68, 0.72, kz + 0.95], [0.48, 1.22, 0.18], [T.darkWood, T.wood, T.wood, T.wood, T.wood, T.interior]);
    addBox([kx + 0.68, 0.72, kz + 0.95], [0.48, 1.22, 0.18], [T.wood, T.darkWood, T.wood, T.wood, T.wood, T.interior]);
    // 犬舍拱门的内缘与外圈共用弧线，正反山墙封到瓦底。
    for (const side of [-1,1]) {
      addBox([kx+side*.46,.47,kz+1.035],[.10,.66,.09],T.darkWood);
      const z = kz + side * 1.035;
      pushSceneTri([kx-1.02,1.32,z], [kx+1.02,1.32,z], [kx,2.12,z], T.wood, 0, [kx,1,kz]);
      addBox([kx+side*.968,.72,kz+1.01],[.12,1.24,.12],T.darkWood);
    }
    const arch = (i, r) => [kx + Math.cos(i*Math.PI/10)*r,.80 + Math.sin(i*Math.PI/10)*r,kz+1.08];
    for (let i = 0; i < 10; i++) {
      const a = arch(i,.41), b = arch(i+1,.41), c = arch(i,.51), d = arch(i+1,.51);
      const top = p => [p[0],1.33,kz+1.04];
      pushSceneTri(a,c,b,T.darkWood,0);
      pushSceneTri(b,c,d,T.darkWood,0);
      pushSceneTri(c,top(c),d,T.wood,0);
      pushSceneTri(d,top(c),top(d),T.wood,0);
    }
    addBox([kx, 1.56, kz + 1.05], [0.60, 0.28, 0.08],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.sign, T.darkWood], { stretch: true });
    // 室内狗垫 + 门口狗碗
    addBox([kx, 0.24, kz - 0.18], [1.20, 0.12, 1.12], T.cushion, { stretch: true });
    rod([kx-.74,.02,kz+1.42],[kx-.74,.18,kz+1.42],.24,.19,T.shutter,T.kibble,12);
    tiledRoof(kx, 2.17, kz, 2.62, 1.34, .95, 4, 7, true);

    // 狗屋右前角摇曳小提灯
    const lx = kx + 1.34, lz = kz + 1.08;
    addBox([lx - 0.11, 1.28, lz], [0.28, 0.07, 0.07], T.metal);
    addBox([lx, 1.17, lz], [0.05, 0.18, 0.05], T.metal, { part: 1, pivot: [lx, 1.28, lz] });
    addBox([lx, 1.05, lz], [0.20, 0.06, 0.20], T.metal, { part: 1, pivot: [lx, 1.28, lz], stretch: true });
    addBox([lx, 0.92, lz], [0.16, 0.22, 0.16], T.lantern, { part: 1, pivot: [lx, 1.28, lz], tag: 5, stretch: true });
    addBox([lx, 0.79, lz], [0.18, 0.05, 0.18], T.metal, { part: 1, pivot: [lx, 1.28, lz], stretch: true });

    // 守在狗屋门口的 3D 小柴犬（对应 2D 狗屋 NPC）
    const dx = kx + 0.78, dz = kz + 1.54;
    addBox([dx, 0.30, dz], [0.38, 0.34, 0.52],
      [T.dogFur, T.dogFur, T.dogFur, T.dogCream, T.dogCream, T.dogFur],
      { rot: [0, 0.24, 0], part: 2, pivot: [dx, 0.10, dz], stretch: true });
    addBox([dx + 0.05, 0.47, dz + 0.15], [0.34, 0.09, 0.30], T.collar,
      { rot: [0, 0.24, 0], part: 3, pivot: [dx, 0.47, dz + 0.11], stretch: true });
    addBox([dx + 0.07, 0.66, dz + 0.20], [0.42, 0.38, 0.40],
      [T.dogFur, T.dogFur, T.dogFur, T.dogCream, T.dogFace, T.dogFur],
      { rot: [0.04, 0.24, 0], part: 3, pivot: [dx, 0.47, dz + 0.11], stretch: true });
    addBox([dx + 0.12, 0.56, dz + 0.41], [0.19, 0.11, 0.11], T.dogCream,
      { rot: [0.04, 0.24, 0], part: 3, pivot: [dx, 0.47, dz + 0.11], stretch: true });
    addBox([dx + 0.14, 0.59, dz + 0.47], [0.07, 0.05, 0.05], T.interior,
      { rot: [0.04, 0.24, 0], part: 3, pivot: [dx, 0.47, dz + 0.11], stretch: true });
    addBox([dx - 0.06, 0.89, dz + 0.19], [0.12, 0.17, 0.10], T.dogFur,
      { rot: [0.04, 0.24, 0.16], part: 3, pivot: [dx, 0.47, dz + 0.11], stretch: true });
    addBox([dx + 0.22, 0.89, dz + 0.15], [0.12, 0.17, 0.10], T.dogFur,
      { rot: [0.04, 0.24, -0.16], part: 3, pivot: [dx, 0.47, dz + 0.11], stretch: true });
    addBox([dx - 0.07, 0.11, dz + 0.21], [0.12, 0.22, 0.14], T.dogCream, { rot: [0, 0.24, 0], stretch: true });
    addBox([dx + 0.18, 0.11, dz + 0.15], [0.12, 0.22, 0.14], T.dogCream, { rot: [0, 0.24, 0], stretch: true });
    addBox([dx - 0.13, 0.10, dz - 0.12], [0.16, 0.19, 0.20], T.dogFur, { rot: [0, 0.24, 0], stretch: true });
    addBox([dx + 0.13, 0.10, dz - 0.16], [0.16, 0.19, 0.20], T.dogFur, { rot: [0, 0.24, 0], stretch: true });
    addBox([dx - 0.09, 0.45, dz - 0.28], [0.12, 0.28, 0.12], T.dogFur,
      { rot: [-0.45, 0.24, 0], part: 4, pivot: [dx - 0.06, 0.35, dz - 0.22], stretch: true });

    /* ---------- 6. 石砌水井（严格对齐 2D: x=148..174 中心161, y=102..128） ---------- */
    const wx = mapX(161);         // +0.06
    const wz = mapZ(117);         // -0.57（正好在狗屋右侧，中间宽敞走廊给宠物穿梭！）
    // 三圈错缝砌石，上沿略微外挑，向内留出真实井口。
    for (let row = 0; row < 3; row++) {
      const rim = row === 2, radius = rim ? .69 : .66;
      for (let i = 0; i < 14; i++) {
        const a = (i + row / 2) * Math.PI / 7;
        const tile = rim || (i + row * 3) % 5 === 0 ? T.paleStone : T.stone;
        addBox([wx + Math.sin(a)*radius, .15 + row*.30 - (rim ? .048 : 0), wz + Math.cos(a)*radius],
          [rim ? .345 : .312, rim ? .20 : .292, rim ? .34 : .274], tile, { rot: [0,a,0] });
      }
    }
    rod([wx,.36,wz],[wx,.52,wz],.57,.57,T.water,T.water,14);
    for (const side of [-1,1]) {
      const x = wx + side*.69;
      addBox([x,1.47,wz],[.15,1.43,.18],T.darkWood);
      addBox([x,.92,wz],[.21,.24,.24],T.wood);
      addBox([x,2.06,wz],[.16,.13,1.65],T.wood);
      for (const dir of [-1,1]) {
        addBox([x,1.82,wz+dir*.29],[.10,.11,.68],T.darkWood,{rot:[-dir*.75,0,0]});
      }
    }
    rod([wx-.98,1.54,wz],[wx+.89,1.54,wz],.079,.079,T.wood,T.brass);
    rod([wx-.18,1.54,wz],[wx+.18,1.54,wz],.112,.112,T.straw);
    rod([wx,1.49,wz],[wx,.93,wz],.022,.022,T.brass);
    rod([wx,.64,wz],[wx,.94,wz],.165,.21,T.wood,T.interior,10);
    for (const y of [.69,.89]) rod([wx,y,wz],[wx,y+.038,wz],.21,.21,T.metal,T.wood,10);
    addBox([wx-.94,1.38,wz],[.07,.37,.065],T.metal);
    rod([wx-.94,1.21,wz],[wx-1.14,1.21,wz],.05,.05,T.wood);
    tiledRoof(wx,2.54,wz,2.10,.97,.55,3,6,false,true);

    /* ---------- 7. 温暖篝火（严格对齐 2D: x=206, y=134） ---------- */
    const fx = mapX(206);         // +2.88
    const fz = mapZ(134);         // +2.37
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + .2;
      addSceneSphere(fx+Math.cos(a)*.71,.12,fz+Math.sin(a)*.71,
        .23,.16+(i%3)*.017,.21,4,7,i%3 ? T.stone : T.paleStone);
    }
    for (const a of [.34, 2.44, 4.53]) {
      const end = (r, y) => [fx+r*Math.cos(a), y, fz+r*Math.sin(a)];
      rod(end(.57,.12),end(-.12,.46),.105,.09,T.darkWood,T.wood);
    }
    for (const [offset, h, r] of [[0,.98,.28],[.22,.61,.16],[-.19,.72,.18]]) {
      addSceneCone(fx+offset,.23,fz,r,r,h,7,T.fire,6,null,5,[fx,.15,fz]);
    }

    /* ---------- 8. 草垛、风铃橡树与围栏 ---------- */
    const hayX = mapX(248), hayZ = mapZ(97);
    rod([hayX,0,hayZ],[hayX,.84,hayZ],.78,.65,T.straw,T.straw,12);
    rod([hayX,.81,hayZ],[hayX,1.42,hayZ],.73,.18,T.straw,T.straw,12);
    rod([hayX,.59,hayZ],[hayX,.65,hayZ],.71,.70,T.wood,T.straw,12);

    const tx = mapX(288), tz = mapZ(100);
    const chx = mapX(262), chz = tz + .52;
    const fork = [tx+.08,2.52,tz];
    rod([tx,0,tz],fork,.51,.33,T.darkWood, T.darkWood,10);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4;
      rod([tx,.64,tz],[tx+.84*Math.cos(a),.04,tz+.73*Math.sin(a)],.32,.12,T.darkWood);
    }
    rod(fork,[tx-.24,4.66,tz],.34,.21,T.darkWood);
    rod(fork,[chx,2.78,chz],.24,.14,T.darkWood);
    rod([chx,2.78,chz],[chx-.45,3.68,chz],.15,.09,T.darkWood);
    for (const [dx,dz] of [[1.58,.89],[1.29,-1.32],[-.95,-1.24],[.15,1.66]]) {
      rod(fork,[tx+dx,3.74,tz+dz],.25,.11,T.darkWood);
    }
    const bellPivot = [chx,2.68,chz];
    addBox([chx,2.50,chz],[.035,.37,.035],T.metal,{part:8,pivot:bellPivot});
    addSceneSphere(chx,2.30,chz,.16,.16,.16,5,8,T.brass,0,8,bellPivot);
    addBox([chx,2.00,chz],[.10,.31,.04],T.bone,{part:8,pivot:bellPivot,stretch:true});

    // 错开树冠的体积和明度，留出枝下的风铃与节日挂饰。
    for (const [x,y,z,r,h,tile] of [
      [0,4.16,0,2.06,1.61,T.leaf], [-1.56,3.92,.68,1.31,1.07,T.leaf],
      [-1.21,4.13,-1.05,1.47,1.18,T.deepLeaf], [1.50,3.9,-.78,1.34,1.16,T.leaf],
      [1.36,4.13,1.12,1.29,1.21,T.leaf], [-.22,3.94,1.5,1.23,.93,T.deepLeaf],
      [.59,5.08,-.64,1.65,1.29,T.leaf], [-.68,5.16,.37,1.62,1.31,T.newLeaf],
      [.64,4.86,1.02,1.12,.93,T.newLeaf], [-1.97,4.16,1.18,.85,.71,T.newLeaf],
    ]) {
      addSceneSphere(tx+x,y,tz+z,r,h,r*.94,6,9,tile,2);
    }

    // 右侧围栏（2D x=232..316, y=104）
    const fZ = mapZ(104);
    for (let px = 234; px <= 314; px += 16) {
      addBox([mapX(px), 0.42, fZ], [0.14, 0.84, 0.14], T.wood);
    }
    const fX0 = mapX(232), fX1 = mapX(316);
    addBox([(fX0 + fX1) * 0.5, 0.62, fZ], [fX1 - fX0, 0.11, 0.09], T.wood);
    addBox([(fX0 + fX1) * 0.5, 0.30, fZ], [fX1 - fX0, 0.11, 0.09], T.wood);

    const festivalBranches = [
      [-2.24, 3.06, 1.38], [-0.38, 3.04, 2.12], [1.72, 3.04, 1.62], [2.18, 3.08, -0.78],
    ];
    if (['spring', 'lantern', 'midautumn', 'halloween', 'dragonboat', 'qixi'].includes(live.festival)) {
      for (const [dx, y, dz] of festivalBranches) {
        const dy = y - 2.86, span = Math.hypot(dx, dz);
        addBox([tx + dx / 2, 2.86 + dy / 2, tz + dz / 2], [Math.hypot(span, dy) + .12, .20, .20], T.darkWood,
          { rot: [0, Math.atan2(-dz, dx), Math.atan2(dy, span)] });
      }
    }
    function festivalString(tiles) {
      const p=t=>[hx-2.34+4.68*t,2.66-.19*Math.sin(t*Math.PI),hFrontZ+.71];
      for(let i=0;i<8;i++) {
        rod(p(i/8),p((i+1)/8),.019,.019,T.darkWood);
        if(!i) continue;
        const pin=p(i/8),[tile,tag]=tiles[i%tiles.length];
        addFestivalLantern(pin,tile,tag,.45);
      }
    }

    function tieFestivalRibbons(tile, width) {
      for (const i of [0, 2, 3]) {
        const [dx, y, dz] = festivalBranches[i];
        const pivot = [tx + dx * .72, 2.86 + (y - 2.86) * .72, tz + dz * .72];
        addBox([pivot[0], pivot[1] - .29, pivot[2]], [width, .60, .06], tile,
          { part: 8, pivot, stretch: true });
      }
    }
    /* ---------- 9. 节日装扮 ---------- */
    if (live.festival === 'spring') {
      const addRedLantern3d = (x, y, z, scale) => addFestivalLantern([x, y, z], T.redLantern, 16, scale, T.couplet);
      // 农舍门框左右春联 + 门楣横批 + 门心菱形「福」字
      addBox([doorX - 0.60, 1.08, hFrontZ + 0.06], [0.20, 1.32, 0.06], T.couplet, { stretch: true });
      addBox([doorX + 0.60, 1.08, hFrontZ + 0.06], [0.20, 1.32, 0.06], T.couplet, { stretch: true });
      addBox([doorX, 1.96, hFrontZ + 0.06], [1.22, 0.24, 0.06], T.banner, { stretch: true });
      addBox([doorX, 1.12, hFrontZ + 0.15], [0.38, 0.38, 0.04], T.fuDiamond, { rot: [0, 0, Math.PI / 4], stretch: true });
      // 两盏红宫灯，鞭炮从右檐一直垂到地面。
      addRedLantern3d(hx - 2.04, 2.66, hFrontZ + 0.46, 1.12);
      addRedLantern3d(hx + 2.04, 2.66, hFrontZ + 0.46, 1.12);
      const firecrackerX = mapX(farmFirecrackerSegments[0][0]), firecrackerZ = hFrontZ + .36;
      rod([firecrackerX,.12,firecrackerZ],[firecrackerX,2.7,firecrackerZ],.024,.024,T.darkWood);
      for(let i=0;i<14;i++) {
        const s=i%2?1:-1, y=2.47-i*.161;
        const a=[firecrackerX,y,firecrackerZ],b=[firecrackerX+.123*s,y-.206,firecrackerZ+.049];
        rod(a,b,.061,.067,T.couplet,T.brass,8);
        rod(mix3(a,b,.75),mix3(a,b,.86),.069,.069,T.brass);
      }
      // 门阶两侧年宵金桔盆栽
      for (const side of [-0.94, 0.94]) {
        const kx0 = doorX + side, kz0 = hFrontZ + 0.42;
        rod([kx0,.02,kz0],[kx0,.298,kz0],.183,.242,T.roof,T.dirt,10);
        rod([kx0,.24,kz0],[kx0,.304,kz0],.256,.256,T.tileLight,T.dirt,10);
        rod([kx0,.27,kz0],[kx0,.58,kz0],.041,.029,T.darkWood);
        addSceneSphere(kx0,.628,kz0,.324,.32,.29,6,9,T.deepLeaf);
        for(let i=0;i<8;i++) {
          const a=i*2.4;
          addSceneSphere(kx0+.262*Math.sin(a),.47+.044*i,kz0+.24*Math.cos(a),.076,.082,.076,4,7,T.carrot);
        }
      }
      // 狗屋过年（左前檐迷你红灯笼 + 门楣迷你福字）
      addRedLantern3d(kx - 1.16, 1.34, kz + 1.10, 0.82);
      addBox([kx, 1.36, kz + 1.08], [0.24, 0.24, 0.04], T.fuDiamond, { rot: [0, 0, Math.PI / 4], stretch: true });
      for (const [dx, y, dz] of festivalBranches) addRedLantern3d(tx + dx, y, tz + dz, 1);
      tieFestivalRibbons(T.couplet, .11);
    } else if (live.festival === 'christmas') {
      // 圣诞节：门口花环、礼盒、雪人与屋旁两棵小松树。
      addBox([doorX, 1.18, hFrontZ + 0.15], [0.58, 0.58, 0.08], T.wreath, { stretch: true });
      festivalString([[T.xmasStar,17],[T.redLantern,16]]);
      // 门阶两侧礼物堆
      for (const [side, t1, t2] of [[-0.96, T.giftRed, T.giftGreen], [0.96, T.giftGreen, T.giftRed]]) {
        const gx = doorX + side, gz = hFrontZ + 0.46;
        addBox([gx, 0.24, gz], [0.48, 0.46, 0.48], t1, { stretch: true });
        addBox([gx + 0.06, 0.60, gz], [0.30, 0.28, 0.30], t2, { rot: [0, 0.25, 0], stretch: true });
      }
      // 狗屋迷你花环 + 狗屋旁像素小雪人
      addBox([kx, 1.38, kz + 1.08], [0.34, 0.34, 0.06], T.wreath, { stretch: true });
      const smx = mapX(farmChristmasSnowman.x), smz = mapZ(farmChristmasSnowman.y);
      addSceneSphere(smx, .53, smz, .60, .55, .50, 8, 12, T.snowmanSnow);
      addSceneSphere(smx, 1.30, smz, .41, .40, .39, 8, 12, T.snowmanSnow);
      addBox([smx, 1.66, smz], [.99, .11, .88], T.interior);
      addBox([smx, 1.86, smz], [.67, .34, .63], T.interior);
      addBox([smx, 1.75, smz], [.69, .11, .65], T.couplet);
      addSceneSphere(smx, 1.00, smz, .43, .11, .41, 5, 12, T.couplet);
      addBox([smx + .26, .81, smz + .39], [.21, .38, .09], T.couplet, { rot: [0, -.20, .20] });
      for (const side of [-1, 1]) {
        addBox([smx + side * .15, 1.40, smz + .34], [.11, .11, .09], T.interior);
        addBox([smx + side * .13, 1.15, smz + .34], [.07, .07, .07], T.interior);
        addBox([smx + side * .65, .79, smz], [.67, .08, .10], T.darkWood, { rot: [0, 0, side * .38] });
        addBox([smx + side * .84, .95, smz], [.08, .27, .08], T.wood, { rot: [0, 0, side * .22] });
      }
      addBox([smx, 1.12, smz + .36], [.07, .07, .08], T.interior);
      addBox([smx + .02, 1.29, smz + .47], [.14, .13, .23], T.carrot);
      addBox([smx + .02, 1.28, smz + .60], [.08, .08, .09], T.carrot);
      for (const y of [.45, .67]) addBox([smx, y, smz + .47], [.11, .11, .07], T.interior);
      for (const [px, py, h] of farmChristmasTrees) {
        const x = mapX(px), z = mapZ(py), s = h / 16;
        addBox([x, .16, z], [.47, .31, .47], T.roof);
        addBox([x, .32, z], [.16, .38, .16], T.darkWood);
        for (const [dy, r, ht] of [[.35, .62, .82], [.65, .49, .73], [.93, .34, .63]]) {
          addSceneCone(x, dy * s, z, r * s, r * s, ht * s, 8, T.pine, 0, T.leaf);
          for (let i = 0; i < 4; i++) {
            const a = (i + dy) * Math.PI / 2, radius = r * s * .87;
            addBox([x + Math.cos(a) * radius, (dy + .12) * s, z + Math.sin(a) * radius],
              [.13, .13, .13], i % 2 ? T.redLantern : T.xmasStar, { tag: i % 2 ? 16 : 17, stretch: true });
          }
        }
        addBox([x, 1.60 * s, z], [.23, .23, .10], T.xmasStar, { rot: [0, 0, Math.PI / 4], tag: 17, stretch: true });
      }
    } else if (live.festival === 'halloween') {
      festivalString([[T.pumpkin3d,17],[T.violetGlow,18]]);
      pumpkin(doorX-.96,.31,hFrontZ+.53,.369);
      pumpkin(doorX+.96,.362,hFrontZ+.53,.445);
      pumpkin(hx-1.94,.236,hFrontZ+.46,.291);
      pumpkin(kx-1.04,.17,kz+1.36,.21);
      // 大树悬吊发光小幽灵 + 南瓜灯 + 树根紫光蘑菇簇
      for (const i of [0, 2, 3]) {
        const [dx, y, dz] = festivalBranches[i];
        addFestivalLantern([tx + dx, y, tz + dz], T.ghostCharm, 18, .9);
      }
      const [dx, y, dz] = festivalBranches[1];
      addFestivalLantern([tx + dx, y, tz + dz], T.pumpkin3d, 17);
      for (const [ox, oz] of [[-0.95, 0.92], [0.95, 0.85]]) {
        rod([tx+ox,0,tz+oz],[tx+ox,.276,tz+oz],.116,.058,T.snowmanSnow);
        addSceneDome(tx+ox,.25,tz+oz,.274,.269,.24,10,T.violetGlow,18);
      }
    } else if (live.festival === 'midautumn') {
      // 中秋节：屋檐暖黄玉兔纸灯 + 门心圆月金牌 + 门前赏月月饼茶几 + 满树金桂与暖黄圆月灯
      const addMoonLantern = (x, y, z, scale) => addFestivalLantern([x, y, z], T.moonLantern, 17, scale);
      addMoonLantern(hx - 2.04, 2.66, hFrontZ + 0.46, 1.08);
      addMoonLantern(hx + 2.04, 2.66, hFrontZ + 0.46, 1.08);
      addBox([doorX, 1.18, hFrontZ + 0.15], [0.42, 0.42, 0.05], T.xmasStar, { stretch: true });
      // 赏月小茶几 + 月饼与白瓷茶壶
      const tbx = doorX + 1.12, tbz = hFrontZ + 0.56;
      addBox([tbx, 0.34, tbz], [0.88, 0.10, 0.58], T.wood);
      addBox([tbx - 0.34, 0.16, tbz], [0.10, 0.32, 0.46], T.darkWood);
      addBox([tbx + 0.34, 0.16, tbz], [0.10, 0.32, 0.46], T.darkWood);
      rod([tbx-.196,.388,tbz],[tbx-.196,.423,tbz],.187,.214,T.plaster);
      rod([tbx-.196,.425,tbz],[tbx-.196,.537,tbz],.158,.15,T.wood,T.brass,12);
      addSceneSphere(tbx+.165,.528,tbz,.168,.127,.146,6,10,T.snowmanSnow);
      rod([tbx+.093,.52,tbz],[tbx-.054,.637,tbz],.071,.035,T.snowmanSnow);
      rod([tbx+.165,.643,tbz],[tbx+.165,.683,tbz],.116,.079,T.snowmanSnow);
      addSceneSphere(tbx+.165,.695,tbz,.039,.035,.039,4,6,T.brass);
      addMoonLantern(kx - 1.14, 1.34, kz + 1.10, 0.80);
      for (const [dx, y, dz] of festivalBranches) {
        addMoonLantern(tx + dx, y, tz + dz, .98);
      }
      const rx = mapX(37), rz = mapZ(99);
      rabbit(rx,rz);
      // 树冠金桂点缀块
      for (const [ox, oy, oz] of [[-1.30, 4.42, 1.38], [0.85, 4.55, 1.32], [1.82, 3.85, 0.65]]) {
        addBox([tx + ox, oy, tz + oz], [0.68, 0.46, 0.62], T.goldOsmanthus, { stretch: true });
      }
    } else if (live.festival === 'lantern') {
      // 元宵节：多彩粉/金/天青游园花灯 + 门口汤圆碗 + 树梢带谜条花灯
      const addColorLantern = (x, y, z, tile, tag, scale, slip) => addFestivalLantern([x, y, z], tile, tag, scale, slip ? T.riddle : null);
      addColorLantern(hx - 2.04, 2.66, hFrontZ + 0.46, T.pinkLantern, 18, 1.06, false);
      addColorLantern(hx - 0.72, 2.59, hFrontZ + 0.72, T.moonLantern, 17, 0.86, false);
      addColorLantern(hx + 0.72, 2.59, hFrontZ + 0.72, T.cyanLantern, 19, 0.86, false);
      addColorLantern(hx + 2.04, 2.66, hFrontZ + 0.46, T.redLantern,  16, 1.06, false);
      const bowlX=doorX+.996,bowlZ=hFrontZ+.58;
      rod([bowlX,.05,bowlZ],[bowlX,.276,bowlZ],.136,.343,T.mtnFar,T.plaster,16);
      rod([bowlX,.262,bowlZ],[bowlX,.303,bowlZ],.35,.35,T.plaster,T.mtnFar,16);
      for(const dx of [-.147,0,.147]) addSceneSphere(bowlX+dx,.316,bowlZ+(dx ? .064 : -.088),.101,.092,.102,5,8,T.snowmanSnow);
      addColorLantern(kx - 1.14, 1.34, kz + 1.10, T.pinkLantern, 18, 0.82, true);
      const styles = [[T.pinkLantern, 18], [T.moonLantern, 17], [T.cyanLantern, 19], [T.redLantern, 16]];
      festivalBranches.forEach(([dx, y, dz], i) => addColorLantern(tx + dx, y, tz + dz, ...styles[i], .98, true));
      const sx = mapX(farmRiddleStand.x), sz = mapZ(farmRiddleStand.y);
      for (const dx of [-.62, .62]) addBox([sx + dx, .69, sz], [.12, 1.38, .18], T.darkWood);
      for(const s of [-1,1]) {
        addBox([sx,1.442,sz+s*.204],[1.82,.127,.508],T.ridge,{rot:[s*.385,0,0]});
        rod([sx-.92,1.375,sz+.409*s],[sx+.92,1.375,sz+.409*s],.045,.045,T.brass);
      }
      rod([sx-.977,1.56,sz],[sx+.977,1.56,sz],.076,.076,T.couplet,T.brass,10);
      festivalKite([sx,1.622,sz],[sx-.94,7.33,sz-1.14],true);
      addBox([sx, 1.16, sz], [1.28, .06, .06], T.wood);
      addBox([sx, .40, sz], [1.43, .10, .40], T.wood);
      for (const dx of [-.41, 0, .41]) {
        addBox([sx + dx, .91, sz + .04], [.29, .48, .04], T.riddle,
          { part: 1, pivot: [sx + dx, 1.16, sz], stretch: true });
      }
    } else if (live.festival === 'dragonboat') {
      // 端午节：门侧艾草菖蒲束 + 门楣五彩香囊 + 竹篮青叶粽子 + 大树五彩长命缕与淡玉灯
      for(const side of [-1,1]) {
        const x=doorX+.65*side,z=hFrontZ+.163;
        for(let j=-3;j<=3;j++)
          rod([x,1.61,z],[x+j*.077,.785+.052*Math.abs(j),z+.189+.084*Math.cos(2*j)],.055,.004,j%2?T.leaf:T.deepLeaf);
        rod([x,1.441,z+.024],[x,1.542,z+.024],.107,.084,T.couplet);
      }
      addBox([doorX, 1.94, hFrontZ + 0.12], [0.30, 0.34, 0.14], T.sachet, { part: 1, pivot: [doorX, 2.12, hFrontZ + 0.12], stretch: true });
      const basketX = mapX(farmZongziBasket.x), basketZ = mapZ(farmZongziBasket.y);
      rod([basketX,.02,basketZ],[basketX,.268,basketZ],.464,.574,T.wood,T.darkWood,14);
      for(const y of [.074,.173,.274]) {
        const r=.48+.443*y;
        rod([basketX,y,basketZ],[basketX,y+.033,basketZ],r,r,T.brass,T.dirt,14);
      }
      const arch=a=>[basketX+.536*Math.cos(a),.28+.588*Math.sin(a),basketZ];
      for(let i=0;i<12;i++)rod(arch(i*Math.PI/12),arch((i+1)*Math.PI/12),.036,.036,T.wood);
      for (const [dx, dz] of [[-.24, -.12], [.24, -.08], [0, .19]]) {
        addSceneCone(basketX + dx, .28, basketZ + dz, .25, .24, .39, 3, T.zongziLeaf);
      }
      const plateX = mapX(farmZongziPlate.x), plateZ = mapZ(farmZongziPlate.y);
      addBox([plateX, .06, plateZ], [.70, .11, .47], T.bowl);
      addSceneCone(plateX - .16, .12, plateZ, .26, .24, .34, 3, T.zongziLeaf);
      addBox([plateX + .13, .17, plateZ], [.22, .16, .20], T.smoke);
      const bx = mapX(190), bz = mapZ(109);
      addBox([bx, .09, bz], [.86, .18, .48], T.darkWood);
      addBox([bx, .25, bz], [1.44, .18, .36], T.roof);
      addBox([bx, .37, bz], [1.34, .10, .38], T.banner, { stretch: true });
      addBox([bx + .70, .52, bz], [.20, .40, .24], T.zongziLeaf, { rot: [0, 0, -.24] });
      addBox([bx + .79, .72, bz], [.32, .23, .23], T.zongziLeaf);
      addBox([bx - .70, .41, bz], [.15, .29, .20], T.zongziLeaf, { rot: [0, 0, .40] });
      for (const dx of [-.40, 0, .40]) addBox([bx + dx, .38, bz + .20], [.06, .11, .52], T.wood, { rot: [.42, .23, 0] });
      for (const dx of [-2.04, 2.04]) {
        addBox([hx + dx, 2.26, hFrontZ + .40], [.16, .68, .08], T.sachet,
          { part: 8, pivot: [hx + dx, 2.60, hFrontZ + .40], stretch: true });
      }
      tieFestivalRibbons(T.sachet, .15);
      for (const i of [1, 3]) {
        const [dx, y, dz] = festivalBranches[i];
        addFestivalLantern([tx + dx, y, tz + dz], T.cyanLantern, 19, .88);
      }
    } else if (live.festival === 'qixi') {
      festivalString([[T.violetGlow,18],[T.pinkLantern,18],[T.cyanLantern,19]]);
      addBox([doorX, 1.18, hFrontZ + 0.15], [0.36, 0.36, 0.05], T.pinkLantern, { rot: [0, 0, Math.PI / 4], tag: 18, stretch: true });
      for (let i = 0; i < 5; i++) {
        const fx0 = mapX(120 + i * 24);
        addBox([fx0, 0.56, railZ + 0.10], [0.14, 0.32, 0.04], i % 2 ? T.pinkLantern : T.cyanLantern, { stretch: true });
      }
      festivalBranches.forEach(([dx, y, dz], i) => addFestivalLantern([tx + dx, y, tz + dz],
        i % 2 ? T.violetGlow : T.pinkLantern, 18, .94, i % 2 ? T.pinkLantern : T.cyanLantern));
    } else if (farmCalendarFestivalProps[live.festival]) {
      const fest = live.festival;
      const prop = farmCalendarFestivalProps[fest];
      const x = mapX(prop.x), z = mapZ(prop.y);
      if (fest === 'newyear') {
        bell(x,z);
        festivalString([[T.cyanLantern,19],[T.moonLantern,17]]);
      } else if (fest === 'qingming') {
        addBox([x,.092,z],[1.03,.18,.566],T.darkWood);
        for(const side of [-1,1]) {
          const px=x+side*.362;
          rod([px,.107,z],[px,.493,z],.067,.053,T.wood);
          rod([px-side*.083,.426,z],[px-side*.151,.426,z],.24,.24,T.wood,T.brass,12);
        }
        rod([x-.44,.426,z],[x+.44,.426,z],.042,.042,T.brass);
        rod([x-.214,.426,z],[x+.214,.426,z],.173,.173,T.plaster);
        festivalKite([x,.586,z],[mapX(216),7.64,z-1.75],false);
        const plate = mapX(72), pz = mapZ(96) + .34;
        rod([plate,.045,pz],[plate,.131,pz],.339,.471,T.mtnFar,T.plaster,14);
        for(const dx of [-.21,0,.21]) addSceneSphere(plate+dx,.222,pz+(dx ? .086 : -.135),.149,.123,.143,6,9,T.leaf);
        for(const dx of [-1.98,1.98]) {
          const p=[hx+dx,2.62,hFrontZ+.48];
          for(let j=-1;j<=1;j++) {
            const end=[p[0]+j*.157,1.63+.18*Math.abs(j),p[2]+.142];
            rod(p,end,.019,.009,T.deepLeaf,T.deepLeaf,5,0,8,p);
            for(let i=1;i<6;i++) {
              const a=mix3(p,end,i*.144);
              rod(a,[a[0]+(i%2 ? .118 : -.118),a[1]-.211,a[2]+.044],.039,.006,i%2?T.leaf:T.newLeaf,T.leaf,5,0,8,p);
            }
          }
        }
      } else if (fest === 'laborday') {
        addBox([x, .12, z], [2.46, .24, 1.34], T.wood);
        addBox([x, .25, z], [2.25, .07, 1.13], T.dirt);
        for (const dz of [-.32, .26]) for (const dx of [-.77, -.27, .28, .77]) {
          for(let j=0;j<5;j++) {
            const a=j*2.4+dx;
            rod([x+dx,.287,z+dz],[x+dx+.179*Math.cos(a),.52+.128*Math.sin(2*a),z+dz+.179*Math.sin(a)],.074,.009,j%2?T.leaf:T.newLeaf);
          }
        }
        rod([x+1.54,.027,z],[x+1.54,.493,z],.241,.194,T.mtnFar,T.slate,12);
        rod([x+1.38,.18,z],[x+1.04,.536,z],.087,.039,T.metal);
        rod([x+1.074,.5,z],[x+1.01,.563,z],.039,.093,T.brass);
        for(let j=0;j<8;j++){
          const p=a=>[x+1.696+.19*Math.sin(a),.3+.175*Math.cos(a),z];
          rod(p(j*Math.PI/8),p((j+1)*Math.PI/8),.033,.033,T.metal);
        }
        addBox([x - 1.35, .47, z], [.07, .94, .07], T.wood, { rot: [0, 0, .25] });
        addBox([x - 1.22, .11, z], [.21, .23, .06], T.metal);
      } else if (fest === 'nationalday') {
        for (const dx of [-.45, .45]) addBox([x + dx, .30, z], [.11, .60, .15], T.darkWood);
        addBox([x, .73, z], [1.18, .62, .13], T.nationalSign, { stretch: true });
        for (const dx of [-.78, .78]) addFestivalFlowerPot(x + dx, z + .16, [T.flowerP, T.flowerY, T.carrot]);
        for (const [start, z0, y] of [[hx - 2, hFrontZ + .34, 2.55], [fX0 + .17, fZ + .10, .55]]) {
          for (let i = 0; i < 8; i++) {
            addBox([start + i * .56, y, z0], [.25, .22, .065], i % 2 ? T.xmasStar : T.couplet,
              { rot: [0, 0, Math.PI / 4], stretch: true });
          }
        }
      } else if (fest === 'chongyang') {
        for (const dx of [-.76, .76]) addFestivalFlowerPot(x + dx, z, [T.flowerY, T.xmasStar, T.smoke]);
        addBox([x, .19, z], [.77, .37, .60], T.darkWood);
        addBox([x, .39, z], [1.02, .12, .68], T.wood);
        addBox([x, .47, z], [.74, .06, .49], T.bowl);
        addBox([x, .56, z], [.55, .17, .36], T.smoke);
        addBox([x, .70, z], [.44, .12, .30], T.riddle, { stretch: true });
        addBox([x + .11, .82, z], [.06, .31, .05], T.wood);
        addBox([x + .20, .95, z], [.21, .14, .06], T.couplet, { stretch: true });
      }
    }

    // 鸡食槽（对齐 2D 障碍物 x=273..288, y=108..114）与 3 只小鸡（2D x=240..308, y=112..142）
    const trX = mapX(280), trZ = mapZ(111);
    addBox([trX, 0.18, trZ], [1.10, 0.34, 0.52],
      [T.wood, T.wood, T.kibble, T.darkWood, T.wood, T.wood]);
    for (const [qpx, qpy, qr] of [[256, 118, -0.6], [286, 126, 0.8], [268, 134, 2.1]]) {
      const qx = mapX(qpx), qz = mapZ(qpy);
      const pivot = [qx,.06,qz];
      const bead = (d,y,r,tile) => addSceneSphere(qx+Math.sin(qr)*d,y,qz+Math.cos(qr)*d,
        r,r,r,4,7,tile,0,9,pivot);
      bead(0,.18,.17,T.plaster);
      bead(.12,.32,.12,T.bone);
      bead(.11,.435,.058,T.roof);
      bead(.235,.32,.046,T.brass);
      for (const side of [-1,1]) {
        const x = qx + Math.sin(qr)*.174 + side*Math.cos(qr)*.10;
        const z = qz + Math.cos(qr)*.174 - side*Math.sin(qr)*.10;
        addSceneSphere(x,.342,z,.023,.023,.023,4,5,T.interior,0,9,pivot);
      }
    }

    /* ---------- 9. 边缘野花与碎石 ---------- */
    function addFlower(x, z, petal, h = .24) {
      addBox([x,h/2,z],[.035,h,.035],T.deepLeaf,{tag:1});
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4;
        addBox([x+.073*Math.sin(a),h,z+.073*Math.cos(a)],[.091,.056,.12],petal,
          {rot:[-.38,a,0]});
      }
      addSceneSphere(x,h+.035,z,.06,.05,.06,4,6,T.brass);
    }
    // 对齐 2D FARM.flowers
    const flowers = [
      [13, 110, T.flowerY], [25, 137, T.flowerP], [40, 154, T.flowerY], [104, 143, T.flowerP],
      [151, 148, T.flowerY], [179, 156, T.flowerP], [225, 113, T.flowerY], [245, 114, T.flowerP],
      [254, 146, T.flowerY], [279, 169, T.flowerP], [304, 141, T.flowerY], [16, 168, T.flowerP],
    ];
    for (const [px, py, tile] of flowers) {
      const x = mapX(px), z = mapZ(py);
      addFlower(x,z,tile);
      addFlower(x+.23,z+.14,T.plaster,.18);
      for (const dir of [-1,1]) {
        addBox([x+dir*.10,.09,z],[.06,.23,.09],T.leaf,{rot:[.3,0,dir*.83],tag:1});
      }
    }
    for (const [px,py] of [[84,132],[126,131],[146,130],[174,130],[218,140],[295,108]]) {
      addSceneSphere(mapX(px),.04,mapZ(py),.17,.095,.13,4,7,T.stone);
    }
    // 四角的低灌木在宠物可行走范围以外。
    for (const [x,z,s] of [[-11.7,-5,1.45],[-11.3,-4,1],[-11.9,4.5,1.4],
      [-11.5,5.4,.86],[-10.8,9.8,1.3],[-9.8,10,.85],[11.38,-3,1.7],
      [11.66,-1.8,1],[11.6,7,1.7],[11,8.14,1.12],[10.46,8.64,.78]]) {
      addBush(x,z,s);
    }

    /* ---------- 10. 远山与山脚松林 ---------- */
    // 构造一座带斜向山脊棱面的 3D 山峰（严格位于屋后 Z ∈ [-15.0, -9.6]，齐平 26×26 正方底座边缘！）
    function addAlpinePeak(apexX, apexY, apexZ, wL, wR, dFront, tile, tag, ridgeTilt = 0, maxFrontZ = -9.6) {
      const clampX = x => Math.max(BOARD_MIN_X, Math.min(BOARD_MAX_X, x));
      const clampZ = z => Math.max(BOARD_MIN_Z, Math.min(maxFrontZ, z));
      const ax = clampX(apexX), az = clampZ(apexZ);
      const xL = clampX(apexX - wL), xR = clampX(apexX + wR);
      const zBack = BOARD_MIN_Z;
      const zFront = clampZ(apexZ + dFront);
      const zMid = clampZ((zBack + zFront) * 0.52);

      const apex = [ax, apexY, az];
      const shoulderL = [clampX(ax - wL * 0.48), apexY * (0.56 + ridgeTilt), clampZ(az + dFront * 0.28)];
      const shoulderR = [clampX(ax + wR * 0.48), apexY * (0.52 - ridgeTilt), clampZ(az + dFront * 0.32)];

      const bL  = [xL, 0, zMid];
      const bFL = [clampX(ax - wL * 0.45), 0, zFront];
      const bFC = [clampX(ax + (wR - wL) * 0.12), 0, zFront];
      const bFR = [clampX(ax + wR * 0.48), 0, zFront];
      const bR  = [xR, 0, zMid];
      const bBR = [xR, 0, zBack];
      const bBC = [ax, 0, zBack];
      const bBL = [xL, 0, zBack];

      const inner = [ax, 0.2, Math.max(BOARD_MIN_Z + 0.2, (zBack + zFront) * 0.5)];
      // 正面与两侧受光/背阴斜坡棱面（自动朝外）
      pushSceneTri(apex, bL, shoulderL, tile, tag, inner);
      pushSceneTri(apex, shoulderL, bFC, tile, tag, inner);
      pushSceneTri(shoulderL, bL, bFL, tile, tag, inner);
      pushSceneTri(shoulderL, bFL, bFC, tile, tag, inner);

      pushSceneTri(apex, bFC, shoulderR, tile, tag, inner);
      pushSceneTri(apex, shoulderR, bR, tile, tag, inner);
      pushSceneTri(shoulderR, bFC, bFR, tile, tag, inner);
      pushSceneTri(shoulderR, bFR, bR, tile, tag, inner);

      // 背面齐平箱庭切面（旋转到背面一样规整利落！）
      pushSceneTri(apex, bR, bBR, tile, tag, inner);
      pushSceneTri(apex, bBR, bBC, tile, tag, inner);
      pushSceneTri(apex, bBC, bBL, tile, tag, inner);
      pushSceneTri(apex, bBL, bL, tile, tag, inner);
    }

    // 远景薄雾主峰群（严格位于 Z ∈ [-15.0, -10.8]，距离农舍后墙留足 2.5+ 单位开阔后院！）
    addAlpinePeak(-11.2,     5.6, -13.9, 3.6, 5.2, 2.9, T.mtnFar, 9,  0.02, -10.9); // 最左余脉衔接边角
    addAlpinePeak(mapX(42),  6.6, -13.8, 6.2, 5.6, 3.0, T.mtnFar, 9,  0.04, -10.8); // 农舍远后方左峰
    addAlpinePeak(mapX(128), 5.8, -13.7, 5.2, 5.0, 2.9, T.mtnFar, 9, -0.03, -10.8); // 农舍与水井间中左峰
    addAlpinePeak(mapX(214), 8.6, -13.6, 6.8, 6.4, 3.2, T.mtnFar, 9,  0.05, -10.4); // 标志性最高中右主峰！
    addAlpinePeak(mapX(292), 6.5, -13.7, 5.6, 5.8, 3.0, T.mtnFar, 9, -0.04, -10.6); // 大橡树远后方右峰

    // 中景青绿缓山岭（农舍后方限制在 Z <= -10.3，中右区限制在 Z <= -9.6，绝不碰触农舍！）
    addAlpinePeak(-11.6,     3.2, -12.8, 2.6, 4.4, 2.2, T.mtnMid, 10,  0.02, -10.5);
    addAlpinePeak(mapX(74),  4.0, -12.6, 5.0, 5.0, 2.3, T.mtnMid, 10,  0.03, -10.3);
    addAlpinePeak(mapX(160), 4.1, -12.3, 5.4, 5.2, 2.5, T.mtnMid, 10, -0.02, -9.8);
    addAlpinePeak(mapX(245), 4.7, -12.3, 5.6, 5.4, 2.6, T.mtnMid, 10,  0.04, -9.7);
    addAlpinePeak(11.4,      3.6, -12.6, 4.2, 2.8, 2.4, T.mtnMid, 10, -0.02, -10.0);

    // 近景低矮林坡丘陵（仅铺设在后栅栏与大树后方 Z ∈ [-11.6, -9.3]，农舍正后方完全留白成开阔后院！）
    addAlpinePeak(mapX(132), 1.85, -10.9, 4.0, 4.0, 1.7, T.mtnNear, 1, 0.0, -9.2);
    addAlpinePeak(mapX(194), 2.15, -10.8, 4.4, 4.2, 1.8, T.mtnNear, 1, 0.0, -9.1);
    addAlpinePeak(mapX(252), 2.00, -10.9, 4.0, 4.2, 1.7, T.mtnNear, 1, 0.0, -9.2);

    for (const [x,z,h] of [[-11.7,-8.9,3.2],[-10.3,-9,2.3],[-4.1,-9.27,2.5],
      [-2.92,-8.83,3.6],[-1.95,-8.58,2.14],[.84,-9.1,2.55],[1.66,-8.44,1.84],
      [3.81,-9.08,2.81],[4.83,-8.85,3.74],[6.07,-8.39,2.39],[9.71,-8.9,3.36],[11.23,-8.62,4.1]]) {
      rod([x,0,z],[x,h*.45,z],.12,.083,T.darkWood);
      for (let i = 0; i < 3; i++) {
        const r = h * (.246 - i*.041);
        addSceneCone(x,h*(.12+i*.217),z,r,r,h*.46,8,i === 2 ? T.deepLeaf : T.pine,2);
      }
    }
  }

  /* ==================== 4. 按 2D 原画 1:1 搭建 26×26 小镇街角 (TOWN) ==================== */
  function buildTownSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles, iron: [7,4], metal: [15,0], lantern: [14,0], dark: [8,0],
      dogFur: [0,1], catFace: [2,2], flowerY: [5,1], flowerP: [6,1],
      road: [0,3], paver: [1,3], green: [3,3], cafeAwning: [4,3], cafeSign: [5,3],
      bakeryWall: [6,3], bakeryAwning: [7,3], russet: [8,3], glass: [9,3],
      copper: [11,3], postbox: [12,3], skyMid: [13,3], skyFar: [14,3], track: [15,3],
      tram: [0,4], menu: [1,4], gutter: [2,4], shelterGlass: [3,4], roadDash: [6,4],
    };
    const { addBox, rod } = miniatureParts(T);
    const front = -4.85, depth = 4.1, mid = front - depth / 2;
    const walk = TOWN_WALK_HEIGHT, curb = mapZ(112);
    const sides = [-1, 1];

    // 构件以人行道顶面为基准；保持原先街道、宠物落点和铁轨的坐标。
    addBox([0,-.8,BOARD_CENTER_Z], [25.84,1.2,25.84], T.iron);
    addBox([0,-.23,BOARD_CENTER_Z], [25.94,.14,25.94], T.stone);
    addBox([0,-.1,BOARD_CENTER_Z], [BOARD_SIZE,.20,BOARD_SIZE], T.road, { tag: 11 });
    for (let x = -11; x <= 11; x += 2.6) {
      addBox([x,.009,mapZ(138)], [1.08,.018,.11], T.roadDash, { tag: 11 });
    }
    const cover = mapX(141), drain = mapZ(165);
    rod([cover,0,mapZ(150)], [cover,.024,mapZ(150)], .42,.42,T.iron,T.iron,16);
    rod([cover,.024,mapZ(150)], [cover,.036,mapZ(150)], .33,.33,T.road,T.slate,16);
    addBox([0,.009,drain], [BOARD_SIZE,.018,.24], T.iron);
    for (const side of sides) {
      addBox([side*8.48,.025,drain], [1.22,.046,.56], T.gutter, { stretch: true });
      addBox([0,.012,drain+side*.148], [BOARD_SIZE,.025,.056], T.stone);
    }
    addBox([0,walk/2,(curb+TOWN_WALK_BACK)/2], [BOARD_SIZE,walk,curb-TOWN_WALK_BACK], T.paver, { tag: 11 });
    for (let i = 0; i < 26; i++) {
      addBox([i-12.5,.09,curb+.035], [.984,.18,.23], T.paleStone, { tag: 11 });
    }

    // 布篷沿墙分幅，每一幅在前缘收成圆弧。保留彩色篷布的节日材质标记。
    function awning(x, width, cloth, count) {
      const w = width / count, z = front + 1.16;
      for (let i = 0; i < count; i++) {
        const cx = x + (i - (count-1)/2)*w, tile = i%2 ? T.plaster : cloth;
        addBox([cx,2.22,front+.57], [w,.06,1.26], tile, { rot: [.36,0,0], tag: 3 });
        addBox([cx,1.935,z], [w,.155,.06], tile);
        const center = [cx,1.86,z];
        const point = j => [cx + .5*w*Math.cos(j*Math.PI/6), 1.86 - .12*Math.sin(j*Math.PI/6), z+.03];
        for (let k = 0; k < 6; k++) {
          pushSceneTri([cx,1.86,z+.03], point(k+1), point(k), tile, 0, center);
        }
      }
      for (const side of sides) {
        const u = x+side*(width/2-.14);
        rod([u,1.46,front+.09],[u,2.01,z-.07],.034,.034,T.darkWood);
      }
    }

    function flowerBox(x, y, z, w) {
      addBox([x,y,z], [w,.20,.32], T.wood);
      addBox([x,y+.09,z], [w+.06,.065,.36], T.darkWood);
      for (const side of [-1,0,1]) {
        const u = x+side*w*.30;
        addSceneSphere(u,y+.18,z,w*.235,.163,.20,4,7,side ? T.leaf : T.deepLeaf,2);
        addSceneSphere(u-.035,y+.29,z+.12,.085,.068,.086,4,6,side ? T.flowerP : T.flowerY);
      }
    }

    function shop(x, width, coffee) {
      const trim = coffee ? T.green : T.darkWood, wall = coffee ? T.plaster : T.bakeryWall;
      const top = coffee ? 4.62 : 4.22;
      const span = width*.286;
      addBox([x,(top+walk)/2,mid], [width,top-walk,depth], wall);
      addBox([x,.36,mid], [width+.12,.4,depth+.12], trim);
      addBox([x,.235,mid], [width+.21,.15,depth+.21], T.stone);
      addBox([x,2.47,mid], [width+.19,.105,depth+.19], trim);
      addBox([x,top-.14,mid], [width+.2,.13,depth+.2], T.plaster);
      addBox([x,top,mid], [width+.36,.17,depth+.34], trim);

      // 中央木门、门玻璃与黄铜拉手
      addBox([x,1.31,front+.05], [1.18,2.13,.16], trim);
      addBox([x,1.31,front+.134], [.98,2.02,.08], T.wood);
      addBox([x,1.525,front+.19], [.78,1.25,.055], T.glass, { stretch: true, tag: 4 });
      addBox([x,1.88,front+.22], [.82,.058,.06], trim);
      addBox([x,.59,front+.183], [.76,.35,.045], T.darkWood);
      rod([x+.36,.94,front+.27],[x+.36,1.25,front+.27],.04,.04,T.brass);
      addBox([x,.225,front+.31], [1.36,.13,.57], T.paleStone);
      for (const side of sides) {
        const u = x + side*width*.292;
        addBox([x+side*(width/2-.095),1.44,front+.08], [.18,2.06,.19], trim);
        // 玻璃退入窗框，窗台向外挑。橱窗内只放少量杯碟或面包。
        addBox([u,1.43,front+.045], [span+.18,1.82,.155], trim);
        addBox([u,1.43,front+.14], [span,1.62,.06], T.glass, { stretch: true, tag: 4 });
        addBox([u,1.43,front+.185], [.061,1.66,.075], trim);
        addBox([u,1.80,front+.192], [span+.06,.067,.089], trim);
        addBox([u,.60,front+.20], [span+.29,.115,.37], T.wood);
        for (const offset of sides) {
          const px = u + offset*span*.25;
          if (coffee) {
            rod([px,.662,front+.24],[px,.82,front+.24],.084,.12,T.plaster,T.darkWood);
            addBox([px+.117,.743,front+.24], [.077,.082,.04], T.plaster);
          } else {
            addSceneSphere(px,.735,front+.248,.282,.114,.122,5,9,T.brass);
          }
        }

        // 侧窗、百叶与二楼窗箱
        const end = x + side*width/2;
        for (const z of [mid-.93, mid+.93]) {
          addBox([end,1.51,z], [.16,1.40,1.13], trim);
          addBox([end+.09*side,1.51,z], [.055,1.20,.93], T.glass, { stretch: true, tag: 4 });
          addBox([end+.13*side,1.51,z], [.06,1.26,.062], trim);
          addBox([end+.11*side,.78,z], [.33,.109,1.32], T.paleStone);
        }
        const wy = coffee ? 3.43 : 3.29;
        addBox([u,wy,front+.05], [1.18,1.165,.14], trim);
        addBox([u,wy,front+.124], [.99,.98,.045], T.glass, { stretch: true, tag: 4 });
        addBox([u,wy,front+.16], [.062,1,.059], trim);
        addBox([u,wy+.14,front+.16], [1.02,.06,.06], trim);
        addBox([u,wy+.61,front+.126], [1.33,.103,.22], T.plaster);
        flowerBox(u,wy-.56,front+.21,1.23);
        for (const dir of sides) {
          addBox([u+dir*.686,wy,front+.067], [.185,1.12,.08], coffee ? T.shutter : T.russet);
        }
      }
      awning(x,width+.14,coffee ? T.cafeAwning : T.bakeryAwning,coffee ? 13 : 15);

      if (coffee) {
        addBox([x,3.475,front+.09], [1.59,.66,.19], T.brass);
        addBox([x,3.475,front+.2], [1.50,.57,.064], T.cafeSign, { stretch: true });
        // 平顶沿用原来的铜绿包边，接缝与屋面平行。
        addBox([x,top+.13,mid],[width+.38,.09,depth+.36],T.green,{tag:3});
        const step = (width+.18)/7;
        for (let i=-3;i<=3;i++) {
          addBox([x+i*step,top+.20,mid],[step-.034,.05,depth+.16],T.copper,{tag:3});
        }
      } else {
        addBox([x,3.32,front+.085],[1.65,.84,.17],T.darkWood);
        addBox([x,3.32,front+.182],[1.52,.71,.07],T.russet);
        addSceneSphere(x,3.32,front+.235,.583,.231,.126,6,12,T.brass);
        for (const i of [-1,0,1]) {
          addBox([x+i*.23,3.345,front+.35],[.048,.241,.04],T.wood,{rot:[0,0,-.37]});
        }
        // 陶砖平铺在同一高度，保留红色收边。
        addBox([x,top+.13,mid],[width+.46,.09,depth+.44],T.ridge,{tag:3});
        const cols = 12, rows = 9, dx = (width+.24)/cols, dz = (depth+.22)/rows;
        for (let row=0;row<rows;row++) {
          const offset = (row%2)*.5;
          for (let col=0;col<cols+offset;col++) {
            const left = Math.max(0,col-offset), right = Math.min(cols,col+1-offset);
            const u = x + (left+right-cols)*dx/2, v = mid + (row+.5-rows/2)*dz;
            addBox([u,top+.20,v],[(right-left)*dx-.016,.05,dz-.016],
              (col+row*3)%5===1 ? T.tileLight : T.roof,{tag:3});
          }
        }
      }
    }
    shop(mapX(58.5),mapX(100)-mapX(17),true);
    shop(mapX(253.5),mapX(301)-mapX(206),false);

    // 悬挑街钟。复用钟楼指针动画，时刻与主场景一致。
    const clockX = mapX(100)+.56, clockZ = front+.17;
    const clockPivot = [clockX,3.5,clockZ+.16];
    addBox([clockX-.56,4.16,clockZ],[1.24,.082,.1],T.iron);
    rod([clockX,4.18,clockZ],[clockX,3.86,clockZ],.054,.054,T.brass);
    rod([clockX,3.5,clockZ-.12],[clockX,3.5,clockZ+.12],.474,.474,T.iron,T.brass,16);
    rod([clockX,3.5,clockZ+.122],[clockX,3.5,clockZ+.146],.397,.397,T.plaster,T.plaster,16);
    for (let i=0;i<12;i++) {
      const a = i*Math.PI/6;
      addBox([clockX+.328*Math.sin(a),3.5+.328*Math.cos(a),clockZ+.15],
        [.033,i%3 ? .046 : .09,.018],T.darkWood,{rot:[0,0,-a]});
    }
    for (const [part,len] of [[15,.20],[16,.272]]) {
      addBox([clockX,3.5+len/2,clockZ+.16],[.041,len,.035],T.dark,{part,pivot:clockPivot});
    }

    // 路边咖啡座和折叠黑板
    const table = mapX(63), seatZ = mapZ(109);
    rod([table,walk,seatZ],[table,.25,seatZ],.30,.19,T.iron);
    rod([table,.25,seatZ],[table,.86,seatZ],.069,.055,T.iron);
    rod([table,.815,seatZ],[table,.91,seatZ],.49,.49,T.wood,T.wood,14);
    for (const side of sides) {
      const x = table+side*.767;
      rod([x,.49,seatZ],[x,.575,seatZ],.242,.242,T.wood,T.wood,10);
      for (const dir of sides) {
        addBox([x,.34,seatZ+dir*.145],[.071,.367,.072],T.iron);
        addBox([x+side*.19,.76,seatZ+dir*.141],[.052,.50,.063],T.iron);
      }
      addBox([x+side*.19,.951,seatZ],[.088,.157,.408],T.wood);
      rod([table+.19*side,.915,seatZ],[table+.19*side,1.064,seatZ],.074,.102,T.plaster,T.darkWood);
    }
    const menuX = mapX(39), menuZ = mapZ(107);
    for (const side of sides) {
      addBox([menuX,.674,menuZ+side*.12],[.64,.864,.082],T.menu,{rot:[-side*.225,0,0],stretch:true});
      for (const dir of sides) {
        addBox([menuX+dir*.324,.632,menuZ+side*.138],[.056,.968,.083],T.wood,{rot:[-side*.225,0,0]});
      }
    }

    // 双侧灯具的发光中心与渲染器中的路灯坐标保持一致。
    for (const px of [128,196]) {
      const x = mapX(px), z = mapZ(108);
      rod([x,walk,z],[x,.66,z],.192,.126,T.iron);
      rod([x,.61,z],[x,3.11,z],.091,.064,T.iron);
      for (const y of [.63,2.94]) rod([x,y,z],[x,y+.062,z],.119,.119,T.brass);
      rod([x,3.01,z],[x,3.18,z],.088,.22,T.iron);
      addBox([x,3.42,z],[.36,.50,.36],T.lantern,{tag:5,stretch:true});
      for (const a of sides) for (const b of sides) {
        addBox([x+a*.18,3.42,z+b*.18],[.045,.56,.045],T.iron);
      }
      addBox([x,3.696,z],[.58,.071,.58],T.iron);
      addSceneCone(x,3.725,z,.404,.404,.233,8,T.iron);
      addSceneSphere(x,3.99,z,.075,.09,.075,4,7,T.brass);
    }

    // 候车亭的拱形顶由窄板拼合，前后两根檐条与支架相接。
    const shX = mapX(155), shZ = mapZ(118);
    for (let i = -3; i <= 3; i++) {
      const a = i*.16;
      addBox([shX,1.19+1.61*Math.cos(a),shZ+1.61*Math.sin(a)],
        [3.1,.064,.262],T.shelterGlass,{rot:[a,0,0],tag:3});
      for (const u of [-1.53,0,1.53]) {
        addBox([shX+u,1.19+1.61*Math.cos(a),shZ+1.61*Math.sin(a)],
          [.071,.116,.27],T.iron,{rot:[a,0,0]});
      }
    }
    for (const side of sides) {
      const x = shX+side*1.25;
      addBox([x,1.35,shZ-.45],[.106,2.70,.12],T.iron);
      addBox([x,.146,shZ-.45],[.22,.292,.23],T.iron);
      addBox([shX,2.54,shZ+side*.836],[3.16,.102,.086],T.green);
      addBox([x,2.41,shZ+.07],[.09,.094,1.13],T.iron,{rot:[-.45,0,0]});
      addBox([shX+side*.82,.235,shZ],[.092,.47,.49],T.iron);
      addBox([shX+side*.82,.739,shZ-.26],[.076,.69,.085],T.iron);
      const u = shX+side*.68, pivot = [u,2.83,shZ];
      addSceneSphere(u,2.962,shZ,.17,.14,.14,5,8,side>0 ? T.flowerP : T.blueTile,0,9,pivot);
      addSceneSphere(u+side*.094,3.087,shZ,.102,.098,.103,5,7,T.plaster,0,9,pivot);
      addSceneSphere(u+side*.186,3.071,shZ+.038,.06,.038,.045,4,6,T.brass,0,9,pivot);
    }
    for (const i of [-1,0,1]) {
      addBox([shX,.482,shZ+i*.2],[2.13,.082,.176],T.wood);
      addBox([shX,.832+i*.196,shZ-.29],[2.13,.165,.087],T.wood);
    }

    const mail = mapX(181), mailZ = mapZ(124);
    rod([mail,.01,mailZ],[mail,.15,mailZ],.29,.24,T.iron);
    rod([mail,.13,mailZ],[mail,.44,mailZ],.111,.11,T.iron);
    rod([mail,.38,mailZ],[mail,1.26,mailZ],.31,.31,T.postbox,T.postbox,12);
    rod([mail,1.24,mailZ],[mail,1.305,mailZ],.36,.36,T.ridge,T.ridge,12);
    addSceneDome(mail,1.29,mailZ,.32,.32,.163,12,T.postbox);
    addBox([mail,1.064,mailZ+.302],[.354,.079,.05],T.dark);
    addBox([mail,1.13,mailZ+.326],[.39,.055,.096],T.ridge);
    addBox([mail,.801,mailZ+.302],[.276,.147,.044],T.plaster);
    const cat = shX+.72, catZ = shZ+.07;
    addBox([cat,.70,catZ],[.36,.34,.32],
      [T.dogFur,T.dogFur,T.dogFur,T.dogFur,T.catFace,T.dogFur],{part:2,stretch:true});
    for (const side of sides) addBox([cat+side*.12,.89,catZ],[.085,.125,.105],T.dogFur,{part:2});

    // 空心车轮与辐条
    const bike = mapX(221), bikeZ = mapZ(107);
    const at = (dx,y,dz=0) => [bike+dx,y,bikeZ+dz];
    for (const side of sides) {
      const x = side*.537;
      const wheel = i => at(x+.344*Math.cos(i*Math.PI/8),.532+.344*Math.sin(i*Math.PI/8));
      for (let i=0;i<16;i++) {
        rod(wheel(i),wheel(i+1),.038,.038,T.iron,T.iron,5);
        if (i%2===0) rod(at(x,.532),wheel(i),.012,.012,T.stone,T.stone,4);
      }
      rod(at(x,.532,-.073),at(x,.532,.073),.054,.054,T.iron,T.brass);
    }
    const rear = at(-.537,.532), axle = at(-.084,.51), saddle = at(-.21,.964), head = at(.405,.947);
    for (const [a,b] of [[rear,axle],[axle,saddle],[saddle,rear],[saddle,head],[head,axle],[head,at(.537,.532)]]) {
      rod(a,b,.035,.035,T.shutter,T.shutter,6);
    }
    addBox(at(-.217,1.013),[.29,.095,.18],T.darkWood);
    rod(head,at(.37,1.164),.032,.032,T.iron);
    rod(at(.37,1.164,-.237),at(.37,1.164,.237),.033,.033,T.iron);
    rod(at(-.084,.51,-.101),at(-.084,.51,.101),.097,.097,T.iron,T.brass);

    // 行道树收在两侧，中央为电车和站亭留出视线。
    for (const side of sides) {
      const x = side*11.04, z = -5.51;
      rod([x,walk,z],[x,.517,z],1.03,.99,T.stone,T.paleStone,12);
      rod([x,.514,z],[x,.558,z],.846,.846,T.leaf);
      rod([x,.528,z],[x,3.35,z],.214,.127,T.darkWood);
      for (const dir of sides) {
        rod([x,2.03,z],[x+dir*.753,3.23,z+.12],.135,.08,T.darkWood);
        addSceneSphere(x+dir*.608,3.421,z+.129,.894,.996,.945,6,9,side===dir ? T.leaf : T.deepLeaf,2);
      }
      addSceneSphere(x,4.148,z-.18,1.123,1.192,1.13,6,9,T.leaf,2);
      addSceneSphere(x-.315,3.86,z+.697,.805,.828,.728,5,9,T.newLeaf,2);
      const planter = side*mapX(299);
      addBox([planter,.252,mapZ(108)], [1.38,.19,.34], T.stone);
      flowerBox(planter,.427,mapZ(108),1.44);
    }

    // 后排铁轨与三节电车。车厢的所有构件沿同一轨道平移并在底座边缘裁切。
    addBox([0,.24,-9.45],[BOARD_SIZE,.48,.72],T.deepLeaf,{tag:1});
    for (let x=-12.2;x<=12.2;x+=2.2) addBox([x,.72,-9.55],[.095,.72,.095],T.iron);
    addBox([0,.98,-9.55],[BOARD_SIZE,.083,.072],T.iron);
    addBox([0,.42,-10.65],[BOARD_SIZE,.84,1.56],[T.stone,T.stone,T.track,T.darkWood,T.stone,T.stone]);
    const signal = mapX(104);
    addBox([signal,1.72,-9.82],[.14,1.85,.14],T.iron);
    addBox([signal,2.48,-9.76],[.34,.44,.24],T.lantern,{tag:5,stretch:true});
    const moving = { part:10, tag:13 };
    for (const car of [-3.85,0,3.85]) {
      addBox([car,1.56,-10.65],[3.56,1.23,1.08],T.tram,moving);
      addBox([car,2.22,-10.65],[3.62,.14,1.15],T.copper,moving);
      addBox([car,2.344,-10.65],[3.45,.12,.882],T.iron,moving);
      for (const side of sides) {
        addBox([car+side*1.068,.927,-10.65],[.6,.174,.938],T.iron,moving);
        addBox([car+side*1.782,1.715,-10.65],[.039,.55,.853],T.glass,moving);
      }
    }

    // 远楼只保留窗带和几种错落的屋顶轮廓，暖窗仍随昼夜亮起。
    function tower(x, h, width, far, style) {
      const z = far ? -14.25 : -12.75;
      const wall = far ? T.skyFar : T.skyMid, cap = far ? T.road : T.iron;
      const faces = [wall,wall,cap,cap,wall,wall];
      const tier = style === 2 ? 1.21 : 0;
      addBox([x,(h-tier)/2,z],[width,h-tier,1.35],faces,{tag:12});
      if (tier) addBox([x,h-tier/2,z],[width*.69,tier,1.12],faces,{tag:12});
      if (style === 0) {
        addBox([x,h+.046,z],[width+.08,.092,1.42],cap,{tag:12});
      } else {
        addBox([x,h+.17,z],[width*.54,.34,.78],cap,{tag:12});
        if (style === 2) addBox([x+.28,h+.83,z],[.066,1.02,.066],T.iron);
      }
    }
    for (const [x,h,w,style] of [
      [-10.9,3.3,2.6,0],[-6.4,4.5,2.35,2],[-2.3,3.4,3.2,1],
      [2.3,4.65,2.5,0],[6.5,4.05,3.4,1],[10.86,3.48,2.46,0],
    ]) tower(x,h,w,false,style);
    for (const [x,h,w,style] of [
      [-9.1,5.15,2.9,1],[-4.4,6.05,2.65,0],[-.2,6.56,2.8,2],
      [4.1,5.66,3.5,1],[8.3,6.16,2.42,2],[11.5,4.88,2.2,1],
    ]) tower(x,h,w,true,style);
  }

  /* ==================== 多场景通用几何辅助（多面体圆锥/球体/穹顶/倒锥/坡顶/山丘） ==================== */
  function pushSceneTri(a, b, c, tile, tag, innerPt, uv = null, part = 0, pivot = null) {
    let va = a, vb = b, vc = c;
    let uva = uv ? uv[0] : null, uvb = uv ? uv[1] : null, uvc = uv ? uv[2] : null;
    const abx = vb[0] - va[0], aby = vb[1] - va[1], abz = vb[2] - va[2];
    const acx = vc[0] - va[0], acy = vc[1] - va[1], acz = vc[2] - va[2];
    let nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    if (innerPt) {
      const mx = (va[0] + vb[0] + vc[0]) / 3 - innerPt[0];
      const my = (va[1] + vb[1] + vc[1]) / 3 - innerPt[1];
      const mz = (va[2] + vb[2] + vc[2]) / 3 - innerPt[2];
      if (nx * mx + ny * my + nz * mz < 0) {
        vb = c; vc = b; nx = -nx; ny = -ny; nz = -nz;
        if (uv) { const t = uvb; uvb = uvc; uvc = t; }
      }
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    if (l < 1e-4) return;
    customTris.push({
      a: va, b: vb, c: vc, n: [nx / l, ny / l, nz / l], tile, tag,
      uv: uv ? [uva, uvb, uvc] : null, part, pivot: pivot || [0, 0, 0],
    });
  }

  function band(lower,upper,inside,tile,tag) {
    for (let i=0;i<lower.length;i++) {
      const j = (i+1)%lower.length;
      pushSceneTri(lower[i],lower[j],upper[i],tile,tag,inside);
      pushSceneTri(upper[i],lower[j],upper[j],tile,tag,inside);
    }
  }

  function addSceneCone(cx, baseY, cz, rx, rz, h, segs, tileA, tag = 0, tileB = null, part = 0, pivot = null) {
    const apex = [cx, baseY + h, cz];
    const inner = [cx, baseY + h * 0.18, cz];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rx, baseY, cz + Math.sin(a0) * rz];
      const p1 = [cx + Math.cos(a1) * rx, baseY, cz + Math.sin(a1) * rz];
      const tile = (tileB && (i % 2 === 1)) ? tileB : tileA;
      pushSceneTri(apex, p1, p0, tile, tag, inner, null, part, pivot);
    }
  }

  function addSceneInvertedCone(cx, topY, cz, r, h, segs, tile, tag = 0) {
    const tip = [cx, topY - h, cz];
    const inner = [cx, topY - h * 0.2, cz];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * r, topY, cz + Math.sin(a0) * r];
      const p1 = [cx + Math.cos(a1) * r, topY, cz + Math.sin(a1) * r];
      pushSceneTri(tip, p0, p1, tile, tag, inner);
    }
  }

  function addSceneDome(cx, baseY, cz, rx, rz, h, segs, tile, tag = 0) {
    const inner = [cx, baseY + h * 0.15, cz];
    const rings = [
      [0.0, 1.0, 1.0],
      [0.45, 0.86, 0.86],
      [0.82, 0.50, 0.50],
    ];
    for (let r = 0; r < rings.length - 1; r++) {
      const [y0f, s0x, s0z] = rings[r], [y1f, s1x, s1z] = rings[r + 1];
      const y0 = baseY + h * y0f, y1 = baseY + h * y1f;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
        const c0 = Math.cos(a0), sn0 = Math.sin(a0), c1 = Math.cos(a1), sn1 = Math.sin(a1);
        const p00 = [cx + c0 * rx * s0x, y0, cz + sn0 * rz * s0z];
        const p10 = [cx + c1 * rx * s0x, y0, cz + sn1 * rz * s0z];
        const p01 = [cx + c0 * rx * s1x, y1, cz + sn0 * rz * s1z];
        const p11 = [cx + c1 * rx * s1x, y1, cz + sn1 * rz * s1z];
        pushSceneTri(p00, p10, p11, tile, tag, inner);
        pushSceneTri(p00, p11, p01, tile, tag, inner);
      }
    }
    const apex = [cx, baseY + h, cz];
    const [yf, sx, sz] = rings[rings.length - 1];
    const yt = baseY + h * yf;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rx * sx, yt, cz + Math.sin(a0) * rz * sz];
      const p1 = [cx + Math.cos(a1) * rx * sx, yt, cz + Math.sin(a1) * rz * sz];
      pushSceneTri(apex, p1, p0, tile, tag, inner);
    }
  }

  function addSceneSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, tile, tag = 0, part = 0, pivot = null, planar = false) {
    const inner = [cx, cy, cz];
    const piv = pivot || [cx, cy, cz];
    const pt = (lat, lon) => {
      const ph = (lat / latSegs) * Math.PI;
      const th = (lon / lonSegs) * Math.PI * 2;
      return [
        cx + Math.sin(ph) * Math.cos(th) * rx,
        cy + Math.cos(ph) * ry,
        cz + Math.sin(ph) * Math.sin(th) * rz,
      ];
    };
    const puv = (p, uS, vS) => planar
      ? [Math.max(0.02, Math.min(0.98, 0.5 + ((p[0] - cx) / rx) * 0.48)), Math.max(0.02, Math.min(0.98, 0.5 - ((p[1] - cy) / ry) * 0.48))]
      : [uS, vS];
    for (let la = 0; la < latSegs; la++) {
      const v0 = (la / latSegs) * 0.996 + 0.002, v1 = ((la + 1) / latSegs) * 0.996 + 0.002;
      for (let lo = 0; lo < lonSegs; lo++) {
        const u0 = (lo / lonSegs) * 0.996 + 0.002, u1 = ((lo + 1) / lonSegs) * 0.996 + 0.002;
        const p00 = pt(la, lo), p10 = pt(la, lo + 1), p01 = pt(la + 1, lo), p11 = pt(la + 1, lo + 1);
        const uv00 = puv(p00, u0, v0), uv10 = puv(p10, u1, v0), uv01 = puv(p01, u0, v1), uv11 = puv(p11, u1, v1);
        if (la > 0) pushSceneTri(p00, p10, p11, tile, tag, inner, [uv00, uv10, uv11], part, piv);
        if (la < latSegs - 1) pushSceneTri(p00, p11, p01, tile, tag, inner, [uv00, uv11, uv01], part, piv);
      }
    }
  }

  function addScenePitchedRoof(cx, baseY, cz, w, d, h, tile, tag = 0) {
    const hw = w * 0.5, hd = d * 0.5, rw = hw * 0.55;
    const inner = [cx, baseY + h * 0.15, cz];
    const fL = [cx - hw, baseY, cz + hd], fR = [cx + hw, baseY, cz + hd];
    const bL = [cx - hw, baseY, cz - hd], bR = [cx + hw, baseY, cz - hd];
    const rL = [cx - rw, baseY + h, cz], rR = [cx + rw, baseY + h, cz];
    pushSceneTri(fL, fR, rR, tile, tag, inner); pushSceneTri(fL, rR, rL, tile, tag, inner);
    pushSceneTri(bR, bL, rL, tile, tag, inner); pushSceneTri(bR, rL, rR, tile, tag, inner);
    pushSceneTri(bL, fL, rL, tile, tag, inner); pushSceneTri(fR, bR, rR, tile, tag, inner);
  }

  function addSceneRidgeHill(apexX, apexY, apexZ, wL, wR, dFront, tile, tag, maxFrontZ = -9.8, part = 0, pivot = null) {
    const cX = part ? (x => x) : (x => Math.max(BOARD_MIN_X, Math.min(BOARD_MAX_X, x)));
    const cZ = z => Math.max(BOARD_MIN_Z, Math.min(maxFrontZ, z));
    const ax = cX(apexX), az = cZ(apexZ);
    const xL = cX(apexX - wL), xR = cX(apexX + wR);
    const zBack = BOARD_MIN_Z, zFront = cZ(apexZ + dFront);
    const zMid = cZ((zBack + zFront) * 0.52);
    const apex = [ax, apexY, az];
    const sL = [cX(ax - wL * 0.48), apexY * 0.56, cZ(az + dFront * 0.30)];
    const sR = [cX(ax + wR * 0.48), apexY * 0.54, cZ(az + dFront * 0.30)];
    const bL = [xL, 0, zMid], bFL = [cX(ax - wL * 0.45), 0, zFront];
    const bFC = [ax, 0, zFront], bFR = [cX(ax + wR * 0.45), 0, zFront];
    const bR = [xR, 0, zMid], bBR = [xR, 0, zBack], bBC = [ax, 0, zBack], bBL = [xL, 0, zBack];
    const inner = [ax, 0.2, Math.max(BOARD_MIN_Z + 0.2, (zBack + zFront) * 0.5)];
    for (const [p0, p1, p2] of [
      [apex, bL, sL], [apex, sL, bFC], [sL, bL, bFL], [sL, bFL, bFC],
      [apex, bFC, sR], [apex, sR, bR], [sR, bFC, bFR], [sR, bFR, bR],
      [apex, bR, bBR], [apex, bBR, bBC], [apex, bBC, bBL], [apex, bBL, bL],
    ]) pushSceneTri(p0, p1, p2, tile, tag, inner, null, part, pivot);
  }

  /* ==================== 5. 森林营地 ==================== */
  const campLampZ = py => mapZ(py)+1.96;
  const campX = px => (px - 160) * 11 / 160;
  const campOwlPerch = () => [campX(20)+2.086,2.919,mapZ(108)+1.506];
  function buildCampSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles, lantern: [14,0], metal: [15,0], fire: [15,1], smoke: [4,2],
      tentRed: [0,5], tentTan: [1,5], tentDoor: [2,5], kettleCast: [14,6], pondWater: [4,5],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1,1];
    function arch(x,y,z,r,tile) {
      const point = i => [x+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8),z];
      for (let i=0;i<8;i++) rod(point(i),point(i+1),.019,.019,tile,tile,5);
    }
    const cx = campX;
    const cz = mapZ;
    // 固定种子让树叶、石滩和花草在切换昼夜、重建缓存时保持原位。
    let state = 37;
    const rand = () => ((state = Math.imul(state,1664525)+1013904223 >>> 0) / 4294967296);
    const tau = 2*Math.PI;
    // 用偏心、错角的横截面勾勒树冠与岩石，底部收窄，顶部较平。
    function crown(x,y,z,w,h,d,tile,tag=2) {
      const inside = [x,y,z], phase = rand()*tau, n = 9;
      const ring = (r,t,shift) => Array.from({length:n},(_,i)=>{
        const a = i*tau/n+phase+shift, size = r*(.86+rand()*.24);
        return [x+w*(size*Math.cos(a)+.14*t),y+h*(t+rand()*.14),z+d*size*Math.sin(a)];
      });
      const low=ring(.68,-.63,0), rim=ring(1,-.09,.17), high=ring(.75,.57,.43);
      band(low,rim,inside,tile,tag);
      band(rim,high,inside,tile,tag);
      for (let i=0;i<n;i++) {
        const j=(i+1)%n;
        pushSceneTri(high[i],high[j],[x+w*.19,y+h*.94,z],tile,tag,inside);
        pushSceneTri(low[i],low[j],[x,y-h*.79,z],tile,tag,inside);
      }
    }
    function tuft(x,z,r=.38,y=0) {
      for (let i=0;i<7;i++) {
        const a = i*2.4+x, size = r*(.55+rand()*.62);
        const pt = (k,h,b) => [x+size*(k*Math.cos(a)-b*Math.sin(a)),y+size*h,z+size*(k*Math.sin(a)+b*Math.cos(a))];
        const root=pt(0,0,0), mid=pt(.32,.62,0), end=pt(.86,.71+rand()*.35,0);
        for (const side of sides) {
          const edge=pt(.37,.54,side*.142), tile=i%2 ? T.newLeaf : T.leaf;
          pushSceneTri(root,mid,edge,tile,1,[x,y-1,z]);
          pushSceneTri(mid,end,edge,tile,1,[x,y-1,z]);
        }
      }
    }
    function wildflowers(x,z,count) {
      for (let i=0;i<count;i++) {
        const u=x+rand()*.79-.39, v=z+rand()*.59-.3, h=.18+rand()*.23;
        rod([u,0,v],[u+.032,h,v],.016,.011,T.deepLeaf,T.deepLeaf,4);
        addSceneDome(u+.032,h-.043,v,.085,.08,.085,5,i%3?T.plaster:T.brass);
      }
    }
    function stones(x,z,r,wet=false) {
      for (const [u,v,k] of [[0,0,1],[.89,.24,.61],[-.47,.59,.4],[1.39,.08,.28]]) {
        crown(x+u*r,wet?-.125:0,z+v*r,r*k,r*k*(.52+.44*rand()),r*k*.77,k>.8?T.slate:T.stone,0);
      }
    }


    /* 1. 26×26 森林草地底座 + 前景溪流河床（y: 155..180 → Z ∈ [5.9, 11.0]） */
    addBox([0,-.85,-2],[26,1.1,26],T.darkWood);
    addBox([0,-.16,-4.78],[26,.32,20.44],
      [T.deepLeaf,T.deepLeaf,T.grassTop,T.darkWood,T.deepLeaf,T.deepLeaf],{tag:1});
    addBox([0,-.23,8.15],[26,.14,5.70],
      [T.shutter,T.shutter,T.pondWater,T.darkWood,T.shutter,T.shutter],{tag:16});

    // 水岸线绕过石滩，湿沙和水面在浅滩交界。
    function bank(i) {
      const x = BOARD_MIN_X+i*BOARD_SIZE/56;
      const z = 6.19+.38*Math.sin(x*1.13)+.1*Math.sin(x*2.68);
      return [[x,.004,5.27],[x,.055,z-.29],[x,.019,z],[x,-.17,z+.27]];
    }
    for (let i=0;i<56;i++) {
      const a=bank(i), b=bank(i+1);
      for (let k=0;k<3;k++) {
        const tile = k<2 ? T.grassTop : T.dirt, inside=[a[0],-1,5.3];
        pushSceneTri(a[k],a[k+1],b[k],tile,1,inside);
        pushSceneTri(b[k],a[k+1],b[k+1],tile,1,inside);
      }
    }
    for (const [x,z,r] of [[-12,6.1,.78],[-10,6.58,.44],[-7.45,6,.61],[-5,6.62,.28],
      [-1,5.95,.41],[3.96,6.06,.48],[7.47,7.59,.66],[9.41,5.98,.39],[11.48,6.43,.84]]) {
      stones(x,z,r,true);
    }
    for (const x of [-11.65,-9.6,-7.12,-4.46,-.61,3.75,5.78,9.24,11.32]) {
      for (let i=0;i<5;i++) tuft(x+rand()*1.07-.5,5.19+rand()*.52,.23+rand()*.51,.027);
    }

    // 林间小径零散的扁石和路沿碎石。
    for (const [x,z,r] of [[.3,-5,.35],[.64,-4.35,.25],[1.14,-3.75,.47],[1.41,-3.05,.31],
      [1.32,-2.43,.4],[1,-1.88,.21],[.76,-1.2,.27],[.29,-.66,.19]]) {
      addSceneSphere(x,.009,z,r,.044,r*.62,4,7,T.stone);
      addSceneSphere(x-r-.16,.009,z+.14,.115,.039,.09,4,6,T.paleStone);
    }

    // 2. 篝火、围石与原木坐凳。
    const fx = cx(160), fz = cz(136);
    // 火塘周围的泥地取自草坪材质，避免圆形地垫遮住接触阴影。
    addSceneDome(fx,.006,fz,.94,.93,.025,13,T.slate);
    for (let i=0;i<11;i++) {
      const a = i*2*Math.PI/11;
      addSceneSphere(fx+.87*Math.cos(a),.13,fz+.82*Math.sin(a),.25,.17+.02*(i%3),.236,4,7,i%3?T.stone:T.paleStone);
    }
    for (const a of [.34,2.44,4.53]) {
      const end = (r,y) => [fx+r*Math.cos(a),y,fz+r*Math.sin(a)];
      rod(end(.66,.14),end(-.13,.49),.119,.094,T.darkWood,T.wood);
    }
    for (const [dx,h,r] of [[0,1.08,.27],[.29,.76,.147],[-.27,.94,.153]]) {
      const pivot=[fx,.15,fz], inner=[fx+dx,.48,fz];
      const edge = (i,k,y) => [fx+dx+Math.cos(i*tau/7)*k*r,.21+h*y,fz+Math.sin(i*tau/7)*k*r];
      for (let i=0;i<7;i++) {
        const tip=[fx+dx*1.34+.123,.22+h,fz-.08];
        const a=edge(i,.58,0), b=edge(i+1,.58,0), c=edge(i,1,.32), d=edge(i+1,1,.32);
        for (const tri of [[a,b,c],[c,b,d],[c,d,tip]]) pushSceneTri(...tri,T.brass,6,inner,null,5,pivot);
      }
    }
    for (const side of sides) {
      const end = i => [cx(160+side*31)+i*.91,.263,cz(150)+i*side*.14];
      rod(end(-1),end(1),.27,.26,T.darkWood,T.wood,10);
      for (const i of sides) {
        rod(end(i),end(i*1.009),.165,.165,T.darkWood,T.straw,10);
        rod(end(i*1.009),end(i*1.018),.082,.082,T.wood);
      }
      const [x,y,z]=end(.52);
      rod([x,y,z],[x+.09,y+.29,z-.19],.098,.057,T.darkWood,T.wood);
    }
    // 木几、带弧形提梁的水壶和搪瓷杯。
    const kx = cx(182), kz = cz(136);
    for (const i of [-1,0,1]) addBox([kx,.46,kz+i*.25],[1.29,.093,.234],T.wood);
    for (const i of sides) for (const j of sides) {
      rod([kx+i*.49,0,kz+j*.27],[kx+i*.42,.43,kz+j*.21],.055,.064,T.darkWood);
    }
    const pot = y => [kx+.1,y,kz];
    rod(pot(.51),pot(.63),.224,.302,T.kettleCast,T.kettleCast,12);
    rod(pot(.63),pot(.91),.302,.226,T.kettleCast,T.metal,12);
    rod(pot(.91),pot(.975),.242,.16,T.metal,T.metal,12);
    rod(pot(.974),pot(1.046),.053,.063,T.darkWood);
    rod([kx+.31,.68,kz],[kx+.57,.955,kz],.096,.063,T.kettleCast,T.tentDoor);
    arch(kx+.1,.856,kz,.313,T.metal);
    rod([kx-.392,.51,kz+.12],[kx-.392,.738,kz+.12],.108,.125,T.plaster,T.darkWood,10);
    addBox([kx-.529,.63,kz+.12],[.097,.113,.042],T.plaster);
    addBox([kx+.1,1.41,kz],[.18,.21,.18],T.smoke,{part:6,pivot:pot(1.05),tag:7});

    // 3. 两端绷紧、中段微垂的帆布。前襟折回两侧，入口后方留出铺盖的空间。
    function tent(x,z,w,h,d,cloth,hem) {
      const front=z+d/2, back=z-d/2, inside=[x,.68,z], apex=[x,h,front];
      const face=(a,b,c,tile)=>pushSceneTri(a,b,c,tile,3,inside);
      const ridge=t=>[x,h-.117*Math.sin(t*Math.PI),front-d*t];
      const door=[x,h*.71,front-.05];
      const left=[x-w*.232,.055,front], right=[x+w*.232,.055,front];
      const inset=p=>[p[0],p[1],p[2]-.48];
      face(inset(door),inset(left),inset(right),T.tentDoor);
      face(ridge(1),[x-w/2,0,back],[x+w/2,0,back],cloth);
      addBox([x,.069,z],[w-.1,.125,d+.08],T.deepLeaf);
      addBox([x,.143,front-.22],[w*.409,.052,.57],T.darkWood);
      rod([x-.46,.254,front-.245],[x+.46,.254,front-.245],.12,.12,T.shutter,T.paleStone);
      for (const side of sides) {
        const foot=[x+side*w/2,.12,front], lip=side<0?left:right;
        const fold=[x+side*w*.273,.81,front+.106];
        face(apex,foot,fold,cloth);
        face(foot,lip,fold,cloth);
        face(apex,fold,door,cloth);
        face(door,fold,lip,hem);
        face(door,lip,inset(lip),T.tentDoor);
        face(inset(lip),inset(door),door,T.tentDoor);
        rod(lip,door,.041,.037,T.plaster);
        rod(apex,foot,.044,.052,hem);
        rod(fold,mix3(fold,lip,.15),.071,.068,T.darkWood);
        const eave=t=>[foot[0],.12,front-t*d];
        const seam=t=>[x+side*w*.283,h*.427-.115*Math.sin(t*Math.PI),front-d*t];
        for (let j=0;j<4;j++) {
          const a=j/4,b=(j+1)/4;
          for (const [top,bottom] of [[ridge,seam],[seam,eave]]) {
            face(top(a),top(b),bottom(b),cloth);
            face(top(a),bottom(b),bottom(a),cloth);
          }
          if (side<0) rod(ridge(a),ridge(b),.055,.055,hem);
        }
        rod(eave(0),eave(1),.079,.079,hem);
        for (const t of [0,1]) {
          const pt=eave(t), peg=[pt[0]+side*.59,.205,pt[2]+(t ? -.37 : .37)];
          rod([peg[0],0,peg[2]],peg,.061,.046,T.wood);
          rod(seam(t),peg,.017,.017,T.plaster,T.plaster,4);
          rod([x-.121,h+.145,pt[2]],[x+.16,h-.2,pt[2]],.048,.048,T.darkWood,T.wood);
          rod([x+.121,h+.145,pt[2]],[x-.16,h-.2,pt[2]],.048,.048,T.darkWood,T.wood);
        }
      }
      // 脊线向下的包缝与扣带。
      for (const side of sides) {
        for (const t of [.25,.75]) {
          const u=front-d*t, v=[x+side*w*.283,h*.427-.115*Math.sin(t*Math.PI),u];
          rod(ridge(t),v,.017,.018,hem,hem,5);
          rod(v,[x+side*w/2,.12,u],.018,.017,hem,hem,5);
        }
      }
      rod([x-.405,door[1],front+.04],[x+.405,door[1],front+.04],.112,.112,T.straw,T.wood);
      for (const k of [-.264,.264]) rod([x+k,door[1],front+.04],[x+k+.061,door[1],front+.04],.12,.12,T.darkWood);
    }
    tent(cx(55),cz(126),3.95,2.71,3.44,T.tentRed,T.ridge);
    tent(cx(264),cz(128),3.96,2.66,3.44,T.tentTan,T.wood);

    // 两盏营地露营提灯（x=79, 240）
    for (const [lpx, lpy] of [[79, 129], [240, 131]]) {
      const lx = cx(lpx), lz = campLampZ(lpy);
      const at = y => [lx,y,lz];
      rod(at(.018),at(.158),.226,.188,T.metal);
      addBox(at(.353),[.257,.39,.257],T.lantern,{tag:5,stretch:true});
      for (const i of sides) addBox([lx+i*.17,.354,lz],[.044,.448,.046],T.metal);
      rod(at(.548),at(.69),.231,.097,T.metal,T.brass);
      arch(lx,.655,lz,.17,T.metal);
    }
    // 步道指路木牌（x=135, y=111）+ 露营装备箱与劈柴（x=226, y=124）
    const sgnX = cx(135), sgnZ = cz(111);
    rod([sgnX,0,sgnZ],[sgnX,1.28,sgnZ],.088,.071,T.darkWood);
    addBox([sgnX+.08,1.025,sgnZ+.081],[1.06,.375,.121],T.wood);
    addBox([sgnX+.05,1.025,sgnZ+.154],[.52,.062,.028],T.plaster);
    for (const i of sides) addBox([sgnX+.246,1.025+i*.052,sgnZ+.158],[.187,.058,.03],T.plaster,{rot:[0,0,-i*.64]});
    const supX = cx(226), supZ = cz(124);
    addBox([supX+.32,.388,supZ],[.76,.77,.62],T.shutter);
    addBox([supX+.32,.824,supZ],[.838,.14,.677],T.wood);
    for (const i of sides) addBox([supX+.32+i*.255,.82,supZ],[.075,.167,.694],T.darkWood);
    addBox([supX+.32,.695,supZ+.327],[.14,.19,.05],T.brass);
    for (const [dx,y] of [[-.68,.145],[-.37,.145],[-.505,.395]]) {
      rod([supX+dx,y,supZ-.355],[supX+dx,y,supZ+.45+dx*.12],.157,.144,T.darkWood,T.wood);
    }

    // 4. 林缘两棵老树。横枝从主干向两边展开，较小的亮叶沿受光面成簇生长。
    function oldTree(x,z,dir) {
      const at=(u,y,v)=>[x+dir*u,y,z+v];
      const base=at(0,.03,0), bend=at(.24,1.66,.16), fork=at(-.05,3.43,0);
      rod(base,bend,.56,.35,T.darkWood,T.darkWood,9);
      rod(bend,fork,.37,.28,T.darkWood);
      for (let i=0;i<6;i++) {
        const a=i*tau/6;
        rod(at(.08,.81,0),at(1.08*Math.cos(a),.02,.94*Math.sin(a)),.271,.065,T.darkWood);
      }
      const tip=at(2.7,3.18,.63), elbow=at(1.52,2.96,.56);
      if (dir>0) rod(elbow,campOwlPerch(),.116,.063,T.darkWood);
      rod(bend,elbow,.236,.145,T.darkWood);
      rod(elbow,tip,.146,.055,T.darkWood);
      rod(elbow,at(1.86,4.15,.42),.127,.069,T.darkWood);
      for (const [u,y,v,r] of [[-1.33,4.54,.32,1.69],[1.29,4.55,-.19,1.79],
          [-.31,4.72,1.12,1.88],[.14,5.14,-1.04,2.17],[.01,5.87,.14,1.81]]) {
        rod(fork,at(u,y,v),.225,.127,T.darkWood);
        crown(...at(u,y,v),r,r*.82,r*.89,T.deepLeaf);
        for (let k=0;k<4;k++) {
          const a=k*1.57+u, size=r*(.53+.22*rand());
          crown(...at(u+r*.55*Math.cos(a),y+r*(.21+rand()*.25),v+r*.515*Math.sin(a)),
            size,size*.67,size*.85,k%2?T.mtnMid:T.deepLeaf);
        }
      }
    }
    oldTree(cx(20),cz(108),1);
    oldTree(cx(298),cz(108),-1);

    // 5. 杉树每层外缘由下垂的枝尖和枝间凹口交替组成，层间错开角度。
    function fir(x,z,h,r,far) {
      const lean=(rand()-.5)*.55, layers=far?4:5, n=far?12:16;
      const tag=far?9:2;
      rod([x,0,z],[x+lean*.47,h*.56,z],r*.129,.071,T.darkWood);
      for (let k=0;k<layers;k++) {
        const t=k/layers, y=h*(.105+.694*t), w=r*(1-.795*t);
        const cx=x+lean*t, angle=rand()*tau, tall=h*(.43-.15*t);
        const center=[cx,y+tall*.27,z], tip=[cx+lean*.23,y+tall,z];
        const tile=far?T.mtnMid:k<2?T.pine:T.deepLeaf;
        const edge=[], shoulder=[];
        for (let i=0;i<n;i++) {
          const a=angle+tau*i/n, dx=w*Math.cos(a), dz=w*Math.sin(a);
          const radius = i%2 ? .718 : .933+rand()*.164;
          edge.push([cx+dx*radius,y+tall*(i%2 ? .21 : .085*rand()),z+dz*radius]);
          shoulder.push([cx+dx*.405,y+tall*(i%2 ? .45 : .41),z+dz*.405]);
        }
        band(edge,shoulder,center,tile,tag);
        for (let i=0;i<n;i++) {
          const j=(i+1)%n;
          pushSceneTri(shoulder[i],shoulder[j],tip,tile,tag,center);
          pushSceneTri(edge[i],edge[j],[cx,y+.025,z],tile,tag,center);
        }
      }
    }
    // 远层留一道较低的林隙。近层成组错落，沿两侧向营地延伸。
    for (let i=0;i<15;i++) {
      const x=-11.68+i*1.67;
      fir(x,-13.39+rand()*.98,3.6+rand()*1.94+Math.abs(x)*.124,1.32+rand()*.55,true);
    }
    for (const [x,z,h,r] of [
      [-11.27,-8.62,6.56,1.84],[-9.56,-10.3,4.9,1.42],[-7.57,-9.14,7.12,2.02],
      [-6.16,-7.83,3.72,1.39],[-4.82,-10.63,5.89,1.76],[-3.16,-8.29,4.82,1.34],
      [-1.2,-9.12,6.01,1.61],[1.48,-10.42,3.62,1.26],[3.95,-9.63,6.81,1.72],
      [5.68,-7.79,4.42,1.43],[7.89,-10.34,5.7,1.8],[9.29,-8.47,7.47,2.17],
      [11.48,-9.65,4.7,1.48],[-11.61,-5.89,3.52,1.31],[11.65,-5.78,4.16,1.24],
      [-5.32,-5.82,2.32,.86],[3.29,-7.08,2.68,.93],[7.31,-6.48,3.06,.97]
    ]) fir(x,z,h*.872,r,false);

    // 6. 林下灌丛和草花集中在林缘、树根和溪岸，留出中间的活动区域。
    function thicket(x,z,r) {
      for (let i=0;i<6;i++) {
        const size=r*(.42+.46*rand());
        crown(x+r*Math.cos(i*2.4)*.74,.31*size,z+r*.53*Math.sin(i*2.4),size,size*.86,size*.85,i%3?T.deepLeaf:T.mtnMid);
      }
      for (let i=0;i<5;i++) tuft(x+r*(rand()*2-1),z+r*.77,.24+rand()*.56);
    }
    for (let i=0;i<15;i++) {
      const x=-11.65+i*1.63;
      if (x<.2 || x>2.5) thicket(x,-7.15+Math.sin(x)*1.13,.93+rand()*.62);
    }
    for (const [x,z,r] of [[-11.21,-2.71,1.09],[-8.36,-3.76,1.23],[-4.18,-1.65,.87],
      [10.99,.71,1.03],[10.89,-2.89,1.16],[7.94,-3.42,.99],[-11.63,4.24,.93],[11.69,4.03,.84]]) {
      thicket(x,z,r);
      wildflowers(x-.39,z+r*.89,5);
    }
    for (const [x,z,r] of [[-11.87,2.74,.79],[-6.05,-4.16,1.21],[5.09,-5.38,1.36],
      [10.85,3.12,.89],[-3.04,-5.15,.69],[11.15,-4.64,.78]]) stones(x,z,r);
    for (const [x,z] of [[-9.35,3.51],[-4.38,1.85],[4.59,3.79],[2.65,-3.76],[-2.24,-3.68],[9.52,4.09]]) {
      for (let k=0;k<7;k++) tuft(x+rand()*1.36-.68,z+rand()*.7,.17+rand()*.28);
      wildflowers(x,z,4);
    }
    for (const [mx,my] of [[30,114],[38,116],[282,115],[290,117]]) {
      const x=cx(mx), z=cz(my);
      rod([x,0,z],[x,.239,z],.078,.06,T.plaster);
      addSceneDome(x,.217,z,.198,.196,.16,8,T.tentRed);
    }
  }

  /* ==================== 6. 海边灯塔 ==================== */
  function buildSeaSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles, metal:[15,0], fire:[15,1], lantern:[14,0], smoke:[4,2],
      sand:[5,5], sea:[7,5], red:[9,5], white:[10,5], mat:[14,5],
      stripe:[13,5], glass:[9,3], iron:[7,4],
    };
    const {addBox,rod}=miniatureParts(T);
    const sx=mapX, sz=mapZ, tau=Math.PI*2, sides=[-1,1];
    const circle=(n,point)=>Array.from({length:n},(_,i)=>point(i*tau/n,i));
    // 让一组曲面与实体一起随海浪或风摆动。
    function moving(part,pivot,build) {
      const start=customTris.length, boxStart=cuboids.length;
      build();
      for (let i=start;i<customTris.length;i++) Object.assign(customTris[i],{part,pivot});
      for (let i=boxStart;i<cuboids.length;i++) Object.assign(cuboids[i],{part,pivot});
    }
    function hoop(x,y,z,r,thick,tile,vertical=false) {
      const path=(a,radius,off)=>vertical
        ? [x+radius*Math.cos(a),y+radius*Math.sin(a),z+off]
        : [x+radius*Math.cos(a),y+off,z+radius*Math.sin(a)];
      const ring=a=>circle(8,t=>path(a,r+thick*Math.cos(t),thick*Math.sin(t)));
      for (let i=0;i<24;i++) {
        const a=i*tau/24, b=(i+1)*tau/24;
        band(ring(a),ring(b),path((a+b)/2,r,0),i%6<2?T.white:tile,0);
      }
    }
    // 海滩与海面共用一张连续表面。湿沙、水深和浪线依同一条曲线着色。
    addBox([0,-.92,-2],[26,.96,26],T.darkWood);
    for (const [z,length,top,edge] of [[4.8,12.4,T.sand,T.wood],[-8.2,13.6,T.sea,T.blueTile]]) {
      addBox([0,-.22,z],[26,.44,length],[edge,edge,top,edge,edge,edge],{tag:17});
    }
    function rock(x,z,r,h,d,seed) {
      const ring=(y,w,turn)=>circle(7,(a,i)=>{
        const size=w*(1+.14*Math.sin(seed+i*3.9));
        return [x+r*(size*Math.cos(a+turn)+.19*y),h*(y+.08*Math.cos(2*a+seed)),z+d*size*Math.sin(a+turn)];
      });
      const base=ring(-.14,.89,0), mid=ring(.48,1,.09), upper=ring(.91,.72,.21);
      const center=[x,h*.36,z];
      band(base,mid,center,T.slate,0);
      band(mid,upper,center,T.stone,0);
      for (let i=0;i<7;i++) pushSceneTri(upper[i],upper[(i+1)%7],[x,h,z],T.paleStone,0,center);
    }
    for (const [x,z,r,h,d] of [
      [-10.71,-13.25,2.23,1.19,1.5],[-8.73,-13.26,1.39,.68,1.16],[-7.23,-13.54,.76,.33,.7],
      [-10.54,2.32,.98,.84,.77],[-9.49,2.58,.61,.48,.61],[-11.54,2.74,.48,.38,.57],
      [6.07,1.38,1.13,.87,.86],[5.26,2.57,.69,.48,.64],[8.93,1.34,1.19,1.03,1.03],
      [9.93,1.02,.59,.47,.65],[8.16,2.44,.91,.56,.63],[6.17,-.87,.74,.55,.91],
      [8.36,-1.13,.86,.57,.89],[9.11,-1.46,.55,.37,.66]
    ]) rock(x,z,r,h,d,x);

    // 六段连续收分的塔身，与原画一样从白色起、红色收顶。
    const X=sx(266), Z=sz(118);
    const axis=y=>[X,y,Z];
    const drum=(lo,hi,r0,r1,tile,tag=0)=>rod(axis(lo),axis(hi),r0,r1,tile,tile,24,tag);
    const polar=(a,r,y)=>[X+r*Math.sin(a),y,Z+r*Math.cos(a)];
    drum(0,.41,1.73,1.58,T.slate);
    drum(.41,.59,1.61,1.61,T.white);
    const radius=i=>1.125-i*.077;
    for (let i=0;i<6;i++) drum(.59+i*.975,.59+(i+1)*.975,radius(i),radius(i+1),i%2?T.red:T.white);
    for (let i=0;i<4;i++) addBox([X,.073*(4-i),Z+1.58+i*.28],[1.07,.146*(4-i),.34],T.paleStone);
    function arch(y,r,z,tile) {
      addBox([X,y-r*1.21,z],[r*2,2.43*r,.15],tile);
      rod([X,y,z-.075],[X,y,z+.075],r,r,tile,tile,16);
    }
    arch(1.48,.386,Z+1.07,T.iron);
    arch(1.46,.323,Z+1.111,T.darkWood);
    for (let i=-2;i<=2;i++) addBox([X+i*.116,1.04,Z+1.19],[.099,.86,.027],T.wood);
    addSceneSphere(X+.18,1.06,Z+1.23,.054,.054,.046,4,7,T.brass);
    arch(3.61,.173,Z+.86,T.iron);
    addBox([X,3.44,Z+.948],[.214,.35,.033],T.glass,{tag:4,stretch:true});
    addBox([X,3.212,Z+.918],[.464,.063,.206],T.slate);
    rod([X+.806,.59,Z+.94],[X+.806,1.84,Z+.94],.045,.045,T.darkWood);
    hoop(X+.806,1.382,Z+1.014,.273,.083,T.red,true);
    // 悬挑平台、环形栏杆、灯室竖框与低矮红色顶盖。
    drum(6.44,6.606,.75,1.184,T.iron);
    drum(6.606,6.716,1.205,1.205,T.metal);
    for (let i=0;i<16;i++) {
      const a=i*tau/16, b=(i+1)*tau/16;
      rod(polar(a,1.117,6.702),polar(a,1.117,7.19),.026,.026,T.iron,T.iron,5);
      rod(polar(a,1.117,7.19),polar(b,1.117,7.19),.034,.034,T.iron,T.iron,6);
      if (i%2===0) rod(polar(a,.592,6.72),polar(a,.592,7.81),.041,.041,T.iron);
    }
    drum(6.716,6.898,.688,.688,T.iron);
    drum(6.898,7.71,.573,.573,T.lantern,5);
    drum(7.71,7.794,.686,.686,T.iron);
    drum(7.794,7.877,.792,.792,T.red,3);
    drum(7.877,8.203,.762,.173,T.red,3);
    drum(8.203,8.39,.084,.056,T.iron);
    addSceneSphere(X,8.411,Z,.073,.085,.073,4,8,T.brass);

    // 椰树的主干由相连的锥段构成，羽叶两侧分别沿中脉下垂。
    function palm(x,z,h,lean,phase) {
      const axis=t=>[x+lean*t*t,h*t,z-.17*t];
      for (let i=0;i<12;i++) {
        const r=.259-.009*i;
        rod(axis(i/12),axis((i+1)/12),r,r-.034,T.wood,T.darkWood,9);
        rod(axis(i/12),axis((i+.121)/12),r+.008,r,T.darkWood,T.darkWood,9);
      }
      const top=axis(1);
      for (const a of [0,1.8,3.8,5]) {
        addSceneSphere(top[0]+.223*Math.cos(a),h-.23,top[2]+.234*Math.sin(a),.213,.245,.194,5,8,T.darkWood);
      }
      moving(8,top,()=>{
        for (let i=0;i<11;i++) {
          const a=i*2.4+phase, len=h*(.528+.078*Math.cos(i*3.5));
          const dx=Math.cos(a), dz=Math.sin(a), lift=i%3===0?1.54:.81;
          const pt=(t,k=0)=>{
            const v=len*(t+.035*Math.abs(k));
            const w=Math.pow(Math.sin(Math.PI*t),.65)*k*len*.152;
            return [top[0]+v*dx-w*dz,h+lift*t*3.1-(lift*2.76+1.04)*t*t-Math.abs(w)*.64,top[2]+v*dz+w*dx];
          };
          for (const side of sides) {
            const tile=i%3===0 ? T.leaf : side===1 ? T.deepLeaf : T.pine;
            for (let k=0;k<10;k++) {
              const t=k/10, u=(k+1)/10;
              const a=pt(t), b=pt(u), c=pt(t,side), d=pt(u-.012,side);
              const mid=pt(t+.05,.28*side), below=[top[0],h-6,top[2]];
              pushSceneTri(a,b,mid,tile,2,below);
              pushSceneTri(a,mid,c,tile,2,below);
              pushSceneTri(c,mid,d,tile,2,below);
              pushSceneTri(mid,b,d,tile,2,below);
            }
          }
        }
      });
    }
    palm(sx(38),sz(126),4.68,.69,.18);
    palm(sx(66),sz(120),3.39,1.37,1.26);
    for (const [x,z] of [[-8.59,1.18],[-6.6,.08],[-10.9,2.62],[6,1.19],[9.55,1.52],
      [5.91,9.87],[7.68,9.19],[9.96,9.95],[11.21,9.13],[-1.94,-.53]]) {
      for (let j=0;j<9;j++) {
        const a=j*2.4, c=Math.cos(a), d=Math.sin(a), r=.25+.22*(.5+.5*Math.cos(j*x));
        rod([x+c*.15,0,z+d*.12],[x+c*r,r*(.91+.45*d),z+d*r],.072,.008,j%3?T.leaf:T.newLeaf,T.leaf,4);
      }
    }
    // 潮池、条纹遮阳伞与沙滩球。
    addSceneDome(sx(31),.004,sz(142),1.24,.68,.034,15,T.shutter);
    addSceneDome(sx(32),.028,sz(142),.99,.51,.015,15,T.blueTile);
    const px=sx(48), pz=sz(169);
    addBox([sx(63),.024,pz],[2.6,.043,1.683],T.mat,{stretch:true});
    rod([px,0,pz],[px,2.58,pz],.041,.038,T.wood);
    const canopy=(a,r,y)=>[px+r*Math.cos(a),y,pz+r*Math.sin(a)];
    for (let i=0;i<10;i++) {
      const a=i*tau/10, b=(i+1)*tau/10, tile=i%2 ? T.plaster : T.stripe;
      const point=(t,k)=>canopy(a+(b-a)*t,[0,.92,1.65,1.64][k],
        [2.65,2.436,2.023,1.959][k]+[0,.067,.022,-.13][k]*Math.sin(t*Math.PI));
      for (let j=0;j<4;j++) {
        const u=j/4, v=(j+1)/4;
        for (let k=0;k<3;k++) {
          const inside=[px,1,pz];
          pushSceneTri(point(u,k),point(u,k+1),point(v,k+1),tile,3,inside);
          if (k) pushSceneTri(point(u,k),point(v,k+1),point(v,k),tile,3,inside);
        }
      }
      rod([px,2.28,pz],point(0,2),.016,.022,T.wood,T.wood,5);
    }
    addSceneSphere(px,2.668,pz,.095,.081,.095,4,7,T.brass);
    const ball=[sx(20),.403,sz(163)];
    const bp=(a,t)=>[ball[0]+.407*Math.sin(t)*Math.cos(a),.407+.407*Math.cos(t),ball[2]+.407*Math.sin(t)*Math.sin(a)];
    for (let i=0;i<8;i++) {
      const tile=[T.red,T.white,T.blueTile,T.white,T.brass,T.white,T.shutter,T.white][i];
      for (let j=0;j<8;j++) {
        const a=i*tau/8, b=a+tau/8, u=j*tau/16, v=u+tau/16;
        pushSceneTri(bp(a,u),bp(b,u),bp(a,v),tile,0,ball);
        pushSceneTri(bp(a,v),bp(b,u),bp(b,v),tile,0,ball);
      }
    }
    const sc=sx(77), scz=sz(145);
    addBox([sc,.27,scz],[1.19,.54,.72],T.straw);
    addBox([sc,.144,scz+.36],[.27,.305,.056],T.darkWood);
    rod([sc,.285,scz+.342],[sc,.285,scz+.4],.136,.136,T.darkWood);
    for (const k of sides) {
      const x=sc+k*.51;
      rod([x,0,scz],[x,.781,scz],.288,.221,T.straw);
      for (let i=0;i<6;i++) addBox([x+.16*Math.cos(i*tau/6),.824,scz+.16*Math.sin(i*tau/6)],[.101,.105,.11],T.straw);
    }
    rod([sc,.51,scz],[sc,1.214,scz],.022,.022,T.wood);
    pushSceneTri([sc,1.2,scz],[sc,.99,scz],[sc+.36,1.13,scz],T.red,0,[sc,.99,scz-.1]);

    const log=sx(98), logZ=sz(153);
    rod([log-1.07,.225,logZ+.08],[log+1.07,.225,logZ-.08],.237,.221,T.wood,T.straw,10);
    const post=sx(103), postZ=sz(135);
    rod([post,0,postZ],[post,2.48,postZ],.078,.067,T.darkWood);
    rod([post-.113,2.4,postZ],[post+1.04,2.4,postZ],.07,.067,T.wood);
    const hook=[post+.687,2.36,postZ];
    moving(8,hook,()=>{
      rod(hook,[hook[0],2.111,postZ],.015,.015,T.iron);
      addSceneDome(hook[0],2.102,postZ,.224,.222,.132,8,T.shutter);
      for (const k of [-1,0,1]) {
        const x=hook[0]+k*.137, y=1.44+k*.128;
        rod([x,2.11,postZ],[x,y,postZ],.011,.011,T.wood);
        addSceneSphere(x,y,postZ,.063,.129,.045,5,8,k?T.plaster:T.brass);
      }
    });
    hoop(sx(126),.153,sz(128),.564,.163,T.blueTile);
    hoop(sx(150),.153,sz(132),.563,.163,T.stripe);
    const fireX=sx(150), fireZ=sz(142);
    for (let i=0;i<9;i++) {
      const a=i*tau/9;
      addSceneSphere(fireX+.722*Math.cos(a),.106,fireZ+.676*Math.sin(a),.229,.161,.208,4,7,T.stone);
    }
    for (const k of sides) rod([fireX-.55,.121,fireZ+k*.31],[fireX+.55,.216,fireZ-k*.31],.128,.091,T.darkWood,T.wood);
    for (const [dx,h,r] of [[0,1,.262],[-.25,.68,.155],[.244,.562,.153]]) {
      addSceneCone(fireX+dx,.195,fireZ,r,r,h,7,T.brass,6,null,5,[fireX,.13,fireZ]);
    }

    // 烧烤架与四根烤串。
    const grX = sx(218), grZ = sz(154);
    addBox([grX, 0.72, grZ], [1.62, 0.30, 0.86], T.metal);          // 铸铁炭槽
    addBox([grX, 0.88, grZ], [1.74, 0.08, 0.96], T.metal);          // 烤炉翻边
    addBox([grX, 0.24, grZ], [1.26, 0.08, 0.56], T.darkWood);       // 下层木置物板
    for (const [ox, oz] of [[-0.64,-0.32],[0.64,-0.32],[-0.64,0.32],[0.64,0.32]]) {
      addBox([grX + ox, 0.36, grZ + oz], [0.10, 0.72, 0.10], T.metal);
    }
    addBox([grX, 0.88, grZ], [1.32, 0.08, 0.60], T.fire, { tag: 6, part: 5, pivot: [grX, 0.84, grZ] }); // 红热木炭
    for (const gz of [-0.22, 0.0, 0.22]) addBox([grX, 0.94, grZ + gz], [1.52, 0.04, 0.04], T.white); // 烤网铁丝

    for (const kx of [-0.48, -0.16, 0.16, 0.48]) {
      addBox([grX + kx, 1.00, grZ + 0.06], [0.05, 0.05, 0.96], T.straw);       // 竹签
      addBox([grX + kx, 1.02, grZ - 0.18], [0.18, 0.14, 0.18], T.red);      // 烤肉块
      addBox([grX + kx, 1.02, grZ + 0.02], [0.16, 0.13, 0.14], T.leaf);       // 青椒片
      addBox([grX + kx, 1.02, grZ + 0.20], [0.18, 0.14, 0.18], T.darkWood);   // 焦香烤肠
    }
    addBox([grX + 0.12, 1.48, grZ], [0.34, 0.30, 0.34], T.smoke, { part: 6, pivot: [grX + 0.12, 1.08, grZ], tag: 7 });

    // 岸上的小艇和远处的渔船共用逐渐收尖、船头微翘的船壳。
    function hull(x,z,length,width,h) {
      const inside=[x,h*.48,z];
      const outline=(k,y)=>circle(20,a=>{
        const u=Math.cos(a), v=Math.sin(a)*(1-.51*u*u);
        return [x+u*length*k,h*(y+.24*u*u*y),z+v*width*k];
      });
      const rim=outline(1,1), upper=outline(.98,.847), lower=outline(.71,.018), inset=outline(.893,.985);
      band(lower,upper,inside,T.shutter,0);
      band(upper,rim,inside,T.plaster,0);
      band(rim,inset,inside,T.wood,0);
      band(inset,outline(.63,.215),[x,h*2,z],T.darkWood,0);
      addSceneDome(x,.123*h,z,length*.751,width*.756,h*.194,18,T.wood);
    }
    const bx=sx(289), bz=sz(157);
    hull(bx,bz,1.79,.731,.683);
    for (const k of [-1,0,1]) addBox([bx+k*.726,.553,bz],[.231,.075,k?1.024:1.225],T.wood);
    for (let j=0;j<6;j++) {
      const x=bx+.73+j*.109;
      rod([x,.77,bz],[x+.139,.723,bz+.438],.017,.017,T.plaster);
      rod([x+.139,.723,bz+.438],[x+.24,.15,bz+.726],.017,.017,T.plaster);
      rod([bx+.87+j*.02,.724-j*.11,bz+.439+j*.058],[bx+1.42+j*.02,.724-j*.11,bz+.439+j*.058],.015,.015,T.plaster);
    }
    const boardX=sx(260), boardZ=sz(155);
    const outline=(r,z)=>circle(18,a=>{
      const h=.94*Math.cos(a)*r;
      return [boardX+.3*(h+.95)+r*.311*Math.sin(a),.95+h,boardZ+z];
    });
    const edge=outline(1,0), inner=outline(.873,.076);
    band(edge,inner,[boardX,.92,boardZ],T.shutter,0);
    for (let j=0;j<18;j++) {
      pushSceneTri(inner[j],inner[(j+1)%18],[boardX+.253,.99,boardZ+.088],T.plaster,0,[boardX,1,boardZ-.3]);
      pushSceneTri(edge[j],edge[(j+1)%18],[boardX+.253,.99,boardZ-.078],T.shutter,0,[boardX,1,boardZ+.3]);
    }

    rod([boardX+.035,.136,boardZ+.084],[boardX+.531,1.778,boardZ+.084],.032,.034,T.shutter);
    const boatX=sx(168), boatZ=-9.14;
    moving(2,[boatX,0,boatZ],()=>{
      hull(boatX,boatZ,1.115,.472,.428);
      addBox([boatX-.095,.686,boatZ],[.924,.565,.671],T.plaster);
      for (const side of sides) {
        for (const dx of [-.321,.113]) addBox([boatX+dx,.752,boatZ+side*.342],[.272,.232,.032],T.glass,{tag:4});
      }
      addBox([boatX-.112,1.011,boatZ],[1.054,.086,.78],T.red);
      rod([boatX+.446,.38,boatZ],[boatX+.446,1.433,boatZ],.037,.032,T.darkWood);
      addBox([boatX+.641,1.311,boatZ],[.38,.174,.044],T.red);
    });
    const buoyX=sx(143), buoyZ=-6.39;
    moving(2,[buoyX,0,buoyZ],()=>{
      const at=y=>[buoyX,y,buoyZ];
      rod(at(-.06),at(.16),.211,.301,T.red);
      rod(at(.16),at(.26),.301,.223,T.white);
      rod(at(.26),at(.42),.223,.116,T.red);
      rod(at(.42),at(.66),.034,.034,T.iron);
      addSceneSphere(buoyX,.66,buoyZ,.087,.103,.087,4,7,T.brass);
    });
  }

  /* ==================== 7. 按 2D 原画 1:1 精工搭建 26×26 雪山木屋微缩剖面箱庭 (CABIN) ==================== */
  function buildCabinSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles,
      interior: [8,0], lantern: [14,0], metal: [15,0], iron: [7,4],
      fire: [15,1], smoke: [4,2], logEnd: [5,2], pineForest: [3,5], lhWhite: [10,5],
      logWall: [0,6], floorPlank: [1,6], cabinPlinth: [2,6], rugCream: [3,6], rugRed: [4,6],
      curtainRed: [5,6], fireplaceStone: [7,6], radioWood: [10,6], painting: [12,6],
      chairTeal: [13,6], kettleCast: [14,6], scarfTeal: [15,6], bikeTeal: [5,4],
      russet: [8,3], flowerY: [5,1],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];
    const tau = 2 * Math.PI;
    const cx = px => ((px - 160) / 160) * 10.6;
    const cz = py => ((py - 130) / 50) * 13.4 - 4.6;

    function arch(x, y, z, r, tile, segs = 8) {
      const pt = i => [x + r * Math.cos(i * Math.PI / segs), y + r * Math.sin(i * Math.PI / segs), z];
      for (let i = 0; i < segs; i++) rod(pt(i), pt(i + 1), .022, .022, tile, tile, 5);
    }

    /* 1. 三层微缩木质剖面底座（参考小院与街角层次）+ 仅限室内的暖木地板 + 墙外完整环绕立体雪地 */
    addBox([0, -.78, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.16, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.23, BOARD_CENTER_Z], [BOARD_SIZE - .06, .15, BOARD_SIZE - .06], T.stone);
    // 室内暖木宽板地板严格限定在房间内部（X ∈ [-13.0, +11.80], Z ∈ [-8.60, +11.0]），绝不外溢到墙外！
    addBox([-.60, -.10, 1.20], [24.80, .20, 19.60],
      [T.darkWood, T.darkWood, T.floorPlank, T.darkWood, T.darkWood, T.darkWood]);
    // 窗外后院厚雪坡（Z ∈ [-15.0, -8.60]）+ 右墙外侧室外雪地（X ∈ [+11.80, +13.0], Z ∈ [-8.60, +11.0]）
    addBox([0, -.06, -11.80], [BOARD_SIZE, .28, 6.40],
      [T.slate, T.slate, T.lhWhite, T.darkWood, T.slate, T.slate]);
    addBox([12.40, -.06, 1.20], [1.20, .28, 19.60],
      [T.slate, T.slate, T.lhWhite, T.darkWood, T.slate, T.slate]);
    // 后院与右墙外侧柔和雪丘起伏（让窗外视野和右外墙脚更有厚实积雪感）
    for (const [sx, sz, rx, ry, rz] of [
      [-9.8, -11.2, 2.8, .38, 1.9], [-5.2, -12.6, 3.6, .52, 2.2],
      [-0.5, -11.5, 3.0, .42, 1.8], [ 4.8, -12.4, 3.8, .55, 2.1], [ 9.8, -11.6, 2.9, .40, 1.9],
      [12.35, -6.2, .56, .24, 2.4], [12.38, .6, .54, .22, 3.0], [12.36, 7.2, .55, .24, 2.6],
    ]) addSceneSphere(sx, .05, sz, rx, ry, rz, 5, 10, T.lhWhite);

    // 把雪线沿山脊折下来，窗内和背面都能看到连续的山体。
    const ridge = [
      [-12.95, 2.1], [-11.8, 5.5], [-10.4, 6.1], [-9.7, 5.85], [-8.8, 7.1],
      [-8.1, 7.25], [-6.9, 6.08], [-6.1, 5.84], [-5.32, 6.36], [-4.36, 5.62],
      [-3.48, 5.22], [-2.32, 5.68], [-1.74, 5.41], [-.62, 6.47], [.45, 6.64],
      [1.9, 6.1], [3.2, 5.9], [4.7, 7.2],
      [5.25, 6.96], [6.55, 7.6], [8.6, 5.2], [10.35, 6.1], [12.95, 3.1],
    ];
    const crest = ridge.map(([x,y],i) => [x, y, -14.12 + .32*Math.sin(4*i)]);
    const ends = [];
    for (const s of sides) {
      const foot = ridge.map(([x],i) => [x, .06, s < 0 ? -14.98 : -12.1 + .48*Math.cos(i*5)]);
      const snowLine = crest.map((p,i) => {
        const v = mix3(p, foot[i], .17 + .09*Math.cos(i*2.5));
        v[2] += s*.12;
        return v;
      });
      ends.push({foot,snowLine});
      for (let i=1; i<crest.length; i++) {
        const inside = [crest[i][0], 0, -14.1];
        for (const [hi,lo,tile] of [[crest,snowLine,T.lhWhite],[snowLine,foot,T.mtnFar]]) {
          pushSceneTri(hi[i-1],hi[i],lo[i-1],tile,0,inside);
          pushSceneTri(lo[i-1],hi[i],lo[i],tile,0,inside);
        }
      }
    }
    for (const i of [0,crest.length-1]) {
      const [a,b] = ends, inner = [0,1,-14];
      pushSceneTri(crest[i],a.snowLine[i],b.snowLine[i],T.lhWhite,0,inner);
      pushSceneTri(a.snowLine[i],a.foot[i],b.foot[i],T.mtnFar,0,inner);
      pushSceneTri(b.snowLine[i],a.snowLine[i],b.foot[i],T.mtnFar,0,inner);
    }

    // 窗外多层次立体雪松（圆柱树干 + 交错墨绿松针与皑皑雪帽）
    function addSnowPine(px0, pz0, r, h) {
      rod([px0, .06, pz0], [px0, h * .28, pz0], .16, .11, T.darkWood, T.darkWood, 7);
      // 每层树冠用一条高低起伏的积雪边，露出下方的深色枝梢。
      for (let k=0; k<4; k++) {
        const y = h*(.14+k*.186), radius = r*(1-k*.205);
        const ring = (scale,dy) => Array.from({length:12},(_,i)=>{
          const a = tau*i/12 + k*.76 + px0;
          const rr = scale*radius*(i%2 ? .78 : 1);
          return [px0+rr*Math.cos(a),y+dy*h+(i%2 ? .035*h : .06*Math.sin(i+px0)),pz0+rr*Math.sin(a)];
        });
        const inside = [px0,y+.13*h,pz0];
        const fringe = ring(1,0), cap = ring(.82,.086);
        band(fringe,cap,inside,k%2 ? T.pineForest : T.pine,0);
        for (let i=0; i<12; i++) {
          pushSceneTri(cap[i],cap[(i+1)%12],[px0,y+.303*h,pz0],T.lhWhite,0,inside);
          pushSceneTri(fringe[i],fringe[(i+1)%12],[px0,y,pz0],T.pineForest,0,inside);
        }
      }
    }
    for (const [px0, pz0, r, h] of [
      [-11.5,-10.9,1.14,4.8],[-9.6,-12.1,1.10,5.2],[-7.75,-10.9,.95,3.65],
      [-6.53,-11.45,1.18,5.73],[-5.24,-10.10,.89,4.57],[-4.34,-11.73,1.04,5.09],
      [-3.08,-10.66,1.12,5.48],[-1.52,-11.49,1.10,4.96],[.47,-10.37,.95,4.58],
      [2.8,-11.75,1.31,5.1],[5.96,-10.77,1.22,4.95],[8.6,-11.25,1.26,5.45],
    ]) addSnowPine(px0, pz0, r, h);

    /* 2. L 型原木剖面墙（后墙 + 延伸至最右前角的完整右墙，带转角榫卯木柱、踢脚线、顶梁与外檐雪边） */
    const wallZ = -8.60, wallH = 8.40;
    // 后墙（绕开雪景大窗 X ∈ [-7.4, -3.2], Y ∈ [3.10, 6.20]，严密止于右墙 X = +11.80）
    addBox([-10.20, wallH * .5, wallZ], [5.60, wallH, .62], T.logWall);
    addBox([-5.30,  1.55,       wallZ], [4.20, 3.10,  .62], T.logWall);
    addBox([-5.30,  7.30,       wallZ], [4.20, 2.20,  .62], T.logWall);
    addBox([ 4.30,  wallH * .5, wallZ], [15.00, wallH, .62], T.logWall);
    // 右侧完整剖面墙（X = +11.80，从后墙 -8.60 一直延伸至最右前角 +10.70！）
    addBox([11.80, wallH * .5, 1.05], [.60, wallH, 19.40], T.logWall);
    // 三根转角原木立柱 + 顶冠粗木梁 + 切面檐椽 + 精致双层踢脚线
    for (const [px0, pz0] of [[-12.88, wallZ], [11.80, wallZ], [11.80, 10.72]]) {
      rod([px0, 0, pz0], [px0, wallH + .28, pz0], .36, .36, T.darkWood, T.wood, 10);
    }
    addBox([-0.54, wallH + .16, wallZ], [25.2, .34, .88], T.darkWood);
    addBox([-0.54, wallH + .35, wallZ - .04], [25.4, .12, 1.02], T.wood);
    addBox([11.80, wallH + .16, 1.05], [.88, .34, 19.70], T.darkWood);
    addBox([11.84, wallH + .35, 1.05], [1.02, .12, 19.90], T.wood);
    // 后墙与右墙外檐短椽 + 屋檐积雪薄边
    for (let rx = -11.6; rx <= 11.2; rx += 1.9) {
      addBox([rx, wallH + .12, wallZ - .54], [.14, .16, .66], T.wood);
    }
    for (let rz = -7.2; rz <= 9.8; rz += 2.1) {
      addBox([12.34, wallH + .12, rz], [.66, .16, .14], T.wood);
    }
    addBox([-0.54, wallH + .44, wallZ - .44], [25.2, .11, .34], T.lhWhite);
    addBox([12.24, wallH + .44, 1.05], [.34, .11, 19.80], T.lhWhite);
    // 室内双层踢脚线（后墙 + 完整右墙）
    addBox([-0.54, .22, wallZ + .35], [24.2, .44, .13], T.darkWood);
    addBox([-0.54, .44, wallZ + .34], [24.2, .06, .16], T.wood);
    addBox([11.46, .22, 1.15], [.13, .44, 19.10], T.darkWood);
    addBox([11.45, .44, 1.15], [.16, .06, 19.10], T.wood);
    // 梁柱和斜撑沿剖面收边，保持房间中间开敞。
    addBox([-.6,7.95,-8.18],[24.82,.49,.36],T.darkWood);
    addBox([-.6,7.67,-8.14],[24.82,.08,.37],T.wood);
    addBox([11.33,7.95,1.08],[.44,.49,19.42],T.darkWood);
    addBox([11.32,7.67,1.08],[.47,.08,19.42],T.wood);
    for (const z of [-7.98, 1.32, 10.34]) {
      addBox([11.31,3.98,z],[.48,7.96,.48],T.darkWood);
      addBox([11.28,.36,z],[.62,.72,.66],T.darkWood);
      for (const s of sides) {
        if (z+s*2 < -8 || z+s*2 > 10.5) continue;
        addBox([11.3,6.84,z+s*1.05],[.32,2.68,.29],T.darkWood,{rot:[s*.785,0,0]});
      }
    }
    for (const x of [-12.66,11.3]) {
      const s = x<0 ? 1 : -1;
      addBox([x,3.98,-8.12],[.42,7.96,.46],T.darkWood);
      addBox([x+s,6.86,-8.12],[.30,2.58,.32],T.darkWood,{rot:[0,0,-s*.785]});
    }
    // 底座上细窄的实木封边。
    addBox([0,-.27,10.97],[25.96,.12,.10],T.wood);
    for (const s of sides) addBox([s*12.97,-.27,-2],[.1,.12,26],T.wood);

    /* 3. 左侧深凹十字木框大窗 + 立体褶皱砖红窗帘 + 黄铜帘杆 */
    const winX = -5.30;
    // 外框贴脸 + 内凹木框 + 挑出双层窗台
    addBox([winX, 3.12, wallZ + .22], [4.76, .18, .82], T.wood);
    addBox([winX, 2.98, wallZ + .20], [4.54, .14, .70], T.darkWood);
    addBox([winX, 6.26, wallZ + .12], [4.68, .22, .74], T.darkWood);
    addBox([winX, 6.38, wallZ + .16], [4.84, .10, .82], T.wood);
    for (const s of sides) {
      addBox([winX + s * 2.18, 4.68, wallZ + .10], [.24, 3.22, .74], T.darkWood);
      addBox([winX + s * 2.04, 4.68, wallZ + .08], [.10, 3.04, .68], T.wood);
    }
    // 窗外窗台积雪条
    addBox([winX, 3.24, wallZ - .34], [4.26, .12, .24], T.lhWhite);
    // 精致十字窗棂（带细窄层次）
    addBox([winX, 4.68, wallZ + .06], [.15, 3.02, .20], T.wood);
    addBox([winX, 4.68, wallZ + .06], [4.10, .15, .20], T.wood);
    addBox([winX, 4.68, wallZ + .14], [.07, 3.02, .06], T.plaster);
    addBox([winX, 4.68, wallZ + .14], [4.10, .07, .06], T.plaster);
    // 黄铜窗帘杆（圆柱 + 支座 + 两端黄铜球头）
    const rodY = 6.74, rodZ = wallZ + .56;
    rod([winX - 3.35, rodY, rodZ], [winX + 3.35, rodY, rodZ], .062, .062, T.brass, T.brass, 10);
    for (const s of sides) {
      addSceneSphere(winX + s * 3.44, rodY, rodZ, .13, .13, .13, 6, 9, T.brass);
      addBox([winX + s * 2.65, rodY, wallZ + .40], [.10, .18, .32], T.darkWood);
    }
    // 帘布在腰带处收拢，褶线从挂环垂下，略微向窗台外张开。
    for (const s of sides) {
      for (let i=0; i<5; i++) {
        const dx = (i-2)*.247, z = rodZ + .05*Math.cos(i*2.8);
        const top = [winX+s*2.57+dx,rodY-.07,z];
        const tie = [winX+s*2.73+dx*.63,3.76,z+.10];
        const hem = [winX+s*2.63+dx*1.04,2.06+.06*Math.sin(i*2),z+.05];
        rod(top,tie,.158,.109,T.curtainRed);
        rod(tie,hem,.109,.158,T.curtainRed);
        rod(top,[top[0],rodY+.06,z],.081,.072,T.brass);
      }
      const x = winX+s*2.73;
      addBox([x,3.76,rodZ+.10],[.91,.105,.34],T.brass);
      rod([x,3.76,rodZ+.27],[x+s*.14,3.4,rodZ+.28],.025,.023,T.brass);
      rod([x+s*.14,3.4,rodZ+.28],[x+s*.14,3.22,rodZ+.28],.04,.093,T.brass);
    }

    /* 4. 窗下精工立体铸铁暖气片（9 片独立散热片 + 上下集水管 + 黄铜温控阀 + 入地管） */
    const radZ = wallZ + .68;
    rod([winX - 1.56, 1.92, radZ], [winX + 1.56, 1.92, radZ], .095, .095, T.slate, T.slate, 8);
    rod([winX - 1.56, .62,  radZ], [winX + 1.56, .62,  radZ], .095, .095, T.slate, T.slate, 8);
    for (let i = -4; i <= 4; i++) {
      const rx = winX + i * .36;
      addBox([rx, 1.27, radZ], [.18, 1.48, .44], T.metal);
      rod([rx, .55, radZ + .17], [rx, 1.99, radZ + .17], .09, .09, T.paleStone, T.paleStone, 7);
      rod([rx, .55, radZ - .17], [rx, 1.99, radZ - .17], .09, .09, T.slate, T.slate, 7);
    }
    for (const s of sides) {
      rod([winX + s * 1.38, 0, radZ], [winX + s * 1.38, .54, radZ], .075, .095, T.iron);
    }
    // 右侧温控阀与弯管
    rod([winX + 1.56, 1.92, radZ], [winX + 1.88, 1.92, radZ], .065, .065, T.iron);
    rod([winX + 1.84, 1.92, radZ], [winX + 1.84, 2.12, radZ], .055, .055, T.brass);
    rod([winX + 1.84, 2.10, radZ], [winX + 1.84, 2.18, radZ], .11, .11, T.darkWood, T.darkWood, 8);
    rod([winX + 1.56, .62, radZ], [winX + 1.88, .62, radZ], .065, .065, T.iron);
    rod([winX + 1.88, 0, radZ], [winX + 1.88, .66, radZ], .065, .065, T.iron);

    /* 5. 左墙胡桃木高书架（多层书册、白瓷罐、相框、收纳盒与顶部蓝釉花瓶松枝） */
    const bsX = -10.35, bsZ = wallZ + .86;
    addBox([bsX, 2.75, bsZ - .46], [2.12, 5.50, .14], T.darkWood);
    for (const s of sides) addBox([bsX + s * .98, 2.75, bsZ], [.16, 5.50, 1.06], T.darkWood);
    addBox([bsX, 5.54, bsZ + .05], [2.32, .20, 1.18], T.darkWood);
    addBox([bsX, 5.66, bsZ + .06], [2.40, .09, 1.24], T.wood);
    addBox([bsX, .18, bsZ], [2.14, .36, 1.06], T.darkWood);
    for (const sy of [1.54, 2.96, 4.36]) addBox([bsX, sy, bsZ], [1.92, .13, .98], T.wood);
    // 上层精装书与白瓷罐
    for (const [ox, bh, bw, col, tilt] of [
      [-.70, .88, .20, T.roof, 0], [-.48, .98, .20, T.shutter, 0],
      [-.24, .82, .22, T.brass, 0], [-.01, .94, .20, T.wellRoof, 0], [.22, .76, .18, T.ridge, -.09],
    ]) {
      addBox([bsX + ox, 4.43 + bh * .5, bsZ + .05], [bw, bh, .62], col, { rot: [0, 0, tilt] });
    }
    rod([bsX + .64, 4.43, bsZ + .06], [bsX + .64, 4.94, bsZ + .06], .18, .17, T.plaster, T.plaster, 10);
    rod([bsX + .64, 4.94, bsZ + .06], [bsX + .64, 5.06, bsZ + .06], .12, .13, T.stone, T.stone, 10);
    // 中层叠书 + 迷你相框 + 青蓝收纳盒
    addBox([bsX - .46, 3.11, bsZ + .05], [.78, .16, .58], T.roof);
    addBox([bsX - .48, 3.26, bsZ + .05], [.70, .14, .54], T.shutter);
    addBox([bsX - .46, 3.40, bsZ + .05], [.64, .14, .50], T.brass);
    addBox([bsX - .46, 3.74, bsZ + .05], [.44, .52, .10], T.darkWood);
    addBox([bsX - .46, 3.74, bsZ + .11], [.32, .38, .04], T.plaster);
    addBox([bsX + .48, 3.42, bsZ + .05], [.64, .76, .62], T.shutter);
    addBox([bsX + .48, 3.82, bsZ + .05], [.68, .10, .66], T.blueTile);
    addBox([bsX + .48, 3.54, bsZ + .37], [.20, .10, .05], T.plaster);
    // 底层收纳箱 + 竖放精装书
    for (let i=0; i<7; i++) {
      const x = bsX-.74+i*.223, h = [.87,1.05,.98,.76,.81,.9,1.08][i];
      addBox([x,1.61+h/2,bsZ+.04],[.205,h,.61],[T.wellRoof,T.roof,T.shutter,T.darkWood][i%4]);
      addBox([x,1.61+h-.16,bsZ+.35],[.155,.04,.025],T.brass);
    }
    addBox([bsX - .44, .74, bsZ + .05], [.78, .66, .66], T.straw);
    addBox([bsX - .44, 1.08, bsZ + .05], [.82, .08, .70], T.wood);
    for (const [ox, bh, col] of [[.20, .86, T.shutter], [.42, .96, T.wellRoof], [.64, .80, T.roof]]) {
      addBox([bsX + ox, .36 + bh * .5, bsZ + .05], [.20, bh, .62], col);
    }
    // 书架顶部蓝釉陶瓶 + 松枝 + 平放精装书
    rod([bsX - .50, 5.70, bsZ + .06], [bsX - .50, 6.08, bsZ + .06], .22, .25, T.shutter, T.shutter, 10);
    rod([bsX - .50, 6.08, bsZ + .06], [bsX - .50, 6.26, bsZ + .06], .25, .13, T.blueTile, T.darkWood, 10);
    rod([bsX - .50, 6.22, bsZ + .06], [bsX - .72, 6.72, bsZ + .02], .035, .02, T.darkWood);
    rod([bsX - .50, 6.22, bsZ + .06], [bsX - .26, 6.62, bsZ + .14], .035, .02, T.darkWood);
    addSceneSphere(bsX - .74, 6.70, bsZ + .02, .16, .10, .14, 4, 7, T.leaf);
    addSceneSphere(bsX - .24, 6.60, bsZ + .14, .15, .09, .14, 4, 7, T.deepLeaf);
    addBox([bsX + .42, 5.79, bsZ + .05], [.82, .16, .58], T.roof);
    addBox([bsX + .40, 5.94, bsZ + .05], [.72, .14, .52], T.shutter);

    /* 6. 左前手摇咖啡磨豆机边桌 + 热气咖啡杯 + 一双羊羔绒雪地靴 */
    const cfX = cx(22), cfZ = cz(154);
    addBox([cfX, .98, cfZ], [1.68, .14, 1.18], T.wood);
    addBox([cfX, .88, cfZ], [1.54, .10, 1.04], T.darkWood);
    addBox([cfX, .36, cfZ], [1.40, .09, .92], T.wood);
    for (const ox of [-.66, .66]) for (const oz of [-.44, .44]) {
      rod([cfX + ox, 0, cfZ + oz], [cfX + ox * .96, .92, cfZ + oz * .96], .065, .08, T.darkWood, T.darkWood, 8);
    }
    // 下层迷你青瓷壶
    rod([cfX + .36, .40, cfZ + .08], [cfX + .36, .62, cfZ + .08], .13, .10, T.shutter, T.shutter, 10);
    // 手摇咖啡磨豆机（木盒机身 + 抽屉 + 黄铜拉手 + 倒锥豆斗 + 曲柄木摇手）
    addBox([cfX - .32, 1.29, cfZ - .04], [.64, .48, .58], T.darkWood);
    addBox([cfX - .32, 1.55, cfZ - .04], [.68, .06, .62], T.wood);
    addBox([cfX - .32, 1.22, cfZ + .26], [.40, .20, .06], T.wood);
    addSceneSphere(cfX - .32, 1.22, cfZ + .31, .05, .05, .05, 4, 7, T.brass);
    rod([cfX - .32, 1.58, cfZ - .04], [cfX - .32, 1.76, cfZ - .04], .14, .24, T.brass, T.darkWood, 12);
    rod([cfX - .32, 1.74, cfZ - .04], [cfX - .32, 1.96, cfZ - .04], .038, .038, T.iron, T.iron, 8);
    rod([cfX - .32, 1.94, cfZ - .04], [cfX + .16, 1.96, cfZ - .04], .036, .036, T.iron, T.iron, 8);
    rod([cfX + .16, 1.94, cfZ - .04], [cfX + .16, 2.12, cfZ - .04], .055, .068, T.wood, T.wood, 8);
    // 圆柱蓝绿热咖啡杯 + C 形杯耳 + 飘升柔和圆润白气
    const mugX = cfX + .46, mugZ = cfZ + .10;
    rod([mugX, 1.05, mugZ], [mugX, 1.38, mugZ], .155, .165, T.shutter, T.darkWood, 12);
    addBox([mugX + .18, 1.22, mugZ], [.09, .18, .05], T.shutter);
    addSceneSphere(mugX, 1.62, mugZ, .11, .11, .11, 5, 8, T.smoke, 7, 6, [mugX, 1.40, mugZ]);
    // 桌旁一双立体羊羔绒雪地靴
    for (const [bx, bz, rotY] of [[cfX + 1.38, cfZ - .18, .18], [cfX + 2.02, cfZ + .02, -.12]]) {
      addBox([bx, .10, bz + .10], [.40, .16, .66], T.darkWood, { rot: [0, rotY, 0] });
      addSceneSphere(bx + Math.sin(rotY) * .26, .20, bz + .10 + Math.cos(rotY) * .26, .20, .14, .22, 5, 8, T.iron);
      rod([bx, .16, bz - .05], [bx, .74, bz - .05], .21, .20, T.slate, T.slate, 10);
      rod([bx, .72, bz - .05], [bx, .88, bz - .05], .25, .24, T.lhWhite, T.plaster, 10);
    }

    /* 7. 后墙中段：装裱雪山画 + 圆形黄铜钟面大摆钟 + 葫芦形木吉他 + 小书架 */
    // 装裱雪山风景画
    addBox([-1.45, 4.95, wallZ + .38], [1.66, 1.66, .12], T.darkWood);
    addBox([-1.45, 4.95, wallZ + .45], [1.46, 1.46, .06], T.plaster);
    addBox([-1.45, 4.95, wallZ + .49], [1.26, 1.26, .04],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.painting, T.darkWood], { stretch: true });

    // 复古大摆钟（木雕冠顶 + 16 边圆黄铜表圈与表盘 + 12 个立体刻度 + 实时指针 + 摆动圆锤钟摆！）
    const ckX = .45, ckZ = wallZ + .54;
    addBox([ckX, 4.20, ckZ], [1.44, 3.78, .44], T.darkWood);
    addBox([ckX, 6.14, ckZ + .04], [1.66, .20, .54], T.darkWood);
    addBox([ckX, 6.30, ckZ + .03], [1.22, .14, .46], T.wood);
    addBox([ckX, 2.26, ckZ + .04], [1.62, .20, .52], T.darkWood);
    // 16 边圆形黄铜表圈与洁白钟面（对标小镇街角悬钟工艺！）
    const dialY = 5.18, dialZ = ckZ + .22;
    rod([ckX, dialY, dialZ], [ckX, dialY, dialZ + .10], .62, .62, T.brass, T.brass, 16);
    rod([ckX, dialY, dialZ + .08], [ckX, dialY, dialZ + .12], .53, .53, T.plaster, T.plaster, 16);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      addBox([ckX + .43 * Math.sin(a), dialY + .43 * Math.cos(a), dialZ + .13],
        [.036, i % 3 ? .055 : .105, .022], T.darkWood, { rot: [0, 0, -a] });
    }
    addSceneSphere(ckX, dialY, dialZ + .15, .06, .06, .05, 4, 7, T.brass);
    // 实时时针（part: 15）与分针（part: 16）
    addBox([ckX, dialY + .17, dialZ + .14], [.062, .34, .035], T.iron, { part: 15, pivot: [ckX, dialY, dialZ + .14] });
    addBox([ckX, dialY + .22, dialZ + .16], [.044, .44, .032], T.roof, { part: 16, pivot: [ckX, dialY, dialZ + .16] });
    // 深色摆窗 + 动态左右摇摆黄铜钟摆（part: 8，圆柱摆杆 + 圆形黄铜摆锤！）
    addBox([ckX, 3.42, ckZ + .21], [.96, 1.94, .07], T.interior);
    for (const s of sides) addBox([ckX + s * .51, 3.42, ckZ + .24], [.08, 2.02, .08], T.wood);
    const pendPiv = [ckX, 4.30, ckZ + .27];
    rod([ckX, 4.28, ckZ + .27], [ckX, 2.94, ckZ + .27], .032, .032, T.brass, T.brass, 6, 0, 8, pendPiv);
    rod([ckX, 2.94, ckZ + .24], [ckX, 2.94, ckZ + .32], .23, .23, T.brass, T.brass, 12, 0, 8, pendPiv);

    // 挂墙葫芦形立体木吉他（上/下圆润琴箱 + 圆形音孔 + 琴桥 + 细指板 + 琴头与弦钮）
    const gtX = 2.48, gtZ = wallZ + .46;
    rod([gtX, 3.86, gtZ - .10], [gtX, 3.86, gtZ + .12], .58, .58, T.wood, T.straw, 14); // 下圆琴箱
    rod([gtX, 4.62, gtZ - .10], [gtX, 4.62, gtZ + .12], .44, .44, T.wood, T.straw, 12); // 上圆琴箱
    addBox([gtX, 4.26, gtZ + .01], [.70, .44, .22], T.straw);                           // 琴腰连接
    rod([gtX, 4.44, gtZ + .11], [gtX, 4.44, gtZ + .15], .16, .16, T.interior, T.interior, 12); // 音孔
    addBox([gtX, 3.76, gtZ + .14], [.40, .10, .06], T.darkWood);                        // 琴桥
    addBox([gtX, 3.77, gtZ + .17], [.30, .03, .03], T.plaster);                         // 琴枕
    addBox([gtX, 5.66, gtZ + .02], [.19, 1.62, .12], T.darkWood);                       // 指板琴颈
    addBox([gtX, 6.62, gtZ + .02], [.28, .40, .10], T.wood);                            // 琴头
    for (let i=0; i<9; i++) addBox([gtX,4.89+.17*i,gtZ+.091],[.19,.023,.018],T.brass);
    for (const dx of [-.06,0,.06]) {
      rod([gtX+dx,3.79,gtZ+.18],[gtX+dx,6.68,gtZ+.13],.009,.008,T.plaster,T.plaster,4);
    }
    for (const s of sides) for (const dy of [-.10, 0, .10]) {
      addSceneSphere(gtX + s * .18, 6.62 + dy, gtZ + .02, .038, .038, .038, 4, 6, T.brass);
    }
    // 吉他下方小书架 + 托架 + 书册
    addBox([2.40, 2.54, wallZ + .56], [1.72, .13, .48], T.wood);
    for (const ox of [-.62, .62]) addBox([2.40 + ox, 2.38, wallZ + .46], [.10, .24, .26], T.darkWood);
    for (const [ox, bh, col] of [[-.56, .62, T.shutter], [-.36, .52, T.roof], [-.16, .70, T.brass]]) {
      addBox([2.40 + ox, 2.61 + bh * .5, wallZ + .58], [.17, bh, .36], col);
    }
    addBox([2.80, 2.68, wallZ + .58], [.48, .14, .36], T.darkWood);
    addBox([2.80, 2.79, wallZ + .58], [.44, .10, .32], T.plaster);

    /* 8. 标志性灰石拱门壁炉（真正半圆石拱券 + 阶梯石烟囱 + 立体火焰 + 弧形提梁铸铁水壶 + 蜡烛/收音机/火钳） */
    const fpX = cx(250), fpZ = wallZ + 1.05;
    // 下部炉体（左右石墩 + 拱门上方石墙，留出真实凹陷炉膛）
    addBox([fpX - 1.72, 2.10, fpZ], [1.26, 4.20, 1.66], T.fireplaceStone); // 左炉墩
    addBox([fpX + 1.72, 2.10, fpZ], [1.26, 4.20, 1.66], T.fireplaceStone); // 右炉墩
    addBox([fpX, 3.52, fpZ], [2.24, 1.36, 1.66], T.fireplaceStone);        // 炉膛上方石墙
    addBox([fpX, 1.48, fpZ - .52], [2.46, 2.96, .62], T.interior);         // 深邃炉膛背壁
    // 放射砌筑的楔形石块，拱肩接到上方整排石墙，向内延伸出炉膛。
    const archCy = 1.53, archCount = 13;
    for (let i=0; i<archCount; i++) {
      const a0 = Math.PI*i/archCount, a1 = Math.PI*(i+1)/archCount;
      const key = i===6, depth = key ? 1.045 : .985+(i%3)*.014;
      const polar = (a,r,z) => [fpX+Math.cos(a)*r,archCy+Math.sin(a)*r,fpZ+z];
      const wedge = (a,z) => [polar(a,key ? .91 : .96,z),polar(a,key ? 1.36 : 1.27,z)];
      const [a,b] = wedge(a0+.006,depth), [c,d] = wedge(a1-.006,depth);
      const [e,f] = wedge(a0+.006,-.20), [g,h] = wedge(a1-.006,-.20);
      const inside = polar((a0+a1)/2,1.1,.4);
      for (const [v,w,x,y] of [[a,b,d,c],[e,f,h,g],[a,c,g,e],[b,d,h,f],[a,b,f,e],[c,d,h,g]]) {
        const mat = key ? T.paleStone : (i%3===0 ? T.slate : T.stone);
        pushSceneTri(v,w,x,mat,0,inside);
        pushSceneTri(v,x,y,mat,0,inside);
      }
      const left = polar(a0,1.14,.833), right = polar(a1,1.14,.833);
      const top = p => [p[0],2.86,p[2]];
      pushSceneTri(left,right,top(left),T.fireplaceStone,0,inside);
      pushSceneTri(right,top(right),top(left),T.fireplaceStone,0,inside);
    }
    for (const s of sides) {
      for (let i=0; i<4; i++) {
        addBox([fpX+s*1.125,.19+i*.38,fpZ+.65],[.34,.365,.65],i%2 ? T.stone : T.slate);
      }
      addBox([fpX+s*1.12,1.52,fpZ+.70],[.49,.13,.69],T.stone);
      addBox([fpX+s*1.76,.20,fpZ+.04],[1.39,.40,1.78],T.stone);
    }
    // 阶梯收分灰石烟囱（直冲屋顶上方，带烟道口与顶沿）
    addBox([fpX, 4.95, fpZ - .10], [3.95, 1.48, 1.48], T.fireplaceStone);
    addBox([fpX, 6.20, fpZ - .18], [3.15, 1.18, 1.32], T.fireplaceStone);
    addBox([fpX, 8.15, fpZ - .24], [2.42, 2.86, 1.16], T.fireplaceStone);
    addBox([fpX, 9.64, fpZ - .24], [2.66, .18, 1.34], T.stone);
    addBox([fpX, 9.75, fpZ - .24], [1.72, .06, .74], T.interior);
    // 抬高石砌炉台（带斜切边与块石拼缝）
    addBox([fpX, .10, fpZ + 1.92], [5.16, .20, 2.38], T.paleStone);
    addBox([fpX, .05, fpZ + 1.94], [5.32, .10, 2.52], T.slate);
    for (const sx of [-1.25, 0, 1.25]) addBox([fpX + sx, .205, fpZ + 1.92], [.04, .015, 2.30], T.slate);
    addBox([fpX, .205, fpZ + 1.92], [5.08, .015, .04], T.slate);

    // 炉膛内：炭床 + 交叉圆木柴堆 + 三簇多面跃动立体火苗（对标森林营地篝火工艺！）
    const fireX = fpX + .16, fireZ = fpZ + .68;
    addSceneDome(fireX, .12, fireZ, .72, .56, .12, 10, T.interior);
    for (const [a, y0, y1] of [[.35, .20, .52], [2.55, .20, .48], [4.50, .18, .44]]) {
      const end = (r, y) => [fireX + r * Math.cos(a), y, fireZ + r * Math.sin(a) * .72];
      rod(end(.62, y0), end(-.16, y1), .11, .09, T.darkWood, T.wood, 8);
    }
    const firePiv = [fireX, .24, fireZ];
    for (const [dx, h, r] of [[0, 1.12, .29], [.28, .78, .16], [-.26, .92, .17]]) {
      const inner = [fireX + dx, .56, fireZ];
      const edge = (i, k, y) => [fireX + dx + Math.cos(i * tau / 7) * k * r, .26 + h * y, fireZ + Math.sin(i * tau / 7) * k * r * .85];
      for (let i = 0; i < 7; i++) {
        const tip = [fireX + dx * 1.28 + .08, .28 + h, fireZ - .04];
        const a = edge(i, .56, 0), b = edge(i + 1, .56, 0), c = edge(i, 1, .34), d = edge(i + 1, 1, .34);
        for (const tri of [[a, b, c], [c, b, d], [c, d, tip]]) pushSceneTri(...tri, T.brass, 6, inner, null, 5, firePiv);
      }
    }

    // 炉膛左侧精工铸铁烧水壶（12 边圆肚 + 壶盖木钮 + 弯嘴 + 8 段弧形提梁 + 柔和圆润蒸汽）
    const ktX = fpX - .84, ktZ = fpZ + 1.36;
    const pot = y => [ktX, y, ktZ];
    rod(pot(.18), pot(.32), .22, .31, T.kettleCast, T.kettleCast, 12);
    rod(pot(.32), pot(.62), .31, .22, T.kettleCast, T.iron, 12);
    rod(pot(.62), pot(.68), .23, .15, T.iron, T.iron, 12);
    rod(pot(.68), pot(.75), .05, .06, T.darkWood, T.darkWood, 8);
    rod([ktX + .22, .38, ktZ], [ktX + .48, .64, ktZ], .085, .052, T.kettleCast, T.interior, 8);
    arch(ktX, .58, ktZ, .30, T.iron, 8);
    for (const [part, r, dy] of [[6, .058, .98], [7, .075, 1.14]]) {
      addSceneSphere(ktX, dy, ktZ, r, r * .88, r, 5, 8, T.smoke, 7, part, [ktX, .78, ktZ]);
    }

    // 壁炉实木壁炉架（带双侧木托架）+ 圆柱白蜡烛与铜碟 + 精致复古胡桃木收音机
    addBox([fpX, 4.24, fpZ + .40], [5.14, .24, 1.24], T.darkWood);
    addBox([fpX, 4.38, fpZ + .42], [5.26, .08, 1.32], T.wood);
    for (const s of sides) {
      addBox([fpX + s * 1.98, 3.92, fpZ + .72], [.28, .44, .44], T.darkWood);
      addBox([fpX + s * 1.98, 3.74, fpZ + .62], [.22, .26, .28], T.wood);
    }
    // 铜碟白蜡烛 + 水滴烛焰
    const cdX = fpX - .98, cdZ = fpZ + .85;
    rod([cdX, 4.42, cdZ], [cdX, 4.48, cdZ], .24, .26, T.brass, T.brass, 12);
    rod([cdX, 4.48, cdZ], [cdX, 5.14, cdZ], .12, .11, T.lhWhite, T.plaster, 10);
    addSceneSphere(cdX, 5.26, cdZ, .075, .13, .075, 5, 8, T.lantern, 5);
    // 复古胡桃木收音机（圆角音箱 + 格栅 + 发光调频窗 + 双黄铜旋钮 + 斜置伸缩天线）
    const rdX = fpX + .96, rdZ = fpZ + .81;
    addBox([rdX, 4.88, rdZ], [1.56, .92, .72],
      [T.darkWood, T.darkWood, T.wood, T.darkWood, T.radioWood, T.darkWood], { stretch: true });
    addBox([rdX, 5.36, rdZ], [1.46, .07, .64], T.wood);
    addBox([rdX + .44, 5.04, rdZ + .37], [.34, .20, .04], T.lantern, { tag: 5 });
    for (const ox of [.32, .56]) rod([rdX + ox, 4.66, rdZ + .34], [rdX + ox, 4.66, rdZ + .43], .075, .075, T.brass, T.brass, 10);
    rod([rdX + .54, 5.36, rdZ - .14], [rdX + .98, 6.26, rdZ - .18], .026, .016, T.metal, T.metal, 6);
    addSceneSphere(rdX + .98, 6.28, rdZ - .18, .045, .045, .045, 4, 6, T.metal);
    // 壁炉右侧倚墙铁火钳（对齐 2D 原画！）
    rod([fpX + 2.86, .06, fpZ + 1.56], [fpX + 2.42, 1.98, fpZ + .88], .038, .036, T.iron, T.iron, 6);
    rod([fpX + 2.44, 1.88, fpZ + .91], [fpX + 2.38, 2.14, fpZ + .82], .056, .052, T.brass, T.brass, 8);

    /* 9. 右侧木柴篮（装满圆木柴与年轮端面）+ 右墙挂架与青蓝流苏围巾 */
    const lbX = cx(298), lbZ = cz(145);
    addBox([lbX, .10, lbZ], [1.38, .12, .96], T.darkWood);
    for (const s of sides) {
      addBox([lbX, .44, lbZ + s * .44], [1.40, .62, .10], T.wood);
      addBox([lbX + s * .66, .44, lbZ], [.10, .62, .94], T.darkWood);
    }
    addBox([lbX, .76, lbZ + .46], [1.46, .10, .14], T.darkWood);
    addBox([lbX, .76, lbZ - .46], [1.46, .10, .14], T.darkWood);
    // 柴段朝外露出截面，篮口两侧用弯曲提手收边。
    for (const [dx,dy] of [[-.41,.64],[0,.64],[.41,.64],[-.205,.95],[.205,.95]]) {
      const z = lbZ+.54+.055*Math.sin(dx*9);
      rod([lbX+dx,dy,lbZ-.55],[lbX+dx,dy+.08,z],.195,.187,T.darkWood,T.wood,10);
      rod([lbX+dx,dy+.08,z],[lbX+dx,dy+.08,z+.012],.135,.135,T.straw,T.logEnd,10);
    }
    for (const s of sides) {
      arch(lbX, .8, lbZ+s*.45, .56, T.darkWood);
      for (const x of [-.51,.51]) addBox([lbX+x,.44,lbZ+s*.50],[.077,.63,.05],T.darkWood);
    }
    // 右墙的挂衣板与围巾沿着墙面折下来。
    const scX = 11.14, scZ = -4.25;
    addBox([11.39,4.35,scZ],[.20,.46,4.32],T.wood);
    addBox([11.28,4.66,scZ],[.48,.16,4.50],T.darkWood);
    for (const dz of [-1.52,-.5,.5,1.52]) {
      rod([11.32,4.32,scZ+dz],[11.02,4.44,scZ+dz],.055,.073,T.brass);
      addSceneSphere(11.0,4.45,scZ+dz,.09,.09,.09,4,7,T.brass);
    }
    for (const s of sides) {
      const z = scZ-.5+s*.24, y = 2.02+s*.27;
      addBox([scX-s*.08,(4.41+y)/2,z],[.12,4.41-y,.53],T.scarfTeal);
      for (let i=-2; i<=2; i++) addBox([scX-s*.08,y-.1,z+i*.105],[.06,.21,.05],T.plaster);
      for (const h of [.13,.26]) addBox([scX-s*.08,y+h,z],[.138,.055,.54],T.plaster);
    }
    addSceneSphere(scX-.07,4.29,scZ-.5,.20,.20,.49,5,10,T.scarfTeal);

    /* 10. 中央起居区：流苏编织地毯 + 平滑弧脚摇椅 + 脚凳 + 边几与热咖啡 */
    const rugX = -.10, rugZ = 2.80;
    addBox([rugX, .018, rugZ], [8.80, .036, 9.60], T.rugRed);
    addBox([rugX, .030, rugZ], [7.48, .032, 8.28], T.rugCream);
    // 地毯内框点状酒红几何菱纹（对齐 2D 编织地毯！）
    for (let dx = -3.2; dx <= 3.2; dx += 1.06) {
      for (const s of sides) addBox([rugX + dx, .049, rugZ + s * 3.72], [.18, .012, .18], T.rugRed, { rot: [0, .785, 0] });
    }
    for (let dz = -2.8; dz <= 2.8; dz += 1.12) {
      for (const s of sides) addBox([rugX + s * 3.32, .049, rugZ + dz], [.18, .012, .18], T.rugRed, { rot: [0, .785, 0] });
    }
    // 地毯左右两侧精致奶油流苏穗
    for (let dz = -4.55; dz <= 4.55; dz += .38) {
      for (const s of sides) addBox([rugX + s * 4.54, .014, rugZ + dz], [.30, .022, .10], T.plaster);
    }

    // 弧形摇木、扶手、靠背和软垫都围绕座下同一支点摆动。
    const rcX = cx(133), rcZ = cz(156), rcPiv = [rcX, .16, rcZ];
    const seat = (x,y,z) => [rcX+x,y,rcZ+z];
    const spindle = (a,b,r,tile=T.darkWood) => rod(a,b,r,r,tile,tile,8,0,14,rcPiv);
    const chairBox = (x,y,z,size,tile,tilt=0) =>
      addBox(seat(x,y,z),size,tile,{rot:[0,0,tilt],part:14,pivot:rcPiv});
    for (const s of sides) {
      const z = s*.94;
      const rocker = u => seat(u*1.65,.14+.38*u*u,z);
      for (let i=-5;i<5;i++) spindle(rocker(i/5),rocker((i+1)/5),.088);
      for (const x of [-.69,.69]) {
        spindle(seat(x,.20,z),seat(x*.94,1.04,z),.091);
        spindle(seat(x,.56,z),seat(x,.56,0),.051);
      }
      spindle(seat(.66,1.04,z),seat(.73,1.63,z),.072,T.wood);
      spindle(seat(-.69,1.02,z),seat(-1.25,3.68,z),.096);
      chairBox(.03,1.65,z,[1.82,.122,.23],T.wood,-.035);
      addSceneSphere(rcX+.93,1.62,rcZ+z,.11,.068,.115,4,8,T.wood,0,14,rcPiv);
      addSceneSphere(rcX-.71,1.01,rcZ+z+s*.08,.066,.066,.04,4,8,T.brass,0,14,rcPiv);
    }
    chairBox(0,1,0,[1.94,.16,2.01],T.darkWood);
    chairBox(-.97,2.36,0,[.21,2.69,1.84],T.darkWood,.21);
    spindle(seat(-1.25,3.62,-1),seat(-1.25,3.62,1),.122,T.wood);
    chairBox(.07,1.21,0,[1.78,.26,1.78],T.chairTeal);
    addSceneSphere(rcX+.07,1.30,rcZ,.88,.112,.88,6,12,T.chairTeal,0,14,rcPiv);
    chairBox(-.78,2.39,0,[.32,2.24,1.75],T.chairTeal,.21);
    // 毯子从椅背翻到背面，坐垫和腰枕用弧面收边。
    chairBox(-1.25,3.72,-.26,[.59,.13,.85],T.curtainRed,.21);
    for (const [x,y,h] of [[-1.28,3.08,1.24],[-.83,3.11,1.08]]) {
      chairBox(x,y,-.26,[.115,h,.86],T.curtainRed,.21);
      for (const dy of [.14,.24]) chairBox(x+.21*(h/2-dy),y-h/2+dy,-.26,[.132,.044,.87],T.plaster,.21);
      for (let i=-3;i<=3;i++) spindle(seat(x+.105*h,y-h/2,-.26+i*.12),seat(x+.105*h+.02,y-h/2-.13,-.26+i*.12),.022,T.plaster);
    }
    addSceneSphere(rcX-.42,1.68,rcZ+.07,.27,.43,.70,7,12,T.plaster,0,14,rcPiv);

    // 车木腿软垫脚凳
    const stX = rcX + 1.66, stZ = rcZ + .14;
    for (const ox of [-.36, .36]) for (const oz of [-.32, .32]) {
      rod([stX + ox * 1.10, .04, stZ + oz * 1.10], [stX + ox, .62, stZ + oz], .055, .062, T.darkWood, T.darkWood, 8);
    }
    addBox([stX, .64, stZ], [.92, .14, .82], T.wood);
    addBox([stX, .78, stZ], [.86, .18, .76], T.curtainRed);
    addSceneSphere(stX, .85, stZ, .42, .09, .37, 5, 10, T.curtainRed);

    // 边几（车木腿 + 下隔板放书 + 翻开的精装书 + 圆柱热咖啡杯与热气）
    const tbX = cx(186), tbZ = cz(154);
    for (const ox of [-.62, .62]) for (const oz of [-.44, .44]) {
      rod([tbX + ox, .04, tbZ + oz], [tbX + ox * .96, .74, tbZ + oz * .96], .058, .068, T.darkWood, T.darkWood, 8);
    }
    addBox([tbX, .30, tbZ], [1.34, .08, .92], T.darkWood);
    addBox([tbX - .14, .38, tbZ], [.66, .10, .48], T.curtainRed);
    addBox([tbX, .76, tbZ], [1.58, .12, 1.18], T.wood);
    // 桌面翻开的书（红书皮 + 左右微倾奶油书页）
    addBox([tbX - .26, .84, tbZ], [.72, .05, .54], T.roof);
    addBox([tbX - .43, .89, tbZ], [.33, .06, .48], T.plaster, { rot: [0, 0, -.12] });
    addBox([tbX - .09, .89, tbZ], [.33, .06, .48], T.plaster, { rot: [0, 0,  .12] });
    // 桌面蓝绿热咖啡杯 + 柔和热气
    const tmX = tbX + .42, tmZ = tbZ + .10;
    rod([tmX, .82, tmZ], [tmX, 1.12, tmZ], .14, .15, T.shutter, T.darkWood, 12);
    addBox([tmX + .16, .97, tmZ], [.08, .16, .045], T.shutter);
    addSceneSphere(tmX, 1.32, tmZ, .09, .09, .09, 5, 8, T.smoke, 7, 7, [tmX, 1.14, tmZ]);
  }

  /* ==================== 8. 按 2D 原画 1:1 精工搭建 26×26 樱花庭院 (GARDEN) ==================== */
  function buildGardenSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], lantern: [14,0], metal: [15,0], iron: [7,4], interior: [8,0],
      flowerY: [5,1], flowerP: [6,1], chime: [3,2], smoke: [4,2], birdBlue: [8,4],
      kettleCast: [14,6], mossTop: [0,7], mossSide: [1,7], zenGravel: [2,7],
      sakuraPink: [3,7], bambooFence: [4,7], teaRoof: [5,7], shoji: [6,7],
      norenBlue: [7,7], pondWater: [8,7], lilyPad: [9,7], tanuki: [10,7],
      lanternStone: [11,7], bambooRod: [12,7], lhWhite: [10,5],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);
    const sides = [-1, 1];
    const gx = px => ((px - 160) / 160) * 11.2;
    const gz = py => ((py - 88) / 92) * 16.0 - 5.6;

    function arch(x, y, z, r, tile, segs = 8) {
      const pt = i => [x + r * Math.cos(i * Math.PI / segs), y + r * Math.sin(i * Math.PI / segs), z];
      for (let i = 0; i < segs; i++) rod(pt(i), pt(i + 1), .020, .020, tile, tile, 5);
    }

    /* 1. 三层微缩庭院底座：左半苔藓草地（X ∈ [-13, +2.0]），右半枯山水白砂（X ∈ [+2.0, +13]） */
    addBox([0, -.78, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.16, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.23, BOARD_CENTER_Z], [BOARD_SIZE - .06, .15, BOARD_SIZE - .06], T.stone);
    addBox([-5.50, -.10, BOARD_CENTER_Z], [15.00, .20, BOARD_SIZE],
      [T.deepLeaf, T.deepLeaf, T.mossTop, T.darkWood, T.deepLeaf, T.deepLeaf], { tag: 1 });
    addBox([7.50, -.10, BOARD_CENTER_Z], [11.00, .20, BOARD_SIZE],
      [T.paleStone, T.paleStone, T.zenGravel, T.darkWood, T.paleStone, T.paleStone]);

    // 穿庭曲折清溪（连续平滑三角带，从后方竹篱蜿蜒至前缘，告别方块拼接！）
    const brookX = z => 2.0 + Math.sin(z * .26) * .68;
    const brookSegs = 28;
    for (let i = 0; i < brookSegs; i++) {
      const z0 = -10.8 + (21.75 * i) / brookSegs;
      const z1 = -10.8 + (21.75 * (i + 1)) / brookSegs;
      const w0 = .68 + .14 * Math.sin(z0 * .4 + .8);
      const w1 = .68 + .14 * Math.sin(z1 * .4 + .8);
      const x0 = brookX(z0), x1 = brookX(z1);
      const a = [x0 - w0, .016, z0], b = [x0 + w0, .016, z0];
      const c = [x1 - w1, .016, z1], d = [x1 + w1, .016, z1];
      pushSceneTri(a, c, b, T.pondWater, 18, [x0, -1, z0]);
      pushSceneTri(b, c, d, T.pondWater, 18, [x1, -1, z1]);
      // 湿润碎石溪岸边条
      for (const s of sides) {
        const p0 = [x0 + s * (w0 - .02), .024, z0], p1 = [x0 + s * (w0 + .22), .005, z0];
        const q0 = [x1 + s * (w1 - .02), .024, z1], q1 = [x1 + s * (w1 + .22), .005, z1];
        pushSceneTri(p0, q0, p1, T.stone, 0, [x0 + s * w0, -1, z0]);
        pushSceneTri(p1, q0, q1, T.stone, 0, [x1 + s * w1, -1, z1]);
      }
    }
    // 沿溪自然圆润河岸青石
    for (const [z, side, rx, ry, rz] of [
      [-5.2, -1, .42, .20, .34], [-4.1, 1, .46, .22, .38], [-2.5, -1, .38, .18, .32],
      [-1.4, 1, .50, .24, .40], [0.4, -1, .44, .21, .36], [1.6, 1, .42, .19, .34],
      [3.2, -1, .48, .22, .38], [4.8, 1, .44, .20, .36], [6.8, -1, .50, .24, .40],
      [8.4, 1, .42, .20, .34], [9.8, -1, .38, .18, .32],
    ]) {
      const bx = brookX(z) + side * (.88 + rx * .35);
      addSceneSphere(bx, .06, z, rx, ry, rz, 5, 8, side > 0 ? T.lanternStone : T.stone);
    }

    // 枯山水扁圆自然汀步石（右半白砂上的自然灰石板）
    for (const [px, py, rx, rz] of [
      [272, 102, .81, .57], [254, 113, .74, .59], [243, 123, .82, .54],
      [240, 133, .69, .58], [250, 143, .84, .59], [266, 154, .74, .57],
      [273, 165, .82, .62], [286, 176, .78, .54],
    ]) {
      const x = gx(px), z = gz(py);
      addSceneSphere(x,.01,z,rx*1.04,.065,rz*1.05,4,9,T.slate);
      addSceneDome(x,.04,z,rx,rz,.093,9,T.lanternStone);
    }

    /* 2. 左前景圆润翡翠锦鲤池塘（椭圆水面 + 圆石池岸 + 圆形荷叶 + 立体荷花 + 青蛙 + 锦鲤） */
    const pdX = gx(100), pdZ = gz(150);
    addSceneDome(pdX, .012, pdZ, 3.85, 3.05, .022, 24, T.pondWater, 17);
    // 围绕池岸的 14 块自然圆润景石与池边绿草
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + .18;
      const rx = .42 + (i % 3) * .16, ry = .22 + ((i + 1) % 3) * .09, rz = .36 + ((i + 2) % 3) * .12;
      const sx = pdX + Math.cos(a) * (3.76 + (i % 2) * .18);
      const sz = pdZ + Math.sin(a) * (2.98 + ((i + 1) % 2) * .16);
      addSceneSphere(sx, ry * .45, sz, rx, ry, rz, 5, 8, i % 3 === 0 ? T.slate : T.lanternStone);
      if (i % 3 === 1) {
        addSceneSphere(sx + Math.cos(a) * .36, .16, sz + Math.sin(a) * .32, .32, .20, .28, 4, 7, T.leaf, 1);
      }
    }
    // 岸边零散的菖蒲和低矮苔丛，留出荷花和锦鲤所在的水面。
    for (const [x,z,r] of [[-7.86,3.25,.67],[-8.38,4.05,.58],[-8.02,6.72,.62],
      [-7.26,7.52,.39],[-1.36,7.62,.54],[-.60,6.86,.38],[-2.16,2.48,.36],
      [-8.92,-3.36,.53],[-7.04,-3.34,.41],[.79,-1.32,.37],[1.33,1.88,.52],[1.65,6.02,.43]]) {
      addSceneDome(x,.01,z,r,.64*r,.32*r,8,T.deepLeaf,1);
      for (let i=0;i<11;i++) {
        const a=i*2.4+x, len=r*(.66+.32*Math.cos(i*1.67));
        const leaf = (d,h,w) => [x+len*(Math.cos(a)*d-Math.sin(a)*w),.02+h*len,z+len*(Math.sin(a)*d+Math.cos(a)*w)];
        const tip=leaf(.91,.62+.48*Math.sin(i),0), base=leaf(.04,0,0);
        for (const s of sides) {
          const mid=leaf(.43,.65,.115*s);
          pushSceneTri(base,mid,tip,T.leaf,1,null);
          pushSceneTri(base,tip,mid,T.newLeaf,1,null);
        }
      }
    }
    // 7 片圆形立体荷叶（扁圆盘）
    for (const [lx, lz, lr] of [
      [-2.05, -.42, .48], [-.82, .42, .50], [1.22, -.82, .46],
      [1.92, .88, .48], [-1.58, 1.38, .44], [.18, -1.35, .40], [-.35, 1.55, .38],
    ]) {
      rod([pdX + lx, .032, pdZ + lz], [pdX + lx, .072, pdZ + lz], lr, lr, T.leaf, T.newLeaf, 12);
    }
    // 3 朵精致多层立体粉荷花（圆柱花茎 + 舒展粉花瓣 + 内层花苞 + 金黄花蕊）
    function add3DLotus(fx, fz, sc = 1.0) {
      rod([fx, .04, fz], [fx, .30 * sc, fz], .03 * sc, .025 * sc, T.deepLeaf, T.deepLeaf, 6);
      const y0 = .30 * sc;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addBox([fx + Math.cos(a) * .20 * sc, y0, fz + Math.sin(a) * .20 * sc],
          [.24 * sc, .07 * sc, .13 * sc], T.flowerP, { rot: [0, -a, -.32] });
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + .3;
        addBox([fx + Math.cos(a) * .12 * sc, y0 + .08 * sc, fz + Math.sin(a) * .12 * sc],
          [.15 * sc, .12 * sc, .10 * sc], T.sakuraPink, { rot: [0, -a, -.68] });
      }
      addSceneSphere(fx, y0 + .11 * sc, fz, .085 * sc, .075 * sc, .085 * sc, 4, 7, T.brass);
    }
    add3DLotus(pdX - 1.88, pdZ - .36, 1.08);
    add3DLotus(pdX + 1.18, pdZ - .78, 1.00);
    add3DLotus(pdX + 2.04, pdZ + .62, .90);
    // 两只蹲坐荷叶上的立体圆润小青蛙（part: 9 轻轻呼吸起伏）
    for (const [fx, fz] of [[pdX - .82, pdZ + .42], [pdX + 1.92, pdZ + .88]]) {
      const fpiv = [fx, .07, fz];
      addSceneSphere(fx, .18, fz, .17, .12, .16, 5, 8, T.newLeaf, 0, 9, fpiv);
      for (const s of sides) {
        addSceneSphere(fx + s * .08, .28, fz + .08, .048, .048, .048, 4, 6, T.plaster, 0, 9, fpiv);
      }
    }
    // 三条立体游动彩色锦鲤（红白/金黄/绯红，part: 2 轻轻游曳）
    for (const [kx, kz, col, ang] of [
      [pdX + .18, pdZ + .08, T.roof, .42],
      [pdX + .76, pdZ + .68, T.brass, -.55],
      [pdX - .45, pdZ - .62, T.plaster, .88],
    ]) {
      const kp = [kx, .06, kz];
      addSceneSphere(kx, .065, kz, .25, .06, .10, 5, 8, col, 0, 2, kp);
      addSceneSphere(kx - Math.cos(ang) * .22, .065, kz - Math.sin(ang) * .22, .10, .045, .11, 4, 6, T.plaster, 0, 2, kp);
    }

    /* 3. 樱花树、枝头双鸟、茶凳与野餐篮 */
    const skX = gx(48), skZ = gz(98);
    // 主干略向右探，低枝给小鸟留出落脚处。
    const at = (x,y,z) => [skX+x,y,skZ+z];
    const branch = (a,b,r,t) => rod(a,b,r,t,T.darkWood,T.darkWood,8);
    for (let i=0; i<7; i++) {
      const a = Math.PI*2*i/7;
      branch(at(0,.65,0),at(Math.cos(a)*1.08,.04,Math.sin(a)*.86),.34,.085);
    }
    const fork = at(.24,2.58,.02);
    branch(at(0,.04,0),at(-.19,1.23,.09),.57,.42);
    branch(at(-.19,1.16,.09),fork,.44,.32);
    for (const s of sides) {
      const elbow = at(s*1.32,3.05,.53);
      branch(fork,elbow,.23,.15);
      branch(elbow,at(s*2.84,3.46+s*.08,.28),.15,.067);
      branch(elbow,at(s*1.7,4.08,.64),.12,.048);
    }
    // 枝梢承托花簇，向外散开的小簇打破整齐的球形轮廓。
    const sprays = [
      [-3.37,4.46,-.10,1.25],[-2.53,5.08,-1.12,1.38],[-1.08,5.49,-1.74,1.37],
      [.82,5.79,-1.61,1.48],[2.48,5.43,-1.08,1.42],[3.87,4.82,-.38,1.16],
      [-1.74,5.85,.06,1.42],[.12,6.55,-.18,1.56],[1.97,6.22,.23,1.33],
      [-2.67,4.94,1.06,1.13],[-1.20,4.73,1.73,1.27],[.35,5.58,1.56,1.4],
      [1.86,4.94,1.66,1.21],[3.23,5.08,.94,1.12],[.32,4.76,.05,1.59],
    ];
    sprays.forEach(([x,y,z,r],i) => {
      const joint = at(x*.61+.16,y*.74,z*.63);
      branch(fork,joint,.165,.108);
      branch(joint,at(x,y,z),.11,.038);
      const tuft = (dx,dy,dz,k) => addSceneSphere(skX+x+dx*r,y+dy*r,skZ+z+dz*r,
        k*r,k*r*.59,k*r*.86,5,8,T.sakuraPink,2);
      tuft(0,0,0,1);
      for (let j=0;j<8;j++) {
        const a = Math.PI*j/4+i*2.4;
        tuft(Math.cos(a)*.83,.22*Math.sin(a*3+i),Math.sin(a)*.75,.37+.12*Math.cos(j*3+i));
      }
      tuft(.16,.42,-.08,.52);
    });

    // 枝头两只圆润立体小鸟（蓝背小鸟 + 橘胸小鸟，对齐 garden.webp！）
    for (const [bx, by, bz, bodyCol, dir] of [
      [skX - 2.15, 3.50, skZ + .34, T.blueTile, 1],
      [skX + 2.28, 3.64, skZ + .28, T.brass, -1],
    ]) {
      const bp = [bx, by - .12, bz];
      addSceneSphere(bx, by, bz, .17, .14, .14, 5, 8, bodyCol, 0, 9, bp);
      addSceneSphere(bx + dir * .10, by + .12, bz, .10, .10, .10, 5, 7, T.plaster, 0, 9, bp);
      addSceneSphere(bx + dir * .19, by + .11, bz, .055, .035, .04, 4, 6, T.brass, 0, 9, bp);
    }

    // 樱花树下木长凳（车木圆腿 + 横档 + 倒角座板）+ 提梁野餐篮 + 紫花丛
    const bnX = gx(96), bnZ = gz(109);
    addBox([bnX, .56, bnZ], [2.22, .14, .76], T.wood);
    addBox([bnX, .47, bnZ], [2.04, .08, .62], T.darkWood);
    for (const ox of [-.84, .84]) for (const oz of [-.24, .24]) {
      rod([bnX + ox, 0, bnZ + oz], [bnX + ox * .96, .52, bnZ + oz], .062, .072, T.darkWood, T.darkWood, 8);
    }
    rod([bnX - .82, .22, bnZ], [bnX + .82, .22, bnZ], .042, .042, T.darkWood);
    // 精致编织野餐篮（带弧形提梁与探出奶油布角）
    const pkX = gx(71), pkZ = gz(107);
    addBox([pkX, .28, pkZ], [.76, .52, .56], T.straw);
    addBox([pkX, .54, pkZ], [.82, .08, .62], T.wood);
    addBox([pkX + .18, .44, pkZ + .28], [.26, .24, .08], T.plaster, { rot: [.12, 0, -.18] });
    arch(pkX, .56, pkZ, .32, T.darkWood, 8);
    // 三簇日式庭院紫花草丛（对齐 2D 绿叶紫花）
    for (const [fx, fy] of [[116, 112], [136, 105], [158, 108]]) {
      const ux = gx(fx), uz = gz(fy);
      addSceneSphere(ux, .14, uz, .42, .19, .36, 4, 7, T.leaf, 1);
      for (const [dx, dz, col] of [[-.16, .08, T.flowerP], [.14, -.06, T.blueTile], [0, .12, T.flowerP]]) {
        addSceneSphere(ux + dx, .30, uz + dz, .11, .09, .11, 4, 6, col);
      }
    }

    /* 4. 中景一根根实木青竹篱笆（建仁寺垣）+ 左侧微敞柴门 + 鹿威子 + 春日石灯笼 */
    const fz = -6.45;
    // 22 根独立圆柱青竹立竿 + 横压竹条 + 棕绳结
    for (let i = 0; i < 22; i++) {
      const bx = -5.55 + i * .46;
      const h = 2.66 + (i % 3) * .06;
      rod([bx, 0, fz], [bx, h, fz], .11, .105, i % 2 ? T.bambooRod : T.newLeaf, T.straw, 7);
    }
    for (const px of [-5.72, -3.15, -.60, 1.95, 4.35]) {
      rod([px, 0, fz], [px, 2.95, fz], .15, .14, T.bambooRod, T.wood, 8);
    }
    for (const hy of [.82, 2.18]) {
      rod([-5.80, hy, fz + .12], [4.42, hy, fz + .12], .072, .072, T.wood, T.darkWood, 8);
      for (const px of [-5.72, -3.15, -.60, 1.95, 4.35]) {
        addBox([px, hy, fz + .14], [.22, .16, .16], T.darkWood);
      }
    }
    // 左侧微敞青竹小门与木挂牌（1:1 对齐 garden.webp）
    rod([-6.45, 0, fz + .30], [-6.45, 2.86, fz + .30], .14, .14, T.bambooRod, T.wood, 8);
    for (let i = 0; i < 4; i++) {
      const gx0 = -6.28 + i * .22, gz0 = fz + .32 + i * .14;
      rod([gx0, .18, gz0], [gx0, 2.15, gz0], .068, .068, T.bambooRod, T.straw, 6);
    }
    addBox([-6.72, 1.62, fz + .44], [.44, .58, .08], T.darkWood, { rot: [0, .25, 0] });

    // 鹿威子（Shishi-odoshi，2D x=182, y=104）
    const shX = gx(182), shZ = gz(104);
    rod([shX - .68, 0, shZ], [shX - .68, 2.26, shZ], .08, .075, T.darkWood, T.darkWood, 8);
    rod([shX - .72, 2.22, shZ], [shX + .32, 2.16, shZ], .072, .066, T.bambooRod, T.straw, 8);
    rod([shX + .28, .92, shZ], [shX + .28, 2.14, shZ], .032, .028, T.pondWater, T.pondWater, 6, 18); // 细细水流
    for (const oz of [-.18, .18]) {
      rod([shX + .42, 0, shZ + oz], [shX + .42, 1.06, shZ + oz], .065, .058, T.darkWood, T.darkWood, 7);
    }
    rod([shX + .42, .96, shZ - .22], [shX + .42, .96, shZ + .22], .036, .036, T.iron);
    // 动态敲击摇动的圆竹筒（part: 8）
    const shPiv = [shX + .42, .96, shZ];
    rod([shX + .16, 1.68, shZ], [shX + .68, .28, shZ], .115, .115, T.bambooRod, T.straw, 10, 0, 8, shPiv);
    // 下方接水圆石槽
    rod([shX + .38, .02, shZ], [shX + .38, .28, shZ], .42, .46, T.stone, T.pondWater, 10);

    // 精工春日型石灯笼（2D x=214, y=124；六角基座 + 圆柱竿 + 镂空火袋暖光 + 六角伞笠 + 宝珠）
    const slX = gx(214), slZ = gz(124);
    rod([slX, 0, slZ], [slX, .24, slZ], .72, .66, T.lanternStone, T.lanternStone, 6);
    rod([slX, .24, slZ], [slX, .44, slZ], .54, .44, T.lanternStone, T.lanternStone, 6);
    rod([slX, .44, slZ], [slX, 1.48, slZ], .25, .22, T.lanternStone, T.lanternStone, 10);
    rod([slX, 1.48, slZ], [slX, 1.72, slZ], .44, .68, T.lanternStone, T.lanternStone, 6);
    // 镂空火袋（发光暖黄灯芯 + 4 根细石柱）
    addBox([slX, 2.08, slZ], [.54, .60, .54], T.lantern, { tag: 5, stretch: true });
    for (const sx of [-.32, .32]) for (const sz of [-.32, .32]) {
      addBox([slX + sx, 2.08, slZ + sz], [.13, .68, .13], T.lanternStone);
    }
    rod([slX,2.40,slZ],[slX,2.51,slZ],.84,.98,T.lanternStone,T.lanternStone,6);
    rod([slX,2.51,slZ],[slX,2.68,slZ],.98,.58,T.lanternStone,T.lanternStone,6);
    rod([slX,2.68,slZ],[slX,2.99,slZ],.58,.22,T.lanternStone,T.lanternStone,6);
    addSceneSphere(slX, 3.12, slZ, .17, .20, .17, 5, 8, T.lanternStone);

    /* 5. 右后方传统日式茶室（架空缘侧 + 立体木格障子门 + 三片靛蓝暖帘 + 铁茶壶 + 风铃 + 错缝青瓦顶） */
    const thX = 8.40, thZ = -7.80, thW = 8.40, thD = 4.40;
    const deckY = .68, frontZ = thZ + thD * .5;
    // 缘侧底墩石与抬高架空木廊（比实心大箱子通透精致十倍！）
    for (const px of [-3.95, -1.30, 1.35, 3.95]) {
      for (const pz of [-1.85, 2.65]) {
        rod([thX + px, 0, thZ + pz], [thX + px, .22, thZ + pz], .22, .18, T.stone, T.paleStone, 8);
        rod([thX + px, .20, thZ + pz], [thX + px, deckY, thZ + pz], .11, .11, T.darkWood, T.darkWood, 8);
      }
    }
    addBox([thX, deckY - .08, thZ + .46], [thW + .42, .16, thD + 1.24], T.wood);
    addBox([thX, deckY - .18, thZ + .46], [thW + .28, .10, thD + 1.12], T.darkWood);
    // 廊前踏脚扁石 + 一双小小木屐
    addBox([thX - .42, .12, frontZ + 1.26], [1.48, .24, .56], T.paleStone);
    for (const ox of [-.14, .14]) addBox([thX + 1.05 + ox, .08, frontZ + 1.28], [.18, .12, .34], T.wood);

    // 茶室墙体与实心左右山墙
    addBox([thX, 1.98, thZ], [thW - .24, 2.58, thD - .24], T.plaster);
    for (const s of sides) {
      const gxEnd = thX + s * (thW - .24) / 2;
      pushSceneTri([gxEnd, 3.26, thZ - thD * .48], [gxEnd, 3.26, thZ + thD * .48],
        [gxEnd, 4.72, thZ], T.plaster, 0, [thX, 3.4, thZ]);
      addBox([gxEnd, 3.28, thZ], [.14, .14, thD], T.darkWood);
      addBox([gxEnd, 3.96, thZ], [.12, 1.36, .12], T.darkWood);
    }
    // 立体木格障子门（和纸发光底面 tag: 14 + 真实纵横细木格栅！）
    function shojiPanel(cx0, w, h, zPos) {
      addBox([cx0, deckY + h * .5 + .04, zPos], [w, h, .08], T.shoji, { stretch: true, tag: 14 });
      for (const s of sides) addBox([cx0 + s * w * .5, deckY + h * .5 + .04, zPos + .04], [.07, h + .06, .08], T.darkWood);
      for (const gy of [0, .34, .68, 1.0]) addBox([cx0, deckY + .06 + gy * h, zPos + .04], [w + .06, .06, .08], T.darkWood);
      for (let k = 1; k < 4; k++) addBox([cx0 - w * .5 + (w * k) / 4, deckY + h * .5 + .04, zPos + .04], [.045, h, .06], T.wood);
    }
    shojiPanel(thX - 2.38, 2.15, 2.15, frontZ - .06);
    shojiPanel(thX + .15,  2.15, 2.15, frontZ - .18);
    shojiPanel(thX + 2.45, 2.08, 2.15, frontZ - .06);

    // 三片分叉靛蓝暖帘（带竹穿杆与白色家纹圆徽，保留 T.norenBlue [7,7] 适配全节日！）
    rod([thX - 1.05, 2.86, frontZ + .08], [thX + 1.35, 2.86, frontZ + .08], .042, .042, T.bambooRod);
    for (const ox of [-.72, 0, .72]) {
      addBox([thX + .15 + ox, 2.26, frontZ + .08], [.64, 1.16, .06], T.norenBlue, { stretch: true });
    }
    // 缘侧木柱与顶横梁
    for (const px of [-3.95, -1.20, 1.40, 3.95]) {
      addBox([thX + px, deckY + 1.28, frontZ + .46], [.18, 2.56, .18], T.darkWood);
    }
    addBox([thX, deckY + 2.54, frontZ + .46], [thW + .36, .18, .22], T.darkWood);

    // 缘侧精工煮水铁茶壶（12 边圆肚 + 弯嘴 + 8 段弧形提梁 + 柔和圆润白气）
    const ktX = thX + 2.15, ktZ = frontZ + .18;
    const pot = y => [ktX, y, ktZ];
    rod(pot(deckY + .02), pot(deckY + .16), .20, .29, T.kettleCast, T.kettleCast, 12);
    rod(pot(deckY + .16), pot(deckY + .44), .29, .20, T.kettleCast, T.iron, 12);
    rod(pot(deckY + .44), pot(deckY + .50), .21, .14, T.iron, T.iron, 12);
    rod(pot(deckY + .50), pot(deckY + .57), .045, .055, T.darkWood);
    rod([ktX - .20, deckY + .24, ktZ], [ktX - .44, deckY + .46, ktZ], .075, .048, T.kettleCast, T.interior, 8);
    arch(ktX, deckY + .42, ktZ, .28, T.iron, 8);
    for (const [part, r, dy] of [[6, .12, deckY + .82], [7, .16, deckY + 1.08]]) {
      addSceneSphere(ktX, dy, ktZ, r, r * .88, r, 5, 8, T.smoke, 7, part, [ktX, deckY + .60, ktZ]);
    }

    // 檐下玻璃风铃（圆柱细绳 + 球形玻璃铃 + 摇曳粉白纸短册，part: 8）
    const chX = thX - 1.26, chZ = frontZ + .62, chPiv = [chX, 3.16, chZ];
    rod([chX, 2.86, chZ], [chX, 3.16, chZ], .018, .018, T.iron, T.iron, 5, 0, 8, chPiv);
    addSceneSphere(chX, 2.78, chZ, .13, .14, .13, 5, 8, T.chime, 0, 8, chPiv);
    addBox([chX, 2.38, chZ], [.14, .44, .025], T.plaster, { part: 8, pivot: chPiv });
    addBox([chX, 2.28, chZ + .016], [.08, .12, .01], T.flowerP, { part: 8, pivot: chPiv });

    // 真正错缝叠瓦的日式青瓦斜坡茶室屋顶（复用 farm/town 精工 tiledRoof！）
    tiledRoof(thX, 4.78, thZ + .14, thW + 1.92, thD * .68, 1.50, 6, 15, false, true);
    // 顺坡的筒瓦、圆瓦当和檐口下露出的椽头。
    for (const s of sides) {
      const edge = thZ+.14+s*3.01;
      addBox([thX,3.23,edge],[10.38,.16,.16],T.darkWood);
      for (let i=-10;i<=10;i++) {
        const x = thX+i*.505;
        rod([x,4.97,thZ+.14],[x,3.45,edge],.068,.081,T.wellRoof,T.slate,7);
        rod([x,3.45,edge],[x,3.43,edge+s*.06],.096,.096,T.slate,T.blueTile,9);
        addBox([x,3.13,edge-s*.19],[.11,.13,.44],T.wood);
      }
    }
    for (const s of sides) {
      addBox([thX + s * (thW * .5 + .96), 4.94, thZ + .14], [.20, .30, .28], T.slate); // 鬼瓦脊饰
    }

    // 廊前 12 边圆形石蹲踞水钵 + 铜莲杯锁樋雨链 + 斜倚枯山水木耙 + 立体信乐烧狸猫像
    const sbX = thX + 3.25, sbZ = frontZ + 1.56;
    rod([sbX, 0, sbZ], [sbX, .28, sbZ], .44, .38, T.lanternStone, T.lanternStone, 12);
    rod([sbX, .28, sbZ], [sbX, .66, sbZ], .64, .68, T.lanternStone, T.lanternStone, 12);
    addSceneDome(sbX, .665, sbZ, .50, .50, .016, 14, T.pondWater, 17);
    // 6 只立体倒锥铜莲杯锁樋雨链 + 细水丝
    for (let i = 0; i < 6; i++) {
      addSceneInvertedCone(sbX, 1.06 + i * .38, sbZ, .14, .22, 8, T.brass);
    }
    rod([sbX, .68, sbZ], [sbX, 3.22, sbZ], .032, .028, T.pondWater, T.pondWater, 6, 18);
    // 斜倚枯山水长柄木耙
    const rkX = sbX + .84, rkZ = sbZ + .64;
    rod([rkX - .06, .18, rkZ], [rkX + .44, 2.52, rkZ - .36], .042, .038, T.wood, T.darkWood, 7);
    addBox([rkX - .08, .18, rkZ], [1.18, .10, .14], T.darkWood);
    for (const tx of [-.46, -.23, 0, .23, .46]) {
      rod([rkX - .08 + tx, 0, rkZ], [rkX - .08 + tx, .18, rkZ], .032, .036, T.wood, T.wood, 6);
    }
    // 圆润可爱信乐烧狸猫陶像（圆肚 + 圆头 + 斗笠，保留 T.tanuki [10,7] 适配全节日！）
    const tnX = gx(243), tnZ = gz(101);
    addSceneSphere(tnX, .44, tnZ, .40, .44, .38, 6, 10, T.tanuki);
    addSceneSphere(tnX, .42, tnZ + .22, .26, .28, .22, 5, 8, T.plaster);
    addSceneSphere(tnX, .92, tnZ, .28, .25, .26, 6, 9, T.tanuki);
    addSceneCone(tnX, 1.08, tnZ, .48, .48, .26, 10, T.straw);

    // 圆缓的山丘与成组的松林，退到竹篱后面。
    for (const [x,r,h] of [[-9.3,3.66,1.74],[-5.8,3.7,1.34],[-.67,4.23,1.84],[5.48,4.1,1.55]]) {
      addSceneDome(x,.01,-12.93,r,1.99,h,14,T.mtnFar,9);
    }
    for (const [x,h] of [[-11.7,2.52],[-10.6,3.32],[-5.2,2.28],[-3.64,3.22],[-2.52,2.86],[.39,2.58],[1.48,3.45],[2.73,2.46]]) {
      const z = -11.67+Math.sin(x)*.49;
      rod([x,0,z],[x,h*.77,z],.10,.059,T.darkWood);
      for (let i=0;i<3;i++) {
        const r = h*(.228-.045*i);
        addSceneCone(x,h*(.23+i*.18),z,r,r,h*.43,8,i===1?T.deepLeaf:T.pine,2);
      }
    }
  }

  /* ==================== 9. 按 2D 原画 1:1 搭建 26×26 自习室剖面箱庭 (STUDY) ==================== */
  function buildStudySceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], flowerY: [5,1], skyMid: [13,3], skyFar: [14,3],
      bikeTeal: [5,4], lhWhite: [10,5], floorPlank: [1,6], bookshelf: [8,6], clockTall: [11,6],
      studyWall: [0,8], studyWainscot: [1,8], corkBoard: [2,8], studyDesk: [3,8],
      lampGreen: [4,8], fanTeal: [5,8], ventGrate: [6,8], openBook: [7,8],
      studyBlinds: [14,8], studySide: [15,8],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    /* 1. 三层微缩展台底座 + 严格区分室内木地板（X ∈ [-13.0, +11.80], Z ∈ [-8.60, +11.0]）与墙外校园地景 */
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    // 室内温润橡木地板（严密收于后墙 Z = -8.60 与右墙 X = +11.80 之内）
    addBox([-.60, -.09, 1.20], [24.80, .18, 19.60],
      [T.darkWood, T.darkWood, T.floorPlank, T.darkWood, T.darkWood, T.darkWood]);
    // 后墙外侧校园草坪与林荫道地基（Z ∈ [-15.0, -8.60]）+ 右墙外侧室外绿带（X ∈ [+11.80, +13.0]）
    addBox([0, -.09, -11.80], [BOARD_SIZE, .18, 6.40],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);
    addBox([12.40, -.09, 1.20], [1.20, .18, 19.60],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);

    // 窗外校园林荫街景（沥青校道 + 路缘石 + 迷你路灯 + 饱满圆冠行道树 + 教学楼与远景城市天际线）
    addBox([0, .016, -11.45], [BOARD_SIZE, .032, 2.35], T.slate); // 校园柏油林荫道
    addBox([0, .036, -10.18], [BOARD_SIZE, .072, .22], T.paleStone); // 近侧路缘石
    addBox([0, .036, -12.72], [BOARD_SIZE, .072, .20], T.paleStone); // 远侧路缘石
    for (let rx = -10.5; rx <= 11.0; rx += 2.35) {
      addBox([rx, .035, -11.45], [1.10, .012, .08], T.plaster); // 道路虚线
    }
    // 两盏校园铸铁路灯（透过百叶大窗可见，黄昏与夜晚亮起柔和暖光）
    for (const lx of [3.95, 7.65]) {
      const lz = -10.18;
      rod([lx, .06, lz], [lx, .42, lz], .11, .07, T.iron, T.iron, 8);
      rod([lx, .42, lz], [lx, 3.05, lz], .055, .042, T.iron, T.iron, 8);
      addSceneSphere(lx, 3.16, lz, .15, .17, .15, 6, 10, T.lantern, 5);
      rod([lx, 3.30, lz], [lx, 3.38, lz], .17, .05, T.iron, T.iron, 8);
    }
    // 窗外立体圆冠校园行道树（多枝干 + 多球层叠树冠，完全对齐 2D 绿树轮廓）
    function addCampusTree(tx, tz, h, r) {
      rod([tx, .04, tz], [tx, h * .54, tz], .19, .12, T.darkWood, T.darkWood, 8);
      rod([tx, h * .40, tz], [tx - r * .36, h * .72, tz + .16], .09, .055, T.darkWood, T.darkWood, 6);
      rod([tx, h * .44, tz], [tx + r * .34, h * .74, tz - .14], .09, .055, T.darkWood, T.darkWood, 6);
      for (const [ox, oy, oz, rx, ry, rz, tile] of [
        [0, h * .78, 0, r * .92, r * .68, r * .86, T.leaf],
        [-r * .48, h * .68, .22, r * .62, r * .48, r * .58, T.deepLeaf],
        [ r * .50, h * .66, -.16, r * .60, r * .46, r * .56, T.deepLeaf],
        [-r * .20, h * .96, .12, r * .64, r * .48, r * .58, T.newLeaf],
        [ r * .24, h * .92, -.12, r * .58, r * .44, r * .54, T.leaf],
      ]) addSceneSphere(tx + ox, oy, tz + oz, rx, ry, rz, 6, 10, tile);
    }
    for (const [tx, tz, th, tr] of [
      [-6.8, -10.3, 4.3, 1.35], [-1.2, -10.4, 4.1, 1.25],
      [ 2.35, -10.45, 3.64, 1.15], [ 4.85, -10.25, 3.45, 1.04], [ 9.05, -10.50, 3.62, 1.22],
    ]) addCampusTree(tx, tz, th, tr);
    // 右墙外侧低矮灌木丛与景石（修饰室外狭长绿带，层次自然）
    for (const [bz, br] of [[-5.6, .42], [-1.4, .46], [3.2, .44], [7.8, .42]]) {
      addSceneSphere(12.42, br * .62, bz, br * .86, br * .74, br * 1.15, 5, 8, T.deepLeaf);
      addSceneSphere(12.38, br * .84, bz + .22, br * .60, br * .54, br * .72, 5, 8, T.leaf);
    }
    // 窗外中景校园教学楼 + 远景淡青蓝城市楼群（高耸建筑带顶檐与细窗，夜间暖窗点亮！）
    for (const [bx, bw, bh, bz, wallTile, roofTile] of [
      [ 3.65, 3.0, 3.25, -13.15, T.plaster, T.slate],
      [ 9.55, 3.3, 3.44, -13.20, T.paleStone, T.slate],
    ]) {
      addBox([bx, bh * .5, bz], [bw, bh, 1.45], wallTile);
      addBox([bx, bh + .14, bz], [bw + .18, .26, 1.62], roofTile);
      for (const wy of [1.26, 2.49]) {
        for (const wxOff of [-.85, 0, .85]) {
          addBox([bx + wxOff, wy, bz + .74], [.44, .58, .06], T.win, { tag: 4, stretch: true });
        }
      }
    }
    for (const [bx, bw, bh, bz] of [
      [-8.5, 2.8, 5.4, -14.15], [-4.2, 2.5, 6.0, -14.20], [1.6, 2.4, 6.6, -14.15],
      [ 4.6, 2.6, 4.47, -14.25], [ 7.6, 2.7, 5.48, -14.20], [10.4, 2.1, 4.02, -14.15],
    ]) {
      addBox([bx, bh * .5, bz], [bw, bh, 1.35], T.skyFar, { tag: 12 });
      addBox([bx, bh + .14, bz], [bw * .74, .26, 1.05], T.skyMid, { tag: 12 });
    }

    /* 2. L 型剖面自习室墙面（后墙 Z = -8.60 + 延伸至最右前角的完整右墙 X = +11.80） */
    const wallZ = -8.60, wallH = 8.40;
    // 后墙（绕开右侧百叶大窗 X ∈ [1.80, 10.20], Y ∈ [3.20, 6.80]，严密止于右墙 X = +11.80）
    addBox([-5.60, wallH * .5, wallZ], [14.80, wallH, .58], T.studyWall); // 窗左主墙
    addBox([ 6.00, 1.60,       wallZ], [ 8.40, 3.20,  .58], T.studyWall); // 窗下墙
    addBox([ 6.00, 7.60,       wallZ], [ 8.40, 1.60,  .58], T.studyWall); // 窗上墙
    addBox([11.00, wallH * .5, wallZ], [ 1.60, wallH, .58], T.studyWall); // 窗右柱墙
    // 完整右墙（从后墙 -8.60 一直延伸至最右前角 +10.72！）
    addBox([11.80, wallH * .5, 1.06], [.58, wallH, 19.34], T.studyWall);
    // 建筑剖面端头收口线（左端、后右转角、前右端头）
    for (const [px, pz, pw, pd] of [
      [-12.96, wallZ, .14, .64], [11.80, wallZ, .64, .64], [11.80, 10.74, .64, .14],
    ]) addBox([px, wallH * .5, pz], [pw, wallH, pd], T.studyWall);
    // 灰绿护墙板（世界坐标雕花嵌板）+ 奶白腰线 + 深灰绿踢脚线 + 双层顶角线（贯通后墙与完整右墙）
    addBox([-0.75, 1.14, wallZ + .34], [24.50, 2.02, .11], T.studyWainscot);
    addBox([-0.75, 2.18, wallZ + .37], [24.56, .11, .16], T.plaster);
    addBox([-0.75, .13,  wallZ + .36], [24.54, .26, .14], T.slate);
    addBox([11.46, 1.14, 1.18], [.11, 2.02, 19.04], T.studyWainscot);
    addBox([11.43, 2.18, 1.18], [.16, .11, 19.08], T.plaster);
    addBox([11.44, .13,  1.18], [.14, .26, 19.06], T.slate);
    // 双层顶冠檐线
    addBox([-0.55, wallH + .14, wallZ], [25.30, .28, .78], T.plaster);
    addBox([-0.55, wallH + .31, wallZ + .02], [25.44, .10, .88], T.paleStone);
    addBox([11.80, wallH + .14, 1.06], [.78, .28, 19.56], T.plaster);
    addBox([11.78, wallH + .31, 1.06], [.88, .10, 19.70], T.paleStone);
    // 胡桃木收口与分格压条，保持上半面墙简洁。
    for (const h of [.26,2.07,8.14]) {
      addBox([-.67,h,-8.14],[24.5,.076,.12],T.darkWood);
      addBox([11.32,h,1.19],[.12,.076,18.97],T.darkWood);
    }
    for (let i=0;i<20;i++) {
      const x = (i-10)/.86;
      addBox([x,1.13,-8.138],[.058,1.78,.058],T.studyWainscot);
      if (i<16) addBox([11.36,1.13,(i-7)/.86],[.06,1.78,.058],T.studyWainscot);
    }

    // 右墙极简装饰（挂包木钉条 + 素雅画框，让延伸后的右墙自然耐看不喧宾夺主）
    addBox([11.44, 4.75, 3.80], [.10, 2.20, 1.75], T.darkWood);
    addBox([11.40, 4.75, 3.80], [.05, 1.92, 1.48], T.plaster);
    addBox([11.38, 4.92, 3.80], [.04, 1.10, 1.12], [T.wood,[12,6],T.wood,T.wood,T.wood,T.wood],{stretch:true});
    for (let i=0;i<3;i++) addBox([11.35,4.19-i*.084,3.8],[.03,.03,.88-i*.16],T.slate);
    addBox([11.44, 3.35, 7.60], [.10, .26, 2.20], T.wood);
    for (const hz of [6.90, 7.60, 8.30]) {
      rod([11.42, 3.35, hz], [11.22, 3.42, hz], .038, .048, T.brass, T.brass, 8);
    }

    // 右侧深凹胡桃木框百叶大窗（四格窗棂 + 实木立体百叶帘片 + 右侧拉绳与木坠）
    addBox([6.00, 3.16, wallZ + .22], [8.96, .22, .86], T.wood);      // 挑出厚窗台
    addBox([6.00, 3.01, wallZ + .20], [8.74, .12, .72], T.darkWood);  // 窗台托线
    addBox([6.00, 6.86, wallZ + .14], [8.96, .24, .78], T.darkWood);  // 顶窗楣
    addBox([6.00, 6.99, wallZ + .18], [9.10, .10, .86], T.wood);
    for (const wx of [1.78, 10.22]) {
      addBox([wx, 5.00, wallZ + .12], [.24, 3.74, .74], T.darkWood);
      addBox([wx + (wx < 6 ? .11 : -.11), 5.00, wallZ + .10], [.10, 3.54, .66], T.wood);
    }
    // 十字细窗棂 + 中心黄铜插销
    addBox([6.00, 5.00, wallZ + .08], [.16, 3.56, .20], T.wood);
    addBox([6.00, 5.05, wallZ + .08], [8.26, .14, .20], T.wood);
    addBox([6.00, 5.00, wallZ + .16], [.06, 3.56, .06], T.plaster);
    addBox([6.00, 5.05, wallZ + .16], [8.26, .06, .06], T.plaster);
    addBox([6.00, 4.92, wallZ + .22], [.08, .20, .08], T.brass);
    // 卷收于窗顶的立体木百叶帘（7 条倾斜木片 + 双竖拉梯带 + 顶罩盒）
    addBox([6.00, 6.72, wallZ + .34], [8.38, .18, .24], T.darkWood);
    for (let i = 0; i < 6; i++) {
      addBox([6.00, 6.56 - i * .105, wallZ + .34], [8.22, .048, .20], i % 2 ? T.wood : T.studyDesk,
        { rot: [.28, 0, 0] });
    }
    for (const cx of [3.20, 8.80]) {
      rod([cx, 6.70, wallZ + .40], [cx, 5.96, wallZ + .40], .018, .018, T.straw, T.straw, 5);
    }
    // 百叶窗右侧自然垂下的拉绳与圆锥木坠（1:1 对齐 study.webp！）
    const cordX = 10.50, cordZ = wallZ + .40;
    rod([10.16, 6.66, cordZ], [cordX, 6.66, cordZ], .018, .018, T.straw, T.straw, 5);
    rod([cordX, 6.66, cordZ], [cordX, 4.72, cordZ], .018, .018, T.straw, T.straw, 5);
    rod([cordX, 4.72, cordZ], [cordX, 4.46, cordZ], .042, .068, T.wood, T.darkWood, 8);

    /* 3. 墙面与地面核心元素（1:1 精细还原 study.webp） */
    // 3a) 左高立体敞开式 4 层胡桃木大书架（顶冠线脚 + 侧立柱 + 饱满竖书/斜靠书/叠书/档案盒）
    const sbX = -10.35, sbZ = wallZ + .92;
    addBox([sbX, 2.86, sbZ - .50], [2.42, 5.72, .14], T.darkWood);
    for (const s of sides) {
      addBox([sbX + s * 1.15, 2.86, sbZ], [.16, 5.72, 1.14], T.darkWood);
      addBox([sbX + s * 1.15, 2.86, sbZ + .56], [.18, 5.44, .08], T.wood);
    }
    addBox([sbX, 5.76, sbZ + .05], [2.62, .22, 1.24], T.darkWood);
    addBox([sbX, 5.90, sbZ + .07], [2.72, .10, 1.32], T.wood);
    addBox([sbX, .18, sbZ], [2.44, .36, 1.12], T.darkWood);
    for (const sy of [1.46, 2.80, 4.14]) addBox([sbX, sy, sbZ], [2.22, .13, 1.04], T.wood);
    // 第 4 层（顶层）：竖立精装书 + 斜靠书 + 平叠书
    for (const [ox, bh, bw, col, tilt] of [
      [-.84, .92, .21, T.bikeTeal, 0], [-.60, .98, .21, T.roof, 0], [-.36, .84, .19, T.brass, 0],
      [-.13, .96, .21, T.slate, 0], [.10, .86, .19, T.roof, 0], [.34, .88, .17, T.wood, -.22],
    ]) {
      addBox([sbX + ox, 4.21 + bh * .5, sbZ + .06], [bw, bh, .68], col, { rot: [0, 0, tilt] });
    }
    addBox([sbX + .74, 4.30, sbZ + .06], [.64, .17, .56], T.bikeTeal);
    addBox([sbX + .74, 4.46, sbZ + .06], [.56, .15, .50], T.plaster);
    // 第 3 层：精装藏书 + 档案木盒（配白标签牌与黄铜拉手）
    for (const [ox, bh, col] of [
      [-.84, .88, T.slate], [-.60, .96, T.bikeTeal], [-.36, .80, T.plaster], [-.12, .92, T.roof],
    ]) addBox([sbX + ox, 2.87 + bh * .5, sbZ + .06], [.20, bh, .68], col);
    addBox([sbX + .54, 3.24, sbZ + .06], [.86, .66, .74], T.darkWood);
    addBox([sbX + .54, 3.60, sbZ + .06], [.90, .08, .78], T.wood);
    addBox([sbX + .54, 3.30, sbZ + .44], [.36, .15, .05], T.plaster);
    addSceneSphere(sbX + .54, 3.12, sbZ + .46, .042, .042, .042, 4, 7, T.brass);
    // 第 2 层：竖书 + 斜靠书 + 平叠书
    for (const [ox, bh, col, tilt] of [
      [-.84, .92, T.roof, 0], [-.60, .84, T.roof, 0], [-.36, .76, T.bikeTeal, 0],
      [-.12, .96, T.wood, 0], [.12, .84, T.slate, 0], [.34, .86, T.plaster, -.20],
    ]) addBox([sbX + ox, 1.53 + bh * .5, sbZ + .06], [.19, bh, .68], col, { rot: [0, 0, tilt] });
    addBox([sbX + .72, 1.62, sbZ + .06], [.64, .17, .56], T.bikeTeal);
    addBox([sbX + .72, 1.78, sbZ + .06], [.56, .15, .50], T.straw);
    // 第 1 层（底层）：大开本厚精装书
    for (const [ox, bh, col] of [
      [-.82, .86, T.bikeTeal], [-.56, .90, T.bikeTeal], [-.24, .94, T.plaster],
      [.02, .98, T.slate], [.28, .92, T.bikeTeal], [.54, .88, T.plaster], [.78, .80, T.wood],
    ]) addBox([sbX + ox, .36 + bh * .5, sbZ + .06], [.22, bh, .70], col);

    // 3b) 左前地面嵌入式铸铁暖气格栅（立体外框 + 深腔内底 + 9 条真 3D 金属栅条）
    const vtX = -9.40, vtZ = mapZ(151);
    addBox([vtX, .014, vtZ], [2.46, .028, 1.58], T.interior);
    addBox([vtX, .032, vtZ - .74], [2.52, .052, .12], T.slate);
    addBox([vtX, .032, vtZ + .74], [2.52, .052, .12], T.slate);
    addBox([vtX - 1.20, .032, vtZ], [.12, .052, 1.58], T.slate);
    addBox([vtX + 1.20, .032, vtZ], [.12, .052, 1.58], T.slate);
    for (let i = -4; i <= 4; i++) {
      addBox([vtX + i * .24, .032, vtZ], [.055, .042, 1.38], T.metal);
    }
    for (const oz of [-.34, .34]) addBox([vtX, .028, vtZ + oz], [2.30, .032, .05], T.iron);

    // 3c) 立体框软木公告栏（保留 T.corkBoard 兼容节日换色 + 4 张层叠立体便签纸与彩色图钉！）
    const cbX = -4.55, cbY = 5.15, cbZ = wallZ + .40;
    addBox([cbX, cbY, cbZ], [5.46, 2.82, .10], T.corkBoard, { stretch: true });
    // 四边立体胡桃木外框（带斜面槽感）
    addBox([cbX, cbY + 1.46, cbZ + .04], [5.78, .18, .18], T.darkWood);
    addBox([cbX, cbY - 1.46, cbZ + .04], [5.78, .18, .18], T.darkWood);
    addBox([cbX - 2.80, cbY, cbZ + .04], [.18, 2.82, .18], T.darkWood);
    addBox([cbX + 2.80, cbY, cbZ + .04], [.18, 2.82, .18], T.darkWood);
    // 1:1 复刻 study.webp 的 5 张张贴告示与彩色图钉
    const notes = [
      [-1.76,  .06, 1.48, 1.98, T.plaster,       T.roof,     3], // 左「自习」米白大纸
      [  .16,  .40, 1.26, 1.28, T.studyWainscot, T.bikeTeal, 3], // 中上「借阅」豆绿纸
      [  .12, -.66,  .94,  .62, T.straw,         T.bikeTeal, 2], // 中下浅黄便签
      [ 1.66,  .62,  .90,  .88, T.roof,          T.brass,    2], // 右上暗粉便签
      [ 1.72, -.46, 1.22,  .96, T.plaster,       T.roof,     2], // 右下「安排」米白纸
    ];
    for (const [nx, ny, nw, nh, paperTile, pinTile, lines] of notes) {
      addBox([cbX + nx, cbY + ny, cbZ + .07], [nw, nh, .036], paperTile);
      addSceneSphere(cbX + nx, cbY + ny + nh * .40, cbZ + .105, .052, .052, .052, 4, 7, pinTile);
      for (let li = 0; li < lines; li++) {
        const ly = cbY + ny + nh * .18 - li * .28;
        addBox([cbX + nx - nw * .06, ly, cbZ + .095], [nw * (.68 - li * .08), .045, .016], T.slate);
      }
    }

    // 3d) 复古摆锤挂钟（16 边圆黄铜表圈 + 12 枚真实 3D 时刻度 + 实时走时指针 + 圆形黄铜钟摆！）
    const scX = -.05, scZ = wallZ + .46;
    addBox([scX, 5.26, scZ], [1.46, 3.54, .38], T.darkWood);
    addBox([scX, 7.08, scZ + .04], [1.70, .20, .48], T.darkWood);
    addBox([scX, 7.22, scZ + .03], [1.34, .18, .44], T.wood);
    addBox([scX, 3.44, scZ + .04], [1.66, .20, .48], T.darkWood);
    addBox([scX, 3.28, scZ + .02], [1.26, .14, .40], T.darkWood);
    // 圆形表盘与黄铜外圈
    rod([scX, 6.18, scZ + .17], [scX, 6.18, scZ + .25], .62, .62, T.brass, T.brass, 16);
    rod([scX, 6.18, scZ + .23], [scX, 6.18, scZ + .27], .53, .53, T.plaster, T.plaster, 16);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const rTick = .44;
      addBox([scX + Math.sin(a) * rTick, 6.18 + Math.cos(a) * rTick, scZ + .285],
        [h % 3 === 0 ? .048 : .030, h % 3 === 0 ? .11 : .07, .022], T.darkWood, { rot: [0, 0, -a] });
    }
    rod([scX, 6.18, scZ + .28], [scX, 6.18, scZ + .34], .055, .048, T.brass, T.brass, 10);
    // 实时时针与分针（part: 15/16）
    addBox([scX, 6.33, scZ + .30], [.065, .30, .032], T.iron, { part: 15, pivot: [scX, 6.18, scZ + .30] });
    addBox([scX, 6.39, scZ + .32], [.045, .42, .030], T.roof, { part: 16, pivot: [scX, 6.18, scZ + .32] });
    // 深邃钟摆玻璃窗 + 摇摆黄铜圆锤（part: 8）
    addBox([scX, 4.52, scZ + .19], [.94, 1.72, .06], T.interior);
    for (const s of sides) addBox([scX + s * .50, 4.52, scZ + .21], [.07, 1.78, .08], T.wood);
    rod([scX, 5.30, scZ + .26], [scX, 4.10, scZ + .26], .028, .028, T.brass, T.brass, 8, 0, 8, [scX, 5.30, scZ + .26]);
    rod([scX, 4.06, scZ + .23], [scX, 4.06, scZ + .30], .21, .21, T.brass, T.brass, 14, 0, 8, [scX, 5.30, scZ + .26]);

    /* 4. 左右两张精工橡木自习书桌 + 格栅木椅 + 标志性祖母绿银行家台灯 + 桌面文具书本 */
    function addStudyDesk(dx,dz) {
      // 书桌前后两排桌脚落在原画 y=152、143 的位置，抽屉下留出膝部空间。
      addBox([dx,1.565,dz],[7.12,.19,3.12],T.studyDesk);
      addBox([dx,1.445,dz],[7.02,.07,3.04],T.darkWood);
      addBox([dx,1.316,dz],[6.54,.245,2.85],T.wood);
      for (const s of sides) {
        const x = dx+s*3.16;
        for (const end of sides) {
          const z = dz+end*1.38;
          rod([x,0,z],[x,1.42,z],.101,.148,T.darkWood,T.darkWood,8);
          rod([x,.025,z],[x,.14,z],.116,.119,T.brass,T.brass,8);
          rod([x,1.05,z],[x,1.17,z],.153,.16,T.wood,T.wood,8);
        }
        rod([x,.39,dz-1.38],[x,.39,dz+1.38],.071,.071,T.darkWood);
        addBox([dx+s*1.54,1.305,dz+1.43],[2.87,.219,.075],T.darkWood);
        addBox([dx+s*1.54,1.305,dz+1.48],[2.74,.168,.045],T.wood);
        addBox([dx+s*1.54,1.30,dz+1.525],[.44,.062,.068],T.brass);
      }
      rod([dx-3.16,.39,dz-1.38],[dx+3.16,.39,dz-1.38],.073,.073,T.darkWood);
      // 略向后靠的木椅，露出桌面以上的圆角横档。
      const cz = dz-1.88;
      addBox([dx,.91,cz],[1.66,.15,1.38],T.studyDesk);
      addBox([dx,.79,cz],[1.53,.10,1.24],T.darkWood);
      for (const s of sides) {
        const x=dx+s*.715;
        rod([x,0,cz+.57],[x,.88,cz+.55],.068,.086,T.darkWood);
        rod([x,0,cz-.55],[x,2.86,cz-.80],.081,.086,T.darkWood);
        rod([x,.38,cz-.59],[x,.38,cz+.55],.049,.049,T.darkWood);
      }
      for (const y of [2.17,2.61]) {
        addBox([dx,y,cz-.55-y*.088],[1.44,.36,.147],T.wood,{rot:[-.088,0,0]});
        for (const s of sides) addSceneSphere(dx+s*.60,y,cz-.46-y*.088,.035,.035,.021,4,6,T.brass);
      }
      rod([dx-.76,2.85,cz-.80],[dx+.76,2.85,cz-.80],.079,.079,T.darkWood);
    }
    const d1X = mapX(119), d2X = mapX(235), dZ = mapZ(147.5);
    addStudyDesk(d1X, dZ);
    addStudyDesk(d2X, dZ);

    // 4a) 左桌：精装摊开大书（微翘双页 + 书脊 + 红丝书签）+ 祖母绿银行家台灯 + 圆锥金属废纸篓
    const bkX = d1X - 1.45, bkZ = dZ + .14;
    addBox([bkX, 1.69, bkZ], [1.86, .06, 1.28], T.darkWood);
    addBox([bkX - .43, 1.75, bkZ], [.84, .09, 1.18],
      [T.plaster, T.plaster, T.openBook, T.plaster, T.plaster, T.plaster], { rot: [0, 0, -.06], stretch: true });
    addBox([bkX + .43, 1.75, bkZ], [.84, .09, 1.18],
      [T.plaster, T.plaster, T.openBook, T.plaster, T.plaster, T.plaster], { rot: [0, 0,  .06], stretch: true });
    addBox([bkX, 1.73, bkZ], [.08, .07, 1.20], T.darkWood);
    addBox([bkX + .26, 1.80, bkZ + .12], [.06, .02, 1.24], T.roof, { rot: [0, .08, 0] }); // 红丝书签带

    // 标志性祖母绿银行家台灯（双层圆黄铜底座 + 细铜杆 + 弧面翡翠玻璃罩 + 拉链铜坠 + 柔暖灯芯 tag: 5）
    const lpX = mapX(148), lpZ = dZ-.30;
    const post = y => [lpX,y,lpZ];
    rod(post(1.66),post(1.73),.49,.46,T.brass,T.brass,20);
    rod(post(1.73),post(1.86),.43,.17,T.brass,T.brass,20);
    rod(post(1.85),post(2.21),.092,.067,T.brass);
    // 黄铜叉架从两端托起半圆柱绿玻璃罩，灯泡藏在下沿以内。
    const rim = (s,a) => [lpX+s*.866,2.57+.434*Math.sin(a),lpZ+.464*Math.cos(a)];
    const center = post(2.64);
    for (const s of sides) {
      const elbow = [lpX+s*.96,2.24,lpZ];
      rod(post(2.16),elbow,.042,.051,T.brass);
      rod(elbow,[elbow[0],2.69,lpZ],.046,.044,T.brass);
      rod([lpX+s*.84,2.68,lpZ],[lpX+s*1.04,2.68,lpZ],.086,.076,T.brass);
      rod(rim(-1,s<0?Math.PI:0),rim(1,s<0?Math.PI:0),.028,.028,T.brass);
    }
    for (let i=0;i<14;i++) {
      const a=Math.PI*i/14,b=Math.PI*(i+1)/14;
      pushSceneTri(rim(-1,a),rim(1,a),rim(-1,b),T.lampGreen,0,center);
      pushSceneTri(rim(1,a),rim(1,b),rim(-1,b),T.lampGreen,0,center);
      for (const s of sides) {
        pushSceneTri([lpX+s*.866,2.57,lpZ],rim(s,a),rim(s,b),T.lampGreen,0,center);
      }
    }
    addBox(post(2.575),[1.70,.03,.87],T.plaster);
    addSceneSphere(lpX,2.54,lpZ,.49,.098,.17,5,12,T.lantern,5);
    const chain = y => [lpX+.59,y,lpZ+.22];
    rod(chain(2.58),chain(2.04),.016,.016,T.brass);
    addSceneSphere(...chain(2.0),.049,.082,.049,5,8,T.brass);

    // 桌下锥形圆金属废纸篓 + 揉皱白纸团
    const wbX = d1X + 2.15, wbZ = dZ + .55;
    rod([wbX, 0, wbZ], [wbX, .96, wbZ], .30, .40, T.metal, T.interior, 12);
    rod([wbX, .94, wbZ], [wbX, 1.00, wbZ], .41, .41, T.slate, T.interior, 12);
    for (const [ox, oy, oz, r] of [[-.11, .98, -.05, .13], [.12, 1.02, .06, .14], [-.02, .94, .12, .11]]) {
      addSceneSphere(wbX + ox, oy, wbZ + oz, r, r * .82, r, 5, 7, T.plaster);
    }

    // 4b) 右桌：三层彩色课本堆 + 圆柱陶瓷马克杯 + 红色保温瓶 + 螺旋笔记本与斜放黄铅笔 + 桌下蓝书包
    // 三层彩色叠书（每本带米白书页夹层）
    addBox([d2X - 1.98, 1.77, dZ - .10], [1.40, .20, .96], T.bikeTeal);
    addBox([d2X - 1.96, 1.77, dZ - .10], [1.34, .13, .90], T.plaster);
    addBox([d2X - 1.88, 1.97, dZ - .14], [1.28, .20, .88], T.roof, { rot: [0, .06, 0] });
    addBox([d2X - 2.04, 2.14, dZ - .12], [1.06, .14, .78], T.studyWainscot, { rot: [0, -.08, 0] });
    // 圆柱蓝绿陶瓷马克杯（杯体 + 深色热茶面 + C 形杯耳）
    const mgX = d2X - .58, mgZ = dZ + .14;
    rod([mgX, 1.66, mgZ], [mgX, 2.08, mgZ], .21, .22, T.bikeTeal, T.darkWood, 12);
    addBox([mgX + .24, 1.87, mgZ], [.12, .22, .06], T.bikeTeal);
    // 圆柱红色保温瓶（瓶身 + 收肩 + 钢盖 + 纸标签）
    const thX = d2X + .42, thZ = dZ - .10;
    rod([thX, 1.66, thZ], [thX, 2.38, thZ], .23, .23, T.roof, T.roof, 12);
    rod([thX, 2.38, thZ], [thX, 2.52, thZ], .23, .17, T.roof, T.metal, 12);
    rod([thX, 2.52, thZ], [thX, 2.70, thZ], .18, .18, T.metal, T.slate, 12);
    addBox([thX, 2.04, thZ + .22], [.22, .12, .04], T.straw);
    // 摊开螺旋笔记本 + 金属装订圈 + 斜放黄色铅笔
    const nbX = d2X + 1.82, nbZ = dZ + .12;
    addBox([nbX, 1.69, nbZ], [1.62, .05, 1.18], T.slate);
    addBox([nbX, 1.74, nbZ], [1.52, .08, 1.08],
      [T.plaster, T.plaster, T.openBook, T.plaster, T.plaster, T.plaster], { stretch: true });
    for (let i = -3; i <= 3; i++) {
      rod([nbX, 1.79, nbZ + i * .14], [nbX, 1.82, nbZ + i * .14], .042, .042, T.iron, T.iron, 6);
    }
    rod([nbX + .24, 1.82, nbZ + .18], [nbX + .78, 1.84, nbZ - .28], .032, .032, T.brass, T.darkWood, 6);
    rod([nbX + .24, 1.82, nbZ + .18], [nbX + .16, 1.76, nbZ + .24], .032, .008, T.straw, T.iron, 6);
    // 桌下立体青蓝学生书包（圆顶主包 + 前置拉链袋 + 提手 + 两侧肩带）
    const bpX = d2X + .38, bpZ = dZ + .34;
    addBox([bpX, .48, bpZ], [.86, .92, .50], T.bikeTeal);
    rod([bpX - .38, .92, bpZ], [bpX + .38, .92, bpZ], .25, .25, T.bikeTeal, T.bikeTeal, 10);
    addBox([bpX, .36, bpZ + .28], [.64, .48, .16], T.fanTeal);
    addBox([bpX, .54, bpZ + .37], [.24, .06, .04], T.straw);
    rod([bpX - .14, 1.14, bpZ], [bpX + .14, 1.14, bpZ], .035, .035, T.darkWood, T.darkWood, 6);
    for (const s of sides) {
      addBox([bpX + s * .46, .46, bpZ - .04], [.08, .74, .22], T.darkWood, { rot: [0, 0, s * .10] });
    }

    /* 5. 最右复古青绿落地电风扇（通透 3D 圆形铁丝网罩 part: 17 + 可见 3 叶高速旋转扇叶 part: 18！） */
    const fnX = 9.92, fnZ = mapZ(153), fnPiv = [fnX, 2.95, fnZ];
    // 阶梯加重圆底座 + 双节立柱 + 复古按键盒
    rod([fnX, 0, fnZ], [fnX, .14, fnZ], .72, .62, T.fanTeal, T.fanTeal, 16);
    rod([fnX, .14, fnZ], [fnX, .24, fnZ], .42, .26, T.fanTeal, T.fanTeal, 14);
    rod([fnX, .22, fnZ], [fnX, 1.75, fnZ], .11, .10, T.fanTeal, T.fanTeal, 10);
    rod([fnX, 1.75, fnZ], [fnX, 2.75, fnZ], .075, .075, T.metal, T.metal, 10);
    addBox([fnX, 1.56, fnZ + .12], [.28, .44, .10], T.slate);
    for (let bi = 0; bi < 3; bi++) {
      addBox([fnX, 1.66 - bi * .10, fnZ + .18], [.14, .055, .04], bi === 1 ? T.plaster : T.brass);
    }
    // 摇头扇头（后置圆弧电机壳 + 顶部摇头插销 + 通透圆形铁丝网罩，全部随 part: 17 左右平滑摇头！）
    rod([fnX, 2.95, fnZ - .52], [fnX, 2.95, fnZ - .06], .28, .34, T.fanTeal, T.fanTeal, 12, 0, 17, fnPiv);
    addSceneSphere(fnX, 2.95, fnZ - .52, .28, .28, .20, 6, 10, T.slate, 0, 17, fnPiv);
    rod([fnX, 3.24, fnZ - .34], [fnX, 3.44, fnZ - .34], .038, .052, T.metal, T.metal, 8, 0, 17, fnPiv);
    // 前后网圈、径向网丝与中央徽章
    const cageR = .99, cageSegs = 24;
    const cagePt = (i, r, dz) => {
      const a = (i / cageSegs) * Math.PI * 2;
      return [fnX + Math.cos(a) * r, 2.95 + Math.sin(a) * r, fnZ + dz];
    };
    for (let i = 0; i < cageSegs; i++) {
      rod(cagePt(i, cageR, .26), cagePt(i + 1, cageR, .26), .030, .030, T.fanTeal, T.fanTeal, 6, 0, 17, fnPiv);
      rod(cagePt(i, .63, .28), cagePt(i+1, .63, .28), .012, .012, T.fanTeal, T.fanTeal, 5, 0, 17, fnPiv);
      rod(cagePt(i, cageR * .96, -.02), cagePt(i + 1, cageR * .96, -.02), .024, .024, T.fanTeal, T.fanTeal, 6, 0, 17, fnPiv);
      if (i % 2 === 0) {
        const pF = cagePt(i, cageR, .26), pB = cagePt(i, cageR * .96, -.02), pC = [fnX, 2.95, fnZ + .28];
        rod(pF, pB, .020, .020, T.fanTeal, T.fanTeal, 5, 0, 17, fnPiv);
        rod(pC, pF, .016, .016, T.metal, T.metal, 5, 0, 17, fnPiv);
        rod([fnX, 2.95, fnZ - .06], pB, .016, .016, T.slate, T.slate, 5, 0, 17, fnPiv);
      }
    }
    rod([fnX, 2.95, fnZ + .24], [fnX, 2.95, fnZ + .32], .21, .19, T.fanTeal, T.fanTeal, 12, 0, 17, fnPiv);
    rod([fnX, 2.95, fnZ + .31], [fnX, 2.95, fnZ + .34], .11, .11, T.brass, T.brass, 10, 0, 17, fnPiv);
    // 旋转 3 叶金属扇叶（part: 18 先绕 Z 轴高速旋转，再随扇头左右摇头！）
    rod([fnX, 2.95, fnZ + .02], [fnX, 2.95, fnZ + .20], .16, .13, T.slate, T.slate, 10, 0, 18, fnPiv);
    for (let i = 0; i < 3; i++) {
      const ang = i * (Math.PI * 2 / 3);
      // 沿半径逐渐加宽并扭转，在外沿圆滑收尖。
      const blade = (t,s) => {
        const r=.085+.78*t, a=ang+.48*t;
        const w=s*(.055+.275*t)*Math.sqrt(Math.max(0,1.-Math.pow(t,6)));
        return [fnX+r*Math.cos(a)-w*Math.sin(a),2.95+r*Math.sin(a)+w*Math.cos(a),fnZ+.12+w*.33];
      };
      for (let j=0;j<10;j++) {
        const a=blade(j/10,-1), b=blade(j/10,1), c=blade((j+1)/10,-1), d=blade((j+1)/10,1);
        for (const [p,q,r] of [[a,b,c],[c,b,d]]) {
          pushSceneTri(p,q,r,T.fanTeal,0,null,null,18,fnPiv);
          pushSceneTri(p,r,q,T.fanTeal,0,null,null,18,fnPiv);
        }
      }
    }
  }

  /* ==================== 10. 按 2D 原画 1:1 搭建 26×26 夏日荷塘 (POND) ==================== */
  // Thin leaves need both faces when the camera turns around the board.
  function foliageFace(a,b,c,tile,part,pivot) {
    pushSceneTri(a,b,c,tile,2,null,null,part,pivot);
    pushSceneTri(a,c,b,tile,2,null,null,part,pivot);
  }

  function buildPondSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], grassSide: [6,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], door: [9,1], smoke: [4,2], birdBlue: [8,4], lhWhite: [10,5],
      pondWater: [8,7], lilyPad: [9,7], wheatGold: [8,8], willowLeaf: [9,8],
      pierPlank: [10,8], pondLotus: [11,8], waterWheel: [12,8], scarecrow: [13,8],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);
    const sides = [-1, 1];
    const px = x => ((x - 160) / 160) * 11.2;

    /* 1. 三层微缩展台底座 + 翡翠荷塘水域 + 远岸金黄麦田 + 左侧自然缓坡垂柳土岸 */
    addBox([0, -.86, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.00, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.30, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    // 中央荷塘水域（Z ∈ [-5.60, +5.90]，严密收口于前景木栈道下方，避免正前底边透出水缝）
    addBox([0, -.20, .15], [BOARD_SIZE, .12, 11.50],
      [T.slate, T.slate, T.pondWater, T.darkWood, T.slate, T.slate], { tag: 17 });
    // 前景木栈道下方厚实深木承重基座（Z ∈ [+5.60, +11.0]）
    addBox([0, -.06, 8.30], [BOARD_SIZE, .36, 5.40], T.darkWood);
    // 远岸青草坡地基（Z ∈ [-15.0, -5.6]，顶面 y = 0.0，tag: 1）
    addBox([0, -.12, -10.30], [BOARD_SIZE, .24, 9.40],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt], { tag: 1 });
    // 远岸石砌护堤与水边草坡（Z = -5.62，自然衔接荷塘水面与麦田）
    addBox([0, -.04, -5.66], [BOARD_SIZE, .26, .34], T.stone);
    for (let sx = -12.0; sx <= 12.2; sx += 1.45) {
      if (Math.abs(sx - px(181)) < 2.1) continue;
      addSceneSphere(sx, .02, -5.54, .42, .16, .26, 4, 7, sx % 2.9 > 1.2 ? T.paleStone : T.stone);
    }
    // 不规则的穗顶轮廓，低处留出通往栈桥的田埂。
    addBox([0,.19,-7.82],[25.94,.39,3.89],T.wheatGold);
    for (let i=0;i<178;i++) {
      const x=-12.86+i*.145;
      for (let j=0;j<5;j++) {
        if (Math.abs(x-1.47)<1.12 && j<3) continue;
        const z=-5.94-j*.78+.12*Math.sin(i*27+j);
        const h=.76+.11*Math.sin(x*1.5+z)+.135*Math.sin(i*8.9+j*4.6);
        const tip=[x+.068,h,z-.09], root=[x,.34,z];
        const edge=[x-.071,h*.77,z+.023], side=[x+.08,h*.64,z-.055];
        for (const [a,b,c] of [[root,edge,side],[edge,tip,side]]) {
          pushSceneTri(a,b,c,T.wheatGold,0,null);
          pushSceneTri(c,b,a,T.wheatGold,0,null);
        }
      }
    }

    // 左侧自然弧形垂柳青草小土坡（柔和叠丘 + 水畔青石，彻底替代生硬方盒！）
    addSceneDome(-9.60, -.12, 2.35, 3.85, 3.95, .34, 22, T.grassTop, 1);
    addSceneDome(-11.20, -.12, 3.45, 2.25, 2.85, .36, 16, T.grassTop, 1);
    addSceneDome(-8.20, -.12, 4.10, 2.55, 2.05, .30, 16, T.grassTop, 1);
    for (const [rx, rz, rw, rh] of [
      [-6.15, .65, .44, .18], [-5.78, 1.95, .48, .20], [-5.82, 3.35, .42, .18],
      [-6.20, 4.75, .46, .20], [-7.50, -1.25, .52, .20], [-9.40, -1.45, .50, .20], [-11.3, -1.10, .48, .19],
    ]) addSceneSphere(rx, -.06, rz, rw, rh, rw * .84, 5, 8, T.stone);

    /* 2. 前景滨水木栈道（Z ∈ [+5.6, +11.0]，顶面 y = 0.28）+ 中央跨塘木栈桥（2D x=181 → X=+1.47） */
    addBox([0, .18, 8.30], [BOARD_SIZE, .20, 5.40], T.pierPlank);
    addBox([0, .05, 5.66], [BOARD_SIZE, .16, .24], T.darkWood); // 临水纵梁
    for (let x = -11.6; x <= 11.8; x += 2.6) {
      rod([x, -.24, 5.74], [x, .14, 5.74], .12, .12, T.darkWood, T.darkWood, 8);
    }
    const brX = px(181);
    addBox([brX, .18, 0.05], [3.62, .20, 11.45], T.pierPlank);
    for (const s of sides) {
      addBox([brX + s * 1.76, .08, 0.05], [.18, .24, 11.50], T.darkWood);
      for (const bz of [-4.4, -1.4, 1.6, 4.4]) {
        rod([brX + s * 1.66, -.24, bz], [brX + s * 1.66, .12, bz], .11, .11, T.darkWood, T.darkWood, 8);
      }
    }
    // 栈桥两侧扶手立柱（带顶帽）+ 双层木扶手栏杆
    for (let z = -5.4; z <= 5.4; z += 2.7) {
      for (const s of sides) {
        const x = brX + s * 1.72;
        addBox([x, .72, z], [.18, .92, .18], T.darkWood);
        addBox([x, 1.21, z], [.24, .08, .24], T.wood);
      }
    }
    for (const s of sides) {
      const x = brX + s * 1.72;
      addBox([x, 1.06, 0.0], [.10, .09, 11.0], T.wood);
      addBox([x, .68, 0.0], [.07, .07, 10.9], T.darkWood);
    }
    // 栈道临水木柱 + 双道自然垂弧麻绳护栏（1:1 复刻 pond.webp 垂弧缆绳！）
    function addRopeRail(x0, x1, z) {
      const segs = 5;
      for (const baseY of [.96, .62]) {
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs, t1 = (i + 1) / segs;
          const sag0 = Math.sin(t0 * Math.PI) * .11, sag1 = Math.sin(t1 * Math.PI) * .11;
          rod([lerp(x0, x1, t0), baseY - sag0, z], [lerp(x0, x1, t1), baseY - sag1, z], .026, .026, T.straw, T.straw, 5);
        }
      }
    }
    const leftPosts = [-12.0, -9.2, -6.4, -3.5, brX - 1.72];
    const rightPosts = [brX + 1.72, 5.8, 8.8, 11.8];
    for (const posts of [leftPosts, rightPosts]) {
      for (let i = 0; i < posts.length; i++) {
        const x = posts[i];
        if (Math.abs(x - brX) > 2.0) {
          addBox([x, .70, 5.74], [.18, .88, .18], T.darkWood);
          addBox([x, 1.17, 5.74], [.24, .08, .24], T.wood);
        }
        if (i < posts.length - 1) addRopeRail(posts[i], posts[i + 1], 5.74);
      }
    }

    // 栈道道具（左油灯 + 小木凳 + 编织竹篮 + 垂钓竹竿与红白浮漂 + 滨水木灯柱 + 晒茶竹簸箕）
    const olX = px(22), olZ = 7.35;
    rod([olX, .28, olZ], [olX, .36, olZ], .22, .20, T.slate, T.slate, 10);
    rod([olX, .36, olZ], [olX, .72, olZ], .15, .14, T.lantern, T.lantern, 10, 5);
    rod([olX, .72, olZ], [olX, .84, olZ], .23, .10, T.slate, T.slate, 10);
    // 小木凳（斜撑四腿）
    const stX = px(40), stZ = 7.65;
    addBox([stX, .72, stZ], [.92, .10, .62], T.wood);
    for (const ox of [-.34, .34]) for (const oz of [-.20, .20]) {
      rod([stX + ox * 1.12, .28, stZ + oz * 1.12], [stX + ox, .70, stZ + oz], .042, .048, T.darkWood, T.darkWood, 6);
    }
    rod([stX - .34, .46, stZ], [stX + .34, .46, stZ], .030, .030, T.darkWood, T.darkWood, 6);
    // 编织竹篮
    const bkX = px(60), bkZ = 7.55;
    rod([bkX, .28, bkZ], [bkX, .82, bkZ], .32, .40, T.straw, T.darkWood, 12);
    rod([bkX, .80, bkZ], [bkX, .86, bkZ], .42, .42, T.wood, T.darkWood, 12);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI;
      rod([bkX + Math.cos(a0) * .38, .84 + Math.sin(a0) * .36, bkZ],
        [bkX + Math.cos(a1) * .38, .84 + Math.sin(a1) * .36, bkZ], .026, .026, T.wood, T.wood, 5);
    }
    // 倚靠栏杆的钓鱼竹竿 + 细鱼线 + 水面红白浮漂
    const rdX = px(138), rdZ = 6.20;
    rod([rdX + .35, .28, rdZ + .45], [rdX - .95, 2.08, rdZ - 2.05], .045, .016, T.straw, T.straw, 6);
    rod([rdX - .95, 2.08, rdZ - 2.05], [rdX - .95, -.12, rdZ - 2.05], .009, .009, T.plaster, T.plaster, 4);
    addSceneSphere(rdX - .95, -.08, rdZ - 2.05, .075, .10, .075, 5, 8, T.roof);
    // 滨水木灯柱（带挑檐木顶与发光灯笼窗）
    const lnX = px(218), lnZ = 5.85;
    addBox([lnX, 1.12, lnZ], [.22, 1.72, .22], T.darkWood);
    addBox([lnX, 2.18, lnZ], [.56, .62, .56], T.lantern, { tag: 5, stretch: true });
    for (const ox of [-.28, .28]) for (const oz of [-.28, .28]) {
      addBox([lnX + ox, 2.18, lnZ + oz], [.06, .66, .06], T.darkWood);
    }
    addBox([lnX, 2.54, lnZ], [.84, .12, .84], T.darkWood);
    addSceneCone(lnX, 2.60, lnZ, .62, .62, .28, 4, T.darkWood);
    // 右前竹编晒茶簸箕 + 翠绿新茶堆
    const trX = px(292), trZ = 8.20;
    addBox([trX, .32, trZ], [1.68, .08, 1.06], T.straw);
    for (const s of sides) {
      addBox([trX, .38, trZ + s * .51], [1.72, .10, .07], T.wood);
      addBox([trX + s * .83, .38, trZ], [.07, .10, 1.08], T.wood);
    }
    for (const [ox, oz, rx, ry, rz, tile] of [
      [-.36, -.10, .38, .12, .28, T.leaf], [.12, .08, .44, .14, .32, T.newLeaf],
      [.48, -.14, .30, .10, .24, T.deepLeaf], [-.06, -.20, .32, .11, .22, T.leaf],
    ]) addSceneSphere(trX + ox, .38, trZ + oz, rx, ry, rz, 5, 8, tile);

    /* 3. 水边垂柳、夏蝉与香蒲 */
    const wlX = px(58), wlZ = 2.95;
    // 抓地粗根与弯曲斜倚老干
    for (const [rx, rz] of [[-1.35, .45], [-1.15, -.70], [.20, .85], [.35, -.65]]) {
      rod([wlX + rx, .02, wlZ + rz], [wlX - .55, .62, wlZ], .18, .32, T.darkWood, T.darkWood, 7);
    }
    rod([wlX - .55, .18, wlZ], [wlX - .12, 1.95, wlZ], .50, .38, T.darkWood, T.darkWood, 10);
    rod([wlX - .12, 1.90, wlZ], [wlX + .45, 3.65, wlZ - .06], .38, .28, T.darkWood, T.darkWood, 10);
    // Each bough fans out into continuous, arching sprays; no solid canopy.
    const fork = [wlX+.38,3.45,wlZ-.04];
    const boughs = [[-2.04,4.61,.28],[2.37,4.86,.14],[.32,5.16,1.26],
      [-1.24,5.11,-1.03],[1.52,5.16,-1.14],[.38,6.18,-.08],[-.83,5.66,.28],[1.29,5.54,.42]];
    boughs.forEach(([x,y,z],i)=>{
      const base=[wlX+x,y,wlZ+z], elbow=mix3(fork,base,.58);
      elbow[1]+=.19;
      rod(fork,elbow,.18,.118,T.darkWood,T.darkWood,8);
      rod(elbow,base,.119,.045,T.darkWood,T.darkWood,7);
      for (let j=0;j<19;j++) {
        const seed=i*19+j, a=seed*2.39996, dx=Math.cos(a), dz=Math.sin(a);
        const width=1.19+.38*Math.sin(seed*1.57), height=.70+.37*Math.sin(seed*4.15);
        const bottom=Math.max(.55,y-3.87+1.04*Math.sin(seed*1.69)+.57*Math.cos(a));
        const point = t => {
          const s=Math.min(t/.35,1), down=Math.max(0,(t-.35)/.65);
          const reach=width*(Math.sin(s*1.57)+.19*Math.sin(down*2.77));
          return [base[0]+dx*reach+.095*Math.sin(t*6+seed)*t,
            y+height*s*(2-s)-(y+height-bottom)*down*(.44+.56*down),
            base[2]+dz*reach*.91+.08*t*Math.sin(8*t+a)];
        };
        const pivot=base;
        for (let k=0;k<11;k++) {
          const p=point(k/11), q=point((k+1)/11);
          const side=[p[0]+.039,p[1]+.028,p[2]-.024];
          foliageFace(p,side,q,T.willowLeaf,23,pivot);
          foliageFace(side,[q[0]+.039,q[1]+.028,q[2]-.024],q,T.willowLeaf,23,pivot);
          for (const s of sides) {
            const root=point((k+.44+s*.21)/11), l=.42+.10*Math.cos(k*1.74+seed);
            const spread=.21+.19*Math.max(0,1-k/5);
            const vx=dx*spread-s*dz*.19, vz=dz*spread+s*dx*.19;
            const tip=[root[0]+vx,root[1]-l,root[2]+vz];
            const mid=[root[0]+vx*.73+s*.077,root[1]-.105,root[2]+vz*.68+.065];
            foliageFace(root,mid,tip,T.willowLeaf,23,pivot);
          }
        }
      }
    });
    // 柳树干上 2 只夏蝉（圆润深棕蝉身 + 浅米折翼，part: 9 轻颤鸣叫！）
    for (const [cx0, cy0] of [[wlX - .14, 2.08], [wlX - .54, 1.18]]) {
      const cp = [cx0, cy0, wlZ + .44];
      addSceneSphere(cx0, cy0, wlZ + .43, .11, .17, .09, 5, 8, T.darkWood, 0, 9, cp);
      addBox([cx0 + .07, cy0 - .04, wlZ + .49], [.13, .26, .04], T.plaster, { rot: [0, 0, -.12], part: 9, pivot: cp });
      addBox([cx0 - .07, cy0 - .04, wlZ + .49], [.13, .26, .04], T.plaster, { rot: [0, 0, -.34], part: 9, pivot: cp });
    }
    // 柳畔水边香蒲芦苇（纤细弧形青茎 + 棕色绒毛香蒲棒 + 窄叶）
    for (const [cx0, cz0, ch] of [[-5.1, 3.6, 1.45], [-4.6, 4.1, 1.32], [-4.1, 3.8, 1.52], [-3.6, 4.2, 1.25], [-5.4, 2.8, 1.38]]) {
      rod([cx0, -.14, cz0], [cx0 + .06, ch, cz0], .032, .022, T.leaf, T.leaf, 5);
      rod([cx0 + .04, ch - .42, cz0], [cx0 + .055, ch - .08, cz0], .068, .064, T.darkWood, T.darkWood, 7);
      rod([cx0, -.14, cz0], [cx0 - .22, ch * .68, cz0 + .12], .028, .012, T.newLeaf, T.newLeaf, 4);
    }

    /* 4. 圆形翡翠荷叶 + 精雕多层粉荷与花苞 + 荷叶小青蛙 + 停泊尖头木舟 + 真圆双圈大木水车与高架引水渠 */
    function addPondLotus(lx, lz, bud = false) {
      rod([lx, -.14, lz], [lx, .42, lz], .032, .026, T.leaf, T.leaf, 6);
      if (bud) {
        addSceneSphere(lx, .52, lz, .13, .20, .13, 6, 8, T.pondLotus);
        addSceneCone(lx, .64, lz, .10, .10, .18, 7, T.pondLotus);
        return;
      }
      // 杯状内瓣和外翻的尖瓣围绕莲蓬展开。
      for (let i=0;i<14;i++) {
        const a=i*2.4, len=i<8?.48:.31, h=i<8?.17:.32;
        const p=(d,y,w)=>[lx+Math.cos(a)*d-Math.sin(a)*w,.36+y,lz+Math.sin(a)*d+Math.cos(a)*w];
        const base=p(.025,0,0), tip=p(len,h,0), mid=p(len*.59,.05,0);
        for (const s of sides) {
          const rim=p(len*.51,h*.57,.112*s);
          for (const v of [tip,base]) {
            pushSceneTri(v,mid,rim,T.pondLotus,0,null);
            pushSceneTri(v,rim,mid,T.pondLotus,0,null);
          }
        }
      }
      addSceneSphere(lx,.536,lz,.12,.096,.12,5,8,T.brass);
    }
    for (const [lx, lz, r, mode] of [
      [-4.2,  1.4, .68, 1], [-2.9,  3.5, .62, 0], [-1.4, -.8, .72, 1], [-1.9,  2.9, .54, 2],
      [-3.5, -1.6, .58, 0], [-1.0, -3.2, .56, 2], [ 4.2, 2.2, .68, 1], [ 5.4, -.6, .60, 2],
      [ 6.6,  2.7, .70, 0], [ 9.8,  2.3, .66, 1], [ 4.6, -2.8, .58, 0], [ 6.8, -2.2, .54, 1],
      [-5.2, -.2, .52, 2],  [10.8, -.4, .56, 0],
    ]) {
      const center=[lx,-.087,lz];
      const rim = i => {
        const a=lx+lz+i*6.01/18;
        return [lx+r*Math.cos(a),-.046+.031*Math.sin(4*a),lz+.94*r*Math.sin(a)];
      };
      for (let i=0;i<18;i++) pushSceneTri(center,rim(i+1),rim(i),T.lilyPad,0,null);
      if (mode === 1) addPondLotus(lx, lz, false);
      else if (mode === 2) addPondLotus(lx, lz, true);
    }
    // 荷叶上 2 只圆润大眼小青蛙（part: 9 活泼微跳）
    for (const [fx, fz] of [[-1.12, -.52], [5.65, .75]]) {
      const fp = [fx, -.08, fz];
      addSceneDome(fx, -.13, fz, .56, .52, .034, 12, T.lilyPad);
      addSceneSphere(fx, .02, fz, .18, .14, .20, 6, 8, T.newLeaf, 0, 9, fp);
      for (const s of sides) {
        addSceneSphere(fx + s * .09, .14, fz + .09, .055, .055, .055, 5, 7, T.plaster, 0, 9, fp);
        addSceneSphere(fx + s * .09, .15, fz + .13, .028, .028, .028, 4, 6, T.iron, 0, 9, fp);
      }
    }

    // 停泊于右前水面的尖头小木舟（船舱凹槽 + 双座板 + 船桨 + 缆绳，part: 2 随波轻浮！）
    const btX = px(262), btZ = 3.85, btP = [btX, -.04, btZ];
    addBox([btX, -.05, btZ], [1.95, .14, .96], T.darkWood, { part: 2, pivot: btP });
    for (const s of sides) {
      addBox([btX, .10, btZ + s * .44], [2.05, .24, .10], T.wood, { part: 2, pivot: btP });
      addBox([btX + s * 1.16, .08, btZ + .22], [.62, .24, .10], T.wood, { rot: [0, s * -.58, 0], part: 2, pivot: btP });
      addBox([btX + s * 1.16, .08, btZ - .22], [.62, .24, .10], T.wood, { rot: [0, s *  .58, 0], part: 2, pivot: btP });
      addBox([btX + s * 1.06, -.04, btZ], [.54, .12, .56], T.darkWood, { part: 2, pivot: btP });
    }
    for (const ox of [-.42, .42]) addBox([btX + ox, .14, btZ], [.26, .07, .86], T.wood, { part: 2, pivot: btP });
    rod([btX - .78, .20, btZ - .15], [btX + .86, .22, btZ + .22], .032, .028, T.straw, T.straw, 6, 0, 2, btP);
    addBox([btX + .96, .22, btZ + .26], [.42, .05, .14], T.wood, { rot: [0, -.22, 0], part: 2, pivot: btP });

    // 标志性真圆双圈大木水车（part: 11 连续平滑旋转！）+ 高架木引水渠通往金色稻田
    const whX = px(274), whZ = .55, whY = 2.15, whR = 1.72, whPiv = [whX, whY, whZ];
    // 稳固 A 字重木支架 + 水底垫梁 + 主轴
    for (const sz of [-.66, .66]) {
      addBox([whX, -.08, whZ + sz], [2.55, .20, .24], T.darkWood);
      rod([whX - 1.05, 0, whZ + sz], [whX, whY + .06, whZ + sz], .12, .10, T.darkWood, T.darkWood, 8);
      rod([whX + 1.05, 0, whZ + sz], [whX, whY + .06, whZ + sz], .12, .10, T.darkWood, T.darkWood, 8);
      rod([whX - .62, .85, whZ + sz], [whX + .62, .85, whZ + sz], .08, .08, T.darkWood, T.darkWood, 6);
    }
    rod([whX, whY, whZ - .84], [whX, whY, whZ + .84], .18, .18, T.darkWood, T.iron, 10);
    // 16 边形双圈真圆木轮毂 + 8 根径向辐条 + 12 块舀水斜木斗（全部随 part: 11 同步旋转！）
    const wSegs = 16;
    const wPt = (i, r, dz) => {
      const a = (i / wSegs) * Math.PI * 2;
      return [whX + Math.cos(a) * r, whY + Math.sin(a) * r, whZ + dz];
    };
    for (let i = 0; i < wSegs; i++) {
      for (const dz of [-.34, .34]) {
        rod(wPt(i, whR, dz), wPt(i + 1, whR, dz), .075, .075, T.waterWheel, T.waterWheel, 6, 0, 11, whPiv);
        rod(wPt(i, whR * .72, dz), wPt(i + 1, whR * .72, dz), .046, .046, T.darkWood, T.darkWood, 6, 0, 11, whPiv);
      }
      if (i % 2 === 0) {
        for (const dz of [-.28, .28]) {
          rod([whX, whY, whZ + dz], wPt(i, whR, dz), .055, .052, T.waterWheel, T.waterWheel, 6, 0, 11, whPiv);
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addBox([whX + Math.cos(a) * (whR - .08), whY + Math.sin(a) * (whR - .08), whZ], [.24, .54, .74],
        T.waterWheel, { rot: [0, 0, a + .18], part: 11, pivot: whPiv });
    }
    // 高架木引水渠（接水斗 + 缓倾水槽 + 渠道活水 tag: 18 + 三座木支架 + 稻田出水瀑与涟漪池）
    const chX = whX + .58;
    addBox([chX, 3.66, whZ], [1.08, .24, .92], T.wood);
    addBox([chX, 3.76, whZ], [.86, .10, .70], T.pondWater, { tag: 18 });
    addBox([chX, 2.55, -2.90], [.56, .14, 7.20], T.wood, { rot: [-.30, 0, 0] });
    for (const s of sides) {
      addBox([chX + s * .26, 2.68, -2.90], [.09, .26, 7.20], T.darkWood, { rot: [-.30, 0, 0] });
    }
    addBox([chX, 2.66, -2.90], [.40, .08, 7.10], T.pondWater, { rot: [-.30, 0, 0], tag: 18 });
    for (const [tz, th] of [[-.8, 3.15], [-3.2, 2.40], [-5.4, 1.70]]) {
      rod([chX - .30, -.16, tz], [chX - .22, th, tz], .075, .065, T.darkWood, T.darkWood, 6);
      rod([chX + .30, -.16, tz], [chX + .22, th, tz], .075, .065, T.darkWood, T.darkWood, 6);
      addBox([chX, th - .14, tz], [.66, .12, .16], T.darkWood);
    }
    rod([chX, 1.48, -6.28], [chX, .54, -6.28], .12, .16, T.pondWater, T.pondWater, 8, 18);
    addSceneDome(chX, .56, -6.30, .74, .58, .04, 14, T.pondWater, 17);

    /* 5. 麦田远岸：红瓦白墙乡村小屋（真坡屋顶+晾衣绳）+ 戴草帽稻草人与蓝雀 + 远林与层叠青翠夏山 */
    const fhX = px(216), fhZ = -10.35;
    addBox([fhX, .16, fhZ], [3.34, .32, 2.50], T.stone);
    addBox([fhX, 1.18, fhZ], [3.10, 1.74, 2.30], T.plaster);
    for (const sx of [-1.52, 1.52]) for (const sz of [-1.12, 1.12]) {
      addBox([fhX + sx, 1.18, fhZ + sz], [.16, 1.76, .16], T.darkWood);
    }
    tiledRoof(fhX, 2.86, fhZ, 3.74, 1.48, .88, 5, 9, false);
    // 烟囱与轻烟
    addBox([fhX + .22, 3.18, fhZ - .28], [.42, .88, .42], T.stone);
    addBox([fhX + .22, 3.64, fhZ - .28], [.50, .10, .50], T.paleStone);
    addSceneSphere(fhX + .24, 3.92, fhZ - .28, .18, .16, .18, 5, 7, T.smoke, 7, 6, [fhX + .22, 3.68, fhZ - .28]);
    // 正门与夜间暖窗
    addBox([fhX - .05, .80, fhZ + 1.17], [.62, 1.00, .10], T.darkWood);
    addBox([fhX - .05, .78, fhZ + 1.20], [.48, .90, .06], T.door, { stretch: true });
    for (const wx of [-.92, .84]) {
      addBox([fhX + wx, 1.24, fhZ + 1.17], [.62, .62, .08], T.darkWood);
      addBox([fhX + wx, 1.24, fhZ + 1.20], [.48, .48, .06], T.win, { stretch: true, tag: 4 });
    }
    // 农舍右侧晾衣绳与迎风轻摆的衣裳（1:1 复刻 pond.webp！）
    const lyX0 = fhX + 1.95, lyX1 = fhX + 3.45, lyZ = fhZ + .55;
    rod([lyX0, 0, lyZ], [lyX0, 1.52, lyZ], .055, .048, T.darkWood, T.darkWood, 6);
    rod([lyX1, 0, lyZ], [lyX1, 1.48, lyZ], .055, .048, T.darkWood, T.darkWood, 6);
    rod([lyX0, 1.42, lyZ], [lyX1, 1.38, lyZ], .016, .016, T.plaster, T.plaster, 4);
    for (const [t, cw, ch, col] of [[.28, .34, .46, T.roof], [.55, .36, .42, T.plaster], [.80, .30, .38, T.blueTile]]) {
      const gx = lerp(lyX0, lyX1, t);
      addBox([gx, 1.16, lyZ], [cw, ch, .05], col, { part: 8, pivot: [gx, 1.40, lyZ] });
    }

    // 田边立体稻草人（竹木十字架 + 补丁蓝衣 + 红领巾 + 圆锥草帽 + 右臂蓝雀 part: 9！）
    const scX = px(276), scZ = -8.05;
    rod([scX, .10, scZ], [scX, 2.38, scZ], .085, .072, T.darkWood, T.darkWood, 8);
    rod([scX - 1.08, 1.58, scZ], [scX + 1.08, 1.58, scZ], .065, .065, T.darkWood, T.darkWood, 8);
    addBox([scX, 1.52, scZ], [.76, .88, .44], [T.shutter, T.shutter, T.shutter, T.shutter, T.scarecrow, T.shutter], { stretch: true });
    for (const s of sides) {
      rod([scX + s * .38, 1.58, scZ], [scX + s * .88, 1.58, scZ], .13, .10, T.shutter, T.straw, 8);
      addSceneSphere(scX + s * .94, 1.58, scZ, .10, .09, .09, 4, 6, T.straw);
    }
    addBox([scX, 1.98, scZ], [.46, .14, .42], T.roof); // 红领巾
    addBox([scX, 2.26, scZ], [.54, .46, .46], T.plaster); // 稻草头
    for (const s of sides) addSceneSphere(scX + s * .11, 2.30, scZ + .24, .042, .042, .035, 4, 6, T.iron);
    // 宽檐圆锥草帽
    rod([scX, 2.48, scZ], [scX, 2.54, scZ], .68, .64, T.straw, T.straw, 14);
    addSceneCone(scX, 2.52, scZ, .36, .36, .44, 12, T.straw);
    // 停在稻草人右臂上的小蓝雀（part: 9 欢快蹦跳！）
    const bdX = scX + .90, bdY = 1.76, bdP = [bdX, 1.66, scZ];
    addSceneSphere(bdX, bdY, scZ, .16, .13, .14, 6, 8, T.birdBlue, 0, 9, bdP);
    addSceneSphere(bdX - .10, bdY + .08, scZ + .05, .10, .10, .10, 5, 8, T.birdBlue, 0, 9, bdP);
    rod([bdX - .16, bdY + .08, scZ + .06], [bdX - .27, bdY + .07, scZ + .09], .038, .008, T.brass, T.brass, 5, 0, 9, bdP);

    // 远岸葱郁自然林带（高低错落、深浅交织的多层树丛，告别等距排球）+ 层叠青翠夏日群山
    for (const [tx, tz, rx, ry, rz, tile] of [
      [-11.8, -11.4, 1.35, 1.05, 1.05, T.deepLeaf], [-10.4, -10.8, 1.05, .74, .88, T.leaf],
      [ -8.9, -11.7, 1.65, 1.38, 1.22, T.deepLeaf], [ -7.4, -10.9, 1.15, .82, .95, T.newLeaf],
      [ -5.8, -11.5, 1.48, 1.18, 1.10, T.leaf],     [ -4.1, -11.9, 1.75, 1.48, 1.25, T.deepLeaf],
      [ -2.4, -10.9, 1.18, .78, .92, T.newLeaf],    [ -0.8, -11.6, 1.52, 1.22, 1.15, T.leaf],
      [  0.9, -11.1, 1.12, .80, .90, T.deepLeaf],   [  7.3, -11.5, 1.28, .96, 1.02, T.deepLeaf],
      [  9.1, -11.9, 1.58, 1.32, 1.18, T.leaf],     [ 11.2, -11.1, 1.42, 1.02, 1.08, T.deepLeaf],
      [ 10.3, -10.6, .92, .62, .80, T.newLeaf],
    ]) {
      addSceneSphere(tx, ry * .56, tz, rx, ry, rz, 6, 9, tile, 2);
    }
    for (const [tx, tz, th] of [[-8.9, -11.6, 1.2], [-4.1, -11.8, 1.3], [9.1, -11.8, 1.1]]) {
      rod([tx, 0, tz], [tx, th, tz], .14, .10, T.darkWood, T.darkWood, 6);
    }
    for (const [x,r,h] of [[-9.1,3.86,2.14],[-6,4.46,2.87],[-2,4.86,3.56],
      [1.85,4.26,2.56],[6.62,4.39,2.97],[10.1,2.86,2.35]]) {
      addSceneDome(x,0,-13.19,r,1.78,h,16,T.mtnFar,9);
    }
  }

  /* ==================== 11. 按 2D 原画 1:1 搭建 26×26 列车车厢剖面箱庭 (TRAIN) ==================== */
  function buildTrainSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], bikeTeal: [5,4], lhWhite: [10,5], plinthSide: [2,3],
      trainWall: [0,9], trainFloor: [1,9], trainSeat: [2,9], vendingFront: [3,9],
      trainDoor: [4,9], suitcaseRed: [5,9], trainLight: [6,9], routeMap: [7,9],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    /* 1. 三层车厢展台底座 + 严格区分车厢室内过道地板（X ∈ [-13.0, +11.80], Z ∈ [-8.20, +11.0]）与窗外飞驰田野 */
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.slate);
    // 室内防滑深青蓝车厢地板（严密收于后壁 Z = -8.20 与右端壁 X = +11.80 内）
    addBox([-.60, -.09, 1.40], [24.80, .18, 19.20],
      [T.slate, T.slate, T.trainFloor, T.darkWood, T.slate, T.slate]);
    // 窗外草坡与右侧路基碎石带（彻底避免室内地板外泄）
    addBox([0, -.09, -11.60], [BOARD_SIZE, .18, 6.80],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);
    addBox([12.40, -.09, 1.40], [1.20, .18, 19.20],
      [T.dirt, T.dirt, T.stone, T.darkWood, T.dirt, T.dirt]);
    // 窗外立体田园风光（青山远景 + 无缝飞驰滚动的圆冠绿树、木电线杆与红顶村舍！）
    addSceneRidgeHill(-7.5, 4.4, -14.0, 5.5, 5.5, 2.2, T.mtnFar, 9, -11.8);
    addSceneRidgeHill( 0.5, 5.1, -14.1, 6.0, 6.0, 2.2, T.mtnFar, 9, -11.8);
    addSceneRidgeHill( 8.2, 4.2, -13.9, 5.5, 5.5, 2.2, T.mtnMid, 10, -11.8);
    for (const [tx0, tz0, s] of [
      [-10.8,-10.9,.95],[-7.4,-11.4,.88],[-4.4,-10.8,1.08],[-0.8,-10.6,.95],
      [  2.8,-11.2,1.04],[ 6.8,-10.8,.92],[10.4,-11.3,1.00],
    ]) {
      const piv = [tx0, 0, tz0];
      rod([tx0, .02, tz0], [tx0, 2.25 * s, tz0], .18 * s, .11 * s, T.darkWood, T.darkWood, 7, 19, 19, piv);
      addSceneSphere(tx0, 2.65 * s, tz0, 1.05 * s, .82 * s, .96 * s, 6, 9, T.leaf, 19, 19, piv);
      addSceneSphere(tx0 + .42 * s, 3.05 * s, tz0 - .12, .74 * s, .60 * s, .70 * s, 5, 8, T.newLeaf, 19, 19, piv);
    }
    for (const px of [-9.20, -0.60, 8.00]) {
      const piv = [px, 0, -10.05];
      rod([px, 0, -10.05], [px, 6.25, -10.05], .13, .09, T.darkWood, T.darkWood, 7, 19, 19, piv);
      addBox([px, 5.45, -10.05], [1.55, .13, .13], T.darkWood, { part: 19, pivot: piv, tag: 19 });
      addBox([px, 4.95, -10.05], [1.25, .11, .11], T.darkWood, { part: 19, pivot: piv, tag: 19 });
      for (const ox of [-.62, -.22, .22, .62]) {
        rod([px + ox, 5.52, -10.05], [px + ox, 5.66, -10.05], .04, .035, T.plaster, T.plaster, 5, 19, 19, piv);
      }
    }
    for (const y of [5.48,4.98]) addBox([-.60, y, -10.05], [22.0, .04, .04], T.iron);
    for (const [hx, hz, hw] of [[5.20, -11.65, 2.40], [-6.20, -11.85, 2.10]]) {
      const piv = [hx, 0, hz];
      addBox([hx, .98, hz], [hw, 1.45, 1.65], T.plaster, { part: 19, pivot: piv, tag: 19 });
      addBox([hx, 1.92, hz], [hw + .36, .52, 1.92], T.roof, { part: 19, pivot: piv, tag: 19 });
      addBox([hx, 2.30, hz], [hw * .68, .34, 1.32], T.roof, { part: 19, pivot: piv, tag: 19 });
      addBox([hx, 1.02, hz + .85], [.48, .50, .06], T.win, { part: 19, pivot: piv, tag: 19 });
    }

    /* 2. L 型剖面列车车厢壁（三扇全景大车窗 + 延伸至最右前角 Z = +10.72 的完整右端壁） */
    const wallZ = -8.20, wallH = 8.40;
    addBox([-0.60, 1.60, wallZ], [24.8, 3.20, .56], T.trainWall);
    addBox([-0.60, 7.50, wallZ], [24.8, 1.80, .56], T.trainWall);
    addBox([-11.70, 4.90, wallZ], [2.60, 3.40, .56], T.trainWall);
    addBox([-3.90,  4.90, wallZ], [1.00, 3.40, .56], T.trainWall);
    addBox([ 2.70,  4.90, wallZ], [1.00, 3.40, .56], T.trainWall);
    addBox([ 9.55,  4.90, wallZ], [5.10, 3.40, .56], T.trainWall);
    // 右侧完整剖面墙（一直延伸至最右前角 +10.72！）
    addBox([11.80, wallH * .5, 1.26], [.58, wallH, 18.92], T.trainWall);
    addBox([-0.60, wallH + .14, wallZ], [25.2, .26, .74], T.slate);
    addBox([11.80, wallH + .14, 1.26], [.74, .26, 19.16], T.slate);
    // 右侧车厢滑动端门 + 嵌入式门窗 + 暖黄 LED 到站显示屏 + 绿色安全出口灯
    addBox([11.42, 3.20, -4.40], [.22, 6.20, 3.50],
      [T.trainDoor, T.trainDoor, T.metal, T.metal, T.metal, T.metal], { stretch: true });
    addBox([11.34, 4.40, -4.40], [.14, 2.20, 1.65], T.slate);
    addBox([11.36, 6.45, -4.40], [.28, .22, 3.80], T.metal);
    addBox([11.36, 7.18, -4.40], [.22, .68, 2.90], T.iron);
    addBox([11.22, 7.18, -4.40], [.08, .38, 2.48], T.lantern, { tag: 5, stretch: true });
    addBox([11.36, 6.55, 2.40], [.16, .48, 1.35], T.shutter); // 绿色安全指示牌
    addBox([11.44, 3.80, 5.80], [.12, 2.20, 3.60], T.metal);   // 右前侧壁简洁检修装饰面板
    addBox([11.40, 3.80, 5.80], [.06, 1.88, 3.28], T.trainWall);
    // 搪瓷腰线、端门压条、窗上通风格栅与右壁线路图。
    for (const [y,h,tile] of [[.18,.36,T.slate],[2.98,.086,T.shutter],[7.89,.128,T.metal]]) {
      addBox([-.64,y,wallZ+.29],[24.48,h,.09],tile);
      addBox([11.47,y,1.27],[.13,h,18.74],tile);
    }
    for (const z of [-6.21,-2.59]) addBox([11.29,3.16,z],[.17,6.30,.13],T.metal);
    addBox([11.255,4.40,-4.40],[.06,1.93,1.43],T.interior);
    for (const z of [-4.68,-4.38]) addBox([11.21,4.40,z],[.027,1.79,.052],T.slate,{rot:[-.24,0,0]});
    rod([11.15,2.18,-3.16],[11.15,3.14,-3.16],.061,.061,T.metal);
    for (const s of sides) {
      addBox([11.351,3.88+s*.26,5.8],[.045,.078,2.90],s<0?T.shutter:T.roof);
      for (let j=-3;j<=3;j++) {
        const z=5.8+j*.411;
        rod([11.34,3.88+s*.26,z],[11.30,3.88+s*.26,z],.075,.075,T.slate,T.plaster,9);
        addBox([11.348,3.88+s*.51,z],[.047,.069,.22],T.slate);
      }
    }
    for (let i=0;i<7;i++) addBox([11.39,6.31+i*.118,.02],[.16,.048,2.68],T.slate);

    // 三扇车窗胡桃木窗台 + 铝合金厚框 + 半卷浅米遮阳帘 + 窗台小咖啡杯与迷你盆栽
    for (const [wx0, wx1] of [[-10.4,-4.4],[-3.4,2.2],[3.2,7.0]]) {
      const mx = (wx0 + wx1) * .5, mw = wx1 - wx0;
      addBox([mx, 3.22, wallZ + .20], [mw + .32, .18, .76], T.wood);
      addBox([mx, 6.62, wallZ + .14], [mw + .32, .18, .66], T.metal);
      addBox([mx, 6.32, wallZ + .05], [mw - .10, .40, .08], T.plaster);
      addBox([wx0, 4.90, wallZ + .14], [.18, 3.45, .66], T.metal);
      addBox([wx1, 4.90, wallZ + .14], [.18, 3.45, .66], T.metal);
      addBox([mx, 3.36, wallZ + .14], [.64, .08, .12], T.metal); // 窗框拉扣
      for (const s of sides) {
        const x=mx+s*(mw/2-.138);
        addBox([x,4.83,wallZ+.36],[.062,3.13,.067],T.slate);
        addBox([x,4.78,wallZ+.28],[.14,.062,.19],T.wood);
      }
      addBox([mx,4.78,wallZ+.19],[mw-.20,.084,.115],T.slate);
      addBox([mx,6.12,wallZ+.18],[mw-.16,.065,.093],T.wood);
    }
    // 窗台纸咖啡杯 + 右窗台红陶小盆栽
    rod([-4.85, 3.31, wallZ + .34], [-4.85, 3.74, wallZ + .34], .12, .15, T.plaster, T.darkWood, 10);
    rod([-4.85, 3.74, wallZ + .34], [-4.85, 3.80, wallZ + .34], .165, .165, T.darkWood, T.darkWood, 10);
    rod([ 6.42, 3.31, wallZ + .34], [ 6.42, 3.62, wallZ + .34], .13, .16, T.roof, T.darkWood, 8);
    addSceneSphere(6.42, 3.74, wallZ + .34, .18, .16, .18, 5, 7, T.leaf);

    // 镀铬扶手横杆 + 6 只精雕环形吊环拉手（皮带 + 8 边真环，随 part: 8 摇晃！）+ 3 根竖向镀铬立柱
    rod([-11.6, 6.85, wallZ + 1.08], [9.6, 6.85, wallZ + 1.08], .055, .055, T.metal, T.metal, 8);
    for (const hx of [-9.0, -5.8, -2.0, .8, 4.2, 6.0]) {
      const hp = [hx, 6.85, wallZ + 1.08];
      rod([hx, 6.82, wallZ + 1.08], [hx, 5.76, wallZ + 1.08], .032, .032, T.darkWood, T.darkWood, 6, 0, 8, hp);
      const rSegs = 8, rRad = .19, rY = 5.56;
      for (let i = 0; i < rSegs; i++) {
        const a0 = (i / rSegs) * Math.PI * 2, a1 = ((i + 1) / rSegs) * Math.PI * 2;
        rod([hx + Math.cos(a0) * rRad, rY + Math.sin(a0) * rRad, wallZ + 1.08],
            [hx + Math.cos(a1) * rRad, rY + Math.sin(a1) * rRad, wallZ + 1.08],
            .034, .034, i >= 5 ? T.plaster : T.bikeTeal, T.bikeTeal, 5, 0, 8, hp);
      }
    }
    for (const gx of [-7.395, -.535, 6.35]) {
      rod([gx, 0, wallZ + 2.54], [gx, 7.03, wallZ + 2.54], .061, .061, T.metal);
      rod([gx, 7.03, wallZ + 2.54],[gx, 7.03, wallZ + 1.32],.061,.061,T.metal);
      for (const y of [.1,1.37,6.97]) rod([gx,y-.066,wallZ+2.54],[gx,y+.066,wallZ+2.54],.105,.105,T.slate);
    }

    // 顶部双排暖白荧光灯带 + 镂空钢管行李架 + 复古皮箱与旅行包（含皮带扣与拱形提手）
    for (const x of [-5.86,4.16]) {
      addBox([x,8.51,wallZ+.82],[8.26,.17,1.18],T.metal);
      addBox([x,8.39,wallZ+1.27],[7.98,.16,.36],T.trainLight,{tag:5,stretch:true});
    }
    for (const rz of [.42, .80, 1.18, 1.54]) {
      rod([-11.6, 6.96, wallZ + rz], [9.6, 6.96, wallZ + rz], .038, .038, T.metal, T.metal, 6);
    }
    for (const bx of [-10.6, -5.8, -.8, 4.2, 9.2]) {
      addBox([bx, 6.96, wallZ + .95], [.10, .18, 1.38], T.slate);
      rod([bx, 6.62, wallZ + .34], [bx, 6.94, wallZ + 1.52], .036, .036, T.metal, T.metal, 5);
    }
    // 红皮复古手提箱 + 青蓝背包 + 米白旅行袋
    addBox([-8.40, 7.60, wallZ + .95], [2.42, 1.18, 1.04], T.suitcaseRed, { stretch: true });
    rod([-8.70, 8.26, wallZ + .95], [-8.10, 8.26, wallZ + .95], .055, .055, T.darkWood, T.darkWood, 6);
    for (const ox of [-.68, .68]) addBox([-8.40 + ox, 7.60, wallZ + 1.48], [.12, 1.16, .06], T.brass);
    addBox([-4.20, 7.48, wallZ + .95], [1.52, .94, .90], T.bikeTeal);
    addBox([-4.20, 7.48, wallZ + 1.41], [.18, .92, .06], T.brass);
    addBox([ 3.80, 7.54, wallZ + .95], [2.52, 1.02, .96], T.plaster);
    for (const ox of [-.56, .56]) addBox([3.80 + ox, 7.54, wallZ + 1.44], [.14, 1.00, .06], T.darkWood);
    rod([3.30, 8.12, wallZ + .95], [4.30, 8.12, wallZ + .95], .048, .048, T.darkWood, T.darkWood, 6);

    // 16 边圆形车厢挂钟（part: 15/16）+ 扬声器 + 线路图 + 立体红色饮料贩卖机（内含 3 层真实小饮料罐！）
    const tcX = 2.70, tcY = 5.45, tcZ = wallZ + .36;
    rod([tcX, tcY, tcZ], [tcX, tcY, tcZ + .12], .48, .48, T.slate, T.slate, 16);
    rod([tcX, tcY, tcZ + .10], [tcX, tcY, tcZ + .15], .40, .40, T.plaster, T.plaster, 16);
    addBox([tcX, tcY + .11, tcZ + .17], [.055, .22, .03], T.iron, { part: 15, pivot: [tcX, tcY, tcZ + .17] });
    addBox([tcX, tcY + .15, tcZ + .19], [.040, .30, .03], T.roof, { part: 16, pivot: [tcX, tcY, tcZ + .19] });
    addBox([8.95, 6.45, wallZ + .34], [1.55, .44, .12], T.slate); // 播音扬声器
    addBox([8.95, 5.20, wallZ + .34], [2.20, 1.75, .10],
      [T.metal, T.metal, T.metal, T.metal, T.routeMap, T.metal], { stretch: true });
    // 红色复古饮料自动贩卖机
    const vmX = 8.95, vmZ = wallZ + 1.08;
    addBox([vmX, .16, vmZ], [2.52, .32, 1.50], T.slate);
    addBox([vmX, 2.34, vmZ], [2.46, 4.10, 1.46],
      [T.roof, T.roof, T.roof, T.roof, T.vendingFront, T.roof], { stretch: true, tag: 14 });
    addBox([vmX - .26, 2.70, vmZ + .74], [1.46, 1.85, .08], T.lantern, { tag: 5, stretch: true });
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const col = [T.roof, T.bikeTeal, T.brass, T.plaster][(r + c) % 4];
        rod([vmX - .76 + c * .32, 1.98 + r * .58, vmZ + .79], [vmX - .76 + c * .32, 2.34 + r * .58, vmZ + .79],
          .085, .085, col, T.metal, 8);
      }
    }
    addBox([vmX, .72, vmZ + .76], [1.75, .44, .10], T.iron);

    // 由一组圆角截面收边，靠背后仰，坐垫前缘向下卷。
    function pad(x,y,z,w,h,d,tile,lean=0) {
      const center=[x,y,z], r=Math.min(.18,w*.24,h*.36);
      const ring=(depth,k)=>Array.from({length:16},(_,i)=>{
        const q=Math.floor(i/4), a=(q+i%4/3)*Math.PI*.5;
        const u=(q===0||q===3?1:-1)*(w/2-r)+Math.cos(a)*r*k;
        const v=(q<2?1:-1)*(h/2-r)+Math.sin(a)*r*k;
        return [x+u,y+v,z+depth-lean*v];
      });
      const back=ring(-d/2,.69), mid=ring(d*.19,1), face=ring(d/2,.64);
      band(back,mid,center,tile,0);
      band(mid,face,center,tile,0);
      for (let i=0;i<16;i++) {
        const j=(i+1)%16;
        pushSceneTri(face[i],face[j],[x,y,z+d*.54],tile,0,center);
        pushSceneTri(back[i],back[j],[x,y,z-d*.5],tile,0,center);
      }
    }
    for (const sx of [-8.79,-6.00,-1.93,.86,4.86]) {
      const z=wallZ+1.36;
      addBox([sx,.25,z],[2.48,.50,1.72],T.slate);
      addBox([sx,.49,z],[2.57,.07,1.90],T.metal);
      pad(sx,.81,z+.06,2.63,.59,1.98,T.trainSeat);
      pad(sx,1.97,z-.54,2.57,2.04,.50,T.trainSeat,.134);
      pad(sx,2.705,z-.365,1.88,.58,.14,T.plaster,.134);
      for (const s of sides) {
        const x=sx+s*1.275;
        rod([x,.88,z-.58],[x,1.39,z-.58],.048,.048,T.metal);
        rod([x,1.39,z-.58],[x,1.39,z+.83],.055,.055,T.metal);
        rod([x,1.39,z+.83],[x,.83,z+.83],.054,.054,T.metal);
        addBox([x,1.45,z+.13],[.145,.082,1.42],T.darkWood);
        rod([sx+s*1.09,1.22,z-.16],[sx+s*1.09,2.82,z-.38],.027,.027,T.shutter);
      }
      addBox([sx,.286,z+.877],[2.01,.16,.046],T.iron);
      for (let i=-7;i<=7;i++) addBox([sx+i*.127,.286,z+.906],[.035,.117,.025],T.metal);
    }
    // 座位旁手提袋与过道防滑金属导轨
    addBox([-10.55, .52, wallZ + 2.60], [.85, .96, .52], T.suitcaseRed, { rot: [0, .25, 0], stretch: true });
    addBox([5.04,1.45,wallZ+1.66],[.91,.68,.55],T.straw);
    for (const s of sides) {
      const z=wallZ+1.66+s*.22;
      rod([4.84,1.78,z],[4.84,1.99,z],.026,.026,T.darkWood);
      rod([5.24,1.78,z],[5.24,1.99,z],.026,.026,T.darkWood);
      rod([4.84,1.99,z],[5.24,1.99,z],.026,.026,T.darkWood);
    }
    for (const z of [-4.97,8.88]) {
      addBox([-.62,.012,z],[24.27,.024,.105],T.slate);
      addBox([-.62,.027,z],[24.27,.012,.035],T.brass);
    }
  }

  /* ==================== 12. 按 2D 原画 1:1 搭建 26×26 星际空间站轨道箱庭 (SPACE) ==================== */
  function buildSpaceSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0], lhWhite: [10,5],
      spaceWall: [8,9], spaceFloor: [9,9], spaceConsole: [10,9], spaceWindow: [11,9],
      earthSurface: [12,9], moonSurface: [13,9], spaceTank: [14,9], spacePlinth: [15,9],
      trainLight: [6,9],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    /* 1. 钛合金多层轨道甲板底座（舱内 Z ∈ [-8.0, +11.0]，舱外深空悬浮真球地球与环形山月球！） */
    addBox([0, -.82, 1.50], [BOARD_SIZE - .16, 1.08, 18.84], T.iron);
    addBox([0, -.24, 1.50], [BOARD_SIZE - .06, .14, 18.94], T.slate);
    addBox([0, -.09, 1.50], [BOARD_SIZE, .18, 19.00],
      [T.spacePlinth, T.spacePlinth, T.spaceFloor, T.slate, T.spacePlinth, T.spacePlinth]);
    for (let x = -5.4; x <= 5.4; x += 1.5) addBox([x, .022, 9.40], [.76, .036, .22], T.brass);
    for (const gx of [-3.2, 3.2]) addBox([gx, .018, .80], [.20, .032, 15.6], T.metal);

    /* 2. 舱外深空：自转 3D 蔚蓝地球（tag: 20）+ 精雕人造卫星 + 环形山月球（tag: 21） */
    const eX = -2.04, eY = 3.46, eZ = -10.16;
    addSceneSphere(eX, eY, eZ, 1.68, 1.68, 1.68, 30, 48, T.earthSurface, 20, 2, [eX, eY, eZ]);
    // Use annuli with depth in both the tile and point-cloud views.
    for(const [tag,inner,outer,roll,tilt] of [[43,1.91,3.55,-.26,.4],[44,1.91,2.06,1.372,.436]]){
      const point=(j,r)=>{
        const a=j*Math.PI/36,x=r*Math.cos(a),z=r*Math.sin(a);
        return [eX+x*Math.cos(roll)+z*Math.sin(tilt)*Math.sin(roll),
                eY+x*Math.sin(roll)-z*Math.sin(tilt)*Math.cos(roll),eZ+z*Math.cos(tilt)];
      };
      for(let j=0;j<72;j++){
        const a=point(j,inner),b=point(j,outer),c=point(j+1,outer),d=point(j+1,inner);
        for(const [x,y,z] of [[a,b,c],[a,c,d],[c,b,a],[d,c,a]])pushSceneTri(x,y,z,T.earthSurface,tag,null);
      }
    }
    const satX = .85, satY = 4.64, satZ = -9.12, satP = [satX, satY, satZ];
    rod([satX, satY - .22, satZ], [satX, satY + .22, satZ], .22, .22, T.plaster, T.brass, 8, 0, 2, satP);
    rod([satX, satY + .22, satZ], [satX, satY + .52, satZ], .035, .028, T.metal, T.metal, 6, 0, 2, satP);
    addSceneSphere(satX, satY + .55, satZ, .18, .06, .18, 5, 8, T.brass, 0, 2, satP);
    rod([satX - 1.15, satY, satZ], [satX + 1.15, satY, satZ], .032, .032, T.metal, T.metal, 6, 0, 2, satP);
    for (const s of sides) {
      addBox([satX + s * .74, satY, satZ], [.82, .36, .06], T.spaceConsole, { tag: 15, part: 2, pivot: satP });
    }
    const mX = 6.66, mY = 4.27, mZ = -9.48;
    addSceneSphere(mX, mY, mZ, .94, .94, .94, 20, 32, T.moonSurface, 21, 2, [mX, mY, mZ]);

    /* 3. L 型装甲太空舱壁（八角观测舷窗 + 延伸至最右前角 Z = +10.72 的完整右舱壁） */
    const wallZ = -8.00, wallH = 8.80;
    addBox([-9.80, wallH * .5, wallZ], [6.40, wallH, .68], T.spaceWall);
    addBox([-2.00, .90,        wallZ], [9.20, 1.80,  .68], T.spaceWall);
    addBox([-2.00, 8.00,       wallZ], [9.20, 1.60,  .68], T.spaceWall);
    addBox([ 3.40, wallH * .5, wallZ], [1.60, wallH, .68], T.spaceWall);
    addBox([ 6.20, 1.60,       wallZ], [4.00, 3.20,  .68], T.spaceWall);
    addBox([ 6.20, 7.80,       wallZ], [4.00, 2.00,  .68], T.spaceWall);
    addBox([10.10, wallH * .5, wallZ], [3.80, wallH, .68], T.spaceWall);
    // 右侧完整装甲舱壁（延伸至最右前角 +10.72！）
    addBox([11.80, wallH * .5, 1.36], [.64, wallH, 18.72], T.spaceWall);
    addBox([-.60, wallH + .14, wallZ], [25.2, .26, .84], T.slate);
    addBox([11.80, wallH + .14, 1.36], [.84, .26, 18.96], T.slate);
    // 装甲气闸舱门（双斜角重型门框 + 竖向闭锁杠 + 发光锁控屏）
    addBox([11.36, 3.30, -3.20], [.24, 5.70, 3.40], T.metal);
    addBox([11.22, 3.30, -3.20], [.14, 4.95, 2.75], T.spaceWall);
    rod([11.12, 1.65, -3.20], [11.12, 4.95, -3.20], .065, .065, T.iron, T.iron, 8);
    addBox([11.10, 3.55, -3.20], [.12, .68, 1.15], T.spaceConsole, { tag: 15, stretch: true });
    addBox([11.20, 6.40, -3.20], [.16, .24, .90], T.lantern, { tag: 5, stretch: true });
    // 右前侧壁补给柜与通风百叶
    addBox([11.38, 3.40, 4.40], [.22, 4.20, 3.20], T.metal);
    addBox([11.28, 3.40, 4.40], [.10, 3.60, 2.70], T.spaceWall);
    addBox([11.24, 5.95, 4.40], [.12, .45, 2.10], T.spaceConsole, { tag: 15, stretch: true });
    // 凹槽中的管线、柜门分缝和通风百叶。
    for (const y of [.28,7.82]) {
      addBox([-.68,y,wallZ+.4],[24.38,.23,.19],T.iron);
      addBox([11.38,y,1.38],[.21,.23,18.56],T.iron);
      addBox([-.68,y+.09,wallZ+.51],[24.38,.042,.026],T.blueTile);
      addBox([11.26,y+.09,1.38],[.03,.042,18.56],T.blueTile);
    }
    for (const z of [-6.64,.45,8.56]) {
      addBox([11.38,4.08,z],[.21,7.46,.37],T.metal);
      for (const y of [1.23,6.94]) addBox([11.26,y,z],[.12,.28,.42],T.slate);
    }
    for (let i=0;i<7;i++) addBox([11.21,2.14+i*.23,4.4],[.10,.109,2.11],T.iron);
    for (const x of [-9.62,-2.,6.2]) {
      addBox([x,7.51,-7.58],[2.36,.417,.17],T.iron);
      for (let j=-6;j<=6;j++) addBox([x+.165*j,7.51,-7.48],[.044,.306,.031],T.blueTile);
    }
    // 双舷窗重型八角倒角金属舷框（四边 + 四角 45° 斜切角铁）
    for (const [wx0, wx1, wy0, wy1, ch] of [[-6.6, 2.6, 1.8, 7.2, .82], [4.2, 8.2, 3.2, 6.8, .56]]) {
      const mx = (wx0 + wx1) * .5, mw = wx1 - wx0, my = (wy0 + wy1) * .5, mh = wy1 - wy0;
      addBox([mx, wy0, wallZ + .14], [mw + .55, .34, .92], T.metal);
      addBox([mx, wy1, wallZ + .14], [mw + .55, .34, .92], T.metal);
      addBox([wx0, my, wallZ + .14], [.34, mh + .55, .92], T.metal);
      addBox([wx1, my, wallZ + .14], [.34, mh + .55, .92], T.metal);
      for (const y of [wy0,wy1]) {
        addBox([mx,y,wallZ+.632],[mw-.22,.119,.075],T.blueTile);
        for (let i=1;i<8;i++) {
          const x = wx0+i*mw/8;
          rod([x,y,wallZ+.665],[x,y,wallZ+.702],.049,.041,T.iron,T.slate,6);
        }
      }
      for (const [cx0, cy0, rz] of [
        [wx0 + ch * .42, wy0 + ch * .42, -.785], [wx1 - ch * .42, wy0 + ch * .42,  .785],
        [wx0 + ch * .42, wy1 - ch * .42,  .785], [wx1 - ch * .42, wy1 - ch * .42, -.785],
      ]) addBox([cx0, cy0, wallZ + .14], [ch * 1.35, .28, .94], T.metal, { rot: [0, 0, rz] });
    }
    for (const lx of [-7.5, -1.8, 4.2, 9.2]) {
      addBox([lx, wallH - .14, wallZ + .65], [3.20, .14, .28], T.trainLight, { tag: 15, stretch: true });
    }

    /* 4. 空间站特色设备（圆柱高压氧罐 + 全息通讯台 + 关节机械臂 + 太空咖啡吧与圆凳 + 双全息主控台） */
    const tkX = -9.65, tkZ = wallZ + .92;
    rod([tkX, 2.20, tkZ], [tkX, 5.70, tkZ], .88, .88, T.metal, T.metal, 14);
    addSceneSphere(tkX, 5.70, tkZ, .88, .48, .88, 6, 12, T.metal);
    addSceneSphere(tkX, 2.20, tkZ, .88, .44, .88, 6, 12, T.metal);
    for (const by of [2.9, 4.9]) rod([tkX, by, tkZ], [tkX, by + .18, tkZ], .94, .94, T.slate, T.slate, 14);
    // 圆形压力表盘 + 双侧金属输氧管
    rod([tkX, 4.05, tkZ + .84], [tkX, 4.05, tkZ + .96], .42, .42, T.iron, T.plaster, 12);
    addBox([tkX, 4.18, tkZ + .98], [.06, .24, .04], T.roof);
    for (let i=-4;i<=4;i++) {
      const a=i*.54;
      addBox([tkX+.32*Math.sin(a),4.05+.32*Math.cos(a),tkZ+.97],[.032,.072,.019],T.iron,{rot:[0,0,-a]});
    }
    for (const s of sides) {
      rod([tkX+s*1.18,6.77,tkZ-.18],[tkX,6.77,tkZ-.18],.107,.107,T.slate);
      addBox([tkX+s*.89,1.86,tkZ-.11],[.68,.29,.56],T.metal);
    }
    rod([tkX,6.1,tkZ],[tkX,6.79,tkZ],.138,.138,T.slate);
    rod([tkX - 1.18, 1.80, wallZ + .74], [tkX - 1.18, 6.80, wallZ + .74], .11, .11, T.brass, T.brass, 8);
    rod([tkX + 1.18, 1.80, wallZ + .74], [tkX + 1.18, 6.80, wallZ + .74], .11, .11, T.metal, T.metal, 8);
    // 壁挂全息波形通讯屏
    addBox([4.60, 2.15, wallZ + .72], [3.30, 1.55, .72],
      [T.spaceWall, T.spaceWall, T.spaceWall, T.spaceWall, T.spaceConsole, T.spaceWall], { stretch: true, tag: 15 });
    // 双节关节机械臂（旋转底座 + 双段圆管液压臂 + 黄色肘节 + 双爪机械手 part: 8！）
    const armP = [10.35, 8.10, wallZ + .95];
    rod([10.35, 8.45, wallZ + .95], [10.35, 7.95, wallZ + .95], .36, .30, T.metal, T.metal, 10);
    rod([10.35, 8.05, wallZ + .95], [9.35, 6.55, wallZ + .95], .13, .11, T.metal, T.metal, 8, 0, 8, armP);
    addSceneSphere(9.35, 6.55, wallZ + .95, .18, .18, .18, 6, 8, T.brass, 0, 8, armP);
    rod([9.35, 6.55, wallZ + .95], [8.85, 5.45, wallZ + .95], .10, .08, T.plaster, T.metal, 8, 0, 8, armP);
    for (const s of sides) {
      rod([8.85 + s * .08, 5.45, wallZ + .95], [8.85 + s * .20, 5.12, wallZ + .95], .045, .035, T.spaceConsole, T.spaceConsole, 5, 15, 8, armP);
    }
    // 中央太空咖啡吧台 + 太空咖啡机（暖光取杯口 tag: 5 + 小咖啡杯）+ 双圆凳
    addBox([0.0, 1.35, 3.60], [5.80, .20, 1.22], T.metal);
    for (const bx of [-2.35, 2.35]) rod([bx, 0, 3.60], [bx, 1.28, 3.60], .18, .14, T.spaceWall, T.metal, 10);
    addBox([0.0, 2.22, 3.60], [1.72, 1.54, 1.22], T.spaceWall);
    addBox([0,2.1,4.23],[1.12,.97,.10],T.iron);
    addBox([0,1.65,4.38],[1.16,.09,.41],T.slate);
    addBox([0,2.56,4.38],[1.16,.11,.41],T.metal);
    rod([0,2.42,4.40],[0,2.54,4.40],.091,.148,T.brass);
    rod([0,1.69,4.4],[0,2.05,4.40],.158,.179,T.plaster,T.darkWood,12);
    for (let i=-1;i<=1;i++) addBox([i*.26,2.79,4.23],[.17,.069,.052],T.lantern,{tag:5});
    rod([1.45, 1.45, 3.65], [1.45, 1.84, 3.65], .14, .15, T.plaster, T.metal, 10);
    for (const sx of [-1.85, 1.85]) {
      rod([sx, 0, 4.85], [sx, .10, 4.85], .38, .32, T.metal, T.metal, 12);
      rod([sx, .08, 4.85], [sx, .80, 4.85], .10, .09, T.metal, T.metal, 10);
      rod([sx, .80, 4.85], [sx, .94, 4.85], .46, .44, T.spaceWall, T.slate, 12);
    }
    // 左右双全息主控制台（倾斜发光全息屏 + 前置雷达屏 + 警示黄底边）
    for (const cx0 of [-7.40, 7.40]) {
      addBox([cx0, .95, 6.80], [6.40, 1.90, 2.40], T.spaceWall);
      addBox([cx0,2.03,6.52],[6.25,.25,1.9],T.metal,{rot:[.245,0,0]});
      for (const s of sides) {
        const x=cx0+s*1.42;
        addBox([x,2.18,6.49],[2.66,.08,1.48],T.spaceConsole,{rot:[.245,0,0],tag:15,stretch:true});
        addBox([cx0+s*3.03,1.01,8.05],[.25,1.77,.18],T.slate);
      }
      for (let i=-7;i<=7;i++) addBox([cx0+i*.35,1.959,7.69],[.24,.099,.25],i%5?T.slate:T.brass);
      addBox([cx0, 1.10, 8.04], [5.80, 1.15, .12], T.spaceConsole, { tag: 15, stretch: true });
      addBox([cx0, .16,  8.04], [6.20, .20,  .18], T.brass);
    }
  }

  /* ==================== 13. 云海飞艇 (AIRSHIP) ==================== */
  function buildAirshipSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], fire: [15,1], smoke: [4,2], birdBlue: [8,4], bikeTeal: [5,4],
      cafeRoof: [10,3], lhWhite: [10,5], flowerY: [5,1],
      balloonStripe: [0,10], cloudSea: [1,10], floorPlank: [1,6], cabinPlinth: [2,6], openBook: [7,8],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层胡桃木飞艇底座 + 木质甲板（Z ∈ [-6.2, +11.0]）+ 蓬松多球流动白云海与雪峰（Z ∈ [-15.0, -6.2]）
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.brass);
    addBox([0, -.09, 2.40], [BOARD_SIZE, .18, 17.20],
      [T.darkWood, T.darkWood, T.floorPlank, T.darkWood, T.darkWood, T.darkWood]);
    addBox([0, -.12, -10.60], [BOARD_SIZE, .16, 8.80], T.cloudSea);
    // 蓬松多层多球立体白云海（part: 19 随飞艇缓缓向后流动 + tag: 19 精准裁切，彻底告别方砖云！）
    for (const [cx0, cy0, cz0, rx, ry, rz] of [
      [-10.2, .45, -8.5, 2.6, .95, 1.9], [-6.6, .75, -9.3, 2.4, 1.15, 1.8],
      [ -2.8, .55, -8.8, 2.9, 1.05, 2.0], [ 1.6, .85, -9.8, 2.7, 1.25, 1.9],
      [  5.6, .52, -8.6, 2.8, 1.00, 1.8], [ 9.8, .72, -9.6, 2.5, 1.18, 1.9],
      [ -4.6, .35, -7.3, 2.1, .75, 1.4], [ 3.8, .38, -7.5, 2.2, .80, 1.4],
    ]) {
      const cp = [cx0, 0, cz0];
      addSceneSphere(cx0, cy0, cz0, rx, ry, rz, 9, 14, T.cloudSea, 19, 19, cp);
      addSceneSphere(cx0 + .55, cy0 + ry * .73, cz0 - .20, rx * .57, ry * .82, rz * .64, 8, 12, T.lhWhite, 19, 19, cp);
      addSceneSphere(cx0 - rx * .46, cy0 + ry * .53, cz0 + .32, rx * .42, ry * .64, rz * .61, 8, 12, T.cloudSea, 19, 19, cp);
    }
    // 远方连绵雪峰群（part: 20 慢速视差缓缓后移）
    for (const [ax, ay, az, wL, wR, dF] of [[-7.5, 5.0, -14.0, 5.2, 5.2, 2.2], [.5, 6.4, -14.1, 5.8, 5.8, 2.4], [8.2, 5.2, -14.0, 5.2, 5.2, 2.2]]) {
      addSceneRidgeHill(ax, ay, az, wL, wR, dF, T.mtnFar, 19, -11.8, 20, [ax, 0, az]);
      addSceneRidgeHill(ax, ay + .06, az + .08, wL * .52, wR * .52, dF * .54, T.lhWhite, 19, -12.2, 20, [ax, 0, az]);
    }

    // 2. 甲板后木栏杆 + 6 根斜拉承重缆绳连接上方流线梭形红白条纹气囊（part: 2 轻盈起伏！）
    for (let x = -10.8; x <= 10.8; x += 2.16) {
      rod([x, 0, -5.85], [x, 1.90, -5.85], .10, .09, T.wood, T.darkWood, 8);
    }
    addBox([0, 1.88, -5.85], [23.2, .18, .24], T.darkWood);
    addBox([0, 1.05, -5.85], [23.0, .12, .16], T.wood);
    // 气囊底部的悬挂梁沿弧面布置，六根缆索从甲板立柱接到黄铜吊耳。
    const blPiv = [0,8.91,-6.65];
    addSceneSphere(...blPiv,11.92,2.48,2.68,28,56,T.balloonStripe,0,2,blPiv);
    const keel = x => [x,blPiv[1]-2.48*Math.sqrt(1-(x/11.92)**2)-.045,blPiv[2]];
    const beam = (a,b,r,tile) => rod(a,b,r,r,tile,tile,8,0,2,blPiv);
    for (let i=-10;i<10;i++) {
      const x=i*.86;
      beam(keel(x),keel(x+.86),.104,T.darkWood);
    }
    for (const [bx,tx] of [[-8.64,-7.74],[-4.32,-4.3],[-2.16,-1.72],[2.16,1.72],[6.48,5.16],[10.8,8.6]]) {
      const [,y,z]=keel(tx);
      beam([tx,y+.09,z],[tx,y-.24,z],.148,T.brass);
      rod([bx,1.86,-5.85],[tx,y-.17,z],.049,.043,T.darkWood);
      rod([bx,1.77,-5.85],[bx,2.09,-5.85],.136,.122,T.brass);
    }
    // 尾舵的斜边沿气囊收尖。
    for (const s of sides) {
      const fin = (x,y) => [x,blPiv[1]+s*y,blPiv[2]];
      const a=fin(9.48,.55), b=fin(11.92,.12), c=fin(12.35,1.85), d=fin(11.62,1.76);
      for (const [v,w,u] of [[a,b,c],[a,c,d]]) {
        pushSceneTri(v,w,u,T.roof,0,null,null,2,blPiv);
        pushSceneTri(v,u,w,T.roof,0,null,null,2,blPiv);
      }
      beam(a,d,.05,T.darkWood);
      beam(d,c,.05,T.darkWood);
      beam(c,b,.05,T.darkWood);
    }

    // 3. 左侧木质驾驶舱（弧顶青绿金属檐 + 3 扇 14 边真圆黄铜舷窗 + 舱门 + 冒烟烟囱 + 精致旋转风向标！）
    const cbX = -7.80, cbZ = -2.16;
    addBox([cbX, 1.75, cbZ], [7.20, 3.50, 4.40], T.wood);
    addBox([cbX, .24,  cbZ], [7.45, .48,  4.65], T.darkWood);
    // 拱顶沿船舱纵深挤出，前后两端用金属包边。
    const roof = (i,z) => {
      const a=i*Math.PI/20;
      return [cbX+3.94*Math.cos(a),3.52+1.13*Math.sin(a),cbZ+z];
    };
    const inner=[cbX,3.57,cbZ];
    for (let i=0;i<20;i++) {
      const a=roof(i,-2.46), b=roof(i+1,-2.46), c=roof(i,2.46), d=roof(i+1,2.46);
      pushSceneTri(a,b,c,T.cafeRoof,0,inner);
      pushSceneTri(c,b,d,T.cafeRoof,0,inner);
      for (const z of [-2.46,2.46]) {
        pushSceneTri(roof(i,z),roof(i+1,z),[cbX,3.51,cbZ+z],T.cafeRoof,0,inner);
        rod(roof(i,z),roof(i+1,z),.039,.039,T.brass);
      }
      if (i%2===1) rod(a,c,.044,.044,T.metal);
    }
    addBox([cbX,3.52,cbZ],[7.92,.108,4.94],T.darkWood);
    for (const s of sides) {
      addBox([cbX+s*3.53,1.96,cbZ+2.19],[.23,3.09,.23],T.darkWood);
      addBox([cbX,3.38,cbZ+s*2.22],[7.47,.073,.13],T.brass);
    }
    for (let i=0;i<8;i++) {
      addBox([cbX-.98,.64+i*.346,cbZ+2.209],[4.99,.028,.03],T.darkWood);
      addBox([cbX-3.608,.64+i*.346,cbZ],[.026,.028,4.37],T.darkWood);
    }
    addBox([cbX+2.45,1.77,cbZ+2.22],[1.57,3.13,.14],T.darkWood);
    addBox([cbX+2.45,.16,cbZ+2.52],[1.77,.27,.76],T.wood);
    // 圆柱铁皮烟囱 + 袅袅白烟
    rod([cbX - 2.2, 4.14, cbZ], [cbX - 2.2, 5.75, cbZ], .36, .34, T.slate, T.iron, 10);
    rod([cbX - 2.2, 5.65, cbZ], [cbX - 2.2, 5.82, cbZ], .44, .44, T.darkWood, T.iron, 10);
    addSceneSphere(cbX - 2.2, 6.12, cbZ, .24, .22, .24, 5, 8, T.smoke, 7, 6, [cbX - 2.2, 5.72, cbZ]);
    // 驾驶舱顶旋转黄铜风向标（part: 22）
    const wvX = cbX + 1.8, wvY = 5.64, wvZ = cbZ, wvPiv = [wvX, wvY, wvZ];
    rod([wvX, 4.39, wvZ], [wvX, 5.72, wvZ], .052, .042, T.metal, T.brass, 8);
    rod([wvX - .36, 5.26, wvZ], [wvX + .36, 5.26, wvZ], .032, .032, T.darkWood, T.darkWood, 6);
    rod([wvX, 5.26, wvZ - .36], [wvX, 5.26, wvZ + .36], .032, .032, T.darkWood, T.darkWood, 6);
    rod([wvX - .62, wvY, wvZ], [wvX + .74, wvY, wvZ], .042, .042, T.brass, T.brass, 6, 0, 22, wvPiv);
    rod([wvX + .68, wvY, wvZ], [wvX + 1.02, wvY, wvZ], .14, .01, T.brass, T.brass, 6, 0, 22, wvPiv);
    addBox([wvX - .66, wvY + .04, wvZ], [.44, .34, .06], T.roof, { part: 22, pivot: wvPiv });
    // 3 扇真圆黄铜舷窗 + 青绿舱门
    for (const wx of [-2.4, -.8, .8]) {
      rod([cbX + wx, 2.05, cbZ + 2.18], [cbX + wx, 2.05, cbZ + 2.30], .56, .56, T.brass, T.brass, 14);
      rod([cbX + wx, 2.05, cbZ + 2.30], [cbX + wx, 2.05, cbZ + 2.33], .445, .445, T.iron,T.iron,20);
      rod([cbX + wx, 2.05, cbZ + 2.33], [cbX + wx, 2.05, cbZ + 2.36], .396, .396, T.win,T.win,20,4);
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        addSceneSphere(cbX+wx+.498*Math.cos(a),2.05+.498*Math.sin(a),cbZ+2.308,.032,.032,.026,4,6,T.darkWood);
      }
    }
    addBox([cbX + 2.45, 1.50, cbZ + 2.24], [1.18, 2.65, .14], T.bikeTeal);
    rod([cbX + 2.45, 2.18, cbZ + 2.28], [cbX + 2.45, 2.18, cbZ + 2.35], .34, .34, T.brass, T.win, 12, 4);
    addSceneSphere(cbX + 2.02, 1.45, cbZ + 2.35, .07, .07, .07, 4, 7, T.brass);

    // 4. 甲板中景道具（海图桌与罗盘 + 木箱 + 船钟架 + 2 只停栖蓝燕 + 三脚架黄铜望远镜 + 提灯 + 盘绳 + 三角旗）
    addBox([-2.0, .84, -3.4], [2.45, .14, 1.45], T.wood);
    addBox([-2.0, .94, -3.4], [1.45, .07, .92], T.openBook, { stretch: true });
    rod([-1.05, .91, -3.15], [-1.05, 1.04, -3.15], .16, .16, T.brass, T.plaster, 10);
    for (const ox of [-1.02, 1.02]) for (const oz of [-.55, .55]) {
      rod([-2.0 + ox, 0, -3.4 + oz], [-2.0 + ox, .82, -3.4 + oz], .06, .07, T.darkWood, T.darkWood, 6);
    }
    addBox([-.05, .44, -3.55], [1.02, .88, .92], T.wood);
    addBox([-.78, .28, -2.95], [.72, .56, .68], T.darkWood);
    // 船钟木架 + 黄铜船钟
    for (const sx of [.55, 1.55]) rod([sx, 0, -4.45], [sx, 2.44, -4.45], .075, .068, T.darkWood, T.darkWood, 8);
    addBox([1.05, 2.42, -4.45], [1.38, .16, .20], T.darkWood);
    rod([1.05,1.76,-4.45],[1.05,1.88,-4.45],.36,.22,T.brass);
    rod([1.05,1.88,-4.45],[1.05,2.30,-4.45],.22,.154,T.brass);
    rod([1.05,1.64,-4.45],[1.05,2.39,-4.45],.063,.051,T.darkWood);
    // 栏杆上 2 只停栖小蓝燕（part: 9）
    for (const bx of [-3.1, -2.2]) {
      addSceneSphere(bx, 2.08, -5.85, .17, .14, .15, 6, 8, T.birdBlue, 0, 9, [bx, 1.98, -5.85]);
      addSceneSphere(bx + .12, 2.15, -5.82, .10, .10, .10, 5, 8, T.birdBlue, 0, 9, [bx, 1.98, -5.85]);
    }
    // 三脚架黄铜望远镜
    for (const [lx, lz] of [[-.38, .34], [.38, .34], [0, -.42]]) {
      rod([3.2 + lx, 0, -3.4 + lz], [3.2, 1.24, -3.4], .042, .036, T.darkWood, T.darkWood, 6);
    }
    rod([2.45, 1.06, -3.4], [3.95, 1.72, -3.4], .09, .14, T.brass, T.brass, 10);
    rod([3.85, 1.68, -3.4], [4.08, 1.78, -3.4], .16, .16, T.brass, T.slate, 10);
    // 甲板提灯 + 圆柱盘绕缆绳 + 飘扬三角船旗
    rod([4.6, 0, -3.6], [4.6, .14, -3.6], .24, .22, T.slate, T.slate, 10);
    rod([4.6, .14, -3.6], [4.6, .76, -3.6], .18, .18, T.lantern, T.lantern, 10, 5);
    rod([4.6, .76, -3.6], [4.6, .94, -3.6], .26, .10, T.slate, T.slate, 10);
    const rope = i => {
      const a=i*Math.PI/9, r=.23+i*.0064;
      return [4.6+r*Math.cos(a),.068,-1.8+r*Math.sin(a)];
    };
    for (let i=0;i<65;i++) rod(rope(i),rope(i+1),.057,.057,T.straw,T.straw,6);
    rod([6.15, 1.88, -5.85], [6.15, 3.20, -5.85], .045, .038, T.darkWood, T.brass, 6);
    addBox([5.55, 2.95, -5.85], [1.15, .42, .06], T.roof, { part: 8, pivot: [6.15, 2.95, -5.85] });

    // 5. 右侧复古蒸汽锅炉（深青铸铁炉体 + 铜框深膛 + 三层立体尖火苗 + 压力表 + 烟囱蒸汽 + 旋转红阀轮！）
    const stX = 8.00, stZ = -2.27;
    addBox([stX,1.39,stZ],[3.40,2.62,2.50],T.cafeRoof);
    addBox([stX,.17,stZ],[3.65,.28,2.72],T.iron);
    addBox([stX,2.73,stZ],[3.54,.11,2.64],T.brass);
    for (const s of sides) {
      addBox([stX+s*1.60,1.46,stZ+1.24],[.158,2.41,.156],T.slate);
      addBox([stX+s*1.24,3.03,stZ],[1.10,.17,2.56],T.slate,{rot:[0,0,-s*.55]});
      for (let i=0;i<5;i++) addSceneSphere(stX+s*1.6,.51+i*.46,stZ+1.33,.05,.05,.036,4,6,T.brass);
    }
    addBox([stX,2.97,stZ],[1.62,.59,2.48],T.cafeRoof);
    addBox([stX,3.33,stZ],[1.72,.16,2.58],T.slate);
    addBox([stX, 1.05, stZ + 1.24], [2.16, 1.56, .14], T.brass);
    addBox([stX, 1.05, stZ + 1.27], [1.88, 1.32, .12], T.interior);
    rod([stX - .72, .52, stZ + 1.35], [stX + .38, .64, stZ + 1.35], .09, .08, T.darkWood, T.darkWood, 7);
    addBox([stX,.39,stZ+1.49],[2.39,.14,.43],T.slate);
    for (let i=-4;i<=4;i++) rod([stX+i*.21,.45,stZ+1.60],[stX+i*.21,.71,stZ+1.60],.031,.032,T.iron);
    rod([stX - .35, .64, stZ + 1.37], [stX + .72, .52, stZ + 1.37], .09, .08, T.wood, T.wood, 7);
    const fpiv = [stX, .58, stZ + 1.38];
    addSceneCone(stX, .58, stZ + 1.38, .44, .22, .92, 8, T.fire, 6, null, 5, fpiv);
    addSceneCone(stX - .28, .58, stZ + 1.39, .24, .18, .66, 7, T.fire, 6, null, 5, fpiv);
    addSceneCone(stX + .28, .58, stZ + 1.39, .24, .18, .68, 7, T.fire, 6, null, 5, fpiv);
    rod([stX, 2.42, stZ + 1.24], [stX, 2.42, stZ + 1.34], .28, .28, T.brass, T.plaster, 12);
    rod([stX,2.42,stZ+1.36],[stX+.12,2.56,stZ+1.36],.029,.015,T.iron);
    rod([stX, 3.10, stZ], [stX, 4.88, stZ], .42, .40, T.slate, T.iron, 12);
    rod([stX, 4.78, stZ], [stX, 4.96, stZ], .50, .50, T.brass, T.iron, 12);
    addSceneSphere(stX, 5.26, stZ, .28, .26, .28, 5, 8, T.smoke, 7, 7, [stX, 4.85, stZ]);
    // 右侧蒸汽铜管 + 12 边真圆旋转红阀门轮（part: 11！）
    rod([stX + 1.70, 2.15, stZ], [stX + 2.35, 2.15, stZ], .11, .11, T.brass, T.brass, 8);
    rod([stX + 2.35, 2.15, stZ], [stX + 2.35, 3.65, stZ], .11, .11, T.brass, T.brass, 8);
    const vP = [stX + 2.35, 2.95, stZ + .18];
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      rod([vP[0] + Math.cos(a0) * .42, vP[1] + Math.sin(a0) * .42, vP[2]],
          [vP[0] + Math.cos(a1) * .42, vP[1] + Math.sin(a1) * .42, vP[2]], .045, .045, T.roof, T.roof, 5, 0, 11, vP);
      if (i % 3 === 0) rod(vP, [vP[0] + Math.cos(a0) * .40, vP[1] + Math.sin(a0) * .40, vP[2]], .036, .036, T.roof, T.roof, 5, 0, 11, vP);
    }
    for (const lz of [-.42, 0, .42]) rod([stX + 1.90, .14, stZ + 1.55 + lz], [stX + 3.05, .14, stZ + 1.55 + lz], .13, .12, T.darkWood, T.wood, 8);
  }

  /* ==================== 14. 自助洗衣店 (LAUNDRY) ==================== */
  function buildLaundrySceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], skyFar: [14,3], skyMid: [13,3], bikeTeal: [5,4], lhWhite: [10,5],
      studyWainscot: [1,8], trainLight: [6,9],
      washerFront: [2,10], tileWall: [3,10], potPlant: [12,10], marbleFloor: [7,12],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层底座 + 严格区分室内方格瓷砖地板（X ∈ [-13.0, +11.80], Z ∈ [-8.40, +11.0]）与室外雨夜街道
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([-.60, -.09, 1.30], [24.80, .18, 19.40],
      [T.slate, T.slate, T.marbleFloor, T.darkWood, T.slate, T.slate]);
    addBox([0, -.09, -11.70], [BOARD_SIZE, .18, 6.60],
      [T.iron, T.iron, T.slate, T.darkWood, T.iron, T.iron]);
    addBox([12.40, -.09, 1.30], [1.20, .18, 19.40],
      [T.iron, T.iron, T.slate, T.darkWood, T.iron, T.iron]);
    // 窗外雨夜斑马线 + 暖黄弧形路灯 + 街对面小店与绿树 + 远景楼宇（高度控制在墙顶下）
    for (const zx of [-10.2, -8.8, -7.4, -6.0, -4.6]) addBox([zx, .018, -10.6], [.68, .028, 2.40], T.plaster);
    rod([-10.6, 0, -9.55], [-10.6, 5.45, -9.55], .09, .065, T.iron, T.iron, 8);
    rod([-10.6, 5.42, -9.55], [-9.65, 5.42, -9.55], .06, .05, T.iron, T.iron, 6);
    addSceneSphere(-9.65, 5.26, -9.55, .20, .18, .20, 6, 8, T.lantern, 5);
    // 对面街角小铺与街树
    addBox([-9.2, 1.65, -13.1], [3.2, 3.30, 1.6], T.wood);
    addBox([-9.2, 1.55, -12.26], [1.9, 1.40, .08], T.win, { tag: 4, stretch: true });
    addBox([-9.2,2.51,-12.04],[2.58,.19,.55],T.roof,{rot:[.18,0,0]});
    for (const s of sides) addBox([-9.2+s*.941,1.55,-12.18],[.084,1.51,.103],T.darkWood);
    addBox([-9.2,.836,-12.16],[2.07,.123,.21],T.darkWood);
    rod([-6.4, 0, -11.4], [-6.4, 2.30, -11.4], .16, .11, T.darkWood, T.darkWood, 7);
    addSceneSphere(-6.4, 2.85, -11.4, .95, .82, .90, 6, 9, T.deepLeaf);
    addSceneSphere(-6.76,3.26,-11.34,.72,.76,.68,6,9,T.leaf);
    addSceneSphere(-5.98,3.12,-11.26,.65,.57,.62,6,9,T.leaf);
    for (const [bx, bh, bw] of [[-9.6, 6.2, 2.5], [-6.4, 7.1, 2.8], [-3.4, 5.8, 2.3]]) {
      addBox([bx, bh * .5, -14.0], [bw, bh, 1.4], T.skyFar, { tag: 12 });
      addBox([bx, bh + .14, -14.0], [bw * .74, .26, 1.1], T.skyMid, { tag: 12 });
    }

    // 2. L 型瓷砖剖面墙（左落地玻璃橱窗 + 延伸至最右前角 Z = +10.72 的完整右墙）
    const wallZ = -8.40, wallH = 8.40;
    addBox([-11.90, wallH * .5, wallZ], [2.20, wallH, .56], T.tileWall);
    addBox([ -7.60, 7.80,       wallZ], [6.40, 1.20,  .56], T.tileWall);
    addBox([  3.80, wallH * .5, wallZ], [16.40, wallH, .56], T.tileWall);
    addBox([ 11.80, wallH * .5, 1.16], [.56, wallH, 19.12], T.tileWall);
    // 灰绿瓷砖护墙裙贯通后墙与完整右墙 + 顶檐压条
    addBox([ 3.80, 1.35, wallZ + .31], [16.10, 2.70, .10], T.studyWainscot);
    addBox([11.46, 1.35, 1.30], [.10, 2.70, 18.80], T.studyWainscot);
    addBox([-.60, wallH + .14, wallZ], [25.2, .26, .74], T.slate);
    addBox([11.80, wallH + .14, 1.16], [.74, .26, 19.36], T.slate);
    // 玻璃推拉门与横推把手
    for (const gx of [-10.75, -7.60, -4.45]) addBox([gx, 3.80, wallZ + .10], [.20, 7.00, .44], T.metal);
    addBox([-7.60, 7.20, wallZ + .10], [6.50, .22, .48], T.metal);
    addBox([-7.60,  .22, wallZ + .10], [6.50, .24, .48], T.metal);
    for (const mx of [-9.18,-6.02]) {
      addBox([mx,3.1,wallZ+.11],[3.09,.145,.182],T.slate);
      addBox([mx,.50,wallZ+.13],[3.04,.237,.13],T.slate);
      rod([mx-.95,3.10,wallZ+.34],[mx+.95,3.10,wallZ+.34],.052,.052,T.metal,T.metal,8);
    }
    for (const s of sides) {
      addBox([-6+s*.62,6.61,wallZ+.30],[.04,1.04,.06],T.metal);
      for (const x of [-9.18,-6.02]) addBox([x+s*.88,3.1,wallZ+.19],[.09,.11,.34],T.slate);
    }
    addBox([-6,6.10,wallZ+.32],[2.02,.72,.12],T.bikeTeal);
    // 24H 招牌
    const digits = [['111','001','111','100','111'],['101','101','111','001','001'],['101','101','111','101','101']];
    digits.forEach((glyph,i)=>glyph.forEach((row,j)=>{
      for (let k=0;k<3;k++) if (row[k]==='1')
        addBox([-6+(i-1)*.556+(k-1)*.132,6.10+(2-j)*.106,wallZ+.395],[.134,.108,.025],T.lhWhite,{tag:15});
    }));
    for (const [y,h,tile] of [[.15,.30,T.slate],[2.72,.12,T.studyWainscot],[7.92,.07,T.slate]]) {
      addBox([11.378,y,1.30],[.102,h,18.86],tile);
      if (y<3) addBox([3.58,y,wallZ+.39],[15.93,h,.106],tile);
    }
    for (const z of [-5.49,2.74,7.92]) addBox([11.376,1.39,z],[.103,2.51,.079],T.bikeTeal);
    rod([-4.85, 0, wallZ + 1.15], [-4.85, 1.10, wallZ + 1.15], .34, .40, T.straw, T.darkWood, 10);
    rod([-4.98, .65, wallZ + 1.15], [-5.14, 1.85, wallZ + 1.18], .09, .04, T.roof, T.darkWood, 7);
    rod([-4.72, .65, wallZ + 1.15], [-4.56, 1.78, wallZ + 1.12], .09, .04, T.bikeTeal, T.darkWood, 7);
    // 顶部三条冷白荧光灯管
    for (const lx of [-7.0,.5,7.6]) {
      addBox([lx,8.02,wallZ+.48],[5.73,.34,.48],T.slate);
      addBox([lx,8.02,wallZ+.75],[5.38,.154,.21],T.trainLight,{tag:5,stretch:true});
    }

    // 两台洗衣机与一台烘干机。分层车出门框斜面、密封胶圈和内筒。
    for (const wx of [-1.80, 1.55, 4.90]) {
      const dry = wx > 4, z = wallZ + 2.44;
      const panel = (x,y,d,w,h,depth,tile,opt) => addBox([wx+x,y,z+d],[w,h,depth],tile,opt);
      const disc = (x,y,d,end,r,rr,tile,cap=tile,tag=0) =>
        rod([wx+x,y,z+d],[wx+x,y,z+end],r,rr,tile,cap,r>.5?36:14,tag);
      panel(0,.17,-1.08,2.91,.32,2.01,T.metal);
      panel(0,2.11,-1.08,3.11,3.73,2.16,T.lhWhite);
      panel(0,4,-1.08,3.16,.12,2.22,T.studyWainscot);
      panel(0,.39,.018,2.86,.26,.052,T.studyWainscot);
      for (let i=0;i<8;i++) panel(-1.08+i*.31,.39,.05,.18,.07,.024,T.metal);
      panel(0,3.47,.03,2.86,.72,.08,dry?T.roof:T.bikeTeal);
      panel(-.87,3.50,.092,.81,.41,.065,T.metal);
      panel(-.87,3.58,.139,.64,.08,.044,T.lhWhite);
      panel(-.87,3.436,.136,.41,.106,.038,T.washerFront,{stretch:true});
      panel(-.05,3.49,.08,.67,.39,.046,T.interior);
      for (let i=0;i<3;i++) panel(-.26+i*.16,3.46,.11,.09,.13+.055*i,.03,T.bikeTeal,{tag:5});
      disc(.71,3.49,.064,.14,.262,.228,T.metal,T.slate);
      disc(.71,3.49,.14,.195,.184,.161,T.studyWainscot,T.lhWhite);
      panel(.71,3.585,.202,.038,.133,.032,T.metal);
      for (const s of sides) disc(1.19,3.49+s*.128,.07,.137,.078,.068,T.iron,s>0?T.brass:T.roof);
      disc(0,1.78,0,.098,1.181,1.16,T.metal);
      disc(0,1.78,.096,.215,1.147,1.066,dry?T.roof:T.studyWainscot,dry?T.roof:T.slate);
      disc(0,1.78,.214,.244,.994,.952,T.lhWhite,T.metal);
      disc(0,1.78,.243,.26,.863,.828,T.interior,T.interior,24);
      panel(1.083,1.8,.201,.15,.56,.157,T.metal);
      panel(1.10,1.8,.298,.105,.45,.075,T.lhWhite);
      // 每团衣物独立抬升、滑落。pivot.z 存储滚筒内的初相位。
      [T.bikeTeal,T.plaster,T.roof,T.blueTile,T.straw].forEach((tile,i)=>{
        const phase = i*.2 + wx*.087;
        const pivot = [wx,1.78,phase];
        addSceneSphere(wx,1.78,z+.308+i*.012,.32,.192,.084,6,10,tile,24,24,pivot);
        addSceneSphere(wx-.117,1.886,z+.329+i*.012,.199,.162,.074,5,9,tile,24,24,pivot);
      });
    }

    // 精致圆陶盆栽构造器（保留 T.potPlant 兼容节日换色！）
    function addFinePotPlant(px, baseY, pz, sc = 1.0) {
      rod([px, baseY, pz], [px, baseY + .42 * sc, pz], .24 * sc, .32 * sc, T.potPlant, T.darkWood, 10);
      rod([px, baseY + .38 * sc, pz], [px, baseY + .46 * sc, pz], .35 * sc, .35 * sc, T.roof, T.darkWood, 10);
      rod([px, baseY + .42 * sc, pz], [px, baseY + .92 * sc, pz], .04 * sc, .025 * sc, T.leaf, T.leaf, 6);
      for (const [ox, oy, oz, r, col] of [
        [-.24, .82, .08, .22, T.leaf], [.26, .80, -.06, .23, T.newLeaf],
        [.02, 1.04, .12, .22, T.leaf], [-.14, 1.10, -.10, .19, T.newLeaf], [.16, 1.08, .10, .19, T.deepLeaf],
      ]) addSceneSphere(px + ox * sc, baseY + oy * sc, pz + oz * sc, r * sc, r * .62 * sc, r * .88 * sc, 5, 8, col);
    }

    // 折边毛巾，用同一组圆弧包边做等候椅软垫。
    function foldedPad(x,y,z,w,h,d,tile) {
      addBox([x,y,z],[w,h,d-h],tile);
      for (const s of sides) {
        const edge = z+s*(d-h)/2;
        rod([x-w/2,y,edge],[x+w/2,y,edge],h/2,h/2,tile,tile,10);
      }
    }
    for (const [y,w,d] of [[4.45,10.60,.98],[5.75,5.20,.82]]) {
      addBox([1.55,y,wallZ+.72],[w,.16,d],T.wood);
      addBox([1.55,y-.06,wallZ+.72+d/2],[w,.053,.057],T.darkWood);
      for (const s of sides) {
        const x=1.55+s*(w/2-.54);
        rod([x,y-.50,wallZ+.33],[x,y-.07,wallZ+.94],.05,.05,T.metal);
      }
    }
    for (const [px,col] of [[-2.5,T.bikeTeal],[-1.75,T.lhWhite],[-1,T.bikeTeal],[3.5,T.lhWhite],[4.25,T.bikeTeal]]) {
      const z=wallZ+.75, y=col===T.lhWhite?5.05:5.16;
      rod([px,4.53,z],[px,y,z],.222,.209,col,col,12);
      rod([px,4.63,z],[px,4.89,z],.229,.225,T.studyWainscot,col,12);
      rod([px,y,z],[px,y+.14,z],.209,.107,col,col,12);
      rod([px,y+.14,z],[px,y+.26,z],.116,.116,T.slate,T.slate,10);
      addBox([px,4.75,z+.22],[.202,.137,.04],T.lhWhite);
    }
    for (const x of [.32,1.58,2.84]) {
      for (let i=0;i<(x===.32?3:2);i++)
        foldedPad(x,5.931+i*.202,wallZ+.74,1.13,.196,.71,i===1?T.studyWainscot:T.plaster);
    }
    foldedPad(.20,4.64,wallZ+.74,1.43,.21,.72,T.plaster);
    foldedPad(.18,4.85,wallZ+.74,1.32,.20,.72,T.roof);
    addFinePotPlant(5.75, 4.53, wallZ + .72, 1.05);
    // 16 边青绿圆框实时挂钟（part: 15/16）+ 左右海报
    const lcX = 5.45, lcY = 6.85, lcZ = wallZ + .34;
    rod([lcX, lcY, lcZ], [lcX, lcY, lcZ + .14], .66, .66, T.bikeTeal, T.bikeTeal, 16);
    rod([lcX, lcY, lcZ + .12], [lcX, lcY, lcZ + .17], .54, .54, T.plaster, T.plaster, 16);
    for (const [tx, ty] of [[0,.42],[0,-.42],[.42,0],[-.42,0]]) addBox([lcX + tx, lcY + ty, lcZ + .19], [.06, .06, .03], T.iron);
    addBox([lcX, lcY + .15, lcZ + .20], [.065, .32, .03], T.iron, { part: 15, pivot: [lcX, lcY, lcZ + .20] });
    addBox([lcX, lcY + .21, lcZ + .22], [.045, .44, .03], T.roof, { part: 16, pivot: [lcX, lcY, lcZ + .22] });
    // 价目表、洗涤标记
    for (const [x,w,h] of [[-2.6,2.22,1.53],[9.2,2.83,1.88]]) {
      addBox([x,6.60,wallZ+.334],[w+.12,h+.12,.107],T.slate);
      addBox([x,6.60,wallZ+.397],[w,h,.055],T.plaster);
    }
    addBox([-2.60,7.11,wallZ+.439],[1.92,.18,.046],T.bikeTeal);
    for (let i=0;i<4;i++) {
      addBox([-2.88,6.84-i*.242,wallZ+.446],[1.15-.11*(i%2),.071,.052],T.slate);
      addBox([-1.92,6.84-i*.242,wallZ+.446],[.37,.085,.055],T.roof);
    }
    addBox([9.20,6.94,wallZ+.447],[2.49,.89,.052],T.studyWainscot);
    for (const x of [8.984,9.416]) rod([x,6.9,wallZ+.477],[x,6.9,wallZ+.503],.192,.192,T.lhWhite,T.lhWhite,12);
    rod([9.20,7.048,wallZ+.477],[9.20,7.048,wallZ+.518],.24,.24,T.lhWhite,T.lhWhite,14);
    for (let i=0;i<2;i++) addBox([9.20,6.27-i*.27,wallZ+.45],[1.98-i*.61,.084,.06],T.bikeTeal);
    // 玻璃柜内三排饮料，右侧独立投币面板。
    addBox([9.1,.13,-7.05],[2.97,.26,1.89],T.metal);
    addBox([9.1,2.15,-7.05],[3.10,3.9,1.95],T.roof);
    addBox([9.1,4.074,-7.03],[3.15,.11,2.07],T.roof);
    addBox([8.77,2.44,-6.04],[2.13,2.50,.135],T.metal);
    addBox([8.77,3.55,-5.925],[1.98,.082,.11],T.trainLight,{tag:5});
    const cans = [T.brass,T.roof,T.plaster,T.bikeTeal,T.blueTile];
    for (let row=0;row<3;row++) {
      const y = 1.38+row*.737;
      addBox([8.77,y,-5.87],[2.06,.11,.35],T.slate);
      for (let j=0;j<4;j++) {
        const x = 8.05+j*.48, tile = cans[(j+2*row)%cans.length];
        rod([x,y+.056,-5.83],[x,y+.534,-5.83],.157,.152,tile,T.lhWhite,10);
        rod([x,y+.17,-5.83],[x,y+.304,-5.83],.161,.16,T.lhWhite,tile,10);
        addBox([x,y,-5.682],[.149,.05,.044],T.brass);
      }
    }
    for (const s of sides) addBox([8.77+s*1.061,2.44,-5.87],[.089,2.48,.42],T.roof);
    addBox([10.21,2.6,-6.014],[.45,1.91,.161],T.iron);
    addBox([10.21,3.31,-5.91],[.32,.18,.07],T.bikeTeal,{tag:5});
    addBox([10.21,2.94,-5.91],[.27,.06,.06],T.lhWhite);
    rod([10.21,2.19,-5.94],[10.21,2.19,-5.86],.127,.115,T.slate,T.brass,12);
    addBox([9.1,.74,-6.006],[2.29,.56,.18],T.interior);
    addBox([9.1,.51,-5.89],[2.30,.096,.31],T.metal);
    addFinePotPlant(9.55, 4.10, wallZ + 1.12, 1.05);
    rod([10.95, 0, wallZ + 1.40], [10.95, .95, wallZ + 1.40], .32, .38, T.metal, T.iron, 10);

    // 逐层收口的洗衣筐，侧面留出透气孔。
    function laundryBasket(x,z,scale,tile) {
      const bar = (u,y,v,w,h,d) => addBox([x+u*scale,y*scale,z+v*scale],[w*scale,h*scale,d*scale],tile);
      bar(0,.087,0,1.72,.174,1.34);
      for (let i=1;i<=4;i++) {
        const y=i*.254, w=.84+.14*y, d=.65+.14*y;
        for (const s of sides) {
          bar(0,y,s*d,2*w+.08,i===4?.159:.102,.09);
          bar(s*w,y,0,.105,i===4?.159:.102,2*d);
        }
      }
      for (const s of sides) {
        for (let i=-4;i<=4;i++) rod([x+i*.20*scale,.1*scale,z+s*.647*scale],
          [x+i*.239*scale,1.04*scale,z+s*.797*scale],.052*scale,.052*scale,tile,tile,5);
        for (let i=-2;i<=2;i++) rod([x+s*.84*scale,.1*scale,z+i*.215*scale],
          [x+s*.985*scale,1.04*scale,z+i*.265*scale],.052*scale,.052*scale,tile,tile,5);
        bar(0,1.1,s*.79,.92,.12,.154);
      }
      for (const [u,y,v,c] of [[0,.41,0,T.slate],[-.28,.86,-.18,T.plaster],[.32,.93,-.11,T.roof],[.02,.89,.21,T.blueTile]]) {
        addSceneSphere(x+u*scale,y*scale,z+v*scale,(u===0?.8:.52)*scale,.32*scale,.51*scale,6,10,c);
      }
    }
    laundryBasket(-9.2,6.2,1.07,T.bikeTeal);
    laundryBasket(-6.84,6.29,.75,T.wood);
    // 等候长椅
    addBox([.20,.66,3.60],[5.62,.18,1.38],T.wood);
    addBox([.20,.509,3.60],[5.23,.154,.64],T.metal);
    for (const bx of [-1.64,.20,2.04]) {
      foldedPad(bx,.883,3.60,1.718,.268,1.23,T.bikeTeal);
      addBox([bx,.879,4.221],[1.66,.038,.027],T.studyWainscot);
    }
    for (const x of [-2.15,2.55]) {
      addBox([x,.304,3.60],[.176,.531,.39],T.slate);
      addBox([x,.072,3.60],[.212,.137,1.25],T.metal);
    }
    // 叠衣木桌与整齐叠放的衣物
    addBox([5.40, .96, 3.60], [2.80, .18, 1.65], T.wood);
    for (const ox of [-1.20, 1.20]) for (const oz of [-.65, .65]) {
      rod([5.40 + ox, 0, 3.60 + oz], [5.40 + ox, .90, 3.60 + oz], .065, .065, T.slate, T.slate, 8);
    }
    foldedPad(4.85,1.162,3.60,.99,.222,.78,T.studyWainscot);
    foldedPad(4.85,1.373,3.60,.94,.198,.78,T.plaster);
    foldedPad(5.95,1.163,3.60,.89,.226,.72,T.roof);
  }

  /* ==================== 15. 竹林寺院 (BAMBOO) ==================== */
  function buildBambooSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      smoke: [4,2], birdBlue: [8,4], lhWhite: [10,5], pineForest: [3,5],
      mossTop: [0,7], mossSide: [1,7], zenGravel: [2,7], teaRoof: [5,7], pondWater: [8,7],
      lilyPad: [9,7], lanternStone: [11,7], bambooRod: [12,7], templeRed: [4,10], bronzeBell: [5,10],
      pondLotus: [11,8],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层苔藓庭院底座 + 曲折白砂石径与扁圆汀步石 + 左前椭圆翡翠莲池（tag: 17）
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([0, -.09, BOARD_CENTER_Z], [BOARD_SIZE, .18, BOARD_SIZE],
      [T.mossSide, T.mossSide, T.mossTop, T.darkWood, T.mossSide, T.mossSide], { tag: 1 });
    addSceneDome(1.20, .010, 5.40, 3.20, 5.50, .022, 20, T.zenGravel);
    for (const [sx, sz, rx, rz] of [[1.0, 1.9, .82, .48], [1.6, 4.1, .76, .46], [.7, 6.3, .85, .50], [1.5, 8.5, .78, .46]]) {
      addSceneSphere(sx, .025, sz, rx, .07, rz, 4, 9, T.lanternStone);
    }
    // 左前椭圆翡翠莲池 + 自然圆润青石岸 + 竹筒流水（tag: 16）+ 圆形荷叶粉荷
    addSceneDome(-8.80, .012, 6.20, 3.85, 3.45, .024, 22, T.pondWater, 17);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rx = -8.80 + Math.cos(a) * 3.85, rz = 6.20 + Math.sin(a) * 3.45;
      addSceneSphere(rx, .14, rz, .52 + (i % 3) * .12, .24 + (i % 2) * .08, .44, 5, 8, i % 3 === 0 ? T.lanternStone : T.stone);
    }
    rod([-11.6, 0, 3.65], [-11.6, 1.22, 3.65], .09, .08, T.bambooRod, T.bambooRod, 8);
    rod([-11.7, 1.18, 3.65], [-10.0, .86, 3.65], .085, .075, T.bambooRod, T.bambooRod, 8);
    rod([-10.0, .86, 3.65], [-10.0, .02, 3.65], .065, .085, T.pondWater, T.pondWater, 7, 16);
    for (const [lx, lz, r, lotus] of [
      [-10.2, 5.2, .56, 0], [-8.0, 7.1, .60, 1], [-6.8, 4.8, .54, 0], [-9.3, 8.1, .58, 1], [-6.6, 7.4, .50, 0],
    ]) {
      addSceneDome(lx, .036, lz, r, r * .92, .028, 12, T.lilyPad);
      if (lotus) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          addBox([lx + Math.cos(a) * .16, .14, lz + Math.sin(a) * .16], [.20, .06, .11], T.pondLotus, { rot: [0, -a, -.32] });
        }
        addSceneSphere(lx, .18, lz, .07, .06, .07, 4, 6, T.brass);
      }
    }

    // 2. 左侧飞檐钟楼（青石台基 + 4 根朱红圆柱 + 蓝青瓦坡顶 + 12 边圆锥古铜大钟与悬吊撞木 part: 8！）
    const blX = -6.80, blZ = -2.20;
    addBox([blX, .35, blZ], [6.60, .70, 5.60], T.stone);
    addBox([blX, .18, blZ + 3.05], [2.40, .36, .75], T.lanternStone);
    for (const ox of [-2.55, 2.55]) for (const oz of [-2.05, 2.05]) {
      rod([blX + ox, .70, blZ + oz], [blX + ox, 4.10, blZ + oz], .19, .17, T.roof, T.darkWood, 10);
      addBox([blX + ox, 3.96, blZ + oz], [.58, .22, .58], T.darkWood);
    }
    // 四坡屋面从短脊向檐口展开，角梁抬起，瓦垄贴合曲面。
    function templeRoof(x,y,z,w,d,rise) {
      const inside=[x,y-rise-.8,z], tile=T.teaRoof;
      const ridge=w-d*.78;
      const pt=(sx,sz,t)=>[x+sx*(ridge+(w-ridge)*t),y-rise*(1.64*t-.64*t*t)
        +.49*t*t*Math.pow(Math.abs(sx*sz),5),z+sz*d*t];
      for (let face=0;face<4;face++) {
        const s=face%2?1:-1, n=face<2?24:14;
        const sample=(k,t)=>face<2?pt(k*2/n-1,s,t):pt(s,k*2/n-1,t);
        for(let k=0;k<=n;k++) {
          for(let j=0;j<6;j++) {
            const a=sample(k,j/6), b=sample(k,(j+1)/6);
            if(k<n) {
              const c=sample(k+1,j/6), f=sample(k+1,(j+1)/6);
              if(j || face<2) pushSceneTri(a,c,f,tile,25,inside);
              pushSceneTri(a,f,b,tile,25,inside);
              if(j===5) {
                rod(b,f,.116,.116,T.darkWood,T.darkWood,6);
                rod([b[0],b[1]+.09,b[2]],[f[0],f[1]+.09,f[2]],.069,.069,tile,tile,6,25);
              }
            }
            if (face<2 || (k>0 && k<n)) {
              const r=k===0||k===n?.12:.044;
              rod(a,b,r,r,tile,tile,5,25);
            }
          }
        }
      }
      rod([x-ridge,y,z],[x+ridge,y,z],.156,.156,tile,tile,8,25);
      for(const s of sides) rod([x+s*ridge,y,z],[x+s*(ridge+.28),y+.32,z],.157,.089,tile,tile,7,25);
      addBox([x,y-rise-.03,z],[w*1.53,.26,d*1.56],T.darkWood);
    }
    templeRoof(blX,5.76,blZ,3.8,3.21,1.56);
    for(const s of sides) {
      addBox([blX,3.94,blZ+s*2.05],[5.76,.27,.28],T.roof);
      for (const t of sides) rod([blX+s*2.55,.68,blZ+t*2.05],[blX+s*2.55,.98,blZ+t*2.05],.29,.22,T.slate);
    }
    for (const s of sides) {
      addSceneSphere(blX + s * .85, 6.02, blZ, .16, .14, .15, 5, 8, s < 0 ? T.birdBlue : T.wood, 0, 9, [blX + s * .85, 5.88, blZ]);
    }
    // 12 边真圆古铜大钟（整体绑定 part: 8 柔和摆动！）
    const bellPiv = [blX, 3.92, blZ];
    rod([blX, 3.92, blZ], [blX, 3.40, blZ], .08, .08, T.iron, T.iron, 8, 0, 8, bellPiv);
    rod([blX, 3.42, blZ], [blX, 3.16, blZ], .36, .58, T.bronzeBell, T.bronzeBell, 12, 0, 8, bellPiv);
    rod([blX, 3.16, blZ], [blX, 1.52, blZ], .58, 1.12, T.bronzeBell, T.bronzeBell, 14, 0, 8, bellPiv);
    rod([blX, 2.48, blZ], [blX, 2.38, blZ], .84, .88, T.brass, T.brass, 14, 0, 8, bellPiv);
    rod([blX, 1.56, blZ], [blX, 1.38, blZ], 1.16, 1.22, T.brass, T.bronzeBell, 14, 0, 8, bellPiv);
    // 悬吊圆形撞钟大木梁（part: 8）
    const logPiv = [blX + 2.05, 4.00, blZ];
    rod([blX + .86, 2.05, blZ], [blX + 3.25, 2.05, blZ], .20, .19, T.darkWood, T.brass, 10, 0, 8, logPiv);
    for (const rx of [1.45, 2.65]) rod([blX + rx, 2.22, blZ], [blX + rx, 3.98, blZ], .032, .032, T.straw, T.straw, 5, 0, 8, logPiv);

    // 3. 右侧朱门大雄宝殿（石台与双阶石梯 + 朱红圆柱与格子门 + 鎏金寺匾 + 双圆红灯笼 + 蓝瓦坡顶！）
    const tmX = 6.60, tmZ = -3.40;
    addBox([tmX, .55, tmZ], [9.20, 1.10, 6.60], T.stone);
    addBox([tmX, .42, tmZ + 3.70], [5.20, .84, 1.10], T.lanternStone);
    addBox([tmX, .20, tmZ + 4.45], [5.20, .40, .95], T.lanternStone);
    for (const sx of [-2.75, 2.75]) addBox([tmX + sx, .72, tmZ + 4.05], [.32, .85, 1.85], T.lanternStone);
    addBox([tmX, 2.75, tmZ], [7.80, 3.30, 5.20], T.templeRed);
    for (const ox of [-3.6, -1.6, 1.6, 3.6]) rod([tmX + ox, 1.10, tmZ + 2.66], [tmX + ox, 4.40, tmZ + 2.66], .16, .15, T.roof, T.darkWood, 10);
    addBox([tmX, 2.45, tmZ + 2.66], [4.95, 2.65, .14], T.templeRed, { stretch: true });
    addBox([tmX, 4.18, tmZ + 2.76], [2.95, .74, .14], T.darkWood);
    addBox([tmX, 4.18, tmZ + 2.85], [2.42, .44, .06], T.brass);
    for (const ox of [-2.85, 2.85]) {
      rod([tmX + ox, 4.25, tmZ + 2.90], [tmX + ox, 3.92, tmZ + 2.90], .03, .03, T.darkWood, T.darkWood, 5);
      addSceneSphere(tmX + ox, 3.58, tmZ + 2.90, .34, .42, .34, 6, 10, T.lantern, 5);
    }
    templeRoof(tmX,6.64,tmZ,5.30,3.9,2.02);
    for (const u of [-2.71,-1.15,0,1.15,2.71]) {
      const x=tmX+u, z=tmZ+2.766, w=Math.abs(u)>2?1.27:1.048;
      addBox([x,2.79,z],[w,1.66,.072],T.darkWood);
      addBox([x,2.79,z+.047],[w-.12,1.47,.044],T.plaster);
      for (const j of [-1,0,1]) {
        addBox([x+j*w*.231,2.79,z+.09],[.051,1.52,.052],T.templeRed);
        addBox([x,2.79+j*.393,z+.094],[w,.057,.056],T.templeRed);
      }
      addBox([x,1.65,z],[w,.48,.09],T.darkWood);
      addBox([x,1.65,z+.057],[w-.13,.349,.037],T.templeRed);
    }
    for (const s of sides) {
      addBox([tmX+s*3.65,2.57,tmZ+2.71],[.243,2.96,.26],T.roof);
      addBox([tmX+s*2.85,3.10,tmZ+2.9],[.24,.15,.22],T.darkWood);
      rod([tmX+s*2.85,3.1,tmZ+2.9],[tmX+s*2.85,2.81,tmZ+2.9],.035,.065,T.roof);
    }
    addBox([tmX,4.16,tmZ+2.91],[2.31,.389,.062],T.interior);
    for (let i=-2;i<=2;i++) addBox([tmX+i*.39,4.16,tmZ+2.956],[.17,.194,.04],T.brass);
    // 右前石碑与台阶旁木凳
    addBox([tmX + 3.60, .68, tmZ + 6.40], [.92, 1.36, .34], T.lanternStone);
    addBox([tmX - 3.60, .38, tmZ + 5.20], [1.45, .14, .75], T.wood);
    for (const ox of [-.55, .55]) rod([tmX - 3.60 + ox, 0, tmZ + 5.20], [tmX - 3.60 + ox, .35, tmZ + 5.20], .06, .06, T.darkWood, T.darkWood, 6);

    // 4. 中央春日石灯笼（保留 T.lanternStone！）+ 三足青铜香炉与袅袅香烟
    const slX = -.80, slZ = .60;
    addBox([slX, .16, slZ], [1.05, .32, 1.05], T.lanternStone);
    rod([slX, .30, slZ], [slX, 1.98, slZ], .24, .21, T.lanternStone, T.lanternStone, 8);
    addBox([slX, 2.34, slZ], [.76, .64, .76], T.lantern, { tag: 5, stretch: true });
    addSceneCone(slX, 2.66, slZ, 1.06, 1.06, .66, 6, T.lanternStone, 3);
    const incX = -3.40, incZ = 2.40;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      rod([incX + Math.cos(a) * .42, 0, incZ + Math.sin(a) * .42], [incX + Math.cos(a) * .32, .52, incZ + Math.sin(a) * .32], .07, .08, T.bronzeBell, T.bronzeBell, 6);
    }
    rod([incX, .38, incZ], [incX, .96, incZ], .56, .68, T.bronzeBell, T.darkWood, 12);
    for (const ox of [-.18, 0, .18]) rod([incX + ox, .92, incZ], [incX + ox, 1.32, incZ], .018, .016, T.roof, T.brass, 5);
    addSceneSphere(incX, 1.56, incZ, .18, .18, .18, 5, 7, T.smoke, 7, 6, [incX, 1.25, incZ]);

    // 5. 圆柱带节翠绿修竹林（真圆柱竹竿 + 清晰竹节环 + 纤细摇曳羽状竹叶簇！）
    function addFineBamboo(bx,bz,h,tilt) {
      const lean = Math.sin(tilt)*1.63, seed=bx*2.3+bz*.76;
      const at = y=>[bx-lean*y,y,bz];
      rod(at(0),at(h),.117,.048,T.bambooRod,T.bambooRod,7);
      for (let y=h-.21,i=0;y>.3;y-=1.21,i++) {
        const root=at(y), r=.123-.058*y/h;
        rod(at(y-.04),at(y+.038),r,r,T.deepLeaf,T.deepLeaf,6);
        if(y<2.28 || (i>3 && Math.cos(seed+i)<.1)) continue;
        for(const s of sides) {
          const a=seed+i*2.1, w=(1.05+.38*Math.cos(a+s))*(i===0?.84:1);
          const twig=t=>[root[0]+s*w*t,y+(.74+.22*Math.sin(a))*t-.49*t*t,bz+t*.66*Math.sin(a+s)];
          for(let j=0;j<3;j++) rod(twig(j/3),twig((j+1)/3),.036-j*.009,.027-j*.009,T.deepLeaf,T.deepLeaf,4,2,8,root);
          for(let j=0;j<9;j++) {
            const p=twig(.19+j*.10), l=.48+.21*Math.cos(seed+j*4.3);
            const dy=(j%2?.22:-.35)+.19*Math.cos(j+a), dz=.49*Math.sin(j*4+a);
            const tip=[p[0]+s*l,p[1]+dy-.12,p[2]+dz];
            const mid=mix3(p,tip,.42);
            const col=(i+j)%4===0?T.newLeaf:(j%3?T.leaf:T.deepLeaf);
            const b=[mid[0],mid[1]+.17,mid[2]+.082], c=[mid[0],mid[1]-.024,mid[2]-.062];
            foliageFace(p,b,c,col,8,root);
            foliageFace(c,b,tip,col,8,root);
          }
        }
      }
    }
    for (const [bx, bz, h, tilt] of [
      [-12.2,-10.8,8.8, .04],[-10.6,-12.2,9.6,-.03],[-8.8,-11.2,8.4, .05],[-7.0,-12.2,9.4,-.04],
      [ -5.2,-12.6,9.8, .03],[ -3.4,-11.4,8.8,-.03],[-1.6,-12.4,9.6, .04],[  .2,-11.6,9.2,-.04],
      [  2.0,-12.6,9.8, .03],[  4.0,-11.4,8.9,-.05],[ 6.2,-12.8,9.6, .04],[ 8.4,-11.6,9.0,-.03],
      [ 10.6,-12.2,9.2,-.04],[ 12.0,-10.4,8.6, .04],
      [ -2.4, -7.8,8.4, .04],[ -1.1, -6.2,7.8,-.05],[  .1, -8.4,8.8, .03],[  .7, -5.2,7.4,-.04],
      [  1.5, -7.2,8.2, .05],[ -2.6, -4.4,7.2,-.04],[ -1.4, -2.6,7.0, .04],[  .3, -3.2,7.6,-.03],
      [-12.0, -6.8,8.4, .05],[-11.2, -4.0,7.8,-.04],[-11.8, -1.0,7.6, .04],
      [ 11.8, -7.2,8.6,-.05],[ 11.5, -4.2,8.0, .04],[ 11.8, -1.0,7.6,-.04],[ 11.4, 1.8,7.2, .04],
    ]) addFineBamboo(bx, bz, h, tilt);
    // 远竹用细竿和扇形叶枝。三排错开，树梢与近景竹叶交叠，殿前留空。
    for (const [row,count,z] of [[0,29,-14.24],[1,23,-13.29],[2,20,-9.21]]) {
      for(let i=0;i<count;i++) {
        const seed=i*7.72+row*25.31;
        const x=-12.15+(i+.23*Math.sin(seed))*24.3/(count-1);
        const h=7.92+.79*Math.sin(seed*1.61)+.61*Math.cos(seed*.78)+row*.26;
        const lean=.063*Math.sin(seed*2.16), bz=z+.36*Math.cos(seed);
        const at=y=>[x+lean*y,y,bz];
        rod(at(0),at(h),.069+row*.015,.044,T.bambooRod,T.deepLeaf,5,31);
        for(let k=0;k<4;k++) {
          const y=h-.08-k*(1.49+.16*Math.sin(seed)), start=at(y);
          const dir=(i+k)%2?1:-1;
          const point=t=>[start[0]+dir*t*(1.32+.39*Math.cos(seed+k)),y+.92*t-.61*t*t,bz+t*.57*Math.sin(seed+k)];
          for (let j=0;j<2;j++) rod(point(j*.5),point((j+1)*.5),.027,.013,T.deepLeaf,T.deepLeaf,3,31,8,start);
          for (let j=0;j<10;j++) {
            const p=point(.069+j*.096), side=j%2?1:-1;
            const tip=[p[0]+dir*(.52+.193*Math.sin(j+seed)),p[1]+side*.37-.17,p[2]+.29*Math.cos(j*2.1+seed)];
            const edge=mix3(p,tip,.47);
            edge[1]+=.238;
            edge[2]+=.092*side;
            foliageFace(p,edge,tip,T.leaf,8,start);
          }
        }
      }
    }
  }

  /* ==================== 16. 沙漠风塔驿站 (DESERT) ==================== */
  function buildDesertSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      sandTop: [5,5], sandSide: [6,5], palmTrunk: [11,5], palmLeaf: [12,5],
      pondWater: [8,7], adobeWall: [6,10], desertAwning: [7,10], desertRug: [8,10],
      bikeTeal: [5,4], flowerY: [5,1],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层沙漠金沙底座 + 柔缓起伏远沙丘
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.adobeWall);
    addBox([0, -.09, BOARD_CENTER_Z], [BOARD_SIZE, .18, BOARD_SIZE],
      [T.sandSide, T.sandSide, T.sandTop, T.darkWood, T.sandSide, T.sandSide]);
    for (const [x,w,h] of [[-8.5,4.49,2.44],[-3.6,6.8,2.12],[4.2,8.7,3.02]]) {
      addSceneDome(x,0,-12.2,w,2.79,h,18,T.sandTop);
    }

    // 2. 主体土坯沙漠驿站（锯齿女儿墙 + 阶梯拱门与铆钉深木双门 + 暖灯 + 右侧三拱波斯风塔 Badgir！）
    const hX = 2.60, hZ = -6.20, hW = 16.40, hD = 5.40;
    addBox([hX, 2.25, hZ], [hW, 4.50, hD], T.adobeWall);
    addBox([hX, 4.56, hZ + hD * .46], [hW + .15, .20, .56], T.sandSide);
    for (let x = hX - hW * .46; x <= hX + hW * .46; x += 1.48) {
      addBox([x, 4.84, hZ + hD * .46], [.76, .44, .46], T.adobeWall);
    }
    addBox([3.40, 1.85, hZ + hD * .5 + .10], [3.30, 3.70, .36], T.adobeWall);
    addBox([3.40, 3.78, hZ + hD * .5 + .14], [3.65, .24, .46], T.bikeTeal);
    addBox([3.40, 1.48, hZ + hD * .5 + .26], [2.40, 2.95, .20], T.darkWood);
    addBox([3.40, 3.05, hZ + hD * .5 + .26], [1.80, .42, .20], T.darkWood);
    for (let i=-4;i<=4;i++) {
      const h=2.97+.276*Math.sqrt(1-(i/4.3)**2);
      addBox([3.4+i*.26,h*.5,-3.114],[.23,h,.064],i%2?T.darkWood:T.wood);
    }
    for (const y of [.54,1.92,2.72]) {
      addBox([3.4,y,-3.056],[2.42,.116,.08],T.iron);
      for(const s of sides) addSceneSphere(3.4+s*.94,y,-3.006,.052,.052,.03,4,6,T.brass);
    }
    for (const ox of [-.32, .32]) addSceneSphere(3.40 + ox,1.49,-3.016,.096,.096,.09,5,8,T.brass);
    addBox([3.40, .06, hZ + hD * .5 + .68], [3.10, .12, .72], T.stone);
    rod([5.40, 2.62, hZ + hD * .5 + .34], [5.40, 2.02, hZ + hD * .5 + .34], .20, .18, T.lantern, T.brass, 8, 5);
    for (const wx of [-2.4, -.4, 7.6]) addBox([wx, 2.85, hZ + hD * .5 + .06], [.68, 1.15, .16], T.darkWood);
    const twX = 7.40, twZ = hZ - .30;
    addBox([twX, 6.45, twZ], [4.90, 3.90, 3.90], T.adobeWall);
    addBox([twX, 4.78, twZ], [5.15, .28, 4.15], T.bikeTeal);
    addBox([twX, 8.48, twZ], [5.50, .36, 4.40], T.adobeWall);
    addBox([twX,8.22,twZ],[5.19,.119,4.18],T.darkWood);
    for (const y of [5.18,8.04]) addBox([twX,y,twZ],[5.05,.146,4.02],T.sandSide);
    for(const z of [twZ-.83,twZ+.83]) {
      addBox([twX-2.45,6.56,z],[.11,2.06,.73],T.interior);
      addSceneSphere(twX-2.45,7.57,z,.066,.33,.366,6,12,T.interior);
      for(const s of sides) addBox([twX-2.52,6.57,z+s*.441],[.13,2.19,.114],T.sandSide);
    }
    for (const ox of [-1.45, 0.0, 1.45]) {
      for (const s of sides) addBox([twX+ox+s*.45,6.55,twZ+2.027],[.128,2.11,.158],T.sandSide);
      for (let i=0;i<10;i++) {
        const at=t=>[twX+ox+.451*Math.cos(t),7.56+.413*Math.sin(t),twZ+2.027];
        rod(at(i*Math.PI/10),at((i+1)*Math.PI/10),.072,.072,T.sandSide,T.sandSide,6);
      }
      addBox([twX + ox, 6.55, twZ + 1.94], [.78, 2.05, .20], T.interior);
      addSceneSphere(twX + ox, 7.56, twZ + 1.94, .39, .34, .12, 5, 8, T.interior);
      rod([twX + ox, 5.55, twZ + 2.02], [twX + ox, 7.52, twZ + 2.02], .055, .055, T.wood, T.wood, 6);
    }
    for (const ly of [5.4, 7.6]) rod([twX - 2.95, ly, twZ], [twX + 2.95, ly, twZ], .085, .085, T.darkWood, T.darkWood, 7);

    // 3. 左侧赤陶条纹大遮阳篷 + 垂挂风铃 + 双西域波斯毯 + 圆软靠垫 + 铜茶壶托盘
    // 张拉篷布。四个支点绷紧，布面中央和扇贝状前缘自然下垂。
    const awX = -4.80, awZ = .20;
    const canvas = (u,v) => {
      const fold=Math.sin(u*9*Math.PI)**2;
      return [awX+(u-.5)*10.8,4.06-.84*v-.38*Math.sin(Math.PI*v)
        -.17*Math.sin(Math.PI*u)-.066*fold,awZ+(v-.5)*6.33];
    };
    for (const u of [.05,.95]) for(const v of [0,1]) {
      const [x,y,z]=canvas(u,v);
      rod([x,0,z],[x,y+.04,z],.123,.083,T.darkWood);
      rod([x,y-.14,z],[x,y+.14,z],.119,.099,T.brass);
    }
    function cloth(a,b,c) {
      pushSceneTri(a,b,c,T.desertAwning,0,null);
      pushSceneTri(a,c,b,T.desertAwning,0,null);
    }
    for (let i=0;i<54;i++) {
      const u=i/54, next=(i+1)/54;
      for(let j=0;j<7;j++) {
        const a=canvas(u,j/7), b=canvas(next,j/7), c=canvas(u,(j+1)/7), d=canvas(next,(j+1)/7);
        cloth(a,b,c); cloth(b,d,c);
      }
      const edge = t => {
        const p=canvas(t,1);
        p[1]-=.133+.205*Math.sin(9*Math.PI*t)**2;
        p[2]+=.046;
        return p;
      };
      const a=canvas(u,1), b=canvas(next,1), c=edge(u), d=edge(next);
      cloth(a,b,c); cloth(b,d,c);
      rod(c,d,.029,.029,T.straw,T.straw,4);
    }
    const wcX = -1.65, wcZ = awZ + 2.55;
    rod([wcX,3.12,wcZ],[wcX,2.42,wcZ],.021,.021,T.straw);
    rod([wcX - .26, 2.42, wcZ], [wcX + .26, 2.42, wcZ], .035, .035, T.wood, T.wood, 6, 0, 8, [wcX, 2.85, wcZ]);
    for (const ox of [-.18, 0, .18]) rod([wcX + ox, 2.42, wcZ], [wcX + ox, 1.85, wcZ], .028, .028, T.straw, T.brass, 5, 0, 8, [wcX, 2.85, wcZ]);
    addSceneSphere(wcX, 1.62, wcZ, .11, .11, .11, 5, 7, T.bikeTeal, 0, 8, [wcX, 2.85, wcZ]);
    addBox([awX - 2.3, .035, awZ + .4], [3.90, .05, 3.50], T.desertRug, { stretch: true });
    addBox([awX + 2.3, .035, awZ + .4], [3.90, .05, 3.50], T.desertRug, { stretch: true });
    for (const [cx0, cz0, col] of [[-7.8,-1.1,T.roof],[-6.9,1.6,T.bikeTeal],[-2.0,1.6,T.roof],[-1.6,-.9,T.brass]]) {
      addSceneSphere(cx0, .24, cz0, .58, .24, .44, 6, 10, col);
    }
    rod([awX, .06, awZ + .35], [awX, .16, awZ + .35], .72, .74, T.brass, T.brass, 14);
    rod([awX - .14, .16, awZ + .35], [awX - .14, .56, awZ + .35], .14, .20, T.brass, T.brass, 10);
    rod([awX - .14, .56, awZ + .35], [awX - .14, .74, awZ + .35], .16, .08, T.brass, T.brass, 10);
    rod([awX - .02, .38, awZ + .35], [awX + .20, .62, awZ + .35], .038, .022, T.brass, T.brass, 6);
    rod([awX + .34, .16, awZ + .46], [awX + .34, .34, awZ + .46], .09, .10, T.bikeTeal, T.darkWood, 8);

    // 4. 左后两棵绿洲椰枣树（弯曲圆柱树干 + 金黄椰枣果串 + 7 片优雅弧垂羽叶 part: 8！）
    for (const [px0, pz0, h, lean] of [[-11.0, -4.5, 4.9, .12], [-8.6, -6.0, 4.0, -.10]]) {
      const midX = px0 - Math.sin(lean) * h * .48, topX = px0 - Math.sin(lean) * h * .92;
      rod([px0, 0, pz0], [midX, h * .52, pz0], .26, .20, T.palmTrunk, T.palmTrunk, 8);
      rod([midX, h * .50, pz0], [topX, h, pz0], .20, .15, T.palmTrunk, T.palmTrunk, 8);
      for (const [ox, oz] of [[-.22, .18], [.22, -.14]]) addSceneSphere(topX + ox, h - .14, pz0 + oz, .20, .26, .18, 5, 7, T.brass);
      for (let i=0;i<10;i++) {
        const a=i*2.4, c=Math.cos(a), s=Math.sin(a);
        const root=[topX,h,pz0], l=1.91+.49*Math.sin(i*3.2+.85);
        const frond=t=>[topX+l*t*c,h+t*(1.98-2.52*t+.59*Math.sin(i*1.84)),pz0+l*t*s];
        for(let j=0;j<10;j++) {
          const p=frond(j/10), q=frond((j+1)/10);
          rod(p,q,.047-j*.003,.044-j*.003,T.deepLeaf,T.deepLeaf,4,2,8,root);
          for(const side of sides) {
            const reach=side*(.18+.26*Math.sin(Math.PI*j/10));
            foliageFace(p,q,[q[0]+c*.17-s*reach,q[1]-.27,q[2]+s*.17+c*reach],
              i%3?T.leaf:T.deepLeaf,8,root);
          }
        }
      }
    }

    // 5. 右前绿洲石水槽 + 3 只圆润双耳赤陶水罐 + 左前石火塘
    addBox([6.4, .40, 5.2], [3.50, .72, 1.72], T.adobeWall);
    addBox([6.4, .72, 5.2], [2.95, .14, 1.22], T.pondWater, { tag: 17 });
    for(const s of sides) {
      addBox([6.4,.81,5.2+s*.758],[3.64,.19,.283],T.sandSide);
      addBox([6.4+s*1.634,.81,5.2],[.29,.19,1.252],T.sandSide);
      addBox([6.4,.36,5.2+s*.865],[3.46,.138,.064],T.bikeTeal);
    }
    for (const [jx, jz, js] of [[7.6, 2.2, 1.05], [9.1, 2.5, .82], [10.2, 2.8, .66]]) {
      rod([jx, 0, jz], [jx, js * .48, jz], js * .28, js * .48, T.roof, T.roof, 12);
      rod([jx, js * .46, jz], [jx, js * .96, jz], js * .48, js * .22, T.roof, T.roof, 12);
      rod([jx, js * .94, jz], [jx, js * 1.22, jz], js * .22, js * .28, T.adobeWall, T.darkWood, 12);
      rod([jx,.62*js,jz],[jx,.711*js,jz],.433*js,.386*js,T.straw,T.roof,14);
      for(const s of sides) for(let i=0;i<6;i++) {
        const handle=t=>[jx+s*js*(.29+.24*Math.sin(t)),js*(.864+.2*Math.cos(t)),jz];
        rod(handle(i*Math.PI/6),handle((i+1)*Math.PI/6),.052*js,.052*js,T.roof,T.roof,5);
      }
    }
    rod([-10.4, 0, 6.2], [-10.4, .14, 6.2], 1.15, 1.12, T.stone, T.darkWood, 12);
    addSceneSphere(-10.1, .28, 6.1, .32, .24, .32, 5, 8, T.roof);
  }

  /* ==================== 17. 凌晨夜渡码头 (NIGHTFERRY) ==================== */
  function buildNightferrySceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], smoke: [4,2], bikeTeal: [5,4], lhWhite: [10,5],
      teaRoof: [5,7], lifebuoy: [15,7], ferryWater: [9,10], ferryHull: [10,10],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层石砌码头底座 + 前半湿润石板码头 + 后半月色粼粼港湾水面（tag: 17）
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.slate);
    addBox([0, -.06, 5.10], [BOARD_SIZE, .24, 11.80],
      [T.slate, T.slate, T.stone, T.darkWood, T.slate, T.slate]);
    addBox([0, -.16, -7.90], [BOARD_SIZE, .12, 14.20],
      [T.iron, T.iron, T.ferryWater, T.darkWood, T.iron, T.iron], { tag: 17 });
    addBox([0, .10, -.58], [BOARD_SIZE, .20, .48], T.paleStone);
    for (const bx of [-10.2, -3.6, 2.2, 8.8]) {
      rod([bx, .18, -.52], [bx, .62, -.52], .20, .18, T.iron, T.iron, 10);
      rod([bx, .58, -.52], [bx, .70, -.52], .28, .28, T.slate, T.slate, 10);
    }
    addBox([4.40, -.02, -1.25], [2.40, .18, .90], T.stone);
    addBox([4.40, -.18, -2.05], [2.40, .18, .90], T.stone);
    for(let i=0;i<13;i++) addBox([6.4,.214+i*.067,-.684-i*.235],[1.25,.115,.226],T.wood,{rot:[.278,0,0]});
    for(const x of [5.8,7]) {
      for(const y of [.12,.89]) rod([x,y,-.66],[x,y+.834,-3.55],.061,.061,T.metal);
      for(let i=0;i<=3;i++) rod([x,.12+i*.278,-.66-i*.963],[x,.89+i*.278,-.66-i*.963],.044,.044,T.metal);
    }
    addSceneRidgeHill(-7.0, 2.8, -14.1, 6.0, 6.0, 2.2, T.mtnFar, 9, -12.0);
    addSceneRidgeHill( 6.0, 3.2, -14.1, 6.5, 6.5, 2.2, T.mtnFar, 9, -12.0);
    for (let i=0;i<24;i++) {
      if ([3,7,8,13,18,22].includes(i)) continue;
      const x=-11.77+i*1.017, h=.24+.231*(1+Math.cos(i*4.6)), z=-11.94+.309*Math.sin(i);
      addBox([x,h*.5-.052,z],[.86,h+.103,.69],T.slate);
      addBox([x,h,z],[.93,.108,.77],T.teaRoof);
      for (let j=0;j<1+i%3;j++) addBox([x-.234+j*.232,h*.61,z+.357],[.124,.124,.047],T.lantern,{tag:35});
    }

    // 2. 左侧木质候船售票亭（青瓦坡屋顶 tiledRoof + 暖光售票窗 + 船期牌 + 双暖灯 + 长椅）
    const pvX = -7.20, pvZ = 2.40;
    addBox([pvX, .14, pvZ], [6.80, .22, 4.20], T.stone);
    for (const ox of [-3.05, 3.05]) for (const oz of [-1.75, 1.75]) {
      rod([pvX + ox, .24, pvZ + oz], [pvX + ox, 3.45, pvZ + oz], .14, .13, T.darkWood, T.darkWood, 8);
    }
    addBox([pvX, 1.72, pvZ - 1.75], [6.20, 2.95, .24], T.wood);
    addBox([pvX - 1.2, 2.05, pvZ - 1.56], [2.10, 1.45, .14], T.win, { stretch: true, tag: 4 });
    addBox([pvX + 1.5, 2.25, pvZ - 1.56], [1.65, 1.10, .12], T.darkWood);
    tiledRoof(pvX, 5.05, pvZ, 7.80, 2.85, 1.54, 7, 14, false, true);
    for(const s of sides) {
      addBox([pvX,3.39,pvZ+s*1.75],[6.55,.244,.23],T.darkWood);
      for (const t of sides) {
        const x=pvX+3.05*t,z=pvZ+s*1.75;
        rod([x,.23,z],[x,.59,z],.201,.172,T.slate);
        rod([x,2.76,z],[x-.67*t,3.39,z],.072,.072,T.darkWood);
      }
      addBox([pvX,3.58,pvZ+s*2.77],[7.87,.177,.196],T.teaRoof);
    }
    for (let i=-8;i<=8;i++) for (const s of sides)
      rod([pvX+i*.472,5.21,pvZ],[pvX+i*.472,3.66,pvZ+s*2.85],.063,.067,T.teaRoof,T.teaRoof,6);
    addBox([pvX-1.2,1.33,pvZ-1.37],[2.58,.13,.59],T.darkWood);
    for(let i=-1;i<=1;i++) addBox([pvX-1.2+i*1.07,2.05,pvZ-1.461],[.079,1.48,.092],T.darkWood);
    for(let i=0;i<4;i++) {
      addBox([pvX+1.36,2.59-.22*i,pvZ-1.482],[.899,.064,.039],T.straw);
      addBox([pvX+2.032,2.59-.22*i,pvZ-1.482],[.236,.065,.039],T.plaster);
    }
    for (const ox of [-2.3, 2.3]) {
      rod([pvX + ox, 3.35, pvZ + 1.5], [pvX + ox, 2.98, pvZ + 1.5], .03, .03, T.iron, T.iron, 5);
      addBox([pvX + ox, 2.68, pvZ + 1.5], [.44, .58, .44], T.lantern, { tag: 5, stretch: true });
    }
    for(let i=-1;i<=1;i++) addBox([pvX,.82,pvZ+.55+i*.413],[4.6,.147,.378],T.wood);
    for(const x of [pvX-1.95,pvX+1.95]) addBox([x,.694,pvZ+.55],[.169,.136,1.22],T.darkWood);
    for (const ox of [-1.95, 1.95]) rod([pvX + ox, .24, pvZ + .55], [pvX + ox, .80, pvZ + .55], .09, .09, T.darkWood, T.darkWood, 8);

    // 3. 码头双暖黄灯柱 + 复古曲线候船双椅 + 右侧货箱木架与 12 边真圆红白救生圈！
    for (const [lx, lz] of [[-1.50, .20], [7.20, .20]]) {
      rod([lx, .06, lz], [lx, 3.55, lz], .13, .10, T.darkWood, T.darkWood, 8);
      rod([lx, 3.45, lz], [lx, 3.45, lz - .66], .065, .055, T.iron, T.iron, 6);
      addBox([lx, 3.12, lz - .64], [.52, .62, .52], T.lantern, { tag: 5, stretch: true });
      addSceneCone(lx, 3.44, lz - .64, .50, .50, .24, 4, T.darkWood);
    }
    for (const chx of [-4.2, -2.3]) {
      addBox([chx, .58, 6.2], [1.48, .18, 1.32], T.bikeTeal);
      addBox([chx, 1.24, 5.6], [1.48, 1.18, .18], T.bikeTeal, { rot: [-.14, 0, 0] });
      for (const ox of [-.64, .64]) {
        rod([chx + ox, .06, 6.7], [chx + ox, .84, 6.7], .048, .048, T.iron, T.iron, 6);
        rod([chx + ox, .06, 5.7], [chx + ox, .84, 5.7], .048, .048, T.iron, T.iron, 6);
        rod([chx + ox, .84, 5.65], [chx + ox, .84, 6.75], .052, .052, T.darkWood, T.darkWood, 6);
      }
    }
    addBox([9.8, .62, 2.6], [3.2, 1.15, 1.5], T.darkWood);
    addBox([9.2, 1.48, 2.5], [1.25, .75, 1.15], T.wood);
    for(const s of sides) {
      addBox([9.8+s*1.31,.63,2.6],[.125,1.19,1.55],T.metal);
      addBox([9.8,.64+s*.39,3.367],[3.235,.092,.101],T.wood);
      addBox([9.2+s*.38,1.505,2.50],[.073,.796,1.217],T.straw);
    }
    for (const rx of [9.6, 11.2]) rod([rx, .06, 1.8], [rx, 2.75, 1.8], .09, .08, T.darkWood, T.darkWood, 8);
    addBox([10.4, 2.72, 1.8], [1.85, .14, .16], T.darkWood);
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      rod([10.4 + Math.cos(a0) * .52, 2.02 + Math.sin(a0) * .52, 1.94],
          [10.4 + Math.cos(a1) * .52, 2.02 + Math.sin(a1) * .52, 1.94],
          .13, .13, i % 3 === 0 ? T.plaster : T.lifebuoy, T.lifebuoy, 6);
    }

    // 4. 水面：摇晃钟形航标浮标（part: 2）+ 尖艏双层暖窗夜渡客船（part: 2 随波起伏！）
    const byPiv = [.6, 0, -4.6];
    rod([.6, -.10, -4.6], [.6, .34, -4.6], .68, .58, T.roof, T.roof, 12, 0, 2, byPiv);
    for (const ox of [-.34, .34]) rod([.6 + ox, .32, -4.6], [.6 + ox * .35, 1.48, -4.6], .05, .04, T.metal, T.metal, 6, 0, 2, byPiv);
    addSceneCone(.6, .76, -4.6, .24, .24, .36, 8, T.brass, 0, null, 2, byPiv);
    addSceneSphere(.6, 1.62, -4.6, .18, .18, .18, 6, 8, T.lantern, 5, 2, byPiv);

    const frX = 6.20, frZ = -4.90, frPiv = [frX, 0, frZ];
    // 按横剖面放样，船艏收尖，船艉略窄。甲板和护栏共用同一条舷线。
    const stations=[[-4.78,.025],[-4.15,.88],[-3.27,1.39],[-2.58,1.53],[2.96,1.53],[3.68,1.364],[3.99,1.097]];
    const edge=(i,s,h,k=1)=>[frX+stations[i][0]*(.76+.24*k),h,frZ+s*stations[i][1]*k];
    const panel=(a,b,c,d,tile)=>{
      const inner=[frX,.5,frZ];
      pushSceneTri(a,b,c,tile,0,inner,null,2,frPiv);
      pushSceneTri(a,c,d,tile,0,inner,null,2,frPiv);
    };
    const rail=(a,b,r,tile)=>rod(a,b,r,r,tile,tile,6,0,2,frPiv);
    for(let i=0;i<stations.length-1;i++) {
      panel(edge(i,-1,1.04),edge(i,1,1.04),edge(i+1,1,1.04),edge(i+1,-1,1.04),T.wood);
      for(const s of sides) {
        for (const [h0,h1,k0,k1,tile] of [[-.19,.19,.71,.86,T.roof],[.19,.83,.86,1,T.slate],[.83,1.04,1,1,T.plaster]]) {
          panel(edge(i,s,h0,k0),edge(i+1,s,h0,k0),edge(i+1,s,h1,k1),edge(i,s,h1,k1),tile);
        }
        rail(edge(i,s,.78),edge(i+1,s,.78),.055,T.iron);
        if(i!==3) {
          rail(edge(i,s,1.03),edge(i,s,1.54),.032,T.metal);
          rail(edge(i,s,1.54),edge(i+1,s,1.54),.039,T.plaster);
        }
      }
    }
    for(const i of [0,6]) panel(edge(i,-1,-.19,.71),edge(i,1,-.19,.71),edge(i,1,1.04),edge(i,-1,1.04),T.slate);
    for(const s of sides) {
      for(const i of [3,6]) rail(edge(i,s,1.03),edge(i,s,1.54),.032,T.metal);
      for(const u of [-2.72,-1.72,-.72,1.67,2.67]) {
        const x=frX+u;
        rod([x,.51,frZ+s*1.39],[x,.51,frZ+s*1.54],.226,.208,T.iron,T.metal,12,0,2,frPiv);
        rod([x,.51,frZ+s*1.54],[x,.51,frZ+s*1.555],.106,.106,T.interior,T.interior,12,0,2,frPiv);
      }
    }
    const onDeck={part:2,pivot:frPiv};
    addBox([frX,2.58,frZ],[5.99,.149,2.67],T.slate,onDeck);
    addBox([frX-.85,3.46,frZ],[2.76,.124,2.05],T.darkWood,onDeck);
    for(const s of sides) {
      addBox([frX,1.446,frZ+s*1.169],[5.51,.114,.076],T.bikeTeal,onDeck);
      addBox([frX-2.783,1.884,frZ+s*.486],[.079,.703,.684],T.win,{...onDeck,tag:4,stretch:true});
      rail([frX-1.72,2.65,frZ+s*.95],[frX-1.72,3.43,frZ+s*.95],.048,T.iron);
    }
    rail([frX-.96,3.5,frZ],[frX-.96,4.46,frZ],.045,T.metal);
    addSceneSphere(frX-.96,4.53,frZ,.099,.122,.099,5,8,T.lantern,5,2,frPiv);
    addBox([frX, 1.82, frZ], [5.50, 1.52, 2.30], T.ferryHull, { stretch: true, tag: 14, part: 2, pivot: frPiv });
    for (let wi = -2; wi <= 2; wi++) {
      addBox([frX + wi * .96, 1.92, frZ + 1.18], [.62, .68, .06], T.win, { tag: 4, stretch: true, part: 2, pivot: frPiv });
    }
    addBox([frX - .85, 2.96, frZ], [2.45, .92, 1.75], T.plaster, { part: 2, pivot: frPiv });
    addBox([frX - .85, 3.00, frZ + .90], [1.85, .50, .08], T.win, { tag: 4, stretch: true, part: 2, pivot: frPiv });
    rod([frX + 1.25, 2.60, frZ], [frX + 1.25, 3.85, frZ], .36, .34, T.roof, T.iron, 10, 0, 2, frPiv);
    rod([frX + 1.25, 3.82, frZ], [frX + 1.25, 4.02, frZ], .38, .38, T.iron, T.iron, 10, 0, 2, frPiv);
    addSceneSphere(frX + 1.25, 4.38, frZ, .24, .22, .24, 5, 8, T.smoke, 7, 6, [frX + 1.25, 4.05, frZ]);
    rod([frX + 3.45, 1.05, frZ], [frX + 3.45, 2.75, frZ], .045, .035, T.metal, T.brass, 6, 0, 2, frPiv);
    addBox([frX + 3.92, 2.48, frZ], [.92, .38, .06], T.roof, { part: 8, pivot: [frX + 3.45, 2.48, frZ] });
  }

  /* ==================== 18. 雨夜玻璃温室 (GREENHOUSE) ==================== */
  // Glass and steam are drawn after opaque geometry, without depth writes.
  function translucentSheet(a,b,c,d,tile,tag) {
    const center=mix3(a,b,.5);
    pushSceneTri(a,b,c,tile,tag,null,[[0,0],[1,0],[1,1]],0,center);
    pushSceneTri(a,c,d,tile,tag,null,[[0,0],[1,1],[0,1]],0,center);
  }

  function buildGreenhouseSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      flowerP: [6,1], flowerY: [5,1], pineForest: [3,5], bikeTeal: [5,4], lhWhite: [10,5],
      ghGlass: [11,10], potPlant: [12,10], fanTeal: [5,8], pondLotus: [11,8],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层底座 + 严格区分温室石砖地板与室外雨夜针叶林地
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.slate);
    addBox([-.80, -.09, 1.40], [24.40, .18, 19.20],
      [T.slate, T.slate, T.stone, T.darkWood, T.slate, T.slate]);
    addBox([0, -.09, -11.60], [BOARD_SIZE, .18, 6.80],
      [T.dirt, T.dirt, T.pineForest, T.darkWood, T.dirt, T.dirt]);
    addBox([12.20, -.09, 1.40], [1.60, .18, 19.20],
      [T.dirt, T.dirt, T.pineForest, T.darkWood, T.dirt, T.dirt]);
    for (const [px0, pz0, h] of [[-9.8,-11.5,5.8],[-5.8,-12.2,6.4],[-1.2,-11.8,5.6],[3.6,-12.4,6.2],[8.6,-11.6,6.0],[12.2,-4.0,4.6],[12.2,4.2,4.4]]) {
      rod([px0, 0, pz0], [px0, h * .28, pz0], .16, .11, T.darkWood, T.darkWood, 6);
      addSceneCone(px0, h * .18, pz0, 1.38, 1.38, h * .52, 7, T.pineForest);
      addSceneCone(px0, h * .46, pz0, 1.04, 1.04, h * .46, 7, T.pine);
      addSceneCone(px0, h * .70, pz0, .70, .70, h * .36, 7, T.pineForest);
    }
    addSceneRidgeHill(-7.5, 5.2, -14.4, 6.0, 6.0, 2.2, T.mtnFar, 9, -12.4);
    addSceneRidgeHill( 6.5, 5.6, -14.4, 6.2, 6.2, 2.2, T.mtnFar, 9, -12.4);

    // 2. 维多利亚铁艺温室骨架（延伸右壁至最右前角 Z = +10.72！）+ 中央双开玻璃门 + 真圆旋转换气扇
    const wallZ = -8.20;
    translucentSheet([-11.4,0,wallZ],[11.4,0,wallZ],[11.4,8.2,wallZ],[-11.4,8.2,wallZ],T.ghGlass,26);
    translucentSheet([11.4,0,wallZ],[11.4,0,10.68],[11.4,8.2,10.68],[11.4,8.2,wallZ],T.ghGlass,26);
    translucentSheet([-11.4,8.2,wallZ],[11.4,8.2,wallZ],[11.4,9.55,-5.2],[-11.4,9.55,-5.2],T.ghGlass,26);
    addBox([0,.28,wallZ],[23,.56,.32],T.slate);
    addBox([11.4,.28,1.24],[.32,.56,19],T.slate);
    for(const s of sides) {
      addBox([s*1.87,2.82,wallZ+.167],[.11,5.64,.11],T.bikeTeal);
      for(const y of [.46,3.32,5.5]) addBox([s*.94,y,wallZ+.176],[1.87,.104,.12],T.bikeTeal);
      rod([s*11.35,6.64,wallZ],[s*9.72,8.2,wallZ],.062,.062,T.slate);
      rod([s*5.8,9.54,-5.2],[s*5.8,9.54,-4.6],.084,.084,T.slate);
    }
    for (const gx of [-11.4, -7.6, -3.8, -2.0, 2.0, 5.8, 9.2, 11.4]) rod([gx, 0, wallZ], [gx, 8.20, wallZ], .11, .11, T.slate, T.slate, 6);
    addBox([0, 8.20, wallZ], [23.2, .22, .28], T.slate);
    addBox([0, 5.60, wallZ], [23.2, .16, .20], T.slate);
    addBox([0, 1.10, wallZ], [23.2, .18, .22], T.slate);
    addBox([0, 9.55, -5.20], [23.2, .20, .24], T.slate);
    for (const gx of [-11.4, -5.8, 0.0, 5.8, 11.4]) rod([gx, 8.20, wallZ], [gx, 9.55, -5.20], .09, .09, T.slate, T.slate, 6);
    for (const rz of [-4.2, -.2, 3.8, 7.6, 10.68]) rod([11.40, 0, rz], [11.40, 8.20, rz], .11, .11, T.slate, T.slate, 6);
    addBox([11.40, 8.20, 1.24], [.22, .22, 19.00], T.slate);
    addBox([11.40, 5.60, 1.24], [.18, .16, 19.00], T.slate);
    addBox([11.40, 1.10, 1.24], [.18, .18, 19.00], T.slate);
    addBox([0, 2.90, wallZ + .10], [.14, 5.80, .16], T.slate);
    for (const ox of [-.24, .24]) addBox([ox, 2.70, wallZ + .18], [.22, .08, .08], T.brass);
    const gfX = 8.60, gfY = 6.20, gfZ = wallZ + .18, gfP = [gfX, gfY, gfZ + .16];
    addBox([gfX, gfY, gfZ], [2.10, 2.10, .24], T.slate);
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2, a1 = ((i + 1) / 14) * Math.PI * 2;
      rod([gfX + Math.cos(a0) * .82, gfY + Math.sin(a0) * .82, gfZ + .14],
          [gfX + Math.cos(a1) * .82, gfY + Math.sin(a1) * .82, gfZ + .14], .07, .07, T.fanTeal, T.fanTeal, 6);
    }
    rod([gfX, gfY, gfZ + .08], [gfX, gfY, gfZ + .22], .18, .16, T.iron, T.iron, 10, 0, 11, gfP);
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI * .5;
      addBox([gfX + Math.cos(ang) * .42, gfY + Math.sin(ang) * .42, gfZ + .16], [.66, .20, .05], T.metal,
        { rot: [.22, .12, ang], part: 11, pivot: gfP });
    }

    // 3. 两盏圆罩温暖垂吊植物生长灯 + 4 只垂吊藤蔓花篮（part: 8 微摆！）
    for (const lx of [-5.80, 5.80]) {
      rod([lx, 6.42, -4.60], [lx, 9.55, -4.60], .042, .042, T.iron, T.iron, 6);
      rod([lx,6.48,-4.6],[lx,6.74,-4.6],.31,.26,T.metal);
      rod([lx,6.14,-4.6],[lx,6.21,-4.6],1.16,1.16,T.brass,T.darkWood,20);
      rod([lx, 6.18, -4.60], [lx, 6.48, -4.60], 1.15, .52, T.darkWood, T.darkWood, 12);
      addSceneSphere(lx, 6.08, -4.60, .62, .22, .62, 6, 12, T.lantern, 5);
    }
    for (const [hx, hz] of [[-9.2, -5.0], [-2.8, -5.2], [2.8, -5.2], [9.2, -5.0]]) {
      const hp=[hx,9.55,-5.2];
      for(const s of sides) rod(hp,[hx+s*.44,6.79,hz],.023,.022,T.iron,T.iron,5,0,8,hp);
      rod([hx,6.32,hz],[hx,6.82,hz],.34,.54,T.potPlant,T.darkWood,12,0,8,hp);
      rod([hx,6.73,hz],[hx,6.84,hz],.58,.58,T.brass,T.darkWood,12,0,8,hp);
      for(let i=0;i<9;i++) {
        const a=i*2.4, dx=Math.cos(a), dz=Math.sin(a), l=.94+.48*Math.sin(i+hx);
        const vine=t=>[hx+dx*(.67+.095*Math.sin(t*5)),6.93-t*l,hz+dz*.68];
        rod([hx,6.81,hz],vine(0),.042,.034,T.leaf,T.leaf,5,2,8,hp);
        for(let j=0;j<6;j++) {
          const p=vine(j/6), q=vine((j+1)/6), s=j%2?1:-1;
          rod(p,q,.028,.014,T.leaf,T.leaf,4,2,8,hp);
          const tip=[p[0]+.30*s,p[1]-.267,p[2]+.19*dz];
          foliageFace(p,[p[0]+.252*s,p[1]+.068,p[2]+.116],tip,j%3?T.leaf:T.newLeaf,8,hp);
        }
      }
    }

    function addPotSpecimen(px,baseY,pz,kind) {
      const pot=kind%2===0?T.potPlant:T.slate;
      rod([px,baseY,pz],[px,baseY+.54,pz],.28,.38,pot,T.darkWood,12);
      rod([px,baseY+.48,pz],[px,baseY+.58,pz],.41,.41,pot,T.darkWood,12);
      const stem=[px,baseY+.57,pz], shape=kind%3;
      for(let i=0;i<12;i++) {
        const a=i*2.4+px, x=Math.cos(a), z=Math.sin(a);
        const reach=(.82-.027*i)*(shape===1?.80:1);
        const h=(shape===1?.73:.26)+.063*i;
        const tip=[px+x*reach,stem[1]+h,pz+z*reach];
        const mid=mix3(stem,tip,.58), w=shape===1?.143:.208;
        mid[1]+=.128;
        const l=[mid[0]-z*w,mid[1]-.088,mid[2]+x*w], r=[mid[0]+z*w,mid[1]-.088,mid[2]-x*w];
        for(const p of [l,r]) {
          const col=i<4?T.deepLeaf:i%3?T.leaf:T.newLeaf;
          foliageFace(stem,p,mid,col,0,null);
          foliageFace(mid,p,tip,col,0,null);
        }
      }
      if(shape===1) return;
      for(let j=-1;j<=1;j++) {
        const head=[px+j*.266,baseY+1.69-.18*Math.abs(j),pz+.13*Math.cos(px+j)];
        rod(stem,head,.026,.018,T.leaf,T.leaf,5);
        for(let k=0;k<5;k++) {
          const a=k*1.257;
          addSceneSphere(head[0]+Math.cos(a)*.121,head[1]+Math.sin(a)*.09,head[2]-Math.sin(a)*.076,
            .105,.091,.091,3,6,shape===0?T.flowerP:T.lhWhite);
        }
        addSceneSphere(head[0],head[1]+.04,head[2]+.06,.099,.09,.086,4,6,T.flowerY);
      }
    }
    function addPlantBench(bx, bz) {
      addBox([bx, 2.35, bz], [7.60, .18, 1.49], T.wood);
      addBox([bx, 1.05, bz + 1.32], [7.60, .18, 2.46], T.wood);
      for (const [y,z] of [[2.26,bz+.70],[.96,bz+2.51]]) addBox([bx,y,z],[7.71,.142,.16],T.darkWood);
      for (const ox of [-3.5, 0.0, 3.5]) {
        for(const off of [-.61,.58,2.34]) rod([bx+ox,0,bz+off],[bx+ox,off>1?1.05:2.35,bz+off],.08,.08,T.metal);
      }
      for (let i = -2; i <= 2; i++) {
        addPotSpecimen(bx + i * 1.48, 2.44, bz, i + 4);
        addPotSpecimen(bx + i * 1.48, 1.14, bz + 1.73, i + 8);
      }
    }
    addPlantBench(-7.40, -4.80);
    addPlantBench( 7.40, -4.80);
    for (const x of [-10.33,10.33]) {
      rod([x,0,.1],[x,.71,.1],.49,.42,T.darkWood,T.wood,12);
      addPotSpecimen(x,.70,.1,1);
    }
    for (const x of [5.52,8.72]) {
      for(const z of [4.81,5.67]) addBox([x,.381,z],[.157,.76,.16],T.metal);
      addBox([x,.49,5.24],[.14,.124,1.02],T.darkWood);
    }
    for(let i=-1;i<=1;i++) addBox([7.12,.794,5.24+.39*i],[4.11,.14,.358],T.wood);

    // 5. 中央园艺木工作台 + 长嘴青绿浇水壶 + 圆箍木雨水桶 + 叠放红陶盆 + 前景双园艺小圆凳
    addBox([0.0, 1.24, -1.60], [4.80, .18, 2.15], T.wood);
    addBox([0.0, .45,  -1.60], [4.40, .12, 1.85], T.wood);
    for (const ox of [-2.1, 2.1]) for (const oz of [-.85, .85]) rod([ox, 0, -1.60 + oz], [ox, 1.24, -1.60 + oz], .09, .09, T.darkWood, T.darkWood, 7);
    addPotSpecimen(-1.15, 1.33, -1.60, 0);
    addPotSpecimen( .20,  1.33, -1.55, 1);
    rod([1.52, 1.33, -1.55], [1.52, 1.92, -1.55], .32, .28, T.bikeTeal, T.slate, 12);
    rod([1.76, 1.56, -1.55], [2.36, 1.98, -1.55], .065, .042, T.bikeTeal, T.brass, 7);
    for(let i=0;i<8;i++) {
      const at=t=>[1.28-.28*Math.sin(t),1.68+.23*Math.cos(t),-1.55];
      rod(at(i*Math.PI/8),at((i+1)*Math.PI/8),.037,.037,T.bikeTeal);
    }
    rod([-10.2, 0, 3.60], [-10.2, 1.85, 3.60], .86, .92, T.darkWood, T.ghGlass, 14);
    for (const by of [.42, 1.36]) rod([-10.2, by, 3.60], [-10.2, by + .10, 3.60], .94, .94, T.slate, T.slate, 14);
    for (const [px, py] of [[-7.8, 0], [-7.8, .48], [-6.7, 0]]) rod([px, py, 3.60], [px, py + .50, 3.60], .28, .38, T.roof, T.darkWood, 10);
    for (const sx of [-7.6, -5.8]) {
      rod([sx, .66, 6.2], [sx, .76, 6.2], .52, .52, sx < -6.5 ? T.wood : T.slate, T.wood, 12);
      for (const ox of [-.34, .34]) for (const oz of [-.34, .34]) rod([sx + ox * 1.1, 0, 6.2 + oz * 1.1], [sx + ox, .68, 6.2 + oz], .04, .04, T.darkWood, T.darkWood, 5);
    }
  }

  /* ==================== 19. 山间露天温泉 (HOTSPRING) ==================== */
  function buildHotspringSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      smoke: [4,2], bikeTeal: [5,4], lhWhite: [10,5], pineForest: [3,5], fire: [15,1],
      teaRoof: [5,7], shoji: [6,7], norenBlue: [7,7], lanternStone: [11,7], bambooRod: [12,7],
      kettleCast: [14,6], onsenWater: [13,10], grassSide: [6,0],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);

    // 1. 三层山林温泉底座 + 宽阔椭圆乳青冒气露天汤池（addSceneDome 告别双矩形！）
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([0, -.09, BOARD_CENTER_Z], [BOARD_SIZE, .18, BOARD_SIZE],
      [T.dirt, T.dirt, T.dirt, T.darkWood, T.dirt, T.dirt]);
    addSceneDome(-1.20, .010, -.40, 7.60, 6.20, .024, 26, T.onsenWater, 17);
    // 入池天然石阶（两处）
    for (const [sx, sz] of [[-5.6, 5.2], [3.2, 4.6]]) {
      addBox([sx, .09, sz], [2.10, .16, .95], T.lanternStone);
      addBox([sx - .25, .02, sz - .82], [1.95, .12, .82], T.stone);
    }
    // 两处踏步留出开口，外圈叠低石和苔石，避开出水口。
    for(let i=0;i<33;i++) {
      const a=i*Math.PI*2/33+.024*Math.sin(i*1.72);
      if ((a>.83 && a<1.21)||(a>1.96 && a<2.34)) continue;
      const dx=Math.cos(a), dz=Math.sin(a), offset=.22*Math.sin(i*4.22);
      const x=-1.2+dx*(7.61+offset), z=-.4+dz*(6.17+offset);
      const h=.36+.24*(1+Math.sin(i*1.68))+(dz<-.41?.25:0);
      const w=.874+.18*Math.cos(i*2.6);
      addSceneSphere(x,h*.28,z,w,h,.87*w,6,9,T.stone,28);
      if (i%3!==1) {
        addSceneSphere(x+dx*.65+.29,.14,z+dz*.71,.63,.38,.56,5,8,T.lanternStone,28);
        if (i%3===0) addSceneSphere(x+.15,h*.98,z,.64*w,h*.34,.54*w,5,8,T.deepLeaf,29);
      }
    }
    // 水汽沿水面缓慢散开，反光和浮沫由水面材质生成。
    rod([-8.8,0,-2.6],[-8.8,1.85,-2.6],.11,.09,T.bambooRod);
    rod([-8.9,1.58,-2.6],[-6.6,1.12,-2.6],.17,.148,T.bambooRod,T.darkWood,12);
    rod([-6.6,1.12,-2.6],[-6.6,.02,-2.6],.085,.11,T.onsenWater,T.onsenWater,8,16);
    for(const [x,z,w,h] of [[-4.8,-2.1,2,2.61],[-.3,-3.2,2.71,2.78],[3.1,-1.2,1.79,2.4],
        [-2.9,1.61,2.21,2.1],[1.66,2.78,1.85,1.71],[-1,.11,2.28,1.93]]) {
      const p=(s,y)=>[x+s*w,y,z];
      translucentSheet(p(-1,.034),p(1,.034),p(1,h),p(-1,h),T.smoke,27);
    }

    // 2. 左右六角春日石灯笼 + 竹木毛巾架 + 原木长凳 + 桧木圆桶 + 漂浮清酒托盘 + 炭火煮茶铁壶！
    for (const [lx, lz] of [[-8.6, 1.2], [5.8, -1.8]]) {
      addBox([lx, .14, lz], [.96, .28, .96], T.lanternStone);
      rod([lx, .26, lz], [lx, 1.80, lz], .21, .19, T.lanternStone, T.lanternStone, 8);
      addBox([lx, 2.12, lz], [.68, .58, .68], T.lantern, { tag: 5, stretch: true });
      addSceneCone(lx, 2.42, lz, .94, .94, .58, 6, T.lanternStone, 3);
    }
    for (const ox of [-11.0, -9.4]) rod([ox, 0, 7.6], [ox, 1.32, 7.6], .065, .06, T.darkWood, T.darkWood, 6);
    rod([-11.15, 1.24, 7.6], [-9.25, 1.24, 7.6], .055, .055, T.wood, T.wood, 6);
    addBox([-10.55, .78, 7.6], [.62, .90, .18], T.plaster);
    addBox([ -9.85, .82, 7.6], [.56, .82, .18], T.bikeTeal);
    // 泡汤原木长凳 + 桧木圆汤桶 + 浮盘清酒壶
    rod([6.5, .48, 8.2], [10.3, .48, 8.2], .34, .34, T.wood, T.darkWood, 10);
    for (const ox of [7.2, 9.6]) addBox([ox, .14, 8.2], [.42, .28, .68], T.stone);
    rod([8.2, 0, 5.6], [8.2, .86, 5.6], .52, .58, T.wood, T.onsenWater, 12);
    for (const by of [.24, .64]) rod([8.2, by, 5.6], [8.2, by + .06, 5.6], .59, .59, T.brass, T.brass, 12);
    addBox([-.6, .08, 1.4], [.96, .08, .68], T.wood, { part: 2, pivot: [-.6, .05, 1.4] });
    rod([-.8, .12, 1.4], [-.8, .48, 1.4], .11, .06, T.plaster, T.plaster, 8, 0, 2, [-.6, .05, 1.4]);
    rod([-.35, .12, 1.45], [-.35, .24, 1.45], .07, .08, T.plaster, T.plaster, 8, 0, 2, [-.6, .05, 1.4]);
    // 炭火煮茶石炉 + 立体铸铁茶壶
    addBox([9.5, .36, 2.6], [1.42, .68, 1.42], T.stone);
    addSceneCone(9.5, .70, 2.6, .34, .34, .32, 7, T.fire, 6, null, 5, [9.5, .72, 2.6]);
    addSceneSphere(9.5, 1.18, 2.6, .42, .32, .42, 6, 10, T.kettleCast);
    rod([9.5, 1.44, 2.6], [9.5, 1.56, 2.6], .16, .10, T.kettleCast, T.brass, 8);
    rod([9.88, 1.20, 2.6], [10.12, 1.38, 2.6], .06, .04, T.kettleCast, T.kettleCast, 6);

    // 3. 右后方日式温泉旅馆（木缘侧游廊 + 暖光障子门 + 蓝布暖帘 + 双挂灯 + 蓝青瓦坡顶 tiledRoof！）
    const ryX = 8.40, ryZ = -6.80;
    addBox([ryX, .24, ryZ + .65], [8.60, .48, 6.40], T.darkWood);
    addBox([ryX, 1.95, ryZ], [7.80, 3.40, 5.20], T.wood);
    for (const s of [-1,1]) {
      const x=ryX+s*3.91, z=ryZ+.35;
      pushSceneTri([x,3.62,z-3.52],[x,3.62,z+3.52],[x,5.54,z],T.darkWood,0,[ryX,3.8,z]);
      addBox([x,3.64,z],[.14,.184,6.93],T.darkWood);
    }
    for (const ox of [-2.11,2.11]) {
      const x=ryX+ox, z=ryZ+2.711;
      addBox([x,1.97,z-.09],[2.49,2.26,.14],T.plaster,{tag:14});
      for(let i=-3;i<=3;i++) addBox([x+i*.41,1.97,z],[i%3?.049:.124,2.39,.091],T.darkWood);
      for(let i=-2;i<=2;i++) addBox([x,1.97+i*.55,z],[2.55,.072,.098],T.darkWood);
      addBox([x,3.285,z],[2.67,.165,.148],T.darkWood);
    }
    for(const s of [-1,1]) {
      addBox([ryX+s*.39,1.77,ryZ+2.64],[.764,2.54,.114],T.darkWood);
      addBox([ryX+s*.457,2.82,ryZ+3.45],[.878,.91,.08],T.norenBlue,{part:8,pivot:[ryX,3.31,ryZ+3.45]});
      rod([ryX+s*2.81,3.79,ryZ+3.45],[ryX+s*2.81,2.75,ryZ+3.45],.091,.096,T.iron);
      rod([ryX+s*2.81,2.85,ryZ+3.45],[ryX+s*2.81,3.34,ryZ+3.45],.234,.234,T.lantern,T.metal,12,5);
    }
    addBox([ryX,3.41,ryZ+3.45],[7.84,.22,.24],T.darkWood);
    for(let j=0;j<5;j++) addBox([ryX,.491,ryZ+2.745+j*.24],[8.42,.053,.223],T.wood);
    addBox([ryX,.143,ryZ+4.14],[2.49,.28,.661],T.darkWood);
    for(let i=0;i<9;i++) {
      const at=t=>[9.5+.38*Math.cos(t),1.28+.59*Math.sin(t),2.6];
      rod(at(i*Math.PI/9),at((i+1)*Math.PI/9),.044,.044,T.kettleCast);
    }
    for (const ox of [-3.9, 3.9]) rod([ryX + ox, .48, ryZ + 3.45], [ryX + ox, 3.72, ryZ + 3.45], .12, .12, T.darkWood, T.darkWood, 8);
    for (const s of [-1,1]) for(let i=0;i<=20;i++) {
      const x=ryX-4.70+i*.47;
      rod([x,5.733,ryZ+.35],[x,3.866,ryZ+.35+s*3.60],.059,.064,T.teaRoof,T.teaRoof,6,30);
    }
    tiledRoof(ryX, 5.56, ryZ + .35, 9.60, 3.60, 1.85, 8, 15, false, true);

    // 4. 后方雪顶双峰（深青岩体 + 皑皑雪冠）+ 层次冷杉林 + 围栏
    for (const [ax, ay, az, wL, wR] of [[-5.8, 6.4, -13.8, 6.0, 6.0], [2.2, 7.0, -13.9, 6.5, 6.5]]) {
      addSceneRidgeHill(ax, ay, az, wL, wR, 2.8, T.mtnFar, 9, -10.8);
    }
    for (const [px0, pz0, h] of [[-11.2,-10.2,4.8],[-9.0,-11.2,5.2],[-5.8,-10.6,4.2],[-3.0,-10.5,4.4],[1.2,-10.8,4.6]]) {
      rod([px0, 0, pz0], [px0, h * .28, pz0], .14, .10, T.darkWood, T.darkWood, 6);
      addSceneCone(px0, h * .20, pz0, 1.25, 1.25, h * .52, 7, T.pineForest);
      addSceneCone(px0, h * .48, pz0, .94, .94, h * .46, 7, T.pine);
      addSceneCone(px0, h * .72, pz0, .62, .62, h * .34, 7, T.pineForest);
    }
    for (let x = -11.5; x <= 2.5; x += 2.8) rod([x, 0, -8.2], [x, 1.15, -8.2], .065, .06, T.darkWood, T.darkWood, 6);
    addBox([-4.5, .95, -8.2], [14.2, .08, .08], T.wood);
    addBox([-4.5, .52, -8.2], [14.2, .08, .08], T.wood);
  }

  /* ==================== 20. 深海海底隧道 (DEEP) ==================== */
  function buildDeepSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      bikeTeal: [5,4], openBook: [7,8], lhWhite: [10,5],
      spaceWall: [8,9], spaceConsole: [10,9], spacePlinth: [15,9], trainLight: [6,9],
      deepGlass: [14,10], deepFloor: [15,10], shroomPurple: [1,12], shroomTeal: [2,12],
    };
    const { addBox, rod } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层深海耐压底座 + 严格区分舱内甲板与舱外深海海床
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.iron);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.slate);
    addBox([-.60, -.09, 1.40], [24.80, .18, 19.20],
      [T.spacePlinth, T.spacePlinth, T.deepFloor, T.slate, T.spacePlinth, T.spacePlinth]);
    addBox([0, -.12, -11.60], [BOARD_SIZE, .16, 6.80],
      [T.spacePlinth, T.spacePlinth, T.deepGlass, T.iron, T.spacePlinth, T.spacePlinth], { tag: 17 });
    addBox([12.40, -.12, 1.40], [1.20, .16, 19.20],
      [T.spacePlinth, T.spacePlinth, T.deepGlass, T.iron, T.spacePlinth, T.spacePlinth], { tag: 17 });
    // 海床暗礁 + 摇曳荧光海带 + 3 只圆穹顶发光水母 + 展翅蝠鲼 + 圆柱潜航器（part: 11 旋转螺旋桨！）
    addSceneRidgeHill(-7.8, 2.4, -14.0, 5.2, 5.2, 2.2, T.spacePlinth, 0, -11.5);
    addSceneRidgeHill( 6.8, 2.6, -14.0, 5.5, 5.5, 2.2, T.spacePlinth, 0, -11.5);
    for (const [kx, kz, kh] of [[-7.2,-10.8,3.6],[-5.8,-11.6,4.2],[-1.6,-12.2,3.4],[3.6,-11.4,4.0],[6.4,-10.8,3.2]]) {
      rod([kx, 0, kz], [kx + .14, kh, kz], .09, .04, T.shroomTeal, T.shroomTeal, 5, 15, 8, [kx, 0, kz]);
    }
    // 水母的伞缘、内层生殖腺和触须跟随同一相位收缩。
    addBox([0,3.35,-11.19],[21.43,6.72,.092],T.deepGlass,{tag:36});
    for (const [x,y,z,r] of [[-5.52,4.32,-9.87,.74],[.65,4.16,-10.32,.89],[3.56,4.81,-9.48,.54]]) {
      const pivot=[x,y,z];
      addSceneSphere(x,y+.09,z,r,.49*r,r*.77,9,20,T.shroomPurple,32,25,pivot);
      for(let i=0;i<10;i++) {
        const a=i*.62832;
        const at=t=>[x+r*(.76*Math.cos(a)+.087*Math.sin(t*7+a)),y-r*t*(1.39+.37*Math.sin(i*2.3)),z+r*.53*Math.sin(a)];
        const p=at(0);
        addSceneSphere(...p,.159*r,.124*r,.146*r,4,7,T.shroomTeal,32,25,pivot);
        for(let j=0;j<6;j++) rod(at(j/6),at((j+1)/6),.029-j*.003,.026-j*.003,T.shroomTeal,T.shroomTeal,4,32,25,pivot);
      }
    }
    // 胸鳍由前缘到后缘逐渐变薄。
    const mx=-2.66, my=3.49, mz=-9.96, ray=[mx,my,mz];
    addSceneSphere(...ray,.64,.195,.72,7,12,T.bikeTeal,33,26,ray);
    for(const s of sides) {
      const wing=(u,v)=>[mx+s*(.2+1.56*u),my+.32*u*u-.16*Math.sin(u*3.14)+.12*Math.sin(v*3.14),
        mz+.66-.72*u-1.28*(1-u*.95)*v];
      const face=(a,b,c)=>{
        pushSceneTri(a,b,c,T.bikeTeal,33,null,null,26,ray);
        pushSceneTri(a,c,b,T.bikeTeal,33,null,null,26,ray);
      };
      for(let i=0;i<8;i++) {
        const a=wing(i/8,0), b=wing(i/8,1), c=wing((i+1)/8,0), d=wing((i+1)/8,1);
        face(a,b,c); face(b,d,c);
      }
      rod([mx+s*.29,my,mz+.41],[mx+s*.39,my+.1,mz+.90],.094,.044,T.bikeTeal,T.bikeTeal,7,33,26,ray);
    }
    rod([mx,my,mz-.44],[mx,my-.12,mz-1.92],.054,.013,T.slate,T.slate,6,33,26,ray);
    // 圆柱流线型深海潜航器
    const sbX = 5.17, sbY = 3.31, sbZ = -9.9, sbP = [sbX, sbY, sbZ];
    rod([sbX - 1.05, sbY, sbZ], [sbX + 1.05, sbY, sbZ], .56, .52, T.roof, T.roof, 12, 0, 2, sbP);
    addSceneSphere(sbX-1.05,sbY,sbZ,.46,.55,.55,8,14,T.shroomTeal,15,2,sbP);
    for(const u of [-1.02,.79]) rod([sbX+u,sbY,sbZ],[sbX+u+.115,sbY,sbZ],.578,.578,T.brass,T.iron,16,0,2,sbP);
    for(const u of [-.52,.03,.54]) {
      rod([sbX+u,sbY,sbZ+.47],[sbX+u,sbY,sbZ+.57],.196,.188,T.metal,T.iron,12,0,2,sbP);
      rod([sbX+u,sbY,sbZ+.57],[sbX+u,sbY,sbZ+.59],.133,.133,T.bikeTeal,T.shroomTeal,12,15,2,sbP);
    }
    rod([sbX+1,sbY,sbZ],[sbX+1.33,sbY,sbZ],.265,.082,T.iron,T.brass,10,0,2,sbP);
    rod([sbX - .10, sbY + .45, sbZ], [sbX - .10, sbY + .98, sbZ], .36, .32, T.brass, T.brass, 10, 0, 2, sbP);
    for (let i = 0; i < 3; i++) {
      addBox([sbX + 1.32, sbY, sbZ], [.12, .72, .12], T.metal, { rot: [i * Math.PI / 3, 0, 0], part: 11, pivot: [sbX + 1.32, sbY, sbZ] });
    }

    // 2. L 型耐压全景观察舱壁（延伸右壁至最右前角 Z = +10.72 + 八角主观察窗！）
    const wallZ = -8.20, wallH = 8.40;
    addBox([-10.60, wallH * .5, wallZ], [4.80, wallH, .68], T.spaceWall);
    addBox([  0.00, 1.10,       wallZ], [16.40, 2.20, .68], T.spaceWall);
    addBox([  0.00, 7.60,       wallZ], [16.40, 1.60, .68], T.spaceWall);
    addBox([ 10.20, wallH * .5, wallZ], [4.00, wallH, .68], T.spaceWall);
    addBox([ 11.80, wallH * .5, 1.26], [.64, wallH, 18.92], T.spaceWall);
    addBox([-.60, wallH + .14, wallZ], [25.2, .26, .84], T.slate);
    addBox([11.80, wallH + .14, 1.26], [.84, .26, 19.16], T.slate);
    addBox([0.0, 2.20, wallZ + .14], [16.8, .32, .90], T.metal);
    addBox([0.0, 6.80, wallZ + .14], [16.8, .32, .90], T.metal);
    for (const [cx0, cy0, rz] of [[-7.6,2.75,-.785],[7.6,2.75,.785],[-7.6,6.25,.785],[7.6,6.25,-.785]]) {
      addBox([cx0, cy0, wallZ + .14], [1.45, .28, .92], T.metal, { rot: [0, 0, rz] });
    }
    addBox([11.44,4.40,-2.60],[.20,4.80,7.20],T.deepGlass,{tag:36});
    for(let i=0;i<8;i++) {
      const z=-5.61+i*.78,y=3.94+.53*Math.sin(i*3.7);
      addSceneSphere(11.18,y,z,.084,.116,.284,5,8,T.bikeTeal,33,2,[11.18,y,z]);
      pushSceneTri([11.18,y,z+.185],[11.18,y-.146,z+.434],[11.18,y+.146,z+.434],T.bikeTeal,33,[11.4,y,z]);
    }
    addBox([11.38, 6.85, -2.60], [.32, .26, 7.60], T.slate);
    addBox([11.38, 1.95, -2.60], [.32, .26, 7.60], T.slate);
    translucentSheet([-8.2,2.2,wallZ],[8.2,2.2,wallZ],[8.2,6.8,wallZ],[-8.2,6.8,wallZ],T.deepGlass,26);
    for(const s of sides) {
      addBox([s*8.20,4.48,wallZ+.19],[.29,4.89,.94],T.metal);
      addBox([s*8.64,4.46,wallZ+.36],[.224,5.61,.22],T.slate);
      addBox([11.32,4.42,-2.6+s*3.67],[.32,5.03,.26],T.slate);
      for(const y of [1.86,7.13]) {
        addBox([s*4.355,y,wallZ+.408],[8.71,.145,.204],T.slate);
        for(let i=1;i<9;i++) rod([s*i,y,wallZ+.479],[s*i,y,wallZ+.553],.059,.054,T.iron,T.lhWhite,7);
      }
    }
    for(const y of [.23,.91,7.75]) {
      addBox([-.62,y,wallZ+.37],[24.6,.124,.198],T.metal);
      addBox([11.4,y,1.33],[.16,.124,18.72],T.metal);
    }
    for(let i=0;i<6;i++) addBox([11.38,3.27+i*.18,6.4],[.26,.082,2.94],T.metal);
    for (const lx of [-5.2, 4.8]) addBox([lx, 8.06, wallZ + 1.05], [4.60, .22, .42], T.trainLight, { tag: 5, stretch: true });
    for (const gx of [-4.6, 2.2]) addBox([gx, .016, 1.2], [.40, .032, 15.2], T.slate);

    // 3. 舱内装备（潜水服柜与圆铜头盔 + 12 边真圆铜阀轮 + 观景沙发 + 圆柱荧光标本罐 + 声呐台与日志桌）
    addBox([-8.4, 2.05, wallZ + 1.35], [3.50, 3.70, 1.65], T.spaceWall);
    addBox([-8.8, 2.00, wallZ + 2.20], [1.12, 2.05, .20], T.bikeTeal);
    addSceneSphere(-8.8, 3.30, wallZ + 2.24, .36, .38, .36, 7, 10, T.brass);
    addSceneSphere(-8.8, 3.30, wallZ + 2.58, .18, .18, .08, 5, 8, T.spaceConsole, 15);
    // 12 边真圆黄铜水密阀轮
    const vlC = [-10.67, 2.35, wallZ + 2.32];
    rod([-10.67,2.35,wallZ+.25],vlC,.111,.109,T.iron,T.brass);
    addBox([-8.4,.17,wallZ+1.35],[3.72,.34,1.86],T.metal);
    for(const s of sides) {
      addBox([-8.8+s*.322,1.11,wallZ+2.25],[.415,1.264,.31],T.bikeTeal);
      rod([-8.8+s*.47,2.79,wallZ+2.25],[-8.8+s*.83,1.97,wallZ+2.39],.194,.139,T.bikeTeal,T.metal);
      addBox([-8.8+s*.345,2.57,wallZ+2.327],[.094,.884,.092],T.brass);
    }
    for(let i=0;i<6;i++) addBox([-7.27,2.21+i*.16,wallZ+2.18],[.684,.079,.099],T.slate);
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      rod([vlC[0] + Math.cos(a0) * .58, vlC[1] + Math.sin(a0) * .58, vlC[2]],
          [vlC[0] + Math.cos(a1) * .58, vlC[1] + Math.sin(a1) * .58, vlC[2]], .055, .055, T.brass, T.brass, 6);
      if (i % 3 === 0) rod(vlC, [vlC[0] + Math.cos(a0) * .56, vlC[1] + Math.sin(a0) * .56, vlC[2]], .045, .045, T.brass, T.brass, 6);
    }
    // 观景双人沙发 + 矮茶几
    addBox([-1.2, .68, -1.80], [5.00, .68, 2.10], T.bikeTeal);
    for(const s of sides) {
      const x=-1.2+s*1.113;
      addBox([x,1.07,-1.71],[2.162,.28,1.62],T.bikeTeal);
      rod([x-1.078,1.065,-.911],[x+1.078,1.065,-.911],.144,.144,T.bikeTeal);
      addBox([x,1.62,-2.59],[2.162,1.19,.413],T.bikeTeal,{rot:[-.163,0,0]});
      rod([x-1.078,2.18,-2.68],[x+1.078,2.18,-2.68],.195,.195,T.bikeTeal);
      for(const z of [-2.52,-1.09]) addBox([-1.2+s*2.18,.186,z],[.19,.36,.18],T.metal);
      for(const z of [.03,.87]) addBox([-1.2+s*1.32,.23,z],[.11,.46,.11],T.metal);
    }
    for (const ox of [-2.45, 2.45]) addBox([-1.2 + ox, 1.06, -1.80], [.36, .70, 2.10], T.bikeTeal);
    addBox([-1.2, .46, .45], [3.20, .14, 1.25], T.slate);
    // 标本实验台 + 4 只圆柱发光荧光标本罐
    addBox([5.2, 1.25, wallZ + 1.45], [3.50, .16, 1.55], T.slate);
    for (const ox of [-1.5, 1.5]) for (const oz of [-.55, .55]) rod([5.2 + ox, 0, wallZ + 1.45 + oz], [5.2 + ox, 1.20, wallZ + 1.45 + oz], .06, .06, T.metal, T.metal, 6);
    for (const [ox, col] of [[-1.1, T.spaceConsole], [-.36, T.shroomPurple], [.36, T.shroomTeal], [1.1, T.spaceConsole]]) {
      rod([5.2 + ox, 1.33, wallZ + 1.45], [5.2 + ox, 2.15, wallZ + 1.45], .24, .24, col, col, 10, 15);
      rod([5.2 + ox, 2.14, wallZ + 1.45], [5.2 + ox, 2.26, wallZ + 1.45], .26, .26, T.brass, T.brass, 10);
    }
    // 声呐控制台 + 科考日志桌
    addBox([9.2, 1.15, -3.20], [2.90, 2.25, 2.45], T.spaceWall);
    addBox([9.2,2.75,-3.50],[2.62,1.61,.55],T.metal);
    addBox([9.2,2.82,-3.204],[2.34,1.21,.056],T.spaceConsole,{tag:34,stretch:true});
    for(let i=0;i<5;i++) addBox([9.2,.51+i*.161,-1.951],[1.97,.056,.084],T.slate);
    addBox([9.2, 2.02, -2.35], [2.30, .16, .75], T.spaceConsole, { rot: [.28, 0, 0], tag: 15 });
    addBox([6.6, .92, 4.80], [2.80, .18, 1.75], T.spaceWall);
    for (const ox of [-1.2, 1.2]) for (const oz of [-.7, .7]) rod([6.6 + ox, 0, 4.80 + oz], [6.6 + ox, .88, 4.80 + oz], .06, .06, T.metal, T.metal, 6);
    addBox([6.6, 1.06, 4.80], [1.85, .10, 1.25], T.openBook, { stretch: true });
  }

  /* ==================== 21. 老式印刷工坊 (PRINTSHOP) ==================== */
  function buildPrintshopSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], bikeTeal: [5,4], lhWhite: [10,5],
      floorPlank: [1,6], rugRed: [4,6], rugCream: [3,6], clockTall: [11,6],
      lampGreen: [4,8], openBook: [7,8], pressGreen: [0,11], printWall: [1,11], printPoster: [2,11],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);
    const sides = [-1, 1];

    // 1. 三层胡桃木底座 + 严格区分室内暖木地板与窗外欧洲小镇山坡
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([-.60, -.09, 1.40], [24.80, .18, 19.20],
      [T.darkWood, T.darkWood, T.floorPlank, T.darkWood, T.darkWood, T.darkWood]);
    addBox([0, -.09, -11.60], [BOARD_SIZE, .18, 6.80],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);
    addBox([12.40, -.09, 1.40], [1.20, .18, 19.20],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);
    // 窗外欧式小镇尖顶屋（tiledRoof）与绿树青山
    for(const [x,r,h] of [[-9.19,3.76,5.11],[-5.44,4.7,5.69],[-1.09,3.73,4.89]])
      addSceneDome(x,0,-13.69,r,1.29,h,16,T.mtnFar,9);
    for (const [hx, hw, hh, blue] of [[-9.0, 2.5, 3.0, false], [-5.2, 2.8, 3.4, true], [-2.2, 2.2, 2.6, false]]) {
      addBox([hx, hh * .5, -11.8], [hw, hh, 2.1], T.plaster);
      tiledRoof(hx, hh + 1.15, -11.8, hw + .45, 1.35, 1.20, 4, 7, false, blue);
      addBox([hx, hh * .55, -10.72], [.72, .80, .08], T.win, { stretch: true, tag: 4 });
    }
    for (const [tx, tz] of [[-7.2, -10.1], [-3.5, -10.0]]) {
      const h=tx< -5?3.66:3.29;
      rod([tx,0,tz],[tx,h,tz],.146,.067,T.darkWood,T.darkWood,7);
      addSceneSphere(tx,h,tz,.72,.83,.61,6,9,T.leaf,2);
      for(const s of sides) addSceneSphere(tx+s*.45,h-.26,tz+.118,.531,.52,.48,5,8,s<0?T.deepLeaf:T.newLeaf,2);
    }

    // 2. L 型工坊剖面墙（左大木窗 + 延伸右墙至最右前角 Z = +10.72！）
    const wallZ = -8.20, wallH = 8.40;
    addBox([-11.60, wallH * .5, wallZ], [2.80, wallH, .58], T.printWall);
    addBox([ -6.10, 1.60,       wallZ], [8.20, 3.20,  .58], T.printWall);
    addBox([ -6.10, 7.70,       wallZ], [8.20, 1.40,  .58], T.printWall);
    addBox([  4.90, wallH * .5, wallZ], [13.80, wallH, .58], T.printWall);
    addBox([ 11.80, wallH * .5, 1.26], [.58, wallH, 18.92], T.printWall);
    addBox([-.60, wallH + .14, wallZ], [25.2, .26, .78], T.darkWood);
    addBox([11.80, wallH + .14, 1.26], [.78, .26, 19.16], T.darkWood);
    addBox([-6.10, 3.22, wallZ + .16], [8.50, .22, .76], T.darkWood);
    addBox([-6.10, 7.00, wallZ + .14], [8.50, .20, .68], T.darkWood);
    for (const wx of [-8.1, -6.1, -4.1]) addBox([wx, 5.10, wallZ + .08], [.15, 3.80, .18], T.darkWood);
    addBox([-6.10, 5.10, wallZ + .08], [8.20, .15, .18], T.darkWood);
    for (const [y,h] of [[.18,.36],[2.45,.16],[7.56,.22]]) {
      addBox([-.60,y,wallZ+.34],[24.6,h,.187],T.darkWood);
      addBox([11.45,y,1.26],[.171,h,18.93],T.darkWood);
    }
    for(const z of [-7.57,-2.05,3.68,9.91]) addBox([11.45,4.2,z],[.219,8.33,.24],T.darkWood);
    for(const x of [-10.34,-1.86]) addBox([x,5.19,wallZ+.25],[.216,4.17,.46],T.wood);
    for(const x of [-11.17,1.62,10.94]) addBox([x,4.27,wallZ+.35],[.226,8.25,.216],T.darkWood);
    for(const s of [-1,1]) {
      const z=5.13+s*1.24;
      addBox([11.31,4.68,z],[.168,2.58,1.97],T.darkWood);
      addBox([11.21,4.68,z],[.074,2.316,1.74],T.printPoster,{stretch:true});
    }

    // 3. 16 边圆形摆钟（part: 15/16/8）+ 晾晒绳上 4 张摇曳版画样张 + 圆柱油墨瓶壁架
    const pcX = .30, pcZ = wallZ + .44;
    addBox([pcX, 5.05, pcZ], [1.26, 2.30, .34], T.darkWood);
    rod([pcX, 6.20, pcZ + .12], [pcX, 6.20, pcZ + .22], .68, .68, T.darkWood, T.darkWood, 16);
    rod([pcX, 6.20, pcZ + .20], [pcX, 6.20, pcZ + .25], .56, .56, T.plaster, T.plaster, 16);
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      addBox([pcX+.469*Math.sin(a),6.20+.469*Math.cos(a),pcZ+.262],[.037,.093,.021],T.iron,{rot:[0,0,-a]});
    }
    addBox([pcX,3.90,pcZ],[1.4,.17,.45],T.wood);
    addBox([pcX, 6.34, pcZ + .27], [.055, .28, .03], T.iron, { part: 15, pivot: [pcX, 6.20, pcZ + .27] });
    addBox([pcX, 6.39, pcZ + .29], [.040, .38, .03], T.roof, { part: 16, pivot: [pcX, 6.20, pcZ + .29] });
    addBox([pcX, 4.72, pcZ + .18], [.78, 1.15, .05], T.interior);
    rod([pcX, 5.24, pcZ + .23], [pcX, 4.44, pcZ + .23], .026, .026, T.brass, T.brass, 6, 0, 8, [pcX, 5.24, pcZ + .23]);
    rod([pcX, 4.40, pcZ + .20], [pcX, 4.40, pcZ + .26], .18, .18, T.brass, T.brass, 12, 0, 8, [pcX, 5.24, pcZ + .23]);
    // 晾晒铁丝绳与 4 张随风微摆版画样张（保留 T.printPoster！）
    rod([2.2, 6.95, wallZ + .46], [10.6, 6.95, wallZ + .46], .024, .024, T.iron, T.iron, 5);
    for (const [px, ph] of [[3.2, 2.05], [5.4, 1.88], [7.5, 2.02], [9.6, 1.72]]) {
      addBox([px, 6.92, wallZ + .46], [.16, .22, .12], T.wood);
      addBox([px,6.91-ph*.5,wallZ+.46],[1.46,ph,.06],T.printPoster,{stretch:true,tag:37,part:8,pivot:[px,6.92,wallZ+.46]});
    }
    addBox([6.40, 3.85, wallZ + .65], [6.80, .14, .72], T.wood);
    for (const [bx, col] of [[3.8, T.roof], [4.5, T.bikeTeal], [5.2, T.darkWood], [5.9, T.brass], [6.6, T.roof], [7.3, T.pressGreen]]) {
      rod([bx, 3.92, wallZ + .68], [bx, 4.44, wallZ + .68], .19, .18, col, col, 10);
      rod([bx, 4.44, wallZ + .68], [bx, 4.58, wallZ + .68], .11, .11, T.slate, T.slate, 8);
    }

    // 4. 左侧活字抽屉柜 + 中央校样木桌与绿罩台灯 + 右侧墨绿铸铁活版大印刷机（16 边真圆黄铜大飞轮 part: 11！）
    addBox([-7.60,1.45,wallZ+1.75],[5.60,2.90,2.25],T.darkWood);
    for(let row=0;row<5;row++) {
      const y=.405+.518*row;
      for(const x of [-9.34,-7.6,-5.86]) {
        const z=wallZ+2.938+(row===3 && x===-7.6?.19:0);
        addBox([x,y,z-.106],[1.652,.437,.319],T.wood);
        addBox([x,y,z+.065],[.519,.196,.047],T.darkWood);
        for(const s of [-1,1]) rod([x+s*.189,y,z+.087],[x+s*.189,y,z+.181],.041,.041,T.brass);
        rod([x-.192,y,z+.181],[x+.192,y,z+.181],.044,.044,T.brass);
      }
    }
    addBox([-7.6,2.92,wallZ+1.75],[5.84,.183,2.46],T.wood);
    // 倾斜的分格字盘，铅字高度略有不同。
    const tray=(x,v,h,w,d,tile)=>addBox([x,3.159+h-.18*v,wallZ+1.78+v],[w,.099,d],tile,{rot:[.18,0,0]});
    tray(-7.6,0,0,4.83,1.61,T.darkWood);
    for(let i=0;i<13;i++) tray(-9.97+i*.395,0,.093,.051,1.62,T.wood);
    for(let i=0;i<=4;i++) tray(-7.6,(i-2)*.391,.091,4.8,.055,T.wood);
    for(let j=0;j<4;j++) for(let i=0;i<12;i++) {
      if((i+j*5)%7) tray(-9.77+i*.395,(j-1.5)*.391,.07+.029*Math.sin(i*6+j),.246,.228,(i+j)%3?T.slate:T.metal);
    }
    addBox([-1.40, 1.55, -2.80], [5.40, .20, 2.40], T.wood);
    addBox([-1.40, .58,  -2.80], [4.90, .12, 1.95], T.darkWood);
    for (const ox of [-2.4, 2.4]) for (const oz of [-.9, .9]) rod([-1.4 + ox, 0, -2.8 + oz], [-1.4 + ox, 1.50, -2.8 + oz], .08, .09, T.darkWood, T.darkWood, 7);
    addBox([-1.10, 1.69, -2.70], [1.95, .09, 1.25], T.openBook, { stretch: true });
    rod([.25, 1.76, -2.65], [.88, 1.76, -2.65], .10, .10, T.iron, T.brass, 10);
    // 绿罩银行家工作灯
    rod([-2.75, 1.65, -3.05], [-2.75, 1.76, -3.05], .34, .28, T.brass, T.brass, 12);
    rod([-2.75, 1.74, -3.05], [-2.55, 2.48, -3.05], .055, .05, T.brass, T.brass, 8);
    rod([-3.08,2.55,-3.05],[-2.02,2.55,-3.05],.31,.31,T.lampGreen,T.brass,16);
    addBox([-2.55,2.393,-3.05],[1.109,.067,.61],T.brass);
    for(const x of [-3.09,.289]) addBox([x,1.335,-1.757],[1.74,.299,.167],T.darkWood);
    for(const x of [-3.09,.289]) rod([x,1.335,-1.699],[x,1.335,-1.571],.082,.072,T.brass);
    addSceneSphere(-2.55, 2.38, -3.05, .18, .14, .16, 6, 10, T.lantern, 5);
    // 墨绿铸铁活版大印刷机 + 16 边真圆黄铜大飞轮（part: 11！）
    const prX = 5.40, prZ = -3.40;
    addBox([prX, .30, prZ], [4.90, .60, 2.95], T.slate);
    addBox([prX, 1.15, prZ], [4.40, 1.35, 2.60], T.pressGreen);
    addBox([prX - 1.55, 2.15, prZ + .95], [1.95, .16, 1.55], T.wood, { rot: [.18, 0, 0] });
    for (const ox of [-1.25, 1.25]) addBox([prX + ox, 3.15, prZ], [.62, 2.85, 1.65], T.pressGreen);
    addBox([prX, 3.05, prZ], [1.95, .74, 1.45], T.slate);
    addBox([prX, 4.65, prZ], [3.55, .46, 1.98], T.pressGreen);
    rod([prX - 2.45, .60, prZ + .55], [prX - 2.45, 3.65, prZ + .55], .06, .06, T.iron, T.brass, 6);
    rod([prX - 2.45, 3.62, prZ + .55], [prX - 1.05, 3.15, prZ + .55], .055, .055, T.brass, T.brass, 6);
    // 16 边真圆黄铜大飞轮（part: 11）
    const fwX = prX + 2.58, fwY = 2.95, fwZ = prZ, fwP = [fwX, fwY, fwZ], fwR = 1.42;
    // 机架、轴承座和墨辊
    addBox([prX,.608,prZ],[4.67,.156,2.76],T.metal);
    addBox([prX,1.793,prZ],[4.59,.183,2.72],T.darkWood);
    for(const s of [-1,1]) {
      addBox([prX+s*1.25,3.19,prZ+.84],[.21,2.15,.114],T.metal);
      for(const y of [2.16,4.29]) addBox([prX+s*1.25,y,prZ],[.84,.164,1.91],T.brass);
      addBox([prX+s*.996,1.197,prZ+1.316],[1.69,.754,.084],T.iron);
      addBox([prX+s*.996,1.197,prZ+1.369],[1.55,.636,.041],T.pressGreen);
    }
    addBox([prX,2.267,prZ+.397],[1.95,.137,1.74],T.iron);
    addBox([prX,2.355,prZ+.642],[1.64,.047,1.07],T.plaster);
    for(const y of [2.857,3.243]) rod([prX-.973,y,prZ+.824],[prX+.973,y,prZ+.824],.187,.187,T.iron,T.brass,14);
    rod([prX,3.323,prZ],[prX,4.43,prZ],.222,.222,T.metal,T.brass,12);
    rod([prX,4.77,prZ],[prX,5.11,prZ],.323,.26,T.pressGreen,T.brass,12);
    addBox([fwX,fwY-.157,fwZ-.42],[.389,2.611,.47],T.pressGreen);
    addBox([prX+1.98,fwY,fwZ-.42],[1.58,.352,.54],T.metal);
    rod([fwX,fwY,fwZ-.49],[fwX,fwY,fwZ+.198],.288,.216,T.pressGreen,T.brass,16);
    rod([fwX, fwY, fwZ - .22], [fwX, fwY, fwZ + .22], .26, .26, T.brass, T.iron, 12, 0, 11, fwP);
    for (let i = 0; i < 32; i++) {
      const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2;
      rod([fwX + Math.cos(a0) * fwR, fwY + Math.sin(a0) * fwR, fwZ],
          [fwX + Math.cos(a1) * fwR, fwY + Math.sin(a1) * fwR, fwZ], .11, .11, T.brass, T.brass, 6, 0, 11, fwP);
      if (i % 4 === 0) rod(fwP, [fwX + Math.cos(a0) * fwR, fwY + Math.sin(a0) * fwR, fwZ], .105, .065, T.pressGreen, T.brass, 6, 0, 11, fwP);
    }
    // 成品纸推车 + 前景红波斯地毯
    addBox([prX + 4.4, .78, -1.6], [2.05, .86, 1.70], T.wood);
    addBox([prX+4.4,.207,-1.6],[1.83,.409,1.53],T.darkWood);
    for(let i=0;i<4;i++) addBox([prX+4.4,1.27+.137*i,-1.6],[1.634,.023,1.358],T.straw);
    addBox([prX + 4.4, 1.48, -1.6], [1.62, .56, 1.34], T.plaster);
    addBox([prX + 4.4, 1.86, -1.6], [1.45, .20, 1.20], T.printPoster, { stretch: true });
    addBox([.50, .025, 4.60], [10.4, .04, 5.20], T.rugRed);
  }

  /* ==================== 22. 溶洞地下河 (KARST) ==================== */
  function buildKarstSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      openBook: [7,8], karstRock: [3,11], karstWater: [4,11], spaceConsole: [10,9],
    };
    const { addBox, rod } = miniatureParts(T);

    // 1. 三层溶洞岩层底座 + 前景湿润石步道（Z ∈ [3.6, +11.0]）+ 幽青流动地下暗河（tag: 16）
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.iron);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.slate);
    addBox([0, -.06, 7.30], [BOARD_SIZE, .24, 7.40],
      [T.karstRock, T.karstRock, T.stone, T.iron, T.karstRock, T.karstRock]);
    addBox([0, -.16, -5.70], [BOARD_SIZE, .12, 18.60],
      [T.karstRock, T.karstRock, T.karstWater, T.iron, T.karstRock, T.karstRock], { tag: 16 });

    // 从暗河深处向外逐层扩张，内壁、洞口与背面的岩层连续相接。
    const sections=[
      [3.03,3.15,-14.94],[4.32,4.08,-13.24],[6.25,4.55,-12.72],
      [7.54,5.49,-10.8],[9.31,5.96,-9.11],[10.04,6.29,-7.56],
      [11.64,7.93,-7.87],[12.31,8.68,-10.22],[12.49,8.21,-14.96],
    ];
    const vault=sections.map(([w,h,z],j)=>Array.from({length:33},(_,i)=>{
      const a=i*Math.PI/32, dx=Math.cos(a), dy=Math.sin(a);
      const noise=(j===0?.37:1)*(.27*Math.sin(i*2.48+j*1.63)+.19*Math.cos(i*5.3-j*1.33));
      const depth=j===0||j===8?z:z+.57*Math.sin(i*.77+j)+noise;
      return [dx*(w+noise)+.38*dy*Math.cos(j),dy*(h+noise)-.14,depth+Math.abs(dx)**4*(j===5?3.7:0)];
    }));
    for(let j=0;j<vault.length;j++) {
      const a=vault[j], b=vault[(j+1)%vault.length];
      for(let i=0;i<32;i++) {
        const tri=(p,q,r)=>{
          pushSceneTri(p,q,r,T.karstRock,38,null);
          pushSceneTri(r,q,p,T.karstRock,38,null);
        };
        tri(a[i],a[i+1],b[i]);
        tri(b[i],a[i+1],b[i+1]);
      }
    }
    // 远处洞口用深色截面收住，避免露出洞外天空。
    for(let i=0;i<32;i++)
      pushSceneTri(vault[0][i],vault[0][i+1],[.25,-.14,-14.93],T.karstRock,40,[0,0,-15.5]);
    // 方解石沉积由宽基部渐收，局部偏心并带纵向沟槽。
    function calcite(x,y,z,w,h,seed) {
      const ring=(t,r)=>Array.from({length:9},(_,i)=>{
        const a=i*Math.PI*2/9, radius=w*r*(1+.19*Math.sin(5*a+seed));
        return [x+Math.cos(a)*radius+.076*t*Math.cos(seed),y+t*h,z+Math.sin(a)*radius*.83];
      });
      let prev=ring(0,1);
      for (const [t,r] of [[.18,.711],[.46,.458],[.86,.142],[1,.024]]) {
        const next=ring(t,r);
        for (let i=0;i<9;i++) {
          const k=(i+1)%9, center=[x+.076*t*Math.cos(seed),next[i][1],z+.076*t*Math.sin(seed)];
          pushSceneTri(prev[i],prev[k],next[i],T.karstRock,39,center);
          pushSceneTri(next[i],prev[k],next[k],T.karstRock,39,center);
        }
        prev=next;
      }
    }
    for(const j of [3,5]) for(let i=3;i<29;i++) {
      const [x,y,z]=vault[j][i], len=1.36+.83*Math.sin(i*1.79+j);
      calcite(x,y+.43,z,.394+.126*Math.cos(i*3.2),-Math.min(y+.32,len+1.12),i);
      const p=mix3(vault[j][i],vault[j][i+1],.53);
      calcite(p[0],p[1]+.249,p[2],.247,-(.72+.56*len),i+3.4);
    }
    for(const s of [-1,1]) {
      for(let i=0;i<12;i++) {
        const z=-10.8+i*1.14,x=s*(9.69+.73*Math.cos(1.32*i+s)),h=.61+.34*Math.sin(i*2.53);
        addSceneSphere(x,.09,z,1.62,h,1.36,6,8,T.karstRock,38);
        addSceneSphere(s*11.77,.17,z,1.216,h*1.64,1.35,5,8,T.karstRock,38);
      }
      for(const [x,z,r,h] of [[9.43,-5.46,1.41,5.12],[7.61,-6.83,1.04,2.22],[6.43,-8.57,.77,1.15],
          [11.29,-2.61,1.31,2.88],[5.91,1.84,.91,1.35]]) {
        calcite(s*x,-.16,z,r,h*(1+.13*s),x);
        calcite(s*(x-.62),-.16,z+.21,r*.57,h*.57,x-.38);
      }
    }
    for (const [x,z,w] of [[.55,-3.4,.8],[4.62,-6.7,.81],[-3.44,-7.28,.55],[7.71,2.92,.79]]) {
      addSceneSphere(x,-.17,z,w,.48*w,.78*w,5,9,T.karstRock,38);
    }
    // 层叠的钙华池有实体池基，浅色石唇围住水面。
    for (const [x,y,z,w,d] of [[-7.8,.32,1.6,2.13,1.19],[-8.2,.73,.18,1.89,1.09],
        [-8.5,1.09,-.95,1.56,.907],[-8.8,1.52,-1.91,1.22,.79]]) {
      const edge=a=>[x+w*Math.cos(a)*(1+.053*Math.sin(3*a+z)),y+.04*Math.sin(3*a),z+d*Math.sin(a)*(1+.046*Math.cos(5*a))];
      const foot=p=>[x+(p[0]-x)*1.07,-.15,z+(p[2]-z)*1.07];
      for(let j=0;j<20;j++){
        const p=edge(j*.314159),q=edge((j+1)*.314159);
        rod(p,q,.081,.081,T.stone,T.stone,6,39);
        pushSceneTri(p,q,[x,y,z],T.karstWater,17,[x,y-.6,z]);
        pushSceneTri(p,q,foot(p),T.karstRock,38,[x,0,z]);
        pushSceneTri(foot(p),q,foot(q),T.karstRock,38,[x,0,z]);
      }
    }
    for (const [cx0, cz0, ch] of [[-5.6, 3.4, .88], [-5.2, 3.6, .58], [-5.9, 3.7, .48], [7.8, 3.5, .76], [8.2, 3.7, .52]]) {
      addSceneCone(cx0, .02, cz0, .22, .22, ch, 5, T.spaceConsole, 15);
    }

    // 4. 步道垂弧护栏绳索 + 洞穴指路牌 + 营灯 + 科考桌椅 + 三脚架探照灯
    const kPosts = [-10.8, -6.8, -2.4, 2.6, 7.2, 11.0];
    for (let i = 0; i < kPosts.length; i++) {
      rod([kPosts[i], .04, 3.72], [kPosts[i], 1.08, 3.72], .075, .07, T.darkWood, T.darkWood, 7);
      if (i < kPosts.length - 1) {
        for (let s = 0; s < 4; s++) {
          const t0 = s / 4, t1 = (s + 1) / 4;
          rod([lerp(kPosts[i], kPosts[i + 1], t0), .92 - Math.sin(t0 * Math.PI) * .12, 3.72],
              [lerp(kPosts[i], kPosts[i + 1], t1), .92 - Math.sin(t1 * Math.PI) * .12, 3.72], .028, .028, T.straw, T.straw, 5);
        }
      }
    }
    rod([-9.8, .04, 4.8], [-9.8, 2.30, 4.8], .085, .08, T.darkWood, T.darkWood, 7);
    addBox([-9.3, 1.88, 4.8], [1.45, .42, .10], T.wood);
    rod([-9.8, .06, 5.5], [-9.8, .76, 5.5], .22, .20, T.lantern, T.iron, 10, 5);
    addBox([-4.2, .62, 5.4], [3.60, .20, 1.25], T.wood);
    for (const ox of [-5.7, -2.7]) rod([ox, .04, 5.4], [ox, .58, 5.4], .09, .09, T.darkWood, T.darkWood, 7);
    addBox([1.2, .96, 5.4], [3.20, .18, 1.50], T.wood);
    for (const ox of [-1.3, 1.3]) for (const oz of [-.6, .6]) rod([1.2 + ox, .04, 5.4 + oz], [1.2 + ox, .92, 5.4 + oz], .075, .075, T.darkWood, T.darkWood, 6);
    addBox([1.2, 1.09, 5.4], [1.55, .08, 1.02], T.openBook, { stretch: true });
    addSceneCone(2.15, 1.05, 5.4, .18, .18, .32, 5, T.spaceConsole, 15);
    // 三脚架探照灯
    for (const [lx, lz] of [[-.40, .34], [.40, .34], [0, -.42]]) {
      rod([9.6 + lx, .04, 4.8 + lz], [9.6, 1.34, 4.8], .042, .036, T.slate, T.slate, 6);
    }
    addBox([9.6, 1.50, 4.8], [.70, .60, .56], T.slate);
    addBox([9.6, 1.50, 4.48], [.54, .46, .12], T.lantern, { tag: 5, stretch: true });
    rod([9.60,1.50,4.87],[9.60,1.50,5.25],.314,.251,T.metal,T.iron,12);
    for (const s of [-1,1]) {
      addBox([9.6+s*.39,1.303,4.81],[.082,.537,.157],T.brass);
      addBox([1.2+s*1.316,.685,5.4],[.079,.107,1.334],T.darkWood);
      addBox([-4.2,.627,5.4+s*.599],[3.71,.239,.085],T.darkWood);
      addBox([-9.8,.468,5.5+s*.212],[.043,.823,.043],T.iron);
    }
    for (const y of [.112,.827]) rod([-9.8,y,5.5],[-9.8,y+.118,5.5],.28,.271,T.iron);
    for (let i=0;i<14;i++) {
      const x=-11.76+i*1.77;
      addSceneSphere(x,.07,3.51+.19*Math.cos(i),.73+.17*Math.sin(i*8),.23+.091*Math.cos(i),.48,5,8,T.karstRock,38);
    }
  }

  /* ==================== 23. 旧戏院放映室 (PROJECTION) ==================== */
  function buildProjectionSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      floorPlank: [1,6], rugRed: [4,6], studySide: [15,8], lhWhite: [10,5],
      printPoster: [2,11], cinemaWall: [5,11], cinemaScreen: [6,11], cinemaSeat: [7,11],
    };
    const { addBox, rod } = miniatureParts(T);

    // 1. 三层胡桃木底座 + 严格区分室内深红木影厅地板与墙外暗石收边
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.slate);
    addBox([-.60, -.09, .70], [24.80, .18, 20.60],
      [T.darkWood, T.darkWood, T.floorPlank, T.darkWood, T.darkWood, T.darkWood]);
    addBox([0, -.09, -12.30], [BOARD_SIZE, .18, 5.40],
      [T.iron, T.iron, T.slate, T.darkWood, T.iron, T.iron]);
    addBox([12.40, -.09, .70], [1.20, .18, 20.60],
      [T.iron, T.iron, T.slate, T.darkWood, T.iron, T.iron]);

    // 2. L 型酒红艺术装饰影厅剖面墙（右墙延伸至最右前角 Z = +10.72，干净深木压顶！）
    const wallZ = -9.60, wallH = 8.80;
    addBox([-.60, wallH * .5, wallZ], [24.80, wallH, .60], T.cinemaWall);
    addBox([11.80, wallH * .5, .56], [.60, wallH, 20.32], T.cinemaWall);
    addBox([-.60, wallH + .14, wallZ], [25.20, .28, .82], T.darkWood);
    addBox([11.80, wallH + .14, .56], [.82, .28, 20.56], T.darkWood);
    // 墙面踢脚线与腰线黄铜装饰条 + 顶部复古天花灯槽格栅
    addBox([-.60, .22, wallZ + .34], [24.6, .44, .10], T.darkWood);
    addBox([11.46, .22, .56], [.10, .44, 20.1], T.darkWood);
    addBox([-.60, 2.55, wallZ + .33], [24.6, .10, .08], T.brass);
    addBox([11.47, 2.55, .56], [.08, .10, 20.1], T.brass);
    for (const cx of [-8.8, -3.4, 2.0, 7.4]) {
      addBox([cx, wallH - .18, wallZ + .78], [4.6, .26, .95], T.darkWood);
    }
    // 中心深红丝绒过道地毯（镶黄铜压边）
    addBox([-2.40, .025, 1.40], [12.80, .04, 12.20], T.rugRed);
    for (const ex of [-8.85, 4.05]) addBox([ex, .03, 1.40], [.10, .05, 12.20], T.brass);

    // 3. 巨型发光复古电影银幕（阶梯木舞台 + 雕花木台框 + 多折圆柱丝绒帷幕 + 幔头）
    addBox([-3.40, .26, wallZ + 1.15], [13.60, .52, 1.80], T.darkWood);
    addBox([-3.40, .12, wallZ + 2.20], [13.20, .24, .50], T.wood);
    addBox([-3.40, 4.70, wallZ + .44], [11.90, 6.55, .26], T.darkWood);
    addBox([-3.40, 4.70, wallZ + .58], [10.90, 5.75, .14], T.cinemaScreen, { tag: 41 });
    for(const y of [1.72,7.67]) addBox([-3.4,y,wallZ+.61],[11.2,.066,.11],T.brass);
    for(const z of [-8.6,-2.4,3.5,9.6]) {
      addBox([11.38,4.42,z],[.3,8.68,.48],T.darkWood);
      for(const y of [2.56,7.85]) addBox([11.32,y,z],[.37,.15,.68],T.brass);
    }
    for(const y of [7.84,8.36]) addBox([11.4,y,.56],[.26,.13,20.31],T.wood);
    for (const side of [-1, 1]) {
      const baseX = side < 0 ? -9.55 : 2.75;
      for (let f = 0; f < 4; f++) {
        const fx = baseX + side * (f * .34 - .45);
        rod([fx, .56, wallZ + .74 + (f % 2) * .08], [fx, 7.95, wallZ + .74 + (f % 2) * .08],
          .22, .20, f % 2 === 0 ? T.cinemaSeat : T.rugRed, T.cinemaSeat, 8);
      }
    }
    addBox([-3.40, 8.10, wallZ + .76], [13.40, .62, .52], T.cinemaSeat);
    addBox([-3.40, 7.78, wallZ + .98], [13.40, .10, .10], T.brass);

    // 4. 艺术装饰黄铜暖光壁灯 + 金框复古电影海报 + 圆柱银色胶片盒收纳柜
    for (const [lx, lz, onRight] of [[3.8, wallZ + .46, false], [11.34, -5.6, true], [11.34, .6, true], [11.34, 6.4, true]]) {
      const bx = onRight ? 11.45 : lx, bz = onRight ? lz : wallZ + .36;
      addBox([bx, 5.15, bz], onRight ? [.10, .75, .36] : [.36, .75, .10], T.brass);
      rod([lx, 4.92, lz], [lx, 5.56, lz], .18, .22, T.lantern, T.brass, 10, 5);
    }
    for (const [px, pw, ph] of [[5.65, 2.38, 3.35], [8.85, 2.22, 3.08]]) {
      addBox([px, 5.45, wallZ + .38], [pw + .26, ph + .26, .12], T.brass);
      addBox([px, 5.45, wallZ + .46], [pw, ph, .10], T.printPoster, { stretch: true });
    }
    // 胶片收纳柜 + 12 边真圆银色电影胶片罐堆叠
    addBox([7.40, 1.35, wallZ + 1.55], [5.80, 2.70, 1.75], T.darkWood);
    for (const dx of [5.5, 7.4, 9.3]) {
      addBox([dx, 1.35, wallZ + 2.45], [1.65, 2.20, .08], T.wood);
      rod([dx + .55, 1.35, wallZ + 2.52], [dx + .55, 1.55, wallZ + 2.52], .045, .045, T.brass, T.brass, 6);
    }
    for (const [fx, fy] of [[5.5, 2.72], [5.5, 2.98], [5.5, 3.24], [7.2, 2.72], [7.2, 2.98], [8.9, 2.72]]) {
      rod([fx, fy, wallZ + 1.55], [fx, fy + .22, wallZ + 1.55], .62, .62, T.slate, T.brass, 14);
    }

    // 5. 三排精致深红丝绒观众席（铸铁椅脚 + 饱满坐垫 + 倾斜靠背 + 圆润实木扶手）
    for (const rz of [-4.20, -1.20, 1.80]) {
      for (const sx of [-7.4, -4.8, -2.2, 0.4]) {
        for (const ox of [-.75, .75]) rod([sx + ox, 0, rz], [sx + ox, .52, rz], .08, .07, T.iron, T.iron, 6);
        addBox([sx, .62, rz], [1.92, .42, 1.32], T.cinemaSeat);
        addBox([sx, 1.42, rz + .56], [1.92, 1.44, .34], T.cinemaSeat, { rot: [.10, 0, 0] });
        rod([sx-.94,2.12,rz+.62],[sx+.94,2.12,rz+.62],.183,.183,T.cinemaSeat);
        rod([sx-.92,.632,rz-.65],[sx+.92,.632,rz-.65],.19,.19,T.cinemaSeat);
        addBox([sx,1.48,rz+.77],[1.56,1.03,.11],T.rugRed,{rot:[.10,0,0]});
        addBox([sx,1.78,rz+.874],[.33,.13,.042],T.brass);
        for (const ox of [-.98, .98]) {
          rod([sx + ox, .50, rz + .08], [sx + ox, .94, rz + .08], .06, .06, T.iron, T.iron, 6);
          addBox([sx + ox, .96, rz + .08], [.16, .18, 1.24], T.darkWood);
        }
      }
    }

    // 6. 右前景复古双大胶片盘电影放映机（木控制台 + 黄铜圆柱镜头筒 + 14 边真圆双旋转胶片盘 part: 11！）
    const pjX = 5.60, pjZ = 3.50;
    addBox([pjX, 1.15, pjZ], [3.65, 2.30, 2.20], T.darkWood);
    addBox([pjX, 1.65, pjZ + 1.14], [2.65, .88, .10], T.slate);
    for (const kx of [-.75, 0, .75]) rod([pjX + kx, 1.65, pjZ + 1.18], [pjX + kx, 1.65, pjZ + 1.32], .14, .12, T.brass, T.brass, 10);
    addBox([pjX, 3.05, pjZ], [3.05, 1.70, 1.60], T.slate);
    addBox([pjX + .45, 3.05, pjZ + .84], [1.45, 1.15, .10], T.iron);
    // 圆柱形黄铜投影镜头筒与温暖发光光圈
    for(let i=0;i<6;i++) addBox([pjX+.45,2.72+i*.13,pjZ+.907],[1.12,.045,.065],T.metal);
    const lens=t=>[pjX-.94-t*.62,3.16+t*.12,pjZ-.68-t];
    rod(lens(0),lens(.96),.32,.42,T.iron,T.brass,18);
    rod(lens(.86),lens(1.06),.45,.45,T.brass,T.iron,18);
    rod(lens(1.06),lens(1.09),.33,.33,T.lantern,T.lantern,16,5);
    // 两个 14 边真圆镂空旋转胶片大盘（part: 11！）
    for (const [rx, ry, rr] of [[-.92, 4.92, 1.08], [.98, 4.54, .84]]) {
      const rcx = pjX + rx, rcy = ry, rp = [rcx, rcy, pjZ];
      rod([rcx,ry,pjZ-.14],[rcx,ry,pjZ-.07],rr*.84,rr*.84,T.iron,T.iron,24);
      rod([pjX + rx * .45, 3.85, pjZ], [rcx, rcy, pjZ], .10, .09, T.iron, T.iron, 8);
      rod([rcx, rcy, pjZ - .18], [rcx, rcy, pjZ + .18], .22, .22, T.brass, T.iron, 12, 0, 11, rp);
      for (let i = 0; i < 14; i++) {
        const a0 = (i / 14) * Math.PI * 2, a1 = ((i + 1) / 14) * Math.PI * 2;
        rod([rcx + Math.cos(a0) * rr, rcy + Math.sin(a0) * rr, pjZ],
            [rcx + Math.cos(a1) * rr, rcy + Math.sin(a1) * rr, pjZ], .085, .085, T.brass, T.brass, 6, 0, 11, rp);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        rod(rp, [rcx + Math.cos(a) * rr, rcy + Math.sin(a) * rr, pjZ], .055, .05, T.slate, T.brass, 6, 0, 11, rp);
      }
    }
  }

  /* ==================== 24. 高原气象站 (WEATHERSTATION) ==================== */
  function buildWeatherstationSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], door: [9,1], wellRoof: [11,1], lhWhite: [10,5], grassSide: [6,0],
      bikeTeal: [5,4], openBook: [7,8], flowerY: [5,1], flowerP: [6,1],
      solarPanel: [8,11], windsock: [9,11], alpineGrass: [10,11],
    };
    const { addBox, rod } = miniatureParts(T);

    // 1. 三层高原岩石原木底座 + 高山草甸、零星野花圆石与远方双层覆雪阿尔卑斯雪峰群
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([0, -.09, BOARD_CENTER_Z], [BOARD_SIZE, .18, BOARD_SIZE],
      [T.grassSide, T.grassSide, T.alpineGrass, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    for (const [fx, fz, col] of [[-10.2,4.5,T.flowerY],[-7.8,6.8,T.flowerP],[-3.4,7.4,T.flowerY],[2.2,6.8,T.flowerP],[8.6,6.4,T.flowerY],[10.4,1.8,T.flowerP],[-9.4,1.6,T.flowerP]]) {
      addSceneSphere(fx, .14, fz, .22, .16, .22, 4, 6, col);
    }
    for (const [rx, rz, rw, rh] of [[-11.2,-2.2,1.15,.62],[-9.8,7.4,.95,.48],[10.6,6.2,1.25,.66],[4.8,-7.6,1.10,.56]]) {
      addSceneSphere(rx, rh * .45, rz, rw, rh, rw * .82, 5, 8, T.stone);
    }
    // 远景双色雪峰（深蓝岩基 + 洁白雪顶峰脊，层次分明！）
    for (const [x,h,w] of [[-11,4.8,4],[-7.6,7.65,6.2],[-4.5,6.05,4.9],[.8,4.9,6.5],[5.8,7.65,6.2],[10,5.7,4.6]])
      addSceneRidgeHill(x,h,-13.62,w,w,2.86,T.mtnFar,9,-10.42);
    for (const [x,h] of [[-10,2.9],[-3.8,2.5],[4.1,3.55],[10.3,3.1]])
      addSceneRidgeHill(x,h,-10.44,6,6.5,2.55,T.mtnMid,10,-7.82);
    for (let j=0;j<44;j++) {
      const x=11.96*Math.sin(15.9*j),z=4.4+4.8*Math.cos(10.51*j);
      if(Math.abs(x)<3.7 && z<5) continue;
      for (let i=-1;i<=1;i++)
        rod([x,0,z],[x+i*.14,.17+.16*Math.abs(Math.sin(j+i)),z+.07],.052,.008,i===0?T.leaf:T.deepLeaf,T.leaf,4);
      if(j%4===1) addSceneSphere(x,.31,z,.103,.082,.102,3,6,T.flowerY);
    }

    const stX = -5.60, stZ = -4.20;
    // 观测室的金属檐口、百叶与观测穹顶的导轨
    for (const y of [.65,2.97]) addBox([stX,y,stZ],[7.44,.142,4.82],T.slate);
    for (const s of [-1,1]) {
      addBox([stX+s*2.18,1.16,stZ+2.45],[2.07,.13,.32],T.wood);
      addBox([stX+s*.77,1.56,stZ+2.4],[.143,2.21,.17],T.slate);
      for(let j=0;j<7;j++)addBox([stX+s*3.67,1.58+j*.135,stZ],[.12,.08,1.35],T.slate,{rot:[0,0,s*.36]});
    }
    addBox([stX,2.76,stZ+2.54],[2.15,.14,.64],T.wood);
    for (let j=0;j<14;j++) {
      const p=a=>[stX+1.85,4.1+1.197*Math.sin(a),stZ-.6+1.163*Math.cos(a)];
      rod(p(j*Math.PI/14),p((j+1)*Math.PI/14),.083,.083,T.slate);
    }
    addBox([stX, .24, stZ], [8.10, .48, 5.45], T.stone);
    addBox([stX, .16, stZ + 2.96], [2.15, .32, .74], T.stone);
    addBox([stX, 1.88, stZ], [7.25, 2.88, 4.65], T.plaster);
    for (const ox of [-3.62, 3.62]) for (const oz of [-2.32, 2.32]) addBox([stX + ox, 1.88, stZ + oz], [.20, 2.90, .20], T.slate);
    addBox([stX, 3.58, stZ], [8.35, .44, 5.55], T.wellRoof, { rot: [.12, 0, 0], tag: 3 });
    // 太阳能板与支撑架
    addBox([stX - 1.35, 3.94, stZ + .55], [3.80, .14, 2.40], T.solarPanel, { rot: [.16, 0, 0], stretch: true });
    // 16 边圆基环 + 半球玻璃观测穹顶
    rod([stX + 1.85, 3.74, stZ - .60], [stX + 1.85, 4.10, stZ - .60], 1.24, 1.20, T.slate, T.brass, 16);
    addSceneDome(stX + 1.85, 4.10, stZ - .60, 1.15, 1.15, 1.18, 16, T.bikeTeal, 0);
    // 无线电八木天线
    rod([stX - 3.30, 3.65, stZ - 1.80], [stX - 3.30, 6.05, stZ - 1.80], .065, .045, T.slate, T.slate, 6);
    for (const [ay, aw] of [[5.10, .75], [5.55, .58], [5.92, .42]]) rod([stX - 3.30 - aw, ay, stZ - 1.80], [stX - 3.30 + aw, ay, stZ - 1.80], .032, .032, T.slate, T.slate, 5);
    addBox([stX, 1.50, stZ + 2.35], [1.30, 2.18, .14], T.door, { stretch: true });
    for (const ox of [-2.18, 2.18]) {
      addBox([stX + ox, 1.88, stZ + 2.33], [1.72, 1.34, .10], T.slate);
      addBox([stX + ox, 1.88, stZ + 2.36], [1.56, 1.18, .10], T.win, { stretch: true, tag: 4 });
    }

    // 3. 中央三节渐变圆柱橙白条纹风向袋（part: 8 迎风飘扬，保留 T.windsock！）
    addBox([1.40, .20, -3.20], [.92, .40, .92], T.stone);
    rod([1.40, .38, -3.20], [1.40, 5.95, -3.20], .10, .07, T.slate, T.slate, 8);
    const wsPiv = [1.50, 5.66, -3.20];
    rod([1.52, 5.64, -3.20], [2.62, 5.48, -3.20], .42, .32, T.windsock, T.windsock, 12, 0, 8, wsPiv);
    rod([2.62, 5.48, -3.20], [3.55, 5.32, -3.20], .32, .22, T.windsock, T.windsock, 12, 0, 8, wsPiv);
    rod([3.55, 5.32, -3.20], [4.32, 5.14, -3.20], .22, .14, T.roof,     T.roof,     10, 0, 8, wsPiv);

    // 4. 右侧真圆柱钢格构测风高塔 + 橙色攀爬梯 + 护栏平台 + 三杯旋转风速仪（part: 12）+ 航空红灯
    const twX = 7.80, twZ = -3.80;
    for(const s of [-1,1]) {
      rod([twX+s*1.25,4.42,twZ],[twX+s*3.38,.07,twZ-1.32],.024,.024,T.metal);
      addBox([twX+s*3.38,.106,twZ-1.32],[.48,.22,.44],T.stone);
    }
    for(let i=0;i<6;i++) addBox([twX+.29,1.36+i*.148,twZ],[1.12,.093,.87],T.lhWhite);
    rod([twX+.29,.44,twZ],[twX+.29,2.24,twZ],.15,.15,T.slate);
    addBox([twX+.29,2.26,twZ],[1.36,.132,1.1],T.slate);
    addBox([twX, .22, twZ], [3.35, .44, 3.00], T.stone);
    const corners = [[-1.35,-1.15],[1.35,-1.15],[-1.35,1.15],[1.35,1.15]];
    for (const [ox, oz] of corners) rod([twX + ox, .42, twZ + oz], [twX + ox * .92, 6.62, twZ + oz * .92], .085, .072, T.slate, T.slate, 7);
    for (const [y0, y1] of [[.45, 2.25], [2.25, 4.35], [4.35, 6.45]]) {
      const f0 = 1 - y0 / 6.62 * .08, f1 = 1 - y1 / 6.62 * .08;
      rod([twX - 1.35 * f1, y1, twZ + 1.15 * f1], [twX + 1.35 * f1, y1, twZ + 1.15 * f1], .055, .055, T.slate, T.slate, 5);
      rod([twX - 1.35 * f1, y1, twZ - 1.15 * f1], [twX + 1.35 * f1, y1, twZ - 1.15 * f1], .055, .055, T.slate, T.slate, 5);
      rod([twX - 1.35 * f1, y1, twZ - 1.15 * f1], [twX - 1.35 * f1, y1, twZ + 1.15 * f1], .055, .055, T.slate, T.slate, 5);
      rod([twX + 1.35 * f1, y1, twZ - 1.15 * f1], [twX + 1.35 * f1, y1, twZ + 1.15 * f1], .055, .055, T.slate, T.slate, 5);
      // 正面与侧面交叉斜撑
      rod([twX - 1.35 * f0, y0, twZ + 1.15 * f0], [twX + 1.35 * f1, y1, twZ + 1.15 * f1], .042, .042, T.slate, T.slate, 5);
      rod([twX + 1.35 * f0, y0, twZ + 1.15 * f0], [twX - 1.35 * f1, y1, twZ + 1.15 * f1], .042, .042, T.slate, T.slate, 5);
    }
    for (const lx of [-1.05, -.55]) rod([twX + lx, .45, twZ + 1.24], [twX + lx, 6.62, twZ + 1.16], .038, .038, T.roof, T.roof, 5);
    for (let ry = .85; ry <= 6.2; ry += .60) rod([twX - 1.05, ry, twZ + 1.22], [twX - .55, ry, twZ + 1.22], .030, .030, T.roof, T.roof, 5);
    addBox([twX, 6.62, twZ], [3.35, .20, 2.95], T.slate);
    for (const [ox, oz] of [[-1.60,-1.40],[1.60,-1.40],[-1.60,1.40],[1.60,1.40]]) rod([twX + ox, 6.70, twZ + oz], [twX + ox, 7.42, twZ + oz], .045, .045, T.slate, T.slate, 5);
    rod([twX - 1.60, 7.40, twZ + 1.40], [twX + 1.60, 7.40, twZ + 1.40], .045, .045, T.slate, T.slate, 5);
    rod([twX - 1.60, 7.40, twZ - 1.40], [twX + 1.60, 7.40, twZ - 1.40], .045, .045, T.slate, T.slate, 5);
    rod([twX - 1.60, 7.40, twZ - 1.40], [twX - 1.60, 7.40, twZ + 1.40], .045, .045, T.slate, T.slate, 5);
    rod([twX + 1.60, 7.40, twZ - 1.40], [twX + 1.60, 7.40, twZ + 1.40], .045, .045, T.slate, T.slate, 5);
    // 绕 Y 轴连续旋转三杯风速仪（part: 12）+ 航空红灯
    rod([twX, 6.72, twZ], [twX, 8.62, twZ], .085, .065, T.slate, T.brass, 8);
    const anPiv = [twX, 8.42, twZ];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      rod(anPiv, [twX + Math.cos(a) * 1.05, 8.42, twZ + Math.sin(a) * 1.05], .042, .038, T.slate, T.slate, 6, 0, 12, anPiv);
      addSceneSphere(twX + Math.cos(a) * 1.08, 8.42, twZ + Math.sin(a) * 1.08, .20, .20, .20, 5, 8, T.bikeTeal, 0, 12, anPiv);
    }
    rod([twX + 1.32, 6.72, twZ], [twX + 1.32, 7.75, twZ], .045, .04, T.slate, T.slate, 6);
    addSceneSphere(twX + 1.32, 7.88, twZ, .20, .22, .20, 6, 10, T.lantern, 5);

    // 5. 前景原木观测记录台（观测日记 + 圆柱保温壶）+ 板条木长凳
    addBox([-1.0, 1.08, 2.80], [3.55, .20, 1.82], T.wood);
    for (const [ox, oz] of [[-1.5,-.72],[1.5,-.72],[-1.5,.72],[1.5,.72]]) rod([-1.0 + ox, 0, 2.80 + oz], [-1.0 + ox, 1.02, 2.80 + oz], .085, .085, T.darkWood, T.darkWood, 7);
    addBox([-1.25, 1.23, 2.80], [1.65, .09, 1.06], T.openBook, { stretch: true });
    rod([.22, 1.18, 2.65], [.22, 1.64, 2.65], .15, .14, T.roof, T.slate, 10);
    addBox([4.4, .72, 3.40], [4.35, .20, 1.25], T.wood);
    for (const ox of [2.6, 6.2]) for (const oz of [-.42, .42]) rod([ox, 0, 3.40 + oz], [ox, .68, 3.40 + oz], .08, .08, T.darkWood, T.darkWood, 6);
    for (const by of [1.14, 1.50]) addBox([4.4, by, 2.84], [4.35, .26, .14], T.wood, { rot: [-.10, 0, 0] });
    for (const ox of [2.6, 6.2]) rod([ox, .68, 2.94], [ox, 1.62, 2.82], .07, .065, T.darkWood, T.darkWood, 6);
  }

  /* ==================== 25. 河谷水磨坊 (WATERMILL) ==================== */
  function buildWatermillSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], door: [9,1], grassSide: [6,0], pondWater: [8,7], pierPlank: [10,8],
      waterWheel: [12,8], millRoof: [11,11], flourSack: [12,11], smoke: [4,2],
      lhWhite: [10,5], flowerY: [5,1],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);

    // 1. 三层河谷底座 + 前景草地土路 + 中央碧绿奔流河谷溪水（tag: 16）+ 远岸山林
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([0, -.09, 6.80], [BOARD_SIZE, .18, 8.40],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    addBox([0, .01, 6.90], [BOARD_SIZE, .04, 2.50], T.dirt);
    addBox([0, -.16, -2.60], [BOARD_SIZE, .12, 10.40],
      [T.dirt, T.dirt, T.pondWater, T.darkWood, T.dirt, T.dirt], { tag: 16 });
    addBox([0, -.09, -11.40], [BOARD_SIZE, .18, 7.20],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    // 河岸天然圆石 + 漂浮精致小木帆船（part: 2）
    for (const [rx, rz, rw, rh] of [[-11.2,2.5,.95,.46],[-1.0,2.5,.88,.42],[2.0,2.3,.92,.44],[7.6,2.5,1.02,.48],[10.8,2.2,.85,.40],[-10.6,-7.6,1.0,.46],[4.8,-7.8,.90,.42]]) {
      addSceneSphere(rx, rh * .45, rz, rw, rh, rw * .82, 5, 8, T.stone);
    }
    const btPiv = [4.8, .02, -3.4];
    addBox([4.8, .08, -3.4], [1.45, .28, .66], T.wood, { part: 2, pivot: btPiv });
    rod([4.8, .18, -3.4], [4.8, 1.38, -3.4], .038, .030, T.darkWood, T.darkWood, 6, 0, 2, btPiv);
    addBox([5.08, .86, -3.4], [.66, .84, .06], T.lhWhite, { part: 2, pivot: btPiv });
    addSceneRidgeHill(-7.0, 4.9, -14.0, 6.0, 6.0, 2.6, T.mtnFar, 9, -11.2);
    addSceneRidgeHill( 6.0, 5.3, -14.0, 6.5, 6.5, 2.6, T.mtnMid, 10, -11.2);
    addSceneRidgeHill(-.36,3.62,-13.8,5,6,2.4,T.mtnMid,10,-11.2);
    for (let i=0;i<19;i++) {
      const x=-11.65+i*1.28,z=-9.94+.91*Math.sin(i*7.81),h=1.8+.63*Math.cos(i*3.54)+.53*Math.sin(i*.94);
      rod([x,0,z],[x+.12,h+.42,z],.136,.071,T.darkWood);
      for(const s of [-1,1]) {
        rod([x,h*.54,z],[x+s*.54,h,z+.24],.068,.034,T.wood);
        addSceneSphere(x+s*.54,h+.16,z+.24,.79,.76,.74,5,7,s===1?T.deepLeaf:T.leaf,2);
      }
      addSceneSphere(x+.13,h+.86,z,.94,.85,.87,5,8,i%3?T.leaf:T.newLeaf,2);
      addSceneSphere(x,.25,z+1.04,1.07,.53,.66,4,7,i%2?T.deepLeaf:T.leaf,2);
    }
    for(let j=0;j<34;j++) {
      const x=-12.46+j*.75,z=(j%3?2.76:-7.65)+.22*Math.sin(j*8.21);
      if(x>-6.6 && x<-3.12 || x>2 && x<5)continue;
      for (let i=-1;i<=1;i++)
        rod([x,-.078,z],[x+i*.164,.42+.29*Math.sin(2.66*j+i),z+.088],.054,.007,i?T.leaf:T.deepLeaf,T.leaf,4);
    }

    const mX = -5.20, mZ = -2.40;
    for(const s of [-1,1]) {
      const x=mX+3.63*s;
      for(const z of [-2.32,0,2.32]) addBox([x,2.18,mZ+z],[.18,2.92,.18],T.darkWood);
      for(const y of [.84,3.5]) addBox([x,y,mZ],[.19,.18,4.85],T.darkWood);
      for(const d of [-1,1]) rod([x,.84,mZ],[x,3.52,mZ+d*2.32],.101,.101,T.wood);
      addBox([mX+s*2.25,1.44,.13],[1.95,.138,.34],T.wood);
      addBox([mX+s*.86,1.77,.11],[.19,2.28,.23],T.darkWood);
    }
    addBox([mX,2.96,.33],[2.42,.18,.91],T.wood,{rot:[.17,0,0]});
    addBox([mX, .36, mZ], [8.10, .72, 5.85], T.stone);
    addBox([mX, 2.18, mZ], [7.20, 2.92, 4.80], T.plaster);
    for (const ox of [-3.56, 0.0, 3.56]) addBox([mX + ox, 2.18, mZ + 2.42], [.24, 2.94, .14], T.darkWood);
    addBox([mX, 3.60, mZ + 2.42], [7.30, .20, .16], T.darkWood);
    addBox([mX, .78, mZ + 2.42], [7.30, .20, .16], T.darkWood);
    tiledRoof(mX, 5.65, mZ, 8.60, 3.05, 2.05, 7, 15, false, false);
    for (const side of [-1, 1]) {
      const gx = mX + side * 3.56;
      pushSceneTri([gx, 3.60, mZ - 2.40], [gx, 3.60, mZ + 2.40], [gx, 5.56, mZ], T.plaster, 0, [mX, 4.3, mZ]);
    }
    addBox([mX + 1.5, 5.55, mZ - .7], [1.05, 1.75, 1.05], T.stone);
    addBox([mX + 1.5, 6.46, mZ - .7], [1.22, .18, 1.22], T.darkWood);
    addSceneSphere(mX + 1.5, 6.95, mZ - .7, .34, .30, .34, 5, 8, T.smoke, 7, 6, [mX + 1.5, 6.45, mZ - .7]);
    addSceneSphere(mX + 1.75, 7.45, mZ - .8, .26, .24, .26, 5, 7, T.smoke, 7, 7, [mX + 1.5, 6.45, mZ - .7]);
    addBox([mX, 1.66, mZ + 2.44], [1.45, 2.10, .14], T.door, { stretch: true });
    for (const ox of [-2.25, 2.25]) {
      addBox([mX + ox, 2.18, mZ + 2.42], [1.54, 1.40, .10], T.darkWood);
      addBox([mX + ox, 2.18, mZ + 2.45], [1.38, 1.24, .10], T.win, { stretch: true, tag: 4 });
    }

    // 3. 跨河斜木桥（圆柱护栏立柱 + 顶扶手）
    addBox([mX + .5, .36, 2.10], [3.30, .24, 5.35], T.pierPlank, { rot: [.06, 0, 0] });
    for (const ox of [-1.52, 1.52]) {
      rod([mX + .5 + ox, 1.32, -.40], [mX + .5 + ox, 1.02, 4.60], .065, .065, T.darkWood, T.darkWood, 6);
      for (const pz of [-.2, 1.4, 3.0, 4.4]) rod([mX + .5 + ox, .20, pz], [mX + .5 + ox, 1.26 - (pz + .2) * .05, pz], .075, .07, T.darkWood, T.darkWood, 6);
    }

    // 4. 英雄 16 边双圈实木大水车（part: 11 平顺旋转 + 架高导水木槽倾泻水流 tag: 18！）
    const whX = 1.02, whY = 1.88, whZ = .53, whPiv = [whX, whY, whZ], whR = 1.88;
    rod([whX,whY,whZ-1.16],[whX,whY,whZ+.56],.26,.26,T.darkWood,T.brass,16,0,11,whPiv);
    rod([whX,whY,whZ+.4],[whX,whY,whZ+.47],.376,.376,T.brass,T.waterWheel,16,0,11,whPiv);
    addBox([-.33,whY,whZ-.98],[3.14,.26,.4],T.darkWood);
    for(const dx of [-.98,.98]) rod([whX+dx,-.1,whZ-.98],[whX,whY,whZ-.98],.139,.136,T.wood);
    for (const wz of [whZ - .28, whZ + .28]) {
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2;
        rod([whX + Math.cos(a0) * whR, whY + Math.sin(a0) * whR, wz],
            [whX + Math.cos(a1) * whR, whY + Math.sin(a1) * whR, wz], .095, .095, T.waterWheel, T.waterWheel, 6, 0, 11, whPiv);
        if (i % 2 === 0) rod([whX, whY, wz], [whX + Math.cos(a0) * whR, whY + Math.sin(a0) * whR, wz], .068, .062, T.darkWood, T.darkWood, 6, 0, 11, whPiv);
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addBox([whX + Math.cos(a) * whR, whY + Math.sin(a) * whR, whZ], [.34, .27, .84],
        T.waterWheel, { rot: [0, 0, a], part: 11, pivot: whPiv });
    }
    // 导水高槽与支撑木架 + 倾泻流丝
    addBox([whX, 4.02, whZ - 2.39], [.82, .28, 3.75], T.wood);
    addBox([whX, 4.14, whZ - 2.39], [.48, .12, 3.75], T.pondWater, { tag: 18 });
    for(const dx of [-.32,.32]) addBox([whX+dx,4.21,whZ-2.39],[.14,.2,3.75],T.darkWood);
    for(const dx of [-.15,0,.15])
      rod([whX+dx,4.14,whZ-.52],[whX+dx,3.72,whZ-.18],.086,.06,T.pondWater,T.pondWater,6,18);
    for (const tz of [whZ - 1.2, whZ - 3.4]) for (const ox of [-.34, .34]) rod([whX + ox, -.08, tz], [whX + ox, 3.96, tz], .085, .08, T.darkWood, T.darkWood, 6);

    // 5. 水闸木架（12 边真圆黄铜升降转轮）+ 河岸木长凳 + 双灯柱 + 圆鼓系口麻布面粉袋与满筐黄金麦粒
    for (const sx of [2.30, 4.50]) rod([sx, -.08, 2.80], [sx, 2.45, 2.80], .12, .11, T.darkWood, T.darkWood, 7);
    addBox([3.40, 2.30, 2.80], [2.65, .28, .38], T.darkWood);
    addBox([3.40, .85, 2.80], [2.10, 1.60, .24], T.wood);
    const glP = [3.40, 2.86, 2.80];
    rod([3.40, 2.40, 2.80], [3.40, 2.86, 2.80], .06, .06, T.iron, T.iron, 6);
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      rod([glP[0] + Math.cos(a0) * .46, glP[1] + Math.sin(a0) * .46, glP[2]],
          [glP[0] + Math.cos(a1) * .46, glP[1] + Math.sin(a1) * .46, glP[2]], .045, .045, T.brass, T.brass, 5);
    }
    addBox([-8.2, .72, 5.6], [3.75, .22, 1.18], T.wood);
    for (const ox of [-9.7, -6.7]) rod([ox, 0, 5.6], [ox, .68, 5.6], .10, .10, T.darkWood, T.darkWood, 7);
    for (const lx of [-10.8, 6.8]) {
      rod([lx, 0, 3.8], [lx, 2.12, 3.8], .10, .09, T.darkWood, T.darkWood, 7);
      addBox([lx, 2.34, 3.8], [.52, .56, .52], T.lantern, { tag: 5, stretch: true });
      addSceneCone(lx, 2.62, 3.8, .48, .48, .32, 4, T.darkWood);
    }
    // 饱满系口麻布面粉袋 + 圆口麦粒谷筐
    addBox([9.8, .14, 4.6], [3.50, .22, 2.65], T.darkWood);
    for (const [fx, fz] of [[9.0, 4.1], [10.4, 4.2], [9.7, 5.2]]) {
      addSceneSphere(fx, .72, fz, .56, .54, .50, 6, 10, T.flourSack);
      rod([fx, 1.18, fz], [fx, 1.38, fz], .16, .24, T.flourSack, T.flourSack, 8);
      rod([fx, 1.16, fz], [fx, 1.24, fz], .20, .20, T.darkWood, T.darkWood, 8);
    }
    rod([7.7, .02, 5.4], [7.7, .92, 5.4], .46, .52, T.wood, T.darkWood, 12);
    addSceneDome(7.7, .90, 5.4, .48, .48, .26, 12, T.flowerY);
  }

  /* ==================== 26. 极光冰湖 (AURORA) ==================== */
  function buildAuroraSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      chime: [3,2], lhWhite: [10,5], pineForest: [3,5], plinthSide: [2,3],
      fire: [15,1], smoke: [4,2], auroraIce: [13,11], auroraRibbon: [14,11], snowGround: [15,11],
    };
    const { addBox, rod } = miniatureParts(T);

    // 1. 三层极地寒霜底座 + 前景皑皑雪岸 + 中央镜面极光冰湖 + 远岸针叶雪林与深峻极地雪峰
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.plinthSide);
    addBox([0, -.09, 6.60], [BOARD_SIZE, .18, 8.80],
      [T.plinthSide, T.plinthSide, T.snowGround, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -.16, -3.40], [BOARD_SIZE, .12, 11.20],
      [T.plinthSide, T.plinthSide, T.auroraIce, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -.09, -12.00], [BOARD_SIZE, .18, 6.00],
      [T.plinthSide, T.plinthSide, T.snowGround, T.darkWood, T.plinthSide, T.plinthSide]);
    // 岸边起伏雪包
    for (const [sx, sz, rw, rh] of [[-11.0,2.4,1.6,.42],[-6.2,2.5,1.4,.34],[2.6,2.3,1.5,.36],[10.4,2.4,1.8,.44],[-9.4,-8.8,1.5,.38],[8.2,-8.9,1.6,.40]]) {
      addSceneSphere(sx, rh * .32, sz, rw, rh, rw * .68, 5, 8, T.snowGround);
    }
    // 远景双色极地雪峰 + 2 层覆雪针叶林
    for (const [x,h,w] of [[-9,5.45,4.6],[-4,4.1,5.4],[2,3.35,5.4],[6.8,5.96,5.35],[11,3.4,2.5]]) {
      addSceneRidgeHill(x,h,-13.25,w,w,2.25,T.mtnFar,9,-11);
    }
    function fir(x,z,h) {
      rod([x,0,z],[x,h*.35,z],.074,.05,T.darkWood);
      for(let j=0;j<3;j++) {
        const y=h*(.12+.205*j), r=h*(.226-.043*j);
        addSceneCone(x,y,z,r,r,h*.47,7,T.pineForest);
        addSceneCone(x,y+h*.105,z,r*.84,r*.84,h*.38,7,T.snowGround);
      }
    }
    for(let i=0;i<43;i++) {
      const x=-12.24+i*.58+.17*Math.sin(i*14.7);
      fir(x,-10.36+.68*Math.sin(i*2.32),1.24+.86*Math.cos(i*1.96)+.093*Math.abs(x));
    }
    fir(11.63,3.35,4.23); fir(12.07,5.12,2.58); fir(-11.65,3.33,3.46);
    // 远山后同一层半透明极光，亮度与边缘衰减由着色器计算。
    translucentSheet([-13,2,-14.92],[13,2,-14.92],[13,12,-14.92],[-13,12,-14.92],T.auroraRibbon,26);

    // 3. 冰湖前景极地暖心营地：覆雪铜角装备箱+圆营灯、三联黄铜铃木架、铸铁柴火暖炉+木柴、覆雪长凳、极地高灯
    addBox([-8.8, .60, 4.4], [2.45, 1.15, 1.50], T.darkWood);
    for (const ox of [-1.18, 1.18]) addBox([-8.8 + ox, .60, 4.4], [.14, 1.18, 1.54], T.brass);
    addBox([-8.8, 1.22, 4.4], [2.52, .14, 1.56], T.snowGround);
    rod([-8.2, 1.28, 4.4], [-8.2, 2.02, 4.4], .22, .20, T.lantern, T.brass, 10, 5);
    addSceneCone(-8.2, 2.02, 4.4, .28, .28, .20, 10, T.iron);
    // 三联黄铜风铃木架
    rod([-4.8, 0, 3.8], [-4.8, 2.48, 3.8], .085, .08, T.darkWood, T.darkWood, 7);
    rod([-4.9, 2.40, 3.8], [-3.1, 2.40, 3.8], .075, .07, T.darkWood, T.darkWood, 7);
    for (const bx of [-4.45, -3.95, -3.45]) {
      rod([bx, 2.40, 3.8], [bx, 2.06, 3.8], .018, .018, T.brass, T.brass, 5, 0, 8, [bx, 2.40, 3.8]);
      addSceneCone(bx, 1.66, 3.8, .17, .17, .42, 8, T.chime, 0, null, 8, [bx, 2.40, 3.8]);
    }
    // 中央铸铁营地柴火炉（4 短腿 + 立体火焰锥 + 圆柱烟囱与升腾白烟 + 原木柴堆）
    for (const [ox, oz] of [[-.68,-.52],[.68,-.52],[-.68,.52],[.68,.52]]) rod([ox, 0, 4.6 + oz], [ox, .34, 4.6 + oz], .065, .055, T.iron, T.iron, 6);
    addBox([0.0, .96, 4.6], [1.65, 1.26, 1.32], T.slate);
    addBox([0.0, .90, 5.28], [1.02, .74, .08], T.iron);
    addSceneCone(0.0, .62, 5.32, .34, .18, .58, 7, T.fire, 6, null, 5, [0.0, .62, 5.32]);
    rod([.58, 1.56, 4.4], [.58, 3.32, 4.4], .11, .10, T.iron, T.iron, 10);
    addSceneSphere(.58, 3.68, 4.4, .26, .24, .26, 5, 8, T.smoke, 7, 6, [.58, 3.32, 4.4]);
    addSceneSphere(.74, 4.10, 4.3, .20, .18, .20, 5, 7, T.smoke, 7, 7, [.58, 3.32, 4.4]);
    for (const [lx, ly] of [[1.48, .16], [1.80, .16], [1.64, .40]]) rod([lx, ly, 4.25], [lx, ly, 5.35], .13, .13, T.darkWood, T.wood, 8);
    // 覆雪湖畔木长凳 + 高杆极地露营灯
    addBox([6.0, .68, 4.8], [4.55, .22, 1.38], T.wood);
    addBox([6.0, .83, 4.8], [4.45, .10, 1.28], T.snowGround);
    for (const ox of [4.2, 7.8]) for (const oz of [-.45, .45]) rod([ox, 0, 4.8 + oz], [ox, .64, 4.8 + oz], .085, .085, T.darkWood, T.darkWood, 6);
    addBox([6.0, 1.34, 4.18], [4.55, .70, .18], T.wood, { rot: [-.08, 0, 0] });
    addBox([6.0, 1.70, 4.15], [4.45, .10, .20], T.snowGround);
    rod([9.6, 0, 4.4], [9.6, .52, 4.4], .16, .14, T.darkWood, T.darkWood, 8);
    rod([9.6, .52, 4.4], [9.6, 1.48, 4.4], .34, .32, T.lantern, T.brass, 10, 5);
    addSceneCone(9.6, 1.48, 4.4, .48, .48, .32, 8, T.darkWood);
    addSceneCone(9.6, 1.60, 4.4, .42, .42, .22, 8, T.snowGround);
  }

  /* ==================== 27. 巨菇灯径 (GLOWGROVE) ==================== */
  function buildGlowgroveSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      mossTop: [0,7], mossSide: [1,7], pondWater: [8,7], spaceConsole: [10,9],
      shroomRed: [0,12], shroomPurple: [1,12], shroomTeal: [2,12], shroomGill: [3,12],
      flowerY: [5,1], flowerP: [6,1],
    };
    const { addBox, rod } = miniatureParts(T);

    // 1. 三层幽暗魔法苔林底座 + 蜿蜒圆润自然石板汀步小径
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.mossSide);
    addBox([0, -.09, BOARD_CENTER_Z], [BOARD_SIZE, .18, BOARD_SIZE],
      [T.mossSide, T.mossSide, T.mossTop, T.darkWood, T.mossSide, T.mossSide]);
    for (const [px, pz, rx, rz] of [
      [-1.8,-5.0,1.15,.95],[-.6,-2.6,1.25,1.02],[1.1,-.1,1.32,1.08],
      [ 3.4, 2.4,1.38,1.12],[ 5.8, 5.1,1.42,1.16],[8.2,7.8,1.50,1.20],[10.4,10.0,1.35,1.10],
    ]) {
      addSceneDome(px, .01, pz, rx, rz, .08, 12, T.stone);
      addSceneDome(px-.94,.014,pz+.93,.34,.276,.074,7,T.stone);
      addSceneDome(px-.41,.014,pz+1.16,.183,.156,.06,6,T.stone);
    }

    // 2. 弯曲菌柄、外翻菌裙与起伏的伞缘。大伞下的褶纹按圆周展开。
    function addGiantShroom(mx,mz,h,r,capTile,glow,lean=0) {
      const cx=mx-lean*h, n=r>2?22:12;
      const stem=t=>[mx-lean*h*t*t,h*t,mz+.09*r*Math.sin(t*Math.PI)];
      const radii=[.32,.185,.13,.119,.139,.24];
      for(let i=0;i<5;i++) rod(stem(i/5),stem((i+1)/5),r*radii[i],r*radii[i+1],T.plaster,T.plaster,10);
      rod(stem(.683),stem(.79),r*.296,r*.132,T.shroomGill,T.shroomGill,12);
      const height=r*(capTile===T.shroomPurple?1.07:capTile===T.shroomTeal?.58:.76);
      const point=(i,d,y)=>{
        const a=i*Math.PI*2/n, w=d*r*(1+.048*Math.sin(3*a+mx)+.025*Math.cos(5*a+mz));
        return [cx+Math.cos(a)*w-lean*y,h+y+d*d*r*.039*Math.sin(4*a+mz),mz+Math.sin(a)*w*.93];
      };
      const profile=[[.001,1],[.38,.952],[.71,.766],[.954,.397],[1.106,.14],[1.14,0],[1.132,-.073]];
      for(let i=0;i<n;i++) {
        for(let j=1;j<profile.length;j++) {
          const [r0,y0]=profile[j-1],[r1,y1]=profile[j];
          const a=point(i,r0,y0*height),b=point(i+1,r0,y0*height),c=point(i,r1,y1*height),d=point(i+1,r1,y1*height);
          const rim=glow && j===profile.length-1;
          pushSceneTri(a,b,c,rim?T.shroomGill:capTile,rim?44:43,null);
          pushSceneTri(b,d,c,rim?T.shroomGill:capTile,rim?44:43,null);
        }
        const edge=k=>point(k,1.132,-.073*height);
        pushSceneTri([cx,h-r*.14,mz],edge(i),edge(i+1),T.shroomGill,glow?44:0,null,[[0,.5],[1,0],[1,1]]);
      }
    }
    addGiantShroom(-7.6,-1.8,5.5,3.05,T.shroomRed,true,.087);
    addGiantShroom(7.2,-1.2,5.75,3.07,T.shroomPurple,true,-.09);
    for(const [x,z,h,r,t] of [
      [-10,-10.8,6.1,2.45,T.shroomTeal],[-6.17,-11.7,7,2.19,T.shroomPurple],
      [-2.1,-10.2,4.21,2.1,T.shroomTeal],[1.23,-12.5,3.71,1.58,T.shroomRed],
      [4.38,-10.37,5.72,2.32,T.shroomTeal],[9.05,-10.78,6.36,2.63,T.shroomPurple],
      [10.57,-6.4,3.36,1.63,T.shroomTeal],[-9.32,-6.55,3.25,1.63,T.shroomRed],
      [-4.31,-5.81,3.31,1.68,T.shroomPurple],[3.71,-5.36,3.24,1.46,T.shroomTeal],
      [2.86,-1.86,1.8,1.15,T.shroomRed]
    ]) addGiantShroom(x,z,h,r,t,z>-6,.102*Math.sin(x));
    for(let j=0;j<17;j++) {
      const x=-11.2+1.4*j,z=-8.74+1.57*Math.cos(j*1.7);
      addGiantShroom(x,z,1.36+.62*Math.sin(j*5),.73,j%3?T.shroomPurple:T.shroomTeal,false,.21);
    }
    for (const [mx, mz, tile, h, r] of [
      [-10.6,3.5,T.shroomPurple,1.25,.76],[-5.8,2.4,T.shroomPurple,1.15,.70],
      [9.6,3.2,T.shroomRed,1.30,.78],[10.8,5.8,T.shroomPurple,1.10,.68],[-8.2,6.8,T.shroomTeal,1.18,.72],
    ]) {
      addGiantShroom(mx, mz, h, r, tile, true, .08);
    }

    // 3. 地被与零星的漂浮孢子
    for (const [fx,fz] of [[-5.4,.6],[-2.2,5.2],[4.8,1.2],[7.8,4.4],[-9.2,1.4],[-10.6,7.6],[-7,-5],[9,-4],[11,8.7],[-.56,-6.7],[4,-3],[-7.35,7.16],[-11,-3.22]]) {
      for(let j=0;j<3;j++)
        addSceneSphere(fx+.49*Math.sin(j*8),.16,fz+.41*Math.cos(j*8),.75,.33,.61,4,7,j?T.deepLeaf:T.leaf,2);
      for(let j=0;j<9;j++) {
        const a=j*2.4+fx,p=[fx,.24,fz],dx=Math.cos(a),dz=Math.sin(a);
        const tip=[fx+dx,.686+.4*Math.cos(j*4),fz+dz];
        const mid=s=>[fx+.54*dx-s*.189*dz,.65,fz+.54*dz+s*.189*dx];
        foliageFace(p,mid(-1),mid(1),T.leaf,0,p);
        foliageFace(mid(-1),mid(1),tip,j%3?T.leaf:T.newLeaf,0,p);
      }
      for(let i=0;i<3;i++) {
        const x=fx+Math.cos(fz+i*5.2),y=1.52+.67*Math.sin(i+fx),z=fz+i*.29;
        addSceneSphere(x,y,z,.046,.046,.046,3,5,T.shroomGill,44,2,[x,y,z]);
      }
    }
    addBox([-3.6, .72, 3.2], [3.70, .26, 1.28], T.leaf);
    addBox([-3.6, 1.24, 2.66], [3.70, .68, .24], T.deepLeaf, { rot: [-.14, 0, 0] });
    for (const ox of [-5.1, -2.1]) for (const oz of [-.42, .42]) rod([ox, 0, 3.2 + oz], [ox, .68, 3.2 + oz], .09, .08, T.darkWood, T.darkWood, 6);
    addSceneDome(-.8, .02, .8, 1.28, .96, .42, 16, T.stone);
    addSceneDome(-.8, .38, .8, .96, .70, .06, 14, T.pondWater, 17);
    rod([.45, .02, .65], [.18, 1.75, .75], .06, .04, T.deepLeaf, T.deepLeaf, 6);
    const center=[.18,1.75,.75];
    const leafEdge=a=>[.18+1.26*Math.cos(a),1.96+.28*Math.cos(a)+.08*Math.sin(3*a),.75+.84*Math.sin(a)];
    for(let j=0;j<15;j++) foliageFace(center,leafEdge(j*.39),leafEdge((j+1)*.39),j%4?T.leaf:T.newLeaf,0,center);
  }

  /* ==================== 28. 老钟塔机芯阁 (CLOCKTOWER) ==================== */
  function buildClocktowerSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      floorPlank: [1,6], rugRed: [4,6], studySide: [15,8], bikeTeal: [5,4],
      clockFace: [4,12], gearBrass: [5,12], towerStone: [6,12], win: [8,1],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);

    // 1. 三层胡桃木底座 + 严格区分室内老木板地板与窗外村落绿地
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.stone);
    addBox([-.60, -.09, 1.40], [24.80, .18, 19.20],
      [T.darkWood, T.darkWood, T.floorPlank, T.darkWood, T.darkWood, T.darkWood]);
    addBox([0, -.09, -11.60], [BOARD_SIZE, .18, 6.80],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);
    addBox([12.40, -.09, 1.40], [1.20, .18, 19.20],
      [T.dirt, T.dirt, T.grassTop, T.darkWood, T.dirt, T.dirt]);
    // 窗外微缩村庄红瓦屋（tiledRoof）+ 绿树青山
    addSceneRidgeHill(-8.5, 4.6, -14.1, 5.5, 5.5, 2.0, T.mtnFar, 9, -12.0);
    addBox([-9.2, 1.45, -11.4], [2.6, 2.9, 2.2], T.plaster);
    tiledRoof(-9.2, 4.05, -11.4, 3.05, 1.35, 1.25, 4, 7, false, false);
    addBox([-9.2, 1.65, -10.28], [.72, .80, .08], T.win, { stretch: true, tag: 4 });
    for (const [tx, tz] of [[-7.2, -10.4], [-11.2, -10.6]]) {
      rod([tx, 0, tz], [tx, 1.80, tz], .12, .08, T.darkWood, T.darkWood, 6);
      addSceneSphere(tx, 2.30, tz, .86, .72, .80, 5, 8, T.leaf);
    }

    // 2. L 型暖砂岩钟塔剖面墙（左拱窗洞 + 延伸右墙至最右前角 Z = +10.72，干净深木顶梁！）
    const wallZ = -8.20, wallH = 8.60;
    addBox([-11.60, wallH * .5, wallZ], [2.80, wallH, .60], T.towerStone);
    addBox([ -9.10, 1.10,       wallZ], [2.60, 2.20,  .60], T.towerStone);
    addBox([ -9.10, 7.75,       wallZ], [2.60, 1.70,  .60], T.towerStone);
    addBox([  2.10, wallH * .5, wallZ], [19.80, wallH, .60], T.towerStone);
    addBox([ 11.80, wallH * .5, 1.26], [.60, wallH, 18.92], T.towerStone);
    addBox([-.60, wallH + .14, wallZ], [25.2, .28, .82], T.darkWood);
    addBox([11.80, wallH + .14, 1.26], [.82, .28, 19.16], T.darkWood);
    for (const px of [-10.4, -7.8, -.6, 10.6]) addBox([px, wallH * .5, wallZ + .34], [.28, wallH, .22], T.darkWood);
    addBox([-9.10, 2.24, wallZ + .14], [2.95, .24, .78], T.darkWood);
    addBox([-9.10, 4.55, wallZ + .08], [.16, 4.65, .20], T.darkWood);
    addBox([-9.10, 4.55, wallZ + .08], [2.60, .16, .20], T.darkWood);
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
      rod([-9.10 + Math.cos(a0) * 1.32, 5.72 + Math.sin(a0) * 1.22, wallZ + .18],
          [-9.10 + Math.cos(a1) * 1.32, 5.72 + Math.sin(a1) * 1.22, wallZ + .18], .14, .14, T.darkWood, T.darkWood, 6);
    }

    // 3. 黄铜双圈、分钟刻线和罗马字盘
    const cfX=-4.20,cfY=4.95;
    for(const [z,r,tile] of [[.72,3.12,T.darkWood],[.76,2.94,T.gearBrass],[.78,2.78,T.darkWood],[.8,2.62,T.gearBrass],[.815,2.49,T.clockFace]])
      rod([cfX,cfY,wallZ+z-.06],[cfX,cfY,wallZ+z],r,r,tile,tile,48);
    rod([cfX,cfY,wallZ+.3],[cfX,cfY,wallZ+.66],3.06,3.06,T.darkWood,T.darkWood,48);
    const dial=(a,r,offset=0)=>[cfX+r*Math.sin(a)+offset*Math.cos(a),cfY+r*Math.cos(a)-offset*Math.sin(a),wallZ+.836];
    for(let j=0;j<60;j++) {
      const a=j*Math.PI/30;
      rod(dial(a,j%5?2.34:2.24),dial(a,2.431),.026,.026,T.darkWood,T.darkWood,5);
    }
    ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((value,i)=>{
      const a=i*Math.PI/6;
      let dx=-Array.from(value,c=>c==='I'?.16:.32).reduce((a,b)=>a+b)/2;
      for(const c of value) {
        const half=c==='I'?.08:.16;
        dx+=half;
        for(const s of c==='I'?[0]:[-1,1])
          rod(dial(a,1.68,dx+(c==='X'?-s*.12:0)),dial(a,2.12,dx+s*.12),.042,.034,T.iron,T.iron,6);
        dx+=half;
      }
    });
    rod([cfX, cfY, wallZ + .78], [cfX, cfY, wallZ + .98], .24, .22, T.gearBrass, T.darkWood, 12);
    addBox([cfX, cfY + .72, wallZ + .88], [.16, 1.48, .08], T.darkWood, { part: 15, pivot: [cfX, cfY, wallZ + .88] });
    addBox([cfX, cfY + .98, wallZ + .92], [.11, 2.02, .08], T.darkWood, { part: 16, pivot: [cfX, cfY, wallZ + .92] });

    // 4. 同模数齿轮。动画编号 27–29 分别对应 20、16、12 齿。
    addBox([4.40,4.40,wallZ+.58],[10,6.8,.48],T.slate);
    addBox([4.40,4.40,wallZ+.62],[9.2,6,.44],T.interior);
    for(const y of [1.23,7.57]) addBox([4.4,y,wallZ+.85],[9.71,.106,.14],T.gearBrass);
    for(const x of [-.35,9.15]) {
      addBox([x,4.4,wallZ+.85],[.18,6.23,.14],T.darkWood);
      for(const y of [1.24,4.4,7.56]) rod([x,y,wallZ+.9],[x,y,wallZ+1],.116,.116,T.gearBrass);
    }
    function cog(x,y,count,part,phase) {
      const z=wallZ+1.1,pivot=[x,y,z],r=count*.082;
      const pt=(a,d)=>[x+d*Math.cos(a),y+d*Math.sin(a),z];
      rod([x,y,z-.27],[x,y,z+.164],.264,.25,T.gearBrass,T.gearBrass,16);
      rod([x,y,z+.16],[x,y,z+.22],.123,.123,T.slate,T.slate,8,0,part,pivot);
      for(let i=0;i<count;i++) {
        const a=phase+i*Math.PI*2/count;
        rod(pt(a,r-.137),pt(a+Math.PI*2/count,r-.137),.103,.103,T.gearBrass,T.gearBrass,7,0,part,pivot);
        addBox(pt(a,r),[.215,.185,.206],T.gearBrass,{rot:[0,0,a],part,pivot});
      }
      for(let i=0;i<6;i++) rod(pivot,pt(i*Math.PI/3,r-.131),.074,.066,T.gearBrass,T.gearBrass,6,0,part,pivot);
    }
    cog(2.08,5.45,20,27,0);
    cog(5.032,5.45,16,28,Math.PI/16);
    cog(7.328,5.45,12,29,0);
    cog(2.08,2.498,16,28,Math.PI/16);
    cog(7.328,3.154,16,28,Math.PI/16);
    const penP = [5.40, 4.20, wallZ + 1.38];
    rod(penP, [5.40, 1.05, wallZ + 1.38], .065, .065, T.gearBrass, T.gearBrass, 6, 0, 8, penP);
    rod([5.40, .88, wallZ + 1.24], [5.40, .88, wallZ + 1.52], .62, .62, T.gearBrass, T.gearBrass, 14, 0, 8, penP);
    for (const [wx, wy] of [[.65, 2.20], [9.15, 1.75]]) {
      rod([wx, wy + .55, wallZ + 1.25], [wx, 6.40, wallZ + 1.25], .032, .032, T.slate, T.slate, 5);
      rod([wx, wy - .55, wallZ + 1.25], [wx, wy + .55, wallZ + 1.25], .28, .28, T.gearBrass, T.gearBrass, 12);
    }

    // 5. 暖光柱灯 + 青绒长凳 + 复古皮箱与齿轮木箱 + 紫红地毯 + 钟表匠工作台与微型圆座钟
    for (const lx of [-.60, 10.60]) {
      addBox([lx, 2.68, wallZ + .62], [.62, .14, .58], T.darkWood);
      rod([lx, 2.75, wallZ + .65], [lx, 3.60, wallZ + .65], .24, .26, T.lantern, T.darkWood, 10, 5);
    }
    addBox([11.42, 4.40, -1.80], [.10, 2.40, 1.80], T.darkWood);
    addBox([11.38, 4.40, -1.80], [.06, 2.05, 1.48], T.bikeTeal);
    addBox([-4.2, .78, 3.6], [4.60, .32, 1.62], T.bikeTeal);
    for (const [ox, oz] of [[-2.0,-.6],[2.0,-.6],[-2.0,.6],[2.0,.6]]) rod([-4.2 + ox, 0, 3.6 + oz], [-4.2 + ox, .66, 3.6 + oz], .085, .08, T.darkWood, T.darkWood, 6);
    addBox([-9.4, .56, 3.2], [2.10, 1.08, 1.32], T.darkWood);
    for(const s of [-1,1]) {
      addBox([-9.4+s*.68,.57,3.2],[.128,1.115,1.353],T.gearBrass);
      rod([-4.2+s*2.13,.925,2.88],[-4.2+s*2.13,.925,4.32],.234,.234,T.bikeTeal,T.gearBrass,12);
      addBox([1.8+s*2.9,.054,4.6],[.082,.026,4.71],T.gearBrass);
      addBox([1.8,.054,4.6+s*2.32],[5.86,.026,.082],T.gearBrass);
    }
    for(const z of [-6.9,-3,1.36,5.52,9.97]) {
      addBox([11.41,4.36,z],[.32,8.64,.32],T.darkWood);
      rod([11.26,6.83,z],[11.26,8.44,z+ (z>5?-1.42:1.42)],.14,.14,T.wood);
    }
    for(const y of [.53,2.16,8.4]) addBox([11.39,y,1.26],[.29,.23,18.81],T.darkWood);
    addBox([-9.4, .60, 3.88], [.34, .22, .08], T.gearBrass);
    addBox([-7.0, .42, 3.5], [1.45, .80, 1.15], T.wood);
    for (const ox of [-.35, .35]) rod([-7.0 + ox, .82, 3.5], [-7.0 + ox, .94, 3.5], .24, .24, T.gearBrass, T.gearBrass, 10);
    addBox([1.8, .025, 4.6], [6.40, .04, 5.20], T.rugRed);
    addBox([8.2, 1.05, 2.6], [4.35, .20, 2.15], T.wood);
    for (const [ox, oz] of [[-1.9,-.85],[1.9,-.85],[-1.9,.85],[1.9,.85]]) rod([8.2 + ox, 0, 2.6 + oz], [8.2 + ox, 1.00, 2.6 + oz], .085, .08, T.darkWood, T.darkWood, 6);
    rod([8.2, 2.15, 2.38], [8.2, 2.15, 2.84], 1.02, 1.02, T.darkWood, T.gearBrass, 16);
    rod([8.2, 2.15, 2.82], [8.2, 2.15, 2.88], .82, .82, T.clockFace, T.clockFace, 16, 14);
    addBox([8.2, 2.40, 2.91], [.07, .52, .04], T.darkWood, { part: 15, pivot: [8.2, 2.15, 2.91] });
    addBox([8.2, 2.48, 2.93], [.05, .68, .04], T.darkWood, { part: 16, pivot: [8.2, 2.15, 2.93] });
    rod([6.6, 1.15, 2.8], [6.6, 1.28, 2.8], .30, .30, T.gearBrass, T.gearBrass, 12);
  }

  /* ==================== 29. 彩窗光廊 (GLASSHALL) ==================== */
  function buildGlasshallSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      openBook: [7,8], plinthSide: [2,3], lhWhite: [10,5],
      marbleFloor: [7,12], marbleWall: [8,12], stainedCenter: [9,12], stainedSide: [10,12], organPipes: [11,12],
    };
    const { addBox, rod } = miniatureParts(T);

    // 1. 三层大理石圣殿底座 + 严格区分室内棋盘格大理石地面与墙外石基
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.slate);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.plinthSide);
    addBox([-.60, -.09, .70], [24.80, .18, 20.60],
      [T.plinthSide, T.plinthSide, T.marbleFloor, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -.09, -12.30], [BOARD_SIZE, .18, 5.40],
      [T.slate, T.slate, T.plinthSide, T.darkWood, T.slate, T.slate]);
    addBox([12.40, -.09, .70], [1.20, .18, 20.60],
      [T.slate, T.slate, T.plinthSide, T.darkWood, T.slate, T.slate]);

    // 2. L 型哥特灰白大理石圣殿墙（右墙延伸至 Z = +10.72，干净石檐收顶！）+ 4 根圆柱形哥特石柱
    const wallZ = -9.60, wallH = 9.00;
    addBox([-.60, wallH * .5, wallZ], [24.80, wallH, .64], T.marbleWall);
    addBox([11.80, wallH * .5, .56], [.64, wallH, 20.32], T.marbleWall);
    addBox([-.60, wallH + .14, wallZ], [25.20, .28, .92], T.marbleWall);
    addBox([11.80, wallH + .14, .56], [.92, .28, 20.56], T.marbleWall);
    for (const cx of [-10.8, -4.4, 4.4, 10.8]) {
      addBox([cx, .30, wallZ + .58], [1.46, .60, 1.46], T.marbleWall);
      rod([cx, .58, wallZ + .58], [cx, wallH - .56, wallZ + .58], .46, .42, T.marbleWall, T.marbleWall, 12);
      addBox([cx, wallH - .36, wallZ + .58], [1.56, .52, 1.56], T.marbleWall);
    }
    for (const rz of [-2.4, 4.8]) {
      addBox([11.24, .30, rz], [1.10, .60, 1.10], T.marbleWall);
      rod([11.24, .58, rz], [11.24, wallH - .56, rz], .36, .34, T.marbleWall, T.marbleWall, 10);
      addBox([11.24, wallH - .36, rz], [1.20, .50, 1.20], T.marbleWall);
    }

    // 3. 三座巨幅发光哥特尖拱彩绘花窗（真曲线尖拱石券 + 地面七彩折射光影！）
    // 尖拱沿窗花的同一条曲线收口，外侧石雕包边，内侧铜框。
    for (const wx of [-7.6,0,7.6]) {
      const w=wx?2.3:3.1, h=wx?6.38:7.05, y=1.56;
      addBox([wx,y+h/2,wallZ+.42],[w*2,h,.16],wx?T.stainedSide:T.stainedCenter,{tag:42});
      for (const side of [-1,1]) {
        for(const [d,r,tile] of [[.17,.164,T.marbleWall],[0,.055,T.brass]]) {
          let prev=[wx+side*(w+d),y,wallZ+.58];
          for(let i=0;i<=12;i++) {
            const u=1-(i/12)**2;
            const p=[wx+side*(w+d)*u,y+h*(.62+.38*Math.sqrt(Math.max(0,1-.55*u-.45*u*u)))+d,wallZ+.58];
            rod(prev,p,r,r,tile); prev=p;
          }
        }
      }
      addBox([wx,y-.14,wallZ+.54],[2*w+.84,.28,.74],T.marbleWall);
      addBox([wx,y-.32,wallZ+.54],[2*w+.35,.09,.48],T.brass);
    }
    for (const x of [-10.8,-4.4,4.4,10.8]) for(const y of [.68,.92,7.94,8.26])
      rod([x,y,-9.02],[x,y+.12,-9.02],.58,.55,T.marbleWall);

    // 4. 石柱双哥特火炬壁灯 + 雕塑感大理石展翅天使像 + 11 根银管管风琴
    for (const lx of [-4.4, 4.4]) {
      rod([lx, 4.10, wallZ + 1.16], [lx, 4.85, wallZ + 1.24], .12, .16, T.brass, T.brass, 8);
      addSceneSphere(lx, 5.18, wallZ + 1.24, .30, .44, .30, 6, 10, T.lantern, 5);
    }
    const anX = -9.8, anZ = -5.6;
    addBox([anX, .28, anZ], [1.95, .56, 1.75], T.marbleWall);
    addBox([anX, .62, anZ], [1.45, .18, 1.35], T.lhWhite);
    addSceneCone(anX, .70, anZ, .66, .58, 1.95, 10, T.lhWhite);
    addSceneSphere(anX, 2.86, anZ, .32, .34, .32, 6, 10, T.lhWhite);
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      rod([anX + Math.cos(a0) * .36, 3.26, anZ + Math.sin(a0) * .36],
          [anX + Math.cos(a1) * .36, 3.26, anZ + Math.sin(a1) * .36], .032, .032, T.brass, T.brass, 5);
    }
    rod([anX,1.64,anZ],[anX,2.57,anZ],.34,.23,T.lhWhite);
    for(const s of [-1,1]) {
      rod([anX+s*.22,2.44,anZ],[anX+s*.06,2.22,anZ+.41],.134,.082,T.lhWhite);
      for(let j=0;j<6;j++)
        rod([anX+s*.29,2.25-j*.087,anZ-.14],[anX+s*(1.38-j*.104),3.22-j*.31,anZ-.46],.195,.033,T.lhWhite);
    }
    const ogX = -6.2, ogZ = -6.4;
    addBox([ogX, .85, ogZ], [3.65, 1.70, 1.78], T.darkWood);
    addBox([ogX, 1.46, ogZ + .94], [2.65, .18, .48], T.lhWhite);
    for (let i = -5; i <= 5; i++) {
      const ph = 3.35 - Math.abs(i) * .22;
      rod([ogX + i * .30, 1.68, ogZ - .22], [ogX + i * .30, 1.68 + ph, ogZ - .22], .11, .11, T.organPipes, T.organPipes, 10);
    }
    addBox([ogX, .54, ogZ + 1.85], [2.25, .20, .72], T.darkWood);
    for (const ox of [-.95, .95]) rod([ogX + ox, 0, ogZ + 1.85], [ogX + ox, .50, ogZ + 1.85], .08, .08, T.darkWood, T.darkWood, 6);

    // 5. 雕花木礼拜长椅 + 右侧讲经台与圣典 + 三分支黄铜高脚烛台
    addBox([-5.6, .78, 2.6], [5.45, .26, 1.72], T.darkWood);
    addBox([-5.6, 1.48, 1.82], [5.45, 1.24, .26], T.darkWood, { rot: [-.10, 0, 0] });
    for (const ox of [-2.65, 0.0, 2.65]) addBox([-5.6 + ox, .75, 2.45], [.24, 1.50, 1.82], T.darkWood);
    addBox([6.4, 1.25, 1.4], [3.25, .22, 1.95], T.darkWood);
    for (const [ox, oz] of [[-1.3,-.75],[1.3,-.75],[-1.3,.75],[1.3,.75]]) rod([6.4 + ox, 0, 1.4 + oz], [6.4 + ox, 1.20, 1.4 + oz], .095, .09, T.darkWood, T.darkWood, 6);
    addBox([6.4, 1.44, 1.4], [1.95, .12, 1.32], T.openBook, { rot: [.16, 0, 0], stretch: true });
    rod([9.8, .02, 2.4], [9.8, .22, 2.4], .58, .36, T.brass, T.brass, 12);
    rod([9.8, .20, 2.4], [9.8, 1.32, 2.4], .12, .10, T.brass, T.brass, 10);
    rod([9.12, 1.30, 2.4], [10.48, 1.30, 2.4], .075, .075, T.brass, T.brass, 8);
    for (const [ox, ch] of [[-.68, .78], [0.0, 1.02], [.68, .78]]) {
      rod([9.8 + ox, 1.32, 2.4], [9.8 + ox, 1.32 + ch, 2.4], .09, .085, T.lhWhite, T.lhWhite, 8);
      addSceneCone(9.8 + ox, 1.32 + ch, 2.4, .09, .09, .26, 7, T.lantern, 5);
    }
  }

  /* ==================== 30. 盛夏风筝台 (KITEROOF) ==================== */
  function buildKiteroofSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      ...farmTiles,
      step: [4,0], interior: [8,0], iron: [8,0], lantern: [14,0], metal: [15,0],
      win: [8,1], birdBlue: [8,4], bikeTeal: [5,4], rugRed: [4,6], potPlant: [12,10],
      adobeWall: [6,10], plinthSide: [2,3], lhWhite: [10,5], flowerY: [5,1], flowerP: [6,1],
      roofTileFloor: [12,12], kiteRed: [13,12], terracottaTown: [14,12], kiteAwning: [15,12],
    };
    const { addBox, rod, tiledRoof } = miniatureParts(T);

    // 1. 三层地中海暖石天台底座（前半暖石地砖 Z ∈ [-4.4, +11.0] + 后半微缩山城陶瓦坡顶屋海 Z ∈ [-15.0, -4.4]）
    addBox([0, -.82, BOARD_CENTER_Z], [BOARD_SIZE - .16, 1.08, BOARD_SIZE - .16], T.darkWood);
    addBox([0, -.24, BOARD_CENTER_Z], [BOARD_SIZE - .06, .14, BOARD_SIZE - .06], T.plinthSide);
    addBox([0, -.09, 3.30], [BOARD_SIZE, .18, 15.40],
      [T.plinthSide, T.plinthSide, T.roofTileFloor, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -.16, -9.70], [BOARD_SIZE, .12, 10.60],
      [T.plinthSide, T.plinthSide, T.adobeWall, T.darkWood, T.plinthSide, T.plinthSide]);

    // 2. 天台暖砖女儿墙、石压顶柱与两只立体停栖咕咕白鸽（part: 9）
    addBox([0, 1.15, -4.40], [BOARD_SIZE, 2.30, .56], T.adobeWall);
    addBox([0, 2.38, -4.40], [BOARD_SIZE + .2, .22, .78], T.plaster);
    for (const px of [-11.5, -4.2, 3.8, 11.5]) {
      addBox([px, 1.28, -4.40], [.78, 2.56, .84], T.plaster);
      addBox([px, 2.62, -4.40], [.92, .14, .98], T.plaster);
    }
    for (const [bx, dir] of [[7.3, 1], [8.5, -1]]) {
      const bp = [bx, 2.50, -4.40];
      addSceneSphere(bx, 2.66, -4.40, .24, .18, .18, 5, 8, T.birdBlue, 0, 9, bp);
      addSceneSphere(bx + dir * .16, 2.82, -4.40, .13, .13, .13, 5, 7, T.lhWhite, 0, 9, bp);
      rod([bx + dir * .24, 2.82, -4.40], [bx + dir * .36, 2.80, -4.40], .04, .01, T.brass, T.brass, 5, 0, 9, bp);
    }

    // 3. 女儿墙外层叠夏日山城陶瓦坡屋海（全数真片瓦 tiledRoof + 小烟囱 + 暖窗 + 远山！）
    addSceneRidgeHill(-6.5, 4.9, -14.2, 6.5, 6.5, 2.0, T.mtnFar, 9, -12.0);
    addSceneRidgeHill( 6.5, 5.1, -14.2, 6.5, 6.5, 2.0, T.mtnFar, 9, -12.0);
    for (const [hx, hz, hw, hh] of [
      [-9.8,-7.8,3.6,2.48],[-5.4,-8.2,3.8,3.26],[-.8,-7.6,4.0,2.64],[4.0,-8.0,3.8,3.51],[8.8,-7.8,4.0,2.7],
      [-7.6,-11.4,4.0,3.15],[-2.4,-11.6,4.2,3.96],[2.8,-11.2,4.0,3.44],[7.8,-11.5,4.2,3.26],
    ]) {
      addBox([hx, hh * .5, hz], [hw, hh, 2.8], T.plaster);
      tiledRoof(hx, hh + 1.48, hz, hw + .52, 1.65, 1.48, 4, 7, false, false);
      for (const side of [-1,1]) {
        const x=hx+side*hw*.5;
        pushSceneTri([x,hh,hz-1.4],[x,hh,hz+1.4],[x,hh+1.36,hz],T.plaster,0,[hx,hh,hz]);
        addBox([hx+side*hw*.22,hh*.58-.415,hz+1.5],[.88,.098,.235],T.wood);
      }
      addBox([hx+hw*.28,hh+1.53,hz-.3],[.59,.16,.59],T.plaster);
      addBox([hx + hw * .28, hh + .95, hz - .3], [.46, 1.05, .46], T.adobeWall);
      addBox([hx - hw * .22, hh * .58, hz + 1.44], [.68, .72, .08], T.win, { stretch: true, tag: 4 });
      addBox([hx + hw * .22, hh * .58, hz + 1.44], [.68, .72, .08], T.win, { stretch: true, tag: 4 });
    }

    // 4. 四片绷起的风筝面与弯曲长尾。牵线、骨架和飘带共享风场。
    for(const [x,y,z,r,color,accent,tx,ty,tz] of [
      [-8.6,10.66,-6.32,1.51,T.kiteRed,T.flowerY,-4.2,2.64,-4.4],
      [-1.6,11.22,-5.36,1.22,T.bikeTeal,T.lhWhite,.45,1.53,1.75],
      [6.54,10.27,-5.56,1.48,T.flowerY,T.kiteRed,3.8,2.64,-4.4]
    ]) {
      const p=[x,y,z], a=.26*Math.sin(x);
      const at=(u,v,d)=>[x+r*(u*Math.cos(a)-v*Math.sin(a)),y+r*(v*Math.cos(a)+u*Math.sin(a)),z+d-v*.25];
      const corners=[at(0,.75,0),at(.73,0,0),at(0,-1,0),at(-.73,0,0)];
      const cord=(u,v,w,t)=>rod(u,v,w,w,t,t,5,0,30,p);
      const cloth=(a,b,c,t)=>{
        pushSceneTri(a,b,c,t,45,null,null,30,p);
        pushSceneTri(c,b,a,t,45,null,null,30,p);
      };
      for(let i=0;i<4;i++) {
        cloth(at(0,0,.216),corners[i],corners[(i+1)%4],i%2?color:accent);
        cord(at(0,0,.248),corners[i],.032,T.darkWood);
      }
      let last=corners[2];
      for(let i=1;i<=9;i++) {
        const q=at(-.15*Math.sin(i*.69)-i*.045,-1-i*.184,.024);
        cord(last,q,.026,T.lhWhite);
        if(i%3===2) for(const s of [-1,1])
          cloth(q,[q[0]+s*.241,q[1]+.145,q[2]],[q[0]+s*.25,q[1]-.118,q[2]],i===5?accent:color);
        last=q;
      }
      last=at(0,0,.25);
      for(let i=1;i<=8;i++) {
        const q=mix3(at(0,0,.25),[tx,ty,tz],i/8);
        q[1]-=.35*Math.sin(i*Math.PI/8);
        cord(last,q,.018,T.lhWhite); last=q;
      }
    }

    // 5. 左粉白条纹凉棚（细铁立柱 + 波浪垂檐 + 野餐垫 + 圆润抱枕与西瓜茶盘）+ 繁花花槽 + 风筝手工桌 + 木躺椅
    const pgX = -6.80, pgZ = 1.60;
    for (const [ox, oz] of [[-3.4,-2.4],[3.4,-2.4],[-3.4,2.4],[3.4,2.4]]) rod([pgX + ox, 0, pgZ + oz], [pgX + ox, 3.12, pgZ + oz], .095, .085, T.slate, T.slate, 8);
    for(let j=0;j<11;j++) {
      const x=pgX+(j-5)*.71,tile=j%2?T.lhWhite:T.kiteAwning;
      addBox([x,3.22,pgZ],[.71,.132,5.55],tile,{rot:[.08,0,0]});
      addBox([x,2.88,pgZ+2.72],[.71,.3,.1],tile);
      addSceneSphere(x,2.74,pgZ+2.72,.355,.226,.051,5,10,tile);
    }
    for(const s of [-1,1]) addBox([pgX,3.08-.19*s,pgZ+2.4*s],[7.12,.172,.14],T.slate);
    addBox([pgX, .035, pgZ + .4], [5.85, .04, 4.25], T.rugRed);
    addSceneSphere(pgX - 1.6, .24, pgZ + .2, .54, .22, .48, 5, 8, T.bikeTeal);
    addSceneSphere(pgX + 1.5, .24, pgZ + .8, .54, .22, .48, 5, 8, T.flowerY);
    addBox([pgX, .18, pgZ + .5], [1.28, .12, .96], T.wood);
    addSceneSphere(pgX - .22, .38, pgZ + .5, .26, .20, .24, 5, 8, T.deepLeaf);
    rod([pgX + .26, .24, pgZ + .52], [pgX + .26, .46, pgZ + .52], .10, .11, T.lhWhite, T.bikeTeal, 8);
    for (const fx of [-11.0, 10.8]) {
      addBox([fx, .48, 2.0], [1.65, .96, 2.75], T.adobeWall);
      addBox([fx, .96, 2.0], [1.80, .14, 2.90], T.potPlant);
      for (const oz of [-.75, 0, .75]) {
        for(let j=0;j<6;j++) {
          const x=fx+.53*Math.sin(j*2.4),z=2+oz+.34*Math.cos(j*2.4),h=1.5+.38*Math.sin(j*3.8+oz);
          rod([fx,1,2+oz],[x,h,z],.092,.032,T.deepLeaf);
          addSceneSphere(x,h,z,.264,.25,.225,4,6,j%2?T.leaf:T.newLeaf,2);
          if(j%2) addSceneSphere(x,h+.23,z,.144,.132,.14,4,6,oz?T.flowerP:T.flowerY);
        }
      }
    }
    addBox([-.6, 1.05, 1.8], [3.55, .20, 1.92], T.wood);
    for (const [ox, oz] of [[-1.5,-.75],[1.5,-.75],[-1.5,.75],[1.5,.75]]) rod([-.6 + ox, 0, 1.8 + oz], [-.6 + ox, 1.00, 1.8 + oz], .085, .08, T.darkWood, T.darkWood, 6);
    addBox([-1.0, 1.21, 1.8], [1.25, .08, 1.15], T.kiteRed, { rot: [0, .35, 0], stretch: true });
    rod([.45, 1.16, 1.75], [.45, 1.56, 1.75], .24, .24, T.wood, T.lhWhite, 12);
    addBox([6.2, .72, 2.2], [4.75, .22, 2.40], T.wood);
    for (const [ox, oz] of [[-2.0,-.95],[2.0,-.95],[-2.0,.95],[2.0,.95]]) rod([6.2 + ox, 0, 2.2 + oz], [6.2 + ox, .68, 2.2 + oz], .09, .085, T.darkWood, T.darkWood, 6);
    addBox([6.2, 1.45, 1.15], [4.75, 1.05, .20], T.wood, { rot: [-.24, 0, 0] });
    addBox([6.2, .88, 2.25], [4.30, .16, 2.00], T.lhWhite);
  }

  /* ==================== 构建 Cuboid GPU 批处理 ==================== */
  function buildUnitCubeGeo() {
    const pos = [], nrm = [], uv = [], faceIds = [];
    const faces = [
      { n:[1,0,0],  v:[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]] },
      { n:[-1,0,0], v:[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]] },
      { n:[0,1,0],  v:[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]] },
      { n:[0,-1,0], v:[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]] },
      { n:[0,0,1],  v:[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]] },
      { n:[0,0,-1], v:[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]] },
    ];
    const quadUV = [[0,1],[1,1],[1,0],[0,0]];
    const idx = [0,1,2, 0,2,3];
    faces.forEach((f, fi) => {
      for (const k of idx) { pos.push(...f.v[k]); nrm.push(...f.n); uv.push(...quadUV[k]); faceIds.push(fi); }
    });
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), faceIds: new Float32Array(faceIds), count: 36 };
  }

  function faceDims(size, fi) {
    if (fi === 0 || fi === 1) return [size[2], size[1]];
    if (fi === 2 || fi === 3) return [size[0], size[2]];
    return [size[0], size[1]];
  }

  /* ==================== 烘焙光影辅助：体素占据栅格 + 地面接触 AO 贴图 ==================== */
  const AO_CELL = 0.3;
  const GROUND_AO_SIZE = 128;

  // 平移类动画件（列车、滚动外景）烘焙时位置是错的，一律排除在 AO 与地面贴图之外
  const isMovingPart = b => b.part === 10 || b.part === 19 || b.part === 20;

  function cuboidAabb(b) {
    const m = Mat4.trs(b.pos, b.rot, b.size);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const lx = i & 1 ? 0.5 : -0.5, ly = i & 2 ? 0.5 : -0.5, lz = i & 4 ? 0.5 : -0.5;
      const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
      const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
      const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
      if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
      if (wy < y0) y0 = wy; if (wy > y1) y1 = wy;
      if (wz < z0) z0 = wz; if (wz > z1) z1 = wz;
    }
    return [x0, x1, y0, y1, z0, z1];
  }

  // 返回 (px,py,pz) => AO 系数，用于给每个顶点烘焙接触阴影（整数栅格偏移 + 复用预计算 AABB）
  function buildOccupancyAo(boxes) {
    const CELL = AO_CELL, invCell = 1 / CELL;
    const gx0 = BOARD_MIN_X - 1.5, gy0 = -1.8, gz0 = BOARD_MIN_Z - 1.5;
    const nx = Math.ceil((BOARD_SIZE + 3.0) * invCell), ny = Math.ceil(12.0 * invCell), nz = Math.ceil((BOARD_SIZE + 3.0) * invCell);
    const nxy = nx * ny;
    const occ = new Uint8Array(nxy * nz);
    for (let bi = 0; bi < cuboids.length; bi++) {
      const b = cuboids[bi];
      if (b.tag === 6 || b.tag === 7 || b.tag === 8 || isMovingPart(b)) continue;
      const [x0, x1, y0, y1, z0, z1] = boxes[bi];
      const i0 = Math.max(0, Math.ceil((x0 - gx0) * invCell - 0.5)), i1 = Math.min(nx - 1, Math.floor((x1 - gx0) * invCell - 0.5));
      const j0 = Math.max(0, Math.ceil((y0 - gy0) * invCell - 0.5)), j1 = Math.min(ny - 1, Math.floor((y1 - gy0) * invCell - 0.5));
      const k0 = Math.max(0, Math.ceil((z0 - gz0) * invCell - 0.5)), k1 = Math.min(nz - 1, Math.floor((z1 - gz0) * invCell - 0.5));
      for (let k = k0; k <= k1; k++) {
        const kOff = k * nxy;
        for (let j = j0; j <= j1; j++) {
          const row = kOff + j * nx;
          for (let i = i0; i <= i1; i++) occ[row + i] = 1;
        }
      }
    }
    return (px, py, pz) => {
      const ci = Math.floor((px - gx0) * invCell);
      const cj = Math.floor((py - gy0) * invCell);
      const ck = Math.floor((pz - gz0) * invCell);
      const k0 = Math.max(0, ck - 1), k1 = Math.min(nz - 1, ck + 1);
      const j0 = Math.max(0, cj - 1), j1 = Math.min(ny - 1, cj + 1);
      const i0 = Math.max(0, ci - 1), i1 = Math.min(nx - 1, ci + 1);
      let c = 0;
      for (let k = k0; k <= k1; k++) {
        const kOff = k * nxy;
        for (let j = j0; j <= j1; j++) {
          const row = kOff + j * nx;
          for (let i = i0; i <= i1; i++) c += occ[row + i];
        }
      }
      return Math.max(0.45, 1 - 0.75 * c / 27);
    };
  }

  // 地面接触 AO：把落在地表上的构件投影成一张 128×128 的遮挡图（1=无遮挡）
  function buildGroundAoTexture(boxes) {
    const N = GROUND_AO_SIZE;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const pixels = new Uint8Array(N * N);
    const g = new Float32Array(N * N);
    const bx0 = BOARD_MIN_X, bz0 = BOARD_MIN_Z, bs = BOARD_SIZE;
    for (let bi = 0; bi < cuboids.length; bi++) {
      const b = cuboids[bi];
      if (b.tag === 6 || b.tag === 7 || b.tag === 8 || isMovingPart(b)) continue;
      const [x0, x1, y0, y1, z0, z1] = boxes[bi];
      if (y1 <= 0.12 || y0 > 6.5) continue;
      if (currentSceneId === 'town' && y1 <= TOWN_WALK_HEIGHT + .03) continue;
      if (x1 - x0 < 0.28 || z1 - z0 < 0.28 || (x1 - x0) * (z1 - z0) < 0.15) continue;
      const w = y0 <= 0.45 ? 1.0 : 0.36;
      const i0 = Math.max(0, Math.floor((x0 - bx0) / bs * N)), i1 = Math.min(N - 1, Math.floor((x1 - bx0) / bs * N));
      const k0 = Math.max(0, Math.floor((z0 - bz0) / bs * N)), k1 = Math.min(N - 1, Math.floor((z1 - bz0) / bs * N));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) g[k * N + i] = Math.max(g[k * N + i], w);
    }
    // 补上三角面构件与地面的接触柔影。
    if (detailedScenes.has(currentSceneId)) {
      for (const tri of customTris) {
        if (tri.tag === 8 || tri.tag === 11 || tri.part) continue;
        for (const [x,y,z] of [tri.a,tri.b,tri.c]) {
          if (y < (currentSceneId === 'town' ? .05 : .015) || y > .42) continue;
          const i = Math.floor((x - bx0) / bs * N), k = Math.floor((z - bz0) / bs * N);
          if (i >= 0 && i < N && k >= 0 && k < N) g[k*N+i] = 1;
        }
      }
    }
    const tmp = new Float32Array(N * N);
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        let s = 0, c = 0;
        for (let d = -2; d <= 2; d++) { const ii = i + d; if (ii >= 0 && ii < N) { s += g[k * N + ii]; c++; } }
        tmp[k * N + i] = s / c;
      }
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        let s = 0, c = 0;
        for (let d = -2; d <= 2; d++) { const kk = k + d; if (kk >= 0 && kk < N) { s += tmp[kk * N + i]; c++; } }
        g[k * N + i] = s / c;
      }
    }
    for (let i = 0; i < N * N; i++) pixels[i] = Math.round(255 * Math.max(0.42, 1 - 0.56 * g[i]));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, pixels);
    return tex;
  }

  /* ==================== 自动采集场景内置发光构件（暖窗外泄光、额外路灯、荧光体） ==================== */
  function harvestSceneLights(aabbs, ornaments) {
    const boxes = cuboids.map((b, i) => ({ b, aabb: aabbs[i] }));
    const isSolidAt = (px, py, pz, skip) => {
      for (let i = 0; i < boxes.length; i++) {
        const it = boxes[i];
        if (it.b === skip) continue;
        const t = it.b.tag;
        if (t === 4 || t === 5 || t === 6 || t === 7 || t === 8 || t === 14 || t === 15 || t === 16 || t === 17 || t === 18 || t === 19 || isMovingPart(it.b)) continue;
        const [x0, x1, y0, y1, z0, z1] = it.aabb;
        // 忽略极薄地表板，只检测建筑墙体/主体体积
        if (y1 - y0 < 0.35) continue;
        if (px >= x0 && px <= x1 && py >= y0 && py <= y1 && pz >= z0 && pz <= z1) return true;
      }
      return false;
    };

    const raw = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i].b;
      if (isMovingPart(b)) continue;
      const t = b.tag;
      if (t !== 4 && t !== 5 && t !== 14 && t !== 15 && t !== 16 && t !== 17 && t !== 18 && t !== 19) continue;
      const [px, py, pz] = b.pos;
      const [sx, sy, sz] = b.size;
      // 跳过极远景装饰（仅采集箱庭舞台主体区域内的发光体）
      if (px < BOARD_MIN_X - 1 || px > BOARD_MIN_X + BOARD_SIZE + 1 || pz < BOARD_MIN_Z - 1 || pz > BOARD_MIN_Z + BOARD_SIZE + 1) continue;

      if (t === 4 || t === 14) {
        // 建筑窗户 / 障子门：判断薄轴方向与建筑外部法线，让窗光真实倾泻到外墙、窗台与室外地面！
        let nx = 0, nz = 0;
        if (sz <= sx) {
          const hitPos = isSolidAt(px, py, pz + 0.42, b);
          const hitNeg = isSolidAt(px, py, pz - 0.42, b);
          nz = hitNeg && !hitPos ? 1 : (hitPos && !hitNeg ? -1 : 1);
        } else {
          const hitPos = isSolidAt(px + 0.42, py, pz, b);
          const hitNeg = isSolidAt(px - 0.42, py, pz, b);
          nx = hitNeg && !hitPos ? 1 : (hitPos && !hitNeg ? -1 : (px < 0 ? -1 : 1));
        }
        const span = Math.max(sx, sy, sz);
        const rad = Math.min(5.8, Math.max(4.4, 4.1 + span * 0.65));
        raw.push({
          kind: 'win',
          prio: 3,
          pos: [px + nx * 0.68, Math.max(0.45, py - 0.16), pz + nz * 0.68],
          haloPos: [px + nx * 0.18, py, pz + nz * 0.18],
          normal: [nx, 0, nz],
          color: t === 14 ? [1.0, 0.78, 0.42] : [1.0, 0.76, 0.34],
          radius: rad,
          strength: 0.96,
          haloSharp: 14.5,
          haloStr: 0.22,
        });
      } else if (t === 5) {
        raw.push({
          kind: 'lantern',
          prio: 2,
          pos: [px, py, pz],
          haloPos: [px, py, pz],
          normal: null,
          color: [1.0, 0.76, 0.36],
          radius: 4.9,
          strength: 0.92,
          haloSharp: 11.2,
          haloStr: 0.36,
        });
      } else if (t === 15) {
        raw.push({
          kind: 'bio',
          prio: 1,
          pos: [px, py + 0.12, pz],
          haloPos: [px, py, pz],
          normal: null,
          color: [0.38, 0.94, 0.86],
          radius: 4.6,
          strength: 0.72,
          haloSharp: 10.8,
          haloStr: 0.30,
        });
      } else if ((ornaments || currentSceneId === 'farm') && (t === 16 || t === 17 || t === 18 || t === 19) && py > 0.25) {
        const colMap = {
          16: [1.00, 0.42, 0.26], // 春节/圣诞 暖绯红
          17: [1.00, 0.72, 0.28], // 圣诞金星/中秋月灯/万圣南瓜 暖琥珀金
          18: [0.88, 0.52, 0.96], // 万圣紫蘑菇/七夕星紫粉/元宵粉灯
          19: [0.42, 0.88, 0.94], // 元宵天青/端午淡玉
        };
        raw.push({
          kind: 'festLantern',
          prio: 3,
          pos: [px, py, pz],
          haloPos: [px, py, pz],
          normal: null,
          color: colMap[t],
          radius: ornaments ? 3.1 : 4.4,
          strength: ornaments ? .49 : .90,
          haloSharp: 15.2,
          haloStr: 0.26,
        });
      }
    }

    // 合并距离过近（< 1.35 单位）且同法线的同类光源，避免同一扇组合窗占用多个槽位
    const merged = [];
    for (const l of raw) {
      let hit = null;
      for (const m of merged) {
        if (m.kind !== l.kind) continue;
        const d = Math.hypot(m.pos[0] - l.pos[0], m.pos[1] - l.pos[1], m.pos[2] - l.pos[2]);
        if (d < 1.35) {
          if (m.normal && l.normal && (m.normal[0] * l.normal[0] + m.normal[2] * l.normal[2]) < 0.5) continue;
          hit = m;
          break;
        }
      }
      if (hit) {
        hit.count = (hit.count || 1) + 1;
        const k = 1 / hit.count;
        hit.pos[0] = lerp(hit.pos[0], l.pos[0], k);
        hit.pos[1] = lerp(hit.pos[1], l.pos[1], k);
        hit.pos[2] = lerp(hit.pos[2], l.pos[2], k);
        hit.haloPos[0] = lerp(hit.haloPos[0], l.haloPos[0], k);
        hit.haloPos[1] = lerp(hit.haloPos[1], l.haloPos[1], k);
        hit.haloPos[2] = lerp(hit.haloPos[2], l.haloPos[2], k);
        hit.radius = Math.min(6.8, Math.max(hit.radius, l.radius) + 0.35);
      } else {
        merged.push({ ...l, pos: [...l.pos], haloPos: [...l.haloPos], count: 1 });
      }
    }

    // 优先保留窗户与近景灯笼（最多预留 12 槽给场景内置光源，另 12 槽留给玩家摆放的发光小摆件）
    merged.sort((a, b) => (b.prio - a.prio) || (b.pos[2] - a.pos[2]));
    return merged.slice(0, 12);
  }

  // References the existing scene atlas materials, in the order textile,
  // painted/printed detail, optical accent. The integer tag remains available
  // for depth, weather, emissive lighting and the scene's other special cases.
  const festivalMeshMaterials = {
    town:         [[[4,3],[7,3]], [[1,4]], []],           // 店铺遮阳布、咖啡外摆菜单
    camp:         [[[0,5],[1,5]], [], [[14,0]]],          // 两座帐篷的篷布与提灯
    sea:          [[[13,5],[14,5]], [[9,5]], []],         // 遮阳伞、沙滩布与塔身标带
    cabin:        [[[4,6],[5,6],[15,6]], [], []],         // 壁炉地毯、窗帘、搭巾
    garden:       [[[7,7]], [[10,7]], [[11,7]]],          // 廊下门帘、陶俑、石灯
    study:        [[], [[2,8],[7,8]], []],                 // 软木布告栏、桌上的纸页
    pond:         [[], [[10,8],[13,8]], [[11,8]]],        // 桥板边缘、稻田稻草人与荷花灯色
    train:        [[[2,9]], [[5,9],[7,9]], []],           // 座椅织物、行李箱、线路图
    space:        [[], [], [[10,9],[6,9]]],               // 舱壁终端和顶灯讯号
    airship:      [[[0,10]], [[7,8]], []],                // 气囊织带和甲板图册
    laundry:      [[], [[2,10],[12,10]], []],             // 洗衣机铭纹和花盆
    bamboo:       [[], [[4,10],[5,10]], [[11,7]]],        // 寺门、钟身刻纹与石灯
    desert:       [[[7,10],[8,10]], [], []],              // 驿站遮阳棚和织毯
    greenhouse:   [[], [[12,10]], [[5,8]]],               // 花盆和温室控制设备
    hotspring:    [[[7,7]], [[12,7]], [[11,7]]],          // 暖帘、竹围栏与石灯
    nightferry:   [[], [[10,10],[15,7]], [[8,1]]],        // 船壳标带、救生圈与舷窗灯
    deep:         [[], [], [[10,9],[6,9]]],               // 海底仪表、舷窗旁照明
    printshop:    [[[4,6]], [[2,11],[7,8]], []],          // 工坊织毯、纸样与书页
    karst:        [[], [], [[10,9],[14,0]]],              // 地下步道的晶体与引路灯
    projection:   [[[7,11]], [[2,11]], [[6,11]]],         // 影院旧座椅、海报、幕布
    weatherstation:[[[9,11]], [[7,8]], []],               // 风向袋与气象记录
    watermill:    [[], [[12,8]], [[14,0]]],               // 水轮和路灯
    aurora:       [[], [], [[14,0]]],                     // 雪岸路灯
    glowgrove:    [[], [], [[0,12],[1,12],[2,12]]],       // 原有菌伞的发光斑点
    clocktower:   [[[4,6]], [[4,12],[5,12]], []],         // 地毯、钟盘刻度、齿轮
    glasshall:    [[], [[11,12]], [[9,12],[10,12]]],      // 风琴管与彩窗拼玻璃
    kiteroof:     [[[13,12],[15,12]], [[12,10]], []],     // 风筝帆布、遮阳布与花盆
  };
  const festivalMaterialTags = Object.fromEntries(Object.entries(festivalMeshMaterials).map(([id, groups]) => [
    id, new Map(groups.flatMap((tiles, i) => tiles.map(([x,y]) => [y*16+x, (i+1)*.1]))),
  ]));
  const festivalDioramaColors = Object.fromEntries(Object.entries(sceneFestivalColors).map(([id,[base,,highlight]]) => [
    id, [...hexToRgb(base), ...hexToRgb(highlight)],
  ]));

  function* buildSceneVertices(ornaments = false) {
    const unit = buildUnitCubeGeo();
    const stride = 16;
    const totalVerts = cuboids.length * unit.count + customTris.length * 3;
    const data = new Float32Array(totalVerts * stride);
    const boxes = cuboids.map(cuboidAabb);
    const aoAt = buildOccupancyAo(boxes);
    const finishes = ornaments ? null : festivalMaterialTags[currentSceneId];
    let ptr = 0;

    let sliceStart = performance.now();
    for (let bi = 0; bi < cuboids.length; bi++) {
      if (!(bi % 64) && performance.now() - sliceStart > 7) {
        yield;
        sliceStart = performance.now();
      }
      const b = cuboids[bi];
      const m = Mat4.trs(b.pos, b.rot, b.size);
      const mr = Mat4.trs([0, 0, 0], b.rot, [1, 1, 1]);
      const piv = b.pivot || [0, 0, 0];
      // 整块底座只有 4 个顶角，逐顶点 AO 只会拉出一条横跨全场的错误渐变，地面改由 AO 贴图负责
      const useAo = !(b.size[0] >= 18 && b.size[2] >= 18);
      // 草簇/碎石/小花这类小细节件不参与烘焙 AO（否则 2~3 像素的小方块会被压成一团黑）
      const isDetail = Math.max(...b.size) <= .5 ||
        (detailedScenes.has(currentSceneId) && b.tag === 3 && b.size[1] < .1);

      for (let i = 0; i < unit.count; i++) {
        const lx = unit.pos[i * 3], ly = unit.pos[i * 3 + 1], lz = unit.pos[i * 3 + 2];
        const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
        const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
        const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];

        const nx = unit.nrm[i * 3], ny = unit.nrm[i * 3 + 1], nz = unit.nrm[i * 3 + 2];
        const wnx = mr[0] * nx + mr[4] * ny + mr[8] * nz;
        const wny = mr[1] * nx + mr[5] * ny + mr[9] * nz;
        const wnz = mr[2] * nx + mr[6] * ny + mr[10] * nz;

        const fi = unit.faceIds[i];
        const [tx, ty] = b.tiles[fi];
        let u = unit.uv[i * 2], v = unit.uv[i * 2 + 1];
        const isGrassSide = (tx === 6 && ty === 0) || (tx === 2 && ty === 3)
          || (tx === 6 && ty === 5) || (tx === 2 && ty === 6) || (tx === 1 && ty === 7)
          || (tx === 15 && ty === 8) || (tx === 15 && ty === 9);
        if (b.stretch) {
          u *= 0.998; v *= 0.998;
        } else {
          const [fw, fh] = faceDims(b.size, fi);
          u *= Math.max(0.35, fw / TILE_WORLD);
          v *= isGrassSide ? 0.998 : Math.max(0.20, fh / TILE_WORLD);
        }

        data[ptr++] = wx; data[ptr++] = wy; data[ptr++] = wz;
        data[ptr++] = wnx; data[ptr++] = wny; data[ptr++] = wnz;
        data[ptr++] = u; data[ptr++] = v;
        data[ptr++] = tx; data[ptr++] = ty;
        data[ptr++] = ornaments && b.tag>=16 && b.tag<=19 ? b.tag+38 : b.tag + (finishes?.get(ty*16+tx) || 0);
        data[ptr++] = b.part;
        data[ptr++] = piv[0]; data[ptr++] = piv[1]; data[ptr++] = piv[2];
        data[ptr++] = isDetail ? 2.0 : (useAo ? aoAt(wx + wnx * 0.42, wy + wny * 0.42, wz + wnz * 0.42) : 1.0);
      }
    }

    // 追加棱面 3D 像素山脉、球体、穹顶与帐篷三角形
    const hasSheets = currentSceneId==='greenhouse' || currentSceneId==='hotspring' || currentSceneId==='deep' || currentSceneId==='aurora';
    const sheets = hasSheets ? customTris.filter(tr=>tr.tag===26 || tr.tag===27) : [];
    const ordered = sheets.length ? customTris.filter(tr=>tr.tag!==26 && tr.tag!==27).concat(sheets) : customTris;
    for (let ti = 0; ti < ordered.length; ti++) {
      if (!(ti % 1024) && performance.now() - sliceStart > 7) {
        yield;
        sliceStart = performance.now();
      }
      const tr = ordered[ti];
      const [tx, ty] = tr.tile;
      const verts = [tr.a, tr.b, tr.c];
      const piv = tr.pivot || [0, 0, 0];
      verts.forEach((v, vi) => {
        const u = tr.uv ? tr.uv[vi][0] : (v[0] + v[2] * 0.5) / (TILE_WORLD * 1.6);
        const vv = tr.uv ? tr.uv[vi][1] : v[1] / (TILE_WORLD * 1.4);
        data[ptr++] = v[0]; data[ptr++] = v[1]; data[ptr++] = v[2];
        data[ptr++] = tr.n[0]; data[ptr++] = tr.n[1]; data[ptr++] = tr.n[2];
        data[ptr++] = u; data[ptr++] = vv;
        data[ptr++] = tx; data[ptr++] = ty;
        data[ptr++] = tr.tag + (finishes?.get(ty*16+tx) || 0);
        data[ptr++] = tr.part || 0;
        data[ptr++] = piv[0]; data[ptr++] = piv[1]; data[ptr++] = piv[2];
        data[ptr++] = 1.0;
      });
    }
    yield;
    return {data, stride, totalVerts, boxes, sheetCount:sheets.length*3};
  }

  function* buildCuboidBatch(ornaments = false) {
    const {data, stride, totalVerts, boxes, sheetCount} = yield* buildSceneVertices(ornaments);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const B = 4;
    for (const [loc, sz, off] of [[0,3,0],[1,3,3],[2,2,6],[3,2,8],[4,1,10],[5,1,11],[6,3,12],[7,1,15]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, stride * B, off * B);
    }
    gl.bindVertexArray(null);
    return { vao, vbo, count: totalVerts-sheetCount, sheetCount,
      groundAoTex: ornaments ? null : buildGroundAoTexture(boxes),
      lights: harvestSceneLights(boxes, ornaments) };
  }

  /* ==================== 惰性构建 Pixel Splats 点云 ==================== */
  function ensureSplatBatch() {
    if (splatBatch) return;
    const splats = [];
    const finishes = festivalMaterialTags[currentSceneId];
    const finishTag = ([x,y], tag) => tag + (finishes?.get(y*16+x) || 0);
    const imgData = actx.getImageData(0, 0, ATLAS_SIZE, ATLAS_SIZE).data;
    const sampleAtlas = (tile, u, v) => {
      const pxX = Math.min(TILE - 1, Math.max(0, Math.floor(u * TILE)));
      const pxY = Math.min(TILE - 1, Math.max(0, Math.floor(v * TILE)));
      const idx = ((tile[1] * TILE + pxY) * ATLAS_SIZE + (tile[0] * TILE + pxX)) * 4;
      return [imgData[idx] / 255, imgData[idx + 1] / 255, imgData[idx + 2] / 255];
    };

    let seed = 2026;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    cuboids.forEach(b => {
      const isGround = b.size[0] >= 18;
      const isMtn = b.tag === 9 || b.tag === 10 || b.tag === 12;
      const step = isGround ? 0.26 : isMtn ? 0.24 : (b.size[0] < 0.7 && b.size[1] < 0.7 ? 0.11 : 0.175);
      const [sx, sy, sz] = b.size;
      const m = Mat4.trs(b.pos, b.rot, [1, 1, 1]);
      const faceDefs = [
        { fi:0, n:[1,0,0],  uAxis:[0,0,-1], vAxis:[0,-1,0], uLen:sz, vLen:sy, off:[sx*.5,0,0] },
        { fi:1, n:[-1,0,0], uAxis:[0,0,1],  vAxis:[0,-1,0], uLen:sz, vLen:sy, off:[-sx*.5,0,0] },
        { fi:2, n:[0,1,0],  uAxis:[1,0,0],  vAxis:[0,0,1],  uLen:sx, vLen:sz, off:[0,sy*.5,0] },
        { fi:3, n:[0,-1,0], uAxis:[1,0,0],  vAxis:[0,0,-1], uLen:sx, vLen:sz, off:[0,-sy*.5,0] },
        { fi:4, n:[0,0,1],  uAxis:[1,0,0],  vAxis:[0,-1,0], uLen:sx, vLen:sy, off:[0,0,sz*.5] },
        { fi:5, n:[0,0,-1], uAxis:[-1,0,0], vAxis:[0,-1,0], uLen:sx, vLen:sy, off:[0,0,-sz*.5] },
      ];

      for (const f of faceDefs) {
        if (f.fi === 3 && b.pos[1] <= 0.25) continue;
        if (currentSceneId === 'farm' && isGround && f.fi === 2 && b.tag !== 1) continue;
        const nu = Math.max(1, Math.round(f.uLen / step));
        const nv = Math.max(1, Math.round(f.vLen / step));
        const tile = b.tiles[f.fi];
        const wnx = m[0] * f.n[0] + m[4] * f.n[1] + m[8] * f.n[2];
        const wny = m[1] * f.n[0] + m[5] * f.n[1] + m[9] * f.n[2];
        const wnz = m[2] * f.n[0] + m[6] * f.n[1] + m[10] * f.n[2];
        const isGrassSide = (tile[0] === 6 && tile[1] === 0) || (tile[0] === 2 && tile[1] === 3)
          || (tile[0] === 6 && tile[1] === 5) || (tile[0] === 2 && tile[1] === 6) || (tile[0] === 1 && tile[1] === 7)
          || (tile[0] === 15 && tile[1] === 8) || (tile[0] === 15 && tile[1] === 9);

        for (let iu = 0; iu < nu; iu++) {
          for (let iv = 0; iv < nv; iv++) {
            const fu = (iu + 0.5) / nu, fv = (iv + 0.5) / nv;
            const lu = (fu - 0.5) * f.uLen, lv = (fv - 0.5) * f.vLen;
            const lx = f.off[0] + f.uAxis[0] * lu + f.vAxis[0] * lv;
            const ly = f.off[1] + f.uAxis[1] * lu + f.vAxis[1] * lv;
            const lz = f.off[2] + f.uAxis[2] * lu + f.vAxis[2] * lv;

            const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
            const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
            const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];

            if (f.fi === 2 && b.pathEdges) {
              const edges = b.pathEdges;
              const k = edges.findIndex(([left]) => left[2] >= wz);
              if (k > 0) {
                const [a,b] = edges[k-1], [c,d] = edges[k];
                const t = (wz - a[2]) / (c[2] - a[2]);
                if (wx > lerp(a[0], c[0], t) && wx < lerp(b[0], d[0], t)) continue;
              }
            }
            let ao = 1.0;
            if (wy <= 0.08 && b.tag === 1) {
              if (wx > -9.6 && wx < -4.2 && wz > -8.3 && wz < -4.0) ao *= 0.68;
              if (wx > -4.6 && wx < -1.9 && wz > -1.9 && wz < 0.8) ao *= 0.72;
              if (Math.hypot(wx - 0.06, wz + 0.57) < 1.35) ao *= 0.72;
              if (Math.hypot(wx - 8.0, wz + 3.5) < 2.8) ao *= 0.74;
            }
            const su = b.stretch ? fu * 0.998 : ((fu * Math.max(0.35, f.uLen / TILE_WORLD)) % 1);
            const sv = b.stretch ? fv * 0.998 : (isGrassSide ? fv * 0.998 : ((fv * Math.max(0.20, f.vLen / TILE_WORLD)) % 1));
            const [r, g, bl] = sampleAtlas(tile, su, sv);
            const j = (rand() - 0.5) * 0.025;
            splats.push(wx + j, wy + j * 0.5, wz + j, wnx, wny, wnz, r, g, bl, step * (1.38 + rand() * 0.16), ao, finishTag(tile, b.tag));
          }
        }
      }
    });

    // 采样自定义三角面
    customTris.forEach(tr => {
      if (tr.tag===26 || tr.tag===27) return;
      // 林冠底面基本被下层枝叶遮挡。点云只采样朝外的枝叶，远林再降低密度。
      const canopy = currentSceneId === 'camp' && (tr.tag === 2 || tr.tag === 9);
      if (canopy && tr.n[1] < -.65) return;
      const spacing = canopy ? (tr.tag === 9 ? .31 : .205) : (tr.tag === 2 ? .14 : .23);
      const e1 = Math.hypot(tr.b[0] - tr.a[0], tr.b[1] - tr.a[1], tr.b[2] - tr.a[2]);
      const e2 = Math.hypot(tr.c[0] - tr.a[0], tr.c[1] - tr.a[1], tr.c[2] - tr.a[2]);
      // 精细模型三角形的点径不能大于构件本身，否则会糊住井口和门窗。
      const step = detailedScenes.has(currentSceneId) ? Math.min(spacing, Math.max(.055, (e1 + e2) * .5)) : spacing;
      const n = Math.max(detailedScenes.has(currentSceneId) ? 1 : 2, Math.round(Math.max(e1, e2) / step));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n - i; j++) {
          const u = i / n, v = j / n, w = 1 - u - v;
          const wx = tr.a[0] * w + tr.b[0] * u + tr.c[0] * v;
          const wy = tr.a[1] * w + tr.b[1] * u + tr.c[1] * v;
          const wz = tr.a[2] * w + tr.b[2] * u + tr.c[2] * v;
          const su = Math.abs((wx + wz * 0.5) / (TILE_WORLD * 1.6)) % 1;
          const sv = Math.abs(wy / (TILE_WORLD * 1.4)) % 1;
          const [r, g, bl] = sampleAtlas(tr.tile, su, sv);
          const jj = (rand() - 0.5) * 0.03;
          const ao = wy < 0.6 ? 0.78 + 0.22 * (wy / 0.6) : 1.0;
          splats.push(wx + jj, wy + jj * 0.4, wz + jj, tr.n[0], tr.n[1], tr.n[2], r, g, bl, step * 1.42, ao, finishTag(tr.tile, tr.tag));
        }
      }
    });

    const arr = new Float32Array(splats);
    const count = splats.length / 12;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    const B = 4, S = 12 * B;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 3 * B);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 6 * B);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, S, 9 * B);
    gl.bindVertexArray(null);
    splatBatch = { vao, vbo, count };
    const cKey = currentSceneCacheKey();
    if (sceneCache[cKey]) sceneCache[cKey].splatBatch = splatBatch;
  }

  // 对应 55e 的挂点、主摆件、节令小桌和水面。三维坐标取自各场景实体，
  // 不能直接把 2D 的屏幕 y 当成深度。梁段为 [左端,右端,高度,深度,挂点数]。
  const festivalLayouts3D = {
    town: { beams:[[-8.8,-4.15,1.95,-3.68,3],[-1.61,.96,2.62,.05,2],[3.25,8.65,1.95,-3.68,3]],
      doors:[[-6.47,1.22,-4.55,.65],[5.96,1.22,-4.55,.65]], hero:[7.18,.18,-2.65], table:[-3.83,.17,-2.23], kite:[-.6,7.77,-3.66] },
    camp: { hooks:[[-9.49,2.82,-3.21],[-7.22,2.68,2], [7.15,2.63,2.38],[9.47,3.12,-3.21]],
      hero:[-4.57,.01,.51], table:[3.85,0,3.71], kite:[-.54,7.4,-3], water:[[-4,-.15,8.67],[4.5,-.15,8.1]] },
    sea: { hooks:[[-8,4.29,1.07],[-5.23,3.16,.03],[6.5,6.57,.46],[7.42,6.59,.83],[8.3,6.57,.43]],
      hero:[2.87,.04,1.86], table:[-2.98,.04,4.67], kite:[1.9,7.42,-3.6], water:[[-3.25,.12,-4.6],[4.65,.12,-4.1]], boat:[.86,.115,-5.2] },
    cabin: { beams:[[-9.9,-1.4,7.65,-8.04,5],[1.4,9.8,7.65,-8.04,4]],
      hero:[2.97,.04,-2.91], table:[-5.66,.02,1.76], jar:true },
    garden: { beams:[[3.84,12.35,3.24,-4.64,5]], hooks:[[-7.4,2.98,-4.28],[-5.37,3.29,-3.76]],
      doors:[[8.54,1.71,-5.29,1]], hero:[3.27,.02,-1.53], table:[7.68,.02,-1.04], kite:[.64,7.63,-6], water:[[-5.68,.05,5.07],[-2.43,.05,5.66]] },
    study: { beams:[[-10.58,-2.44,8.1,-8.04,4],[2.1,10.1,8.1,-8.04,4]],
      hero:[-8.18,.02,-1.2], table:[-2.28,1.66,.55], onDesk:true, jar:true },
    pond: { beams:[[2.34,5.43,2.39,-9.57,3]], hooks:[[-7.16,3.19,2.99],[-6.64,3.39,2.95]],
      hero:[5.64,.3,8.08], table:[-2.9,.3,7.34], kite:[5.66,7.64,1], water:[[-2.29,-.11,3.32],[6.8,-.11,2.8]], boat:[5.74,-.116,-2.88] },
    train: { beams:[[-10.82,9.8,7.88,-7.85,9]], hero:[-4.61,.02,-2.46], table:[6.66,.02,-2.5], jar:true },
    space: { beams:[[-6.32,2.2,7.2,-7.61,5],[4.55,9.17,7.88,-7.54,3]],
      hero:[3.77,.02,.14], table:[-5.3,.02,2.64], jar:true },
    airship: { beams:[[-11.22,-4.39,3.43,.11,4],[.41,10.5,1.86,-5.8,5]],
      hero:[-3.26,.02,.74], table:[3.25,.02,3.9], jar:true, kite:[2.5,7.65,-2.7] },
    laundry: { beams:[[-10.61,-4.5,7.17,-8.22,4],[-2.41,9.53,8.47,-8.21,5]],
      hero:[-3.66,.02,-.49], table:[7.68,.02,3.83], jar:true },
    bamboo: { beams:[[-9.3,-4.36,3.98,-.11,3],[3.03,10.09,4.46,-.39,4]],
      hero:[4.28,.02,4.23], table:[-2.36,.02,4.19], kite:[.71,7.65,-.95], water:[[-10.4,.05,6.8],[-7.16,.05,7.09]] },
    desert: { beams:[[-4.78,.36,4.53,-3.49,3],[2.05,4.84,3.77,-3.23,2],[6.17,10.1,4.54,-3.51,3]],
      doors:[[3.4,1.73,-2.97,1.17]], hero:[1.66,.02,2.9], table:[4.72,.02,1.31], kite:[-1.4,7.8,-2.08], water:[[5.69,.8,5.13],[7.02,.8,5.46]] },
    nightferry: { beams:[[-10.8,-3.64,3.57,5.18,5]], hero:[.72,.07,3.43], table:[4.24,.07,4.24],
      kite:[1.23,7.36,.6], water:[[-.77,-.085,-3.03],[10.22,-.085,-3.06]], boat:[-2.46,-.08,-4.58] },
    greenhouse: { beams:[[-10.4,-2.37,5.59,-8.13,5],[2.46,10.7,5.59,-8.13,5]],
      hero:[-3.33,.02,.1], table:[3.44,.02,2.9], jar:true },
    hotspring: { beams:[[5.15,11.63,3.39,-3.26,4]], hero:[5.73,.02,4.37], table:[-7.56,.02,7.29],
      kite:[-.25,8.15,.27], water:[[-3.78,.05,1.84],[1.86,.05,2.01]] },
    deep: { beams:[[-8,8,7.09,-7.78,8]], hero:[-6.85,.02,.41], table:[5.6,.02,2.35], jar:true },
    printshop: { beams:[[-9.98,-2.2,6.99,-7.86,4],[.78,9.94,8.5,-8,4]],
      hero:[-2.7,.02,2.08], table:[.59,1.655,-2.49], onDesk:true, jar:true },
    karst: { hooks:[-10.8,-6.8,-2.4,2.6,7.2,11].map(x=>[x,1.07,3.72]),
      hero:[-1.64,.02,5.87], table:[2.32,1.053,5.42], onDesk:true, jar:true, water:[[-5.08,-.08,1.35],[5.27,-.08,1.01]], boat:[.52,-.08,.5] },
    projection: { beams:[[-10.56,-6.58,8.6,-8.78,3],[.03,9.55,8.6,-8.78,5]],
      hero:[2.94,.02,-4.98], table:[-9.81,.02,2.72], jar:true },
    weatherstation: { beams:[[-9,-2.21,3.41,-1.44,4],[6.61,8.91,6.6,-3.74,2]],
      doors:[[-5.6,1.6,-1.66,.83]], hero:[-3.33,.02,1.6], table:[-2.28,1.181,2.87], onDesk:true, kite:[-1.6,8.25,-1.78] },
    watermill: { beams:[[-8.59,-1.83,3.59,.06,4],[2.45,4.32,2.32,2.82,2]],
      doors:[[-5.2,1.74,.17,.86]], hero:[-2.07,.02,5.71], table:[4.65,.02,5.01], kite:[3.46,8.26,.11], water:[[5.65,-.08,.1],[9.85,-.08,1.33]], boat:[7.85,-.08,-1.82] },
    aurora: { hooks:[[-4.8,2.42,3.8],[-3.17,2.4,3.8]], beams:[[4.14,7.95,1.68,4.17,3]],
      hero:[-2.58,.03,5.22], table:[3.23,.03,6.1], jar:true, kite:[.64,7.65,.54] },
    glowgrove: { hooks:[[-9.05,5.33,-.98],[-7.14,5.33,.21],[-5.29,5.3,-.84],[4.93,5.55,-.38],[6.51,5.56,.84],[8.4,5.5,.03]],
      hero:[-1.34,.02,.29], table:[5.1,.02,3.41], water:[[-1.37,.05,4.13],[1.48,.05,4.8]] },
    clocktower: { beams:[[-10.05,-8,4.55,-8.1,2],[.18,8.65,7.55,-7.39,5]],
      hero:[-4.38,.03,1.69], table:[6.83,1.16,3.21], onDesk:true, jar:true },
    glasshall: { hooks:[-10.8,-4.4,4.4,10.8].map(x=>[x,7.91,-8.61]),
      hero:[1.81,.02,-1.32], table:[-9,.02,4.4], jar:true },
    kiteroof: { beams:[[-10.24,-3.36,2.84,4.32,5],[.2,10.8,2.36,-4.16,5]],
      hero:[-1.76,.02,5.28], table:[3.64,.02,5.98], kite:[3.5,8.26,3.53] },
  };

  function buildFestivalProps(layout, fest, modeledCitrus=false) {
    const T = festivalTiles;
    const { addBox: box, rod } = miniatureParts(T);
    const { addFestivalLantern: lamp, festivalKite, addFestivalFlowerPot: pot, pumpkin, rabbit, bell } = festivalParts(T);
    const { beams = [], hero, table, water = [], kite, boat, jar } = layout;
    const hooks = [...(layout.hooks || [])];
    const disk = (x,y,z,r,h,tile,top=r) => rod([x,y,z],[x,y+h,z],r,top,tile,tile,12);
    const ball = (x,y,z,r,h,tile,depth=r,tag=0) => addSceneSphere(x,y,z,r,h,depth,6,9,tile,tag);
    const face = (a,b,c,tile,tag=0) => {
      pushSceneTri(a,b,c,tile,tag,null);
      pushSceneTri(c,b,a,tile,tag,null);
    };
    // 小件按局部坐标搭好后一起定位，旋转中心也要一起移动。
    function place([x,y,z], scale, make, motion=0) {
      const bi=cuboids.length, ti=customTris.length;
      make();
      const world=([a,b,c])=>[x+a*scale,y+b*scale,z+c*scale];
      function move(p) {
        p.pivot=motion ? [x,y,z] : world(p.pivot);
        if (motion) p.part=motion;
      }
      for(let i=bi;i<cuboids.length;i++) {
        const b=cuboids[i];
        b.pos=world(b.pos); b.size=b.size.map(v=>v*scale); move(b);
      }
      for(let i=ti;i<customTris.length;i++) {
        const t=customTris[i];
        t.a=world(t.a);t.b=world(t.b);t.c=world(t.c);move(t);
      }
    }

    const red=[T.redLantern,16], gold=[T.moonLantern,17], pink=[T.pinkLantern,18], blue=[T.cyanLantern,19];
    const cycle=[pink,gold,blue,red];
    for(const [x,y,z,w] of layout.doors || []) {
      if(fest==='spring') {
        for(const side of [-1,1]) box([x+side*w,y,z],[.157,1.56,.052],T.couplet,{stretch:true});
        box([x,y+.9,z],[w*1.72,.224,.056],T.banner,{stretch:true});
        box([x,y+.19,z],[.485,.485,.065],T.fuDiamond,{stretch:true,rot:[0,0,.785]});
      } else if (fest==='christmas') {
        for(let j=0;j<14;j++) {
          const a=j*Math.PI/7;
          ball(x+.38*Math.cos(a),y+.238+.38*Math.sin(a),z,.147,.148,j%2?T.pine:T.leaf);
          if(j%3===0) ball(x+.38*Math.cos(a),y+.238+.38*Math.sin(a),z+.13,.062,.065,T.tileLight);
        }
        for(const side of [-1,1]) box([x+side*.113,y+.593,z+.128],[.211,.15,.125],T.tileLight,{rot:[0,0,side*.32]});
      }
    }
    for (const [a,b,y,z,count] of beams) {
      for(let i=0;i<count;i++) hooks.push([lerp(a,b,i/(count-1)),y,z]);
      if (fest==='nationalday') {
        const n=Math.max(3,Math.round((b-a)/.56));
        const p=i=>[lerp(a,b,i/n),y-.16*Math.sin(i*Math.PI/n),z+.17];
        for(let j=0;j<n;j++) {
          const l=p(j),r=p(j+1),v=p(j+.5);
          v[1]-=.38;v[2]+=.09;
          rod(l,r,.02,.02,T.brass);
          face(l,r,v,T.plaster,j%2?50:51);
        }
      }
    }
    hooks.forEach(([x,y,z],i)=>{
      if (fest==='laborday' || fest==='chongyang') return;
      if (fest==='qingming' && i%2 || fest==='nationalday' && i%2 && i!==hooks.length-1) return;
      // 从檐底伸出短铜钩，避开玻璃、窗格和檐边。
      const p=[x,y-.055,z+.39];
      rod([x,y,z-.055],p,.048,.033,T.brass,T.brass,6);
      const size=y<1.6 ? .83:y<2.1 ? .97:1.19;
      if (fest==='spring' || fest==='nationalday') lamp(p,...red,size,T.couplet);
      if (fest==='midautumn') lamp(p,...gold,size);
      if (fest==='newyear') lamp(p,...(i%2?blue:gold),size*.78);
      if (fest==='lantern') {
        if(i!==Math.floor(hooks.length/2)) lamp(p,...cycle[i%4],size,T.riddle);
        else place(p,size,()=>{
          rod([0,0,0],[0,-.303,0],.017,.017,T.brass);
          ball(0,-.458,0,.386,.239,T.redLantern,.191,50);
          for(const s of [-1,1]) {
            face([.209,-.44,0],[.57,-.46+s*.286,0],[.528,-.47,0],T.brass,51);
            ball(-.167,-.413,.161*s,.08,.078,T.plaster,.043);
            ball(-.191,-.413,.194*s,.043,.047,T.interior,.029);
            rod([.078,-.462,.163*s],[.242,-.57,.278*s],.074,.006,T.brass);
          }
          box([0,-.47,0],[.128,.119,.11],T.xmasStar,{tag:17});
          box([0,-.804,0],[.15,.326,.026],T.riddle,{stretch:true});
        },31);
      }
      if (fest==='halloween') lamp(p,...(i%2?[T.ghostCharm,18]:gold),size);
      if (fest==='christmas') lamp(p,...(i%2?gold:red),size*.82,T.deepLeaf);
      if (fest==='qixi') {
        lamp(p,...(i%2?pink:blue),size*.73,T.riddle);
        place([x+.19,y-.06,z+.36],.8,()=>{
          rod([0,0,0],[.16,-.48,0],.016,.016,T.brass);
          box([.17,-.65,0],[.24,.24,.075],T.xmasStar,{rot:[0,0,.785],tag:17});
          box([.17,-.95,0],[.106,.44,.05],T.couplet);
        },31);
      }
      if (fest==='dragonboat' || fest==='qingming') place(p,size,()=>{
        if (fest==='dragonboat' && i%2) {
          rod([0,0,0],[0,-.31,0],.025,.025,T.brass);
          box([0,-.48,0],[.365,.365,.19],T.sachet,{rot:[0,0,.785],stretch:true});
          ball(0,-.47,.12,.086,.088,T.brass);
          for(const s of [-1,0,1]) rod([0,-.68,0],[s*.097,-1,0],.022,.034,T.tileLight);
        } else for(const s of [-1,0,1]) {
          const q=[s*.19,-1.13+.28*Math.abs(s),.12];
          rod([0,0,0],q,.02,.009,T.deepLeaf);
          for(let j=1;j<=5;j++) {
            const a=q.map(t=>t*j*.174);
            rod(a,[a[0]+(j%2 ? .129:-.129),a[1]-.238,a[2]+.064],.049,.006,j%2?T.newLeaf:T.leaf);
          }
        }
      },31);
    });

    function tree() {
      disk(0,0,0,.32,.5,T.roof,.43);
      disk(0,.41,0,.455,.077,T.brass);
      disk(0,.46,0,.1,.39,T.darkWood);
      for(let i=0;i<4;i++) {
        const r=.9-i*.173, y=.65+i*.48;
        rod([0,y,0],[0,y+.94,0],r,.03,i%2?T.shutter:T.pine,T.deepLeaf,11);
        for(let j=0;j<7-i;j++) {
          const a=j*6.283/(7-i)+i*.91;
          ball(Math.cos(a)*r*.86,y+.102,Math.sin(a)*r*.86,.095,.106,j%2?T.tileLight:T.brass,.095,j%2?50:51);
        }
      }
      for(let i=0;i<10;i++) {
        const pt=j=>[Math.sin(j*.62832)*(j%2 ? .15:.34),3.08+Math.cos(j*.62832)*(j%2 ? .15:.34),0];
        face([0,3.08,.13],pt(i),pt(i+1),T.brass,51);
      }
      box([0,3.06,0],[.13,.13,.13],T.xmasStar,{tag:17});
    }
    function bouquet(seedlings) {
      box([0,.28,0],[1.93,.47,.82],T.wood);
      box([0,.535,0],[1.82,.055,.72],T.dirt);
      for(const s of [-1,1]) {
        box([0,.49,s*.412],[2.01,.12,.09],T.darkWood);
        box([s*.79,.28,0],[.096,.56,.872],T.brass);
      }
      for(let i=-2;i<=2;i++) {
        const x=i*.36, h=(i%2 ? .88:1.08)-(seedlings ? .19:0);
        disk(x,.51,0,.027,h-.51,T.leaf);
        for(const s of [-1,1]) rod([x,h-.18,0],[x+s*.19,h-.035,.071],.08,.005,s>0?T.newLeaf:T.deepLeaf);
        if(!seedlings) ball(x,h,0,.196,.176,i%2?T.flowerY:T.tileLight);
      }
    }
    function basket() {
      disk(0,.01,0,.496,.478,T.wood,.693);
      for(let j=0;j<4;j++) disk(0,.08+.128*j,0,.563+.05*j,.049,j===3?T.darkWood:T.straw);
      const handle=i=>[.62*Math.cos(i*.262),.44+.797*Math.sin(i*.262),0];
      for(let j=0;j<12;j++) rod(handle(j),handle(j+1),.046,.046,T.wood);
      for(const x of [-.31,.31]) for(const z of [-.24,.24]) {
        rod([x,.44,z],[x+.07,.922,z],.31,.04,T.zongziLeaf,T.leaf,4);
        disk(x+.024,.6,z,.219,.035,T.brass);
      }
    }
    function wishes() {
      if(jar) {
        disk(0,0,0,.393,.15,T.brass);
        ball(0,.57,0,.479,.553,T.cyanLantern,.479,49);
        disk(0,.98,0,.294,.21,T.wood);
        disk(0,.976,0,.351,.067,T.brass);
        for(const x of [-.23,.06,.22]) box([x,.56+.18*Math.sin(12*x),.43],[.117,.117,.06],T.xmasStar,{rot:[0,0,.785],tag:17});
      } else {
        disk(0,0,0,.315,.43,T.slate,.448);
        for(const s of [-1,0,1]) {
          const tip=[s*.548,2.51-.41*Math.abs(s),.12];
          rod([0,.34,0],tip,.053,.027,T.shutter);
          for(let i=0;i<4;i++) {
            const a=mix3([0,.34,0],tip,.38+i*.186),q=[a[0]+(i%2 ? .425:-.426),a[1]+.196,.09];
            rod(a,q,.067,.006,T.newLeaf);
            if(i%2) box([q[0],q[1]-.196,q[2]],[.143,.411,.039],s?T.pinkLantern:T.riddle,{part:31,pivot:q,stretch:true});
          }
        }
      }
    }
    place(hero,1,()=>{
      switch(fest) {
        case 'newyear': bell(0,0); break;
        case 'spring':
          if (modeledCitrus) break;
          disk(0,.03,0,.34,.5,T.roof,.473);
          disk(0,.41,0,.505,.079,T.brass);
          disk(0,.45,0,.103,.646,T.darkWood);
          ball(0,1.31,0,.65,.66,T.deepLeaf);
          for(let i=0;i<16;i++) {
            const a=i*2.4,h=i*.07-.52,r=Math.sqrt(.415-h*h);
            ball(r*Math.cos(a),1.32+h,r*Math.sin(a),.105,.115,T.carrot);
          }
          box([0,.263,.422],[.216,.216,.046],T.fuDiamond,{rot:[0,0,.785],stretch:true});
          break;
        case 'lantern': case 'midautumn':
          place([0,0,0],1.38,()=>rabbit(0,0));
          box([0,.17,.36],[.284,.108,.086],T.xmasStar,{tag:17});
          break;
        case 'qingming':
          box([0,.104,0],[1.16,.2,.62],T.darkWood);
          for(const s of [-1,1]) {
            disk(.409*s,.17,0,.066,.396,T.brass);
            rod([s*.24,.52,0],[s*.337,.52,0],.31,.31,T.wood,T.brass,12);
          }
          rod([-.55,.52,0],[.55,.52,0],.053,.053,T.brass);
          rod([-.249,.52,0],[.249,.52,0],.193,.193,T.plaster);
          if(!kite) place([.11,.51,-.1],.51,()=>festivalKite([0,0,0],[.17,2.2,0],false));
          break;
        case 'laborday': bouquet(true); break;
        case 'dragonboat': basket(); break;
        case 'qixi': wishes(); break;
        case 'nationalday': bouquet(false); break;
        case 'chongyang': place([0,0,0],1.86,()=>pot(0,0,[T.flowerY,T.carrot,T.plaster])); break;
        case 'halloween': pumpkin(0,.609,0,.77); break;
        case 'christmas': tree(); break;
      }
    });
    if(fest==='qingming' && kite) festivalKite([hero[0],hero[1]+.67,hero[2]],kite,false);

    // 节令小景：低案、糕点与茶器，沿用 2D 的节日分组。
    place(table,layout.onDesk ? .79:1,()=>{
      if (fest==='spring' && jar) {
        disk(0,0,0,.217,.36,T.shutter,.276);
        disk(0,.36,0,.276,.19,T.shutter,.124);
        disk(0,.55,0,.131,.086,T.brass);
        for(const s of [-1,0,1]) {
          const tip=[.44*s,1.273-.31*Math.abs(s),0];
          rod([0,.55,0],tip,.037,.019,T.darkWood);
          for(const t of [.65,1]) {
            const q=mix3([0,.55,0],tip,t);
            for(let j=0;j<5;j++) ball(q[0]+.078*Math.sin(1.257*j),q[1]+.078*Math.cos(1.257*j),.05,.067,.067,T.flowerP);
            ball(q[0],q[1],.097,.053,.053,T.brass);
          }
        }
        return;
      }
      if (fest==='spring' || fest==='nationalday') {
        for(const x of [-.4,.4]) pot(x,0,[T.tileLight,T.plaster,T.flowerP]);
        return;
      }
      if (fest==='christmas') {
        for(const s of [-1,1]) {
          const h=s===1 ? .405:.667,x=s*.325;
          box([x,h*.5,0],[.58,h,.58],s===1?T.giftRed:T.giftGreen,{stretch:true});
          box([x,h*.5,0],[.101,h+.034,.607],T.brass);
          box([x,h*.5,0],[.609,h+.03,.112],T.brass);
          for(const side of [-1,1]) ball(x+side*.089,h+.051,0,.106,.071,T.brass);
        }
        return;
      }
      if (!layout.onDesk) {
        box([0,.437,0],[1.47,.145,.88],T.wood);
        for(const x of [-.53,.53]) box([x,.217,0],[.144,.434,.674],T.darkWood);
      }
      place([0,layout.onDesk?-.503:0,0],1,()=>{
        if(fest==='laborday') {
          disk(0,.505,0,.305,.468,T.shutter);
          rod([-.2,.606,0],[-.64,1.058,0],.084,.061,T.metal);
          rod([-.63,1.042,0],[-.73,1.14,0],.06,.141,T.brass);
          const p=i=>[.31+.26*Math.sin(i*.393),.764+.177*Math.cos(i*.393),0];
          for(let i=0;i<8;i++) rod(p(i),p(i+1),.038,.038,T.brass);
        } else if(fest==='chongyang') {
          disk(0,.51,0,.495,.072,T.plaster);
          for(let j=0;j<4;j++) disk(0,.58+j*.11,0,.403-.043*j,.113,j%2?T.plaster:T.straw);
          disk(0,1.02,0,.019,.453,T.wood);
          face([0,1.46,0],[.43,1.34,0],[0,1.21,0],T.tileLight,50);
          for(let i=0;i<6;i++) ball(.16*Math.sin(i*1.047),1.033,.16*Math.cos(i*1.047),.043,.036,T.tileLight);
        } else if (fest==='halloween') pumpkin(0,.808,0,.39);
        else if(fest==='dragonboat') place([0,.505,0],.63,basket);
        else {
          const bowl=fest==='newyear'||fest==='lantern';
          disk(-.209,.51,0,.222,bowl ? .23:.079,T.plaster,.39);
          for(const x of [-.16,.137]) for(const z of [-.141,.135])
            ball(x-.21,bowl ? .773:.665,z,.142,bowl ? .122:.091,bowl?T.snowmanSnow:fest==='qingming'?T.leaf:T.straw);
          ball(.393,.713,0,.221,.21,T.plaster);
          disk(.393,.892,0,.135,.044,T.brass);
          rod([.5,.71,0],[.705,.895,0],.091,.041,T.plaster);
        }
      });
    });
    const afloat=fest==='midautumn'||fest==='lantern'||fest==='qixi';
    if (afloat || fest==='dragonboat' && !boat) for(const p of water) place(p,1,()=>{
      const leaf=!afloat;
      ball(0,.042,0,leaf ? .566:.384,.081,T.leaf,.319);
      for(let j=0;j<7;j++) {
        const a=j*Math.PI*2/7;
        rod([0,.05,0],[.37*Math.cos(a),.244,.37*Math.sin(a)],.132,.028,
          leaf?T.newLeaf:fest==='midautumn'?T.brass:T.flowerP);
      }
      if(afloat) ball(0,.251,0,.152,.212,T.xmasStar,.152,47);
      else rod([0,.102,0],[.1,.529,0],.21,.016,T.zongziLeaf,T.leaf,4);
    },32);
    if(fest==='dragonboat' && boat) place(boat,1,()=>{
      const bow=i=>[i*.26,.127+.32*Math.pow(i/5,4),0];
      for(let i=-5;i<5;i++) {
        const radius=k=>.286-.184*Math.pow(k/5,2);
        rod(bow(i),bow(i+1),radius(i),radius(i+1),i%2?T.tileLight:T.roof,T.brass,8);
        for(const s of [-1,1]) rod([i*.26,.37,s*radius(i)],[(i+1)*.26,.37,s*radius(i+1)],.032,.032,T.brass);
      }
      for(const s of [-1,1]) {
        for(const x of [-.74,-.24,.24,.74]) rod([x,.44,0],[x-.25,.035,s*.658],.03,.074,T.wood);
        rod([1.31,.792,s*.115],[1.154,1.116,s*.211],.073,.013,T.brass);
        ball(1.475,.804,s*.203,.056,.068,T.interior);
      }
      rod([1.16,.24,0],[1.37,.77,0],.201,.182,T.leaf);
      ball(1.391,.739,0,.274,.225,T.newLeaf);
      box([1.615,.656,0],[.336,.141,.374],T.brass);
      disk(0,.358,0,.244,.268,T.tileLight);
      disk(0,.623,0,.256,.052,T.plaster);
    },33);
  }

  // 仅保留当前节日的增量几何。切换时释放这对 VAO/VBO，底图和 AO 缓存保持原样。
  function syncFestivalBatch() {
    const id=currentSceneId, fest=live.festival;
    const railRack=id==='train'&&isCourtyard();
    const station=id==='space'&&isCourtyard();
    const monastery=id==='bamboo'&&isCourtyard();
    const atelier=id==='printshop'&&isCourtyard();
    const grotto=id==='karst'&&isCourtyard();
    const cinema=id==='projection'&&isCourtyard();
    const alpine=id==='weatherstation'&&isCourtyard();
    const mill=id==='watermill'&&isCourtyard();
    const polar=id==='aurora'&&isCourtyard();
    const glade=id==='glowgrove'&&isCourtyard();
    const loft=id==='clocktower'&&isCourtyard();
    const gallery=id==='glasshall'&&isCourtyard();
    const roof=id==='kiteroof'&&isCourtyard();
    const layout=roof ? {beams:[[-10.338,-4.338,4.05,1.465,4]],hero:[3.41,.018,-2.182],table:[-3.181,.018,2.437],jar:true}
      : gallery ? {hooks:[-11.53,-4.115,4.115,11.53].map(x=>[x,7.77,-7.22]),
      hero:[-3.258,.012,-1.481],table:[3.71,.014,1.94],jar:true}
      : loft ? {beams:[[-7.93,-1.54,9.23,-7.14,3],[.26,10.18,9.2,-7.13,4]],
      hero:[-5.518,.014,1.021],table:[4.939,.013,2.833],jar:true}
      : glade ? {hooks:[[-9.21,6.09,-.1],[-6.05,6.04,-.21],[5.65,6.41,.08],[9.19,6.55,-.26]],
      hero:[-5.69,.015,3.136],table:[4.67,.012,4.38],jar:true,kite:[.54,7.15,-3.41]}
      : polar ? {beams:[[3.529,6.724,1.687,3.74,3]],hero:[-5.193,.011,4.86],table:[2.732,.008,4.56],jar:true,kite:[1.42,6.19,-6.28]}
      : mill ? {beams:[[-8.76,-1.74,3.824,-.58,5]],doors:[[-5.25,2.02,-1.053,.923]],
      hero:[5.627,.008,3.571],table:[-9.225,.007,4.31],jar:true,kite:[4.74,7.937,-3.34]}
      : alpine ? {beams:[[-9.34,-1.72,3.38,-1.09,5]],doors:[[-5.53,1.65,-1.31,.74]],
      hero:[-3.64,.014,.284],table:[-2.91,.012,1.027],jar:true,kite:[.079,7.81,-2.87]}
      : cinema ? {beams:[[-10.53,4.08,9.19,-6.8,6]],hero:[-10.77,.013,-1.6],table:[-10.05,.013,-.3],jar:true}
      : grotto ? {...festivalLayouts3D.karst,hero:[-6.539,.016,5.496],table:[3.419,.011,5.263],onDesk:false,
      water:[[-4.018,-.542,.872],[3.441,-.542,.216]],boat:[.52,-.548,.5]}
      : atelier ? {beams:[[-10.48,-2.44,8.435,-8.365,4]],hero:[-10.24,.012,.961],table:[-8.76,.012,1.1],jar:true}
      : monastery ? {...festivalLayouts3D.bamboo,beams:[[-9.36,-4.24,4.34,.174,2],[2.82,10.38,4.84,-.107,2]]}
      : station ? {beams:[[-7.02,7.02,9.58,-7.83,9]],hero:[2.53,.02,.346],table:[-2.214,.02,1.56],jar:true} : railRack ? {...festivalLayouts3D.train,beams:[[-10.47,8.905,7.157,-6.113,6]]} : festivalLayouts3D[id];
    const active=layout && festivalDioramaColors[fest];
    const modeledCitrus = (id==='study'||id==='pond'||id==='train'||id==='space') && fest==='spring' && isCourtyard();
    if (festivalBatch && festivalBatch.id===id && festivalBatch.fest===fest && festivalBatch.modeledCitrus===modeledCitrus && festivalBatch.railRack===railRack && festivalBatch.station===station && festivalBatch.monastery===monastery && festivalBatch.atelier===atelier && festivalBatch.grotto===grotto && festivalBatch.cinema===cinema && festivalBatch.alpine===alpine && festivalBatch.mill===mill && festivalBatch.polar===polar && festivalBatch.glade===glade && festivalBatch.loft===loft && festivalBatch.gallery===gallery && festivalBatch.roof===roof) return;
    if (festivalBatch) {
      gl.deleteVertexArray(festivalBatch.vao);
      gl.deleteBuffer(festivalBatch.vbo);
      festivalBatch=null;
    }
    if (!active) return;
    const sceneBoxes=cuboids, sceneTris=customTris;
    try {
      cuboids=[]; customTris=[];
      buildFestivalProps(layout,fest,modeledCitrus);
      // 只在这里同步遍历本次小批次，不让临时数组跨帧存活。
      const steps=buildCuboidBatch(true);
      let result=steps.next();
      while (!result.done) result=steps.next();
      const batch=result.value;
      festivalBatch={ ...batch, id, fest, modeledCitrus, railRack, station, monastery, atelier, grotto, cinema, alpine, mill, polar, glade, loft, gallery, roof, combinedLights: batch.lights.concat(cuboidBatch.lights) };
    } finally {
      cuboids=sceneBoxes;
      customTris=sceneTris;
    }
  }

  function currentSceneCacheKey(id = currentSceneId) {
    return (id === 'farm' && live.festival && live.festival !== 'none') ? ('farm:' + live.festival) : id;
  }

  const SCENE_BUILDERS = {
    farm: buildFarmSceneCuboids, town: buildTownSceneCuboids, camp: buildCampSceneCuboids,
    sea: buildSeaSceneCuboids, cabin: buildCabinSceneCuboids, garden: buildGardenSceneCuboids,
    study: buildStudySceneCuboids, pond: buildPondSceneCuboids, train: buildTrainSceneCuboids,
    space: buildSpaceSceneCuboids, airship: buildAirshipSceneCuboids, laundry: buildLaundrySceneCuboids,
    bamboo: buildBambooSceneCuboids, desert: buildDesertSceneCuboids, nightferry: buildNightferrySceneCuboids,
    greenhouse: buildGreenhouseSceneCuboids, hotspring: buildHotspringSceneCuboids, deep: buildDeepSceneCuboids,
    printshop: buildPrintshopSceneCuboids, karst: buildKarstSceneCuboids, projection: buildProjectionSceneCuboids,
    weatherstation: buildWeatherstationSceneCuboids, watermill: buildWatermillSceneCuboids,
    aurora: buildAuroraSceneCuboids, glowgrove: buildGlowgroveSceneCuboids,
    clocktower: buildClocktowerSceneCuboids, glasshall: buildGlasshallSceneCuboids, kiteroof: buildKiteroofSceneCuboids,
  };

  function activateScene(id) {
    if (!initialized) return;
    const steps = sceneSetup(id);
    while (!steps.next().done) { /* 已在 3D 中切换场景，保持同步接口 */ }
  }
  function releaseSceneBatch(entry) {
    for (const batch of [entry.cuboidBatch,entry.splatBatch]) if (batch) {
      gl.deleteVertexArray(batch.vao);
      gl.deleteBuffer(batch.vbo);
      if (batch.groundAoTex) gl.deleteTexture(batch.groundAoTex);
    }
  }
  function trimSceneBatches() {
    const keys = Object.keys(sceneCache);
    const limit = lowMemory || modelStyle ? 1 : 3;
    for (const key of keys.slice(0,Math.max(0,keys.length-limit))) {
      if (sceneCache[key].cuboidBatch === cuboidBatch) continue;
      releaseSceneBatch(sceneCache[key]);
      delete sceneCache[key];
    }
  }
  function* sceneSetup(id) {
    const targetId = SUPPORTED_SCENES.has(id) ? id : 'farm';
    currentSceneId = targetId;
    if (!modelStyle) prefetchCuboidProg(targetId);
    const cacheKey = currentSceneCacheKey(targetId);
    let entry = sceneCache[cacheKey];
    if (!entry) {
      (SCENE_BUILDERS[targetId] || buildFarmSceneCuboids)();
      yield;
      cuboidBatch = yield* buildCuboidBatch();
      entry = { cuboids, customTris, cuboidBatch, splatBatch: null };
      splatBatch = null;
    } else {
      cuboids = entry.cuboids;
      customTris = entry.customTris;
      cuboidBatch = entry.cuboidBatch;
      splatBatch = entry.splatBatch;
    }
    delete sceneCache[cacheKey];
    sceneCache[cacheKey] = entry;
    trimSceneBatches();
    touchModel(currentModel());
    if (renderMode() === 'splat' && !splatBatch) ensureSplatBatch();
    notifyStats();
  }

  /* ==================== 动态宠物 3D 挤出切片 + 地面影子缓冲 ==================== */
  // One unit quad shared by all pets, decor, ground shadows and click rings.
  // The CPU only writes rectangle endpoints, UV bounds and two attributes.
  const petInstances=new Float32Array(48*3*12);
  const shadowInstances=new Float32Array(52*6);
  function buildPetDynamicBuffers() {
    const corners=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,corners);
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array([0,0,1,0,1,1,0,0,1,1,0,1]),gl.STATIC_DRAW);
    function batch(data,fields) {
      const vao=gl.createVertexArray(),vbo=gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,corners);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0,2,gl.UNSIGNED_BYTE,false,2,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
      const stride=fields.reduce((a,b)=>a+b)*4;
      let offset=0;
      fields.forEach((size,i)=>{
        gl.enableVertexAttribArray(i+1);
        gl.vertexAttribPointer(i+1,size,gl.FLOAT,false,stride,offset);
        gl.vertexAttribDivisor(i+1,1);
        offset+=size*4;
      });
      gl.bindVertexArray(null);
      return [vao,vbo];
    }
    [petVao,petVbo]=batch(petInstances,[4,4,4]);
    [shadowVao,shadowVbo]=batch(shadowInstances,[4,2]);
  }

  /* 雨滴用实例化面片，雪花和花瓣沿用原来的点精灵。 */
  const rainCount = 760;
  function buildWeatherParticles() {
    weatherCount = 280;
    const snowArr = new Float32Array(weatherCount * 5);
    const rainArr = new Float32Array(rainCount * 5);
    let s = 9182;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < weatherCount; i++) {
      const x = (rnd() - 0.5) * BOARD_SIZE;
      const y = rnd() * 11.5;
      const z = BOARD_CENTER_Z + (rnd() - 0.5) * BOARD_SIZE;
      const ph = rnd();
      snowArr[i * 5 + 0] = x; snowArr[i * 5 + 1] = y; snowArr[i * 5 + 2] = z; snowArr[i * 5 + 3] = ph; snowArr[i * 5 + 4] = 0.0;
    }
    for (let i=0; i<rainCount; i++) {
      rainArr.set([(rnd()-.5)*BOARD_SIZE, rnd(), BOARD_CENTER_Z+(rnd()-.5)*BOARD_SIZE, rnd(), rnd()], i*5);
    }
    const makeWeatherVao = arr => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
      if (arr === rainArr) {
        gl.vertexAttribDivisor(0, 1);
        gl.vertexAttribDivisor(1, 1);
      }
      gl.bindVertexArray(null);
      return vao;
    };
    weatherVao = makeWeatherVao(snowArr);
    rainVao = makeWeatherVao(rainArr);
  }

  /* ==================== 着色器（并行链接 + 按场景按需特化，大幅缩短首次 3D 切换编译耗时） ==================== */
  function compileRaw(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  function linkDeferred(vs, fs) {
    const p = gl.createProgram();
    const vsObj = typeof vs === 'string' ? compileRaw(gl.VERTEX_SHADER, vs) : vs;
    const fsObj = typeof fs === 'string' ? compileRaw(gl.FRAGMENT_SHADER, fs) : fs;
    gl.attachShader(p, vsObj);
    gl.attachShader(p, fsObj);
    gl.linkProgram(p);
    p._vs = vsObj;
    p._fs = fsObj;
    p._ownVs = typeof vs === 'string';
    p._ownFs = typeof fs === 'string';
    p._checked = false;
    p._u = new Map();
    return p;
  }
  function verifyProg(p) {
    if (!p || p._checked) return p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const pLog = gl.getProgramInfoLog(p);
      const vLog = p._vs && !gl.getShaderParameter(p._vs, gl.COMPILE_STATUS) ? gl.getShaderInfoLog(p._vs) : '';
      const fLog = p._fs && !gl.getShaderParameter(p._fs, gl.COMPILE_STATUS) ? gl.getShaderInfoLog(p._fs) : '';
      throw new Error([vLog, fLog, pLog].filter(Boolean).join('\n'));
    }
    p._checked = true;
    gl.detachShader(p,p._vs);
    gl.detachShader(p,p._fs);
    if (p._ownVs && p._vs) { gl.deleteShader(p._vs); p._vs = null; }
    if (p._ownFs && p._fs) { gl.deleteShader(p._fs); p._fs = null; }
    return p;
  }
  function uLoc(prog, name) {
    const cache = prog._u || (prog._u = new Map());
    let loc = cache.get(name);
    if (loc === undefined) {
      loc = gl.getUniformLocation(prog, name);
      cache.set(name, loc);
    }
    return loc;
  }

  const MAX_EXTRA_LIGHTS = 24;
  const MAX_GLOW_HALOS = 16;

  const COMMON_LIGHT_GLSL = `
  #define MAX_EXTRA_LIGHTS 24
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyCol;
  uniform vec3 uGroundCol;
  uniform vec3 uFirePos;
  uniform float uFireStr;
  uniform vec3 uLanternPos;
  uniform float uLanternStr;
  uniform int uExtraLightCount;
  uniform vec4 uExtraLightPos[MAX_EXTRA_LIGHTS]; // xyz = world pos, w = radius
  uniform vec4 uExtraLightCol[MAX_EXTRA_LIGHTS]; // rgb = color, w = strength
  uniform float uWinGlow;
  uniform vec3 uGrassTint;
  uniform vec3 uLeafTint;
  uniform vec3 uMtnFarTint;
  uniform vec3 uMtnMidTint;
  uniform float uSnowMix;
  uniform float uRainOn;
  uniform float uBright;
  uniform bool uCamp;
  uniform bool uCoast;
  uniform bool uCabin;
  uniform bool uGarden;
  uniform bool uStudy;
  uniform bool uPond;
  uniform int uSceneIdx;
  uniform vec3 uFestivalBase;
  uniform vec3 uFestivalHighlight;
  uniform float uFestivalPattern;

  vec3 applySeason(vec3 base, vec3 W, vec3 N, float tag) {
    vec3 c = base;
    int t = int(tag + 0.5);
    if (t == 1) {
      float isGreen = smoothstep(0.02, 0.14, c.g - c.r * 0.85);
      c = mix(c, c * uGrassTint, isGreen);
      if (N.y > 0.55) c = mix(c, vec3(0.92, 0.95, 0.97), uSnowMix * 0.86);
    } else if (t == 2) {
      c *= uLeafTint;
      if (N.y > 0.45) c = mix(c, vec3(0.93, 0.96, 0.98), uSnowMix * 0.78);
    } else if (t == 3) {
      if (N.y > 0.35) c = mix(c, vec3(0.91, 0.94, 0.97), uSnowMix * 0.65);
    } else if (t == 9) {
      // 远山主峰：按季节变色 + 冬天高海拔皑皑雪顶
      c *= uMtnFarTint;
      float snowAlt = smoothstep(2.8, 5.2, W.y);
      float snowFace = smoothstep(0.18, 0.72, N.y) * 0.55 + snowAlt * 0.75;
      c = mix(c, vec3(0.93, 0.96, 0.99), clamp(snowFace * uSnowMix, 0.0, 0.94));
    } else if (t == 10) {
      // 中景山岭：随季节换色 + 冬天顶部覆雪
      c *= uMtnMidTint;
      float snowFace = smoothstep(0.24, 0.76, N.y) * 0.65 + smoothstep(1.9, 3.4, W.y) * 0.45;
      c = mix(c, vec3(0.92, 0.95, 0.98), clamp(snowFace * uSnowMix, 0.0, 0.88));
    } else if (t == 11) {
      c = mix(c, c * vec3(0.60, 0.66, 0.78), uRainOn * 0.85);
      if (N.y > 0.55) c = mix(c, vec3(0.88, 0.92, 0.96), uSnowMix * 0.55);
    }
    return c;
  }

  vec3 shadeWorld(vec3 albedo, vec3 W, vec3 N, float ao, float tag, vec3 fabricPos, float sun) {
    int t = int(tag + 0.5);
    if (t == 6) {
      if (uFireStr < 0.05) return vec3(0.24, 0.12, 0.10);
      if (uCamp || uCoast || uCabin) return mix(vec3(1.0,.88,.29),vec3(1.,.26,.045),smoothstep(.36,1.18,W.y));
      return albedo * (1.28 + 0.25 * uFireStr);
    }
    if (t == 7) {
      return mix(vec3(0.76, 0.80, 0.86), vec3(0.42, 0.46, 0.56), uWinGlow * 0.65) * uBright;
    }
    // 林缘偏冷，草甸向火塘渐暖；用世界坐标保持地表色块在旋转时固定。
    if (uCamp && t == 1 && W.y < .07 && N.y > .75 && albedo.g > albedo.r) {
      vec2 p = floor(W.xz*12.)/12.;
      float undulation = sin(p.x*1.67+p.y*.57)*.24 + sin(p.y*2.2-p.x*.87)*.17 + sin(p.x*4.7+p.y*3.8)*.075;
      float field = 1.-smoothstep(.22,1.25,length((p-vec2(0.,1.7))*vec2(.086,.146))+undulation*.39);
      vec3 grass = mix(vec3(.185,.355,.261),vec3(.401,.521,.348),field);
      vec3 seed = fract(p.xyx*vec3(13.43,23.77,3.17));
      float grain = fract((seed.x+seed.z)*seed.y*43.1);
      grass *= .965+.17*undulation+.036*step(.1,undulation)+.046*grain;
      grass += vec3(.055,.041,.009)*step(.967,grain);
      float pit = length((p-vec2(0.,2.22))*vec2(.36,.5));
      float pad = length((vec2(abs(p.x),p.y)-vec2(7.2,.67))*vec2(.364,.44));
      float trail = abs(p.x-.78-.71*sin(p.y*.83)) + .19*max(0.,p.y-2.);
      float path = (1.-smoothstep(.43,.85,trail+undulation*.68+grain*.12))*smoothstep(-9.,-3.,p.y)*(1.-smoothstep(1.,3.,p.y));
      float dirt = 1.-smoothstep(.8,.93,min(pit,pad)+undulation*.32+grain*.065);
      albedo=mix(grass,vec3(.577,.431,.276)*(.89+.09*undulation+grain*.093),max(dirt,path*.63));
    }
    vec3 c = applySeason(albedo, W, N, tag);
    int festivalFinish = int(floor(fract(tag) * 10.0 + 0.5));
    if (uFestivalPattern > 0.0 && festivalFinish > 0) {
      float lum = dot(c, vec3(0.30, 0.59, 0.11));
      vec3 fabric = uFestivalBase * (0.42 + 0.91 * lum);
      float period = 1.15 + mod(uFestivalPattern, 4.0) * 0.29;
      vec3 p = floor(fabricPos * 9.0) / 9.0;
      if (festivalFinish == 1) {
        float stripe = step(0.72, fract(p.x * period + p.z * 0.38));
        float seam = stripe * step(0.68, fract((p.y + p.z) * (2.1 + mod(uFestivalPattern, 3.0) * 0.6)));
        vec3 weave = mix(fabric, uFestivalHighlight * (0.52 + lum * 0.55), stripe * 0.36 + seam * 0.40);
        c = mix(c, weave, 0.66);
      } else if (festivalFinish == 2) {
        float border = step(0.66, fract(p.y * period + p.z * 0.30));
        float grain = smoothstep(0.16, 0.78, lum);
        c = mix(c, mix(fabric, uFestivalHighlight * lum, grain * 0.50), 0.23 + border * 0.43);
      } else {
        float luminous = smoothstep(0.21, 0.82, lum);
        vec3 tinted = mix(fabric, uFestivalHighlight * (0.41 + lum * 0.78), luminous);
        c = mix(c, tinted, 0.25 + luminous * 0.46);
      }
    }
    float ndl = max(dot(N, normalize(uSunDir)), 0.0);
    vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
    vec3 col = c * (hemi * ao + uSunCol * ndl * (0.45 + 0.55 * ao) * sun);

    if (t == 9) col = mix(col, uSkyCol * 1.18, 0.16);
    else if (t == 10) col = mix(col, uSkyCol * 1.12, 0.07);
    else if (t == 12) col = mix(col, uSkyCol * 1.05, 0.16);

    if (uCamp) {
      float haze = smoothstep(6.,14.5,-W.z);
      col = mix(col,uSkyCol*vec3(.83,1.14,.99),.46*haze);
      if (t == 2) {
        col *= vec3(.97,.94,.94)*(.77+.21*smoothstep(.1,3.3,W.y));
        col += uSkyCol*vec3(.07,.075,.064);
      }
      if (t == 3) {
        col += c*vec3(.24,.21,.175)*(1.-.7*uWinGlow);
        float warm = max(0.,1.-abs(W.z-.78)*.38-W.y*.22);
        col += vec3(.58,.23,.04)*warm*warm*uWinGlow;
      }
    }
    if (uFireStr > 0.02) {
      vec3 toF = uFirePos - W;
      float dF = length(toF);
      float attF = 1.0 / (1.0 + dF * dF * 0.18);
      float fndl = max(dot(N, normalize(toF)), 0.26);
      col += c * vec3(1.0, 0.68, 0.30) * (attF * fndl * uFireStr * 1.40);
    }
    if (uLanternStr > 0.02) {
      vec3 toL = uLanternPos - W;
      float dL = length(toL);
      float attL = 1.0 / (1.0 + dL * dL * 0.24);
      float lndl = max(dot(N, normalize(toL)), 0.24);
      col += c * vec3(1.0, 0.76, 0.36) * (attL * lndl * uLanternStr * 1.32);
    }
    // 动态多光源（建筑暖窗外泄光、额外路灯/灯笼、玩家摆放的 14 种冷暖发光小摆件）
    // 采用柔光色调压缩，单灯通透明亮、多灯叠放时保留浓郁冷暖色相且绝不过曝发白
    vec3 extraAcc = vec3(0.0);
    for (int i = 0; i < MAX_EXTRA_LIGHTS; i++) {
      if (i >= uExtraLightCount) break;
      vec4 lp = uExtraLightPos[i];
      vec4 lc = uExtraLightCol[i];
      vec3 toE = lp.xyz - W;
      float dE = length(toE);
      float rad = max(lp.w, 0.5);
      if (dE < rad && lc.w > 0.01) {
        vec3 ldir = toE / max(dE, 0.001);
        float edgeFade = 1.0 - smoothstep(rad * 0.35, rad, dE);
        float fall = edgeFade / (1.0 + dE * dE * 0.42);
        // 建筑窗光与发光摆件柔和包绕地面与墙面，同时避免穿透背面墙壁
        float ndlE = max(dot(N, ldir), 0.0) * 0.84 + smoothstep(-0.35, 0.35, dot(N, ldir)) * 0.16;
        extraAcc += lc.rgb * (fall * ndlE * lc.w * 1.45);
      }
    }
    col += c * (extraAcc / (vec3(1.0) + extraAcc * 0.62));
    // 画面亮度只作用于受光表面；下面叠加的篝火、灯笼、亮窗等自发光像素保持原样
    col *= uBright;

    if (t == 12) {
      float isWall = 1.0 - step(0.5, abs(N.y));
      float isWin = isWall * smoothstep(0.24, 0.34, albedo.b - albedo.r);
      col = mix(col, vec3(0.98, 0.80, 0.44) * 1.18, isWin * uWinGlow * 0.92);
    }
    if (t == 4 && uWinGlow > 0.02) {
      float isGlass = smoothstep(0.05, 0.18, albedo.b - albedo.r * 0.75);
      vec3 warmWin = mix(vec3(1.0, 0.80, 0.38), vec3(1.0, 0.93, 0.66), albedo.g);
      col = mix(col, warmWin * 1.28, isGlass * uWinGlow);
    } else if (t == 13 && uWinGlow > 0.02) {
      // 末班电车整车用的是一张混合贴片（奶油车壁 + 青绿腰线 + 亮蓝车窗），
      // 必须只认亮蓝车窗像素，否则入夜后整车都会被染成暖黄
      float isGlass = smoothstep(0.14, 0.19, albedo.b - albedo.g);
      vec3 warmWin = mix(vec3(1.0, 0.80, 0.38), vec3(1.0, 0.93, 0.66), albedo.g);
      col = mix(col, warmWin * 1.28, isGlass * uWinGlow);
    }
    if (t == 14 && uWinGlow > 0.02) {
      float isPaper = smoothstep(0.76, 0.86, min(albedo.r, albedo.g));
      col = mix(col, vec3(1.0, 0.86, 0.50) * 1.24, isPaper * uWinGlow);
    }
    if (t == 15) {
      float glow = smoothstep(0.45, 0.78, max(albedo.g, albedo.b));
      col = mix(col, albedo * 1.48, glow);
    }
    if (uCoast && t == 5) {
      col=mix(vec3(.154,.212,.258)*uBright,vec3(1.,.905,.577),clamp(uLanternStr*1.41,0.,1.));
    } else if (t == 5 && uLanternStr > 0.05) {
      float isGlass = smoothstep(0.45, 0.75, albedo.r);
      col = mix(col, vec3(1.0, 0.92, 0.62) * 1.40, isGlass * clamp(uLanternStr * 1.6, 0.0, 1.0));
    }
    if (!uCamp && !uCoast && !uGarden && !uPond && uSceneIdx == 0 && t >= 16 && t <= 19 && !(t == 16 && W.y < 0.25)) {
      // 节日发光灯饰（红宫灯 / 金星南瓜月灯 / 紫粉星灯 / 青玉花灯）：日间鲜明、入夜自发光通透
      float glowK = clamp(0.28 + uWinGlow * 0.72 + uLanternStr * 0.35, 0.0, 1.0);
      float lumF = dot(albedo, vec3(0.30, 0.59, 0.11));
      float litMask = smoothstep(0.22, 0.62, lumF);
      vec3 litCol = albedo * 1.28 + vec3(0.14, 0.10, 0.08);
      col = mix(col, litCol, litMask * glowK);
    }
    return col;
  }`;

  // A uniform location belongs to one linked program. Cache only locations
  // with a single writer. Mirrors, other passes and mutable arrays stay direct.
  function set1i(loc,x) {
    if(loc && loc.last!==x) { gl.uniform1i(loc,x); loc.last=x; }
  }
  function set1f(loc,x) {
    if(loc && loc.last!==x) { gl.uniform1f(loc,x); loc.last=x; }
  }
  function set3fv(loc,v) {
    if(loc && (loc.x!==v[0] || loc.y!==v[1] || loc.z!==v[2])) {
      gl.uniform3f(loc,v[0],v[1],v[2]);
      loc.x=v[0]; loc.y=v[1]; loc.z=v[2];
    }
  }

  function initShaders() {
    const makeSceneVS = (detailed,scene) => `#version 300 es
    layout(location=0) in vec3 rawPos;
    uniform bool uOrnament;
    ${detailed && scene==='desert' ? 'uniform vec4 uCaravan;' : ''}
    ${detailed && scene==='karst' ? 'uniform vec4 uRiver; uniform vec3 uSurvey;' : ''}
    ${detailed && scene==='weatherstation' ? 'uniform vec4 uMet;' : ''}
    ${detailed && scene==='kiteroof' ? 'uniform vec4 uRoof;uniform vec3 uCamera;' : ''}
    ${detailed && scene==='glasshall' ? 'uniform vec4 uHall,uHallLight;uniform vec3 uCamera;' : ''}
    ${detailed && scene==='clocktower' ? 'uniform vec4 uLoft;uniform vec3 uCamera;' : ''}
    ${detailed && scene==='glowgrove' ? 'uniform vec4 uMyco;uniform vec3 uCamera;uniform float uBurst;' : ''}
    ${detailed && scene==='aurora' ? 'uniform vec4 uBoreal;uniform vec3 uCamera;uniform vec4 uTracks[32];' : ''}
    ${detailed && scene==='watermill' ? 'uniform vec4 uMill; uniform vec3 uCamera;' : ''}
    ${detailed && scene==='projection' ? 'uniform vec3 uCamera; uniform vec4 uCinema; uniform vec2 uHouse;' : ''}
    ${detailed && scene==='printshop' ? 'uniform vec3 uCamera; uniform vec4 uPress;' : ''}
    ${detailed && scene==='deep' ? 'uniform vec3 uCamera; uniform vec4 uAbyss,uDive; ' : ''}
    ${detailed && scene==='nightferry' ? 'uniform vec4 uVessel,uHarbor;uniform bool uPondPass;' : ''}
    ${detailed && scene==='hotspring' ? 'uniform vec4 uBath;' : ''}
    ${detailed && (scene==='greenhouse'||scene==='desert'||scene==='hotspring') ? 'uniform vec3 uCamera;' : ''}
    uniform bool uModelSpring;
    layout(location=1) in vec3 aNrm;
    layout(location=2) in vec2 aLocalUv;
    layout(location=3) in vec2 aTile;
    layout(location=4) in float aTag;
    layout(location=5) in float aPart;
    layout(location=6) in vec3 aPivot;
    layout(location=7) in float aAO;

    uniform mat4 uVP;
    uniform mat4 uV;
    uniform float uTime;
    uniform float uFireOn;
    uniform float uRainOn;
    uniform float uTrainX;
    uniform float uClockHour;
    uniform float uScrollX;
    uniform float uFanOn;
    uniform float uArmPhase;
    uniform float uClockOn;

    out vec3 vWPos;
    out vec3 vFabricPos;
    ${detailed ? 'flat out vec3 vPaint;' : ''}
    out vec3 vWNrm;
    out vec3 vVNrm;
    out vec2 vLocalUv;
    flat out vec2 vTile;
    flat out float vTag;
    out float vViewZ;
    out float vAO;

    vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x*c - p.y*s, p.x*s + p.y*c, p.z); }
    vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x*c + p.z*s, p.y, -p.x*s + p.z*c); }

    void main() {
      vec3 aPos=${detailed ? 'uOrnament ? rawPos : rawPos/1024.' : 'rawPos'};
      if ((int(aTag + 0.5) == 8 && uRainOn < 0.5) || (aTag >= 128. && !uModelSpring)) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        return;
      }
      vec3 p = aPos;
      vec3 n = aNrm;
      int pid = int(aPart + 0.5);
      if (pid == 1) {
        float a = sin(uTime * 1.9) * 0.05;
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 2) {
        p.y += sin(uTime * 2.8) * 0.015;
        if (aTag == 20.0 || aTag == 21.0) n = normalize(aPos-aPivot);
        if (all(equal(aTile,vec2(0,10)))) n = normalize((aPos-aPivot)/vec3(142.09,6.15,7.18));
      } else if (pid == 3) {
        float a = sin(uTime * 1.5) * 0.04;
        p = aPivot + rotZ(p - aPivot, a); p.y += sin(uTime * 2.8) * 0.016; n = rotZ(n, a);
      } else if (pid == 4) {
        float a = sin(uTime * 8.5) * 0.30;
        p = aPivot + rotY(p - aPivot, a); n = rotY(n, a);
      } else if (pid == 5) {
        float k = uFireOn > 0.5 ? (0.85 + 0.22 * sin(uTime * 11.0 + aPos.x * 7.0) + 0.10 * cos(uTime * 17.0)) : 0.02;
        vec3 d = p - aPivot;
        d.y *= k;
        d.x *= (0.92 + 0.14 * sin(uTime * 9.0 + d.y * 5.0));
        d.x += sin(uTime * 7.5 + d.y * 6.0) * 0.04 * d.y;
        p = aPivot + d;
      } else if (pid == 6 || pid == 7) {
        float ph = fract(uTime * 0.20 + (pid == 7 ? 0.5 : 0.0));
        vec3 d = (p - aPivot) * (0.65 + ph * 0.90);
        p = aPivot + d + vec3(ph * 0.65 + sin(uTime + ph * 4.0) * 0.14, ph * 1.35, -ph * 0.38);
      } else if (pid == 8) {
        float a = sin(uTime * 2.6 * uClockOn) * 0.10;
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 9) {
        p.y += abs(sin(uTime * 3.2 + aPivot.x * 2.0)) * 0.035;
      } else if (pid == 10) {
        p.x += uTrainX;
      } else if (pid==34 && aTag==94.) {
        float t=uTime*.77+aPos.z*2.1;
        p+=vec3(.26*sin(t),.136*cos(1.5*t),.16*sin(.57*t));
      } else if (pid==32 || pid==33) {
        p.y+=.024*sin(1.77*uTime+aPivot.x);
        p.x+=(pid==33 ? .56 : .063)*sin(.72*uTime+aPivot.z);
      } else if (pid==31) {
        float phase=aPivot.x*.81+aPivot.z*.43;
        float a=.078*sin(uTime*1.63+phase)+.037*sin(uTime*.77);
        p=aPivot+rotZ(p-aPivot,a);
        n=rotZ(n,a);
      } else if (pid==30) {
        float t=uTime*1.26+aPivot.x;
        float lift=smoothstep(2.72,aPivot.y-3.8,p.y);
        float tail=clamp((aPivot.y-p.y-1.2)*.47,0.,1.);
        p.x+=lift*(.345*sin(t)+.25*tail*sin(t*2.3+p.y*1.94));
        p.y+=lift*.21*cos(t*.78);
        p.z+=lift*.24*cos(t*1.32);
      } else if (pid>=27 && pid<=29) {
        float a = uTime*(pid==27?-.30:(pid==28?.375:-.50));
        p = aPivot + rotZ(p - aPivot,a); n = rotZ(n,a);
      } else if (pid == 11) {
        float a = -uTime * 0.95;
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 12) {
        float a = uTime * 2.8;
        p = aPivot + rotY(p - aPivot, a); n = rotY(n, a);
      } else if (pid == 13) {
        float wv = sin(uTime * 2.1 + aPivot.x * 0.35);
        p.z += wv * 0.36;
        p.y += max(0.0, wv) * 0.04;
      } else if (pid == 14) {
        float a = sin(uTime * 2.1) * 0.09;
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 15) {
        // 实时时针（顺时针绕 Z 轴指向 uClockHour 对应时刻）
        float a = -mod(uClockHour, 12.0) * (6.2831853 / 12.0);
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 16) {
        // 实时分针（顺时针绕 Z 轴指向 uClockHour 小数分钟）
        float a = -fract(uClockHour) * 6.2831853;
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 17) {
        // 摇头风扇外网罩（绕 Y 轴左右平滑摇头）
        float yaw = sin(uTime * 1.15) * 0.56 * uFanOn;
        p = aPivot + rotY(p - aPivot, yaw); n = rotY(n, yaw);
      } else if (pid == 18) {
        // 摇头风扇内扇叶（先绕 Z 轴高速旋转，再随网罩绕 Y 轴左右摇头）
        float spin = -uTime * 9.5 * uFanOn;
        float yaw = sin(uTime * 1.15) * 0.56 * uFanOn;
        vec3 d = rotZ(p - aPivot, spin);
        vec3 dn = rotZ(n, spin);
        p = aPivot + rotY(d, yaw); n = rotY(dn, yaw);
      } else if (pid==35 || pid==36) {
        // Keep each object rigid across the 56-unit loop. All seam crossings
        // are beyond the end windows and the terrain continues below them.
        float offset=uScrollX*(pid==35?1.:.428);
        p.x+=mod(aPivot.x-offset+28.,56.)-28.-aPivot.x;
      } else if (pid==37) {
        float swing=.058*sin(uScrollX*.718+.074*aPivot.x);
        p=aPivot+rotZ(p-aPivot,swing);
        n=rotZ(n,swing);
      } else if(pid==39){
        float side=sign(aPos.z-2.4);
        vec2 axle=vec2(.36,2.4+side*5.73);
        float a=side*uTime*1.9;
        mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
        p.yz=axle+spin*(p.yz-axle);
        n.yz=spin*n.yz;
      } else if(pid==38){
        float bend=.219*sin(uArmPhase);
        p=aPivot+rotZ(p-aPivot,bend);
        n=rotZ(n,bend);
      } else if (pid == 19) {
        // 列车/飞艇近景外景无缝循环水平滚动（以 aPivot.x 为物体中心刚体平移）
        float baseX = aPivot.x;
        float shifted = mod(baseX - uScrollX + 13.0, 26.0) - 13.0;
        p.x += (shifted - baseX);
      } else if (pid == 20) {
        // 列车/飞艇远景山脉慢速视差滚动（0.35 倍速）
        float baseX = aPivot.x;
        float shifted = mod(baseX - uScrollX * 0.35 + 13.0, 26.0) - 13.0;
        p.x += (shifted - baseX);
      } else if (pid==25) {
        float phase=uTime*1.53+aPivot.x;
        vec3 d=p-aPivot;
        p.y+=.137*sin(phase);
        p.xz+=d.xz*.085*cos(phase)+vec2(.105,.04)*max(-d.y,0.)*sin(phase+4.2*d.y);
      } else if (pid==26) {
        float u=p.x-aPivot.x;
        p.y+=.122*sin(uTime*.81)+.14*u*u*sin(uTime*1.44);
        p.x+=.27*sin(uTime*.42);
      } else if (pid == 24) {
        // Laundry follows the drum up one side, then falls across the glass.
        float phase = fract(aPivot.z + uTime*(.214+.012*aPivot.x));
        float lift = min(phase/.64,1.);
        float drop = max(0.,(phase-.64)/.36);
        float angle = -1.64-lift*3.48;
        vec2 path = mix(vec2(cos(angle),sin(angle)),vec2(cos(-1.64),sin(-1.64)),vec2(drop,drop*drop));
        float spin = angle+1.57+drop*(3.48-6.2831853);
        p.xy = aPivot.xy + path*.484 + rotZ(vec3(p.xy-aPivot.xy,0.),spin).xy;
        n = rotZ(n,spin);
      } else if (pid == 23) {
        float t = uTime*1.45+aPivot.x*.72+aPivot.z*.59;
        float drag = max(0.,aPivot.y-p.y);
        p.xz += vec2(sin(t)*.014,cos(t*.83)*.008)*drag*drag;
      } else if (pid == 22) {
        // 风向标：保持指向风向并随气流微幅摆动（不瞎转圈）
        float yaw = sin(uTime * 1.8) * 0.14;
        p = aPivot + rotY(p - aPivot, yaw); n = rotY(n, yaw);
      }

      if (aTag==27.) {
        // Keep the plume broad when viewed from the side.
        p.xz=aPivot.xz+(aPos.x-aPivot.x)*normalize(vec2(uV[0][0],uV[2][0]));
      }
      vTile = aTile;
      ${detailed && landscapeMaps.has(scene) ? 'if(!uOrnament && aTile.y==11. && aTag>=110.)p*=16.;' : ''}
      ${detailed && scene==='karst' ? `
      if(!uOrnament && aTag>=64.){
        vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
        if(aTile.y==8. && dot(view,vec2(aTile.x==0.?-.8:.8,-.6))>.793){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        if(aTile.y<8.){
          float a=(aTile.x+16.*aTile.y)*.09817477;
          float front=dot(view,vec2(sin(a),-cos(a)));
          if(front>.223 || (aTile.y>=4. && uV[1][2]>.437 && front>-.57)){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
        }
        if(pid>=50 && pid<=52){
          float j=aPart-50.;
          float phase=fract(uTime*(.34+.039*j)+j*.37);
          if(uRiver.y<.01 || phase>.7){gl_Position=vec4(2.,2.,2.,1.);return;}
          float fall=clamp((phase-.17)/.53,0.,1.);
          p.y-=fall*fall*(pid==50?6.224:pid==51?6.89:6.278);
        }else if(pid==53){
          float a=uSurvey.y*(.88+.35*aLocalUv.y);
          vec3 hinge=vec3(0.,1.4,4.633);
          p=hinge+rotZ((p-hinge).yzx,-a).zxy;n=rotZ(n.yzx,-a).zxy;
        }
        if(aTag==90.){
          p.x+=.032*sin(aPos.y*4.87+uTime*3.83+aPos.z*9.15);
          p.z+=.026*sin(aPos.x*7.15+uTime*4.62+aPos.y*5.32);
        }
        if(aTag==93.){
          vec2 center=vec2(p.x-sign(aLocalUv.x-.5)*(p.x<0.?1.912:p.x>5.?1.957:1.157),p.z);
          p.xz=center+vec2(view.y,-view.x)*(p.x-center.x);
        }
      }` : ''}
      ${detailed && scene==='kiteroof' ? `
      if(!uOrnament && aTag>=64.){
        vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
        float az=aTile.x*.024543693;
        // Cut away whole buildings in front of the orbiting camera.
        if((aTile.y==12. && dot(view,vec2(sin(az),cos(az)))>.59) ||
           (aTile.y==13. && aTile.x==3. && uCamera.z>6.7 &&
             (abs(view.x)>.086 || uCamera.y>8.72 || uCamera.z>22.8))){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        // Keep a planar tile top. Rounded corner normals otherwise turn
        // away from the camera at grazing angles and produce dark patches.
        if(aTag==78. && n.y>.8)n=vec3(0.,1.,0.);
        if(aTag==96.)p.xz*=2.19;
        float age=uRoof.x,flight=uRoof.y;
        if(pid>=50 && pid<=57){
          int i=(pid-50)%4;
          vec3 rest=i==0?vec3(-15.068,9.524,-15.273):i==1?vec3(13.458,9.745,-16.42):
                    i==2?vec3(-5.884,10.805,-19.763):vec3(1.891,1.19,-1.457);
          if(i<3 && dot(view,normalize(rest.xz+vec2(0.,1.6)))>.72){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
          float k=i==3?flight:1.,t=age+float(i)*3.58;
          vec3 anchor=rest+k*(vec3(1.268*sin(t*.642),.466*sin(t*1.03),.632*cos(t*.822))+
                                 (i==3?vec3(-.411,8.368,-8.923):vec3(0.)));
          if(pid>=54){
            float f=aLocalUv.x;
            if(i==3)anchor.y-=.237*(1.-k);
            p+=(anchor-rest)*f+vec3(.412*sin(t),-.449-.761*k,.324*k)*f*(1.-f)*4.;
          }else{
            float roll=mix(.571,.341*sin(t*.978),k);
            vec3 d=p-rest;
            float tail=max(0.,-d.y-(i==3?1.105:1.45));
            d.x+=tail*.242*sin(3.02*t-tail*2.1)*k;
            d.z+=tail*(.341*cos(2.52*t-tail)*k+1.-k);
            d=rotZ(d,roll);
            p=anchor+d*(i==3?1.+.36*k:1.);
            if(i==3)p.y=max(.038,p.y-.237*(1.-k));
            n=rotZ(n,roll);
          }
        }else if(pid==60){
          vec3 center=vec3(-.714,2.032,-.618);
          p=center+rotZ(p-center,flight*16.336);n=rotZ(n,flight*16.336);
        }else if(pid==61 || pid==62){
          float t=uTime*.791+float(pid)*1.9;
          p.y+=uRoof.w*(max(0.,sin(t)-.843)*1.21+.025*sin(t*3.)*smoothstep(2.36,2.81,p.y));
        }else if(pid==63){
          float flap=smoothstep(1.88,2.111,p.z);
          p.z+=flap*(.096+.224*uRoof.z)*sin(3.06*age+p.x*1.37);
          p.y+=.048*sin(age*2.07+p.x*1.47+p.z*2.)*(.21+uRoof.z);
        }else if(pid==64){
          float f=smoothstep(.61,8.,9.-p.y);
          p.x+=f*(.063+.126*uRoof.z)*sin(1.657*age+p.y*.831+p.x);
          p.z+=f*.17*sin(age*2.1+p.y*.71+p.x);
        }else if(aTag==97.||aTag==98.){
          p.x+=.027*uRoof.z*sin(p.z*2.+p.y*1.44+age*2.3);
        }
      }` : ''}
      ${detailed && scene==='glasshall' ? `
      if(uOrnament && uCamera.z< -8.1 && p.z< -6.93){gl_Position=vec4(2.,2.,2.,1.);return;}
      if(!uOrnament && aTag>=64.){
        int wall=(aTile.y==13.||aTile.y==12.)?int(aTile.x):7;
        if(wall==11 && p.z< -5. || aTag==96. && p.z< -5.)wall=0;
        vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
        bool above=uCamera.y>9.44;
        if((wall==0 && (uCamera.z< -8.1||(above && view.y<-.32)))||
           (wall==1 && (uCamera.x< -12.52||(above && view.x<-.32)))||
           (wall==2 && (uCamera.z>10.52||(above && view.y>.32)))||
           (wall==3 && (uCamera.x>12.52||(above && view.x>.32)))||
           (wall==4 && above) || (pid>=55 && float(pid-55)>=uHallLight.z)){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        if(pid==50)p.y-=.065*uHall.w;
        if(pid==51){
          if(uHall.y<=.001 || uHall.y>=.999){gl_Position=vec4(2.,2.,2.,1.);return;}
          vec3 origin=vec3(6.46,2.298-.499*(p.z-2.349),p.z);
          float a=uHall.y*3.14159;
          p=origin+rotZ(p-origin,a);
          p.y+=.139*sin(a)*sin(2.879*abs(aPos.x-6.46));
          n=rotZ(n,a);
        }else if(pid==52){
          vec3 origin=vec3(-9.27,4.219,-7.607);
          p=origin+rotZ(p-origin,uHall.z);n=rotZ(n,uHall.z);
        }else if(pid==53){
          vec3 origin=vec3(8.178,1.952,-8.56);
          p=origin+rotY(p-origin,-.82*uHall.x);n=rotY(n,-.82*uHall.x);
        }else if(aTag==95.){
          p.y+=.31*sin(p.z*7.+uTime*.332);p.x+=.22*sin(p.z+uTime*.156);
        }else if(aTag==97.){
          p.x+=.024*sin(19.*p.x+uTime*9.);p.y+=.032*sin(7.*p.x+uTime*11.);
        }
      }` : ''}
      ${detailed && scene==='clocktower' ? `
      if(uOrnament && uCamera.z< -7.98 && p.z< -6.99){gl_Position=vec4(2.,2.,2.,1.);return;}
      if(!uOrnament && aTag>=64.){
        int wall=aTile.y==13.||aTile.y==12.?int(aTile.x):aTag==96.?0:7;
        vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
        bool overhead=uCamera.y>9.37;
        if((wall==0 && (uCamera.z< -7.78||(overhead && view.y<-.3)))||
           (wall==1 && (uCamera.x< -12.27||(overhead && view.x<-.3)))||
           (wall==2 && (uCamera.z>9.8||(overhead && view.y>.3)))||
           (wall==3 && (uCamera.x>12.27||(overhead && view.x>.3)))||
           (wall==4 && overhead)){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        if(pid>=50 && pid<=61){
          // All rotation centres are exported with the actual bearings, including the small key.
          float a=0.;
          if(pid<=54)a=-uLoft.x*(pid==50?1.:pid==51||pid==53?-28./19.:pid==52?28./15.:-28./15.);
          else if(pid==55)a=.22*sin(uLoft.y);
          else if(pid==56)a=-mod(uClockHour,12.)*.523598776;
          else if(pid==57)a=-fract(uClockHour)*6.2831853;
          else if(pid==58)a=-uLoft.z*.523598776;
          else if(pid==59)a=-fract(uLoft.z)*6.2831853;
          else if(pid==60)a=-fract(uLoft.z*60.)*6.2831853;
          else a=-uLoft.w;
          vec3 pivot=vec3(aLocalUv,p.z);
          p=pivot+rotZ(p-pivot,a);n=rotZ(n,a);
        }else if(aTag==95.){
          p.x+=.194*cos(.43*uTime+p.z);
          p.y+=.254*sin(.36*uTime+p.z*7.1);
        }
      }` : ''}
      ${detailed && scene==='glowgrove' ? `
      if(!uOrnament && aTag>=64.){
        if(pid==50){
          float squeeze=sin(3.14159*clamp(uBurst/.68,0.,1.));
          p.y*=1.-.178*squeeze;
          p.xz+=(p.xz-vec2(2.244,1.33))*.121*squeeze;
        }else if(aTag==91.||aTag==92.||aTag==98.||aTag==100.){
          vec3 anchor=aPivot;
          float f=dot(anchor,vec3(2.23,1.71,3.81));
          if(aTag==91.){
            anchor+=vec3((.19+.2*uMyco.w)*sin(.497*uTime+f),.261*cos(.68*uTime+f),.254*sin(.538*uTime-f));
          }else if(aTag==98.){
            float i=round((anchor.x-2.244)/.057),v=(uBurst-i*.018)/2.04;
            if(v<=0.||v>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
            anchor=vec3(2.244,2.04,1.33)+vec3(cos(i*2.4)*1.62,2.4+.63*cos(i),sin(i*2.4)*1.62)*v;
          }
          p=anchor+transpose(mat3(uV))*vec3((p-aPivot).xy,0.);
        }else if(aTag==93.){
          float t=fract(uTime*.43);
          if(t>.51||uMyco.y<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
          p.y-=6.19*t*t;
        }else if(aTag>=80.&&aTag<=85.){
          float k=aTile.x+16.*aTile.y;
          if(k!=255. && k!=224.){
            float a=k*.024543693;
            if(dot(normalize(uCamera.xz-vec2(0.,-1.6)),vec2(sin(a),cos(a)))>.625){
              gl_Position=vec4(2.,2.,2.,1.);return;
            }
          }
        }else if(aTag==78.)p.xz*=1.+1.8*smoothstep(26.,29.,max(abs(p.x),abs(p.z)));
      }` : ''}
      ${detailed && scene==='aurora' ? `
      if(!uOrnament && aTag>=64.){
        if(aTag==87.){
          vec4 tr=uTracks[pid-60];
          if(tr.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
          p=vec3(tr.x+p.x,tr.z,tr.y+p.y+1.);
          n=vec3(0.,1.,0.);
        }else if(pid==50||pid==51){
          vec3 pivot=vec3(pid==50?-4.23:-3.673,2.371,3.136);
          float theta=(sin(uTime*6.3)*uBoreal.y+.042*uBoreal.x*sin(uTime*1.81))*(pid==50?.21:-.16);
          p=pivot+rotZ(p-pivot,theta);n=rotZ(n,theta);
        }else if(aTag==72.||aTag==74.||aTag==96.){
          float az=(aTile.x+aTile.y*16.)*.024543693;
          if(dot(normalize(uCamera.xz-vec2(0.,-1.6)),vec2(sin(az),cos(az)))>.625){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
        }else if(aTag>=88.&&aTag<=90.)p.xz*=1.42+(aTag-88.)*.33;
        else if(aTag==78.)p.xz*=1.+1.49*smoothstep(27.,30.,max(abs(p.x),abs(p.z)));
      }` : ''}
      ${detailed && scene==='watermill' ? `
      if(!uOrnament && aTag>=64.){
        if(pid==50){
          vec3 axle=vec3(1.12,2.03,-1.35);
          p=axle+rotZ(p-axle,-uMill.x);n=rotZ(n,-uMill.x);
        }else if(pid==52){
          vec3 axle=vec3(4.909,1.657,2.455);
          p=axle+rotZ(p-axle,uMill.z*7.34);n=rotZ(n,uMill.z*7.34);
        }else if(pid==51)p.y+=uMill.z*.846;
        else if(aTag==71.||aTag==72.||aTag==74.||aTag==86.||aTag==87.||aTag==96.){
          // Cut away only complete trees on the camera side, leaving branches fixed in world space.
          float az=(aTile.x+aTile.y*16.)*.024543693;
          vec2 dir=normalize(uCamera.xz-vec2(0.,-1.6));
          vec2 axis=vec2(sin(az),cos(az));
          float facing=dot(dir,axis);
          if(facing>.625){gl_Position=vec4(2.,2.,2.,1.);return;}
        }else if(aTag>=93. && aTag<=95.){
          p.xz*=1.32+(aTag-93.)*.24;
        }else if(aTag==78.||aTag==76.){
          p.x*=1.+2.6*smoothstep(28.,31.,abs(p.x));
          p.z*=1.+2.6*smoothstep(25.,30.,abs(p.z));
        }else if(aTag==91.){
          float seed=fract(aPivot.x*17.37);
          float t=fract(uMill.y*1.63+seed);
          p.x-=t*.89;p.y+=3.86*t*(1.-t)*(.176+.462*seed)*uMill.w;
          p.z+=t*(seed-.5)*1.53;
        }else if(aTag==92.){
          float y=p.y+1.51*(aLocalUv.y-.5);
          float age=fract((y-8.696)/2.94+uTime*.226);
          p.y+=8.648-y+age*3.47;
          p.x+=age*(1.36+.381*sin(3.2*age+uTime));
        }
      }` : ''}
      ${detailed && scene==='weatherstation' ? `
      if(!uOrnament && aTag>=64.){
        if(pid==50){
          vec3 pivot=vec3(7.127,8.92,-4.271);
          p=pivot+rotY(p-pivot,uMet.x);n=rotY(n,uMet.x);
        }else if(pid>=51 && pid<=53){
          vec3 pivot=pid==51?vec3(8.5,8.471,-4.271):vec3(1.039,6.36,-3.71);
          float wind=uMet.y, phase=uTime*(1.79+wind*1.54);
          float yaw=(.107*sin(.44*uTime)+.069*cos(.87*uTime))*wind;
          if(pid==53){
            float t=clamp((p.x-1.559)/3.12,0.,1.);
            float sag=(1.-wind)*t;
            float wave=phase-t*6.4;
            p.x-=sag*t*1.659;
            p.y-=t*t*(2.71-2.36*wind);
            p.y+=wind*t*(.163*sin(wave)+.071*cos(wave*1.71));
            p.z+=wind*t*.265*cos(wave*.79);
            n=rotZ(n,-sag*1.28+.202*wind*cos(wave));
          }
          p=pivot+rotY(p-pivot,yaw);n=rotY(n,yaw);
        }
      }` : ''}
      ${detailed && scene==='projection' ? `
      if(!uOrnament && aTag>=64.){
        if(aTile.y==13.){
          int wall=int(aTile.x);
          vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
          bool overhead=uCamera.y>9.33;
          if((wall==0 && (uCamera.z< -8.33 || (overhead && view.y<-.3)))||
             (wall==1 && (uCamera.x< -12.99 || (overhead && view.x<-.3)))||
             (wall==2 && (uCamera.z>10.48 || (overhead && view.y>.3)))||
             (wall==3 && (uCamera.x>12.99 || (overhead && view.x>.3)))||
             (wall==4 && overhead)){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
        }
        if(aTag==78.)p.xz*=2.5;
        if(pid==50||pid==51){
          // Same optical frame and reel bearings as scenery/projection.py.
          vec3 origin=vec3(2.1,3.67,3.),axis=normalize(vec3(-3.2,4.88,-8.)-origin);
          vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
          mat3 basis=mat3(axis,cross(side,axis),side);
          vec3 pivot=origin+basis*(pid==50?vec3(-1.32,1.894,-.06):vec3(-3.602,1.81,-.06));
          float angle=uCinema.x*(pid==50?-1.31:1.98);
          p=pivot+basis*rotZ(transpose(basis)*(p-pivot),angle);
          n=basis*rotZ(transpose(basis)*n,angle);
        }else if(pid==52){
          vec3 pivot=vec3(8.23,8.01,-8.68);
          p=pivot+rotZ(p-pivot,uHouse.y);n=rotZ(n,uHouse.y);
        }
      }` : ''}
      ${detailed && scene==='printshop' ? `
      if(uOrnament && uCamera.z< -8.5 && p.z< -6.5 && p.y>5.){
        gl_Position=vec4(2.,2.,2.,1.);return;
      }
      if(!uOrnament && aTag>=64.){
        if(aTile.y==11.)p*=16.;
        if(aTile.y==13.||aTile.y==11.){
          int wall=int(aTile.x);
          vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
          bool overhead=uCamera.y>9.08;
          if((wall==0 && (uCamera.z< -8.5 || (overhead && view.y<-.3)))||
             (wall==1 && (uCamera.x< -13.35 || (overhead && view.x<-.3)))||
             (wall==2 && (uCamera.z>10.85 || (overhead && view.y>.3)))||
             (wall==3 && (uCamera.x>13.35 || (overhead && view.x>.3)))||
             (wall==4 && overhead)){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
        }
        if(aTag==78.){
          if(uCamera.z>10.85 && p.z>10.)p.z+=42.;
          if(uCamera.z< -8.5 && p.z< -8.)p.z-=42.;
          if(uCamera.x>13.35 && p.x>13.)p.x+=42.;
          if(uCamera.x< -13.35 && p.x< -13.)p.x-=42.;
        }
        if(pid>=50 && pid<=53){
          vec3 pivot=pid==50?vec3(7.569,2.656,-.851):vec3(.09,pid==53?5.83:6.82,-8.1);
          float a=pid==50?-uPress.x:pid==51?-uClockHour*.52359878:pid==52?-fract(uClockHour)*6.2831853:.22*sin(uPress.y);
          p=pivot+rotZ(p-pivot,a);n=rotZ(n,a);
        }else if(pid>=54 && pid<=58){
          float wav=sin(1.43*uTime+aPart*1.676+p.x*.724);
          p.z+=aLocalUv.y*aLocalUv.y*.22*wav;
          n.y+=aLocalUv.y*.19*wav;
        }else if(pid==59){
          p.x-=1.347*uPress.w;p.z-=.15*uPress.w;
          p.y+=sin(3.14159*uPress.w)*.576+.222*uPress.w;
        }else if(pid==60){
          p.y-=.491*uPress.z;
        }
      }` : ''}
      ${detailed && scene==='deep' ? `
      if(!uOrnament && aTag>=64.){
        vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
        float t=uAbyss.x;
        if(aTile.y<8.){
          float a=(aTile.x+16.*aTile.y)*.09817477;
          float nearSide=dot(view,vec2(sin(a),-cos(a)));
          // Remove entire near-side bays, never single faces of the ironwork.
          bool roof=aTile.y>=4.;
          if(roof ? uV[1][2]>.324 : nearSide>.159){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
        }
        if(pid==60||pid==61){
          vec3 pivot=pid==60?vec3(-9.873,1.421,-2.374):vec3(1.113*round(p.x/1.113),9.613,-10.841);
          float angle=pid==60?uDive.x:uDive.y;
          p=pivot+rotZ(p-pivot,angle);n=rotZ(n,angle);
        }else if(pid==62){
          if(uDive.z<0.||uDive.z>=11.5){gl_Position=vec4(2.,2.,2.,1.);return;}
          float f=uDive.z/11.5;
          p+=vec3(mix(-25.,25.,f),6.34-.912*sin(f*3.14159)-.331*sin(f*12.566),-14.47);
        }else if(pid>=70 && pid<80){
          float speed=pid>=76?.095:.049+.009*mod(aPart,3.);
          float a=t*speed*(mod(aPart,2.)<.5?-1.:1.);
          float phase=t*4.36+p.y*.43+p.x*.42+p.z*.241;
          float tail=smoothstep(-.12,.631,-aLocalUv.x);
          p.xz+=normalize(p.xz)*(.159*tail*sin(phase+aLocalUv.x*4.)+.057*sin(phase));
          p.y+=.225*sin(.937*t+p.x*.219)+.082*cos(.797*t+p.z);
          p=rotY(p,a);n=rotY(n,a);
        }else if(pid==80||pid==81){
          float a=t*(pid==80?.053:.046);
          float wing=aLocalUv.y;
          float phase=t*1.452-abs(wing)*.721+.291*aLocalUv.x+.423;
          p.y+=.261*sin(t*.93)+wing*.547+.107*wing*wing*sin(phase);
          p.xz*=1.+.004*wing*wing*cos(phase);
          n.z-=n.y*(.546+.185*wing*sin(phase));
          p=rotY(p,a);n=rotY(n,a);
        }else if(pid>=90 && pid<100){
          float phase=t*1.74+1.872*(aPart-90.);
          float h=aLocalUv.y;
          float wave=.5+.5*sin(phase);
          p.y+=.533*sin(.698*t+aPart*1.6)+.094*wave+h*.092*wave;
          p.x+=.127*aLocalUv.x*sin(phase)+.112*min(0.,h)*sin(phase+h*3.7);
          p=rotY(p,.045*sin(phase*.341));
        }else if(pid>=100){
          float k=aPart-100.;
          if(pid>=105 && uAbyss.z<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
          float rate=pid>=105?.869+k*.089:.065+.039*k;
          p.y+=mod(aPivot.y+1.+t*rate,12.)-1.-aPivot.y;
          if(pid<105)p.xz=aPivot.xz+vec2(view.y,-view.x)*(p.x-aPivot.x);
          p.x+=.186*sin(t*1.16+p.y*1.19+k);
          p.z+=.127*sin(.923*t+p.y*.775+k);
        }
        // Rotate the blades in their local housing before lifting the cutaway roof.
        if(aTile.y>=4. && aTile.y<8.)p.y+=max(0.,dot(p.xz,view))*.32;
        if(aTag==78. && length(p.xz)>21.)p.xz*=2.5;
      }` : ''}
      ${detailed && scene==='nightferry' ? `
      if(!uOrnament && aTag>=64.){
        if(aTile.y==11.)p*=16.;
        if(aTag==76.){
          if(uPondPass){gl_Position=vec4(2.,2.,2.,1.);return;}
          float phase=uTime*uHarbor.x;
          float fade=1.-smoothstep(10.,30.,max(abs(p.x),abs(p.z)));
          p.y=-.376+fade*(.022*sin(dot(p.xz,vec2(.81,1.04))+1.19*phase)
                       +.012*sin(dot(p.xz,vec2(-.67,1.63))-1.84*phase));
        }
        if(aTag==89. || (aTag==78. && p.z>26.)){
          float f=(p.z-16.92)/10.38;
          p.z=16.92+17.23*f;p.y+=.754*f;
        }
        float t=uTime*uHarbor.x;
        float bob=.039*sin(1.63*t)+.016*sin(2.33*t);
        if(pid==50){
          if(uVessel.w<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
          if(aTag==88.)p.z+=(p.x+1.8)*(.128*sin(t*3.2-p.x*7.)+.054*sin(6.2*t-p.y*9.));
          float roll=.007*sin(t*1.21);
          p=rotZ(p,roll);n=rotZ(n,roll);
          p+=vec3(uVessel.x,bob,uVessel.y);
        }else if(pid==51){
          float roll=.063*sin(2.16*t);
          p=rotZ(p,roll)+vec3(-1.55,.075*sin(1.9*t),-3.373);n=rotZ(n,roll);
        }else if(pid==52){
          float a=mix(.531,bob/3.,max(0.,uVessel.w));
          mat2 tilt=mat2(cos(a),sin(a),-sin(a),cos(a));
          p.yz=tilt*(p.yz-vec2(.15,-1.267))+vec2(.15,-1.267);
          n.yz=tilt*n.yz;
        }
      }` : ''}
      ${detailed && scene==='hotspring' ? `
      if(!uOrnament && aTag>=64.){
        if(pid>=100){
          float angle=(aPart-100.)*.024543693;
          vec2 view=normalize(vec2(uV[0][2],uV[2][2]));
          vec2 radial=vec2(sin(angle),cos(angle));
          float facing=dot(view,radial);
          vec2 right=vec2(view.y,-view.x);
          float edge=max(0.,facing-.534);
          // Ease entire trees past the lens before culling them on orbit.
          p.xz+=right*sign(dot(right,radial))*edge*edge*328.;
          if(facing>.795){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
        }
        if(aTag==84.){
          p.z+=aLocalUv.y*aLocalUv.y*(.076+.106*sin(2.03*uTime+3.77*p.x));
        }else if(aTag==92.||aTag==93.){
          if(uBath.x<.5){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          if(aTag==92.){
            p.z+=.014*sin(aLocalUv.x*37.-11.*uTime)*aLocalUv.x;
          }else{
            float phase=fract(uTime*1.86+aLocalUv.x);
            p.y+=.966*phase*(1.-phase);
            p.xz+=vec2(.119,.044)*phase;
          }
        }else if(aTag==94.){
          p.xz=aPivot.xz+(aPos.x-aPivot.x)*normalize(vec2(uV[0][0],uV[2][0]));
        }else if(pid==42){
          vec3 pivot=vec3(-.768,.032,1.27);
          float roll=.027*sin(1.628*uTime);
          float yaw=.123*sin(.419*uTime);
          p=pivot+rotY(rotZ(p-pivot,roll),yaw);
          n=rotY(rotZ(n,roll),yaw);
          p+=vec3(.397*sin(.317*uTime),.017*sin(1.36*uTime),.263*cos(.417*uTime));
        }else if(aTag==97.){
          p.xz+=vec2(.137*cos(.291*uTime+aLocalUv.x),.126*sin(.376*uTime));
        }
      }` : ''}
      ${detailed && scene==='desert' ? `
      if(!uOrnament && aTag>=64.){
        float time=max(0.,uCaravan.x);
        float gust=uCaravan.x<0. ? 0. : .76+.24*sin(time*1.47);
        if(aTag>=88.&&aTag<=90.){
          float u=clamp((p.x+10.29)/10.74,0.,1.);
          float v=clamp((p.z+3.236)/6.342,0.,1.);
          float lip=aTag==89.?aLocalUv.y:(aTag==90.?1.:0.);
          float wave=sin(14.4*u+v*3.8-time*4.14)+.34*sin(31.*u-7.6*time+v*4.);
          // Pin the four supports. The valance shares the exact seam motion
          // of the main sail and its tassels share the lower hem motion.
          float weight=sin(3.141593*u)*(.35+.65*v)*gust*uCaravan.y;
          p.y+=wave*weight*.227;
          p.z+=weight*(.122*wave+.249*lip*sin(17.*u-5.38*time));
          p.x+=weight*lip*.157*(1.+.39*wave);
          n=normalize(n+vec3(-.31*cos(14.4*u+v*3.8-time*4.14),0.,-.12*wave)*weight);
        }else if(aTag==91.){
          float wave=sin(time*2.18-p.x*.7+p.z*.32);
          p.x+=aLocalUv.x*aLocalUv.x*gust*(.31+wave*.19);
          p.y+=aLocalUv.x*gust*(.129*wave+.047*sin(time*5.6+p.z*2.));
        }else if(aTag==92.){
          vec3 pin=vec3(-.543,3.021,3.106);
          float swing=uCaravan.z*gust*(.151+.21*sin(4.36*time));
          p=pin+rotZ(p-pin,swing); n=rotZ(n,swing);
        }else if(aTag==93.||aTag==94.){
          float x=mod(8.6+3.52*time-.491*sin(1.47*time),43.)-18.;
          float z=5.447+3.11*smoothstep(-.51,4.33,x)+.208*sin(x*1.15);
          float hop=.266*abs(sin(1.88*x))*gust;
          float scale=1.-smoothstep(13.82,17.67,abs(x));
          if(uCaravan.x<0.||scale<.001){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          if(aTag==93.){
            float spin=-x/.512;
            p=rotZ(rotY(p,.44*sin(x*.83)),spin)*scale;
            n=rotZ(rotY(n,.44*sin(x*.83)),spin);
            p+=vec3(x,(.503+hop)*scale,z);
          }else{
            p=vec3(x,.014,z)+p*scale*(.83+hop);
          }
        }else if(aTag==95.){
          float phase=fract(uTime/3.3);
          if(uCaravan.w<.5||phase<.45||phase>.74){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          p.y-=.58*pow((phase-.45)/.29,2.);
        }
      }` : ''}
      ${detailed && scene==='greenhouse' ? `
      if(!uOrnament && aTag>=64.){
        // Open just the glass and frame on the camera side. The opposite
        // gable and both roof pitches remain visible from the aisle.
        float bay=aTile.x;
        bool cut=(bay==1. && uCamera.x< -11.41)||(bay==2. && uCamera.x>11.41)
              ||(bay==3. && uCamera.z< -9.85)||(bay==4. && uCamera.z>10.65);
        if(bay==5.||bay==6.){
          float slope=(bay==5.?-1.:1.)*.33189655;
          cut=uCamera.y+slope*uCamera.x>10.48;
        }
        if(cut){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        if(pid==40){
          float spin=-uTime*4.2*uFanOn;
          p=aPivot+rotZ(aPos-aPivot,spin);
          n=rotZ(aNrm,spin);
        }
      }` : ''}
      ${scene==='bamboo' ? `
      // Continue the forest floor beyond the near edge at wide orthographic angles.
      if(aTag==84.)p.xz*=2.7;
      if(aTag==78.||aTag==79.||aTag==82.||aTag==91.){
        // Open only the camera side of the grove. All vertices of a plant
        // carry the same azimuth so a twig cannot survive without its culm.
        float az=(aTile.x+aTile.y*16.)*.024543693;
        vec2 view=vec2(uV[0][2],uV[2][2]);
        float alignment=dot(view,vec2(sin(az),cos(az)))/max(.31,length(view));
        // Ease complete foreground plants past the frame edge. Screen-door
        // fading across the trunk leaves conspicuous flecks at rest.
        if(alignment>=.729){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec2 right=normalize(vec2(view.y,-view.x));
        float side=sign(dot(right,vec2(sin(az),cos(az))));
        float edge=max(0.,alignment-.48);
        p.xz+=right*side*(edge*edge*352.);
        // Use the same continuous displacement on culms, branches and foliage.
        p.x+=.108*sin(uTime*.726+p.x*.245+p.z*.314)*smoothstep(2.3,13.,p.y);
      }` : ''}
      vec4 vp = uV * vec4(p, 1.0);
      vWPos = p;
      vFabricPos = aPos;
      ${detailed ? `vPaint=aPivot;
      if(pid==35||pid==36)vPaint=vec3(floor(aPivot.y/32.)/31.,mod(aPivot.y,32.)/31.,aPivot.z);` : ''}
      ${detailed && scene==='aurora' ? 'if(!uOrnament && aTag==87.)vPaint.x=uTracks[pid-60].w;' : ''}
      vWNrm = normalize(n);
      vVNrm = normalize(mat3(uV) * n);
      vLocalUv = aLocalUv;
      vTag = aTag;
      vViewZ = -vp.z;
      vAO = aAO;
      gl_Position = uVP * vec4(p, 1.0);
      ${detailed && landscapeMaps.has(scene) ? `
      if(!uOrnament && aTile.y==11. && aTag==119.)gl_Position=vec4((aLocalUv-.5)*vec2(2.,-2.),.99999,1.);` : ''}
      ${detailed && (scene==='watermill'||scene==='aurora'||scene==='glowgrove'||scene==='clocktower'||scene==='glasshall'||scene==='kiteroof'||scene==='nightferry') ? `
      if(!uOrnament && aTag==79.)gl_Position=vec4((aLocalUv-.5)*vec2(2.,-2.),.99999,1.);` : ''}
      ${detailed && scene==='karst' ? `
      if(!uOrnament && aTag==94.)gl_Position=vec4((aLocalUv-.5)*vec2(2.,-2.),.99999,1.);` : ''}
      ${detailed && (scene==='printshop'||scene==='projection') ? `
      if(!uOrnament && aTag==101.)gl_Position=vec4((aLocalUv-.5)*vec2(2.,-2.),.99999,1.);` : ''}
    }`;

    const FS_HELPER_BY_SCENE = {
      projection: `
    // 胶片里的落日海岬。使用银幕坐标，视角切换时画面始终贴在幕布上。
    vec3 coastFilm(vec2 p) {
      float x=p.x,y=p.y;
      float sun=length((p-vec2(.34,.52))*vec2(1.9,1.));
      vec3 c=mix(vec3(1.,.71,.44),vec3(.225,.265,.52),smoothstep(.45,1.,y));
      c+=vec3(.32,.18,.07)*exp(-sun*5.);
      c=mix(c,vec3(1.,.95,.71),1.-smoothstep(.086,.091,sun));
      if(y<.394+.088*cos(x*9.)+.015*sin(x*36.)) c=vec3(.41,.35,.475);
      if(y<.33) {
        float wave=sin(y*170.+sin(x*23.+uTime*.54)+sin(y*89.));
        c=mix(vec3(.075,.206,.292),vec3(.38,.59,.63),y*3.)+.043*wave;
        c+=vec3(.68,.4,.16)*smoothstep(.36,.91,wave)*exp(-abs(x-.34)*14.);
      }
      float dx=abs(x-.764);
      if(dx<.027-(y-.35)*.033 && y>.33 && y<.683)
        c=mod(floor(y*15.),2.)<1.?vec3(.83,.27,.19):vec3(.96,.89,.71);
      if(dx<.033 && y>.657 && y<.674 || y>.73 && y<.795-dx*2.) c=vec3(.18,.142,.21);
      if(dx<.02 && y>.674 && y<.73)c=vec3(1.,.93,.62);
      c+=vec3(.43,.26,.04)*exp(-28.*length(p-vec2(.764,.702)));
      if(y<.395-.47*(.76-x)+.035*sin(14.*x)+.016*sin(46.*x)-max(0.,.62-x)*1.25) c=vec3(.117,.131,.205);
      if(y<.46-x*1.34+.022*sin(38.*x))c=vec3(.14,.185,.241);
      return c*(1.-.55*dot(p-.5,p-.5))*(.985+.015*sin(uTime*8.));
    }`,
      glasshall: `
    float lancet(float x) {
      return .62+.38*sqrt(max(0.,1.-.55*abs(x)-.45*x*x));
    }
    // 彩窗与地面投影共用花瓣、菱格和铅条。
    vec3 rosePane(vec2 p,bool side) {
      float x=abs(p.x),y=p.y;
      vec2 q=vec2(p.x,(y-.574)*2.38);
      float r=length(q), a=atan(q.y,q.x+.00001);
      float petal=.52+.137*cos(8.*a);
      vec2 lattice=vec2(p.x+y*2.48,p.x-y*2.48)*1.95;
      vec2 grid=abs(fract(lattice)-.5);
      float lead=(.5-max(grid.x,grid.y))*.5;
      vec3 gold=vec3(.97,.69,.274),teal=vec3(.17,.684,.708),rose=vec3(.81,.312,.472);
      vec3 c=mix(vec3(.208,.29,.598),teal,.53+.45*sin(dot(floor(lattice),vec2(21.,7.))));
      if(r<petal) {
        lead=min(abs(r-.224),r*abs(sin(a*4.+1.571))*.25);
        c=mix(side?teal:rose,side?vec3(.34,.225,.592):gold,.52+.42*sin(a*4.));
        if(r<.224) { c=r<.145?gold:rose; lead=min(abs(r-.145),abs(r-.224)); }
      }
      lead=min(lead,abs(r-petal));
      if(!side && y<.305 && x<.66) {
        float curve=y-.236-.07*sin(x*4.66);
        if(curve<0. && curve>-.147) {
          c=mix(gold,vec3(1.,.88,.645),x);
          lead=min(min(-curve,curve+.147),min(x,.66-x));
        }
      }
      float rim=min(1.-x,min(y,lancet(x)-y)*1.87);
      if(rim<.124) {
        c=mod(floor((y*2.45+x)*5.),2.)<1.?gold:vec3(.45,.241,.497);
        lead=min(rim,abs(rim-.124));
      }
      return mix(vec3(.075,.075,.149),c,smoothstep(.008,.028,lead));
    }`,
      aurora: `
    vec4 polarVeil(vec2 p) {
      float t=uTime*.157;
      float x=p.x+.028*sin(t+p.y*2.1);
      float base=.28+.104*sin(8.*x+t)+.047*sin(17.*x-t*.56);
      float h=p.y-base;
      float fold=x+.026*sin(x*21.+t)+.021*h;
      float streak=.71+.175*sin(183.*fold+t)+.113*cos(357.*fold-t);
      float edge=smoothstep(0.,.14,min(p.x,1.-p.x))*(1.-smoothstep(.78,1.,p.y));
      float light=smoothstep(-.055,.037,h)*exp(-max(h,0.)*5.)*streak;
      light+=.16*exp(-8.*abs(h-.23+.12*sin(x*11.+t)));
      vec3 color=mix(vec3(.152,.96,.731),vec3(.46,.34,.92),smoothstep(.055,.398,h));
      return vec4(color,min(.72,light*edge*1.04));
    }`,
    };

    const FESTIVAL_SURFACES = `
      // 发光小件与水面的材质编号分开，避免南瓜眼睛、灯芯等跟着水波滚动。
      if(tId>=54 && tId<=57) {
        vec3 glow=tId==54 ? vec3(1.,.28,.14) : tId==55 ? vec3(1.,.78,.32) :
          tId==56 ? vec3(1.,.41,.79) : vec3(.37,.93,1.);
        outColor=vec4(glow*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }
      if(tId>=46 && tId<=53) {
        vec3 silk;
        if(tId<=49) {
          vec3 dye=tId==46 ? vec3(.897,.082,.061) : tId==47 ? vec3(1.,.621,.173) :
                   tId==48 ? vec3(.926,.289,.507) : vec3(.158,.74,.756);
          float side=sin(3.14159*vLocalUv.x);
          float belly=sin(3.14159*vLocalUv.y);
          float rib=smoothstep(.0,.312,side);
          float core=belly*(.71+.29*side);
          silk=dye*(.61+.21*rib+.17*core+.084*N.y)+vec3(1.,.58,.235)*core*(.166+.495*uWinGlow);
          if(tId!=46) silk+=vec3(.09,.123,.121)*core;
        } else {
          silk=tId==50 ? vec3(.912,.224,.153) : tId==51 ? vec3(1.,.818,.437) :
               tId==52 ? vec3(.203,.787,.835) : vec3(.176,.346,.642);
          silk*= (.84+.16*N.x+.105*N.y)*(1.-.21*uWinGlow);
          if(tId==50) silk+=vec3(.266,.127,.055)*uWinGlow;
        }
        outColor=vec4(silk*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }`;
    const FS_PRE_BY_SCENE = {
      aurora: `
      if(tId==26) {
        outColor=polarVeil(vLocalUv);
        outMeta=vec4(0.);
        return;
      }`,
      projection: `
      if(tId==41) {
        vec3 art=coastFilm((vWPos.xy-vec2(-3.4,4.7))/vec2(10.9,5.75)+.5);
        outColor=vec4(art*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }`,
      glasshall: `
      if(tId==42) {
        bool side=abs(vWPos.x)>4.;
        vec2 p=vec2(side?(abs(vWPos.x)-7.6)/2.3:vWPos.x/3.1,(vWPos.y-1.56)/(side?6.38:7.05));
        if(p.y>lancet(p.x))discard;
        vec3 art=rosePane(p,side);
        outColor=vec4(art*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }`,
      greenhouse: `
      if (tId==26) {
        outMeta=vec4(0.);
        float x=abs(N.x)>.5?vWPos.z:vWPos.x;
        float line=fract(x*.143-vWPos.y*.092);
        float glint=(1.-smoothstep(.02,.079,abs(line-.5)))+.48*(1.-smoothstep(.0,.017,abs(line-.615)));
        vec3 glass=mix(vec3(.318,.578,.613),vec3(.136,.213,.32),uWinGlow);
        outColor=vec4(glass+glint*.28,.265+.133*glint);
        return;
      }`,
      hotspring: `
      if (tId==27) {
        outMeta=vec4(0.);
        vec2 uv=vLocalUv;
        float t=uTime*.63+vFabricPos.z;
        float drift=sin(t+uv.y*4.)*.077+sin(uv.y*8.-t*1.7)*.036;
        float plume=1.-smoothstep(.015,.26+.17*uv.y,abs(uv.x-.5-drift));
        float mist=plume*smoothstep(.0,.17,uv.y)*(1.-smoothstep(.18,.98,uv.y));
        mist*=.75+.25*sin(uv.y*10.-t*2.3+uv.x*4.);
        outColor=vec4(mix(vec3(.865,.955,.959),vec3(.534,.662,.763),uWinGlow),mist*.48);
        return;
      }`,
      deep: `
      if (tId==26) {
        outMeta=vec4(0.);
        float x=abs(N.x)>.5?vWPos.z:vWPos.x;
        float line=fract(x*.143-vWPos.y*.092);
        float glint=(1.-smoothstep(.02,.079,abs(line-.5)))+.48*(1.-smoothstep(.0,.017,abs(line-.615)));
        float ray=.5+.5*sin(x*2.65-vWPos.y*1.42+sin(x*.78+uTime*.35));
        outColor=vec4(vec3(.044,.438,.557)+.18*glint,.091+.163*vLocalUv.y*ray);
        return;
      }
      if (tId==36) {
        float x=vWPos.x+vWPos.z;
        float ray=sin(x*1.88-.63*vWPos.y+.25*uTime)+cos(x*.92-.38*vWPos.y);
        vec2 cell=vec2(x,vWPos.y-.102*uTime)*3.75;
        float seed=fract(sin(dot(floor(cell),vec2(71.7,178.4)))*43758.54);
        float mote=step(.915,seed)*(1.-smoothstep(.035,.14,length(fract(cell)-.5)));
        vec3 c=mix(vec3(.022,.066,.121),vec3(.056,.324,.416),smoothstep(1.,8.1,vWPos.y));
        outColor=vec4((c*(.96+.088*ray)+.26*mote)*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }
      if (tId==32 || tId==33 || tId==34) {
        vec3 c;
        if(tId==32) {
          float rim=pow(1.-abs(normalize(vVNrm).z),2.);
          c=mix(vec3(.321,.228,.554),vec3(.43,.881,1.),.29+.38*N.y+.42*rim);
          c+=.113*sin(uTime*1.44+vWPos.x+vWPos.y*4.);
        } else if (tId==33) {
          c=mix(vec3(.314,.632,.706),vec3(.106,.273,.396),.46+.44*N.y);
        } else {
          vec2 uv=fract(vLocalUv);
          vec2 p=(uv-.5)*vec2(1.88,1.);
          float d=length(p), line=abs(fract(d*7.+.5)-.5);
          float ray=fract(atan(p.y,p.x)/6.2832-uTime*.107);
          c=vec3(.034,.116,.141)+vec3(.048,.703,.594)*(1.-smoothstep(.42,.46,d))
            *(.35*(1.-smoothstep(.025,.099,line))+.74*pow(ray,8.));
          c+=vec3(.126,.791,.816)*(1.-smoothstep(.015,.046,length(p-vec2(.19,-.117))));
        }
        outColor=vec4(c*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }`,
      space: `
      if (tId == 20 || tId == 21) {
        float a = uTime*.022;
        vec3 p = vec3(N.x*cos(a)-N.z*sin(a),N.y,N.x*sin(a)+N.z*cos(a));
        float light = dot(N,normalize(vec3(-.89,.42,-.12)));
        float rim = 1.-clamp(normalize(vVNrm).z,0.,1.);
        vec3 col;
        if (tId == 20) {
          float coast = sin(p.x*5.5+p.z*3.1)*cos(4.5*p.y-1.2)
                      + .43*cos(p.z*9.7+p.x*4.3)*sin(8.9*p.y+2.)
                      + .18*sin(p.y*28.+p.z*17.)*cos(p.x*22.) + .075*sin(57.*p.x-48.*p.z);
          vec3 sea = mix(vec3(.032,.186,.456),vec3(.092,.578,.759),smoothstep(-.66,.25,coast));
          vec3 land = mix(vec3(.184,.474,.308),vec3(.732,.638,.393),smoothstep(.38,1.,coast));
          col = mix(sea,land,smoothstep(.184,.224,coast));
          float polar = smoothstep(.82,.965,abs(p.y)+.053*coast);
          float cloud = sin(18.*p.y+3.*sin(5.*p.x-3.*p.z)+uTime*.051)
                      + .68*cos(p.x*17.+p.z*11.+5.*p.y)+.34*sin(49.*p.x-31.*p.y+p.z*28.);
          col = mix(col,vec3(.919,.96,1.),max(polar,.85*smoothstep(.86,1.67,cloud)));
          col *= .15+.93*smoothstep(-.34,.69,light);
          col += vec3(.19,.57,.94)*pow(rim,2.45)*(.45+.69*smoothstep(-.3,.44,light));
        } else {
          float maria = sin(N.x*7.+N.z*2.)*cos(N.y*6.-1.)+.45*cos(N.y*13.+N.x*9.);
          col = mix(vec3(.818,.818,.85),vec3(.448,.478,.56),smoothstep(.027,.85,maria));
          vec2 uv = vec2(atan(N.x,N.z),asin(clamp(N.y,-1.,1.)))*4.2;
          vec2 cell = floor(uv);
          float seed = fract(sin(dot(cell,vec2(83.17,12.71)))*4273.56);
          float d = length(fract(uv)-.5+.31*(vec2(seed,fract(seed*5.))-.5));
          col *= .81+.19*smoothstep(.05,.22,d)+.13*(1.-smoothstep(.0,.062,abs(d-.22)));
          col *= .19+.91*smoothstep(-.4,.51,light);
        }
        outColor = vec4(clamp(col*uBright,0.,1.),1.);
        outMeta = vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }
      if (all(equal(vTile,vec2(10,9))) && tId==15 && vWPos.z>5.) {
        vec2 uv=fract(vLocalUv);
        vec3 screen=vec3(.038,.095,.17);
        vec2 grid=fract(uv*vec2(18.,6.));
        screen+=.035*step(min(grid.x,grid.y),.059);
        if (uv.x<.64) {
          float t=uv.x*18.+uTime*.93+sign(vWPos.x)*1.8;
          float wave=.51+.198*sin(t)*sin(t*1.57)+.096*sin(t*3.3);
          screen+=vec3(.15,.81,.81)*(1.-smoothstep(.022,.086,abs(uv.y-wave)));
        } else {
          float k=floor((uv.x-.64)*16.);
          float h=.49+.24*sin(k*2.68+uTime*1.16);
          if (fract((uv.x-.64)*16.)<.68 && uv.y<.87 && uv.y>h-.12)
            screen+=k==4.?vec3(.95,.67,.22):vec3(.17,.61,.83);
        }
        vec2 edge=min(uv,1.-uv);
        outColor=vec4(screen*smoothstep(.0,.058,min(edge.x,edge.y)),1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }`,
    };

    const FS_ALBEDO_BY_SCENE = {
      cabin: `
        if (all(equal(vTile, vec2(1,6))) && N.y > 0.5) {
          float plankIdx = floor(vWPos.x * 1.05);
          float pxFrac = fract(vWPos.x * 1.05);
          float seamX = smoothstep(0.0, 0.05, pxFrac) * smoothstep(0.0, 0.05, 1.0 - pxFrac);
          float jointOff = fract(sin(plankIdx * 12.9898) * 43758.5453) * 4.2;
          float pzFrac = fract((vWPos.z + jointOff) * 0.24);
          float seamZ = smoothstep(0.0, 0.018, pzFrac) * smoothstep(0.0, 0.018, 1.0 - pzFrac);
          float tone = 0.94 + 0.11 * fract(sin((plankIdx + floor((vWPos.z + jointOff) * 0.24) * 7.3) * 78.233) * 43758.5453);
          float grain = sin(pxFrac*27.0 + sin(vWPos.z*1.43 + plankIdx)*1.9) * .019;
          grain += .012*sin(pxFrac*60.0 + sin(vWPos.z*1.9+tone)*2.6);
          albedo = vec3(.49,.35,.253) * (tone + grain) * mix(.73, 1.0, seamX * seamZ);
        } else if (all(equal(vTile, vec2(0,6))) && abs(N.y) < 0.5) {
          float row = floor(vWPos.y * 1.45);
          float ry = fract(vWPos.y * 1.45);
          float bevel = mix(0.84, 1.05, smoothstep(0.0, 0.22, ry)) * mix(0.88, 1.0, smoothstep(0.0, 0.14, 1.0 - ry));
          float tone = 0.95 + 0.09 * fract(sin(row * 91.7 + 3.1) * 43758.5453);
          float span = vWPos.x + vWPos.z;
          float grain = sin(ry*21.0 + span*.68 + sin(span*1.7+row)*1.33) * .023;
          float knot = length(vec2(mod(span+row*3.4,8.5)-4.25,(ry-.54)*1.86));
          grain += .065*cos(knot*34.)*(1.-smoothstep(.06,.46,knot));
          albedo = vec3(.535,.366,.255) * (tone + grain) * bevel;
        } else if (all(equal(vTile, vec2(8,0))) && vWPos.x>4.7 && vWPos.y<3.0) {
          albedo = vec3(.084,.064,.058) + vec3(.14,.04,.01)*max(0.,1.5-vWPos.y)*uFireStr;
        } else if (all(equal(vTile, vec2(3,6)))) {
          vec2 p = abs(vWPos.xz - vec2(-.10,2.80));
          float edge = min(3.74-p.x,4.14-p.y);
          float diamond = abs(fract((p.x+.48)*1.04)-.5)+abs(fract((p.y+.48)*1.04)-.5);
          float yarn = .024*sin(vWPos.z*65.)+.012*sin(vWPos.x*52.);
          albedo = vec3(.715,.594,.443) * (.97 + yarn + .055*smoothstep(.425,.49,diamond));
          if (edge<.12 || (edge>.59 && edge<.65)) albedo *= vec3(.71,.56,.49);
        } else if (all(equal(vTile, vec2(4,6)))) {
          vec2 p = abs(vWPos.xz - vec2(-.10,2.80));
          float edge = min(4.4-p.x,4.8-p.y);
          float stitch = fract((p.x+p.y)*3.7);
          float braid = 1.-smoothstep(.024,.065,abs(edge-.33+.16*abs(2.*stitch-1.)));
          albedo = mix(vec3(.435,.123,.112),vec3(.79,.546,.337),braid*.81);
          if (edge<.088 || abs(edge-.55)<.035) albedo *= .64;
        } else if (all(equal(vTile, vec2(7,6)))) {
          float row = floor(vWPos.y * 2.15 + 0.05);
          float horiz = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float col = floor(horiz * 1.35 + mod(row, 2.0) * 0.5);
          float fx = fract(horiz * 1.35 + mod(row, 2.0) * 0.5);
          float fy = fract(vWPos.y * 2.15 + 0.05);
          float mortar = smoothstep(.0,.045,min(fx,1.-fx))*smoothstep(.0,.067,min(fy,1.-fy));
          float shade = 0.91 + 0.16 * fract(sin(col * 37.2 + row * 17.9) * 43758.5453);
          albedo = mix(vec3(.34,.356,.38),vec3(.49,.508,.54)*shade,mix(mortar,1.,abs(N.y)));
        } else if (all(equal(vTile, vec2(${farmTiles.mtnFar.join(',')})))) {
          albedo = vec3(.438,.567,.704);
        } else if (all(equal(vTile, vec2(10,5))) && vWPos.z < -12.2 && vWPos.y > 4.5) {
          albedo = vec3(.74,.84,.96);
        } else if (all(equal(vTile, vec2(10,5))) && N.y > 0.5 && (vWPos.z < -8.6 || vWPos.x > 11.75)) {
          float drift = sin(vWPos.x * 0.55 + vWPos.z * 0.45) * 0.032 + cos(vWPos.x * 1.15 - vWPos.z * 0.85) * 0.018;
          albedo = mix(vec3(0.87, 0.91, 0.96), vec3(0.97, 0.98, 1.0), clamp(0.62 + drift * 6.0, 0.0, 1.0));
        }`,
      garden: `
        if ((all(equal(vTile, vec2(0,7))) || all(equal(vTile, vec2(2,7)))) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float bx = 2.0 + sin(p.y * 0.26) * 0.68;
          if (p.x < bx) {
            vec2 q = floor(p * 8.0) / 8.0;
            float moss = sin(q.x * .62 + sin(q.y * .85)) * cos(q.y * .55 - q.x * .42);
            vec3 seed = fract(floor(q.xyx * vec3(5.,7.,5.)) * vec3(.1031,.1030,.0973));
            seed += dot(seed, seed.yzx + 33.33);
            float speck = fract((seed.x + seed.y) * seed.z);
            float shore = abs(length((p-vec2(-4.2,5.18))/vec2(3.85,3.05))-1.);
            float wet = 1.-smoothstep(.01,.21,shore+.048*moss);
            albedo = mix(vec3(.346,.444,.269),vec3(.183,.307,.216),wet)
              * (.97+.092*moss+.069*step(.93,speck)-.05*step(speck,.064));
            float underTree = 1.0 - smoothstep(2.4, 6.2, length(p - vec2(-7.8, -3.6)));
            if (underTree > 0.05 && speck > 0.962) albedo = mix(albedo, vec3(0.98, 0.76, 0.84), underTree * 0.88);
          } else {
            float dLantern = length(p - vec2(3.78, 0.66));
            float ringWeight = 1.0 - smoothstep(1.3, 2.5, dLantern);
            float straightGroove = sin(p.y * 12.0 + sin(p.x * 0.35) * 0.4);
            float ringGroove = sin(dLantern * 14.0);
            float groove = mix(straightGroove, ringGroove, ringWeight);
            vec3 seed = fract(floor(p.xyx * 14.0) * vec3(.1031,.1030,.0973));
            seed += dot(seed, seed.yzx + 33.33);
            float grain = fract((seed.x + seed.y) * seed.z);
            albedo = vec3(.611,.582,.51) * (.97+.035*groove+.061*(grain-.5));
          }
        } else if (all(equal(vTile, vec2(3,7)))) {
          vec3 seed = fract(floor(vFabricPos*8.)*vec3(.1031,.1030,.0973));
          seed += dot(seed,seed.yzx+33.33);
          float petal = fract((seed.x+seed.y)*seed.z);
          float blush = sin(vFabricPos.x*2.1 + vFabricPos.y*1.9)*cos(vFabricPos.z*2.3-vFabricPos.y*1.4);
          float sun = max(0.,dot(N,normalize(uSunDir)));
          float tint = clamp(.45+.19*blush+.15*N.y+.26*(petal-.5),0.,1.);
          albedo = mix(vec3(.78,.325,.56),vec3(1.,.708,.838),tint);
          albedo = mix(albedo,vec3(1.,.855,.84),.72*step(.929,petal));
          albedo *= 1.24-.62*sun;
        } else if (all(equal(vTile, vec2(11,7)))) {
          float fleck = fract(sin(dot(floor(vWPos*14.),vec3(14.24,57.29,35.11)))*3427.67);
          albedo = vec3(.416,.439,.432)*(.89+.18*fleck);
        } else if (tId == 9 && vWPos.z < -10.8) {
          albedo = vec3(.289,.402,.356);
        } else if (tId == 3 && vWPos.y>3.) {
          albedo = mix(vec3(.203,.242,.299),vec3(.32,.365,.428),albedo.g);
        } else if ((tId == 17 || tId == 18) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float flow = tId == 18 ? uTime * 2.1 : uTime * 0.85;
          float rip = sin(p.x * 3.1 + p.y * 2.4 - flow) * 0.5 + cos(p.x * 1.9 - p.y * 3.3 + flow * 0.7) * 0.5;
          float glint = smoothstep(0.76, 0.96, rip);
          float bank = tId == 17 ? length((p-vec2(-4.2,5.18))/vec2(3.85,3.05)) : abs(p.x-2.-sin(p.y*.26)*.68)*1.46;
          float shallows = smoothstep(.49,1.08,bank+.035*rip);
          albedo = mix(vec3(.078,.248,.254),vec3(.216,.439,.402),shallows);
          float ripple = sin(30.*bank-flow*1.6+2.*rip);
          albedo += vec3(.068,.092,.109)*(.5+.5*rip+.72*glint+smoothstep(.92,.999,ripple)*.55);
        }`,
      study: `
        if (all(equal(vTile, vec2(1,6))) && N.y > 0.5) {
          float plankIdx = floor(vWPos.x * 1.15);
          float pxFrac = fract(vWPos.x * 1.15);
          float seamX = smoothstep(0.0, 0.055, pxFrac) * smoothstep(0.0, 0.055, 1.0 - pxFrac);
          float jointOff = fract(sin(plankIdx * 19.37 + 1.4) * 43758.5453) * 4.5;
          float pzFrac = fract((vWPos.z + jointOff) * 0.22);
          float seamZ = smoothstep(0.0, 0.016, pzFrac) * smoothstep(0.0, 0.016, 1.0 - pzFrac);
          float tone = 0.93 + 0.12 * fract(sin((plankIdx + floor((vWPos.z + jointOff) * 0.22) * 8.1) * 78.233) * 43758.5453);
          float grain = sin(pxFrac*26. + sin(vWPos.z*1.4+plankIdx)*1.66)*.021;
          albedo = vec3(.487,.353,.277) * (tone + grain) * mix(.75, 1.0, seamX * seamZ);
        } else if (all(equal(vTile, vec2(0,8)))) {
          float p = sin(vWPos.x * 1.3 + vWPos.z * 1.1) * cos(vWPos.y * 1.5) * 0.016;
          albedo = vec3(0.75, 0.74, 0.68) * (0.985 + p);
        } else if (all(equal(vTile, vec2(1,8))) && abs(N.y) < 0.5 && vWPos.y < 2.25) {
          float horiz = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(horiz * 0.86);
          float fy = clamp((vWPos.y - 0.26) / 1.82, 0.0, 1.0);
          float panel = smoothstep(0.08, 0.15, fx) * smoothstep(0.08, 0.15, 1.0 - fx)
                      * smoothstep(0.10, 0.18, fy) * smoothstep(0.10, 0.18, 1.0 - fy);
          float groove = smoothstep(0.0, 0.03, fx) * smoothstep(0.0, 0.03, 1.0 - fx);
          albedo = mix(vec3(0.54, 0.59, 0.55), vec3(0.59, 0.64, 0.59), panel) * mix(0.86, 1.0, groove);
        } else if (all(equal(vTile, vec2(1,8)))) {
          albedo = vec3(0.67, 0.74, 0.66);
        } else if (all(equal(vTile, vec2(3,8)))) {
          float g = sin(vWPos.z*32.+sin(vWPos.x*1.6+vWPos.z*5.)*1.85)*.021;
          albedo = vec3(.592,.42,.278) * (.98 + g);
        } else if (all(equal(vTile, vec2(4,8)))) {
          float hi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          albedo = mix(vec3(0.05, 0.31, 0.22), vec3(0.11, 0.48, 0.34), hi * 0.78);
          albedo += vec3(0.03, 0.10, 0.04) * uWinGlow;
        } else if (all(equal(vTile, vec2(5,8)))) {
          float s = 0.95 + 0.09 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          albedo = vec3(0.27, 0.49, 0.53) * s;
        } else if (all(equal(vTile, vec2(14,3))) || all(equal(vTile, vec2(13,3)))) {
          float fl = fract(vWPos.y * 1.45);
          float cl = fract(vWPos.x * 1.65);
          float win = step(0.26, cl) * step(cl, 0.74) * step(0.28, fl) * step(fl, 0.72) * step(abs(N.y), 0.5);
          vec3 facade = all(equal(vTile, vec2(13,3))) ? vec3(0.54, 0.64, 0.73) : vec3(0.60, 0.70, 0.78);
          float litSeed = fract(sin(floor(vWPos.x * 1.65) * 19.7 + floor(vWPos.y * 1.45) * 43.1) * 43758.5453);
          vec3 winCol = mix(vec3(0.45, 0.56, 0.66), vec3(0.95, 0.84, 0.52), step(0.58, litSeed) * uWinGlow);
          albedo = mix(facade, winCol, win * 0.65);
        }`,
      pond: `
        if ((tId == 17 || tId == 18) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float flow = tId == 18 ? uTime * 2.5 : uTime * 0.90;
          float lane = floor(p.y * 5.2);
          float rip = sin(p.x * 2.3 + lane * 3.17 - flow) * 0.5 + sin(p.x * 1.05 - p.y * 1.6 + flow * 0.65) * 0.5;
          float streak = smoothstep(0.68, 0.94, rip) * smoothstep(0.42, 0.58, fract(p.y * 5.2)) * (1.0 - smoothstep(0.76, 0.92, fract(p.y * 5.2)));
          float bankShade = smoothstep(-5.6, -3.2, p.y) * smoothstep(-6.2, -3.6, p.x);
          vec3 dayShallow = vec3(.207,.41,.406);
          vec3 dayDeep = vec3(.098,.293,.318);
          vec3 nightDeep = vec3(0.09, 0.21, 0.27);
          vec3 baseWater = mix(dayDeep, dayShallow, clamp(0.45 + rip * 0.22 + bankShade * 0.25, 0.0, 1.0));
          albedo = mix(baseWater, nightDeep, uWinGlow * 0.58);
          vec3 glintCol = mix(vec3(0.84, 0.96, 0.95), vec3(0.46, 0.64, 0.74), uWinGlow);
          albedo = mix(albedo, glintCol, streak * (tId == 18 ? 0.36 : 0.22));
          if (tId == 17) {
            float pier = smoothstep(1.25,2.08,abs(p.x-1.47));
            float wheel = length((p-vec2(7.98,.55))*vec2(.67,1.));
            float rings = sin(wheel*18.-flow*3.+rip);
            albedo *= (.71+.29*pier)*(.76+.24*smoothstep(.4,2.,wheel));
            albedo += glintCol*.124*smoothstep(.80,1.,rings)*(1.-smoothstep(.52,2.2,wheel));
          }
        } else if (all(equal(vTile, vec2(10,8))) && N.y > 0.5) {
          bool isPier = vWPos.z >= 5.55;
          float idx = isPier ? floor(vWPos.z * 1.45) : floor(vWPos.z * 2.10);
          float fracA = isPier ? fract(vWPos.z * 1.45) : fract(vWPos.z * 2.10);
          float seamA = smoothstep(0.0, 0.06, fracA) * smoothstep(0.0, 0.06, 1.0 - fracA);
          float jointOff = fract(sin(idx * 17.3 + 2.1) * 43758.5453) * 5.0;
          float fracB = isPier ? fract((vWPos.x + jointOff) * 0.20) : 0.5;
          float seamB = isPier ? smoothstep(0.0, 0.015, fracB) * smoothstep(0.0, 0.015, 1.0 - fracB) : 1.0;
          float tone = 0.93 + 0.13 * fract(sin((idx + (isPier ? floor((vWPos.x + jointOff) * 0.20) * 9.3 : 0.0)) * 78.233) * 43758.5453);
          float grain = sin((isPier ? vWPos.x : vWPos.z) * 3.0 + idx * 1.8) * 0.024;
          albedo = vec3(.52,.348,.234) * (tone + grain) * mix(.64, 1., seamA * seamB);
        } else if (all(equal(vTile, vec2(8,8)))) {
          float wave = sin(vWPos.x * 1.15 + vWPos.z * 1.65 - uTime * 2.2) * 0.5 + 0.5;
          float stalk = sin(vWPos.x * 14.0 + sin(vWPos.z * 5.0) * 1.4) * 0.5 + 0.5;
          albedo = mix(vec3(.54,.329,.094),vec3(.817,.612,.214),clamp(wave*.44+stalk*.24+vWPos.y*.38,0.,1.));
          albedo *= 1.18-.47*max(0.,dot(N,normalize(uSunDir)));
        } else if (all(equal(vTile, vec2(9,8)))) {
          float dapple = sin(vWPos.x * 2.6 + vWPos.y * 2.2) * cos(vWPos.z * 2.4 - vWPos.y * 1.6);
          albedo = mix(vec3(.115,.317,.149),vec3(.577,.754,.263),clamp(.21+.057*vWPos.y+dapple*.33+N.y*.14,0.,1.));
          albedo *= 1.24-.47*max(0.,dot(N,normalize(uSunDir)));
        } else if (tId == 9) {
          albedo = vec3(.32,.444,.389);
        } else if (all(equal(vTile, vec2(11,8)))) {
          float petal = clamp((vWPos.y - 0.38) * 2.6 + N.y * 0.25, 0.0, 1.0);
          albedo = mix(vec3(0.90, 0.46, 0.62), vec3(0.99, 0.81, 0.88), petal);
        } else if (all(equal(vTile, vec2(9,7)))) {
          float v = sin(vWPos.x * 6.5 + vWPos.z * 5.8) * 0.04;
          albedo = vec3(0.28, 0.55, 0.34) * (0.98 + v);
        } else if (all(equal(vTile, vec2(12,8)))) {
          float wg = sin(vWPos.y * 5.0 + vWPos.x * 3.0) * 0.03;
          albedo = vec3(0.49, 0.33, 0.21) * (0.96 + wg);
        }`,
      train: `
        if (all(equal(vTile, vec2(1,9))) && N.y > 0.5) {
          vec3 seed = fract(floor(vWPos.xzx * 11.0) * vec3(.1031,.1030,.0973));
          seed += dot(seed, seed.yzx + 33.33);
          float dotSpeck = step(0.88, fract((seed.x + seed.y) * seed.z));
          albedo = vec3(.203,.272,.306) + vec3(.018,.023,.026)*dotSpeck;
          float sx = vWPos.x - vWPos.z * 0.22;
          float winBeam = (step(-10.2, sx) * step(sx, -4.6) + step(-3.2, sx) * step(sx, 2.0) + step(3.4, sx) * step(sx, 6.8))
                        * smoothstep(-4.8, -3.6, vWPos.z) * (1.0 - smoothstep(6.2, 8.2, vWPos.z));
          albedo *= (.76+.24*smoothstep(-6.,-3.5,vWPos.z))*(1.+.18*winBeam*(1.-smoothstep(.05,.55,uWinGlow)));
        } else if (all(equal(vTile, vec2(0,9)))) {
          float s = sin(vWPos.x * 1.4 + vWPos.y * 1.1) * 0.014;
          albedo = vec3(0.80, 0.80, 0.74) * (0.985 + s);
        } else if (all(equal(vTile, vec2(2,9)))) {
          float weave = sin(vWPos.x * 9.0) * sin(vWPos.y * 9.0) * 0.03;
          float seam = abs(fract(vWPos.y*2.6)-.5);
          albedo = vec3(.131,.335,.376)*(.98+weave-.132*(1.-smoothstep(.01,.10,seam)));
        }`,
      space: `
        if (all(equal(vTile, vec2(9,9))) && N.y > 0.5) {
          vec2 f = fract(vWPos.xz * 0.55);
          float seam = smoothstep(0.0, 0.03, f.x) * smoothstep(0.0, 0.03, 1.0 - f.x)
                     * smoothstep(0.0, 0.03, f.y) * smoothstep(0.0, 0.03, 1.0 - f.y);
          albedo = vec3(0.22, 0.26, 0.34) * mix(0.76, 1.02, seam);
        } else if (all(equal(vTile, vec2(8,9)))) {
          float horiz = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(horiz * 0.42), fy = fract(vWPos.y * 0.48);
          float seam = smoothstep(0.0, 0.025, fx) * smoothstep(0.0, 0.025, 1.0 - fx)
                     * smoothstep(0.0, 0.025, fy) * smoothstep(0.0, 0.025, 1.0 - fy);
          albedo = vec3(0.28, 0.33, 0.43) * mix(0.82, 1.02, seam);
        }`,
      airship: `
        if (all(equal(vTile, vec2(1,6))) && N.y > 0.5) {
          float idx = floor(vWPos.z * 1.25);
          float fz = fract(vWPos.z * 1.25);
          float seam = smoothstep(0.0, 0.05, fz) * smoothstep(0.0, 0.05, 1.0 - fz);
          float tone = 0.93 + 0.12 * fract(sin(idx * 41.3 + floor(vWPos.x * 0.25) * 11.7) * 43758.5453);
          float joint = fract((vWPos.x+idx*2.27)*.19);
          float ends = smoothstep(.0,.012,min(joint,1.-joint));
          float grain = sin(fz*28.+sin(vWPos.x*1.96+idx)*1.7);
          albedo = vec3(.499,.333,.219)*(tone+.023*grain)*mix(.58,1.,seam*ends);
          albedo *= .73+.27*smoothstep(-5.,1.9,vWPos.z);
        } else if (all(equal(vTile, vec2(0,10)))) {
          vec3 q = (vFabricPos-vec3(0.,8.91,-6.65))/vec3(11.92,2.48,2.68);
          float stripe=fract(q.x*1.96+.5);
          float line=fract(atan(q.y,q.z)*3.82);
          float seam = 1.-smoothstep(.013,.068,min(line,1.-line));
          float red=1.-smoothstep(.134,.137,min(stripe,1.-stripe));
          albedo=mix(vec3(.868,.777,.62),vec3(.656,.245,.207),red);
          albedo*=1.12-.48*max(0.,dot(N,normalize(uSunDir)))-.093*seam;
          albedo*=.72+.28*smoothstep(-.89,-.22,q.y);
        } else if (all(equal(vTile,vec2(10,3)))) {
          albedo=mix(vec3(.115,.185,.216),vec3(.216,.334,.337),max(N.y,0.));
        } else if (all(equal(vTile,vec2(8,1)))) {
          albedo=mix(vec3(.089,.181,.28),vec3(.32,.55,.63),smoothstep(1.74,2.46,vWPos.y));
        } else if (tId==19 && vWPos.z < -11.72) {
          float snowLine = vWPos.y+N.x+.19*sin(vFabricPos.x*4.3+vWPos.y);
          albedo=mix(vec3(.287,.372,.49),vec3(.761,.805,.846),smoothstep(3.2,3.76,snowLine));
          albedo=mix(vec3(.635,.73,.84),albedo,smoothstep(.45,3.1,vWPos.y));
        } else if (tId==19) {
          albedo=vec3(.68,.742,.824)*(1.14-.47*max(0.,dot(N,normalize(uSunDir))));
        } else if (all(equal(vTile, vec2(1,10)))) {
          float fluff = sin(vWPos.x * 0.9 + vWPos.z * 0.8) * 0.04;
          albedo = mix(vec3(0.84, 0.89, 0.95), vec3(0.98, 0.99, 1.0), clamp(0.55 + N.y * 0.38 + fluff, 0.0, 1.0));
        }`,
      laundry: `
        if (all(equal(vTile, vec2(7,12))) && N.y > 0.5) {
          vec2 cell = floor(vWPos.xz * 0.85);
          vec2 f = fract(vWPos.xz * 0.85);
          float checker = mod(cell.x + cell.y, 2.0);
          float grout = smoothstep(0.0, 0.04, f.x) * smoothstep(0.0, 0.04, 1.0 - f.x)
                      * smoothstep(0.0, 0.04, f.y) * smoothstep(0.0, 0.04, 1.0 - f.y);
          albedo = mix(vec3(.473,.513,.50),vec3(.552,.577,.56),checker)*mix(.91,1.,grout);
          vec2 p = vWPos.xz;
          float fromDoor = p.x+7.6-.28*(p.y+8.4);
          float beam = (1.-smoothstep(2.67,3.29,abs(fromDoor)))*(.46+.54*smoothstep(.04,.27,abs(fromDoor)));
          albedo *= .90+.19*beam*(1.-uWinGlow)*(1.-uRainOn);
          albedo *= .67+.33*smoothstep(-6.25,-4.19,p.y);
          albedo *= .73+.27*smoothstep(0.,1.75,11.52-p.x);
          vec2 under = max(abs(p-vec2(.2,3.6))-vec2(2.47,.49),0.);
          albedo *= .67+.33*smoothstep(0.,.99,length(under));
        } else if (all(equal(vTile,vec2(10,5)))) {
          albedo = vec3(.805,.821,.779)*(.90+.10*smoothstep(.36,3.87,vWPos.y));
        } else if (all(equal(vTile,vec2(5,4)))) {
          albedo = vec3(.164,.348,.351);
        } else if (all(equal(vTile, vec2(3,10)))) {
          float row = floor(vWPos.y * 1.85);
          float horiz = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(horiz * 0.95 + mod(row, 2.0) * 0.5);
          float fy = fract(vWPos.y * 1.85);
          float grout = smoothstep(0.0, 0.04, fx) * smoothstep(0.0, 0.04, 1.0 - fx)
                      * smoothstep(0.0, 0.06, fy) * smoothstep(0.0, 0.06, 1.0 - fy);
          albedo = vec3(0.86, 0.86, 0.82) * mix(0.88, 1.0, grout);
        } else if (all(equal(vTile, vec2(1,8)))) {
          albedo = vec3(0.50, 0.60, 0.58);
        } else if (all(equal(vTile, vec2(14,3))) || all(equal(vTile, vec2(13,3)))) {
          float fl = fract(vWPos.y * 1.45), cl = fract(vWPos.x * 1.65);
          float win = step(0.26, cl) * step(cl, 0.74) * step(0.28, fl) * step(fl, 0.72) * step(abs(N.y), 0.5);
          vec3 facade = all(equal(vTile, vec2(13,3))) ? vec3(0.42, 0.50, 0.60) : vec3(0.48, 0.56, 0.66);
          float litSeed = fract(sin(floor(vWPos.x * 1.65) * 23.1 + floor(vWPos.y * 1.45) * 41.7) * 43758.5453);
          albedo = mix(facade, mix(vec3(0.36, 0.44, 0.54), vec3(0.96, 0.84, 0.50), step(0.52, litSeed) * (0.35 + 0.65 * uWinGlow)), win * 0.68);
        }`,
      bamboo: `
        if (tId==25) {
          float line=smoothstep(.05,.15,fract(vWPos.y*4.4));
          albedo=mix(vec3(.132,.155,.174),vec3(.262,.317,.334),max(0.,N.y))*(.88+.12*line);
        } else if (tId==2 || tId==31 || all(equal(vTile,vec2(12,7)))) {
          float sun=.49+.17*sin(vWPos.x*3.2+vWPos.y)+.21*N.y;
          float haze=smoothstep(6.,14.5,-vWPos.z);
          albedo=mix(vec3(.081,.253,.157),vec3(.415,.598,.233),sun);
          if(tId==31 || all(equal(vTile,vec2(12,7)))) {
            albedo=mix(vec3(.143,.296,.165),vec3(.405,.543,.253),.43+.31*N.x);
            albedo*=.77+.23*smoothstep(.0,.085,fract(vWPos.y*.864));
          }
          albedo=mix(albedo,vec3(.441,.619,.518),haze*.76);
          albedo*=1.17-.44*max(0.,dot(N,normalize(uSunDir)));
        } else if (all(equal(vTile, vec2(0,7))) && N.y > 0.5) {
          vec2 p = floor(vWPos.xz * 8.0) / 8.0;
          float m = sin(p.x * .65 + sin(p.y * .85)) * cos(p.y * .55 - p.x * .38);
          albedo = mix(vec3(.152,.289,.216),vec3(.362,.455,.294),smoothstep(-11.,1.,p.y))*(.97+.11*m);
        } else if (all(equal(vTile, vec2(2,7))) && N.y > 0.5) {
          albedo = vec3(.58,.563,.445)*(.975+.025*sin(vWPos.z*9.));
        } else if ((tId == 17 || tId == 16) && N.y > 0.5) {
          float rip = sin(vWPos.x * 2.8 + vWPos.z * 2.4 - uTime * 1.4) * 0.5 + 0.5;
          albedo = mix(vec3(0.16, 0.38, 0.40), vec3(0.28, 0.52, 0.50), rip * 0.65);
          albedo = mix(albedo, vec3(0.08, 0.18, 0.22), uWinGlow * 0.55);
        } else if (all(equal(vTile, vec2(5,10)))) {
          albedo = vec3(0.62, 0.52, 0.32) * (0.94 + 0.08 * sin(vWPos.y * 5.0));
        } else if (all(equal(vTile, vec2(11,8)))) {
          albedo = mix(vec3(0.92, 0.52, 0.66), vec3(0.99, 0.84, 0.90), clamp(N.y * 0.6 + 0.4, 0.0, 1.0));
        }`,
      desert: `
        if (all(equal(vTile, vec2(5,5))) && N.y > 0.5) {
          float dune = sin(vWPos.x * 1.2 + vWPos.z * 2.1 + sin(vWPos.x * 0.4) * 1.4) * 0.5 + 0.5;
          albedo = mix(vec3(.754,.575,.36),vec3(.822,.672,.431),dune*.54);
          albedo *= .96+.012*sin(9.*vWPos.z+4.*sin(vWPos.x*.61));
        } else if (all(equal(vTile, vec2(6,10)))) {
          float row = floor(vWPos.y * 2.4);
          float h = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float brick = 0.96 + 0.06 * fract(sin(floor(h * 1.2 + mod(row, 2.0) * 0.5) * 31.7 + row * 13.3) * 43758.5453);
          albedo = vec3(0.80, 0.62, 0.46) * brick;
        } else if (all(equal(vTile, vec2(7,10)))) {
          float u=(vWPos.x+10.2)/1.2;
          float seam=1.-smoothstep(.018,.054,abs(fract(u+.5)-.5));
          albedo=mix(vec3(.663,.275,.177),vec3(.858,.487,.285),mod(floor(u),2.));
          albedo=mix(albedo,vec3(.952,.735,.467),seam*.83);
        } else if (all(equal(vTile,vec2(8,10)))) {
          vec2 p=abs(vec2(abs(vWPos.x+4.8)-2.3,vWPos.z-.6));
          float border=max(p.x/1.95,p.y/1.75);
          float diamond=abs(fract(p.x*1.8)-.5)+abs(fract(p.y*1.8)-.5);
          albedo=mix(vec3(.421,.164,.108),vec3(.773,.479,.264),step(diamond,.233));
          if(border>.81) albedo=border>.863&&border<.94?vec3(.244,.317,.286):vec3(.828,.58,.359);
        } else if (tId == 17 && N.y > 0.5) {
          float rip = sin(vWPos.x * 4.0 + uTime * 1.8) * 0.5 + 0.5;
          albedo = mix(vec3(0.18, 0.52, 0.56), vec3(0.32, 0.68, 0.68), rip * 0.6);
        }`,
      nightferry: `
        if (all(equal(vTile, vec2(${farmTiles.stone.join(',')}))) && N.y > 0.5) {
          vec2 f = fract(vWPos.xz * 0.65), c = floor(vWPos.xz * 0.65);
          float g = smoothstep(0.0, 0.04, f.x) * smoothstep(0.0, 0.04, 1.0 - f.x)
                  * smoothstep(0.0, 0.04, f.y) * smoothstep(0.0, 0.04, 1.0 - f.y);
          float tone = 0.90 + 0.14 * fract(sin(c.x * 23.1 + c.y * 41.7) * 43758.5453);
          albedo = vec3(.31,.36,.431)*tone*mix(.71,1.,g);
          vec2 p=vWPos.xz;
          float wet=sin(p.y*4.72+sin(p.x*2.6))+.41*sin(p.x*5.75-p.y*2.9);
          albedo*=.924+.076*smoothstep(.33,.72,wet);
        } else if (tId==9) {
          albedo=mix(vec3(.172,.263,.361),vec3(.326,.413,.469),N.y);
        } else if (all(equal(vTile,vec2(5,7))) || all(equal(vTile,vec2(${farmTiles.wellRoof.join(',')}))) || all(equal(vTile,vec2(${farmTiles.blueTile.join(',')})))) {
          albedo=mix(vec3(.105,.153,.209),vec3(.209,.289,.328),max(N.y,0.));
        } else if (tId == 17 && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float lane = floor(p.y * 5.0);
          float rip = sin(p.x * 2.1 + lane * 3.7 - uTime * 1.1) * 0.5 + sin(p.x * 0.9 - p.y * 1.4 + uTime * 0.7) * 0.5;
          float streak = smoothstep(0.66, 0.95, rip) * smoothstep(0.45, 0.60, fract(p.y * 5.0)) * (1.0 - smoothstep(0.76, 0.90, fract(p.y * 5.0)));
          vec3 wCol = mix(vec3(0.14, 0.25, 0.34), vec3(0.08, 0.15, 0.24), uWinGlow * 0.65);
          albedo = mix(wCol, mix(vec3(0.62, 0.76, 0.86), vec3(0.45, 0.58, 0.72), uWinGlow), streak * 0.35);
        }`,
      greenhouse: `
        if(tId==2) {
          float hi = .55+.21*N.y+.21*cos(vWPos.x*3.4+vWPos.z*2.2);
          albedo=mix(vec3(.066,.219,.166),vec3(.387,.63,.272),hi);
        } else if(tId==9) {
          albedo=vec3(.266,.403,.413);
        } else if(all(equal(vTile,vec2(${farmTiles.wood.join(',')})))) {
          albedo=vec3(.51,.324,.20)*(.967+.053*sin(vWPos.z*15.+sin(vWPos.x)));
        } else if (all(equal(vTile, vec2(${farmTiles.stone.join(',')}))) && N.y > 0.5) {
          if (abs(vWPos.x) < 2.2) {
            float fz = fract(vWPos.z * 1.4);
            albedo = vec3(0.44, 0.34, 0.26) * mix(0.84, 1.0, smoothstep(0.0, 0.05, fz) * smoothstep(0.0, 0.05, 1.0 - fz));
          } else {
            vec2 f = fract(vWPos.xz * 0.70), c = floor(vWPos.xz * 0.70);
            float g = smoothstep(0.0, 0.04, f.x) * smoothstep(0.0, 0.04, 1.0 - f.x)
                    * smoothstep(0.0, 0.04, f.y) * smoothstep(0.0, 0.04, 1.0 - f.y);
            albedo = vec3(0.32, 0.36, 0.42) * (0.92 + 0.12 * fract(sin(c.x * 17.3 + c.y * 37.9) * 43758.5453)) * mix(0.80, 1.0, g);
          }
        } else if (all(equal(vTile, vec2(3,5))) && N.y > 0.5 && vWPos.y < 0.12) {
          float m = sin(vWPos.x * .9 + vWPos.z * .7) * 0.06;
          albedo = vec3(0.22, 0.36, 0.24) * (0.96 + m);
        }`,
      hotspring: `
        if (tId==28) {
          float m=sin(vWPos.x*9.1+vWPos.y)*cos(vWPos.z*8.3-vWPos.y);
          albedo=mix(vec3(.199,.218,.224),vec3(.432,.445,.412),smoothstep(.0,.49,vWPos.y))*(1.+m*.062);
        } else if(tId==29) {
          albedo=vec3(.219,.336,.197);
        } else if(tId==9 || (all(equal(vTile,vec2(10,5))) && vWPos.z< -11.)) {
          float snow=smoothstep(4.32,4.67,vWPos.y+.54*N.x+.21*cos(6.*vWPos.x+vWPos.y*2.)+.19*sin(3.*vWPos.x));
          albedo=mix(vec3(.263,.356,.39),vec3(.89,.912,.89),snow);
        } else if(tId==30 || all(equal(vTile,vec2(${farmTiles.wellRoof.join(',')}))) || all(equal(vTile,vec2(${farmTiles.blueTile.join(',')})))) {
          albedo=tId==30?vec3(.237,.268,.284):vec3(.183,.214,.242);
        } else if (all(equal(vTile, vec2(${farmTiles.dirt.join(',')}))) && N.y > 0.5) {
          float g = sin(vWPos.x * 1.4 + sin(vWPos.z * 1.8)) * 0.045;
          albedo = vec3(0.56, 0.49, 0.41) * (0.97 + g);
        } else if ((tId == 17 || tId == 16) && N.y > 0.5) {
          vec2 p=vWPos.xz;
          float rim=length((p+vec2(1.2,.4))/vec2(7.6,6.2));
          float dist=distance(p,vec2(-6.6,-2.6));
          float wake=.5+.5*cos(16.*dist-uTime*3.7);
          float ripple=sin(p.y*8.+.9*sin(p.x*2.3+uTime*.49)+uTime*.76)+.63*cos(p.y*11.56-p.x*2.35-uTime*.62);
          vec3 hot=mix(vec3(.092,.321,.343),vec3(.263,.562,.522),smoothstep(.29,.91,rim));
          hot+=.013*ripple+.124*smoothstep(1.36,1.61,ripple)+.34*pow(wake,6.)*(1.-smoothstep(.11,2.3,dist));
          hot+=vec3(.34,.211,.11)*uWinGlow*exp(-.53*distance(p,vec2(4.,-2.)))*(1.+.38*ripple);
          albedo=hot*(1.-.27*uWinGlow);
        }`,
      deep: `
        if (all(equal(vTile, vec2(15,10))) && N.y > 0.5) {
          vec3 sd = fract(floor(vWPos.xzx * 9.0) * vec3(.1031,.1030,.0973));
          sd += dot(sd, sd.yzx + 33.33);
          vec2 f=abs(fract(vWPos.xz*.39)-.5);
          float seam=smoothstep(.477,.495,max(f.x,f.y));
          float caustic=sin(vWPos.x*.92+uTime*.24+sin(vWPos.z*.74))+cos(vWPos.z*1.32-uTime*.34);
          albedo=vec3(.198,.284,.369)*(.96+.041*fract(sd.x)-.27*seam)+vec3(.019,.062,.064)*smoothstep(.71,1.92,caustic);
        } else if (all(equal(vTile, vec2(8,9)))) {
          albedo = vec3(0.21, 0.27, 0.38);
        } else if (tId == 17 && N.y > 0.5) {
          float r = sin(vWPos.x * 1.6 + uTime * 0.8) * 0.04;
          albedo = vec3(0.09, 0.21, 0.33) * (0.96 + r);
        }`,
      printshop: `
        if (all(equal(vTile, vec2(1,6))) && N.y > 0.5) {
          float idx = floor(vWPos.x * 1.15), fx = fract(vWPos.x * 1.15);
          float seam = smoothstep(0.0, 0.05, fx) * smoothstep(0.0, 0.05, 1.0 - fx);
          float tone = 0.92 + 0.13 * fract(sin(idx * 53.7 + floor(vWPos.z * 0.24) * 11.3) * 43758.5453);
          float seamZ=abs(fract(vWPos.z*.17+idx*.363)-.5);
          float grain=sin(31.*fx+1.43*sin(vWPos.z*1.69+idx));
          albedo=vec3(.456,.302,.217)*tone*(.983+.023*grain)*mix(.66,1.,seam*smoothstep(.0,.012,seamZ));
          float x=vWPos.x+6.1-.263*(vWPos.z+8.2);
          float beam=(1.-smoothstep(3.7,4.21,abs(x)))*smoothstep(.01,.16,abs(fract(x*.5+.5)-.5));
          albedo*=.862+.21*beam*(1.-uWinGlow);
        } else if (tId==9) {
          albedo=mix(vec3(.254,.396,.369),vec3(.426,.573,.514),max(0.,N.y));
        } else if (tId==37) {
          vec2 p=fract(vLocalUv);
          p.y=1.-p.y;
          float seed=floor(vWPos.x*.48);
          vec3 ink=mix(vec3(.136,.237,.215),vec3(.462,.196,.13),mod(seed,2.));
          albedo=vec3(.893,.821,.66);
          float skyline=.58+.088*sin(6.*p.x+seed)+.056*cos(11.*p.x);
          if (p.x>.117 && p.x<.883 && p.y>.31 && p.y<.814) {
            albedo=mix(vec3(.668,.69,.581),ink,step(p.y,skyline));
            if(distance((p-vec2(.316+.103*seed,.712))*vec2(.76,1.),vec2(0.))<.056) albedo=vec3(.976,.784,.452);
          }
          if(abs(p.y-.882)<.022 && abs(p.x-.5)<.32) albedo=ink;
          if(p.y>.077 && p.y<.245 && fract(p.y*18.)<.37 && abs(p.x-.5)<.302) albedo=ink;
        } else if (all(equal(vTile,vec2(4,6)))) {
          vec2 p=abs(vWPos.xz-vec2(.5,4.6));
          float edge=min(5.2-p.x,2.6-p.y);
          float motif=abs(fract(p.x*.59+.5)-.5)+abs(fract(p.y*.59+.5)-.5);
          albedo=vec3(.397,.176,.131)*(.972+.034*sin(37.*p.y));
          if(edge<.062 || abs(edge-.233)<.062 || (abs(motif-.37)<.028 && edge>.402)) albedo=vec3(.777,.523,.312);
          if(motif<.14 && edge>.397) albedo=vec3(.201,.276,.231);
        } else if (all(equal(vTile,vec2(0,11)))) {
          albedo=mix(vec3(.074,.182,.149),vec3(.17,.345,.263),.5+.5*N.y);
        } else if (all(equal(vTile, vec2(1,11)))) {
          float row = floor(vWPos.y * 2.2), h = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(h * 0.9 + mod(row, 2.0) * 0.5), fy = fract(vWPos.y * 2.2);
          float g = smoothstep(0.0, 0.04, fx) * smoothstep(0.0, 0.04, 1.0 - fx)
                  * smoothstep(0.0, 0.06, fy) * smoothstep(0.0, 0.06, 1.0 - fy);
          albedo = vec3(0.69, 0.62, 0.53) * mix(0.88, 1.0, g);
        } else if (all(equal(vTile, vec2(4,8)))) {
          albedo = mix(vec3(0.06, 0.32, 0.24), vec3(0.14, 0.50, 0.36), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
        }`,
      karst: `
        if (all(equal(vTile, vec2(3,11)))) {
          float h=vWPos.y+.226*sin(vWPos.x*1.12+vWPos.z*.49)+.13*sin(vWPos.x*2.33);
          float strata=.057*sin(h*5.9)+.031*cos(h*15.)+.026*sin(h*26.);
          albedo=mix(vec3(.298,.284,.381),vec3(.556,.46,.445),.49+.33*cos(h*2.2))*(.998+strata);
        } else if ((tId == 16 || tId == 17) && N.y > 0.5) {
          vec2 p=vWPos.xz;
          float rip=sin(p.y*6.53+1.36*sin(p.x*1.52+uTime*.23)-uTime*.93)+.78*cos(p.y*11.73+p.x*1.83-uTime*.55);
          rip+=.31*sin(p.x*4.6+uTime*.48+p.y*2.1);
          float shoal=tId==17?1.:.63*smoothstep(.28,1.,length((p+vec2(0.,3.3))/vec2(8.,9.)));
          albedo=mix(vec3(.066,.208,.232),vec3(.173,.453,.407),shoal)+.013*rip;
          albedo+=vec3(.114,.178,.173)*smoothstep(1.48,1.97,rip);
        } else if(vWPos.y<.092 && vWPos.z>3.59) {
          vec2 p=vWPos.xz;
          float patchy=sin(.86*p.x+2.6*p.y+sin(p.x*2.6))+cos(3.21*p.x-p.y)*sin(p.x-3.17*p.y);
          albedo=mix(vec3(.281,.265,.305),vec3(.37,.335,.354),smoothstep(-1.3,.83,patchy));
        }`,
      projection: `
        if (all(equal(vTile, vec2(1,6))) && N.y > 0.5) {
          float idx = floor(vWPos.x * 1.1), fx = fract(vWPos.x * 1.1);
          float seam = smoothstep(0.0, 0.05, fx) * smoothstep(0.0, 0.05, 1.0 - fx);
          float tone = 0.92 + 0.12 * fract(sin(idx * 47.1 + floor(vWPos.z * 0.24) * 9.7) * 43758.5453);
          albedo = vec3(0.36, 0.22, 0.17) * tone * mix(0.80, 1.0, seam);
        } else if (all(equal(vTile, vec2(5,11)))) {
          float h = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float flute = vWPos.y < 2.55 ? (0.92 + 0.08 * sin(h * 12.0)) : (0.97 + 0.03 * sin(h * 1.5 + vWPos.y * 1.2));
          albedo = vec3(0.30, 0.15, 0.22) * flute;
        } else if (all(equal(vTile, vec2(7,11)))) {
          albedo = mix(vec3(0.48, 0.11, 0.16), vec3(0.66, 0.18, 0.22), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
        }`,
      weatherstation: `
        if(tId==9) {
          float y=vWPos.y+.35*sin(vWPos.x*3.2)+.182*sin(vWPos.x*7.6)+N.y;
          albedo=mix(vec3(.354,.467,.55),vec3(.875,.896,.9),smoothstep(4.85,4.94,y));
        } else if(tId==10) albedo=vec3(.26,.405,.36);
        if (all(equal(vTile, vec2(10,11))) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float meadow = sin(p.x * 0.55 + sin(p.y * 0.7)) * cos(p.y * 0.52 - p.x * 0.34);
          vec3 col = mix(vec3(0.42, 0.52, 0.34), vec3(0.52, 0.61, 0.39), clamp(0.5 + meadow * 0.45, 0.0, 1.0));
          float path = smoothstep(1.8, 0.7, abs(p.x + 2.4 - sin(p.y * 0.35) * 1.2)) * smoothstep(-1.8, 0.4, p.y) * (1.0 - smoothstep(4.5, 7.2, p.y));
          albedo = mix(col, vec3(0.64, 0.60, 0.52), path * 0.65);
        } else if (all(equal(vTile, vec2(9,11)))) {
          float ring = step(0.5, fract(vWPos.x * 1.65));
          albedo = mix(vec3(0.92, 0.36, 0.14), vec3(0.95, 0.94, 0.90), ring);
        }`,
      watermill: `
        if ((tId == 16 || tId == 18) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float flow = tId == 18 ? p.y * 3.0 - uTime * 3.4 : p.x * 2.2 - uTime * 2.4;
          float lane = floor((tId == 18 ? p.x : p.y) * 5.0);
          float rip = sin(flow + lane * 2.9) * 0.5 + sin(p.x * 1.4 - p.y * 1.8 + uTime * 1.2) * 0.5;
          float foam = smoothstep(0.68, 0.96, rip) * step(0.52, fract((tId == 18 ? p.x : p.y) * 5.0));
          vec3 baseW = mix(vec3(0.18, 0.46, 0.49), vec3(0.28, 0.58, 0.59), clamp(0.5 + rip * 0.35, 0.0, 1.0));
          baseW = mix(baseW, vec3(0.08, 0.22, 0.28), uWinGlow * 0.52);
          albedo = mix(baseW, mix(vec3(0.84, 0.96, 0.97), vec3(0.45, 0.62, 0.68), uWinGlow), foam * 0.36);
          vec2 wake=(p-vec2(1.02,.53))*vec2(.66,1.46);
          float crests=sin(length(wake)*15.-uTime*3.5+.62*sin(7.*p.x));
          albedo=mix(albedo,vec3(.77,.91,.87),smoothstep(.31,.96,crests)*exp(-length(wake)*.87));
        } else if (all(equal(vTile, vec2(10,8))) && N.y > 0.5) {
          float fz = fract(vWPos.z * 1.6);
          albedo = vec3(0.56, 0.41, 0.27) * mix(0.84, 1.0, smoothstep(0.0, 0.06, fz) * smoothstep(0.0, 0.06, 1.0 - fz));
        }`,
      aurora: `
        if (all(equal(vTile, vec2(15,11))) && N.y > 0.5) {
          float drift = sin(vWPos.x * 0.48 + vWPos.z * 0.38) * 0.035 + cos(vWPos.x * 1.05 - vWPos.z * 0.72) * 0.02;
          albedo = mix(vec3(0.84, 0.90, 0.96), vec3(0.96, 0.98, 1.0), clamp(0.62 + drift * 5.5, 0.0, 1.0));
        } else if (all(equal(vTile, vec2(13,11))) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float aura = sin(p.x * 0.42 + uTime * 0.55) * cos(p.y * 0.36 - uTime * 0.35);
          float sheen = smoothstep(-0.3, 0.9, sin(p.x * 0.24 + p.y * 0.38 + uTime * 0.4));
          vec3 ice = mix(vec3(0.09, 0.22, 0.33), vec3(0.16, 0.42, 0.46), clamp(0.45 + aura * 0.42, 0.0, 1.0));
          albedo = mix(ice, vec3(0.32, 0.74, 0.68), sheen * 0.26);
        }`,
      glowgrove: `
        if (all(equal(vTile, vec2(0,7))) && N.y > 0.5) {
          vec2 p = vWPos.xz;
          float m = sin(p.x * 0.68 + sin(p.y * 0.75)) * cos(p.y * 0.58 - p.x * 0.36);
          float glowL = exp(-length(p - vec2(-7.6, -1.8)) * 0.28);
          float glowR = exp(-length(p - vec2( 7.2, -1.2)) * 0.26);
          albedo = vec3(0.18, 0.33, 0.25) * (0.94 + 0.10 * m) + vec3(0.18, 0.16, 0.08) * (glowL + glowR);
        } else if (all(equal(vTile, vec2(0,12))) || all(equal(vTile, vec2(1,12))) || all(equal(vTile, vec2(2,12)))) {
          vec3 base = all(equal(vTile, vec2(0,12))) ? vec3(0.68, 0.23, 0.27)
                    : (all(equal(vTile, vec2(1,12))) ? vec3(0.45, 0.30, 0.62) : vec3(0.20, 0.50, 0.52));
          vec2 uv=vWPos.xz*vec2(.88,.94);
          vec2 cell=floor(uv);
          vec2 rnd=fract(sin(vec2(dot(cell,vec2(37.,17.)),dot(cell,vec2(7.,53.))))*2318.74);
          float spot=(1.-smoothstep(.078,.127,length(fract(uv)-.5-(rnd-.5)*.59)-.082*rnd.y))*step(.22,rnd.x);
          spot*=smoothstep(.18,.62,N.y);
          vec3 spCol = all(equal(vTile, vec2(0,12))) ? vec3(0.96, 0.84, 0.72) : vec3(0.84, 0.88, 0.98);
          albedo = mix(base * (0.86 + 0.22 * clamp(N.y, 0.0, 1.0)), spCol, spot * 0.75);
        } else if (tId == 17 && N.y > 0.5) {
          float r = sin(length(vWPos.xz - vec2(-0.8, 0.8)) * 10.0 - uTime * 2.2) * 0.5 + 0.5;
          albedo = mix(vec3(0.20, 0.60, 0.68), vec3(0.50, 0.88, 0.94), r * 0.55);
        }`,
      clocktower: `
        if (all(equal(vTile, vec2(1,6))) && N.y > 0.5) {
          float idx = floor(vWPos.x * 1.1), fx = fract(vWPos.x * 1.1);
          float seam = smoothstep(0.0, 0.05, fx) * smoothstep(0.0, 0.05, 1.0 - fx);
          float tone = 0.92 + 0.13 * fract(sin(idx * 43.1 + floor(vWPos.z * 0.24) * 11.7) * 43758.5453);
          albedo = vec3(0.50, 0.36, 0.26) * tone * mix(0.82, 1.0, seam);
        } else if (all(equal(vTile, vec2(6,12)))) {
          float row = floor(vWPos.y * 1.8), h = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(h * 0.85 + mod(row, 2.0) * 0.5), fy = fract(vWPos.y * 1.8);
          float g = smoothstep(0.0, 0.04, fx) * smoothstep(0.0, 0.04, 1.0 - fx)
                  * smoothstep(0.0, 0.06, fy) * smoothstep(0.0, 0.06, 1.0 - fy);
          albedo = vec3(0.68, 0.58, 0.45) * mix(0.86, 1.0, g);
        } else if (all(equal(vTile, vec2(5,12)))) {
          albedo = mix(vec3(0.68, 0.52, 0.22), vec3(0.88, 0.72, 0.36), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
        } else if (all(equal(vTile, vec2(4,12)))) {
          albedo = vec3(0.94, 0.90, 0.79);
        }`,
      glasshall: `
        if (all(equal(vTile, vec2(7,12))) && N.y > 0.5) {
          vec2 c = floor(vWPos.xz * 0.55), f = fract(vWPos.xz * 0.55);
          float chk = mod(c.x + c.y, 2.0);
          float g = smoothstep(0.0, 0.03, f.x) * smoothstep(0.0, 0.03, 1.0 - f.x)
                  * smoothstep(0.0, 0.03, f.y) * smoothstep(0.0, 0.03, 1.0 - f.y);
          vec3 col = mix(vec3(0.76, 0.79, 0.83), vec3(0.86, 0.88, 0.91), chk);
          albedo = col * mix(0.86, 1.0, g);
        } else if (all(equal(vTile, vec2(8,12)))) {
          float row = floor(vWPos.y * 1.6), h = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(h * 0.7 + mod(row, 2.0) * 0.5), fy = fract(vWPos.y * 1.6);
          float g = smoothstep(0.0, 0.03, fx) * smoothstep(0.0, 0.03, 1.0 - fx)
                  * smoothstep(0.0, 0.05, fy) * smoothstep(0.0, 0.05, 1.0 - fy);
          albedo = vec3(0.79, 0.82, 0.86) * mix(0.90, 1.0, g);
        }`,
      kiteroof: `
        if (all(equal(vTile, vec2(12,12))) && N.y > 0.5) {
          vec2 f = fract(vWPos.xz * 0.55), c = floor(vWPos.xz * 0.55);
          float g = smoothstep(0.0, 0.035, f.x) * smoothstep(0.0, 0.035, 1.0 - f.x)
                  * smoothstep(0.0, 0.035, f.y) * smoothstep(0.0, 0.035, 1.0 - f.y);
          float tone = 0.94 + 0.09 * fract(sin(c.x * 29.1 + c.y * 47.3) * 43758.5453);
          albedo = vec3(0.84, 0.77, 0.62) * tone * mix(0.84, 1.0, g);
        } else if (all(equal(vTile, vec2(6,10)))) {
          float row = floor(vWPos.y * 2.2), h = abs(N.x) > 0.5 ? vWPos.z : vWPos.x;
          float fx = fract(h * 0.9 + mod(row, 2.0) * 0.5), fy = fract(vWPos.y * 2.2);
          float g = smoothstep(0.0, 0.04, fx) * smoothstep(0.0, 0.04, 1.0 - fx)
                  * smoothstep(0.0, 0.06, fy) * smoothstep(0.0, 0.06, 1.0 - fy);
          albedo = vec3(0.75, 0.56, 0.44) * mix(0.86, 1.0, g);
        } else if (all(equal(vTile, vec2(15,12)))) {
          albedo = vec3(.857,.382,.316);
        }`,
      camp: `
        if (tId == 16 && N.y > .5) {
          vec2 p = vWPos.xz;
          float shore = 6.19+.38*sin(p.x*1.13)+.1*sin(p.x*2.68);
          float depth = p.y-shore;
          float lane = floor(p.y*6.);
          float ripple = sin(p.x*2.75+lane*4.27-uTime*1.23)+sin(p.x*1.1+lane*1.47-uTime*.52);
          albedo = mix(vec3(.263,.476,.44),vec3(.116,.292,.328),smoothstep(.23,3.7,depth));
          albedo += .016*ripple+.019*sin(p.x*1.33+p.y*2.4);
          albedo += vec3(.29,.36,.33)*smoothstep(1.53,1.96,ripple)*step(.64,fract(p.y*6.));
        }`,
      sea: `
        if (tId == 17 && N.y > .5) {
          vec2 p=vWPos.xz;
          float shore=-1.66+.34*sin(.49*p.x)+.18*sin(1.09*p.x-.4);
          float t=uTime*.81;
          float sea=shore-p.y;
          float front=sea+.24*sin(t*1.7+.51*p.x)+.063*sin(p.x*3.6-t);
          vec3 seed=fract(floor(p.xyx*12.)*vec3(.1031,.1030,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          float grain=fract((seed.x+seed.y)*seed.z);
          if (front<0.) {
            float wet=smoothstep(-.78,-.14,sea);
            vec3 sand=mix(vec3(.736,.602,.406),vec3(.595,.485,.312),wet);
            float dune=sin(p.x*1.51+p.y*.6)*cos(p.y*2.18);
            albedo=sand*(.98+.038*dune+.034*grain-.105*step(.951,grain));
          } else {
            float lane=floor(p.y*7.);
            float ripple=sin(p.x*2.6+t+lane*3.3)+sin(p.x*1.5-t*1.2+lane*.8);
            float depth=smoothstep(-.4,4.6,sea+.21*ripple);
            vec3 water=mix(vec3(.36,.609,.597),vec3(.118,.453,.554),depth);
            water=mix(water,vec3(.105,.263,.425),smoothstep(3.,12.,sea));
            float wave=sea*3.33+2.5*t+.61*sin(p.x*1.36+t)+.19*ripple;
            float foam=1.-smoothstep(.021,.184,front-.039*ripple);
            foam=max(foam,.63*smoothstep(.916,1.,sin(wave))*(1.-smoothstep(.5,3.5,sea))*(.64+.17*ripple));
            water+=.014*ripple+.026*sin(wave*.68)+.236*smoothstep(1.68,2.,ripple)*step(.58,fract(p.y*7.));
            albedo=mix(water,vec3(.762,.839,.829),foam);
          }
        }`,
    };

    const FS_POST_BY_SCENE = {
      aurora: `
      if(tId==9) {
        float snow=smoothstep(3.6,3.72,vWPos.y+.29*sin(vWPos.x*3.7)+.14*sin(vWPos.x*8.2)+N.y);
        col=mix(vec3(.156,.213,.332),vec3(.51,.648,.814),snow)*(.77+.26*N.x)*uBright;
      } else if(all(equal(vTile,vec2(15,11)))) col=col*vec3(.58,.56,.51)+vec3(.124,.132,.19);
      else if(all(equal(vTile,vec2(13,11)))) {
        vec2 p=vec2(vWPos.x/26.+.5,(2.2-vWPos.z)*.069);
        p.x+=.007*sin(vWPos.z*27.+sin(vWPos.x*1.7));
        vec4 veil=polarVeil(p);
        col=mix(col*.79,veil.rgb,veil.a*.36)+.073*smoothstep(.84,.995,sin(vWPos.z*37.+sin(vWPos.x*2.2)));
      }`,
      kiteroof: `
      if(tId==45) col=mix(col,albedo,.47);
      if(tId==3) col*=vec3(.78,.821,.79);
      if(vWPos.z>-4. && tId!=45) col/=(1.+.39*max(vec3(0.),col-.57));
      if(vWPos.z<-5.9 && vWPos.y<6.) {
        float haze=.12+.38*(1.-smoothstep(-14.,-6.,vWPos.z));
        col=mix(col,vec3(.712,.757,.792)*uBright,haze*(1.-uWinGlow*.83));
      }`,
      glowgrove: `
      float depth=1.-smoothstep(-13.,-5.,vWPos.z);
      if(tId==43) col=mix(col,albedo*.84,.36);
      if(tId==0 && vWPos.y<.14) {
        float path=abs(vWPos.x-vWPos.z*.85-1.53+.73*sin(vWPos.z*.54));
        col=mix(col,vec3(.314,.23,.225)*uBright,(1.-smoothstep(.85,1.85,path))*.65);
      }
      if(tId==44) {
        float ribs=.5+.5*cos(vLocalUv.y*12.566);
        col=mix(vec3(1.,.646,.362),vec3(1.,.887,.664),ribs)*uBright;
      }
      col=mix(col,vec3(.149,.192,.307)*uBright,depth*.53);`,
      glasshall: `
      col=col/(1.+.49*max(vec3(0.),col-.38));
      if(all(equal(vTile,vec2(7,12))) && N.y>.5) {
        float x=vWPos.x-.124*(vWPos.z+8.);
        bool side=abs(x)>4.;
        vec2 p=vec2(side?(abs(x)-7.6)/2.54:x/3.45,(vWPos.z+7.4)*.066);
        float mask=smoothstep(.0,.21,min(1.-abs(p.x),min(p.y,lancet(p.x)-p.y)));
        col=mix(col,rosePane(p,side)*.86+.18,mask*(.32-.16*uWinGlow));
      }`,
      laundry: `
      if (vWPos.z > -8.55 && vWPos.y >= 0. && vWPos.x < 11.8) {
        float lamp = min(abs(vWPos.x+7.),min(abs(vWPos.x-.5),abs(vWPos.x-7.6)));
        float pool = (1.-smoothstep(1.5,4.5,lamp))*(1.-smoothstep(-6.,5.,vWPos.z));
        col += albedo*vec3(.26,.224,.165)*(.35+.65*pool)*uWinGlow*uBright;
        float peak = max(col.r,max(col.g,col.b));
        float excess = max(0.,peak-.72);
        col *= (min(peak,.72)+excess/(1.+excess*3.5))/max(.001,peak);
      }
      if (tId == 24) {
        vec2 p = vec2(mod(vWPos.x+.125,3.35)-1.675,vWPos.y-1.78);
        float r = length(p);
        col = mix(col,vec3(.075,.167,.217),.37);
        if (vWPos.x<3.2) {
          float wave = p.y+.19+.046*sin(p.x*6.+uTime*2.1+vWPos.x-p.x);
          col = mix(col,vec3(.116,.433,.479),.56*(1.-smoothstep(-.04,.02,wave)));
          col += vec3(.28,.38,.39)*(1.-smoothstep(.004,.043,abs(wave)));
        }
        float glint = abs(p.x-.42*p.y+.52);
        col += vec3(.33,.44,.49)*(1.-smoothstep(.03,.124,glint))*smoothstep(-.1,.56,p.y);
        col += vec3(.13,.20,.24)*smoothstep(.56,.82,r);
      }`,
      karst: `
      float depth=smoothstep(-15.,-5.4,vWPos.z);
      if(tId==40) {
        float d=length(vec2(vWPos.x-.48,vWPos.y)*vec2(.38,.41));
        col=mix(vec3(.013,.023,.043),vec3(.053,.075,.093),smoothstep(.31,1.1,d));
      } else if(tId==38 || tId==39) {
        float pool=exp(-.57*max(vWPos.y,0.));
        col+=albedo*(vec3(.079,.372,.392)*pool+vec3(.268,.167,.146)*(.54+.46*N.z));
        if(tId==39) col+=vec3(.109,.086,.066)*(.53+.45*N.z);
        col*=.321+.679*depth;
      } else if(tId==16 || tId==17) {
        col=mix(col,albedo*vec3(.69,.82,.803),.72)*(.22+.78*depth);
      }`,
      nightferry: `
      if(tId==35) col=vec3(.99,.764,.426)*(.37+.62*uWinGlow);
      if(tId==17 && N.y>.5) {
        vec2 p=vWPos.xz;
        float z=floor(p.y*7.);
        float streak=sin(2.3*p.x+z*2.31+uTime*1.07)+.46*cos(p.x*4.8-z-uTime*.63)+.33*sin(z*5.37+p.x*3.);
        float lamp=min(abs(p.x+1.5),abs(p.x-7.2));
        float reflection=exp(-lamp*1.89)*exp(-.19*abs(p.y+1.))+.29*exp(-abs(p.y+5.1)*.7)*exp(-.144*abs(p.x-6.2));
        reflection+=.57*exp(-.9*abs(p.y+11.68))*pow(max(0.,cos(p.x*6.18)),4.);
        col+=vec3(.126,.181,.242)*smoothstep(1.12,1.69,streak);
        col+=vec3(.92,.547,.216)*reflection*smoothstep(.31,1.17,streak)*(.25+.75*uWinGlow);
      }`,
      garden: `
      if (all(equal(vTile,vec2(3,7)))) {
        col += albedo*vec3(.077,.094,.12)*uBright;
      }`,
      study: `
      if (vWPos.z > -8.55 && vWPos.x < 11.8 && vWPos.y >= 0.) {
        vec2 p = vWPos.xz;
        float h = p.y+8.6;
        vec2 q = vec2(p.x-6.+.31*h,vWPos.y+.46*h-5.);
        vec2 pane = (1.-smoothstep(vec2(3.9,1.58),vec2(4.37,1.94),abs(q)))
                  * (.35+.65*smoothstep(vec2(.02),vec2(.19),abs(q)));
        float slat = smoothstep(.58,.92,q.y)*(.46+.24*sin(q.y*32.));
        float diffuse = .38*exp(-dot(q*vec2(.19,.38),q*vec2(.19,.38)));
        float beam = mix(pane.x*pane.y*(1.-slat),diffuse,uRainOn)*max(0.,N.y);
        col += (mix(vec3(.235,.213,.162),vec3(.037,.059,.103),uWinGlow)*beam
              + vec3(.053,.077,.105)*albedo)*uBright;
        if (vWPos.y<.04 && N.y>.7) {
          vec2 under = vec2(min(abs(p.x+2.72),abs(p.x-4.97)),abs(p.y+.31));
          vec2 shade = 1.-smoothstep(vec2(2.3,.75),vec2(3.92,2.23),under);
          col *= (1.-.33*shade.x*shade.y)*(.62+.38*smoothstep(.0,1.8,min(p.y+8.24,11.48-p.x)));
          col *= .63+.37*smoothstep(.25,1.25,distance(p,vec2(9.92,1.4)));
        }
        if (all(equal(vTile,vec2(4,8)))) {
          float gleam = smoothstep(.83,1.,dot(N,normalize(vec3(0.,.82,.57))));
          col = (vec3(.023,.23,.18)+vec3(.03,.25,.165)*max(0.,N.y)
              + vec3(.265,.288,.22)*gleam + vec3(.012,.08,.02)*uWinGlow)*uBright;
        }
        float peak = max(col.r,max(col.g,col.b));
        float excess = max(0.,peak-.73);
        col *= (min(.73,peak)+excess/(1.+3.7*excess))/max(.001,peak);
      }`,
      cabin: `
      if (vWPos.z > -8.63 && vWPos.x < 11.84 && vWPos.y >= 0. && tId != 6 && tId != 7) {
        vec2 p = vWPos.xz;
        float light = 1.0 - uWinGlow;
        float fire = min(1.,uFireStr);
        float win = exp(-length((p-vec2(-5.3,-7.8))*vec2(.31,.24)));
        float bounce = exp(-.105*distance(p,uFirePos.xz));
        col += albedo * uBright * (vec3(.34,.155,.064)*fire*(.15+.85*uWinGlow)*bounce
             + vec3(.17,.255,.37)*win + vec3(.068,.044,.034));
        if (vWPos.y < .067 && N.y > .8) {
          vec2 pane = abs(vec2(p.x+5.3-.19*(p.y+8.6), (p.y+2.21)*.73));
          vec2 opening = (1.-smoothstep(vec2(1.87,1.32),vec2(2.28,1.72),pane))
                       * (.32+.68*smoothstep(vec2(.018),vec2(.18),pane));
          col += mix(vec3(.052,.085,.16),vec3(.32,.294,.206),light)*opening.x*opening.y*uBright;
          float edge = min(p.y+8.3,11.50-p.x);
          col *= .65+.35*smoothstep(.0,1.5,edge);
          float chair = length((p-vec2(-1.79,2.37))*vec2(.58,.73));
          float table = length((p-vec2(1.72,1.83))*vec2(.91,1.17));
          float coffee = length((p-vec2(-9.14,1.83))*vec2(.79,1.06));
          float basket = length((p-vec2(9.14,-.58))*vec2(.94,1.16));
          col *= .52+.48*smoothstep(.2,1.27,min(min(chair,table),min(coffee,basket)));
        }
        float peak = max(col.r,max(col.g,col.b));
        float shoulder = max(0.,peak-.68);
        col *= (min(peak,.68)+shoulder/(1.+shoulder*3.4))/max(.001,peak);
      }`,
    };

    const NO_GEN_W16 = new Set(['camp', 'hotspring', 'karst', 'watermill']);
    const NO_GEN_W17 = new Set(['sea', 'garden', 'pond', 'bamboo', 'desert', 'nightferry', 'hotspring', 'deep', 'karst', 'glowgrove']);
    const NO_GEN_W18 = new Set(['garden', 'pond', 'watermill']);

    function buildCuboidFSForScene(sid, detailed=false, materialOnly=false) {
      const k = (FS_HELPER_BY_SCENE[sid] || FS_PRE_BY_SCENE[sid] || FS_ALBEDO_BY_SCENE[sid] || FS_POST_BY_SCENE[sid]) ? sid : 'default';
      const wParts = [];
      if (!NO_GEN_W16.has(k)) {
        wParts.push(`if (tId == 16 && N.y > 0.5) {
        float lane = floor(vWPos.z * 2.1 + 0.5);
        float laneBand = 1.0 - smoothstep(0.08, 0.22, abs(fract(vWPos.z * 2.1) - 0.5));
        float dash = step(0.68, sin(vWPos.x * 0.95 - uTime * 2.6 + lane * 2.37) * 0.5 + 0.5);
        albedo = mix(albedo, vec3(0.86, 0.96, 1.0), laneBand * dash * 0.42);
      }`);
      }
      if (!NO_GEN_W17.has(k)) {
        wParts.push(`if (tId == 17 && N.y > 0.5) {
        float waveBand = smoothstep(0.78, 0.96, sin(vWPos.z * 1.45 - uTime * 2.2 + sin(vWPos.x * 0.45) * 0.65));
        float waveBreak = smoothstep(-0.2, 0.5, sin(vWPos.x * 1.1 + floor(vWPos.z * 0.8) * 2.1 + uTime * 0.6));
        float sparkle = step(0.92, sin(vWPos.x * 2.9 + uTime * 1.8) * cos(vWPos.z * 2.5 - uTime * 1.3));
        albedo = mix(albedo, vec3(0.90, 0.97, 1.0), clamp(waveBand * waveBreak * 0.34 + sparkle * 0.24, 0.0, 0.48));
      }`);
      }
      if (!NO_GEN_W18.has(k)) {
        wParts.push(`if (tId == 18 && N.y > 0.5) {
        float lane = floor(vWPos.x * 2.3 + 0.5);
        float laneBand = 1.0 - smoothstep(0.08, 0.24, abs(fract(vWPos.x * 2.3) - 0.5));
        float dash = step(0.66, sin(vWPos.z * 1.05 - uTime * 2.8 + lane * 2.19) * 0.5 + 0.5);
        albedo = mix(albedo, vec3(0.86, 0.96, 1.0), laneBand * dash * 0.45);
      }`);
      }
      const source = `#version 300 es
    precision highp float;
    precision highp int;
    in vec3 vWPos;
    in vec3 vFabricPos;
    in vec3 vWNrm;
    in vec3 vVNrm;
    in vec2 vLocalUv;
    flat in vec2 vTile;
    flat in float vTag;
    in float vViewZ;
    in float vAO;

    uniform sampler2D uAtlas;
    uniform float uTime;
    uniform sampler2D uGroundAO;
    uniform vec4 uBoard;
    ${COMMON_LIGHT_GLSL}

    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    ${FS_HELPER_BY_SCENE[k] || ''}
    ${detailed ? dioramaSurfaceGLSL + setSurfaceGLSL : ''}
    ${detailed && sid==='study' ? studySurfaceGLSL : ''}
    ${detailed && sid==='pond' ? pondSurfaceGLSL : ''}
    ${detailed && sid==='train' ? trainSurfaceGLSL : ''}
    ${detailed && sid==='laundry' ? laundrySurfaceGLSL : ''}
    ${detailed && landscapeMaps.has(sid) ? landscapeGLSL : ''}
    ${detailed && sid==='karst' ? grottoSurfaceGLSL : ''}
    ${detailed && sid==='kiteroof' ? kiteRoofGLSL : ''}
    ${detailed && sid==='glasshall' ? glassHallGLSL : ''}
    ${detailed && sid==='clocktower' ? clockLoftGLSL : ''}
    ${detailed && sid==='glowgrove' ? giantGroveGLSL : ''}
    ${detailed && sid==='aurora' ? auroraLakeGLSL : ''}
    ${detailed && sid==='watermill' ? millSurfaceGLSL : ''}
    ${detailed && sid==='weatherstation' ? alpineSurfaceGLSL : ''}
    ${detailed && sid==='projection' ? cinemaSurfaceGLSL : ''}
    ${detailed && (sid==='printshop'||sid==='nightferry') ? waterfrontGLSL : ''}
    ${detailed && sid==='printshop' ? letterpressSurfaceGLSL : ''}
    ${detailed && sid==='deep' ? abyssSurfaceGLSL : ''}
    ${detailed && sid==='nightferry' ? wharfSurfaceGLSL : ''}
    ${detailed && sid==='hotspring' ? onsenSurfaceGLSL : ''}
    ${detailed && sid==='desert' ? desertSurfaceGLSL : ''}
    ${detailed && sid==='greenhouse' ? greenhouseSurfaceGLSL : ''}
    ${detailed && sid==='bamboo' ? monasterySurfaceGLSL : ''}
    ${sid==='space' ? (detailed ? stationSurfaceGLSL : pixelOrbitGLSL) : ''}

    void main() {
      int tId = int(vTag + 0.5);
      if ((tId == 13 || tId == 19) && abs(vWPos.x) > 12.92) discard;
      vec3 N = normalize(vWNrm);
      ${detailed && sid==='karst' ? `
      if(tId>=64){
        if(uPondPass && (tId==76 || tId==83 || tId>=90 && tId<=94 || vWPos.y<-.56))discard;
        outColor=grotto(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='weatherstation' ? `
      if(tId>=64){
        outColor=vec4(alpineSurface(tId,N)*uBright,1.);
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='kiteroof' ? `
      if(tId>=64){
        outColor=kiteRoof(tId,N);
        outColor.rgb*=uBright;
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='glasshall' ? `
      if(tId>=64){
        outColor=glassGallery(tId,N);
        outColor.rgb*=uBright;
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='clocktower' ? `
      if(tId>=64){
        outColor=clockLoft(tId,N);
        outColor.rgb*=uBright;
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='glowgrove' ? `
      if(tId>=64){
        outColor=giantGrove(tId,N);
        outColor.rgb*=uBright;
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='aurora' ? `
      if(tId>=64){
        if(uPondPass && (tId==79||tId==76||tId==91||tId==92||vWPos.y<-.154))discard;
        outColor=polarSurface(tId,N);
        if(!uPondPass)outColor.rgb*=uBright;
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='watermill' ? `
      if(tId>=64){
        if(uPondPass && (tId==79||tId==76||vWPos.y<-.46))discard;
        outColor=millSurface(tId,N);
        if(!uPondPass)outColor.rgb*=uBright;
        outMeta=tId==79?vec4(.5,.5,1.,1.):vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='projection' ? `
      if(tId>=64){
        outColor=cinemaSurface(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='printshop' ? `
      if(tId>=64){
        outColor=letterpress(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='deep' ? `
      if(tId>=64){
        outColor=abyss(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='nightferry' ? `
      if(tId>=64){
        outColor=wharf(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='hotspring' ? `
      if(tId>=64){
        outColor=onsen(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='desert' ? `
      if(tId>=64){
        outColor=caravan(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='greenhouse' ? `
      if(tId>=64){
        outColor=orangery(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='bamboo' ? `
      if(tId>=64){
        if(uPondPass && (tId==76||tId==90||vWPos.y<.061))discard;
        outColor=monastery(tId,N);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='laundry' ? `
      if(tId>=64) {
        outColor=tId>=93 && tId<=95 ? washGlass(tId,N) : vec4(coinWash(tId,N),1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='study' ? `
      if(tId>=64) {
        outColor=vec4(readingRoom(tId,N),1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='pond' ? `
      if(tId>=64){
        if(uPondPass && (tId==76||vWPos.y<-.14))discard;
        outColor=vec4(lotusPond(tId,N),1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='train' ? `
      if(tId>=64) {
        outColor=vec4(railCar(tId,N),1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${detailed && sid==='space' ? `
      if(tId>=64) {
        outColor=vec4(cockpit(tId,N),1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      ${!detailed && sid==='space' ? `
      if(tId==43||tId==44||((tId==20||tId==21)&&uPixelOrbit!=2)){
        outColor=vec4(pixelWorld(tId,vWPos,N)*uBright,1.);
        outMeta=vec4(normalize(vVNrm)*.5+.5,clamp(vViewZ/86.,0.,1.));
        return;
      }` : ''}
      #if ${materialOnly ? 0 : 1}
      ${FESTIVAL_SURFACES}
      ${FS_PRE_BY_SCENE[k] || ''}
      vec2 uvIn = vLocalUv;
      if (tId == 16) {
        uvIn += vec2(-uTime * 0.48, sin(vWPos.x * 0.7 + uTime * 1.5) * 0.04);
      } else if (tId == 17) {
        uvIn += vec2(sin(vWPos.z * 0.85 + uTime * 1.1) * 0.06, -uTime * 0.24);
      } else if (tId == 18) {
        uvIn += vec2(sin(vWPos.z * 0.9 + uTime * 1.4) * 0.04, -uTime * 0.52);
      }
      vec2 fuv = fract(uvIn);
      vec2 atlasUv = (vTile * 16.0 + clamp(fuv * 16.0, 0.25, 15.75)) / 256.0;
      vec3 albedo = texture(uAtlas, atlasUv).rgb;
      if (all(equal(vTile, vec2(0,3))) && tId == 11 && N.y > .5) {
        vec3 seed = fract(floor(vWPos.xzx * 10.) * vec3(.1031,.1030,.0973));
        seed += dot(seed, seed.yzx + 33.33);
        albedo *= .984 + fract((seed.x + seed.y) * seed.z)*.032;
      }
      if (all(equal(vTile, vec2(${farmTiles.grassTop.join(',')}))) && N.y > 0.5) {
        vec2 p = floor(vWPos.xz * 8.0) / 8.0;
        float meadow = sin(p.x * .75 + sin(p.y * 1.2)) * cos(p.y * .65 - p.x * .37);
        vec3 seed = fract(floor(p.xyx * vec3(4.,8.,4.)) * vec3(.1031,.1030,.0973));
        seed += dot(seed, seed.yzx + 33.33);
        float blades = fract((seed.x + seed.y) * seed.z);
        albedo *= 1.0 + .052 * meadow + .074 * step(.96, blades) - .05 * step(blades, .035);
      }
      ${FS_ALBEDO_BY_SCENE[k] || ''}
      ${wParts.join(' else ')}
      float ao = 1.0;
      {
        bool isDetail = vAO > 1.5;
        ao = isDetail ? 1.0 : vAO;
        if (!isDetail) {
          if (N.y > 0.5 && vWPos.y > -0.02 && (vWPos.y < 0.06 || all(equal(vTile, vec2(1,3))))) {
            ao *= texture(uGroundAO, (vWPos.xz - uBoard.xy) / uBoard.zw).r;
          }
          if (abs(N.y) < 0.5 && vWPos.y > -0.05) ao *= mix(0.74, 1.0, smoothstep(0.0, 0.65, vWPos.y));
        }
      }
      ${detailed ? `
      if (tId>=60 && tId<=62) {
        vec2 p=vLocalUv;
        if(uReal) {
          vec4 leaves=texture(uScans,vec3(p,float(tId-46)),-.72);
          if(leaves.a<.37)discard;
          albedo=leaves.rgb/max(.4,leaves.a);
          if(tId==61)albedo*=vec3(.41,.53,.56);
          else if(tId==60)albedo*=vec3(.56,.63,.61);
        } else {
          float width=sin(p.y*3.14159)*(.35+.08*sin(p.y*36.+vWPos.x*4.));
          if(tId==61)width=.46*p.y;
          if(abs(p.x-.5)>width)discard;
          albedo*=.72+.21*p.y;
        }
        N=normalize(vec3(N.x*.18,1.,N.z*.18));
        if(uSceneIdx==16)albedo=mix(albedo,vec3(.76,.835,.88),.44);
      }
      if(tId>=64)brush(tId,albedo,N);
      float sun=visibility(vWPos,N);
      vec3 glints=finishSurface(tId,N,albedo,sun);
      ao=mix(.22,1.,ao);
      vec3 col=shadeWorld(albedo,vWPos,N,ao,vTag,vFabricPos,sun)+glints*ao;
      ` : 'vec3 col=shadeWorld(albedo,vWPos,N,ao,vTag,vFabricPos,1.);'}

      if(tId==8 && N.y>.5) {
        float shim=sin(vWPos.z*32.+sin(vWPos.x*6.+uTime*1.7));
        col=mix(vec3(.43,.56,.61),vec3(.115,.165,.244),uWinGlow)*(.97+.075*shim)*uBright;
      }
      ${FS_POST_BY_SCENE[k] || ''}
      ${detailed ? `
      if(tId==63 || (tId>=60 && tId<=61)){
        float fog=smoothstep(11.,31.,length(vWPos.xz));
        if(tId==63 && uSceneIdx!=20 && vWPos.y>.06) {
          if(uSceneIdx==6) col=vec3(.84,.655,.43)*(.8+.06*vWPos.y)*uBright;
          else if(uSceneIdx==12) col*=.24;
          else if((vTile.y==15. && vTile.x>=9.) || uSceneIdx==16)
            col=mix(vec3(.241,.385,.399),uSkyCol,.36+.26*fog)*uBright;
        }
        col=mix(col,uSkyCol*uBright, uSceneIdx==12 ? .04 : .04+.28*fog);
      }
      if(tId==58) col+=albedo*.135*uBright;
      if(uReal) {
        vec3 film=max(vec3(.0),col);
        col=film*(1.13+.24*film)/(1.+.39*film);
        col=mix(col,uSkyCol*uBright,.143*smoothstep(7.,16.,-vWPos.z));
      }
      {
        ${setLighting[sid] || ''}
      }
      if(tId==67)col=vPaint*vec3(1.34,1.25,1.12)*(.85+.22*uBright);
      if(tId==70 && uSceneIdx!=3)col=mix(col,vPaint*vec3(1.3,1.02,.64),.21+.74*uWinGlow);
      if(tId==75)col=vPaint*uBright;` : ''}
      float alpha = int(vTag + 0.5) == 7 ? 0.82 : 1.0;
      outColor = vec4(col, alpha);
      outMeta = vec4(normalize(vVNrm) * 0.5 + 0.5, clamp(vViewZ / 86.0, 0.0, 1.0));
      #else
      discard;
      #endif
    }`;
      return materialOnly ? compactScanShader(source,sid) : source;
    }

    const splatVS = `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNrm;
    layout(location=2) in vec3 aCol;
    layout(location=3) in vec3 aExtra;

    uniform mat4 uVP;
    uniform mat4 uV;
    uniform float uPointScale;
    uniform int uIsOrtho;
    uniform float uFireOn;
    uniform float uRainOn;

    out vec3 vWPos;
    out vec3 vWNrm;
    out vec3 vVNrm;
    out vec3 vCol;
    out float vAo;
    flat out float vTag;
    out float vViewZ;

    void main() {
      int et = int(aExtra.z + 0.5);
      if ((et == 6 && uFireOn < 0.5) || (et == 8 && uRainOn < 0.5)) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        return;
      }
      vec4 vp = uV * vec4(aPos, 1.0);
      vWPos = aPos;
      vWNrm = normalize(aNrm);
      vVNrm = normalize(mat3(uV) * aNrm);
      vCol = aCol;
      vAo = aExtra.y;
      vTag = aExtra.z;
      vViewZ = -vp.z;
      gl_Position = uVP * vec4(aPos, 1.0);
      float dist = max(1.0, -vp.z);
      float sz = uIsOrtho == 1 ? aExtra.x * uPointScale : aExtra.x * uPointScale / dist;
      gl_PointSize = clamp(sz, 1.5, 22.0);
    }`;

    const splatFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec3 vWPos;
    in vec3 vWNrm;
    in vec3 vVNrm;
    in vec3 vCol;
    in float vAo;
    flat in float vTag;
    in float vViewZ;

    ${COMMON_LIGHT_GLSL}
    ${pixelOrbitGLSL}

    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;

    void main() {
      vec2 pc = gl_PointCoord * 2.0 - 1.0;
      if (dot(pc, pc) > 1.0) discard;
      vec3 N = normalize(vWNrm);
      float dome = 0.93 + 0.10 * (1.0 - dot(pc, pc));
      vec3 col = shadeWorld(vCol * dome, vWPos, N, vAo, vTag, vWPos, 1.);
      int planetTag=int(vTag+.5);
      if(uPixelOrbit>=0&&(planetTag==20||planetTag==21||planetTag==43||planetTag==44)){
        vec3 center=planetTag==21?vec3(6.66,4.27,-9.48):vec3(-2.04,3.46,-10.16);
        col=pixelWorld(planetTag,vWPos,normalize(vWPos-center))*uBright*dome;
      }
      float alpha = int(vTag + 0.5) == 7 ? 0.82 : 1.0;
      outColor = vec4(col, alpha);
      outMeta = vec4(normalize(vVNrm) * 0.5 + 0.5, clamp(vViewZ / 86.0, 0.0, 1.0));
    }`;

    // 3D 实时行走宠物立牌着色器（3 层挤出立体厚度 + 真实昼夜/篝火/提灯光照）
    const petVS = `#version 300 es
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 endpoints;
    layout(location=2) in vec4 heights;
    layout(location=3) in vec4 uvBounds;
    uniform mat4 uVP;
    uniform mat4 uV;
    out vec3 vWPos;
    out vec2 vUv;
    out float vShade;
    out float vViewZ;
    out float vGlow;
    void main() {
      vec2 xz = corner.x>0. ? endpoints.zw : endpoints.xy;
      vec3 aPos = vec3(xz.x,corner.y>0. ? heights.y : heights.x,xz.y);
      vec4 vp = uV * vec4(aPos, 1.0);
      vWPos = aPos;
      vUv = vec2(corner.x>0. ? uvBounds.z : uvBounds.x,corner.y>0. ? uvBounds.w : uvBounds.y);
      vShade = heights.z;
      vViewZ = -vp.z;
      vGlow = step(1.5, heights.w);
      gl_Position = uVP * vec4(aPos, 1.0);
    }`;

    const petFS = `#version 300 es
    precision highp float;
    precision highp int;
    #define MAX_EXTRA_LIGHTS 24
    in vec3 vWPos;
    in vec2 vUv;
    in float vShade;
    in float vViewZ;
    in float vGlow;
    uniform sampler2D uPetAtlas;
    uniform vec3 uSunCol;
    uniform vec3 uSkyCol;
    uniform vec3 uGroundCol;
    uniform vec3 uFirePos;
    uniform float uFireStr;
    uniform vec3 uLanternPos;
    uniform float uLanternStr;
    uniform int uExtraLightCount;
    uniform vec4 uExtraLightPos[MAX_EXTRA_LIGHTS];
    uniform vec4 uExtraLightCol[MAX_EXTRA_LIGHTS];
    uniform float uBright;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      vec4 tex = texture(uPetAtlas, vUv);
      if (tex.a < 0.5) discard;
      // 宠物自带明亮可爱的像素上色，随昼夜/篝火/提灯/窗光/摆件光柔和融入 3D 氛围光
      vec3 amb = mix(uGroundCol, uSkyCol, 0.65) + uSunCol * 0.58;
      amb = clamp(amb, vec3(0.36, 0.42, 0.54), vec3(1.12, 1.08, 1.04));
      // 自发光摆件在夜晚保持自身灯芯清澈明亮，不被夜色压灰，也不被自身点光源过曝
      float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      float selfBoost = vGlow * (0.28 + 0.68 * smoothstep(0.40, 0.80, lum));
      vec3 baseLit = mix(amb * vShade, vec3(1.04), selfBoost);
      vec3 col = tex.rgb * baseLit;
      vec3 extraPet = vec3(0.0);
      if (uFireStr > 0.02) {
        float dF = length(uFirePos - vWPos);
        extraPet += vec3(1.0, 0.62, 0.26) * (uFireStr * 1.05 / (1.0 + dF * dF * 0.26));
      }
      if (uLanternStr > 0.02) {
        float dL = length(uLanternPos - vWPos);
        extraPet += vec3(1.0, 0.78, 0.38) * (uLanternStr * 0.88 / (1.0 + dL * dL * 0.68));
      }
      for (int i = 0; i < MAX_EXTRA_LIGHTS; i++) {
        if (i >= uExtraLightCount) break;
        vec4 lp = uExtraLightPos[i];
        vec4 lc = uExtraLightCol[i];
        float dE = length(lp.xyz - vWPos);
        float rad = max(lp.w, 0.5);
        if (dE < rad && lc.w > 0.01) {
          float edgeFade = 1.0 - smoothstep(rad * 0.35, rad, dE);
          float fall = edgeFade / (1.0 + dE * dE * 0.52);
          extraPet += lc.rgb * (fall * lc.w * 0.85);
        }
      }
      float recvK = mix(1.0, 0.20, vGlow);
      col += tex.rgb * (extraPet / (vec3(1.0) + extraPet * 0.90)) * recvK;
      // 保留宠物原有像素描边与细节，alpha=0.88 避免二次粗描边糊掉小宠物五官
      outColor = vec4(col * uBright, 0.88);
      outMeta = vec4(0.5, 0.75, 0.85, clamp(vViewZ / 86.0, 0.0, 1.0));
    }`;

    // 宠物脚下接地阴影 + 3D 地面点击波纹着色器
    const shadowVS = `#version 300 es
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 bounds;
    layout(location=2) in vec2 ground;
    uniform mat4 uVP;
    out vec2 vUv;
    out float vKind;
    void main() {
      vec3 aPos = vec3(corner.x>0. ? bounds.z : bounds.x, ground.x, corner.y>0. ? bounds.w : bounds.y);
      vUv = corner;
      vKind = ground.y;
      gl_Position = uVP * vec4(aPos, 1.0);
    }`;

    const shadowFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec2 vUv;
    in float vKind;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      if (vKind > 0.5) {
        // 金色点击波纹环
        if (r > 1.0 || r < 0.72) discard;
        outColor = vec4(1.0, 0.86, 0.44, 0.80);
        outMeta = vec4(0.5, 1.0, 0.5, 0.2);
      } else {
        if (r > 1.0) discard;
        outColor = vec4(0.08, 0.11, 0.15, 0.34 * (1.0 - r * r * 0.5));
        outMeta = vec4(0.5, 1.0, 0.5, 0.5);
      }
    }`;

    const weatherVS = `#version 300 es
    layout(location=0) in vec4 aSeed;
    layout(location=1) in float aSize;
    uniform vec2 uResolution;
    uniform float uRainStrength;
    out vec2 vRainUv;
    flat out vec2 vDrop;
    uniform mat4 uVP;
    uniform float uTime;
    uniform int uWeatherMode; // 0=雨丝 1=雪花 2=樱花花瓣
    uniform float uMinZ;
    uniform float uMaxZ;
    void main() {
      float zNorm = clamp((aSeed.z - (-15.0)) / 26.0, 0.0, 1.0);
      float zBase = mix(uMinZ, uMaxZ, zNorm);
      vDrop=vec2(0.);
      vRainUv=vec2(0.);
      if (uWeatherMode==0) {
        // 每次落地换一个落点。风、轨迹和拖尾共用同一方向。
        // 雨量渐变只改密度和明暗，避免累计时间被变速放大造成雨滴跳位。
        float speed=mix(8.1,14.7,aSize);
        float elapsed=uTime+aSeed.y*2.1;
        float flight=11.4/speed;
        float cycle=flight+.245;
        float dropIndex=floor(elapsed/cycle);
        float age=elapsed-dropIndex*cycle;
        float hitTime=elapsed-age+flight-aSeed.y*2.1;
        float wind=.083+.046*sin(hitTime*.85)+.022*sin(zBase*.68+hitTime);
        float x=mod(aSeed.x+dropIndex*9.93+13.,26.)-13.;
        float z=mix(uMinZ,uMaxZ,fract(zNorm+dropIndex*.397));
        vec2 uv=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
        vRainUv=uv;
        vec3 impact=vec3(x,.036,z);
        float phase=(age-flight)/.245;
        float brightness=(.22+.421*aSize)*(.72+.28*uRainStrength);
        float fade=smoothstep(0.,1.15,13.-abs(x));
        if (phase<0.) {
          float height=(flight-age)*speed;
          float trail=mix(.18,.61,aSize)*(.72+.48*aSeed.w);
          float h=height+trail*(uv.y*.5+.5);
          vec4 clip=uVP*vec4(impact+vec3(-wind*h,h,h*.027),1.);
          clip.x+=uv.x*clip.w*2.*(.76+.59*aSize)/uResolution.x;
          gl_Position=clip;
          vDrop=vec2(-1.,brightness*fade*(1.-smoothstep(8.45,11.4,height)));
        } else {
          // 一部分落点泛起细小水纹，其余雨滴直接消失。
          float r=(.079+.156*phase)*(.71+.46*aSize);
          gl_Position=uVP*vec4(impact+vec3(uv.x*r,0.,uv.y*r),1.);
          vDrop=vec2(phase,step(.54,aSeed.w)*fade*brightness);
        }
        return;
      }
      float spd = uWeatherMode == 1 ? 0.65 : 0.72;
      float y = mod(aSeed.y - uTime * spd - aSeed.w * 10.0, 10.0) + 0.12;
      float x = aSeed.x;
      float z = zBase;
      if (uWeatherMode == 1) {
        x += sin(uTime * 1.4 + aSeed.w * 12.0) * 0.46;
        z = clamp(z + cos(uTime * 1.1 + aSeed.w * 9.0) * 0.28, uMinZ, uMaxZ);
      } else if (uWeatherMode == 2) {
        // 樱花花瓣斜向轻盈飘舞
        x = mod(aSeed.x + uTime * 0.75 + sin(uTime * 1.9 + aSeed.w * 14.0) * 0.65 + 13.0, 26.0) - 13.0;
        z = clamp(z + cos(uTime * 1.5 + aSeed.w * 11.0) * 0.50, uMinZ, uMaxZ);
      }
      gl_Position = uVP * vec4(x, y, z, 1.0);
      gl_PointSize = uWeatherMode == 2 ? 3.2 : 2.4;
    }`;

    const weatherFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec2 vRainUv;
    flat in vec2 vDrop;
    uniform float uNight;
    uniform int uWeatherMode;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      if (uWeatherMode == 2) {
        vec2 uv=gl_PointCoord-.5;
        float radius=length(vec2(uv.x-.54*uv.y,uv.y*.75));
        outColor = vec4(1.0, 0.75, 0.85, .89*(1.-smoothstep(.23,.48,radius)));
      } else if (uWeatherMode == 1) {
        outColor = vec4(0.96, 0.98, 1.0, 0.82);
      } else {
        float a=vDrop.y;
        if(vDrop.x<0.) {
          float along=vRainUv.y*.5+.5;
          a*=(1.-smoothstep(.03,1.,abs(vRainUv.x)))*(1.-along*.95)*smoothstep(0.,.12,along);
        } else {
          float d=length(vRainUv);
          a*=(1.-vDrop.x)*(1.-smoothstep(.045,.295,abs(d-.72)));
        }
        outColor=vec4(mix(vec3(.84,.93,.978),vec3(.51,.664,.83),uNight),a);
      }
      outMeta = vec4(0.5, 0.5, 1.0, 0.05);
    }`;

    // 海边灯塔 3D 体积旋转光束着色器
    const beamVS = `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec2 aUv;
    uniform mat4 uVP;
    uniform vec3 uOrigin;
    uniform float uAngle;
    out vec2 vUv;
    void main() {
      float c = cos(uAngle), s = sin(uAngle);
      vec3 p = vec3(aPos.x * c + aPos.z * s, aPos.y, -aPos.x * s + aPos.z * c) + uOrigin;
      vUv = aUv;
      gl_Position = uVP * vec4(p, 1.0);
    }`;

    const beamFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec2 vUv;
    uniform float uStrength;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      float along = 1.0 - smoothstep(0.0, 1.0, vUv.x);
      float edge = 1.0 - smoothstep(0.08, 1.0, abs(vUv.y));
      float a = along * along * edge * uStrength;
      if (a < 0.01) discard;
      outColor = vec4(1.0, 0.93, 0.52, clamp(a, 0.0, 0.78));
      outMeta = vec4(0.5, 0.5, 1.0, 0.02);
    }`;

    const postVS = `#version 300 es
    out vec2 vUv;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      vUv = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;

    const postFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec2 vUv;
    uniform sampler2D uColorTex;
    uniform sampler2D uMetaTex;
    uniform vec2 uTexSize;
    uniform bool uYard;
    uniform float uFocus;
    uniform float uFocusScale;
    uniform vec4 uChimney;
    uniform int uOutline;
    uniform int uDither;
    uniform vec3 uSkyTop;
    uniform vec3 uSkyBot;
    uniform vec2 uFireScreen;
    uniform float uFireGlow;
    uniform vec2 uLanternScreen;
    uniform float uLanternGlow;
    #define MAX_GLOW_HALOS 16
    uniform int uGlowCount;
    uniform vec4 uGlowScreen[MAX_GLOW_HALOS]; // xy = uv, z = sharpness, w = strength
    uniform vec4 uGlowCol[MAX_GLOW_HALOS];    // rgb = color, w = viewZNorm (depth occlusion)
    uniform float uStarVis;
    uniform bool uPolarSky;
    uniform float uSkyClarity;
    uniform vec2 uViewportSize;
    uniform float uTime;
    uniform float uBright;

    out vec4 fragColor;

    float bayer4(vec2 p) {
      ivec2 c = ivec2(p) & 3;
      int x = c.x, y = c.y;
      int xy = x ^ y;
      int b = ((xy & 1) << 3) | ((y & 1) << 2) | (((xy >> 1) & 1) << 1) | ((y >> 1) & 1);
      return (float(b) + 0.5) / 16.0 - 0.5;
    }

    // 固定星位，星等、色温和闪烁相位分别取样，避免整片星空同步明灭。
    vec3 skyHash(vec2 cell) {
      vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
      p += dot(p, p.yxz + 33.33);
      return fract((p.xxy + p.yzz) * p.zyx);
    }

    float skyNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0 - 2.0*f);
      return mix(mix(skyHash(i).x, skyHash(i+vec2(1,0)).x, f.x),
                 mix(skyHash(i+vec2(0,1)).x, skyHash(i+1.0).x, f.x), f.y);
    }

    vec3 starLayer(vec2 p, float density, float pixel, bool bright) {
      vec2 grid = p * density;
      vec2 cell = floor(grid);
      vec3 seed = skyHash(cell);
      vec2 delta = (fract(grid) - mix(vec2(.15), vec2(.85), seed.xy)) / density;
      float d2 = dot(delta, delta);
      float power = seed.z * seed.z;
      float radius = bright ? .00088 + .00085 * power : .00049 + .00038 * power;
      float width2 = radius*radius + .25*pixel*pixel;
      if (d2 > width2 * (bright ? 85.0 : 6.0)) return vec3(0);
      float core = exp(-d2 / width2) * radius * inversesqrt(width2);
      if (!bright) return vec3(.76,.85,1.) * core * (.065 + .27 * power);

      vec3 r = skyHash(cell + vec2(77, 291));
      vec3 tint = mix(vec3(.69,.82,1.), vec3(1.,.97,.90), r.x);
      tint = mix(tint, vec3(1.,.78,.59), smoothstep(.85,1.,r.x));
      float phase = r.y * 6.283185;
      float t = uTime * (.72 + r.z * 1.32);
      float shimmer = 1.0 + .055*sin(t + phase) + .032*sin(t*2.37 + r.x*31.0);
      float glow = .115 * power * exp(-d2 / (width2 * 14.0));
      return tint * (core + glow) * (.28 + .68 * power) * shimmer;
    }

    vec3 nightSky(vec3 sky, float pixel) {
      if (vUv.y <= .19) return sky;
      // 以视口高度为尺度，避免切换场景像素精度时重新排列星星。
      vec2 p = vec2((vUv.x - .5) * uViewportSize.x / uViewportSize.y, vUv.y);
      float altitude = smoothstep(.19, .83, p.y);
      vec2 q = vec2(p.x, p.y - .43*p.x - .94);
      float cloud = skyNoise(q*6.0) * .55 + skyNoise(q*17.0) * .30 + skyNoise(q*47.0) * .15;
      float offset = q.y + .11*(cloud-.5) + .075*p.x*p.x;
      float band = exp(-offset*offset*42.0) * cloud*cloud;
      vec3 stars = starLayer(p, 54.0, pixel, false) * (.68 + 2.7*band)
                 + starLayer(p+1.73, 16.0, pixel, true);
      sky *= mix(vec3(1.), vec3(.56,.66,.82), smoothstep(.24,1.,p.y));
      sky += vec3(.092,.11,.17) * band * uSkyClarity;
      return sky + stars * altitude * uSkyClarity;
    }

    ${flightSkyGLSL}
    void main() {
      vec2 pxCoord = floor(vUv * uTexSize);
      vec2 uv = (pxCoord + 0.5) / uTexSize;
      vec2 texel = 1.0 / uTexSize;

      vec4 base = texture(uColorTex, uv);
      vec4 meta = texture(uMetaTex, uv);
      if(uFocus>0. && base.a>.5) {
        // Circle of confusion based on actual view-space depth. Keep the yard in focus.
        float depth=meta.a*86.;
        float blur=smoothstep(5.,14.,abs(depth-uFocus))*min(2.6,uTexSize.y*.003);
        blur*=uFocusScale;
        if(blur>.3) {
          vec3 acc=base.rgb;
          for(int i=0;i<8;i++) {
            float angle=float(i)*2.4;
            vec2 offset=texel*vec2(cos(angle),sin(angle))*blur*sqrt(float(i+1)*.125);
            acc+=texture(uColorTex,uv+offset).rgb;
          }
          base.rgb=acc/9.;
        }
      }
      if(uYard && base.a>.5) {
        // Filter subpixel foliage and glints, leaving the original pixel modes untouched.
        vec4 a = textureOffset(uColorTex,uv,ivec2(-1,0));
        vec4 b = textureOffset(uColorTex,uv,ivec2(1,0));
        vec4 c = textureOffset(uColorTex,uv,ivec2(0,-1));
        vec4 d = textureOffset(uColorTex,uv,ivec2(0,1));
        vec4 neighbours = (a+b+c+d)*.25;
        vec3 mean = neighbours.rgb;
        // Transparent neighbours belong to the panorama, not black geometry.
        if(uRoofSky.x>0. && neighbours.a<1.)
          mean+=(1.-neighbours.a)*clamp(roofPanorama(uv)*uBright,0.,1.);
        base.rgb = mix(base.rgb,mean,.31+.27*smoothstep(.11,.54,length(base.rgb-mean)));
      }
      bool isBg = base.a < 0.5;

      vec3 sky = mix(uSkyBot, uSkyTop, clamp(uv.y * 1.08, 0.0, 1.0));
      float night = isBg ? smoothstep(.10, 1., uStarVis) : 0.0;
      if (isBg && uRoofSky.x>0.) {
        sky=roofPanorama(uv);
      } else if (isBg && uFlightSky) {
        sky=flightSky(uv);
      } else if (night > 0.0) {
        vec3 gradient = mix(uSkyBot, uSkyTop, vUv.y);
        sky = mix(sky, nightSky(gradient, 1.0 / uViewportSize.y), night);
      }
      // 天空与场景受光面同步变亮/变暗，场景本体的倍率在 shadeWorld 里按材质标签处理
      sky = clamp(sky * uBright, 0.0, 1.0);

      // 极光和雨丝混合时保留背景的零 alpha，合成天空时补回其预乘颜色。
      vec3 col = isBg ? sky : base.rgb;
      if(isBg && uPolarSky) col+=base.rgb*uBright;
      else if(isBg && uSkyClarity<.5) col+=base.rgb*(1.-sky)*.63;

      if (uOutline == 1 && base.a > 0.95) {
        vec4 cL = texture(uColorTex, uv + vec2(-texel.x, 0.0));
        vec4 cR = texture(uColorTex, uv + vec2( texel.x, 0.0));
        vec4 cU = texture(uColorTex, uv + vec2(0.0,  texel.y));
        vec4 cD = texture(uColorTex, uv + vec2(0.0, -texel.y));

        vec4 mL = texture(uMetaTex, uv + vec2(-texel.x, 0.0));
        vec4 mR = texture(uMetaTex, uv + vec2( texel.x, 0.0));
        vec4 mU = texture(uMetaTex, uv + vec2(0.0,  texel.y));
        vec4 mD = texture(uMetaTex, uv + vec2(0.0, -texel.y));

        bool borderBg = (cL.a < 0.5 || cR.a < 0.5 || cU.a < 0.5 || cD.a < 0.5);
        float d = meta.a;
        float dDiff = max(max(mL.a - d, mR.a - d), max(mU.a - d, mD.a - d));
        vec3 n = meta.rgb * 2.0 - 1.0;
        vec3 nL = mL.rgb * 2.0 - 1.0;
        vec3 nU = mU.rgb * 2.0 - 1.0;
        float nEdge = length(n - nL) + length(n - nU);

        if (borderBg) {
          col = mix(col * 0.36, vec3(0.102, 0.110, 0.173), 0.72);
        } else if (dDiff > 0.020) {
          col = mix(col * 0.44, vec3(0.102, 0.110, 0.173), 0.58);
        } else if (nEdge > 0.58) {
          bool convex = (dot(n - nU, vec3(0.0, 1.0, 0.3)) > 0.05) || (dot(n - nL, vec3(-1.0, 0.3, 0.2)) > 0.05);
          col = convex ? col * 1.09 : col * 0.85;
        }
      }

      vec2 asp = vec2(uTexSize.x / uTexSize.y, 1.0);
      if (uFireGlow > 0.04) {
        float dF = length((uv - uFireScreen) * asp);
        col += vec3(1.0, 0.56, 0.20) * (exp(-dF * 7.8) * 0.28 * uFireGlow);
      }
      if (uLanternGlow > 0.04) {
        float dL = length((uv - uLanternScreen) * asp);
        col += vec3(1.0, 0.74, 0.34) * (exp(-dL * 11.0) * 0.25 * uLanternGlow);
      }
      // 多色冷暖发光光晕（窗光氛围溢散 + 发光小摆件由内向外衰减光晕，含柔和深度遮挡与防过曝压缩）
      vec3 haloAcc = vec3(0.0);
      for (int i = 0; i < MAX_GLOW_HALOS; i++) {
        if (i >= uGlowCount) break;
        vec4 gs = uGlowScreen[i];
        vec4 gc = uGlowCol[i];
        if (gs.w < 0.02) continue;
        vec2 delta = (uv - gs.xy) * asp;
        if (dot(delta,delta) > .102401) continue;
        float dg = length(delta);
        if (dg > 0.32) continue;
        float occ = isBg ? 1.0 : smoothstep(-0.045, 0.025, meta.a - gc.w);
        float outer = exp(-dg * gs.z);
        float core = exp(-dg * gs.z * 2.8);
        haloAcc += gc.rgb * (outer * 0.16 + core * 0.14) * gs.w * (0.28 + 0.72 * occ);
      }
      col += haloAcc / (vec3(1.0) + haloAcc * 1.15);
      if (uChimney.w>0. && uv.y>uChimney.y && meta.a>uChimney.z-.006) {
        vec2 q = (uv-uChimney.xy)*asp/uChimney.w;
        if(q.y<3.5 && abs(q.x)<2.7) {
          q.x -= .18*q.y + .15*q.y*sin(1.6*q.y-uTime*.64);
          float plume = skyNoise(q*vec2(2.7,1.8)-vec2(0.,uTime*1.4));
          float r = (.18+.29*q.y)*(.65+.74*plume);
          float vapour = exp(-q.x*q.x/(r*r))*plume*(1.-smoothstep(.0,3.5,q.y));
          col = mix(col, mix(vec3(.78,.8,.82),uSkyBot,.5)*uBright, vapour*.34);
        }
      }

      if(uFlightMist)col=flyingMist(col,uv,isBg?1.:meta.a);
      if (uDither == 1 && night < 1.0) {
        float b = bayer4(pxCoord);
        float levels = 20.0;
        vec3 quantized = floor(clamp(col, 0.0, 1.0) * levels + b * 0.85 + 0.5) / levels;
        col = mix(quantized, col, night);
      } else {
        col = clamp(col, 0.0, 1.0);
      }

      if(uFocus>0.) {
        float lum=dot(col,vec3(.25,.65,.10));
        col=mix(vec3(lum),col,.75);
        col=col*.96+vec3(.024,.028,.032);
        col*=1.-.26*dot(uv-.5,uv-.5);
      }
      fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`;

    // 烘焙光影风格用：把同一批构件沿太阳方向压到地表，形成平面投影阴影
    const castShadowVS = makeSceneVS(false)
      .replace('uniform mat4 uVP;', 'uniform mat4 uVP;\n    uniform vec3 uSunDir;\n    uniform float uFloorY;')
      .replace('out float vAO;', 'out float vAO;\n    out float vSrcY;')
      .replace('gl_Position = uVP * vec4(p, 1.0);', `
      int sTag = int(aTag + 0.5);
      int sPart = int(aPart + 0.5);
      if (sTag == 6 || sTag == 7 || sTag == 8 || sPart == 19 || sPart == 20) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vSrcY = p.y - uFloorY;
      vec3 sp = p - uSunDir * (max(vSrcY - 0.03, 0.0) / max(uSunDir.y, 0.08));
      vWPos = sp;
      gl_Position = uVP * vec4(sp, 1.0);`);
    const castShadowFS = `#version 300 es
    precision highp float;
    in vec3 vWPos;
    in float vSrcY;
    uniform vec4 uBoard;
    uniform float uShadowA;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      if (vSrcY < 0.06) discard;
      if (vWPos.x < uBoard.x || vWPos.x > uBoard.x + uBoard.z || vWPos.z < uBoard.y || vWPos.z > uBoard.y + uBoard.w) discard;
      outColor = vec4(0.09, 0.13, 0.25, uShadowA);
      outMeta = vec4(0.0);
    }`;

    shaderSrcs = { makeSceneVS, buildCuboidFSForScene, splatVS, splatFS, weatherVS, weatherFS, beamVS, beamFS };
    cuboidVSObj = compileRaw(gl.VERTEX_SHADER, makeSceneVS(false));
    const initKey = (FS_HELPER_BY_SCENE[currentSceneId] || FS_PRE_BY_SCENE[currentSceneId] || FS_ALBEDO_BY_SCENE[currentSceneId] || FS_POST_BY_SCENE[currentSceneId]) ? currentSceneId : 'default';
    cuboidProg = linkDeferred(cuboidVSObj, buildCuboidFSForScene(currentSceneId));
    cuboidProgCache.set(initKey, cuboidProg);
    // 并行提交首批 5 个核心着色器链接（splat/weather/beam 延后至真正用到时再按需编译！）
    castShadowProg = linkDeferred(castShadowVS, castShadowFS);
    petProg = linkDeferred(petVS, petFS);
    shadowProg = linkDeferred(shadowVS, shadowFS);
    postProg = linkDeferred(postVS, postFS);
    emptyVao = gl.createVertexArray();
  }

  function prefetchCuboidProg(sid) {
    if (!shaderSrcs) return;
    const k = (sid === 'farm' || sid === 'town') ? 'default' : sid;
    if (!cuboidProgCache.has(k)) {
      cuboidProgCache.set(k, linkDeferred(cuboidVSObj, shaderSrcs.buildCuboidFSForScene(sid)));
    }
    return cuboidProgCache.get(k);
  }
  function getCuboidProg(sid) {
    const program = verifyProg(prefetchCuboidProg(sid));
    for (const [key, other] of cuboidProgCache) {
      if (cuboidProgCache.size <= 4) break;
      if (!other._checked || other === program) continue;
      gl.deleteProgram(other);
      cuboidProgCache.delete(key);
    }
    return program;
  }
  function ensureSplatProg(defer = false) {
    if (!splatProg) splatProg = linkDeferred(shaderSrcs.splatVS, shaderSrcs.splatFS);
    return defer ? splatProg : verifyProg(splatProg);
  }
  function ensureWeatherProg(defer = false) {
    if (!weatherProg) {
      buildWeatherParticles();
      weatherProg = linkDeferred(shaderSrcs.weatherVS, shaderSrcs.weatherFS);
    }
    return defer ? weatherProg : verifyProg(weatherProg);
  }
  function ensureBeamProg(defer = false) {
    if (!beamProg) {
      beamProg = linkDeferred(shaderSrcs.beamVS, shaderSrcs.beamFS);
      const L = 14.8, W = 3.8, H = 2.6, drop = -1.8;
      const beamVerts = new Float32Array([
        0, 0, -0.25, 0, -0.2,   0, 0,  0.25, 0,  0.2,   L, drop,  W, 1,  1,
        0, 0, -0.25, 0, -0.2,   L, drop,  W, 1,  1,     L, drop, -W, 1, -1,
        0, -0.22, 0, 0, -0.2,   0,  0.22, 0, 0,  0.2,   L, drop + H, 0, 1,  1,
        0, -0.22, 0, 0, -0.2,   L, drop + H, 0, 1,  1,  L, drop - H, 0, 1, -1,
      ]);
      beamVao = gl.createVertexArray();
      gl.bindVertexArray(beamVao);
      const bvbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, bvbo);
      gl.bufferData(gl.ARRAY_BUFFER, beamVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.bindVertexArray(null);
    }
    return defer ? beamProg : verifyProg(beamProg);
  }

  /* ==================== 低分辨率 MRT FBO ==================== */
  function ensureFbo(w, h) {
    if (w === fbW && h === fbH && fbo) return;
    fbW = w; fbH = h;
    if (fbo) {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(colorTex);
      gl.deleteTexture(metaTex);
      gl.deleteRenderbuffer(depthRb);
    }
    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    colorTex = makeTex();
    metaTex = makeTex();
    depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, metaTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    notifyStats();
  }

  /* ==================== 昼夜与四季光照 ==================== */
  const PRESETS = {
    day: {
      sunDir: norm3([0.62, 0.92, 0.56]), sunCol: [1.04, 0.99, 0.87],
      skyCol: [0.48, 0.62, 0.74], groundCol: [0.30, 0.28, 0.24],
      skyTop: hexToRgb('#4f93dc'), skyBot: hexToRgb('#bde1f3'),
      lantern: 0.0, winGlow: 0.0, starVis: 0.0,
    },
    sunset: {
      sunDir: norm3([-0.82, 0.34, 0.54]), sunCol: [1.18, 0.62, 0.36],
      skyCol: [0.46, 0.36, 0.54], groundCol: [0.24, 0.18, 0.22],
      skyTop: hexToRgb('#433564'), skyBot: hexToRgb('#ee9464'),
      lantern: 0.95, winGlow: 0.72, starVis: 0.10,
    },
    night: {
      sunDir: norm3([-0.55, 0.84, -0.42]), sunCol: [0.36, 0.45, 0.64],
      skyCol: [0.21, 0.27, 0.42], groundCol: [0.11, 0.13, 0.22],
      skyTop: hexToRgb('#10172d'), skyBot: hexToRgb('#253458'),
      lantern: 1.55, winGlow: 1.0, starVis: 1.0,
    },
  };

  function evalLighting() {
    if (cfg.tod === 'sync') {
      if (currentSceneId === 'space') {
        return {
          sunDir: norm3([-0.52, 0.76, 0.48]), sunCol: [0.68, 0.82, 1.04],
          skyCol: [0.28, 0.38, 0.56], groundCol: [0.14, 0.19, 0.30],
          skyTop: hexToRgb('#070b18'), skyBot: hexToRgb('#15223c'),
          lantern: 1.15, winGlow: 1.0, starVis: 1.0,
        };
      }
      if (currentSceneId === 'deep') {
        return {
          sunDir: norm3([0.30, 0.85, 0.42]), sunCol: [0.46, 0.78, 0.92],
          skyCol: [0.16, 0.34, 0.46], groundCol: [0.09, 0.18, 0.28],
          skyTop: hexToRgb('#081a2b'), skyBot: hexToRgb('#14354d'),
          lantern: 1.10, winGlow: 1.0, starVis: 0.0,
        };
      }
      if (currentSceneId === 'karst') {
        return {
          sunDir: norm3([0.25, 0.90, 0.35]), sunCol: [0.42, 0.44, 0.58],
          skyCol: [0.20, 0.20, 0.30], groundCol: [0.11, 0.14, 0.20],
          skyTop: hexToRgb('#120f1c'), skyBot: hexToRgb('#241e33'),
          lantern: 1.25, winGlow: 1.0, starVis: 0.0,
        };
      }
      if (currentSceneId === 'projection') {
        return {
          sunDir: norm3([-0.35, 0.75, 0.55]), sunCol: [0.54, 0.44, 0.58],
          skyCol: [0.24, 0.18, 0.30], groundCol: [0.14, 0.10, 0.18],
          skyTop: hexToRgb('#130d1c'), skyBot: hexToRgb('#261a33'),
          lantern: 1.20, winGlow: 1.0, starVis: 0.0,
        };
      }
      if (currentSceneId === 'aurora') {
        return {
          sunDir: norm3([-0.40, 0.82, 0.42]), sunCol: [0.48, 0.68, 0.78],
          skyCol: [0.22, 0.34, 0.46], groundCol: [0.14, 0.20, 0.30],
          skyTop: hexToRgb('#0a1324'), skyBot: hexToRgb('#1d334f'),
          lantern: 1.15, winGlow: 1.0, starVis: 1.0,
        };
      }
      if (currentSceneId === 'glowgrove') {
        return {
          sunDir: norm3([0.35, 0.86, 0.38]), sunCol: [0.50, 0.56, 0.74],
          skyCol: [0.22, 0.26, 0.42], groundCol: [0.13, 0.18, 0.24],
          skyTop: hexToRgb('#12182b'), skyBot: hexToRgb('#262e4a'),
          lantern: 1.25, winGlow: 1.0, starVis: 1.0,
        };
      }
    }
    let L;
    if (cfg.tod !== 'sync') {
      L = { ...PRESETS[cfg.tod] };
    } else {
      const h = ((live.clock % 24) + 24) % 24;
      const blend = (a, b, t) => ({
        sunDir: norm3(mix3(a.sunDir, b.sunDir, t)), sunCol: mix3(a.sunCol, b.sunCol, t),
        skyCol: mix3(a.skyCol, b.skyCol, t), groundCol: mix3(a.groundCol, b.groundCol, t),
        skyTop: mix3(a.skyTop, b.skyTop, t), skyBot: mix3(a.skyBot, b.skyBot, t),
        lantern: lerp(a.lantern, b.lantern, t), winGlow: lerp(a.winGlow, b.winGlow, t), starVis: lerp(a.starVis, b.starVis, t),
      });
      if (h >= 8 && h < 16.5) L = { ...PRESETS.day };
      else if (h >= 16.5 && h < 19.2) L = blend(PRESETS.day, PRESETS.sunset, (h - 16.5) / 2.7);
      else if (h >= 19.2 && h < 21.0) L = blend(PRESETS.sunset, PRESETS.night, (h - 19.2) / 1.8);
      else if (h >= 5.0 && h < 6.8) L = blend(PRESETS.night, PRESETS.sunset, (h - 5.0) / 1.8);
      else if (h >= 6.8 && h < 8.0) L = blend(PRESETS.sunset, PRESETS.day, (h - 6.8) / 1.2);
      else L = { ...PRESETS.night };
    }
    if (live.rainOn) {
      const cloud=.54+.36*live.rainStrength;
      L.skyTop = mix3(L.skyTop, mix3([.31,.401,.49],[.06,.079,.136],L.winGlow),cloud);
      L.skyBot = mix3(L.skyBot, mix3([.681,.742,.76],[.157,.2,.28],L.winGlow),cloud);
      L.sunCol = mix3(L.sunCol, mix3([.58,.654,.714],[.23,.32,.48],L.winGlow),cloud);
      L.starVis *= .16;
    }
    return L;
  }

  function evalSeason() {
    const p = ((live.season % 4) + 4) % 4;
    const i0 = Math.floor(p), i1 = (i0 + 1) % 4, t = p - i0;
    const grass  = [[1.02, 1.06, 0.94], [0.88, 1.04, 0.88], [1.28, 0.94, 0.58], [0.84, 0.92, 0.95]];
    const leaf   = [[1.06, 1.08, 0.90], [0.84, 1.02, 0.82], [1.58, 0.86, 0.46], [0.80, 0.92, 0.96]];
    const mtnFar = [[1.00, 1.02, 1.02], [0.86, 0.98, 1.04], [1.14, 0.94, 0.82], [0.86, 0.95, 1.06]];
    const mtnMid = [[1.02, 1.04, 0.96], [0.86, 1.02, 0.90], [1.32, 0.92, 0.62], [0.84, 0.93, 1.02]];
    const snow   = [0.0, 0.0, 0.0, 1.0];
    return {
      grassTint: mix3(grass[i0], grass[i1], t),
      leafTint: mix3(leaf[i0], leaf[i1], t),
      mtnFarTint: mix3(mtnFar[i0], mtnFar[i1], t),
      mtnMidTint: mix3(mtnMid[i0], mtnMid[i1], t),
      snowMix: lerp(snow[i0], snow[i1], t),
    };
  }

  function projectUv(VP, p) {
    const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12];
    const y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13];
    const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
    if (w <= 0.001) return [-2, -2];
    return [(x / w) * 0.5 + 0.5, (y / w) * 0.5 + 0.5];
  }

  function projectUvDepth(VP, V, p) {
    const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12];
    const y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13];
    const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
    if (w <= 0.001) return [-2, -2, 1.0];
    const vz = V[2] * p[0] + V[6] * p[1] + V[10] * p[2] + V[14];
    return [(x / w) * 0.5 + 0.5, (y / w) * 0.5 + 0.5, clamp01(-vz / 86.0)];
  }

  const extraLightPosBuf = new Float32Array(24 * 4);
  const extraLightColBuf = new Float32Array(24 * 4);
  const glowScreenBuf = new Float32Array(16 * 4);
  const glowColBuf = new Float32Array(16 * 4);

  /* ==================== 14 款发光小摆件的 3D 冷暖点光源参数 ==================== */
  function evalDecor3dLight(d, wx, y0, wz, nightK, t) {
    const uid = d.uid || 0;
    const flk = 0.93 + 0.07 * Math.sin(t * 9.5 + uid) + 0.04 * Math.cos(t * 21.0 + uid);
    const pulse = 0.92 + 0.08 * Math.sin(t * 2.2 + uid * 1.7);
    const k = Math.max(0, Math.min(1, nightK));
    switch (d.id) {
      case 'hearth':
        return {
          pos: [wx, y0 + 0.65, wz], haloPos: [wx, y0 + 0.72, wz],
          color: [1.0, 0.56, 0.20], radius: 4.5,
          strength: (0.34 + 0.92 * k) * flk, haloSharp: 15.0, haloStr: (0.20 + 0.26 * k) * flk,
        };
      case 'tent':
        if (k < 0.14) return null;
        return {
          pos: [wx, y0 + 0.55, wz + 0.35], haloPos: [wx, y0 + 0.62, wz + 0.18],
          color: [1.0, 0.76, 0.36], radius: 3.6,
          strength: 0.75 * k, haloSharp: 16.5, haloStr: 0.22 * k,
        };
      case 'stone_lantern':
        return {
          pos: [wx, y0 + 0.92, wz], haloPos: [wx, y0 + 0.98, wz],
          color: [1.0, 0.74, 0.34], radius: 3.9,
          strength: (0.24 + 0.86 * k) * flk, haloSharp: 16.5, haloStr: (0.16 + 0.24 * k) * flk,
        };
      case 'fairy_lights':
        return {
          pos: [wx, y0 + 1.18, wz], haloPos: [wx, y0 + 1.24, wz],
          color: [1.0, 0.84, 0.46], radius: 4.3,
          strength: (0.26 + 0.88 * k) * pulse, haloSharp: 14.8, haloStr: (0.18 + 0.24 * k) * pulse,
        };
      case 'pumpkin_lamp':
        return {
          pos: [wx, y0 + 0.74, wz], haloPos: [wx, y0 + 0.78, wz],
          color: [1.0, 0.52, 0.16], radius: 3.8,
          strength: (0.26 + 0.88 * k) * flk, haloSharp: 16.5, haloStr: (0.18 + 0.24 * k) * flk,
        };
      case 'firefly_jar':
        return {
          pos: [wx, y0 + 0.68, wz], haloPos: [wx, y0 + 0.74, wz],
          color: [0.62, 0.98, 0.34], radius: 3.9,
          strength: (0.24 + 0.88 * k) * pulse, haloSharp: 16.0, haloStr: (0.16 + 0.24 * k) * pulse,
        };
      case 'glow_mushroom':
        return {
          pos: [wx, y0 + 0.64, wz], haloPos: [wx, y0 + 0.70, wz],
          color: [0.26, 0.96, 0.86], radius: 4.0,
          strength: (0.26 + 0.92 * k) * pulse, haloSharp: 15.8, haloStr: (0.18 + 0.26 * k) * pulse,
        };
      case 'lotus_lamp':
        return {
          pos: [wx, y0 + 0.60, wz], haloPos: [wx, y0 + 0.66, wz],
          color: [1.0, 0.54, 0.72], radius: 3.8,
          strength: (0.24 + 0.88 * k) * pulse, haloSharp: 16.5, haloStr: (0.16 + 0.24 * k) * pulse,
        };
      case 'moon_lamp':
        return {
          pos: [wx, y0 + 1.00, wz], haloPos: [wx, y0 + 1.06, wz],
          color: [0.50, 0.80, 1.0], radius: 4.1,
          strength: (0.26 + 0.92 * k) * pulse, haloSharp: 15.8, haloStr: (0.18 + 0.26 * k) * pulse,
        };
      case 'snow_globe':
        return {
          pos: [wx, y0 + 0.90, wz], haloPos: [wx, y0 + 0.96, wz],
          color: [0.48, 0.82, 1.0], radius: 3.8,
          strength: (0.22 + 0.84 * k) * pulse, haloSharp: 16.5, haloStr: (0.16 + 0.24 * k) * pulse,
        };
      case 'aurora_prism': {
        const ph = (t * 0.55 + uid) % 3;
        const cA = [0.76, 0.48, 1.0], cB = [0.30, 0.96, 0.84], cC = [0.98, 0.48, 0.80];
        const col = ph < 1 ? mix3(cA, cB, ph) : ph < 2 ? mix3(cB, cC, ph - 1) : mix3(cC, cA, ph - 2);
        return {
          pos: [wx, y0 + 0.92, wz], haloPos: [wx, y0 + 0.98, wz],
          color: col, radius: 4.2,
          strength: (0.28 + 0.94 * k) * pulse, haloSharp: 15.2, haloStr: (0.18 + 0.26 * k) * pulse,
        };
      }
      case 'red_lantern':
        return {
          pos: [wx + 0.16, y0 + 0.98, wz], haloPos: [wx + 0.16, y0 + 1.02, wz],
          color: [1.0, 0.36, 0.26], radius: 4.0,
          strength: (0.26 + 0.90 * k) * flk, haloSharp: 16.0, haloStr: (0.18 + 0.25 * k) * flk,
        };
      case 'mini_lamp_post':
        return {
          pos: [wx, y0 + 1.42, wz], haloPos: [wx, y0 + 1.52, wz],
          color: [1.0, 0.78, 0.40], radius: 4.8,
          strength: (0.28 + 0.98 * k) * pulse, haloSharp: 15.2, haloStr: (0.18 + 0.26 * k) * pulse,
        };
      case 'mini_carousel':
        return {
          pos: [wx, y0 + 1.02, wz], haloPos: [wx, y0 + 1.10, wz],
          color: [1.0, 0.70, 0.48], radius: 4.5,
          strength: (0.26 + 0.92 * k) * pulse, haloSharp: 14.8, haloStr: (0.18 + 0.25 * k) * pulse,
        };
      default:
        return null;
    }
  }

  /* ==================== 汇总当前帧全部动态 3D 光源（建筑暖窗 + 场景灯 + 摆放发光摆件） ==================== */
  function collectActiveExtraLights(L, firePos, lanternPos, eye, VP, V, flicker) {
    let lightCount = 0;
    let glowCount = 0;
    const isSpace = currentSceneId === 'space';

    const pushLight = (pos, radius, col, strength, haloPos, haloSharp, haloStr, normal) => {
      if (strength < 0.025) return;
      if (lightCount < 24) {
        const o = lightCount * 4;
        extraLightPosBuf[o] = pos[0];
        extraLightPosBuf[o + 1] = pos[1];
        extraLightPosBuf[o + 2] = pos[2];
        extraLightPosBuf[o + 3] = radius;
        extraLightColBuf[o] = col[0];
        extraLightColBuf[o + 1] = col[1];
        extraLightColBuf[o + 2] = col[2];
        extraLightColBuf[o + 3] = strength;
        lightCount++;
      }
      if (glowCount < 16 && haloPos && haloStr > 0.03) {
        // 带法线的窗光背面不穿透建筑生成屏幕光晕
        if (normal) {
          const vx = eye[0] - haloPos[0], vy = eye[1] - haloPos[1], vz = eye[2] - haloPos[2];
          const vlen = Math.hypot(vx, vy, vz) || 1;
          const facing = (normal[0] * vx + normal[1] * vy + normal[2] * vz) / vlen;
          if (facing < -0.18) return;
        }
        const uvz = projectUvDepth(VP, V, haloPos);
        if (uvz[0] > -0.25 && uvz[0] < 1.25 && uvz[1] > -0.25 && uvz[1] < 1.25) {
          const go = glowCount * 4;
          glowScreenBuf[go] = uvz[0];
          glowScreenBuf[go + 1] = uvz[1];
          glowScreenBuf[go + 2] = haloSharp;
          glowScreenBuf[go + 3] = haloStr;
          glowColBuf[go] = col[0];
          glowColBuf[go + 1] = col[1];
          glowColBuf[go + 2] = col[2];
          glowColBuf[go + 3] = uvz[2];
          glowCount++;
        }
      }
    };

    // 1) 优先加入玩家摆放的全部发光小摆件（最多 12 个）
    if (live.decors && live.decors.length) {
      for (let i = 0; i < live.decors.length; i++) {
        const d = live.decors[i];
        const wx = mapX(d.x);
        const wz = isSpace ? (-3.8 + ((i * 2.9) % 7.2)) : mapZ(d.y);
        const y0 = isSpace ? lerp(5.4, 1.0, clamp01((d.y - 19) / 154)) : (groundYAt(wx, wz) + 0.02);
        const spec = evalDecor3dLight(d, wx, y0, wz, L.winGlow, animTime);
        if (!spec) continue;
        pushLight(spec.pos, spec.radius, spec.color, spec.strength, spec.haloPos, spec.haloSharp, spec.haloStr, null);
      }
    }

    // 2) 加入当前 3D 场景自动采集的建筑窗户外泄光、额外路灯与荧光体
    if (isCourtyard() && currentSceneId==='garden') {
      const pathLight=[-8.964,.443,-2.827];
      pushLight(pathLight,2.1,[1,.58,.26],L.winGlow,pathLight,21,.51*L.winGlow,null);
      for (const x of [4.922,10.036]) {
        const p=[x,3.086,-5.015];
        pushLight(p,3,[1,.45,.18],L.winGlow,p,22,.61*L.winGlow,null);
      }
      return {lightCount,glowCount};
    }
    if (isCourtyard() && currentSceneId==='cabin') {
      if (!cabinBackVisible()) return {lightCount,glowCount};
      for (const p of [[-8.52,5.94,-6.571],[-2.68,5.94,-6.571],[1.954,2.194,1.54],
                       [-9.19,2.47,1.16],[8.127,5.14,-5.737]]) {
        pushLight(p,2.71,[1,.57,.21],.5+L.winGlow,p,23,.33+.47*L.winGlow,null);
      }
      return {lightCount,glowCount};
    }
    if (isCourtyard() && currentSceneId==='sea') {
      if (live.beaconOn) pushLight(lanternPos,3.2,[1,.79,.41],L.lantern,lanternPos,17,.92*L.lantern,null);
      for (const p of [[-3.99,1.85,2.82],[7.42,1.86,1.02],[10.36,1.5,-.88]]) {
        pushLight(p,2.6,[1,.58,.23],L.winGlow,p,22,.48*L.winGlow,null);
      }
      return {lightCount,glowCount};
    }
    if (isCourtyard() && currentSceneId==='camp') {
      for (const p of [[5.5,.42,3.205],[-7.02,.92,1.81],[6.76,.92,2.17],[0,3.11,-2.02]]) {
        pushLight(p,3.2,[1,.61,.26],L.lantern,p,20,.51*L.lantern,null);
      }
      return {lightCount,glowCount};
    }
    if (isCourtyard() && currentSceneId==='town') {
      for (const x of [-8.06,-4.88,4.23,7.69]) {
        const p=[x,1.8,-4.54];
        pushLight(p,3.8,[1,.59,.26],L.winGlow,p,15,.63*L.winGlow,[0,0,1]);
      }
      return {lightCount,glowCount};
    }
    if (isCourtyard() && currentSceneId==='farm') {
      for (const x of [-9.08, -4.2, -7.83, -5.45]) {
        const p = [x, 1.96, x === -7.83 || x === -5.45 ? -2.9 : -4.05];
        pushLight(p, 3.8, [1,.61,.27], L.winGlow, p, 15, .74*L.winGlow, [0,0,1]);
      }
      return { lightCount, glowCount };
    }
    const builtIn = festivalBatch?.combinedLights || cuboidBatch?.lights;
    if (builtIn && builtIn.length) {
      for (let i = 0; i < builtIn.length; i++) {
        const b = builtIn[i];
        if (b.kind === 'lantern') {
          const dFire = Math.hypot(b.pos[0] - firePos[0], b.pos[1] - firePos[1], b.pos[2] - firePos[2]);
          const dLan = Math.hypot(b.pos[0] - lanternPos[0], b.pos[1] - lanternPos[1], b.pos[2] - lanternPos[2]);
          if (dFire < 1.25 || dLan < 1.25) continue;
          const str = b.strength * L.lantern * flicker;
          pushLight(b.pos, b.radius, b.color, str, b.haloPos, b.haloSharp, b.haloStr * L.lantern * flicker, null);
        } else if (b.kind === 'win') {
          if (L.winGlow < 0.04) continue;
          const str = b.strength * L.winGlow * (0.96 + 0.04 * Math.sin(animTime * 3.1 + i * 1.9));
          pushLight(b.pos, b.radius, b.color, str, b.haloPos, b.haloSharp, b.haloStr * L.winGlow, b.normal);
        } else if (b.kind === 'bio') {
          const str = b.strength * (0.45 + 0.65 * L.winGlow);
          pushLight(b.pos, b.radius, b.color, str, b.haloPos, b.haloSharp, b.haloStr * (0.45 + 0.65 * L.winGlow), null);
        } else if (b.kind === 'festLantern') {
          const kF = 0.24 + 0.84 * L.winGlow;
          const flkF = 0.94 + 0.06 * Math.sin(animTime * 8.2 + i * 2.1);
          pushLight(b.pos, b.radius, b.color, b.strength * kF * flkF, b.haloPos, b.haloSharp, b.haloStr * kF * flkF, null);
        }
      }
    }

    return { lightCount, glowCount };
  }

  /* ==================== 渲染 18 只实时行走的 3D 像素宠物 + 地面影子 ==================== */
  function renderLivePets(VP, V, L, firePos, fireStr, lanternPos, lanternStr, extraLightCount, dt) {
    if (!petAtlasTex) buildPetSpriteAtlas();
    const list = live.pets;
    let shadows=0,sprites=0;
    function sprite(x0,z0,x1,z1,y0,y1,shade,active,u0,v0,u1,v1) {
      const i=sprites++*12;
      petInstances[i]=x0; petInstances[i+1]=z0;
      petInstances[i+2]=x1; petInstances[i+3]=z1;
      petInstances[i+4]=y0; petInstances[i+5]=y1;
      petInstances[i+6]=shade; petInstances[i+7]=active;
      petInstances[i+8]=u0; petInstances[i+9]=v0;
      petInstances[i+10]=u1; petInstances[i+11]=v1;
    }

    // 相机水平右向量与前向量（让 3D 挤出立牌永远端正面向观察者，旋转 360° 始终清晰立体！）
    const rightX = Math.cos(cameraYaw()), rightZ = -Math.sin(cameraYaw());
    const fwdX = Math.sin(cameraYaw()), fwdZ = Math.cos(cameraYaw());

    const pushShadowQuad = (wx, wz, rx, rz, kind) => {
      const y = groundYAt(wx, wz) + 0.016;
      const i=shadows++*6;
      shadowInstances[i]=wx-rx; shadowInstances[i+1]=wz-rz;
      shadowInstances[i+2]=wx+rx; shadowInstances[i+3]=wz+rz;
      shadowInstances[i+4]=y; shadowInstances[i+5]=kind;
    };

    // 3D 地面点击金色扩散波纹
    if (live.clickRing) {
      live.clickRing.t += dt;
      if (live.clickRing.t > 0.65) {
        live.clickRing = null;
      } else {
        const r = 0.25 + (live.clickRing.t / 0.65) * 0.72;
        pushShadowQuad(live.clickRing.wx, live.clickRing.wz, r, r, 1.0);
      }
    }

    if (list && list.length && petAtlasTex) {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p || p.scale < 0.05) continue;
        const sp = petSpriteMap.get(p.spr + ':' + p.frame) || petSpriteMap.get(p.spr + ':0');
        if (!sp) continue;

        const isSpace = currentSceneId === 'space';
        let perch = currentSceneId === 'camp' && p.spr === 'owl' ? campOwlPerch() : null;
        if (currentSceneId==='garden' && !isCourtyard() && p.spr.startsWith('garden')) continue;
        if (currentSceneId==='garden' && isCourtyard()) {
          if (p.spr==='gardenBlueBird' || p.spr==='gardenAmberBird' || p.spr==='gardenChameleon')
            perch=[mapX(p.x),(98-p.y)*.113-.04,-2.146];
          else if (p.spr==='gardenFrog') perch=[mapX(p.x),-.111-(p.hopY||0)*.081,mapZ(p.y)];
          else if (p.seat==='gardenBench') perch=[mapX(p.x),.833,-2.498];
        }
        if (currentSceneId==='cabin') {
          if (p.spr==='cabinPenguin') {
            if (!isCourtyard() || !cabinBackVisible()) continue;
            perch=[-5.96+(p.x-77)*.142,1.803+(78-p.y)*.074,-10.1];
          } else if (isCourtyard() && p.seat==='chair') {
            const sway=.062*Math.sin(animTime*2.2)*(live.cabin?.chair || 0);
            perch=[-1.52+sway,1.06,2.59+sway];
          } else if (isCourtyard() && p.seat==='readingStool') perch=[.36,.949,3.47];
        }
        if(currentSceneId==='karst' && isCourtyard() && p.seat==='caveBench')
          perch=[mapX(p.x),.795,5.091];
        if(currentSceneId==='kiteroof' && isCourtyard()){
          if(p.seat==='kiteBench')perch=[p.x<251?5.37:7.31,1.181,.873];
          else{
            const x=mapX(p.x)*.846,z=-3.899+(p.y-132)*.168;
            perch=[x,.04,z];
            pushShadowQuad(x,z,sp.w*.034*p.scale,sp.w*.024*p.scale,.024);
          }
        }
        if(currentSceneId==='glasshall' && isCourtyard()){
          if(p.seat==='hallBench')perch=[p.x<84?-5.881:-3.739,1.048,3.505];
          else{
            const x=mapX(p.x)*.846,z=-4.747+(p.y-121)*.166;
            perch=[x,.026,z];
            pushShadowQuad(x,z,sp.w*.034*p.scale,sp.w*.024*p.scale,.018);
          }
        }
        if(currentSceneId==='clocktower' && isCourtyard()){
          if(p.seat==='towerBench')perch=[p.x<117?-3.924:-2.486,1.132,3.246];
          else{
            const x=mapX(p.x)*.878,z=1.041+(p.y-145)*.182;
            const y=Math.abs(x-1.534)<2.61 && Math.abs(z-4.1)<1.74?.044:.015;
            perch=[x,y,z];
            pushShadowQuad(x,z,sp.w*.034*p.scale,sp.w*.024*p.scale,y-.004);
          }
        }
        if(currentSceneId==='glowgrove' && isCourtyard()){
          if(p.seat==='groveBench')perch=[p.x<114?-3.926:-2.67,.907,3.999];
          else{
            const t=clamp01(p.bounce||0), x=mapX(p.x)*.89, z=Math.min(6.51,mapZ(p.y+37*t));
            const h=.014+.092*(1-clamp01(Math.abs(x-(1.32+2.55*Math.sin(.468*z-.707)+.38*z))/.79));
            perch=[lerp(x,2.244,t),lerp(h,2.143,t),lerp(z,1.33,t)];
            if(t<.21)pushShadowQuad(x,z,sp.w*.034*p.scale,sp.w*.024*p.scale,h-.004);
          }
        }
        if(currentSceneId==='aurora' && isCourtyard()){
          if(p.seat==='aurBench')perch=[p.x<236?4.49:5.73,.863,4.372];
          else{
            perch=polarFoot(p.x,p.y);
            pushShadowQuad(perch[0],perch[2],sp.w*.034*p.scale,sp.w*.024*p.scale,perch[1]-.005);
          }
        }
        if(currentSceneId==='watermill' && isCourtyard()){
          if(p.seat==='millBench')perch=[p.x<67?-8.016:-6.561,.704,4.019];
          else{
            const t=clamp01((p.y-132)/20);
            const exit=clamp01((p.y-152)/5);
            const x=mapX(p.x);
            const shore=x-1.88*(1-exit)*clamp01((34-Math.abs(p.x-125))/15);
            const wx=t<1 ? -5.25+t*1.05+Math.max(-.82,Math.min(.82,(p.x-125+(1-t)*15)*.06625)) : shore;
            const z=t<1 ? -.78+t*4.73 : 3.953+.638*exit+clamp01((p.y-152)/24)*2.088;
            const y=t<1 ? .746-.664*t : .013;
            perch=[wx,y,z];
            pushShadowQuad(wx,z,sp.w*.034*p.scale,sp.w*.024*p.scale,y);
          }
        }
        if(currentSceneId==='weatherstation' && isCourtyard()){
          if(p.seat==='metStool')perch=[1.306,.932,3.472];
          if(p.seat==='metBench')perch=[p.x<219?3.33:4.84,.988,3.367];
          if(!perch){
            const x=mapX(p.x), depth=clamp01((p.y-137)/39);
            // The 2D walkway is deeper than the usable strip in front of the equipment.
            const nearBench=clamp01(7.36-Math.abs(x-1.53)*1.36);
            const z=lerp(.33,4.35,nearBench)+depth*lerp(6.49,2.47,nearBench);
            perch=[x,x< -4.47 && x> -6.56 && z<5.08?.069:.012,z];
            pushShadowQuad(x,z,sp.w*.034*p.scale,sp.w*.024*p.scale,0.);
          }
        }
        if(currentSceneId==='projection' && isCourtyard() && p.seat?.startsWith('projectSeat')){
          const i=Number(p.seat.slice(11));
          perch=[-7.04+2.31*Math.floor(i/3),1.06,-2.86+3.31*(i%3)];
        }
        if(currentSceneId==='printshop' && isCourtyard() && p.seat==='inkBench')
          perch=[mapX(p.x),.814,2.11];
        if(currentSceneId==='deep' && isCourtyard() && p.seat==='deepBench')
          perch=[mapX(p.x),1.018,2.903];
        if(currentSceneId==='nightferry' && isCourtyard()){
          if(p.seat==='ferryFrontBench')perch=[mapX(p.x),.697,5.82];
          if(p.seat==='shelter')perch=[mapX(p.x),.955,2.96];
        }
        const bath=currentSceneId==='hotspring' && isCourtyard();
        if(bath && p.seat==='springBench'){
          // Leave the folded towels on the right end clear.
          perch=[p.x<281 ? 6.592 : 7.818,.711,6.862];
        }
        if(currentSceneId==='projection' && isCourtyard() && !perch){
          // Walk behind the chair backs and bend the route around the plinth.
          const x=mapX(p.x), bend=clamp01(1.92-Math.abs(x-3.12)*.56);
          const aisle=clamp01((p.y-128)/48);
          const z=5.36+1.77*aisle+bend*(1.96-.91*aisle);
          perch=[x,.014,z];
          pushShadowQuad(x,z,sp.w*.034*p.scale,sp.w*.024*p.scale,.015);
        }
        const wx = perch ? perch[0] : mapX(p.x);
        const wz = perch ? perch[2] : isSpace ? (-4.6 + ((i * 3.7) % 8.4)) : bath ? bathPathZ(wx,mapZ(p.y)) : currentSceneId==='nightferry' && isCourtyard() ? harborPathZ(wx,mapZ(p.y)) : mapZ(p.y);
        const worldW = (sp.w / 16) * 1.28 * p.scale;
        const worldH = (sp.h / 16) * 1.28 * p.scale;
        const hopY = Math.max(0, -(p.hopY || 0) * 0.085);
        const spaceBaseY = isSpace
          ? (lerp(6.4, 0.8, clamp01((p.y - 19) / 154)) + Math.sin(animTime * 2.1 + i * 1.35) * 0.16)
          : 0;

        // 脚下接地柔影（失重空间站里宠物悬浮空中，不画地面投影）
        if (!isSpace && !perch) pushShadowQuad(wx, wz, worldW * 0.42, worldW * 0.30, 0.0);

        // 3 层 3D 挤出像素厚度（后层略压暗，形成精致体素厚片立体感！）
        const uL = p.facing < 0 ? sp.u1 : sp.u0;
        const uR = p.facing < 0 ? sp.u0 : sp.u1;
        const slices = [
          [-0.09, 0.72],
          [ 0.00, 0.90],
          [ 0.09, 1.00],
        ];
        const hw = worldW * 0.5;
        for (const [dzOff, shade] of slices) {
          const cx = wx + fwdX * dzOff;
          const cz = wz + fwdZ * dzOff;
          const x0 = cx - rightX * hw, z0 = cz - rightZ * hw;
          const x1 = cx + rightX * hw, z1 = cz + rightZ * hw;
          const y0 = perch ? perch[1]+.04 : isSpace ? spaceBaseY : groundYAt(wx,wz)+.02+hopY;
          const y1 = y0 + worldH;
          const act = p.active ? 1.0 : 0.0;
          sprite(x0,z0,x1,z1,y0,y1,shade,act,uL,sp.v1,uR,sp.v0);
        }
      }
    }

    // 渲染放置在场景里的 3D 像素小摆件（与宠物共用 3 层立体挤出切片）
    const pushDecorSprite = (sp, wx, wz, y0, scale, lit) => {
      const hw = sp.w * scale * .5, y1 = y0 + sp.h * scale;
      for (const [dzOff, shade] of [[-0.11, 0.74], [0.00, 0.92], [0.11, 1.00]]) {
        const cx = wx + fwdX * dzOff, cz = wz + fwdZ * dzOff;
        const x0 = cx - rightX * hw, z0 = cz - rightZ * hw;
        const x1 = cx + rightX * hw, z1 = cz + rightZ * hw;
        sprite(x0,z0,x1,z1,y0,y1,shade,lit,sp.u0,sp.v1,sp.u1,sp.v0);
      }
    };
    if (live.decors && live.decors.length && petAtlasTex) {
      const isSpace = currentSceneId === 'space';
      for (let i = 0; i < live.decors.length; i++) {
        const d = live.decors[i];
        const sp = petSpriteMap.get('decor:' + d.id);
        if (!sp) continue;
        const wx = mapX(d.x);
        const wz = isSpace ? (-3.8 + ((i * 2.9) % 7.2)) : mapZ(d.y);
        const worldW = (sp.w / 16) * 1.15;
        if (!isSpace) pushShadowQuad(wx, wz, worldW * 0.36, worldW * 0.24, 0.0);
        const y0 = isSpace ? lerp(5.4, 1.0, clamp01((d.y - 19) / 154)) : (groundYAt(wx, wz) + 0.02);
        const isLitDecor = (d.id === 'tent' ? L.winGlow > 0.16 : !!d.lit) ? 2.0 : 0.0;
        pushDecorSprite(sp, wx, wz, y0, 1.15 / 16, isLitDecor);
      }
    }

    // 1) 画地面柔影与点击波纹（启用混合、只读深度不写深度）
    if (shadows) {
      verifyProg(shadowProg);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(shadowProg);
      gl.uniformMatrix4fv(uLoc(shadowProg, 'uVP'), false, VP);
      gl.bindVertexArray(shadowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, shadowVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,shadowInstances,0,shadows*6);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,shadows);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 2) 画 3D 挤出像素宠物（真实深度测试与建筑前后遮挡！）
    if (sprites) {
      verifyProg(petProg);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(petProg);
      gl.uniformMatrix4fv(uLoc(petProg, 'uVP'), false, VP);
      gl.uniformMatrix4fv(uLoc(petProg, 'uV'), false, V);
      gl.uniform3fv(uLoc(petProg, 'uSunCol'), L.sunCol);
      gl.uniform3fv(uLoc(petProg, 'uSkyCol'), L.skyCol);
      gl.uniform3fv(uLoc(petProg, 'uGroundCol'), L.groundCol);
      gl.uniform3fv(uLoc(petProg, 'uFirePos'), firePos);
      gl.uniform1f(uLoc(petProg, 'uFireStr'), fireStr);
      gl.uniform3fv(uLoc(petProg, 'uLanternPos'), lanternPos);
      gl.uniform1f(uLoc(petProg, 'uLanternStr'), lanternStr);
      gl.uniform1i(uLoc(petProg, 'uExtraLightCount'), extraLightCount);
      gl.uniform4fv(uLoc(petProg, 'uExtraLightPos[0]'), extraLightPosBuf);
      gl.uniform4fv(uLoc(petProg, 'uExtraLightCol[0]'), extraLightColBuf);
      gl.uniform1f(uLoc(petProg, 'uBright'), cfg.bright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, getActivePetAtlasTex());
      gl.uniform1i(uLoc(petProg, 'uPetAtlas'), 0);
      gl.bindVertexArray(petVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, petVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,petInstances,0,sprites*12);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,sprites);
    }
  }

  /* ==================== 渲染主帧 ==================== */
  function resizeCanvas(preview, pixelBudget) {
    if (!canvas) return;
    const r = (preview && canvas.parentElement ? canvas.parentElement : canvas).getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2,
      Math.sqrt(pixelBudget / Math.max(1, r.width*r.height)));
    // Let the compositor scale the unattended view, including the final
    // full-screen post-processing pass. Never alter the manual resolution setting.
    const smooth = pixelBudget < Infinity && isCourtyard() && cfg.res === 0;
    if (canvas.classList.contains('power-scaled') !== smooth) canvas.classList.toggle('power-scaled',smooth);
    const w = Math.max(1, Math.floor(r.width * dpr));
    const h = Math.max(1, Math.floor(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function refreshOrbit(){
    const model=currentModel();
    if(!model?.orbital)return;
    const index=live.orbit;
    const done=()=>{if(enabled && model===currentModel() && index===live.orbit)renderFrame(performance.now(),true);};
    model.orbital.select(index)?.then(done,err=>console.warn('行星贴图加载失败',err));
  }

  let previousPose = '', stableFrames = 0;
  function renderFrame(now, preview = false, pixelBudget = Infinity) {
    if ((!preview && !enabled) || !gl) return;
    if (suspendedView && currentModel() === suspendedView) {
      wakeScene(suspendedView);
      return;
    }
    // Keep the last frame while the new map loads, without flashing its pixel fallback.
    if (modelStyle && farmLoads.has(styleKey(modelStyle)) && !currentModel()) return;
    const dt = preview ? 0 : Math.max(0, Math.min(.12, (now - lastT) / 1000));
    lastT = now;
    syncFestivalBatch();
    // Festival props use arbitrary atlas tiles. Keep the last frame while
    // loading the generic array if a festival was enabled during playback.
    if (currentModel()?.compactScans && renderMode()==='photo') {
      if (festivalBatch && !fullScans) {
        if (!sharedScans) fullMaterials().then(()=>{
          if (enabled && paused && !document.hidden) renderFrame(performance.now());
        },error=>console.warn('节日材质加载失败',error));
        return;
      }
      if (!festivalBatch && sharedScans && !farmLoads.size &&
          ![...recentModels].some(m=>m.usesFullScans)) releaseFullMaterials();
    }
    animTime += dt;
    const pose = camera();
    if (cfg.spin) pose.yaw += dt * 0.30;

    resizeCanvas(preview, pixelBudget);
    const asp = canvas.width / Math.max(1, canvas.height);
    const lh = cfg.res === 0 ? canvas.height : cfg.res;
    const lw = cfg.res === 0 ? canvas.width : Math.max(160, Math.round(lh * asp));
    ensureFbo(lw, lh);

    const room = currentSceneId === 'cabin' || currentSceneId === 'study' || currentSceneId === 'train' || currentSceneId === 'space' || currentSceneId === 'laundry' || currentSceneId === 'deep' || currentSceneId === 'printshop';
    const airship = currentSceneId === 'airship';
    const front = pose.cam === 'front';
    const targetY = currentSceneId === 'karst' ? (currentModel()?.diorama ? 2.68 : front ? 4.08 : 3.35)
      : currentSceneId==='glasshall' && currentModel()?.diorama ? 3.865
      : currentSceneId==='clocktower' && currentModel()?.diorama ? 3.659
      : currentSceneId==='glowgrove' && currentModel()?.diorama ? 3.81-2.34*clamp01((pose.zoom-1.)/.63)
      : currentSceneId === 'aurora' ? (currentModel()?.diorama ? 4.99-3.86*clamp01((pose.zoom-.9)/.72) : front ? 4.76 : 4.07)
      : currentSceneId==='watermill' && currentModel()?.diorama ? 2.843
      : currentSceneId==='projection' && currentModel()?.diorama && !front ? 3.027
      : ['projection','clocktower','glasshall','weatherstation','glowgrove','kiteroof'].includes(currentSceneId) ? (front ? 4.5 : 3.45)
      : currentSceneId === 'printshop' && currentModel()?.diorama ? 3.38
      : currentSceneId === 'deep' && currentModel()?.diorama ? 3.246
      : currentSceneId === 'nightferry' && currentModel()?.diorama ? 2.811
      : currentSceneId === 'hotspring' && currentModel()?.diorama ? 2.587
      : currentSceneId === 'desert' && currentModel()?.diorama ? 3.77
      : currentSceneId === 'bamboo' ? (front ? 4.51 : 3.93)
      : currentSceneId === 'greenhouse' ? (front ? 4.35 : currentModel()?.diorama ? 3.91 : 3.41)
      : airship ? (front ? 5.2 : 3.48) : room ? (front ? 4.0 : 2.68) : 2.0;
    const model = currentModel();
    const diorama = model?.diorama;
    const yard = !!model && !diorama;
    const photo = renderMode() === 'photo';
    // DIO meshes have separate fixed, moving and transparent index ranges.
    // Keep native resolution and wait for the camera to settle before allocating
    // the extra attachments. Legacy wind-animated yards only cache in idle mode.
    const idle = pixelBudget < Infinity;
    const view = [currentSceneId,renderMode(),pose.cam,pose.yaw,pose.pitch,pose.zoom,lw,lh,idle].join('|');
    stableFrames = view === previousPose ? stableFrames+1 : 0;
    previousPose = view;
    const cachePhoto = !preview && !cfg.spin && (idle
      ? (photo || diorama) && lw*lh <= 1600*900
      : diorama && stableFrames >= 2 && lw*lh <= 1920*1080);
    releaseBackgrounds(cachePhoto ? currentModel() : null);
    const street = yard && currentSceneId==='town';
    const campsite = yard && currentSceneId==='camp';
    const coast = yard && currentSceneId==='sea';
    const cabin = yard && currentSceneId==='cabin';
    const garden = yard && currentSceneId==='garden';
    const target = diorama && airship ? [0,6.74-3.1*clamp01((pose.zoom-.57)*1.45),2.4] : diorama && currentSceneId==='space' ? [0,4.49,-1.6] : diorama && currentSceneId==='train' ? [-.59,4.46,-1.6] : diorama && currentSceneId==='karst' ? [0,targetY,.585] : diorama ? [0,currentSceneId==='kiteroof' ? 3.74 : targetY,-1.6] : garden ? [0,front ? 3.72 : 2.13,-.49] : cabin ? [0,front ? 3.75 : 3.27,-2.1] : coast ? [0,front ? 3.13 : 2.89,.87] : campsite ? [0,front ? 1.64 : 1.33,-.72] : street ? [0,front ? 2.95 : 3.32,-2.5] : photo ? [-1.23, front ? 2.36 : 2.08, -1.54] : yard ? [-.78, front ? 2.64 : 1.92, -1.48] : [0.0, targetY, -1.6];
    // Keep the propellers and keel in frame as the long axis turns toward us.
    const clearance = diorama && airship && pose.cam==='persp' ? 1+.132*Math.sin(cameraYaw())**2 : 1;
    const dist = (diorama ? clearance*Math.max(21.2,34.9/asp) : garden ? Math.max(22.37,35.47/asp) : cabin ? Math.max(19.12,31.29/asp) : coast ? Math.max(21.3,34.8/asp) : campsite ? Math.max(22.45,36.8/asp) : street ? Math.max(21.38,34.6/asp) : photo ? Math.max(20.4,32.8/asp) : yard ? Math.max(27,43/asp) : 40.0) / pose.zoom;
    const pitch = diorama ? pose.pitch : (photo || street || campsite || coast || cabin || garden) ? Math.max(.035,pose.pitch - (front ? .09 : pose.cam==='persp' ? .237 : .15))
      : yard && !front ? pose.pitch * .78 : pose.pitch;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const eye = [
      target[0] + Math.sin(cameraYaw()) * cp * dist,
      target[1] + sp * dist,
      target[2] + Math.cos(cameraYaw()) * cp * dist,
    ];
    const V = Mat4.lookAt(eye, target, [0, 1, 0]);
    const isOrtho = pose.cam !== 'persp' && !(model && front);
    const halfH = (diorama ? Math.max(10.1,15.9/asp) : yard ? Math.max(7.64,12.75/asp) : front ? 9.0 : currentSceneId==='aurora' ? 13.35 : airship || currentSceneId==='bamboo' ? 12.8 : 12.0) / pose.zoom;
    const fov = (diorama || photo || street || campsite || coast || cabin || garden ? 41 : 34)*Math.PI/180;
    const largeTerrain=diorama && (currentSceneId==='nightferry'||landscapeMaps.has(currentSceneId));
    const P = isOrtho
      ? Mat4.ortho(-halfH * asp, halfH * asp, -halfH, halfH, 0.5, largeTerrain ? 490. : 115.0)
      : Mat4.persp(fov, asp, 0.5, coast ? 420.0 : largeTerrain ? dist+444. : 130.0);
    const VP = Mat4.mul(P, V);
    lastVP = VP;

    const L = evalLighting();
    const hasSeasons = SEASONAL_SCENES.has(currentSceneId) || (diorama && currentSceneId==='weatherstation');
    const S = hasSeasons ? evalSeason() : {
      grassTint: [1, 1, 1], leafTint: [1, 1, 1], mtnFarTint: [1, 1, 1], mtnMidTint: [1, 1, 1], snowMix: 0.0,
    };
    const flicker = 0.92 + 0.08 * Math.sin(animTime * 8.1) + 0.04 * Math.cos(animTime * 14.3);
    const isTown = currentSceneId === 'town';
    let firePos, lanternPos, fireStr, lanternStr;
    if (currentSceneId === 'town') {
      firePos = [mapX(128), 3.42, mapZ(108)];
      lanternPos = [mapX(196), 3.42, mapZ(108)];
      fireStr = L.lantern * 0.56;
      lanternStr = L.lantern * 0.56;
    } else if (currentSceneId === 'camp') {
      firePos = [mapX(160), 0.72, mapZ(136)];
      lanternPos = [campX(79), .52, campLampZ(129)];
      fireStr = live.fireOn ? (0.55 + 0.95 * L.winGlow) * flicker : 0.0;
      lanternStr = L.lantern * 0.82 * flicker;
    } else if (currentSceneId === 'sea') {
      firePos = [mapX(150), 0.62, mapZ(142)];
      lanternPos = [mapX(266), 7.25, mapZ(118)];
      fireStr = live.fireOn ? (0.50 + 0.85 * L.winGlow) * flicker : 0.0;
      lanternStr = live.beaconOn ? (.42+L.lantern*1.15) : 0;
    } else if (currentSceneId === 'cabin') {
      firePos = cabin ? [5.96,1.32,-6.08] : [mapX(250) + 0.16, 1.05, -6.45];
      lanternPos = cabin ? [4.19,5.071,-5.73] : [mapX(250) - 0.98, 5.28, -6.70];
      fireStr = live.fireOn ? (0.90 + 0.95 * L.winGlow) * flicker : 0.0;
      lanternStr = (0.52 + 0.58 * L.winGlow) * flicker;
      if (cabin && !cabinBackVisible()) fireStr=lanternStr=0;
    } else if (currentSceneId === 'garden') {
      firePos = garden ? [7.95,2.2,-6.03] : [7.80, 1.85, -5.50];
      lanternPos = garden ? [3.78,1.74,.66] : [mapX(214), 2.05, mapZ(124)];
      fireStr = L.winGlow * 0.78;
      lanternStr = L.lantern * 0.75 * flicker;
    } else if (currentSceneId === 'study') {
      firePos = [mapX(148), 2.51, mapZ(147.5)-.30];
      lanternPos = [4.20, 4.40, -6.60];
      fireStr = .26 + .82 * L.winGlow;
      lanternStr = 0.22 + 0.46 * L.winGlow;
    } else if (currentSceneId === 'pond') {
      firePos = [mapX(22), 0.72, 7.35];
      lanternPos = [mapX(218), 2.18, 5.85];
      fireStr = L.lantern * 0.72 * flicker;
      lanternStr = L.lantern * 0.92 * flicker;
    } else if (currentSceneId === 'train') {
      firePos = [8.95, 2.50, -6.20];
      lanternPos = [-3.00, 7.60, -6.80];
      fireStr = 0.45 + 0.65 * L.winGlow;
      lanternStr = 0.48 + 0.55 * L.winGlow;
    } else if (currentSceneId === 'space') {
      firePos = [0.0, 2.15, 4.40];
      lanternPos = [-2.20, 4.55, -8.80];
      fireStr = 0.48;
      lanternStr = 0.42;
    } else if (currentSceneId === 'airship') {
      firePos = [8.00, 1.35, -.85];
      lanternPos = [4.40, 0.85, -3.60];
      fireStr = (0.65 + 0.80 * L.winGlow) * flicker;
      lanternStr = L.lantern * 0.78 * flicker;
    } else if (currentSceneId === 'laundry') {
      firePos = [8.72, 2.60, -5.21];
      lanternPos = [-1.85, 6.70, -5.08];
      fireStr = .16 + .34 * L.winGlow;
      lanternStr = .19 + .44 * L.winGlow;
    } else if (currentSceneId === 'bamboo') {
      firePos = [6.60, 3.60, -0.50];
      lanternPos = [-0.80, 2.35, 0.60];
      fireStr = L.lantern * 0.72 * flicker;
      lanternStr = L.lantern * 0.82 * flicker;
    } else if (currentSceneId === 'desert') {
      firePos = [4.10, 1.95, -3.10];
      lanternPos = [-4.80, 2.20, 0.20];
      fireStr = L.lantern * 0.88 * flicker;
      lanternStr = L.lantern * 0.48;
    } else if (currentSceneId === 'nightferry') {
      firePos = diorama ? [-2.143,3.593,-.536] : [-1.50, 3.50, 0.20];
      lanternPos = diorama ? [8.013,3.593,-.536] : [7.20, 3.50, 0.20];
      fireStr = (0.35 + L.lantern * 0.65) * flicker;
      lanternStr = (0.35 + L.lantern * 0.65) * flicker;
    } else if (currentSceneId === 'greenhouse') {
      firePos = [-5.80, 5.80, -4.60];
      lanternPos = [5.80, 5.80, -4.60];
      fireStr = 0.45 + 0.68 * L.winGlow;
      lanternStr = 0.45 + 0.68 * L.winGlow;
    } else if (currentSceneId === 'hotspring') {
      firePos = [5.80, 2.00, -1.80];
      lanternPos = [-8.60, 2.00, 1.20];
      fireStr = L.lantern * 0.78 * flicker;
      lanternStr = L.lantern * 0.72 * flicker;
    } else if (currentSceneId === 'deep') {
      firePos = [-5.20, 7.60, -7.00];
      lanternPos = [4.80, 7.60, -7.00];
      fireStr = 0.48;
      lanternStr = 0.48;
    } else if (currentSceneId === 'printshop') {
      firePos = [-2.20, 2.18, -2.90];
      lanternPos = [5.40, 3.20, -2.60];
      fireStr = (0.50 + 0.85 * L.winGlow) * flicker;
      lanternStr = 0.25 + 0.45 * L.winGlow;
    } else if (currentSceneId === 'karst') {
      firePos = [-9.80, 0.95, 4.60];
      lanternPos = [9.60, 1.05, 4.60];
      fireStr = 0.92 * flicker;
      lanternStr = 0.95 * flicker;
    } else if (currentSceneId === 'projection') {
      firePos = [3.60, 3.15, 2.85];
      lanternPos = [-3.40, 4.65, -8.40];
      fireStr = 0.90 * flicker;
      lanternStr = 0.55;
    } else if (currentSceneId === 'weatherstation') {
      firePos = [-5.60, 2.00, -1.60];
      lanternPos = diorama ? [8.46,3.028,-2.39] : [9.05, 7.85, -3.80];
      const on=!(diorama && live.alpine?.lamp===false);
      fireStr = on ? L.lantern * 0.62 : 0;
      lanternStr = on ? L.lantern * 0.85 : 0;
    } else if (currentSceneId === 'watermill') {
      firePos = diorama ? [-9.15,2.305,3.801] : [-10.80, 2.15, 3.80];
      lanternPos = diorama ? [6.867,2.305,3.801] : [6.80, 2.15, 3.80];
      fireStr = lanternStr = diorama && live.mill?.lamp===false ? 0 : L.lantern * .72 * flicker;
    } else if (currentSceneId === 'aurora') {
      firePos = diorama ? [-8.25,1.39,3.302] : [0.00,1.05,5.20];
      lanternPos = diorama ? [8.15,1.84,3.197] : [9.60,1.05,4.40];
      fireStr = diorama && live.polar?.lamp===false ? 0 : .85*flicker;
      lanternStr = diorama && live.polar?.lamp===false ? 0 : .92*flicker;
    } else if (currentSceneId === 'glowgrove') {
      firePos = diorama ? [-7.761,5.47,.35] : [-7.60,4.60,-1.80];
      lanternPos = diorama ? [7.518,5.93,.31] : [7.20,5.20,-1.20];
      fireStr = lanternStr = diorama && live.glade?.lamp===false ? 0 : .95*flicker;
    } else if (currentSceneId === 'clocktower') {
      firePos = diorama ? [-1.114,3.593,-7.107] : [-.9,3.2,-7.2];
      lanternPos = diorama ? [11.673,3.021,-7.107] : [10.6,3.2,-7.2];
      fireStr = (0.45 + 0.65 * L.winGlow) * flicker;
      lanternStr = (0.45 + 0.65 * L.winGlow) * flicker;
    } else if (currentSceneId === 'glasshall') {
      firePos = [-4.40, 4.85, -8.20];
      lanternPos = [9.80, 1.65, 2.40];
      fireStr = (0.35 + 0.68 * L.winGlow) * flicker;
      lanternStr = (0.40 + 0.72 * L.winGlow) * flicker;
    } else if (currentSceneId === 'kiteroof') {
      firePos = [-6.80, 2.40, 1.60];
      lanternPos = [6.20, 2.20, 2.20];
      fireStr = L.lantern * 0.55;
      lanternStr = L.lantern * 0.55;
    } else {
      firePos = [mapX(206), 0.58, mapZ(134)];
      lanternPos = [mapX(108) + 1.34, 0.92, mapZ(117) + 1.08];
      fireStr = live.fireOn ? (0.45 + 0.90 * L.winGlow) * flicker : 0.0;
      lanternStr = L.lantern * flicker;
    }
    const trainX = isTown
      ? (live.trainOn
        ? (((animTime * 2.6 + 18.0) % 34.0) - 17.0)
        : (((animTime * 1.3 + 21.0) % 44.0) - 22.0))
      : -40.0;

    /* --- Pass 1: 离屏低分辨率像素缓冲 --- */
    fireStr *= 1.18;
    const { lightCount: extraLightCount, glowCount } = collectActiveExtraLights(L, firePos, lanternPos, eye, VP, V, flicker);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    // A cached backdrop overwrites both color targets and depth. Only
    // pixel models use stencil, and those always take the clear path.
    if (!cachePhoto) clearSceneTargets(gl);

    const festivalColors = currentSceneId === 'farm' ? null : festivalDioramaColors[live.festival];
    const festivalPattern = festivalColors ? FESTIVAL_DEFS.findIndex(fest => fest.id === live.festival) + 1 : 0;
    const applyCommon = prog => {
      gl.uniformMatrix4fv(uLoc(prog, 'uVP'), false, VP);
      gl.uniformMatrix4fv(uLoc(prog, 'uV'), false, V);
      set3fv(uLoc(prog,'uSunDir'), L.sunDir);
      gl.uniform3fv(uLoc(prog, 'uSunCol'), L.sunCol);
      gl.uniform3fv(uLoc(prog, 'uSkyCol'), L.skyCol);
      gl.uniform3fv(uLoc(prog, 'uGroundCol'), L.groundCol);
      gl.uniform3fv(uLoc(prog, 'uFirePos'), firePos);
      gl.uniform1f(uLoc(prog, 'uFireStr'), fireStr);
      gl.uniform3fv(uLoc(prog, 'uLanternPos'), lanternPos);
      gl.uniform1f(uLoc(prog, 'uLanternStr'), lanternStr);
      gl.uniform1i(uLoc(prog, 'uExtraLightCount'), extraLightCount);
      gl.uniform4fv(uLoc(prog, 'uExtraLightPos[0]'), extraLightPosBuf);
      gl.uniform4fv(uLoc(prog, 'uExtraLightCol[0]'), extraLightColBuf);
      set1f(uLoc(prog,'uWinGlow'), L.winGlow);
      set3fv(uLoc(prog,'uGrassTint'), S.grassTint);
      set3fv(uLoc(prog,'uLeafTint'), S.leafTint);
      set3fv(uLoc(prog,'uMtnFarTint'), S.mtnFarTint);
      set3fv(uLoc(prog,'uMtnMidTint'), S.mtnMidTint);
      set1f(uLoc(prog,'uSnowMix'), S.snowMix);
      set1f(uLoc(prog,'uFireOn'), live.fireOn ? 1.0 : 0.0);
      set1f(uLoc(prog,'uRainOn'), live.rainOn ? 1.0 : 0.0);
      gl.uniform1f(uLoc(prog, 'uBright'), cfg.bright);
      set1i(uLoc(prog,'uCamp'), currentSceneId === 'camp' ? 1 : 0);
      set1i(uLoc(prog,'uCoast'), currentSceneId === 'sea' ? 1 : 0);
      set1i(uLoc(prog,'uCabin'), currentSceneId === 'cabin' ? 1 : 0);
      set1i(uLoc(prog,'uGarden'), currentSceneId === 'garden' ? 1 : 0);
      set1i(uLoc(prog,'uStudy'), currentSceneId === 'study' ? 1 : 0);
      gl.uniform1i(uLoc(prog, 'uPond'), currentSceneId === 'pond' ? 1 : 0);
      set1i(uLoc(prog,'uSceneIdx'), SCENE_IDX[currentSceneId] || 0);
      if(prog===splatProg || currentSceneId==='space'){
        set1i(uLoc(prog,'uPixelOrbit'),currentSceneId==='space'?live.orbit:-1);
        gl.uniform1f(uLoc(prog,'uOrbitT'),animTime-live.orbitStart);
      }
      set1f(uLoc(prog,'uFestivalPattern'), festivalPattern);
      if (festivalColors) {
        gl.uniform3f(uLoc(prog, 'uFestivalBase'), festivalColors[0], festivalColors[1], festivalColors[2]);
        gl.uniform3f(uLoc(prog, 'uFestivalHighlight'), festivalColors[3], festivalColors[4], festivalColors[5]);
      }
    };

    if (currentSceneId === 'space' && live.armOn) live.armPhase=(live.armPhase+dt*.742)%(2*Math.PI);
    if (currentSceneId === 'train' && live.trainOn) live.trainScroll += dt * 4.4;
    if (currentSceneId === 'airship') live.airshipScroll += dt * 1.15;
    const scrollX = currentSceneId === 'train' ? live.trainScroll : (currentSceneId === 'airship' ? live.airshipScroll : 0.0);

    if (yard) {
      const scale = isOrtho ? halfH / dist : Math.tan(fov/2);
      const cacheKey = cachePhoto ? [pose.cam, ...VP, cfg.bright, cfg.tod, live.fireOn, coast && live.beaconOn, cabin && live.cabin?.curtain,
        live.rainOn, live.rainOn && Math.round(live.rainStrength*100), Math.round(live.season*1000),
        cfg.tod==='sync' && Math.floor(live.clock*60)].join('|') : null;
      currentModel().render(L, animTime, live.chimeOn, applyCommon, fbo, lw, lh, eye, [scale*asp,scale], VP, V, cacheKey, trainX, live.clock, live);
    } else if (diorama || cfg.mode === 'cuboid' || festivalBatch) {
      const light=diorama && dioramaSun(model,L.sunDir,fbo,lw,lh);
      cuboidProg = diorama ? model.program : getCuboidProg(currentSceneId);
      // Airship mixes atlas and Blender tags. Other dioramas only need
      // the generic material path when festival props are present.
      if (diorama && model.materialOnly && festivalBatch) {
        cuboidProg = model.festivalProgram ??= verifyProg(linkDeferred(
          shaderSrcs.makeSceneVS(true,currentSceneId),
          shaderSrcs.buildCuboidFSForScene(currentSceneId,true)));
      }
      gl.enable(gl.CULL_FACE);
      gl.useProgram(cuboidProg);
      applyCommon(cuboidProg);
      gl.uniform1f(uLoc(cuboidProg, 'uTime'), animTime);
      gl.uniform1f(uLoc(cuboidProg, 'uTrainX'), trainX);
      gl.uniform1f(uLoc(cuboidProg, 'uClockHour'), live.clock);
      gl.uniform1f(uLoc(cuboidProg, 'uScrollX'), scrollX);
      set1f(uLoc(cuboidProg,'uFanOn'), live.fanOn ? 1.0 : 0.0);
      set1f(uLoc(cuboidProg,'uClockOn'), live.clockOn ? 1.0 : 0.0);
      gl.uniform4f(uLoc(cuboidProg, 'uBoard'), BOARD_MIN_X, BOARD_MIN_Z, BOARD_SIZE, BOARD_SIZE);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      set1i(uLoc(cuboidProg,'uAtlas'), 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, cuboidBatch.groundAoTex);
      set1i(uLoc(cuboidProg,'uGroundAO'), 2);
      if (diorama) {
        gl.uniformMatrix4fv(uLoc(cuboidProg,'uLight'),false,light);
        set3fv(uLoc(cuboidProg,'uCamera'),eye);
        set1i(uLoc(cuboidProg,'uReal'),photo);
        set1i(uLoc(cuboidProg,'uSceneDepth'),3);
        set1i(uLoc(cuboidProg,'uScans'),5);
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY,photo ? (model.compactScans && festivalBatch ? fullScans.layers : model.scans) : null);
        if(currentSceneId==='space'){
          set1i(uLoc(cuboidProg,'uModelSpring'),live.festival==='spring');
          gl.uniform1f(uLoc(cuboidProg,'uArmPhase'), live.armPhase);
          const maps=['uEarthMap','uCloudMap','uNightMap','uMoonMap','uFlight'];
          const orbit=model.orbital;
          set1i(uLoc(cuboidProg,'uOrbit'),live.orbit);
          set1i(uLoc(cuboidProg,'uMapped'),orbit.index===live.orbit);
          for(let i=0;i<maps.length;i++){
            gl.uniform1i(uLoc(cuboidProg,maps[i]),7+i);
            gl.activeTexture(gl.TEXTURE7+i);
            gl.bindTexture(gl.TEXTURE_2D,orbit.maps?.[i]??orbit.instruments);
          }
        }
        if(currentSceneId==='karst'){
          const cave=live.grotto;
          gl.uniform4f(uLoc(cuboidProg,'uRiver'),cave?.flow??animTime,cave?.drips??1,cave?.rims??1,cave?.lamp===false?0:1);
          gl.uniform3f(uLoc(cuboidProg,'uSurvey'),cave?.echo??100,cave?.page??0,cave?.water??1);
          gl.uniform1i(uLoc(cuboidProg,'uPondMirror'),8);
          gl.uniform1i(uLoc(cuboidProg,'uPondPass'),0);
          gl.uniform2f(uLoc(cuboidProg,'uPondResolution'),0,0);
          for(const [unit,name] of [[9,'uLimestone'],[10,'uSurveyMap']]){
            gl.uniform1i(uLoc(cuboidProg,name),unit);
            gl.activeTexture(gl.TEXTURE0+unit);
            gl.bindTexture(gl.TEXTURE_2D,model[name]);
          }
        }
        if(currentSceneId==='kiteroof'){
          const r=live.roof;
          gl.uniform4f(uLoc(cuboidProg,'uRoof'),r?.age??live.windTime,r?.flight??0,r?.cloth??1,r?.birds??1);
          gl.uniform2f(uLoc(cuboidProg,'uRoofLens'),asp,isOrtho?halfH/dist:Math.tan(fov*.5));
        }
        if(currentSceneId==='glasshall'){
          const h=live.hall;
          gl.uniform4f(uLoc(cuboidProg,'uHall'),h?.opening??0,h?.turn??1,h?.prism??0,h?.keys?1:0);
          gl.uniform4f(uLoc(cuboidProg,'uHallLight'),h?.west===false?0:1,h?.east===false?0:1,h?.candles??1,h?.page??0);
          const hour=cfg.tod==='sync'?Math.floor(live.clock*60)/60:cfg.tod==='sunset'?17.8:cfg.tod==='night'?22:14;
          gl.uniform3f(uLoc(cuboidProg,'uHallView'),asp,isOrtho?halfH/dist:Math.tan(fov*.5),hour);
          gl.activeTexture(gl.TEXTURE8);
          gl.bindTexture(gl.TEXTURE_2D,model.lancets);
          set1i(uLoc(cuboidProg,'uLancets'),8);
        }
        if(currentSceneId==='clocktower'){
          const loft=live.loft;
          gl.uniform4f(uLoc(cuboidProg,'uLoft'),loft?.angle??0,loft?.pendulum??0,loft?.small??3.25,loft?.key??0);
          gl.uniform2f(uLoc(cuboidProg,'uLoftLens'),asp,isOrtho?halfH/dist:Math.tan(fov*.5));
        }
        if(currentSceneId==='glowgrove'){
          const g=live.glade;
          gl.uniform4f(uLoc(cuboidProg,'uMyco'),g?.lamp===false?0:1,g?.dew??1,g?.insects??1,g?.wind??1);
          set1f(uLoc(cuboidProg,'uBurst'),g?.burst??100);
          gl.uniform2f(uLoc(cuboidProg,'uGroveLens'),asp,isOrtho?halfH/dist:Math.tan(fov*.5));
        }
        if(currentSceneId==='aurora'){
          const polar=live.polar,tracks=polar?.tracks||[];
          polarTracks.fill(0);
          for(let i=0;i<Math.min(tracks.length,32);i++){
            const tr=tracks[tracks.length-1-i], [x,y,z]=polarFoot(tr.x,tr.y);
            polarTracks.set([x+.073*tr.side,z,y,clamp01(1-tr.age/(tr.ice?3.5:13))],4*i);
          }
          gl.uniform4fv(uLoc(cuboidProg,'uTracks[0]'),polarTracks);
          gl.uniform4f(uLoc(cuboidProg,'uBoreal'),polar?.wind??1,polar?.bell??0,polar?.lamp===false?0:1,polar?.ice===false?0:1);
          gl.uniform2f(uLoc(cuboidProg,'uFrostLens'),asp,isOrtho?halfH/dist:Math.tan(fov*.5));
          gl.uniform1i(uLoc(cuboidProg,'uPondPass'),0);
          gl.uniform2f(uLoc(cuboidProg,'uPondResolution'),0,0);
          gl.uniform1i(uLoc(cuboidProg,'uPondMirror'),8);
        }
        if(currentSceneId==='watermill'){
          const mill=live.mill;
          gl.uniform4f(uLoc(cuboidProg,'uMill'),mill?.spin??animTime*.52,mill?.flow??animTime,mill?.gate??0,mill?.river??1);
          gl.uniform2f(uLoc(cuboidProg,'uMillPower'),mill?.lamp===false?0:1,mill?.stone===false?0:1);
          gl.uniform2f(uLoc(cuboidProg,'uMillLens'),asp,isOrtho?halfH/dist:Math.tan(fov*.5));
          gl.uniform1i(uLoc(cuboidProg,'uPondPass'),0);
          gl.uniform2f(uLoc(cuboidProg,'uPondResolution'),0,0);
          gl.uniform1i(uLoc(cuboidProg,'uPondMirror'),8);
        }
        if(currentSceneId==='weatherstation'){
          const met=live.alpine;
          gl.uniform4f(uLoc(cuboidProg,'uMet'),met?.spin??animTime,met?.wind??1,met?.lamp===false?0:1,met?.mark??0);
          for(const [unit,key] of [[8,'uTundra'],[9,'uMetLabels']]){
            gl.uniform1i(uLoc(cuboidProg,key),unit);
            gl.activeTexture(gl.TEXTURE0+unit);
            gl.bindTexture(gl.TEXTURE_2D,model[key]);
          }
        }
        if(currentSceneId==='projection'){
          const film=live.cinema;
          gl.uniform4f(uLoc(cuboidProg,'uCinema'),film?.speed??animTime,film?.index??0,film?.age??2.5,film?.show===false?0:1);
          gl.uniform2f(uLoc(cuboidProg,'uHouse'),film?.lights?1:0,film?.vent===false?0:animTime*5.7);
          for(const [unit,key] of [[7,'uFilms'],[8,'uPosters']]){
            gl.uniform1i(uLoc(cuboidProg,key),unit);
            gl.activeTexture(gl.TEXTURE0+unit);
            gl.bindTexture(gl.TEXTURE_2D,model[key]);
          }
        }
        if(landscapeMaps.has(currentSceneId)){
          const f=isOrtho?halfH/dist:Math.tan(fov*.5);
          gl.uniform2f(uLoc(cuboidProg,'uLandscapeLens'),asp*f,f);
        }
        if(currentSceneId==='printshop'||currentSceneId==='nightferry'){
          const f=isOrtho?halfH/dist:Math.tan(fov*.5);
          gl.uniform2f(uLoc(cuboidProg,'uDistrictLens'),asp*f,f);
        }
        if(currentSceneId==='printshop'){
          const ink=live.letterpress;
          gl.uniform4f(uLoc(cuboidProg,'uPress'),ink?.reel??0,ink?.pendulum??0,ink?.pull??0,ink?.stamp??0);
          gl.uniform3f(uLoc(cuboidProg,'uInk'),ink?.lamp===false?0:1,ink?.proof?1:0,ink?.sealed?1:0);
          for(const [index,key] of ['uSpecimen','uWoodcuts'].entries()){
            gl.uniform1i(uLoc(cuboidProg,key),7+index);
            gl.activeTexture(gl.TEXTURE7+index);
            gl.bindTexture(gl.TEXTURE_2D,model[key]);
          }
        }
        if(currentSceneId==='deep'){
          const sea=live.abyss;
          gl.uniform4f(uLoc(cuboidProg,'uAbyss'),sea?.age??animTime,sea?.light===false?0:1,
            sea?.bubble===false?0:1,sea?.sonar===false?0:1);
          gl.uniform4f(uLoc(cuboidProg,'uDive'),sea?.valve??animTime*.55,sea?.vent??animTime*9.2,
            Number.isFinite(sea?.drone)?sea.drone:-1,sea?.current===false?0:1);
          set1i(uLoc(cuboidProg,'uDivePrints'),7);
          gl.activeTexture(gl.TEXTURE7);
          gl.bindTexture(gl.TEXTURE_2D,model.divePrints);
        }
        if(currentSceneId==='nightferry'){
          const f=live.wharf,t=(f?.travel??16)%43;
          const ease=x=>{x=clamp01(x);return x*x*(3-2*x);};
          // Share the 2D timetable. The last few metres ease into the landing.
          const enter=1-ease(t/12),leave=ease((t-24)/18);
          const ramp=ease((t-12)/1.45)*(1-ease((t-22.55)/1.45));
          gl.uniform4f(uLoc(cuboidProg,'uVessel'),4.96+38*enter*enter-46*leave,-6.38-9*enter-13*leave,
            Math.sqrt(enter*(1-enter)+leave*(1-leave))*2,f?.boat===false?-1:ramp);
          gl.uniform4f(uLoc(cuboidProg,'uHarbor'),f?.water===false?0:1,f?.lamp===false?0:1,
            f?.buoy===false?0:1,f?.fog===false?0:1);
          gl.uniform1i(uLoc(cuboidProg,'uPondMirror'),8);
          gl.uniform1i(uLoc(cuboidProg,'uBoatMirror'),10);
          gl.uniform1i(uLoc(cuboidProg,'uPondPass'),0);
          gl.uniform2f(uLoc(cuboidProg,'uPondResolution'),0,0);
          set1i(uLoc(cuboidProg,'uHarborSigns'),11);
          gl.activeTexture(gl.TEXTURE11);
          gl.bindTexture(gl.TEXTURE_2D,model.signs);
        }
        if(currentSceneId==='hotspring'){
          const bath=live.onsen;
          gl.uniform4f(uLoc(cuboidProg,'uBath'),bath?.current===false?0:1,bath?.bubbles===false?0:1,
            bath?.steam===false?0:1,bath?.stove===false?0:1);
          gl.uniform1i(uLoc(cuboidProg,'uPondMirror'),8);
          gl.uniform1i(uLoc(cuboidProg,'uPondPass'),0);
          gl.uniform2f(uLoc(cuboidProg,'uPondResolution'),0,0);
        }
        if(currentSceneId==='desert'){
          const air=live.caravan;
          if(air?.wind!==false)live.windTime+=dt;
          gl.uniform4f(uLoc(cuboidProg,'uCaravan'),air?.wind===false?-1:live.windTime,air?.cloth===false?0:1,
            air?.chime===false?0:1,air?.jar===false?0:1);
          set1f(uLoc(cuboidProg,'uOilLamp'),air?.lamp===false?0:1);
        }
        if(currentSceneId==='greenhouse'){
          set1f(uLoc(cuboidProg,'uDownpour'),live.rainStrength);
          gl.uniform1i(uLoc(cuboidProg,'uPondMirror'),8);
          gl.uniform1i(uLoc(cuboidProg,'uPondPass'),0);
          gl.uniform2f(uLoc(cuboidProg,'uPondResolution'),0,0);
        }
        if(currentSceneId==='train'){
          set1i(uLoc(cuboidProg,'uValley'),8);
          gl.activeTexture(gl.TEXTURE8);
          gl.bindTexture(gl.TEXTURE_2D,model.valley||null);
        }
        if (currentSceneId==='study'||currentSceneId==='pond'||currentSceneId==='train'||currentSceneId==='laundry'||currentSceneId==='bamboo') {
          set1i(uLoc(cuboidProg,'uModelSpring'),live.festival==='spring');
          set1i(uLoc(cuboidProg,'uStudyPaper'),7);
          gl.activeTexture(gl.TEXTURE7);
          model.prints ??= currentSceneId==='bamboo' ? createMonasteryPrints(gl)
            : currentSceneId==='laundry' ? createLaundryPrints(gl)
            : currentSceneId==='train' ? createRailPrints(gl) : createStudyPrints(gl);
          gl.bindTexture(gl.TEXTURE_2D,model.prints);
        }
        // Avoid a second full scene pass on every frame of automatic rotation.
        const floorMirror=photo&&currentSceneId==='greenhouse'&&!cfg.spin;
        const bathMirror=currentSceneId==='hotspring'&&!cfg.spin;
        const harborMirror=currentSceneId==='nightferry'&&!cfg.spin;
        const caveMirror=currentSceneId==='karst'&&!cfg.spin;
        const millMirror=currentSceneId==='watermill'&&!cfg.spin;
        const polarMirror=currentSceneId==='aurora'&&!cfg.spin;
        const pond=polarMirror||millMirror||caveMirror||harborMirror||bathMirror||currentSceneId==='pond'||currentSceneId==='bamboo'||floorMirror;
        const viewKey=cachePhoto || pond ? [photo,floorMirror,live.hall?.west,live.hall?.east,live.hall?.candles,live.hall?.page,live.glade?.lamp,live.polar?.lamp,live.polar?.ice,live.mill?.lamp,live.mill?.stone,live.alpine?.lamp,live.cinema?.show,live.cinema?.lights,live.cinema?.index,live.grotto?.lamp,live.letterpress?.lamp,live.letterpress?.proof,live.letterpress?.sealed,live.abyss?.light,live.abyss?.sonar,live.abyss?.current,live.wharf?.lamp,live.wharf?.fog,currentSceneId==='nightferry'?Math.floor(live.clock*60):0,live.caravan?.lamp,live.onsen?.stove,currentSceneId==='space'?live.orbit:0,pose.cam,...VP,cfg.bright,cfg.tod,live.festival,
          live.rainOn,Math.round(live.rainStrength*100),live.fireOn,Math.round(live.season*1000),cfg.tod==='sync' && Math.floor(live.clock*60),
          JSON.stringify(live.decors)].join('|') : null;
        const key=cachePhoto ? viewKey : null;
        if(pond){
          model.mirror ??= createPondMirror(gl,uLoc,Mat4,polarMirror ? -.16 : millMirror ? -.46 : caveMirror ? -.56 : harborMirror ? -.376 : bathMirror ? .024 : currentSceneId==='bamboo' ? .061 : currentSceneId==='greenhouse' ? 0 : -.14);
          model.mirror(model,VP,viewKey,fbo,lw,lh,cuboidProg);
          if(harborMirror){
            model.boatMirror ??= createPondMirror(gl,uLoc,Mat4,-.376,true);
            model.boatMirror(model,VP,viewKey,fbo,lw,lh,cuboidProg);
          }
        }
        model.draw(key,fbo,lw,lh,live.orbit);
      }
      if (festivalBatch) {
        if (diorama) gl.uniform1i(uLoc(cuboidProg,'uOrnament'),1);
        gl.bindVertexArray(festivalBatch.vao);
        gl.drawArrays(gl.TRIANGLES, 0, festivalBatch.count);
        if (diorama) gl.uniform1i(uLoc(cuboidProg,'uOrnament'),0);
      }
      if (!diorama && cfg.mode === 'cuboid') {
        gl.bindVertexArray(cuboidBatch.vao);
        gl.drawArrays(gl.TRIANGLES, 0, cuboidBatch.count);
      }
      if (!diorama && cfg.mode === 'cuboid' && cuboidBatch.sheetCount) {
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        gl.drawArrays(gl.TRIANGLES,cuboidBatch.count,cuboidBatch.sheetCount);
        gl.enable(gl.CULL_FACE);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
      }
    }
    if (renderMode() === 'splat') {
      ensureSplatBatch();
      const sp = ensureSplatProg();
      gl.disable(gl.CULL_FACE);
      gl.useProgram(sp);
      applyCommon(sp);
      const ptScale = isOrtho ? (lh / (halfH * 2.0)) * 1.20 : (lh * 1.66);
      set1f(uLoc(sp,'uPointScale'), ptScale);
      set1i(uLoc(sp,'uIsOrtho'), isOrtho ? 1 : 0);
      gl.bindVertexArray(splatBatch.vao);
      gl.drawArrays(gl.POINTS, 0, splatBatch.count);
    }

    // 把全部构件沿太阳方向压到地表，叠一层不重复压暗的平面投影阴影
    if (!model && L.sunDir[1] > 0.12 && cuboidBatch) {
      verifyProg(castShadowProg);
      const sunLum = L.sunCol[0] * 0.30 + L.sunCol[1] * 0.50 + L.sunCol[2] * 0.20;
      const shA = (room ? .13 : .36) * Math.min(1.0, Math.max(0.35, sunLum)) * (live.rainOn ? .42 : 1);
      gl.useProgram(castShadowProg);
      gl.uniformMatrix4fv(uLoc(castShadowProg, 'uVP'), false, VP);
      gl.uniformMatrix4fv(uLoc(castShadowProg, 'uV'), false, V);
      set3fv(uLoc(castShadowProg,'uSunDir'), L.sunDir);
      gl.uniform1f(uLoc(castShadowProg, 'uTime'), animTime);
      set1f(uLoc(castShadowProg,'uFireOn'), live.fireOn ? 1.0 : 0.0);
      set1f(uLoc(castShadowProg,'uRainOn'), live.rainOn ? 1.0 : 0.0);
      gl.uniform1f(uLoc(castShadowProg, 'uTrainX'), trainX);
      gl.uniform1f(uLoc(castShadowProg, 'uClockHour'), live.clock);
      gl.uniform1f(uLoc(castShadowProg, 'uScrollX'), scrollX);
      set1f(uLoc(castShadowProg,'uFanOn'), live.fanOn ? 1.0 : 0.0);
      set1f(uLoc(castShadowProg,'uClockOn'), live.clockOn ? 1.0 : 0.0);
      gl.uniform4f(uLoc(castShadowProg, 'uBoard'), BOARD_MIN_X, BOARD_MIN_Z, BOARD_SIZE, BOARD_SIZE);
      set1f(uLoc(castShadowProg,'uShadowA'), shA);
      const floorY = uLoc(castShadowProg, 'uFloorY');
      gl.uniform1f(floorY, 0);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2.0, -4.0);
      const drawShadowCasters = () => {
        gl.bindVertexArray(cuboidBatch.vao);
        gl.drawArrays(gl.TRIANGLES, 0, cuboidBatch.count);
        if (festivalBatch) {
          gl.bindVertexArray(festivalBatch.vao);
          gl.drawArrays(gl.TRIANGLES, 0, festivalBatch.count);
        }
      };
      drawShadowCasters();
      if (isTown) {
        // 街边桌椅和树木的投影要落在抬高的人行道上，不能被铺砖遮掉。
        gl.uniform1f(floorY, TOWN_WALK_HEIGHT);
        gl.uniform4f(uLoc(castShadowProg, 'uBoard'),
          BOARD_MIN_X, TOWN_WALK_BACK, BOARD_SIZE, mapZ(112) - TOWN_WALK_BACK);
        set1f(uLoc(castShadowProg,'uShadowA'), shA*.8);
        drawShadowCasters();
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.STENCIL_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 渲染实时在 3D 庭院行走的全部宠物（含接地柔影与真实 3D 遮挡！）
    if (!photo || cfg.photoPets) renderLivePets(VP, V, L, firePos, fireStr, lanternPos, lanternStr, extraLightCount, dt);

    // 海边灯塔 3D 旋转探照光束（双侧对称扫过海面与沙滩，日夜皆清晰可见！）
    if (currentSceneId === 'sea' && live.beaconOn) {
      const bp = ensureBeamProg();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(bp);
      gl.uniformMatrix4fv(uLoc(bp, 'uVP'), false, VP);
      set3fv(uLoc(bp,'uOrigin'), [mapX(266), 7.25, mapZ(118)]);
      set1f(uLoc(bp,'uStrength'), 0.10 + L.winGlow * 0.59);
      gl.bindVertexArray(beamVao);
      const baseAng = animTime * 0.55 + 2.85;
      set1f(uLoc(bp,'uAngle'), baseAng);
      gl.drawArrays(gl.TRIANGLES, 0, 12);
      set1f(uLoc(bp,'uAngle'), baseAng + Math.PI);
      gl.drawArrays(gl.TRIANGLES, 0, 12);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 3D 雨丝和涟漪使用实例化四边形，雪花和樱花花瓣保留点粒子。
    // 室内带窗场景雨雪严格限定在室外窗外区域（z ∈ [-14.8, -8.6]），绝不飘进室内！
    const noWeatherScenes = (diorama && currentSceneId==='printshop') || currentSceneId === 'projection' || currentSceneId === 'space'
      || currentSceneId === 'deep' || currentSceneId === 'karst' || currentSceneId === 'glasshall';
    const windowedIndoor = currentSceneId === 'cabin' || currentSceneId === 'study'
      || currentSceneId === 'train' || currentSceneId === 'laundry'
      || currentSceneId === 'printshop' || currentSceneId === 'clocktower'
      || currentSceneId === 'greenhouse';
    const showSnow = !noWeatherScenes && (!cabin || cabinBackVisible()) && ((diorama && currentSceneId==='weatherstation' ? live.snowOn : S.snowMix > 0.55) || (currentSceneId === 'cabin' && live.snowOn));
    const showRain = !noWeatherScenes && live.rainOn && !showSnow;
    if (showRain || showSnow) {
      const wp = ensureWeatherProg();
      const isSnow = showSnow;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(wp);
      gl.uniformMatrix4fv(uLoc(wp, 'uVP'), false, VP);
      gl.uniform1f(uLoc(wp, 'uTime'), animTime);
      set1i(uLoc(wp,'uWeatherMode'), isSnow ? 1 : 0);
      set1f(uLoc(wp,'uMinZ'), -14.8);
      set1f(uLoc(wp,'uMaxZ'), windowedIndoor ? -8.65 : 10.8);
      gl.bindVertexArray(isSnow ? weatherVao : rainVao);
      if (isSnow) gl.drawArrays(gl.POINTS, 0, weatherCount);
      else {
        // 只写颜色，保留场景深度、背景标识和描边所用的法线。
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.disable(gl.CULL_FACE);
        gl.uniform2f(uLoc(wp,'uResolution'),lw,lh);
        set1f(uLoc(wp,'uRainStrength'),live.rainStrength);
        set1f(uLoc(wp,'uNight'),L.winGlow);
        const count=Math.round(rainCount*(.38+.62*live.rainStrength)*(windowedIndoor ? .5 : 1));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
        gl.enable(gl.CULL_FACE);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    // 樱花庭院：3D 樱花花瓣漫天轻舞飘落（对应 2D 飘瓣特效！）
    if (currentSceneId === 'garden' && !showSnow) {
      const wp = ensureWeatherProg();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(wp);
      gl.uniformMatrix4fv(uLoc(wp, 'uVP'), false, VP);
      gl.uniform1f(uLoc(wp, 'uTime'), animTime);
      set1i(uLoc(wp,'uWeatherMode'), 2);
      set1f(uLoc(wp,'uMinZ'), -11.5);
      set1f(uLoc(wp,'uMaxZ'), 10.5);
      gl.bindVertexArray(weatherVao);
      gl.drawArrays(gl.POINTS, 0, Math.floor(weatherCount * (garden ? .33*(live.garden?.breeze ?? 1) : .65)));
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    /* --- Pass 2: 描边 + Bayer 抖动 + NEAREST 上屏 --- */
    // Only the color and normal textures are sampled by the post pass.
    gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT,gl.STENCIL_ATTACHMENT]);
    verifyProg(postProg);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(postProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    set1i(uLoc(postProg,'uColorTex'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, metaTex);
    set1i(uLoc(postProg,'uMetaTex'), 1);

    gl.uniform2f(uLoc(postProg, 'uTexSize'), lw, lh);
    set1f(uLoc(postProg,'uFocus'), photo ? dist : 0);
    set1f(uLoc(postProg,'uFocusScale'),currentSceneId==='study'?.38:currentSceneId==='pond'?.59:currentSceneId==='train'?.247:currentSceneId==='space'?.108:airship?.162:currentSceneId==='printshop' && diorama ? .189 : currentSceneId==='kiteroof' && diorama ? .184 : currentSceneId==='glasshall' && diorama ? .106 : currentSceneId==='clocktower' && diorama ? .11 : currentSceneId==='glowgrove' && diorama ? .153 : currentSceneId==='aurora' && diorama ? .068 : currentSceneId==='watermill' && diorama ? .094 : currentSceneId==='weatherstation' && diorama ? .087 : currentSceneId==='karst' && diorama ? .074 : (currentSceneId==='deep'||currentSceneId==='projection') && diorama ? .106 : currentSceneId==='nightferry' && diorama ? .12 : currentSceneId==='hotspring' && diorama ? .155 : currentSceneId==='desert' && diorama ? .089 : currentSceneId==='greenhouse' && diorama ? .22 : currentSceneId==='bamboo' && diorama ? .31 : currentSceneId==='laundry' && diorama ? .29 : 1);
    set1i(uLoc(postProg,'uFlightSky'),!!model?.cloudSea);
    set1i(uLoc(postProg,'uFlightMist'),!!model?.cloudSea && !photo);
    const terraceSky=photo && model?.roofSky;
    gl.uniform3f(uLoc(postProg,'uRoofSky'),terraceSky?1:0,L.winGlow,live.roof?.age??0);
    if(model?.cloudSea || terraceSky){
      const scale=isOrtho ? halfH/dist : Math.tan(fov/2);
      gl.uniform2f(uLoc(postProg,'uFlightScale'),scale*asp,scale);
      gl.uniformMatrix4fv(uLoc(postProg,'uFlightView'),false,V);
      set1f(uLoc(postProg,'uFlightDusk'),Math.min(1,L.winGlow/.72));
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D,terraceSky || model.cloudSea);
      set1i(uLoc(postProg,'uCloudSea'),6);
    }
    set1i(uLoc(postProg,'uYard'), model && !cfg.res ? 1 : 0);
    if (model?.cloudSea) {
      const flue=projectUvDepth(VP,V,[8,5.24,-2.27]);
      const top=projectUv(VP,[8,6.14,-2.27]);
      gl.uniform4f(uLoc(postProg,'uChimney'),...flue,Math.max(0,top[1]-flue[1]));
    } else if (garden && live.garden?.kettle>.45) {
      const x=8.438-.514*(1-live.garden.kettle);
      const spout=projectUvDepth(VP,V,[x,1.878,-5.68]);
      const top=projectUv(VP,[x,2.287,-5.68]);
      gl.uniform4f(uLoc(postProg,'uChimney'),...spout,Math.max(0,top[1]-spout[1]));
    } else if (cabin && fireStr && live.cabin?.kettle>.45) {
      const x=4.-1.36*(1-live.cabin.kettle);
      const spout=projectUvDepth(VP,V,[x,1.09,-5.152]);
      const top=projectUv(VP,[x,1.53,-5.152]);
      gl.uniform4f(uLoc(postProg,'uChimney'),...spout,Math.max(0,top[1]-spout[1]));
    } else if (yard && currentSceneId==='farm') {
      const flue = projectUvDepth(VP, V, [-9.78,7.69,-7.25]);
      const top = projectUv(VP, [-9.78,8.69,-7.25]);
      gl.uniform4f(uLoc(postProg,'uChimney'), ...flue, Math.max(0, top[1]-flue[1]));
    } else {
      gl.uniform4f(uLoc(postProg,'uChimney'), 0,0,0,0);
    }
    set1i(uLoc(postProg,'uOutline'), cfg.outline && !photo ? 1 : 0);
    set1i(uLoc(postProg,'uDither'), cfg.dither && !photo ? 1 : 0);
    set3fv(uLoc(postProg,'uSkyTop'), L.skyTop);
    gl.uniform3fv(uLoc(postProg, 'uSkyBot'), L.skyBot);
    gl.uniform2fv(uLoc(postProg, 'uFireScreen'), projectUv(VP, firePos));
    set1f(uLoc(postProg,'uFireGlow'), fireStr * 0.72);
    gl.uniform2fv(uLoc(postProg, 'uLanternScreen'), projectUv(VP, lanternPos));
    set1f(uLoc(postProg,'uLanternGlow'), clamp01(lanternStr * 0.52));
    set1i(uLoc(postProg,'uGlowCount'), glowCount);
    gl.uniform4fv(uLoc(postProg, 'uGlowScreen[0]'), glowScreenBuf);
    gl.uniform4fv(uLoc(postProg, 'uGlowCol[0]'), glowColBuf);
    set1f(uLoc(postProg,'uStarVis'), L.starVis);
    set1i(uLoc(postProg,'uPolarSky'), currentSceneId==='aurora'?1:0);
    set1f(uLoc(postProg,'uSkyClarity'), live.rainOn ? .48 : live.snowOn ? .65 : 1);
    gl.uniform2f(uLoc(postProg, 'uViewportSize'), canvas.width, canvas.height);
    gl.uniform1f(uLoc(postProg, 'uTime'), animTime);
    gl.uniform1f(uLoc(postProg, 'uBright'), cfg.bright);

    gl.bindVertexArray(emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!preview) preparedKey = currentSceneCacheKey();
  }

  function notifyStats() {
    if (!onStatsCallback) return;
    onStatsCallback({
      w: fbW, h: fbH,
      cuboidCount: cuboids.length,
      splatCount: splatBatch ? splatBatch.count : 0,
      mode: renderMode(), triangles: currentModel()?.triangles,
    });
  }

  /* ==================== 3D 地面射线拾取（点击草地指挥宠物走过去！） ==================== */
  function raycastGround(clientX, clientY) {
    if (!lastVP || !canvas) return null;
    const inv = Mat4.inv(lastVP);
    if (!inv) return null;
    const r = canvas.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * 2 - 1;
    const ny = 1 - ((clientY - r.top) / r.height) * 2;
    const unproj = (x, y, z) => {
      const rx = inv[0] * x + inv[4] * y + inv[8] * z + inv[12];
      const ry = inv[1] * x + inv[5] * y + inv[9] * z + inv[13];
      const rz = inv[2] * x + inv[6] * y + inv[10] * z + inv[14];
      const rw = inv[3] * x + inv[7] * y + inv[11] * z + inv[15];
      return [rx / rw, ry / rw, rz / rw];
    };
    const p0 = unproj(nx, ny, -1);
    const p1 = unproj(nx, ny,  1);
    const dy = p1[1] - p0[1];
    if (Math.abs(dy) < 1e-5) return null;
    const t = -p0[1] / dy;
    const wx = p0[0] + (p1[0] - p0[0]) * t;
    const wz = p0[2] + (p1[2] - p0[2]) * t;
    if (Math.abs(wx) > 10.4 || wz < -6.2 || wz > 10.4) return null;
    const pathZ=currentSceneId==='hotspring' && isCourtyard() ? bathPathZ(wx,wz,true) : currentSceneId==='nightferry' && isCourtyard() ? harborPathZ(wx,wz,true) : wz;
    return { wx, wz, px: unmapX(wx), py: unmapY(pathZ) };
  }

  let preparing = null, preparedKey = null, parallelCompile = null;
  const nativeSizes=new WeakMap();
  function startGL() {
    if (shaderSrcs) return true;
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) return false;
    // Retain dimensions only. Never keep duplicate canvas or bitmap pixels.
    if (window.__TAURI__ || window.__testNativeGpu) {
      const upload=gl.texImage2D.bind(gl);
      gl.texImage2D=(...args)=>{
        if(args.length===6 && args[0]===gl.TEXTURE_2D){
          const tex=gl.getParameter(gl.TEXTURE_BINDING_2D);
          if(tex)nativeSizes.set(tex,[args[5].width,args[5].height]);
        }
        return upload(...args);
      };
    }
    parallelCompile = gl.getExtension('KHR_parallel_shader_compile');
    initShaders();
    gl.flush();
    return true;
  }
  function* initializeResources() {
    if (!atlasTex) buildAtlas();
    yield;
    buildPetSpriteAtlas();
    buildPetDynamicBuffers();
    yield;
    yield* sceneSetup(currentSceneId);
    initialized = true;
  }
  function initGL() {
    if (initialized) return true;
    if (!startGL()) return false;
    const steps = initializeResources();
    while (!steps.next().done) { /* 兼容直接调用 setEnabled 的入口 */ }
    return true;
  }

  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function waitForGpu() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) throw new Error('无法创建 WebGL 同步对象');
    gl.flush();
    try {
      let status;
      do {
        await nextFrame();
        status = gl.clientWaitSync(fence, 0, 0);
      } while (status === gl.TIMEOUT_EXPIRED);
      if (status === gl.WAIT_FAILED) throw new Error('WebGL 同步失败');
    } finally {
      gl.deleteSync(fence);
    }
  }

  // 复用真实画布和完整画质。2D 仍在显示时只画一帧，不开第二条动画循环。
  async function prepareFrame() {
    await nextFrame();
    if (enabled) return true;
    if (!startGL()) return false;
    preparedKey = null;
    const programs = [prefetchCuboidProg(currentSceneId),castShadowProg,petProg,shadowProg,postProg];
    if (currentSceneId === 'sea' && live.beaconOn) programs.push(ensureBeamProg(true));
    if (renderMode() === 'splat') programs.push(ensureSplatProg(true));
    if (live.rainOn || live.snowOn || currentSceneId === 'garden' ||
        (SEASONAL_SCENES.has(currentSceneId) && evalSeason().snowMix > .55)) {
      programs.push(ensureWeatherProg(true));
    }
    gl.flush();
    const steps = initialized ? sceneSetup(currentSceneId) : initializeResources();
    do { await nextFrame(); } while (!steps.next().done);
    if (parallelCompile) {
      const pending = p => !p._checked && !gl.getProgramParameter(p, parallelCompile.COMPLETION_STATUS_KHR);
      while (programs.some(pending)) {
        if (gl.isContextLost()) throw new Error('WebGL 上下文丢失');
        await nextFrame();
      }
    } else await waitForGpu();
    programs.forEach(verifyProg);
    if (enabled) return true;
    const key = currentSceneCacheKey();
    renderFrame(performance.now(), true);
    await waitForGpu();
    preparedKey = key;
    return true;
  }

  function bindPointerControls(el) {
    let dragging = false, moved = false, sx = 0, sy = 0, lx = 0, ly = 0;
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true; moved = false;
      sx = lx = e.clientX; sy = ly = e.clientY;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 5) moved = true;
      lx = e.clientX; ly = e.clientY;
      if (moved) {
        camera().yaw -= dx * 0.008;
        camera().pitch = Math.max(0.04, Math.min(1.26, camera().pitch + dy * 0.008));
      }
    });
    el.addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false;
      if (!moved && onGroundClickCallback && (renderMode() !== 'photo' || cfg.photoPets)) {
        const hit = raycastGround(e.clientX, e.clientY);
        if (hit) {
          live.clickRing = { wx: hit.wx, wz: hit.wz, t: 0 };
          onGroundClickCallback(hit.px, hit.py);
        }
      }
    });
    el.addEventListener('pointercancel', () => { dragging = false; });
    el.addEventListener('wheel', e => {
      e.preventDefault();
      camera().zoom = Math.max(currentModel()?.cloudSea ? .43 : .62, Math.min(2.6, camera().zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    }, { passive: false });
    el.addEventListener('dblclick', () => {
      if (camera()===gardenCamera && camera().cam==='persp') {
        Object.assign(gardenCamera,gardenView);
        return;
      }
      if (camera()===cabinCamera && camera().cam==='persp') {
        Object.assign(cabinCamera,cabinView);
        return;
      }
      if (camera()===seaCamera && camera().cam==='persp') {
        Object.assign(seaCamera,seaView);
        return;
      }
      if (camera()===campCamera && camera().cam==='persp') {
        Object.assign(campCamera,campView);
        return;
      }
      if (camera()===townCamera && camera().cam==='persp') {
        Object.assign(townCamera,streetView);
        return;
      }
      if (currentModel()?.diorama && camera().cam==='persp') {
        Object.assign(camera(),dioramaView(currentSceneId));
        return;
      }
      if (camera() === photoCamera && camera().cam === 'persp') {
        Object.assign(photoCamera, { yaw: -.38, pitch: .36, zoom: 1.05 });
        return;
      }
      camera().yaw = camera().cam === 'front' ? 0.0 : -0.46;
      camera().pitch = camera().cam === 'front' ? 0.14 : 0.48;
      camera().zoom = currentModel()?.cloudSea ? (camera().cam==='iso'?.645:.608) : 1.0;
    });
  }

  return {
    mount(canvasEl, onStats, onGroundClick) {
      canvas = canvasEl;
      onStatsCallback = onStats || null;
      onGroundClickCallback = onGroundClick || null;
      bindPointerControls(canvas);
    },
    prepare() {
      if (!preparing) preparing = prepareFrame().finally(() => { preparing = null; });
      return preparing;
    },
    isPrepared(id) { return !preparing && preparedKey === currentSceneCacheKey(id); },
    setEnabled(on) {
      if (on === enabled) return true;
      if (on) {
        if (!initGL()) return false;
        enabled = true;
        canvas.hidden = false;
        lastT = performance.now();
        if (renderMode() === 'splat') ensureSplatBatch();
        notifyStats();
      } else {
        enabled = false;
        releaseBackgrounds();
        trimModels();
        if (canvas) canvas.hidden = true;
        scheduleReclaim();
      }
      return true;
    },
    isEnabled() { return enabled; },
    isInitialized() { return initialized; },
    setLowMemory(value) {
      lowMemory = value;
      if (value) { trimModels(false); trimSceneBatches(); }
    },
    setPaused(value, reclaim = false) {
      paused = value;
      // Free inactive maps on a real visibility change, not a short render
      // pause for a still frame or a style transition.
      if (paused && reclaim) {
        releaseBackgrounds();
        trimModels(false);
        scheduleReclaim();
      } else if (enabled) clearTimeout(reclaimTimer);
      lastT = performance.now();
    },
    renderAt(now, pixelBudget) {
      if (!paused) renderFrame(now, false, pixelBudget);
    },
    renderOnce() {
      renderFrame(performance.now());
    },
    async loadCourtyard(style='blender') {
      const scene=currentSceneId, key=styleKey(style,scene);
      if (!SUPPORTED_SCENES.has(scene)) return;
      if (farmModels.has(key)) {
        touchModel(farmModels.get(key));
        return farmModels.get(key).orbital?.select(live.orbit);
      }
      if (!farmLoads.has(key)) {
        const photo = style === 'photo';
        const build = async () => {
          const api = {linkDeferred, verifyProg, uLoc, Mat4};
          const diorama = !['farm','town','camp','sea','cabin','garden'].includes(scene);
          if (diorama && !dioramaMeshes.has(scene)) {
            const load=async()=>{
              dioramaSun ??= createDioramaSun(gl,api);
              const materialOnly = scene !== 'airship';
              let program = retiredPrograms.get(scene);
              if (program) {
                retiredPrograms.delete(scene);
              } else {
                const vs=shaderSrcs.makeSceneVS(true,scene);
                program=linkDeferred(vs,shaderSrcs.buildCuboidFSForScene(scene,true,materialOnly));
                // Overlap ANGLE linking with compressed mesh decoding.
                gl.flush();
              }
              let mesh;
              try {
                mesh=await loadDiorama(gl,scene,dioramaSun,evalLighting().sunDir);
                // Decode the selected layers while ANGLE links. The second
                // path below covers a later switch from Blender to photo.
                if (photo && dioramaScanLayers[scene]) {
                  mesh.compactScans = (await loadFarmMaterials(gl,dioramaScanLayers[scene])).layers;
                }
                if(scene==='glasshall')mesh.lancets=await loadMapTexture(gl,'glasshall-lancets.png');
                if(scene==='karst'){
                  mesh.uLimestone=await loadMapTexture(gl,'karst-limestone.png');
                  gl.bindTexture(gl.TEXTURE_2D,mesh.uLimestone);
                  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
                    gl.texParameteri(gl.TEXTURE_2D,axis,gl.MIRRORED_REPEAT);
                  mesh.uSurveyMap=createSurveyMap(gl);
                }
                if(scene==='weatherstation'){
                  mesh.uTundra=await loadMapTexture(gl,'alpine-ground.png');
                  mesh.uMetLabels=createMetLabels(gl);
                }
                if(scene==='projection'){
                  [mesh.uFilms,mesh.uPosters]=await Promise.all(
                    ['cinema-films.png','cinema-posters.png'].map(f=>loadMapTexture(gl,f)));
                }
                if(scene==='printshop'){
                  mesh.uWoodcuts=await loadMapTexture(gl,'print-proofs.png');
                  mesh.uSpecimen=createPressSpecimen(gl);
                }
                if(scene==='deep'){
                  mesh.divePrints=createDivePrints(gl);
                }
                if(scene==='nightferry'){
                  mesh.signs=createHarborSigns(gl);
                }
                if(scene==='space')mesh.orbital=orbitalTextures(gl);
                if(scene==='airship')mesh.cloudSea=await loadMapTexture(gl,'airship-clouds.webp');
                while (!program._checked && parallelCompile && !gl.getProgramParameter(program,parallelCompile.COMPLETION_STATUS_KHR)) {
                  if (gl.isContextLost()) throw new Error('WebGL 上下文丢失');
                  await new Promise(resolve => setTimeout(resolve,16));
                }
                return Object.assign(mesh,{program:verifyProg(program),materialOnly});
              } catch (error) {
                mesh?.dispose();
                // ANGLE can still be polling this program on a failed fetch.
                if (!gl.isContextLost()) gl.getProgramParameter(program,gl.LINK_STATUS);
                gl.deleteProgram(program);
                throw error;
              }
            };
            dioramaMeshes.set(scene,load().catch(err=>{dioramaMeshes.delete(scene);throw err;}));
          }
          const mesh = await (diorama ? dioramaMeshes.get(scene) : loadCourtyardMesh(photo,scene));
          let materials=null;
          if (photo) {
            if (diorama) {
              const layers = dioramaScanLayers[scene];
              if (layers) {
                mesh.compactScans ??= (await loadFarmMaterials(gl,layers)).layers;
                mesh.scans = mesh.compactScans;
                if (festivalDioramaColors[live.festival]) await fullMaterials();
              } else mesh.scans = (await fullMaterials()).layers;
              if(scene==='kiteroof')mesh.roofSky ??= await loadMapTexture(gl,'kiteroof-sky.webp');
              if(scene==='train')mesh.valley ??= await loadMapTexture(gl,'train-valley.webp');
            }
            else {
              const scans=await fullMaterials();
              await ensureForest(gl,scans,scene);
              materials=createFarmMaterials(gl,scans,api,mesh.light,scene);
            }
          }
          if (scene==='garden') {
            sakuraTexture ??= loadSakuraTexture(gl).catch(err=>{sakuraTexture=null;throw err;});
            mesh.sakura=await sakuraTexture;
          }
          if(mesh.orbital)await mesh.orbital.select(live.orbit);
          const model = diorama ? mesh : createCourtyard(gl, mesh, api, materials, scene);
          if (photo && !mesh.compactScans) model.usesFullScans = true;
          farmModels.set(key, model);
          touchModel(model);
        };
        farmLoads.set(key,build().finally(()=>{
          farmLoads.delete(key);
          trimModels();
        }));
      }
      await farmLoads.get(key);
    },
    setConfig(patch) {
      // Keep the last pixel style available if a model cannot be loaded.
      if (patch.mode === 'blender' || patch.mode === 'photo') {
        if (farmModels.has(styleKey(patch.mode))) {
          modelStyle = patch.mode;
          trimSceneBatches();
          touchModel(currentModel());
        }
        patch = { ...patch, mode: cfg.mode };
      } else if (patch.mode) modelStyle = null;
      if (patch.mode && suspendedView && suspendedView.key !== styleKey(modelStyle)) suspendedView=null;
      if(patch.mode && currentSceneId==='space')refreshOrbit();
      const cameraChanged = patch.cam;
      if (camera() !== cfg) {
        patch = { ...patch };
        for (const key of Object.keys(camera())) {
          if (key in patch) { camera()[key] = patch[key]; delete patch[key]; }
        }
      }
      Object.assign(cfg, patch);
      for (const key of ['res', 'outline', 'dither']) {
        if (key in patch) qualityOverrides[key] = patch[key];
      }
      syncQualityDefaults();
      cfg.bright = Math.min(1.2, Math.max(0.3, Number(cfg.bright) || 1.0));
      if (cameraChanged) {
        const pose = camera();
        if (pose.cam === 'front') Object.assign(pose, {yaw:0, pitch:.14, zoom:1.06});
        else if (pose.cam === 'iso') Object.assign(pose, {yaw:-.46, pitch:.48, zoom:1});
        else Object.assign(pose, currentModel()?.diorama ? dioramaView(currentSceneId) : pose===gardenCamera ? gardenView : pose===cabinCamera ? cabinView : pose===seaCamera ? seaView : pose===campCamera ? campView : pose===townCamera ? streetView : {yaw:-.38,pitch:.36,zoom:1.05});
      }
      if(cameraChanged && currentModel()?.cloudSea && camera().cam!=='persp')camera().zoom=camera().cam==='iso'?.645:.608;
      if (renderMode() === 'splat' && initialized) ensureSplatBatch();
      notifyStats();
    },
    async nativeTransfer(idle,send){
      const model=currentModel(), scene=currentSceneId, style=renderMode();
      if(!enabled || !gl || suspendedView || farmLoads.size || gl.isContextLost())throw Error('3D 场景未就绪');
      const textures=[], images=[];
      const add=(name,tex,count=0)=>{
        if(!tex)return;
        const [w,h]=count?[1024,1024]:name==='ao'?[128,128]:nativeSizes.get(tex)||[];
        if(!w || !h)throw Error('缺少纹理尺寸 '+name);
        const t=count?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D;
        const prev=gl.getParameter(count?gl.TEXTURE_BINDING_2D_ARRAY:gl.TEXTURE_BINDING_2D);
        gl.bindTexture(t,tex);
        const params=[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER,gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_MAX_LEVEL]
          .map(p=>[p,gl.getTexParameter(t,p)]);
        gl.bindTexture(t,prev);
        textures.push(tex);
        images.push({name,w,h,count,params});
      };
      add('atlas',atlasTex);
      add('pets',getActivePetAtlasTex());
      if(model?.diorama){
        add('ao',cuboidBatch.groundAoTex);
        for(const key of ['prints','lancets','uLimestone','uSurveyMap','uTundra','uMetLabels','uFilms','uPosters',
            'uWoodcuts','uSpecimen','divePrints','signs','cloudSea','roofSky','valley'])add(key,model[key]);
        if(model.orbital){
          if(model.orbital.index!==live.orbit)throw Error('行星切换中');
          add('instruments',model.orbital.instruments);
          model.orbital.maps.forEach((t,i)=>add('map'+i,t));
        }
        if(style==='photo' && model.compactScans && !festivalBatch)add('scans',model.compactScans,dioramaScanLayers[scene].length);
      }
      if(model && style==='photo' && (!model.compactScans || festivalBatch)){
        add('full',fullScans.layers,17);
        if(!model.diorama)add('pano',fullScans.pano);
      }
      if(scene==='garden' && model)add('sakura',await sakuraTexture);
      const packet=JSON.parse(JSON.stringify({scene,style,cfg,pose:camera(),animTime,live,idle,
        width:canvas.width,height:canvas.height,images,slots:[...petSpriteMap],lights:cuboidBatch?.lights,
        festivals:FESTIVAL_DEFS.map(f=>f.id)}));
      await send(packet);
      const f=gl.createFramebuffer();
      try{
        for(let idx=0;idx<textures.length;idx++){
          const {w,h,count}=images[idx],tex=textures[idx];
          for(let layer=0;layer<(count||1);layer++){
            if(currentSceneId!==scene || currentModel()!==model || !enabled)throw Error('场景已切换');
            const prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
            const pixels=new Uint8Array(w*h*4);
            try{
              gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f);
              if(count)gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,layer);
              else gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
              if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('纹理不可读取');
              gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
              if(gl.getError()!==gl.NO_ERROR)throw Error('纹理读取失败');
            }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev);}
            await send(pixels);
          }
        }
      }finally{gl.deleteFramebuffer(f);}
      return packet;
    },
    async nativeStart(p,images,driver,assets){
      // Runs only in the native worker. Input is data, never script or shaders.
      currentSceneId=p.scene;
      Object.assign(cfg,p.cfg);Object.assign(live,p.live);
      animTime=p.animTime;
      gl=driver;
      canvas={width:p.width,height:p.height,getBoundingClientRect(){return this;},classList:{contains:()=>false,toggle(){}}};
      initShaders();
      atlasTex=images.atlas;petAtlasTex=images.pets;petSpriteMap=new Map(p.slots);
      buildPetDynamicBuffers();
      const api={linkDeferred,verifyProg,uLoc,Mat4}, scene=p.scene;
      if(p.style==='photo'||p.style==='blender'){
        modelStyle=p.style;
        const photo=p.style==='photo';
        const yard=['farm','town','camp','sea','cabin','garden'].includes(scene);
        let m;
        if(images.full)fullScans={layers:images.full,pano:images.pano};
        if(yard){
          const mesh=await loadCourtyardMesh(photo,scene,assets);
          mesh.sakura=images.sakura;
          const materials=photo?createFarmMaterials(gl,fullScans,api,mesh.light,scene):null;
          m=createCourtyard(gl,mesh,api,materials,scene);
        }else{
          dioramaSun=createDioramaSun(gl,api);
          m=uploadDiorama(gl,scene,assets.shift(),dioramaSun,evalLighting().sunDir);
          m.materialOnly=scene!=='airship';
          m.program=verifyProg(linkDeferred(shaderSrcs.makeSceneVS(true,scene),shaderSrcs.buildCuboidFSForScene(scene,true,m.materialOnly)));
          Object.assign(m,images);
          m.scans=images.scans||images.full;
          if(images.scans)m.compactScans=m.scans;
          if(images.instruments)m.orbital={index:live.orbit,instruments:images.instruments,maps:[0,1,2,3].map(i=>images['map'+i])};
        }
        farmModels.set(styleKey(modelStyle),m);
        cuboidBatch={groundAoTex:images.ao,lights:p.lights||[]};
      }else{
        for(const step of sceneSetup(scene)){ /* construct batches once */ }
      }
      Object.assign(camera(),p.pose);
      initialized=enabled=true;paused=false;
    },
    rendererInfo() {
      const m=currentModel();
      return {scene:currentSceneId,mesh:m?.nativeMesh?'native':'web',shadow:m?.nativeShadow?'d3d11':'webgl2'};
    },
    getConfig() { return { ...cfg, ...camera(), mode: renderMode(), preferredMode: modelStyle || cfg.mode }; },
    supportsScene(id) { return SUPPORTED_SCENES.has(id); },
    setScene(id, deferBuild = false) {
      if (!SUPPORTED_SCENES.has(id)) return false;
      if (suspendedView && suspendedView.scene !== id) suspendedView = null;
      currentSceneId = id;
      canvas?.classList.toggle('kite-roof',id==='kiteroof');
      canvas?.classList.toggle('glass-hall',id==='glasshall');
      canvas?.classList.toggle('clock-loft',id==='clocktower');
      canvas?.classList.toggle('glow-grove',id==='glowgrove');
      canvas?.classList.toggle('polar-lake',id==='aurora');
      canvas?.classList.toggle('river-valley',id==='watermill');
      canvas?.classList.toggle('centered-room',id==='printshop'||id==='karst'||id==='projection'||id==='weatherstation'||id==='watermill'||id==='aurora'||id==='glowgrove'||id==='clocktower'||id==='glasshall'||id==='kiteroof');
      syncQualityDefaults();
      if (initialized && !deferBuild) activateScene(id);
      return true;
    },
    syncFromApp(appState) {
      if (appState.clock !== undefined) live.clock = appState.clock;
      if (appState.season !== undefined) live.season = appState.season;
      if (appState.fireOn !== undefined) live.fireOn = !!appState.fireOn;
      if (appState.rainOn !== undefined) live.rainOn = !!appState.rainOn;
      if (Number.isFinite(appState.rainStrength)) live.rainStrength = clamp01(appState.rainStrength);
      if (appState.snowOn !== undefined) live.snowOn = !!appState.snowOn;
      if (appState.grotto !== undefined) live.grotto=appState.grotto;
      if (appState.roof !== undefined) live.roof=appState.roof;
      if (appState.hall !== undefined) live.hall=appState.hall;
      if (appState.loft !== undefined) live.loft=appState.loft;
      if (appState.glade !== undefined) live.glade=appState.glade;
      if (appState.polar !== undefined) live.polar=appState.polar;
      if (appState.mill !== undefined) live.mill=appState.mill;
      if (appState.alpine !== undefined) live.alpine=appState.alpine;
      if (appState.cinema !== undefined) live.cinema=appState.cinema;
      if (appState.letterpress !== undefined) live.letterpress=appState.letterpress;
      if (appState.abyss !== undefined) live.abyss=appState.abyss;
      if (appState.wharf !== undefined) live.wharf=appState.wharf;
      if (appState.onsen !== undefined) live.onsen=appState.onsen;
      if (appState.caravan !== undefined) live.caravan=appState.caravan;
      if (appState.garden !== undefined) live.garden=appState.garden;
      if (appState.cabin !== undefined) live.cabin=appState.cabin;
      if (appState.shore !== undefined) live.shore=appState.shore;
      if (appState.beaconOn !== undefined) live.beaconOn = !!appState.beaconOn;
      if (appState.chimeOn !== undefined) live.chimeOn = !!appState.chimeOn;
      if (appState.planet !== undefined && currentSceneId==='space') {
        const index=orbitalBodies.indexOf(appState.planet);
        if(index>=0 && live.orbit!==index){
          live.orbit=index;
          live.orbitStart=animTime;
          refreshOrbit();
        }
      }
      if (appState.armOn !== undefined) live.armOn=!!appState.armOn;
      if (appState.trainOn !== undefined) live.trainOn = !!appState.trainOn;
      if (appState.fanOn !== undefined) live.fanOn = !!appState.fanOn;
      if (appState.clockOn !== undefined) live.clockOn = !!appState.clockOn;
      if (appState.cafeOn !== undefined) live.cafeOn = !!appState.cafeOn;
      if (appState.bakeryOn !== undefined) live.bakeryOn = !!appState.bakeryOn;
      if (appState.pets !== undefined) live.pets = appState.pets;
      if (appState.decors !== undefined) live.decors = appState.decors;
      if (appState.festival !== undefined && appState.festival !== live.festival) {
        live.festival = appState.festival;
        if (initialized && enabled && currentSceneId === 'farm') activateScene('farm');
      }
    },
  };
})();
