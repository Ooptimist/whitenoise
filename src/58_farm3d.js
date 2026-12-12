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
  function groundYAt(wx, wz) {
    if (currentSceneId === 'town') return wz <= -1.8 ? 0.18 : 0.02;
    if (currentSceneId === 'cabin') return (wx > -4.6 && wx < 4.4 && wz > -2.2 && wz < 7.8) ? 0.06 : 0.02;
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
    cam: 'iso',       // 'iso' | 'persp' | 'front'
    tod: 'sync',      // 'sync' | 'day' | 'sunset' | 'night'
    res: 240,         // 180 | 240 | 360 | 0
    outline: true,
    dither: true,
    spin: false,
    bright: 1.0,      // 画面亮度倍率（0.3 ~ 1.2）：天空与场景受光面一起变，篝火、灯笼、亮窗等自发光像素不变
    yaw: -0.46,       // 偏正面略带等轴测纵深，一眼看清与 2D 一致的左屋右树空间关系！
    pitch: 0.48,
    zoom: 1.0,
  };

  const live = {
    clock: 15,
    season: 0,
    fireOn: true,
    rainOn: false,
    snowOn: false,
    chimeOn: true,
    trainOn: true,
    fanOn: true,
    clockOn: true,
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
  let rafId = 0;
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
  let cuboidBatch = null;
  let splatBatch = null;
  const sceneCache = {};
  let cuboidProg = null, splatProg = null, postProg = null, weatherProg = null, petProg = null, shadowProg = null, beamProg = null;
  let castShadowProg = null;
  let emptyVao = null, weatherVao = null, rainVao = null, beamVao = null, weatherCount = 0;
  let petVao = null, petVbo = null, shadowVao = null, shadowVbo = null;
  let fbo = null, colorTex = null, metaTex = null, depthRb = null;
  let fbW = 0, fbH = 0;

  const ATLAS_SIZE = 256;
  const TILE = 16;
  const TILE_WORLD = 1.35;

  /* ==================== 1. 建筑与地形像素图集 ==================== */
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

    // ==================== Row 3 & Row 4: 小镇街角专用像素材质 ====================
    (function (tx, ty) {                                                       // 0,3 沥青马路
      fill(tx, ty, '#576d87');
      for (let i = 0; i < 16; i++) px(tx, ty, (i * 5 + 2) % 15, (i * 7 + 1) % 15, i % 3 ? '#657c96' : '#4a5f78', 2, 1);
    })(0, 3);
    (function (tx, ty) {                                                       // 1,3 人行道浅灰石砖
      fill(tx, ty, '#cbd4d8');
      px(tx, ty, 0, 0, '#e2e8ea', 16, 1);
      for (let y = 0; y < 16; y += 8) px(tx, ty, 0, y + 7, '#97b3c4', 16, 1);
      for (let x = 0; x < 16; x += 8) px(tx, ty, x, 0, '#97b3c4', 1, 8);
      for (let x = 4; x < 16; x += 8) px(tx, ty, x, 8, '#97b3c4', 1, 8);
    })(1, 3);
    (function (tx, ty) {                                                       // 2,3 城市街角底座切面（石沿+混凝土+深岩基）
      fill(tx, ty, '#4f5d70');
      px(tx, ty, 0, 0, '#cbd4d8', 16, 2);
      px(tx, ty, 0, 2, '#97b3c4', 16, 2);
      px(tx, ty, 0, 11, '#31394a', 16, 5);
      for (let x = 2; x < 15; x += 6) px(tx, ty, x, 5, '#627187', 3, 2);
      for (let x = 4; x < 15; x += 7) px(tx, ty, x, 9, '#3d4759', 4, 2);
    })(2, 3);
    (function (tx, ty) {                                                       // 3,3 咖啡馆青绿木墙裙
      fill(tx, ty, '#3a6a6c');
      px(tx, ty, 0, 0, '#4f8a8a', 16, 2); px(tx, ty, 0, 14, '#1c473c', 16, 2);
      for (let x = 2; x < 14; x += 6) {
        px(tx, ty, x, 3, '#1c473c', 5, 10);
        px(tx, ty, x + 1, 4, '#4f8a8a', 3, 8);
        px(tx, ty, x + 2, 5, '#3a6a6c', 2, 6);
      }
    })(3, 3);
    (function (tx, ty) {                                                       // 4,3 咖啡馆青白条纹雨棚
      fill(tx, ty, '#508b8b');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#ede2ca', 2, 16);
      px(tx, ty, 0, 0, '#f4f0e4', 16, 1);
      px(tx, ty, 0, 14, '#2f595a', 16, 2);
    })(4, 3);
    (function (tx, ty) {                                                       // 5,3 CAFE 咖啡馆招牌
      fill(tx, ty, '#183d35');
      px(tx, ty, 1, 1, '#2f5d5e', 14, 14);
      px(tx, ty, 1, 1, '#4f8a8a', 14, 2);
      // 左侧小咖啡杯 + 右侧清晰亮奶油 CAFE 字标
      px(tx, ty, 2, 5, '#fff6dc', 3, 5); px(tx, ty, 5, 6, '#fff6dc', 1, 3); px(tx, ty, 2, 11, '#f2c15a', 4, 1);
      px(tx, ty, 7, 5, '#fff6dc', 2, 6); px(tx, ty, 7, 5, '#fff6dc', 7, 2);
      px(tx, ty, 9, 8, '#fff6dc', 4, 1); px(tx, ty, 7, 10, '#fff6dc', 7, 1);
    })(5, 3);
    (function (tx, ty) {                                                       // 6,3 面包房暖奶油墙
      fill(tx, ty, '#ecdaa2');
      px(tx, ty, 0, 0, '#f5e8be', 16, 2); px(tx, ty, 0, 14, '#dcbd80', 16, 2);
      px(tx, ty, 3, 5, '#f5e8be', 4, 2); px(tx, ty, 10, 9, '#dcbd80', 4, 2);
    })(6, 3);
    (function (tx, ty) {                                                       // 7,3 面包房珊瑚红白条纹雨棚
      fill(tx, ty, '#a75748');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#ede2ca', 2, 16);
      px(tx, ty, 0, 0, '#f5ebd6', 16, 1);
      px(tx, ty, 0, 14, '#73382f', 16, 2);
    })(7, 3);
    (function (tx, ty) {                                                       // 8,3 面包房法棍木招牌
      fill(tx, ty, '#5e3a28'); px(tx, ty, 1, 1, '#7d4f35', 14, 14);
      px(tx, ty, 3, 5, '#e0b45a', 10, 6); px(tx, ty, 4, 4, '#f2d07e', 8, 2);
      px(tx, ty, 5, 6, '#c98b5e', 1, 3); px(tx, ty, 8, 6, '#c98b5e', 1, 3); px(tx, ty, 11, 6, '#c98b5e', 1, 3);
    })(8, 3);
    (function (tx, ty) {                                                       // 9,3 商铺橱窗（白天蓝灰玻璃，夜间 shader 暖黄发亮！）
      fill(tx, ty, '#566c86');
      px(tx, ty, 2, 2, '#7c99b5', 6, 5); px(tx, ty, 9, 3, '#7c99b5', 4, 4);
      px(tx, ty, 0, 0, '#5e3a28', 16, 2); px(tx, ty, 0, 14, '#5e3a28', 16, 2);
      px(tx, ty, 0, 0, '#5e3a28', 2, 16); px(tx, ty, 14, 0, '#5e3a28', 2, 16);
      px(tx, ty, 7, 1, '#7d4f35', 2, 14);
    })(9, 3);
    (function (tx, ty) {                                                       // 10,3 咖啡馆青灰屋顶
      fill(tx, ty, '#3c6b6a'); px(tx, ty, 0, 0, '#508b8b', 16, 2); px(tx, ty, 0, 14, '#274848', 16, 2);
      for (let y = 4; y < 14; y += 4) px(tx, ty, 0, y, '#305756', 16, 1);
    })(10, 3);
    (function (tx, ty) {                                                       // 11,3 面包房暖棕屋顶
      fill(tx, ty, '#805036'); px(tx, ty, 0, 0, '#caa371', 16, 2); px(tx, ty, 0, 14, '#5a3522', 16, 2);
      for (let y = 4; y < 14; y += 4) px(tx, ty, 0, y, '#6b412a', 16, 1);
    })(11, 3);
    (function (tx, ty) {                                                       // 12,3 红邮筒正面
      fill(tx, ty, '#b13e53'); px(tx, ty, 0, 0, '#cc5467', 16, 3); px(tx, ty, 0, 13, '#8f2f45', 16, 3);
      px(tx, ty, 3, 5, '#1a1c2c', 10, 2); px(tx, ty, 4, 9, '#e9dfc8', 8, 3);
    })(12, 3);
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
    (function (tx, ty) {                                                       // 3,4 候车玻璃雨棚
      fill(tx, ty, '#8eb1c7'); px(tx, ty, 0, 0, '#333c57', 16, 2); px(tx, ty, 0, 14, '#333c57', 16, 2);
      px(tx, ty, 0, 0, '#333c57', 2, 16); px(tx, ty, 14, 0, '#333c57', 2, 16);
      px(tx, ty, 7, 0, '#566c86', 2, 16); px(tx, ty, 3, 4, '#c7e2f2', 3, 6);
    })(3, 4);
    (function (tx, ty) {                                                       // 4,4 复古街角时钟
      fill(tx, ty, '#333c57'); px(tx, ty, 2, 2, '#f4efe0', 12, 12);
      px(tx, ty, 7, 4, '#1a1c2c', 2, 5); px(tx, ty, 7, 7, '#b13e53', 5, 2);
    })(4, 4);
    (function (tx, ty) {                                                       // 5,4 复古蓝绿单车/铁件
      fill(tx, ty, '#508384'); px(tx, ty, 0, 0, '#72a7a8', 16, 3); px(tx, ty, 0, 13, '#334d54', 16, 3);
    })(5, 4);
    (function (tx, ty) {                                                       // 6,4 马路白色虚线标线
      fill(tx, ty, '#576d87'); px(tx, ty, 2, 6, '#c9d3d9', 10, 4);
    })(6, 4);
    (function (tx, ty) {                                                       // 7,4 铸铁井盖
      fill(tx, ty, '#4f627a'); px(tx, ty, 2, 2, '#6c8099', 12, 12);
      px(tx, ty, 4, 4, '#44556b', 8, 8); px(tx, ty, 6, 6, '#7b90a8', 4, 4);
    })(7, 4);
    (function (tx, ty) {                                                       // 8,4 雨棚小蓝鸟
      fill(tx, ty, '#658eae'); px(tx, ty, 4, 4, '#d9e8f5', 8, 6); px(tx, ty, 6, 6, '#1a1c2c', 2, 2);
    })(8, 4);

    // ==================== Row 5: 森林营地 & 海边灯塔 专用像素材质 ====================
    (function (tx, ty) {                                                       // 0,5 陶红帆布帐篷
      fill(tx, ty, '#b05647');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#964236', 1, 16);
      px(tx, ty, 1, 0, '#c86c5a', 2, 16); px(tx, ty, 9, 0, '#c86c5a', 2, 16);
      px(tx, ty, 0, 14, '#7d342b', 16, 2);
    })(0, 5);
    (function (tx, ty) {                                                       // 1,5 暖卡其帆布帐篷
      fill(tx, ty, '#b99563');
      for (let x = 0; x < 16; x += 4) px(tx, ty, x, 0, '#9b7748', 1, 16);
      px(tx, ty, 1, 0, '#cfa976', 2, 16); px(tx, ty, 9, 0, '#cfa976', 2, 16);
      px(tx, ty, 0, 14, '#7d5e38', 16, 2);
    })(1, 5);
    (function (tx, ty) {                                                       // 2,5 帐篷深色门洞
      fill(tx, ty, '#232436');
      px(tx, ty, 0, 0, '#5a3d2d', 2, 16); px(tx, ty, 14, 0, '#5a3d2d', 2, 16);
      px(tx, ty, 3, 2, '#34364d', 10, 2);
    })(2, 5);
    (function (tx, ty) {                                                       // 3,5 森林深绿松针
      fill(tx, ty, '#2e644b');
      for (let y = 0; y < 16; y += 4) {
        px(tx, ty, 0, y, '#43815e', 16, 2);
        px(tx, ty, 0, y + 3, '#1f4938', 16, 1);
        for (let x = (y % 8 === 0 ? 1 : 3); x < 15; x += 4) px(tx, ty, x, y + 1, '#589b6f', 2, 1);
      }
    })(3, 5);
    (function (tx, ty) {                                                       // 4,5 远景薄雾青松
      fill(tx, ty, '#6fa695');
      for (let y = 0; y < 16; y += 4) {
        px(tx, ty, 0, y, '#89bcae', 16, 1);
        px(tx, ty, 0, y + 3, '#578a7b', 16, 1);
      }
    })(4, 5);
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
    (function (tx, ty) {                                                       // 9,5 灯塔朱红条带
      fill(tx, ty, '#b6404d'); px(tx, ty, 0, 0, '#d15a66', 16, 2); px(tx, ty, 0, 14, '#8c2d39', 16, 2);
      for (let x = 3; x < 15; x += 5) px(tx, ty, x, 4, '#c44b58', 2, 8);
    })(9, 5);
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
    (function (tx, ty) {                                                       // 13,5 沙滩遮阳伞红白条纹
      fill(tx, ty, '#cf5e51');
      for (let x = 0; x < 16; x += 8) px(tx, ty, x, 0, '#f4ebd6', 4, 16);
      px(tx, ty, 0, 14, '#9c3f36', 16, 2);
    })(13, 5);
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
    (function (tx, ty) {                                                       // 0,6 木屋原木横板墙
      drawWood(tx, ty, '#80573b', '#9a6d4d', '#583925', '#6e4930');
    })(0, 6);
    (function (tx, ty) {                                                       // 1,6 木屋暖棕拼花地板
      drawWood(tx, ty, '#9e704a', '#b5845c', '#744e30', '#8b5e3c');
    })(1, 6);
    (function (tx, ty) {                                                       // 2,6 木屋底座切面
      fill(tx, ty, '#4a3326');
      px(tx, ty, 0, 0, '#9e704a', 16, 2); px(tx, ty, 0, 2, '#6d4a34', 16, 3);
      px(tx, ty, 0, 11, '#2c1e18', 16, 5);
      for (let x = 2; x < 15; x += 6) px(tx, ty, x, 6, '#5e4130', 4, 2);
    })(2, 6);
    (function (tx, ty) {                                                       // 3,6 奶油菱纹编织地毯
      fill(tx, ty, '#ebe0c9');
      px(tx, ty, 0, 0, '#dfd1b6', 16, 1); px(tx, ty, 0, 15, '#dfd1b6', 16, 1);
      for (const [x, y] of [[3,3],[11,3],[7,7],[3,11],[11,11]]) {
        px(tx, ty, x, y, '#9c3e4d', 2, 2); px(tx, ty, x + 1, y - 1, '#c98b5e', 1, 1);
      }
    })(3, 6);
    (function (tx, ty) {                                                       // 4,6 酒红地毯镶边
      fill(tx, ty, '#8f3646'); px(tx, ty, 0, 0, '#a94859', 16, 2); px(tx, ty, 0, 14, '#6b2532', 16, 2);
      for (let x = 2; x < 15; x += 4) px(tx, ty, x, 7, '#e8d8be', 2, 2);
    })(4, 6);
    (function (tx, ty) {                                                       // 5,6 暖砖红褶皱窗帘
      fill(tx, ty, '#a85c54');
      for (let x = 0; x < 16; x += 4) {
        px(tx, ty, x, 0, '#c2746b', 2, 16); px(tx, ty, x + 3, 0, '#7d403b', 1, 16);
      }
      px(tx, ty, 0, 9, '#d6a95c', 16, 1);
    })(5, 6);
    (function (tx, ty) {                                                       // 6,6 窗外蓝天白雪青松
      fill(tx, ty, '#62a4e2');
      px(tx, ty, 0, 11, '#eef4fa', 16, 5);
      // 两棵雪松剪影
      px(tx, ty, 4, 4, '#245944', 2, 8); px(tx, ty, 3, 6, '#245944', 4, 6); px(tx, ty, 2, 9, '#245944', 6, 3);
      px(tx, ty, 3, 6, '#eef4fa', 3, 1); px(tx, ty, 2, 9, '#eef4fa', 4, 1);
      px(tx, ty, 11, 5, '#2d6850', 2, 7); px(tx, ty, 10, 8, '#2d6850', 4, 4); px(tx, ty, 10, 8, '#eef4fa', 3, 1);
    })(6, 6);
    (function (tx, ty) {                                                       // 7,6 壁炉灰石砖
      fill(tx, ty, '#8f96a0');
      for (let r = 0; r < 4; r++) {
        const y = r * 4, off = (r % 2) * 4;
        px(tx, ty, 0, y, '#b0b7c2', 16, 1); px(tx, ty, 0, y + 3, '#676e78', 16, 1);
        for (let x = off; x < 16; x += 8) px(tx, ty, x, y, '#676e78', 1, 4);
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
    (function (tx, ty) {                                                       // 13,6 摇椅蓝绿软垫
      fill(tx, ty, '#487d82'); px(tx, ty, 0, 0, '#66a1a5', 16, 3); px(tx, ty, 0, 13, '#31575c', 16, 3);
      for (let x = 2; x < 15; x += 4) px(tx, ty, x, 5, '#599296', 2, 6);
    })(13, 6);
    (function (tx, ty) {                                                       // 14,6 铸铁茶壶/黑铁件
      fill(tx, ty, '#2d3242'); px(tx, ty, 2, 2, '#4a5268', 5, 4); px(tx, ty, 0, 13, '#1a1d29', 16, 3);
    })(14, 6);
    (function (tx, ty) {                                                       // 15,6 针织青蓝围巾
      fill(tx, ty, '#498b94');
      for (let y = 0; y < 16; y += 4) px(tx, ty, 0, y, '#6cb2ba', 16, 2);
      px(tx, ty, 0, 12, '#f0e4cc', 16, 2);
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

    atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* ==================== 2. 打包全部 18 只手绘像素宠物帧到 3D 宠物图集 ==================== */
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
    for (const key of Object.keys(SPR)) {
      if (!key.startsWith('pet')) continue;
      const frames = SPR[key];
      if (!Array.isArray(frames)) continue;
      frames.forEach((img, fi) => {
        if (!img || !img.width || !img.height) return;
        const w = img.width, h = img.height;
        const cellW = w + padX * 2, cellH = h + padTop;
        if (cx + cellW + 2 > AW) { cx = 2; cy += rowH + 2; rowH = 0; }
        if (cy + cellH + 2 > AH) return;
        g.drawImage(img, cx + padX, cy + padTop);
        petAtlasSlots.push({ key, fi, cx, cy, w, h, cellW, cellH, img });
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
      for (const def of DECOR_DEFS) {
        const w = 36, h = 30;
        if (cx + w + 2 > AW) { cx = 2; cy += rowH + 2; rowH = 0; }
        if (cy + h + 2 > AH) break;
        const tmp = document.createElement('canvas');
        tmp.width = w; tmp.height = h;
        const tg = tmp.getContext('2d');
        tg.imageSmoothingEnabled = false;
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
    petAtlasFestCache.set(fest, tex);
    return tex;
  }

  /* ==================== 3. 按 2D 原画 1:1 空间结构搭建 22×22 乡间小院 ==================== */
  function buildFarmSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], roof: [1,0], ridge: [2,0], darkWood: [3,0], step: [4,0],
      grassTop: [5,0], grassSide: [6,0], dirt: [7,0], interior: [8,0],
      cushion: [9,0], stone: [10,0], sign: [11,0], bowl: [12,0], kibble: [13,0],
      lantern: [14,0], metal: [15,0],
      dogFur: [0,1], dogFace: [1,1], dogCream: [2,1], collar: [3,1], bone: [4,1],
      flowerY: [5,1], flowerP: [6,1], plaster: [7,1], win: [8,1], door: [9,1],
      chimney: [10,1], wellRoof: [11,1], leaf: [12,1], water: [13,1], hay: [14,1], fire: [15,1],
      catFace: [2,2], chime: [3,2], smoke: [4,2], logEnd: [5,2], chick: [6,2], comb: [7,2],
      mtnFar: [8,2], mtnMid: [9,2], mtnNear: [10,2], pine: [11,2],
      redLantern: [0,13], couplet: [1,13], banner: [2,13], fuDiamond: [3,13], firecracker: [4,13], kumquat: [5,13],
      wreath: [6,13], giftRed: [7,13], giftGreen: [8,13], snowmanSnow: [9,13], xmasStar: [10,13],
      pumpkin3d: [11,13], ghostCharm: [12,13], moonLantern: [13,13], pinkLantern: [14,13], cyanLantern: [15,13],
      mugwort: [0,14], sachet: [1,14], zongzi: [2,14], violetGlow: [3,14], goldOsmanthus: [4,14],
      riddle: [5,14], zongziLeaf: [6,14], carrot: [7,14], nationalSign: [8,14],
    };

    function addBox(pos, size, tiles, opt = {}) {
      cuboids.push({
        pos, size,
        rot: opt.rot || [0, 0, 0],
        tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
        tag: opt.tag || 0,
        stretch: !!opt.stretch,
        part: opt.part || 0,
        pivot: opt.pivot || [0, 0, 0],
      });
    }

    /* ---------- 1. 26×26 宽敞正方形草地土层底座（X∈[-13,13], Z∈[-15,11]） ---------- */
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });

    /* ---------- 2. 严格复刻 2D 曲折黄土小路 (farmPath) ---------- */
    // 2D 路径点 [[94,54,7], [104,58,9], [119,69,11], [136,68,13], [156,79,16], [180,99,23]]
    const pathPts = [
      [54, 94, 1.15], [58, 104, 1.25], [64, 112, 1.35], [69, 120, 1.45],
      [68, 130, 1.55], [69, 140, 1.65], [75, 150, 1.85], [82, 160, 2.05],
      [90, 170, 2.30], [98, 180, 2.55],
    ];
    for (let i = 0; i < pathPts.length - 1; i++) {
      const [x0, y0, w0] = pathPts[i], [x1, y1, w1] = pathPts[i + 1];
      const wx0 = mapX(x0), wz0 = mapZ(y0), wx1 = mapX(x1), wz1 = mapZ(y1);
      const len = Math.hypot(wx1 - wx0, wz1 - wz0) + 0.55;
      const ang = Math.atan2(wx1 - wx0, wz1 - wz0);
      addBox([(wx0 + wx1) * 0.5, 0.018, (wz0 + wz1) * 0.5], [(w0 + w1) * 0.5, 0.04, len],
        T.dirt, { rot: [0, ang, 0] });
    }
    // 狗屋门口、水井边、篝火旁磨损土斑（对齐 2D farmGround）
    addBox([mapX(108), 0.016, mapZ(131)], [2.1, 0.04, 1.3], T.dirt);
    addBox([mapX(161), 0.016, mapZ(129)], [2.0, 0.04, 1.4], T.dirt);
    addBox([mapX(206), 0.016, mapZ(135)], [2.2, 0.04, 1.9], T.dirt);

    // 4 处小水洼（严格对应 2D puddles，仅在下雨时显现，晴天保持草地清爽！）
    for (const [px, py, pw] of [[33, 141, 1.5], [135, 151, 1.7], [260, 159, 2.0], [90, 104, 1.1]]) {
      addBox([mapX(px), 0.014, mapZ(py)], [pw, 0.03, pw * 0.6], T.water, { rot: [0, px * 0.05, 0], tag: 8 });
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

    // 农舍红瓦双坡大屋顶
    const hRoofA = 0.54;
    for (const [gy, gd, gh] of [[2.88, 3.22, 0.32], [3.18, 2.52, 0.32], [3.48, 1.80, 0.32], [3.76, 1.08, 0.28], [3.98, 0.44, 0.20]]) {
      addBox([hx - hW * 0.5 + 0.08, gy, hz], [0.18, gh, gd], T.plaster);
      addBox([hx + hW * 0.5 - 0.08, gy, hz], [0.18, gh, gd], T.plaster);
    }
    addBox([hx, 3.36, hz + 1.14], [hW + 0.90, 0.26, 2.86],
      [T.ridge, T.ridge, T.roof, T.darkWood, T.ridge, T.roof], { rot: [hRoofA, 0, 0], tag: 3 });
    addBox([hx, 3.36, hz - 1.14], [hW + 0.90, 0.26, 2.86],
      [T.ridge, T.ridge, T.roof, T.darkWood, T.roof, T.ridge], { rot: [-hRoofA, 0, 0], tag: 3 });
    addBox([hx, 4.14, hz], [hW + 1.02, 0.28, 0.42], T.ridge, { tag: 3 });

    // 农舍右侧红砖烟囱 + 飘升柔烟
    const cx = mapX(73), cz = hz - 0.58;
    addBox([cx, 4.10, cz], [0.74, 1.42, 0.74], T.chimney);
    addBox([cx, 4.86, cz], [0.92, 0.18, 0.92], T.wellRoof);
    addBox([cx, 5.28, cz], [0.38, 0.34, 0.38], T.smoke, { part: 6, pivot: [cx, 4.96, cz], tag: 7, stretch: true });
    addBox([cx + 0.20, 5.80, cz - 0.12], [0.50, 0.38, 0.50], T.smoke, { part: 7, pivot: [cx, 4.96, cz], tag: 7, stretch: true });

    // 柴火堆（严格对齐 2D 农舍右侧 x=88..103, y=86..95）
    const wpX = mapX(96), wpZ = mapZ(91);
    addBox([wpX, 0.40, wpZ], [1.10, 0.74, 1.28],
      [T.wood, T.wood, T.wood, T.darkWood, T.logEnd, T.logEnd]);
    addBox([wpX, 0.82, wpZ], [1.26, 0.10, 1.44], T.darkWood, { rot: [0.18, 0, 0] });

    /* ---------- 4. 后排木栏杆与灌木丛（2D x=104..238, y=89..91） ---------- */
    const railZ = mapZ(90); // -5.25
    for (let px = 106; px <= 236; px += 18) {
      addBox([mapX(px), 0.42, railZ], [0.14, 0.84, 0.14], T.wood);
    }
    const railX0 = mapX(104), railX1 = mapX(238);
    addBox([(railX0 + railX1) * 0.5, 0.62, railZ], [railX1 - railX0, 0.11, 0.09], T.wood);
    addBox([(railX0 + railX1) * 0.5, 0.30, railZ], [railX1 - railX0, 0.11, 0.09], T.wood);

    function addBush(bx, bz, s = 1.0) {
      addBox([bx, 0.18 * s, bz], [0.95 * s, 0.36 * s, 0.85 * s], T.leaf, { rot: [0, bx * 0.7, 0], tag: 1 });
      addBox([bx + 0.08 * s, 0.42 * s, bz - 0.05 * s], [0.58 * s, 0.28 * s, 0.54 * s], T.leaf, { rot: [0, bx * 0.7 + 0.4, 0], tag: 1 });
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
    addBox([kx, 1.18, kz + 0.95], [0.98, 0.30, 0.18], [T.wood, T.wood, T.wood, T.darkWood, T.wood, T.interior]);
    // 拱门倒角与门框
    addBox([kx - 0.38, 0.98, kz + 0.96], [0.20, 0.16, 0.20], T.darkWood);
    addBox([kx + 0.38, 0.98, kz + 0.96], [0.20, 0.16, 0.20], T.darkWood);
    addBox([kx - 0.46, 0.56, kz + 0.96], [0.10, 0.86, 0.20], T.darkWood);
    addBox([kx + 0.46, 0.56, kz + 0.96], [0.10, 0.86, 0.20], T.darkWood);
    // 山墙与骨头牌
    for (const [gy, gw, gh] of [[1.40, 1.72, 0.18], [1.58, 1.30, 0.18], [1.76, 0.84, 0.18], [1.91, 0.40, 0.15]]) {
      addBox([kx, gy, kz + 0.94], [gw, gh, 0.16], T.wood);
      addBox([kx, gy, kz - 0.98], [gw, gh, 0.16], T.wood);
    }
    addBox([kx, 1.56, kz + 1.05], [0.60, 0.28, 0.08],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.sign, T.darkWood], { stretch: true });
    // 室内狗垫 + 门口狗碗
    addBox([kx, 0.24, kz - 0.18], [1.20, 0.12, 1.12], T.cushion, { stretch: true });
    addBox([kx - 0.74, 0.13, kz + 1.42], [0.40, 0.18, 0.40],
      [T.bowl, T.bowl, T.kibble, T.bowl, T.bowl, T.bowl], { stretch: true });
    // 狗屋双坡红瓦顶
    const kA = 0.62;
    addBox([kx - 0.66, 1.70, kz], [1.66, 0.18, 2.70],
      [T.roof, T.ridge, T.roof, T.darkWood, T.ridge, T.ridge], { rot: [0, 0, kA], tag: 3 });
    addBox([kx + 0.66, 1.70, kz], [1.66, 0.18, 2.70],
      [T.ridge, T.roof, T.roof, T.darkWood, T.ridge, T.ridge], { rot: [0, 0, -kA], tag: 3 });
    addBox([kx, 2.20, kz], [0.30, 0.20, 2.78], T.ridge, { tag: 3 });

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
    addBox([wx, 0.38, wz - 0.62], [1.46, 0.76, 0.24], T.stone);
    addBox([wx, 0.38, wz + 0.62], [1.46, 0.76, 0.24], T.stone);
    addBox([wx - 0.62, 0.38, wz], [0.24, 0.76, 1.04], T.stone);
    addBox([wx + 0.62, 0.38, wz], [0.24, 0.76, 1.04], T.stone);
    addBox([wx, 0.80, wz - 0.64], [1.62, 0.11, 0.30], T.stone);
    addBox([wx, 0.80, wz + 0.64], [1.62, 0.11, 0.30], T.stone);
    addBox([wx - 0.64, 0.80, wz], [0.30, 0.11, 1.04], T.stone);
    addBox([wx + 0.64, 0.80, wz], [0.30, 0.11, 1.04], T.stone);
    addBox([wx, 0.56, wz], [1.02, 0.08, 1.02], T.water);
    addBox([wx - 0.68, 1.48, wz], [0.16, 1.36, 0.16], T.darkWood);
    addBox([wx + 0.68, 1.48, wz], [0.16, 1.36, 0.16], T.darkWood);
    addBox([wx, 1.58, wz], [1.60, 0.11, 0.11], T.wood);
    addBox([wx, 1.22, wz], [0.06, 0.74, 0.06], T.hay);
    addBox([wx, 2.24, wz + 0.46], [2.00, 0.16, 1.24], T.wellRoof, { rot: [0.56, 0, 0], tag: 3 });
    addBox([wx, 2.24, wz - 0.46], [2.00, 0.16, 1.24], T.wellRoof, { rot: [-0.56, 0, 0], tag: 3 });
    addBox([wx, 2.58, wz], [2.08, 0.18, 0.26], T.metal, { tag: 3 });

    /* ---------- 7. 温暖篝火（严格对齐 2D: x=206, y=134） ---------- */
    const fx = mapX(206);         // +2.88
    const fz = mapZ(134);         // +2.37
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      addBox([fx + Math.cos(a) * 0.72, 0.13, fz + Math.sin(a) * 0.72],
        [0.34, 0.24, 0.30], T.stone, { rot: [0, -a, 0] });
    }
    addBox([fx, 0.15, fz], [0.98, 0.15, 0.17], T.darkWood, { rot: [0.12, 0.45, 0.18] });
    addBox([fx, 0.17, fz], [0.98, 0.15, 0.17], T.darkWood, { rot: [-0.14, -0.58, -0.15] });
    addBox([fx, 0.13, fz], [0.88, 0.14, 0.16], T.darkWood, { rot: [0.08, 1.48, 0.10] });
    addBox([fx, 0.50, fz], [0.46, 0.62, 0.46], T.fire, { rot: [0, 0.4, 0], part: 5, pivot: [fx, 0.15, fz], tag: 6, stretch: true });
    addBox([fx + 0.13, 0.42, fz - 0.08], [0.30, 0.46, 0.30], T.fire, { rot: [0, 1.1, 0.12], part: 5, pivot: [fx, 0.15, fz], tag: 6, stretch: true });
    addBox([fx - 0.11, 0.86, fz + 0.05], [0.20, 0.28, 0.20], T.fire, { rot: [0, 0.8, -0.1], part: 5, pivot: [fx, 0.15, fz], tag: 6, stretch: true });

    /* ---------- 8. 草垛、大橡树 + 风铃、右侧围栏与鸡舍（严格对齐 2D 右侧布局） ---------- */
    // 草垛（2D x=248, y=99 → 栅栏后方左侧）
    const hayX = mapX(248), hayZ = mapZ(97);
    addBox([hayX, 0.46, hayZ], [1.45, 0.92, 1.32], T.hay, { rot: [0, 0.15, 0] });
    addBox([hayX, 1.04, hayZ], [1.02, 0.38, 0.94], T.hay, { rot: [0, 0.15, 0] });
    addBox([hayX, 1.30, hayZ], [0.58, 0.22, 0.52], T.hay, { rot: [0, 0.15, 0] });

    // 大橡树（2D 树干 x=288, y=104 → 右后方高大饱满树冠！）
    const tx = mapX(288), tz = mapZ(100);
    addBox([tx, 1.72, tz], [0.92, 3.44, 0.92], T.darkWood);
    addBox([tx - 0.52, 0.22, tz + 0.22], [0.56, 0.38, 0.42], T.darkWood, { rot: [0, 0.3, 0.22] });
    addBox([tx + 0.48, 0.20, tz - 0.24], [0.52, 0.34, 0.40], T.darkWood, { rot: [0, -0.4, -0.20] });
    addBox([tx + 0.12, 0.20, tz + 0.52], [0.42, 0.34, 0.54], T.darkWood, { rot: [0.2, 0.1, 0] });
    // 伸向左侧的风铃树枝（2D 风铃 x=262）
    const chx = mapX(262), chz = tz + 0.52;
    addBox([(tx + chx) * 0.5, 2.75, (tz + chz) * 0.5], [Math.abs(tx - chx) + 0.3, 0.26, 0.26], T.darkWood, { rot: [0, 0.25, 0.16] });
    addBox([chx, 2.50, chz], [0.06, 0.32, 0.06], T.metal, { part: 8, pivot: [chx, 2.68, chz] });
    addBox([chx, 2.28, chz], [0.26, 0.24, 0.26], T.chime, { part: 8, pivot: [chx, 2.68, chz], stretch: true });
    addBox([chx, 2.00, chz], [0.10, 0.28, 0.04], T.bone, { part: 8, pivot: [chx, 2.68, chz], stretch: true });
    // 多层饱满树冠
    for (const [cx0, cy0, cz0, cw, ch, cd] of [
      [tx,        3.82, tz,        4.30, 1.55, 4.00],
      [tx - 1.15, 3.55, tz + 0.65, 2.45, 1.25, 2.25],
      [tx + 1.10, 3.50, tz - 0.50, 2.20, 1.20, 2.10],
      [tx - 0.20, 4.86, tz - 0.10, 3.10, 1.25, 2.85],
      [tx + 0.30, 5.72, tz + 0.12, 1.85, 0.85, 1.75],
    ]) {
      addBox([cx0, cy0, cz0], [cw, ch, cd], T.leaf, { tag: 2 });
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
    function addFestivalLantern(pivot, tile, tag, s = 1, tail = null) {
      const [x, y, z] = pivot;
      const swing = { part: 1, pivot };
      addBox([x, y - .12 * s, z], [.05, .26 * s, .05], T.metal, swing);
      addBox([x, y - .36 * s, z], [.36 * s, .42 * s, .36 * s], tile, { ...swing, tag, stretch: true });
      if (tail) addBox([x, y - .69 * s, z], [.11 * s, .28 * s, .045], tail, { ...swing, stretch: true });
    }
    function tieFestivalRibbons(tile, width) {
      for (const i of [0, 2, 3]) {
        const [dx, y, dz] = festivalBranches[i];
        const pivot = [tx + dx * .72, 2.86 + (y - 2.86) * .72, tz + dz * .72];
        addBox([pivot[0], pivot[1] - .29, pivot[2]], [width, .60, .06], tile,
          { part: 8, pivot, stretch: true });
      }
    }
    function addFestivalFlowerPot(x, z, tiles) {
      addBox([x, .15, z], [.50, .29, .45], T.roof);
      for (const [i, tile] of tiles.entries()) {
        const dx = (i - 1) * .19, dz = i % 2 ? -.11 : .06;
        const y = i % 2 ? .70 : .55;
        addBox([x + dx, (y + .25) / 2, z + dz], [.07, y - .24, .07], T.leaf);
        addSceneSphere(x + dx, y, z + dz, .18, .13, .17, 5, 8, tile);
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
      addBox([firecrackerX, 2.55, firecrackerZ], [.06, .32, .06], T.metal);
      for (const y of [.44, 1.2, 1.96]) addBox([firecrackerX, y, firecrackerZ], [.20, .77, .17], T.firecracker, { stretch: true });
      addBox([firecrackerX + .34, .08, firecrackerZ + .17], [.12, .69, .18], T.firecracker,
        { rot: [0, -.45, Math.PI / 2], stretch: true });
      // 门阶两侧年宵金桔盆栽
      for (const side of [-0.94, 0.94]) {
        const kx0 = doorX + side, kz0 = hFrontZ + 0.42;
        addBox([kx0, 0.16, kz0], [0.36, 0.30, 0.36], T.roof, { stretch: true });
        addBox([kx0, 0.48, kz0], [0.46, 0.46, 0.46], T.kumquat, { stretch: true });
      }
      // 狗屋过年（左前檐迷你红灯笼 + 门楣迷你福字）
      addRedLantern3d(kx - 1.16, 1.34, kz + 1.10, 0.82);
      addBox([kx, 1.36, kz + 1.08], [0.24, 0.24, 0.04], T.fuDiamond, { rot: [0, 0, Math.PI / 4], stretch: true });
      for (const [dx, y, dz] of festivalBranches) addRedLantern3d(tx + dx, y, tz + dz, 1);
      tieFestivalRibbons(T.couplet, .11);
    } else if (live.festival === 'christmas') {
      // 圣诞节：门口花环、礼盒、雪人与屋旁两棵小松树。
      addBox([doorX, 1.18, hFrontZ + 0.15], [0.58, 0.58, 0.08], T.wreath, { stretch: true });
      for (let i = 0; i < 6; i++) {
        const bx = hx - 2.0 + i * 0.80;
        addBox([bx, 2.62, hFrontZ + 0.34], [0.18, 0.18, 0.18], i % 2 ? T.xmasStar : T.redLantern, { tag: i % 2 ? 17 : 16, stretch: true });
      }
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
      // 万圣节：屋檐紫橘彩灯 + 门前笑脸发光南瓜群 + 狗屋小南瓜 + 树梢小幽灵与紫光蘑菇
      for (let i = 0; i < 6; i++) {
        const bx = hx - 2.0 + i * 0.80;
        addBox([bx, 2.62, hFrontZ + 0.34], [0.18, 0.20, 0.18], i % 2 ? T.pumpkin3d : T.violetGlow, { tag: i % 2 ? 17 : 18, stretch: true });
      }
      addBox([doorX - 0.96, 0.26, hFrontZ + 0.46], [0.50, 0.48, 0.50], T.pumpkin3d, { tag: 17, stretch: true });
      addBox([doorX + 0.96, 0.32, hFrontZ + 0.48], [0.62, 0.58, 0.62], T.pumpkin3d, { tag: 17, stretch: true });
      addBox([hx - 1.90, 0.22, hFrontZ + 0.44], [0.42, 0.40, 0.42], T.pumpkin3d, { tag: 17, stretch: true });
      addBox([kx - 1.05, 1.18, kz + 1.10], [0.34, 0.32, 0.34], T.pumpkin3d, { tag: 17, stretch: true });
      // 大树悬吊发光小幽灵 + 南瓜灯 + 树根紫光蘑菇簇
      for (const i of [0, 2, 3]) {
        const [dx, y, dz] = festivalBranches[i];
        addFestivalLantern([tx + dx, y, tz + dz], T.ghostCharm, 18, .9);
      }
      const [dx, y, dz] = festivalBranches[1];
      addFestivalLantern([tx + dx, y, tz + dz], T.pumpkin3d, 17);
      for (const [ox, oz] of [[-0.95, 0.92], [0.95, 0.85]]) {
        addBox([tx + ox, 0.14, tz + oz], [0.18, 0.26, 0.18], T.smoke);
        addBox([tx + ox, 0.34, tz + oz], [0.48, 0.24, 0.48], T.violetGlow, { tag: 18, stretch: true });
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
      addBox([tbx - 0.18, 0.44, tbz], [0.30, 0.10, 0.26], T.xmasStar, { stretch: true });
      addBox([tbx + 0.20, 0.48, tbz], [0.22, 0.20, 0.22], T.smoke, { stretch: true });
      addMoonLantern(kx - 1.14, 1.34, kz + 1.10, 0.80);
      for (const [dx, y, dz] of festivalBranches) {
        addMoonLantern(tx + dx, y, tz + dz, .98);
      }
      const rx = mapX(37), rz = mapZ(99);
      addBox([rx, .07, rz], [.75, .13, .40], T.wood);
      addBox([rx - .12, .28, rz], [.47, .34, .32], T.moonLantern, { tag: 17, stretch: true });
      addBox([rx + .17, .45, rz], [.32, .33, .29], T.moonLantern, { tag: 17, stretch: true });
      for (const dx of [.08, .25]) addBox([rx + dx, .70, rz], [.10, .30, .10], T.smoke);
      // 树冠金桂点缀块
      for (const [ox, oy, oz] of [[-1.30, 4.42, 1.38], [0.85, 4.55, 1.32], [1.82, 3.85, 0.65]]) {
        addBox([tx + ox, oy, tz + oz], [0.68, 0.46, 0.62], T.goldOsmanthus, { stretch: true });
      }
    } else if (live.festival === 'lantern') {
      // 元宵节：多彩粉/金/天青游园花灯 + 门口汤圆碗 + 树梢带谜条花灯
      const addColorLantern = (x, y, z, tile, tag, scale, slip) => addFestivalLantern([x, y, z], tile, tag, scale, slip ? T.riddle : null);
      addColorLantern(hx - 2.04, 2.66, hFrontZ + 0.46, T.pinkLantern, 18, 1.06, false);
      addColorLantern(hx - 0.72, 2.62, hFrontZ + 0.40, T.moonLantern, 17, 0.86, false);
      addColorLantern(hx + 0.72, 2.62, hFrontZ + 0.40, T.cyanLantern, 19, 0.86, false);
      addColorLantern(hx + 2.04, 2.66, hFrontZ + 0.46, T.redLantern,  16, 1.06, false);
      // 门口小汤圆碗
      addBox([doorX + 0.96, 0.14, hFrontZ + 0.48], [0.46, 0.24, 0.46], T.cyanLantern, { stretch: true });
      addBox([doorX + 0.96, 0.30, hFrontZ + 0.48], [0.36, 0.14, 0.36], T.smoke, { stretch: true });
      addColorLantern(kx - 1.14, 1.34, kz + 1.10, T.pinkLantern, 18, 0.82, true);
      const styles = [[T.pinkLantern, 18], [T.moonLantern, 17], [T.cyanLantern, 19], [T.redLantern, 16]];
      festivalBranches.forEach(([dx, y, dz], i) => addColorLantern(tx + dx, y, tz + dz, ...styles[i], .98, true));
      const sx = mapX(farmRiddleStand.x), sz = mapZ(farmRiddleStand.y);
      for (const dx of [-.62, .62]) addBox([sx + dx, .69, sz], [.12, 1.38, .18], T.darkWood);
      addBox([sx, 1.37, sz], [1.60, .18, .68], T.banner, { stretch: true });
      addBox([sx, 1.23, sz + .20], [.16, .11, .12], T.xmasStar, { tag: 17, stretch: true });
      addBox([sx, 1.16, sz], [1.28, .06, .06], T.wood);
      addBox([sx, .40, sz], [1.43, .10, .40], T.wood);
      for (const dx of [-.41, 0, .41]) {
        addBox([sx + dx, .91, sz + .04], [.29, .48, .04], T.riddle,
          { part: 1, pivot: [sx + dx, 1.16, sz], stretch: true });
      }
    } else if (live.festival === 'dragonboat') {
      // 端午节：门侧艾草菖蒲束 + 门楣五彩香囊 + 竹篮青叶粽子 + 大树五彩长命缕与淡玉灯
      addBox([doorX - 0.62, 1.12, hFrontZ + 0.10], [0.24, 0.72, 0.14], T.mugwort, { stretch: true });
      addBox([doorX + 0.62, 1.12, hFrontZ + 0.10], [0.24, 0.72, 0.14], T.mugwort, { stretch: true });
      addBox([doorX, 1.94, hFrontZ + 0.12], [0.30, 0.34, 0.14], T.sachet, { part: 1, pivot: [doorX, 2.12, hFrontZ + 0.12], stretch: true });
      const basketX = mapX(farmZongziBasket.x), basketZ = mapZ(farmZongziBasket.y);
      addBox([basketX, .15, basketZ], [.96, .27, .72], T.zongzi, { stretch: true });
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
      // 七夕节：屋檐樱粉星紫串灯 + 门心同心星结 + 栅栏许愿签 + 乞巧许愿大树星光灯与粉蓝签
      for (let i = 0; i < 6; i++) {
        const bx = hx - 2.0 + i * 0.80;
        addBox([bx, 2.62, hFrontZ + 0.34], [0.18, 0.18, 0.18], i % 2 ? T.pinkLantern : T.violetGlow, { tag: 18, stretch: true });
      }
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
        for (const dx of [-.64, .64]) addBox([x + dx, .82, z], [.16, 1.64, .16], T.darkWood);
        addBox([x, 1.63, z], [1.60, .16, .52], T.cyanLantern, { stretch: true });
        addBox([x, 1.38, z], [.06, .37, .06], T.metal);
        addSceneDome(x, .78, z, .30, .26, .44, 10, T.xmasStar);
        addBox([x, .79, z], [.65, .11, .55], T.xmasStar);
        addBox([x, .67, z], [.08, .16, .08], T.darkWood);
        for (let i = 0; i < 8; i++) {
          addBox([hx + (i - 3.5) * .57, 2.58, hFrontZ + .34], [.12, .12, .10], T.cyanLantern,
            { tag: 19, rot: [0, 0, Math.PI / 4], stretch: true });
        }
      } else if (fest === 'qingming') {
        addBox([x, .12, z], [.78, .24, .47], T.wood);
        addBox([x, .30, z], [.38, .19, .34], T.riddle, { stretch: true });
        const kx = mapX(216), ky = 3.38, kz = z - 1.16;
        const dx = kx - x, dy = ky - .37, dz = kz - z, span = Math.hypot(dx, dz);
        addBox([(x + kx) / 2, (.37 + ky) / 2, (z + kz) / 2], [Math.hypot(span, dy), .026, .026], T.smoke,
          { rot: [0, Math.atan2(-dz, dx), Math.atan2(dy, span)] });
        addBox([kx, ky, kz], [.58, .68, .055], T.cyanLantern, { rot: [-.15, .22, .63], stretch: true });
        addBox([kx + .10, ky - .54, kz], [.11, .48, .04], T.pinkLantern, { rot: [0, .12, .22], stretch: true });
        const plate = mapX(72), pz = mapZ(96) + .34;
        addBox([plate, .08, pz], [.73, .14, .47], T.bowl);
        for (const dx of [-.21, 0, .21]) addSceneSphere(plate + dx, .22, pz, .12, .12, .12, 5, 8, T.leaf);
        for (const dx of [-1.98, 1.98]) {
          addBox([hx + dx, 2.23, hFrontZ + .30], [.12, .70, .10], T.mugwort, { rot: [0, 0, dx * .11], stretch: true });
        }
      } else if (fest === 'laborday') {
        addBox([x, .12, z], [2.46, .24, 1.34], T.wood);
        addBox([x, .25, z], [2.25, .07, 1.13], T.dirt);
        for (const dz of [-.32, .26]) for (const dx of [-.77, -.27, .28, .77]) {
          addBox([x + dx, .38, z + dz], [.07, .21, .07], T.leaf);
          addBox([x + dx, .47, z + dz], [.29, .07, .20], T.leaf, { rot: [0, dx, -.21] });
        }
        addBox([x + 1.43, .22, z], [.39, .40, .34], T.cyanLantern, { stretch: true });
        addBox([x + 1.16, .31, z], [.35, .08, .10], T.metal, { rot: [0, 0, -.39] });
        addBox([x + 1.62, .36, z], [.16, .20, .07], T.metal);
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
      addBox([qx, 0.20, qz], [0.28, 0.22, 0.32], T.chick, { rot: [0, qr, 0], part: 9, pivot: [qx, 0.06, qz], stretch: true });
      addBox([qx, 0.35, qz], [0.11, 0.10, 0.13], T.comb, { rot: [0, qr, 0], part: 9, pivot: [qx, 0.06, qz], stretch: true });
    }

    /* ---------- 9. 边缘野花与碎石（保持中间与前景草地绝对宽敞供 18 只宠物自由散步！） ---------- */
    function addFlower(fx0, fz0, petalTile, h = 0.24) {
      addBox([fx0, 0.04, fz0], [0.18, 0.07, 0.18], T.grassTop, { rot: [0, fx0 * 2.1, 0], stretch: true, tag: 1 });
      addBox([fx0, h * 0.5, fz0], [0.05, h, 0.05], T.grassTop, { stretch: true, tag: 1 });
      addBox([fx0, h + 0.04, fz0], [0.16, 0.10, 0.16], petalTile, { rot: [0, fz0 * 1.9, 0], stretch: true });
    }
    // 对齐 2D FARM.flowers
    const flowers = [
      [13, 110, T.flowerY], [25, 137, T.flowerP], [40, 154, T.flowerY], [104, 143, T.flowerP],
      [151, 148, T.flowerY], [179, 156, T.flowerP], [225, 113, T.flowerY], [245, 114, T.flowerP],
      [254, 146, T.flowerY], [279, 169, T.flowerP], [304, 141, T.flowerY], [16, 168, T.flowerP],
    ];
    for (const [fpx, fpy, ft] of flowers) addFlower(mapX(fpx), mapZ(fpy), ft);

    for (const [spx, spy] of [[84, 132], [126, 131], [146, 130], [174, 130], [218, 140], [295, 108]]) {
      addBox([mapX(spx), 0.06, mapZ(spy)], [0.34, 0.12, 0.26], T.stone, { rot: [0, spx * 0.2, 0] });
    }

    /* ---------- 10. 后方三层立体棱面像素山脉（自然尖顶与斜向受光/背阴折面，齐平 22×22 底座后缘！） ---------- */
    // 用真正带斜坡棱面的 3D 山脊多面体取代平顶阶梯方块：在 180p/240p 低分辨率下自然呈现与 2D 一致的流畅像素山峰剪影！
    function pushTri(a, b, c, tile, tag, innerPt) {
      let va = a, vb = b, vc = c;
      const calcN = (p0, p1, p2) => {
        const abx = p1[0] - p0[0], aby = p1[1] - p0[1], abz = p1[2] - p0[2];
        const acx = p2[0] - p0[0], acy = p2[1] - p0[1], acz = p2[2] - p0[2];
        return [aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx];
      };
      let [nx, ny, nz] = calcN(va, vb, vc);
      if (innerPt) {
        const mx = (va[0] + vb[0] + vc[0]) / 3 - innerPt[0];
        const my = (va[1] + vb[1] + vc[1]) / 3 - innerPt[1];
        const mz = (va[2] + vb[2] + vc[2]) / 3 - innerPt[2];
        if (nx * mx + ny * my + nz * mz < 0) {
          vb = c; vc = b; nx = -nx; ny = -ny; nz = -nz;
        }
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      if (l < 1e-4) return;
      customTris.push({ a: va, b: vb, c: vc, n: [nx / l, ny / l, nz / l], tile, tag });
    }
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
      pushTri(apex, bL, shoulderL, tile, tag, inner);
      pushTri(apex, shoulderL, bFC, tile, tag, inner);
      pushTri(shoulderL, bL, bFL, tile, tag, inner);
      pushTri(shoulderL, bFL, bFC, tile, tag, inner);

      pushTri(apex, bFC, shoulderR, tile, tag, inner);
      pushTri(apex, shoulderR, bR, tile, tag, inner);
      pushTri(shoulderR, bFC, bFR, tile, tag, inner);
      pushTri(shoulderR, bFR, bR, tile, tag, inner);

      // 背面齐平箱庭切面（旋转到背面一样规整利落！）
      pushTri(apex, bR, bBR, tile, tag, inner);
      pushTri(apex, bBR, bBC, tile, tag, inner);
      pushTri(apex, bBC, bBL, tile, tag, inner);
      pushTri(apex, bBL, bL, tile, tag, inner);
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

    // 山坡微型尖顶小松树（全部在 Z <= -10.6 的山坡上，点缀远山比例尺）
    function addMiniPine(mx, my, mz, r, h) {
      const top = [mx, my + h, mz];
      const p0 = [mx - r, my, mz - r], p1 = [mx + r, my, mz - r];
      const p2 = [mx + r, my, mz + r], p3 = [mx - r, my, mz + r];
      pushTri(top, p3, p2, T.pine, 2);
      pushTri(top, p2, p1, T.pine, 2);
      pushTri(top, p1, p0, T.pine, 2);
      pushTri(top, p0, p3, T.pine, 2);
    }
    for (const [tpx, ty, tz, s] of [
      [114, 1.15, -11.35, 1.0], [148, 1.65, -11.55, 1.1], [176, 1.45, -11.40, 0.95],
      [204, 1.25, -11.25, 1.0], [236, 1.85, -11.65, 1.15], [268, 1.50, -11.45, 1.0],
    ]) {
      const mx = mapX(tpx);
      addMiniPine(mx, ty, tz, 0.44 * s, 0.90 * s);
      addMiniPine(mx, ty + 0.44 * s, tz, 0.32 * s, 0.72 * s);
    }
  }

  /* ==================== 4. 按 2D 原画 1:1 搭建 26×26 小镇街角 (TOWN) ==================== */
  function buildTownSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], roof: [1,0], ridge: [2,0], darkWood: [3,0], step: [4,0],
      grassTop: [5,0], interior: [8,0], stone: [10,0], lantern: [14,0], metal: [15,0],
      dogFur: [0,1], flowerY: [5,1], flowerP: [6,1], plaster: [7,1], door: [9,1],
      wellRoof: [11,1], leaf: [12,1], water: [13,1], catFace: [2,2],
      road: [0,3], paver: [1,3], plinthSide: [2,3], cafeWood: [3,3], cafeAwning: [4,3],
      cafeSign: [5,3], bakeryWall: [6,3], bakeryAwning: [7,3], bakerySign: [8,3],
      shopWin: [9,3], cafeRoof: [10,3], bakeryRoof: [11,3], postbox: [12,3],
      skyMid: [13,3], skyFar: [14,3], track: [15,3],
      tram: [0,4], menu: [1,4], gutter: [2,4], shelterGlass: [3,4],
      clock: [4,4], bikeTeal: [5,4], roadDash: [6,4], manhole: [7,4], birdBlue: [8,4],
    };

    function addBox(pos, size, tiles, opt = {}) {
      cuboids.push({
        pos, size,
        rot: opt.rot || [0, 0, 0],
        tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
        tag: opt.tag || 0,
        stretch: !!opt.stretch,
        part: opt.part || 0,
        pivot: opt.pivot || [0, 0, 0],
      });
    }

    const tx = px => ((px - 160) / 160) * 10.2;
    const tz = py => ((py - 96) / 84) * 15.6 - 4.8;

    /* ---------- 1. 26×26 城市街角正方形底座（沥青马路顶面 + 混凝土岩石切面） ---------- */
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.plinthSide, T.plinthSide, T.road, T.darkWood, T.plinthSide, T.plinthSide], { tag: 11 });

    // 马路白色虚线中线 + 铸铁井盖 + 路边排水沟与两处铁箅子
    for (let x = -11.0; x <= 11.0; x += 2.6) {
      addBox([x, 0.015, tz(138)], [1.45, 0.03, 0.28], T.roadDash, { stretch: true, tag: 11 });
    }
    addBox([tx(141), 0.016, tz(150)], [0.95, 0.03, 0.85], T.manhole, { stretch: true });
    const gZ = tz(165);
    addBox([0, 0.016, gZ], [BOARD_SIZE, 0.03, 0.92], T.gutter);
    for (const gx of [tx(27), tx(293)]) {
      addBox([gx, 0.035, gZ], [1.15, 0.04, 0.72], T.metal);
    }

    /* ---------- 2. 抬高石砖人行道（2D y: 96..112 → Z ∈ [-9.35, -1.83]，高度 +0.16） ---------- */
    const swFront = tz(112);
    const swBack = -9.35;
    addBox([0, 0.08, (swFront + swBack) * 0.5], [BOARD_SIZE, 0.16, swFront - swBack],
      [T.plinthSide, T.plinthSide, T.paver, T.darkWood, T.stone, T.plinthSide]);
    addBox([0, 0.09, swFront + 0.08], [BOARD_SIZE, 0.18, 0.22], T.stone);

    /* ---------- 3. 左侧 · 两层青绿咖啡馆（2D x: 17..100, Z ∈ [-8.95, -4.85]） ---------- */
    const cX0 = tx(17), cX1 = tx(100);
    const cW = cX1 - cX0, cX = (cX0 + cX1) * 0.5;
    const cFront = -4.85, cDepth = 4.10, cZ = cFront - cDepth * 0.5;
    addBox([cX, 2.55, cZ], [cW, 3.05, cDepth], T.plaster);
    addBox([cX, 0.68, cZ], [cW + 0.06, 1.04, cDepth + 0.06], T.cafeWood);
    addBox([cX, 4.22, cZ], [cW + 0.34, 0.34, cDepth + 0.34], T.cafeRoof, { tag: 3 });
    addBox([cX, 4.48, cZ], [cW - 0.30, 0.22, cDepth - 0.30], T.cafeRoof, { tag: 3 });
    addBox([cX, 3.55, cFront + 0.08], [3.00, 0.58, 0.12],
      [T.cafeWood, T.cafeWood, T.cafeWood, T.cafeWood, T.cafeSign, T.cafeWood], { stretch: true });
    const clkX = cX1 + 0.45;
    addBox([cX1 + 0.22, 3.45, cFront - 0.15], [0.46, 0.08, 0.08], T.metal);
    addBox([clkX, 3.30, cFront - 0.15], [0.52, 0.52, 0.16],
      [T.metal, T.metal, T.metal, T.metal, T.clock, T.clock], { stretch: true });
    for (const [wx0, wx1] of [[24, 45], [71, 93]]) {
      const mx = (tx(wx0) + tx(wx1)) * 0.5, mw = tx(wx1) - tx(wx0);
      addBox([mx, 2.62, cFront + 0.04], [mw + 0.18, 1.12, 0.10], T.darkWood);
      addBox([mx, 2.62, cFront + 0.08], [mw, 0.94, 0.08], T.shopWin, { stretch: true, tag: 4 });
      addBox([mx, 2.02, cFront + 0.14], [mw + 0.24, 0.10, 0.22], T.plaster);
    }
    addBox([cX0 - 0.06, 2.62, cZ], [0.08, 0.92, 1.35], T.shopWin, { stretch: true, tag: 4 });
    const cDoorX = tx(59);
    addBox([cDoorX, 0.88, cFront + 0.05], [1.26, 1.44, 0.10], T.cafeWood);
    addBox([cDoorX, 0.88, cFront + 0.09], [1.02, 1.32, 0.08], T.door, { stretch: true });
    addBox([cX, 1.84, cFront + 0.62], [cW + 0.28, 0.14, 1.36], T.cafeAwning, { rot: [0.36, 0, 0], tag: 3 });

    /* ---------- 4. 右侧 · 暖黄面包房（2D x: 206..301, Z ∈ [-8.95, -4.85]） ---------- */
    const bX0 = tx(206), bX1 = tx(301);
    const bW = bX1 - bX0, bX = (bX0 + bX1) * 0.5;
    const bFront = -4.85, bDepth = 4.10, bZ = bFront - bDepth * 0.5;
    addBox([bX, 2.28, bZ], [bW, 2.86, bDepth], T.bakeryWall);
    addBox([bX, 0.56, bZ], [bW + 0.06, 0.80, bDepth + 0.06], T.wood);
    addBox([bX, 3.86, bZ], [bW + 0.34, 0.34, bDepth + 0.34], T.bakeryRoof, { tag: 3 });
    addBox([bX, 4.10, bZ], [bW - 0.36, 0.20, bDepth - 0.36], T.bakeryRoof, { tag: 3 });
    addBox([tx(249), 3.12, bFront + 0.08], [1.65, 0.84, 0.12],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.bakerySign, T.darkWood], { stretch: true });
    for (const [wx0, wx1] of [[214, 235], [264, 292]]) {
      const mx = (tx(wx0) + tx(wx1)) * 0.5, mw = tx(wx1) - tx(wx0);
      addBox([mx, 2.42, bFront + 0.04], [mw + 0.18, 1.02, 0.10], T.darkWood);
      addBox([mx, 2.42, bFront + 0.08], [mw, 0.86, 0.08], T.shopWin, { stretch: true, tag: 4 });
      addBox([mx, 1.88, bFront + 0.14], [mw + 0.24, 0.10, 0.22], T.plaster);
    }
    addBox([bX1 + 0.06, 2.42, bZ], [0.08, 0.86, 1.35], T.shopWin, { stretch: true, tag: 4 });
    const bDoorX = tx(247);
    addBox([bDoorX, 0.86, bFront + 0.05], [1.14, 1.40, 0.10], T.darkWood);
    addBox([bDoorX, 0.86, bFront + 0.09], [0.94, 1.28, 0.08], T.door, { stretch: true });
    addBox([bDoorX, 0.20, bFront + 0.32], [1.34, 0.12, 0.44], T.stone);
    addBox([bX, 1.72, bFront + 0.62], [bW - 0.10, 0.14, 1.32], T.bakeryAwning, { rot: [0.36, 0, 0], tag: 3 });

    /* ---------- 5. 街角丰富小道具（1:1 复刻 2D 位置） ---------- */
    const tblX = tx(63), tblZ = tz(109);
    addBox([tblX, 0.44, tblZ], [0.16, 0.56, 0.16], T.metal);
    addBox([tblX, 0.19, tblZ], [0.54, 0.06, 0.54], T.metal);
    addBox([tblX, 0.76, tblZ], [0.96, 0.10, 0.86], T.step);
    for (const sx of [-0.74, 0.74]) {
      addBox([tblX + sx, 0.46, tblZ], [0.42, 0.08, 0.42], T.wood);
      addBox([tblX + sx, 0.30, tblZ], [0.34, 0.28, 0.34], T.metal);
      addBox([tblX + sx + Math.sign(sx) * 0.18, 0.74, tblZ], [0.08, 0.52, 0.42], T.wood);
    }

    const mnX = tx(39), mnZ = tz(107);
    addBox([mnX, 0.54, mnZ], [0.64, 0.76, 0.12],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.menu, T.menu], { rot: [-0.14, 0.18, 0], stretch: true });

    for (const lpx of [128, 196]) {
      const lx = tx(lpx), lz = tz(108);
      addBox([lx, 0.46, lz], [0.32, 0.60, 0.32], T.metal);
      addBox([lx, 2.00, lz], [0.14, 2.60, 0.14], T.metal);
      addBox([lx, 3.42, lz], [0.44, 0.46, 0.44], T.lantern, { tag: 5, stretch: true });
      addBox([lx, 3.72, lz], [0.60, 0.12, 0.60], T.metal);
      addBox([lx, 3.86, lz], [0.26, 0.16, 0.26], T.metal);
    }

    const shX = tx(155), shZ = tz(118);
    for (const sx of [-1.25, 1.25]) addBox([shX + sx, 1.38, shZ - 0.45], [0.14, 2.48, 0.14], T.metal);
    addBox([shX, 2.66, shZ - 0.10], [2.95, 0.12, 1.55], T.shelterGlass, { rot: [0.16, 0, 0], tag: 3 });
    addBox([shX - 0.65, 2.84, shZ - 0.25], [0.26, 0.22, 0.28], T.birdBlue, { part: 9, pivot: [shX - 0.65, 2.72, shZ - 0.25], stretch: true });
    addBox([shX + 0.62, 2.84, shZ - 0.22], [0.26, 0.22, 0.28], T.flowerP, { part: 9, pivot: [shX + 0.62, 2.72, shZ - 0.22], stretch: true });
    addBox([shX, 0.46, shZ], [2.05, 0.12, 0.66], T.step);
    addBox([shX, 0.84, shZ - 0.28], [2.05, 0.48, 0.10], T.wood);
    addBox([shX - 0.82, 0.24, shZ], [0.14, 0.48, 0.56], T.metal);
    addBox([shX + 0.82, 0.24, shZ], [0.14, 0.48, 0.56], T.metal);

    const pbX = tx(181), pbZ = tz(124);
    addBox([pbX, 0.22, pbZ], [0.22, 0.44, 0.22], T.metal);
    addBox([pbX, 0.78, pbZ], [0.54, 0.76, 0.48], [T.roof, T.roof, T.roof, T.roof, T.postbox, T.roof], { stretch: true });
    addBox([pbX, 1.20, pbZ], [0.62, 0.12, 0.56], T.ridge);

    const ctX = tx(176), ctZ = tz(112);
    addBox([ctX, 0.34, ctZ], [0.36, 0.30, 0.30],
      [T.dogFur, T.dogFur, T.dogFur, T.dogFur, T.catFace, T.dogFur], { part: 2, pivot: [ctX, 0.18, ctZ], stretch: true });

    const bkX = tx(221), bkZ = tz(107);
    addBox([bkX - 0.48, 0.44, bkZ], [0.50, 0.50, 0.10], T.metal);
    addBox([bkX + 0.48, 0.44, bkZ], [0.50, 0.50, 0.10], T.metal);
    addBox([bkX, 0.62, bkZ], [0.96, 0.10, 0.10], T.bikeTeal);
    addBox([bkX - 0.22, 0.82, bkZ], [0.28, 0.10, 0.16], T.darkWood);
    addBox([bkX + 0.38, 0.86, bkZ], [0.10, 0.38, 0.42], T.metal);

    const plX = tx(299), plZ = tz(108);
    addBox([plX, 0.38, plZ], [1.75, 0.46, 0.96], T.stone);
    addBox([plX, 0.66, plZ], [1.46, 0.26, 0.72], T.leaf, { tag: 1 });
    addBox([plX - 0.36, 0.86, plZ + 0.08], [0.22, 0.16, 0.22], T.flowerP, { stretch: true });
    addBox([plX + 0.12, 0.90, plZ - 0.06], [0.22, 0.18, 0.22], T.flowerY, { stretch: true });
    addBox([plX + 0.48, 0.84, plZ + 0.10], [0.20, 0.16, 0.20], T.flowerP, { stretch: true });

    /* ---------- 6. 建筑后方绿篱铁栏 + 高架铁道 + 实时驶过的 3D 像素末班电车！（Z ∈ [-11.5, -9.2]） ---------- */
    addBox([0, 0.24, -9.45], [BOARD_SIZE, 0.48, 0.75], T.leaf, { tag: 1 });
    for (let x = -12.2; x <= 12.2; x += 2.2) addBox([x, 0.72, -9.55], [0.12, 0.72, 0.12], T.metal);
    addBox([0, 0.98, -9.55], [BOARD_SIZE, 0.10, 0.08], T.metal);

    addBox([0, 0.42, -10.65], [BOARD_SIZE, 0.84, 1.56], [T.stone, T.stone, T.track, T.darkWood, T.stone, T.stone]);
    const sigX = tx(104);
    addBox([sigX, 1.72, -9.82], [0.14, 1.85, 0.14], T.metal);
    addBox([sigX, 2.48, -9.76], [0.34, 0.44, 0.24], T.lantern, { tag: 5, stretch: true });

    for (let ci = -1; ci <= 1; ci++) {
      const carX = ci * 3.85;
      addBox([carX, 1.48, -10.65], [3.55, 1.18, 1.06], T.tram, { part: 10, tag: 13 });
      addBox([carX, 2.12, -10.65], [3.40, 0.14, 0.94], T.wellRoof, { part: 10, tag: 13 });
    }

    /* ---------- 7. 最后排远景城市天际线（错落有致留出天空呼吸感，严格位于铁道后方 Z ∈ [-15.0, -12.1]！） ---------- */
    for (const [bx, bh, bw, bd, ant] of [
      [-10.9, 3.6, 2.4, 1.3, 0], [-6.4, 4.7, 2.7, 1.4, 1], [-1.9, 4.1, 2.3, 1.3, 0],
      [  2.3, 4.9, 2.5, 1.4, 0], [ 6.5, 4.3, 2.6, 1.3, 1], [10.7, 3.8, 2.5, 1.3, 0],
    ]) {
      addBox([bx, bh * 0.5, -12.75], [bw, bh, bd], T.skyMid, { tag: 12 });
      addBox([bx + 0.15, bh + 0.18, -12.75], [bw * 0.54, 0.36, bd * 0.56], T.skyMid, { tag: 12 });
      if (ant) addBox([bx - 0.35, bh + 0.85, -12.75], [0.09, 1.10, 0.09], T.metal);
    }
    for (const [bx, bh, bw, bd, ant] of [
      [-9.1, 5.4, 2.9, 1.4, 0], [-4.4, 6.2, 2.7, 1.4, 1], [-0.2, 7.1, 2.8, 1.4, 1],
      [ 4.1, 5.9, 2.6, 1.4, 0], [ 8.3, 6.6, 2.8, 1.4, 1], [11.5, 5.1, 2.2, 1.3, 0],
    ]) {
      addBox([bx, bh * 0.5, -14.25], [bw, bh, bd], T.skyFar, { tag: 12 });
      addBox([bx - 0.18, bh + 0.24, -14.25], [bw * 0.50, 0.48, bd * 0.52], T.skyFar, { tag: 12 });
      if (ant) addBox([bx + 0.32, bh + 1.05, -14.25], [0.08, 1.25, 0.08], T.metal);
    }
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

  /* ==================== 5. 按 2D 原画 1:1 搭建 26×26 森林营地 (CAMP) ==================== */
  function buildCampSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], grassTop: [5,0], grassSide: [6,0],
      dirt: [7,0], stone: [10,0], lantern: [14,0], metal: [15,0],
      flowerY: [5,1], flowerP: [6,1], leaf: [12,1], fire: [15,1],
      smoke: [4,2], logEnd: [5,2], chick: [6,2], pine: [11,2],
      tentRed: [0,5], tentTan: [1,5], tentDoor: [2,5], pineForest: [3,5], pineFar: [4,5],
      kettleCast: [14,6], pondWater: [8,7], bikeTeal: [5,4],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    const cx = px => ((px - 160) / 160) * 11.0;
    const cz = py => ((py - 100) / 80) * 15.6 - 4.8;

    /* 1. 26×26 森林草地底座 + 前景溪流河床（y: 155..180 → Z ∈ [5.9, 11.0]） */
    addBox([0, -0.70, -4.55], [BOARD_SIZE, 1.40, 20.9],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    // 前景清澈流动溪流（tag: 16 实时流动水流 + 石岸水草！）
    addBox([0, -0.78, 8.45], [BOARD_SIZE, 1.24, 5.10],
      [T.grassSide, T.grassSide, T.pondWater, T.darkWood, T.grassSide, T.grassSide], { tag: 16 });
    for (const sx of [-11.5, -8.2, -4.6, -1.8, 2.2, 5.6, 8.4, 11.2]) {
      addBox([sx, 0.08, 5.88 + Math.sin(sx) * 0.15], [0.85, 0.22, 0.55], T.stone, { rot: [0, sx * 0.4, 0] });
    }
    addBox([cx(268), 0.12, 7.6], [1.1, 0.30, 0.85], T.stone, { rot: [0, 0.3, 0] }); // 溪中露石
    for (const [rx, ry] of [[18,150],[50,152],[95,154],[145,153],[215,154],[275,153],[306,151]]) {
      addBox([cx(rx), 0.26, cz(ry)], [0.16, 0.52, 0.16], T.pineForest, { tag: 1 });
      addBox([cx(rx) + 0.16, 0.20, cz(ry) + 0.08], [0.14, 0.40, 0.14], T.leaf, { tag: 1 });
    }

    /* 2. 中央篝火营地空地（2D x=160, y=136）+ 原木坐凳 + 烧水壶小木几 */
    const fx = cx(160), fz = cz(136);
    addBox([fx, 0.018, fz], [4.6, 0.04, 3.6], T.dirt, { rot: [0, 0.08, 0] });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox([fx + Math.cos(a) * 0.92, 0.12, fz + Math.sin(a) * 0.82], [0.36, 0.22, 0.32], T.stone, { rot: [0, a, 0] });
    }
    addBox([fx, 0.16, fz], [1.15, 0.18, 0.22], T.darkWood, { rot: [0, 0.55, 0.10] });
    addBox([fx, 0.18, fz], [1.15, 0.18, 0.22], T.wood, { rot: [0, -0.62, -0.10] });
    addBox([fx, 0.62, fz], [0.56, 0.96, 0.56], T.fire, { rot: [0, 0.35, 0], part: 5, pivot: [fx, 0.20, fz], tag: 6, stretch: true });
    addBox([fx + 0.10, 0.54, fz - 0.08], [0.36, 0.72, 0.36], T.fire, { rot: [0, 1.0, 0], part: 5, pivot: [fx, 0.20, fz], tag: 6, stretch: true });
    // 两根围火坐木（2D x=129, 191, y=150）
    for (const [lx, lr] of [[129, 0.12], [191, -0.12]]) {
      addBox([cx(lx), 0.24, cz(150)], [1.75, 0.44, 0.48],
        [T.logEnd, T.logEnd, T.darkWood, T.darkWood, T.darkWood, T.darkWood], { rot: [0, lr, 0] });
    }
    // 篝火旁烧水壶与小木桌（2D x=180, y=137）
    const kx = cx(182), kz = cz(136);
    addBox([kx, 0.46, kz], [1.18, 0.10, 0.68], T.wood);
    addBox([kx - 0.44, 0.23, kz], [0.12, 0.46, 0.56], T.darkWood);
    addBox([kx + 0.44, 0.23, kz], [0.12, 0.46, 0.56], T.darkWood);
    addBox([kx + 0.06, 0.74, kz], [0.50, 0.44, 0.44], T.kettleCast);
    addBox([kx + 0.06, 1.02, kz], [0.12, 0.14, 0.46], T.metal);
    addBox([kx - 0.36, 0.62, kz + 0.08], [0.22, 0.22, 0.22], T.chick); // 搪瓷杯
    addBox([kx + 0.06, 1.38, kz], [0.26, 0.24, 0.26], T.smoke, { part: 6, pivot: [kx + 0.06, 1.08, kz], tag: 7 });

    /* 3. 左右两顶精细 A 字三角帐篷（1:1 严格还原 camp.webp：真正齐平的三角形黑门洞 + 卷帘门襟 + 帐顶木扣与拉绳！） */
    function buildTent(tx0, tz0, w, h, d, clothTile) {
      addBox([tx0, 0.016, tz0], [w + 0.95, 0.04, d + 0.95], T.dirt);
      const hw = w * 0.5, hd = d * 0.5;
      const zF = tz0 + hd, zB = tz0 - hd, zApexF = tz0 + hd * 0.62;
      const apexF = [tx0, h, zApexF];
      const apexB = [tx0, h, zB];
      const fL = [tx0 - hw, 0, zF], fR = [tx0 + hw, 0, zF];
      const bL = [tx0 - hw, 0, zB], bR = [tx0 + hw, 0, zB];
      const inner = [tx0, h * 0.25, tz0];
      // 三角形门洞顶点（严格贴合正面斜坡共面，再向内凹入 0.14 形成真实立体门洞！）
      const dh = 0.64;
      const dZ = zF + (zApexF - zF) * dh;
      const dTop = [tx0, h * dh, dZ];
      const dL = [tx0 - hw * 0.38, 0, zF];
      const dR = [tx0 + hw * 0.38, 0, zF];
      const dTopIn = [tx0, h * dh - 0.02, dZ - 0.18];
      const dLIn = [tx0 - hw * 0.36, 0, zF - 0.16];
      const dRIn = [tx0 + hw * 0.36, 0, zF - 0.16];
      // 帐篷正面左右门襟（共面围合出精准三角形入口！）
      pushSceneTri(apexF, fL, dL, clothTile, 3, inner);
      pushSceneTri(apexF, dL, dTop, clothTile, 3, inner);
      pushSceneTri(apexF, dTop, dR, clothTile, 3, inner);
      pushSceneTri(apexF, dR, fR, clothTile, 3, inner);
      // 内凹纯黑三角形帐篷入口 + 内侧阴影斜壁
      pushSceneTri(dTopIn, dLIn, dRIn, T.tentDoor, 0, inner);
      pushSceneTri(dTop, dL, dLIn, T.darkWood, 0, inner);
      pushSceneTri(dTop, dLIn, dTopIn, T.darkWood, 0, inner);
      pushSceneTri(dTop, dRIn, dR, T.darkWood, 0, inner);
      pushSceneTri(dTop, dTopIn, dRIn, T.darkWood, 0, inner);
      // 背面与两侧帐篷斜面
      pushSceneTri(apexB, bR, bL, clothTile, 3, inner);
      pushSceneTri(apexF, bL, fL, clothTile, 3, inner);
      pushSceneTri(apexF, apexB, bL, clothTile, 3, inner);
      pushSceneTri(apexF, fR, bR, clothTile, 3, inner);
      pushSceneTri(apexF, bR, apexB, clothTile, 3, inner);
      // 帐顶木脊梁 + 门洞顶部卷帘木扣 + 四角地钉
      addBox([tx0, h + 0.05, (zApexF + zB) * 0.5], [0.14, 0.14, zApexF - zB + 0.25], T.darkWood);
      addBox([tx0, h * dh + 0.04, dZ + 0.06], [0.56, 0.18, 0.18], T.step); // 卷起的门帘木扣
      for (const [px, pz] of [[tx0 - hw - 0.18, zF + 0.12], [tx0 + hw + 0.18, zF + 0.12], [tx0 - hw - 0.18, zB - 0.12], [tx0 + hw + 0.18, zB - 0.12]]) {
        addBox([px, 0.10, pz], [0.10, 0.22, 0.10], T.darkWood);
      }
    }
    buildTent(cx(55), cz(126), 3.45, 2.55, 2.95, T.tentRed);
    buildTent(cx(264), cz(128), 3.45, 2.50, 2.95, T.tentTan);

    // 两盏营地露营提灯（x=79, 240）
    for (const [lpx, lpy] of [[79, 129], [240, 131]]) {
      const lx = cx(lpx), lz = cz(lpy);
      addBox([lx, 0.10, lz], [0.34, 0.14, 0.34], T.metal);
      addBox([lx, 0.36, lz], [0.26, 0.38, 0.26], T.lantern, { tag: 5, stretch: true });
      addBox([lx, 0.60, lz], [0.38, 0.10, 0.38], T.metal);
    }
    // 步道指路木牌（x=135, y=111）+ 露营装备箱与劈柴（x=226, y=124）
    const sgnX = cx(135), sgnZ = cz(111);
    addBox([sgnX, 0.55, sgnZ], [0.18, 1.10, 0.18], T.darkWood);
    addBox([sgnX + 0.12, 0.96, sgnZ], [0.96, 0.36, 0.12], T.wood);
    const supX = cx(226), supZ = cz(124);
    addBox([supX + 0.32, 0.42, supZ], [0.76, 0.80, 0.62], T.bikeTeal);
    addBox([supX + 0.32, 0.86, supZ], [0.84, 0.14, 0.68], T.wood);
    addBox([supX - 0.50, 0.16, supZ + 0.12], [0.72, 0.24, 0.36], T.darkWood);
    addBox([supX - 0.50, 0.38, supZ + 0.08], [0.64, 0.22, 0.32], T.wood);

    /* 4. 左右两棵大阔叶树（左树带横枝和猫头鹰！2D x=18, x=300） */
    function addCampCanopyTree(tx0, tz0, withOwl) {
      addBox([tx0, 1.85, tz0], [0.95, 3.70, 0.95], T.darkWood);
      addBox([tx0, 0.24, tz0], [1.32, 0.48, 1.24], T.darkWood);
      addBox([tx0, 4.35, tz0], [3.75, 1.65, 3.35], T.leaf, { tag: 2 });
      addBox([tx0 - 0.65, 5.20, tz0 - 0.20], [2.60, 1.35, 2.50], T.leaf, { tag: 2 });
      addBox([tx0 + 0.72, 5.05, tz0 + 0.22], [2.25, 1.15, 2.20], T.leaf, { tag: 2 });
      addBox([tx0, 5.95, tz0], [1.90, 0.82, 1.85], T.leaf, { tag: 2 });
      if (withOwl) {
        addBox([tx0 + 1.45, 2.65, tz0 + 0.15], [2.35, 0.22, 0.24], T.darkWood, { rot: [0, 0, 0.20] });
        addBox([tx0 + 1.95, 2.52, tz0 + 0.18], [0.44, 0.52, 0.42], T.tentTan, { part: 2, pivot: [tx0 + 1.95, 2.65, tz0 + 0.18] });
        addBox([tx0 + 1.95, 2.52, tz0 + 0.38], [0.30, 0.28, 0.08], T.chick);
      }
    }
    addCampCanopyTree(cx(20), cz(108), true);
    addCampCanopyTree(cx(298), cz(108), false);

    // 灌木丛与林间小蘑菇（对齐 camp.webp）
    for (const [bx, by] of [[99, 117], [301, 129]]) {
      addBox([cx(bx), 0.46, cz(by)], [1.45, 0.92, 1.15], T.pineForest, { tag: 2 });
      addBox([cx(bx) + 0.18, 0.78, cz(by) - 0.10], [0.95, 0.56, 0.82], T.leaf, { tag: 2 });
    }
    for (const [mx, my] of [[30, 114], [38, 116], [282, 115], [290, 117]]) {
      addBox([cx(mx), 0.12, cz(my)], [0.10, 0.22, 0.10], T.chick);
      addBox([cx(mx), 0.26, cz(my)], [0.26, 0.14, 0.26], T.tentRed);
    }

    /* 5. 后方双层立体针叶林（近排深绿雪松 Z ≈ -7.8..-10.4 + 远排薄雾松林 Z ≈ -12.2..-14.2） */
    function addLayeredPine(px0, pz0, r, h, tile, tag) {
      addBox([px0, 0.65, pz0], [0.34, 1.30, 0.34], T.darkWood);
      addSceneCone(px0, 0.90, pz0, r, r, h * 0.48, 6, tile, tag);
      addSceneCone(px0, 0.90 + h * 0.30, pz0, r * 0.80, r * 0.80, h * 0.46, 6, tile, tag);
      addSceneCone(px0, 0.90 + h * 0.58, pz0, r * 0.56, r * 0.56, h * 0.42, 6, tile, tag);
    }
    for (const [px0, pz0, r, h] of [
      [-10.6, -8.8, 1.35, 4.4], [-7.4, -8.2, 1.45, 5.2], [-4.2, -9.0, 1.30, 4.3],
      [ -1.2, -8.4, 1.50, 5.6], [ 2.0, -8.8, 1.40, 4.9], [ 5.1, -8.2, 1.55, 5.8],
      [  8.2, -9.0, 1.35, 4.7], [11.0, -8.6, 1.35, 4.5],
    ]) addLayeredPine(px0, pz0, r, h, T.pineForest, 2);

    for (const [px0, pz0, r, h] of [
      [-11.8, -12.8, 1.55, 6.2], [-8.8, -13.2, 1.70, 7.0], [-5.5, -12.6, 1.60, 6.5],
      [ -2.4, -13.4, 1.75, 7.4], [ 0.8, -12.8, 1.65, 6.8], [ 3.9, -13.3, 1.70, 7.2],
      [  7.2, -12.7, 1.60, 6.6], [10.4, -13.2, 1.65, 6.9],
    ]) addLayeredPine(px0, pz0, r, h, T.pineFar, 9);
  }

  /* ==================== 6. 按 2D 原画 1:1 搭建 26×26 海边灯塔 (SEA) ==================== */
  function buildSeaSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], stone: [10,0], lantern: [14,0], metal: [15,0],
      door: [9,1], fire: [15,1], chime: [3,2], logEnd: [5,2], chick: [6,2],
      sandTop: [5,5], sandSide: [6,5], seaDeep: [7,5], seaShallow: [8,5],
      lhRed: [9,5], lhWhite: [10,5], palmTrunk: [11,5], palmLeaf: [12,5],
      parasolStripe: [13,5], beachMat: [14,5], skiffBlue: [15,5],
      swimRingBlue: [13,7], swimRingCoral: [14,7], lifebuoy: [15,7], skyFar: [14,3],
      smoke: [4,2], leaf: [12,1], flowerY: [5,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    const sx = px => ((px - 160) / 160) * 11.2;
    const sz = py => ((py - 112) / 68) * 12.2 - 1.4;

    /* 1. 26×26 滨海箱庭底座：前半金色沙滩 + 动态涌动浅海白浪与深海波涛（tag: 17 + 实时涌岸白浪条 part: 13！） */
    addBox([0, -0.70, 4.80], [BOARD_SIZE, 1.40, 12.40],
      [T.sandSide, T.sandSide, T.sandTop, T.darkWood, T.sandSide, T.sandSide]);
    addBox([0, -0.78, -3.55], [BOARD_SIZE, 1.24, 4.30],
      [T.sandSide, T.sandSide, T.seaShallow, T.darkWood, T.sandSide, T.sandSide], { tag: 17 });
    addBox([0, -0.82, -10.35], [BOARD_SIZE, 1.16, 9.30],
      [T.sandSide, T.sandSide, T.seaDeep, T.darkWood, T.sandSide, T.sandSide], { tag: 17 });
    // 两排随海浪周期扑向金色沙滩的动态白色浪花泡沫带！
    for (let x = -11.4; x <= 11.4; x += 3.8) {
      addBox([x, -0.10, -1.55], [3.55, 0.06, 0.42], T.lhWhite, { part: 13, pivot: [x, -0.10, -1.55] });
      addBox([x + 1.4, -0.12, -3.20], [2.95, 0.05, 0.26], T.lhWhite, { part: 13, pivot: [x + 1.4, -0.12, -3.20] });
    }
    // 远左海岬礁岛（海岸岩礁质感）
    addSceneRidgeHill(-10.5, 1.65, -13.8, 2.5, 4.2, 2.0, T.stone, 0, -11.4);

    /* 2. 右侧标志性红白条纹灯塔（2D x=266, y=118）+ 海岸礁石群 */
    const lhx = sx(266), lhz = sz(118);
    // 礁石底座群（对齐 seaReefs.rockR）
    for (const [rx, ry, rw, rh] of [[249,130,1.8,1.1],[283,133,1.7,1.0],[267,136,2.1,1.2],[236,136,1.2,0.72],[266,118,2.9,0.55]]) {
      addBox([sx(rx), rh * 0.5, sz(ry)], [rw, rh, rw * 0.85], T.stone, { rot: [0, rx * 0.07, 0] });
    }
    // 5 层逐级收窄的红白灯塔塔身
    const bands = [
      [0.80, 1.15, 2.10, T.lhWhite],
      [1.90, 1.10, 1.92, T.lhRed],
      [2.98, 1.08, 1.74, T.lhWhite],
      [4.04, 1.06, 1.56, T.lhRed],
      [5.08, 1.02, 1.40, T.lhWhite],
      [6.06, 0.96, 1.26, T.lhRed],
    ];
    for (const [by, bh, bw, tile] of bands) addBox([lhx, by, lhz], [bw, bh, bw], tile);
    // 灯塔拱门、小窗与侧挂救生圈
    addBox([lhx, 0.95, lhz + 1.04], [0.68, 1.02, 0.14], T.door, { stretch: true });
    addBox([lhx, 3.05, lhz + 0.88], [0.34, 0.46, 0.10], T.metal);
    addBox([lhx + 0.72, 1.02, lhz + 1.05], [0.46, 0.46, 0.12], T.lifebuoy, { stretch: true });
    // 铁艺观景走廊 + 发光玻璃灯室（夜间明亮旋转感灯标！）+ 朱红尖顶
    addBox([lhx, 6.62, lhz], [2.15, 0.18, 2.15], T.metal);
    for (const [ox, oz] of [[-0.95,-0.95],[0.95,-0.95],[0.95,0.95],[-0.95,0.95],[0,0.95],[0,-0.95],[0.95,0],[-0.95,0]]) {
      addBox([lhx + ox, 6.92, lhz + oz], [0.10, 0.50, 0.10], T.metal);
    }
    addBox([lhx, 7.16, lhz + 0.96], [2.04, 0.08, 0.08], T.metal);
    addBox([lhx, 7.16, lhz - 0.96], [2.04, 0.08, 0.08], T.metal);
    addBox([lhx - 0.96, 7.16, lhz], [0.08, 0.08, 2.04], T.metal);
    addBox([lhx + 0.96, 7.16, lhz], [0.08, 0.08, 2.04], T.metal);
    addBox([lhx, 7.22, lhz], [1.14, 1.08, 1.14], T.lantern, { tag: 5, stretch: true });
    addBox([lhx, 7.82, lhz], [1.34, 0.14, 1.34], T.metal);
    addSceneCone(lhx, 7.88, lhz, 0.88, 0.88, 0.92, 8, T.lhRed, 3);

    /* 3. 左侧两棵弯曲热带椰子树（2D x=38, y=126 & x=66, y=120） */
    function addPalmTree(px0, pz0, h, leanX) {
      const segs = 6;
      let curX = px0, curY = 0;
      for (let i = 0; i < segs; i++) {
        const sh = h / segs;
        curX += leanX * (0.5 + i * 0.14);
        addBox([curX, curY + sh * 0.5, pz0], [0.46 - i * 0.03, sh + 0.06, 0.46 - i * 0.03],
          T.palmTrunk, { rot: [0, 0, -leanX * 0.45] });
        curY += sh * 0.94;
      }
      // 椰果簇
      for (const [cx0, cz0] of [[-0.24, 0.22], [0.22, 0.20], [0.0, -0.22]]) {
        addBox([curX + cx0, curY - 0.24, pz0 + cz0], [0.30, 0.28, 0.30], T.darkWood);
      }
      // 7 片三段弧形舒展椰叶（由粗到细自然垂弧，随海风轻摆！）
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.25;
        const dx = Math.cos(a), dz = Math.sin(a);
        addBox([curX + dx * 0.85, curY + 0.30, pz0 + dz * 0.85], [1.45, 0.16, 0.56],
          T.palmLeaf, { rot: [0, -a, -0.18], part: 8, pivot: [curX, curY, pz0] });
        addBox([curX + dx * 1.95, curY + 0.02, pz0 + dz * 1.95], [1.25, 0.14, 0.44],
          T.palmLeaf, { rot: [0, -a, -0.52], part: 8, pivot: [curX, curY, pz0] });
        addBox([curX + dx * 2.75, curY - 0.58, pz0 + dz * 2.75], [0.85, 0.10, 0.26],
          T.palmLeaf, { rot: [0, -a, -0.92], part: 8, pivot: [curX, curY, pz0] });
      }
    }
    addPalmTree(sx(38), sz(126), 4.85, 0.26);
    addPalmTree(sx(66), sz(120), 3.75, 0.20);

    /* 4. 沙滩丰富小道具（1:1 复刻 sea.webp） */
    // 左礁石 + 潮汐小水洼（x=12..31）
    addBox([sx(14), 0.48, sz(132)], [1.45, 0.96, 1.25], T.stone, { rot: [0, 0.3, 0] });
    addBox([sx(24), 0.28, sz(135)], [0.92, 0.56, 0.85], T.stone, { rot: [0, -0.4, 0] });
    addBox([sx(31), 0.014, sz(143)], [2.30, 0.03, 1.35], T.seaShallow);

    // 红白条纹沙滩遮阳伞 + 沙滩垫 + 沙滩球（x=51, 63, 20）
    const pX = sx(51), pZ = sz(169);
    addBox([sx(63), 0.025, sz(169)], [2.65, 0.04, 1.85], T.beachMat, { stretch: true });
    addBox([pX, 1.25, pZ], [0.14, 2.50, 0.14], T.wood);
    addSceneCone(pX, 1.92, pZ, 1.85, 1.85, 0.92, 8, T.lhRed, 3, T.lhWhite);
    addBox([sx(20), 0.26, sz(163)], [0.50, 0.50, 0.50], T.parasolStripe, { stretch: true });

    // 小沙堡（x=77, y=145）
    const scX = sx(77), scZ = sz(145);
    addBox([scX, 0.26, scZ], [1.22, 0.52, 0.95], T.sandTop);
    addBox([scX - 0.42, 0.54, scZ], [0.42, 0.72, 0.42], T.sandTop);
    addBox([scX + 0.42, 0.46, scZ], [0.42, 0.58, 0.42], T.sandTop);
    addBox([scX, 0.18, scZ + 0.46], [0.28, 0.36, 0.08], T.darkWood);

    // 浮木长凳（x=98, y=153）+ 木架海风风铃（x=103, y=135）
    addBox([sx(98), 0.24, sz(153)], [2.25, 0.42, 0.52],
      [T.logEnd, T.logEnd, T.wood, T.wood, T.wood, T.wood], { rot: [0, 0.05, 0] });
    const chX = sx(103), chZ = sz(135);
    addBox([chX, 1.05, chZ], [0.16, 2.10, 0.16], T.darkWood);
    addBox([chX + 0.42, 2.04, chZ], [1.05, 0.14, 0.14], T.darkWood);
    addBox([chX + 0.78, 1.54, chZ], [0.28, 0.62, 0.22], T.chime, { part: 8, pivot: [chX + 0.78, 2.0, chZ], stretch: true });

    // 两个彩色游泳圈（蓝白 & 珊瑚白）
    for (const [rx, ry, tile] of [[126, 128, T.swimRingBlue], [150, 134, T.swimRingCoral]]) {
      const rwx = sx(rx), rwz = sz(ry);
      addBox([rwx, 0.16, rwz - 0.42], [0.92, 0.28, 0.30], tile);
      addBox([rwx, 0.16, rwz + 0.42], [0.92, 0.28, 0.30], tile);
      addBox([rwx - 0.42, 0.16, rwz], [0.30, 0.28, 0.84], tile);
      addBox([rwx + 0.42, 0.16, rwz], [0.30, 0.28, 0.84], tile);
    }

    // 沙滩篝火（x=150, y=142）
    const bfx = sx(150), bfz = sz(144);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      addBox([bfx + Math.cos(a) * 0.72, 0.10, bfz + Math.sin(a) * 0.65], [0.30, 0.18, 0.28], T.stone);
    }
    addBox([bfx, 0.14, bfz], [0.95, 0.15, 0.20], T.darkWood, { rot: [0, 0.5, 0] });
    addBox([bfx, 0.52, bfz], [0.48, 0.78, 0.48], T.fire, { part: 5, pivot: [bfx, 0.18, bfz], tag: 6, stretch: true });

    // 精细沙滩烧烤架（x=218, y=154：梯形铸铁炭槽 + 下层置物架 + 红炭火 + 铁丝烤网 + 4 根肉菜烤串 + 袅袅烤烟！）
    const grX = sx(218), grZ = sz(154);
    addBox([grX, 0.72, grZ], [1.62, 0.30, 0.86], T.metal);          // 铸铁炭槽
    addBox([grX, 0.88, grZ], [1.74, 0.08, 0.96], T.metal);          // 烤炉翻边
    addBox([grX, 0.24, grZ], [1.26, 0.08, 0.56], T.darkWood);       // 下层木置物板
    for (const [ox, oz] of [[-0.64,-0.32],[0.64,-0.32],[-0.64,0.32],[0.64,0.32]]) {
      addBox([grX + ox, 0.36, grZ + oz], [0.10, 0.72, 0.10], T.metal);
    }
    addBox([grX, 0.88, grZ], [1.32, 0.08, 0.60], T.fire, { tag: 6, part: 5, pivot: [grX, 0.84, grZ] }); // 红热木炭
    for (const gz of [-0.22, 0.0, 0.22]) addBox([grX, 0.94, grZ + gz], [1.52, 0.04, 0.04], T.lhWhite); // 烤网铁丝
    // 4 根精致烧烤串（竹签 + 交替串起的烤肉块、青椒与玉米块！）
    for (const kx of [-0.48, -0.16, 0.16, 0.48]) {
      addBox([grX + kx, 1.00, grZ + 0.06], [0.05, 0.05, 0.96], T.step);       // 竹签
      addBox([grX + kx, 1.02, grZ - 0.18], [0.18, 0.14, 0.18], T.lhRed);      // 烤肉块
      addBox([grX + kx, 1.02, grZ + 0.02], [0.16, 0.13, 0.14], T.leaf);       // 青椒片
      addBox([grX + kx, 1.02, grZ + 0.20], [0.18, 0.14, 0.18], T.darkWood);   // 焦香烤肠
    }
    addBox([grX + 0.12, 1.48, grZ], [0.34, 0.30, 0.34], T.smoke, { part: 6, pivot: [grX + 0.12, 1.08, grZ], tag: 7 });

    // 精细搁浅蓝白小帆船（弧形尖艏船体 + 船舷护条 + 3 条木座板 + 红白船头饰带 + 竖立桅杆、半张白帆与斜倚船桨！）
    const skX = sx(284), skZ = sz(157);
    addBox([skX, 0.22, skZ], [2.50, 0.32, 1.24], T.skiffBlue, { rot: [0, -0.10, 0] });       // 船底主段
    addBox([skX, 0.48, skZ - 0.56], [2.65, 0.32, 0.14], T.skiffBlue, { rot: [0, -0.10, 0] });// 后船舷
    addBox([skX, 0.48, skZ + 0.56], [2.65, 0.32, 0.14], T.skiffBlue, { rot: [0, -0.10, 0] });// 前船舷
    addBox([skX, 0.65, skZ - 0.58], [2.72, 0.08, 0.18], T.lhWhite,   { rot: [0, -0.10, 0] });// 白色护舷条
    addBox([skX, 0.65, skZ + 0.58], [2.72, 0.08, 0.18], T.lhWhite,   { rot: [0, -0.10, 0] });
    addBox([skX + 1.48, 0.40, skZ + 0.15], [0.85, 0.52, 0.82], T.skiffBlue, { rot: [0, -0.10, 0] }); // 船头收尖段
    addBox([skX + 1.92, 0.48, skZ + 0.20], [0.46, 0.44, 0.42], T.lhRed,     { rot: [0, -0.10, 0] }); // 红白船首
    addBox([skX - 1.38, 0.42, skZ - 0.12], [0.36, 0.56, 1.12], T.skiffBlue, { rot: [0, -0.10, 0] }); // 船尾封板
    for (const bx of [-0.72, 0.0, 0.72]) {
      addBox([skX + bx, 0.44, skZ + bx * 0.10], [0.36, 0.10, 1.06], T.wood, { rot: [0, -0.10, 0] }); // 船内三座木板
    }
    // 帆船桅杆与随风微鼓的三角白帆 + 船旁倚靠蓝白桨板
    addBox([skX + 0.15, 1.65, skZ], [0.10, 2.55, 0.10], T.darkWood);
    addBox([skX + 0.72, 1.25, skZ], [1.20, 0.08, 0.08], T.wood);
    addBox([skX + 0.52, 1.95, skZ + 0.06], [0.95, 1.38, 0.08], T.lhWhite, { rot: [0, 0.12, 0.18], part: 8, pivot: [skX + 0.15, 2.2, skZ] });
    addBox([skX + 0.15, 2.94, skZ], [0.42, 0.16, 0.06], T.lhRed, { part: 8, pivot: [skX + 0.15, 2.94, skZ] }); // 桅顶红旗
    addBox([sx(256), 0.78, sz(155)], [0.54, 1.48, 0.14], T.skiffBlue, { rot: [0, 0.28, -0.24] });
    addBox([sx(256), 0.78, sz(155) + 0.04], [0.32, 1.24, 0.10], T.lhWhite, { rot: [0, 0.28, -0.24] });

    // 3 只精致沙滩海鸥（洁白身躯 + 深灰翅尖 + 橙黄小喙与双足，活泼蹦跳 part: 9！）
    function addSeagull(gx, gz, facing = 1) {
      const p = [gx, 0.04, gz];
      addBox([gx, 0.34, gz], [0.54, 0.28, 0.32], T.lhWhite, { part: 9, pivot: p });                // 白色身躯
      addBox([gx - facing * 0.06, 0.36, gz + 0.15], [0.42, 0.18, 0.08], T.metal, { part: 9, pivot: p }); // 深灰翅尖
      addBox([gx - facing * 0.06, 0.36, gz - 0.15], [0.42, 0.18, 0.08], T.metal, { part: 9, pivot: p });
      addBox([gx + facing * 0.24, 0.52, gz], [0.24, 0.22, 0.22], T.lhWhite, { part: 9, pivot: p }); // 头部
      addBox([gx + facing * 0.40, 0.50, gz], [0.16, 0.08, 0.08], T.flowerY, { part: 9, pivot: p }); // 橙黄尖喙
      addBox([gx - 0.06, 0.12, gz - 0.06], [0.06, 0.22, 0.06], T.flowerY, { part: 9, pivot: p });   // 细腿
      addBox([gx + 0.06, 0.12, gz + 0.06], [0.06, 0.22, 0.06], T.flowerY, { part: 9, pivot: p });
    }
    addSeagull(sx(180), sz(126),  1);
    addSeagull(sx(198), sz(135), -1);
    addSeagull(sx(226), sz(122), -1);
    const btX = sx(168), btZ = -8.8;
    addBox([btX, 0.14, btZ], [1.65, 0.44, 0.82], T.lhWhite, { part: 2, pivot: [btX, 0.0, btZ] });
    addBox([btX - 0.15, 0.52, btZ], [0.76, 0.56, 0.64], T.lhRed, { part: 2, pivot: [btX, 0.0, btZ] });
    addBox([btX + 0.45, 0.68, btZ], [0.08, 0.82, 0.08], T.darkWood, { part: 2, pivot: [btX, 0.0, btZ] });
    const buX = sx(202), buZ = -7.0;
    addBox([buX, 0.18, buZ], [0.56, 0.38, 0.56], T.lhRed, { part: 2, pivot: [buX, 0.0, buZ] });
    addBox([buX, 0.48, buZ], [0.22, 0.34, 0.22], T.lantern, { tag: 5, part: 2, pivot: [buX, 0.0, buZ] });
  }

  /* ==================== 7. 按 2D 原画 1:1 搭建 26×26 雪山木屋微缩剖面箱庭 (CABIN) ==================== */
  function buildCabinSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], interior: [8,0], stone: [10,0],
      lantern: [14,0], metal: [15,0], plaster: [7,1], fire: [15,1], smoke: [4,2],
      logEnd: [5,2], chick: [6,2], pineForest: [3,5], lhWhite: [10,5],
      logWall: [0,6], floorPlank: [1,6], cabinPlinth: [2,6], rugCream: [3,6], rugRed: [4,6],
      curtainRed: [5,6], snowWin: [6,6], fireplaceStone: [7,6], bookshelf: [8,6],
      radiator: [9,6], radioWood: [10,6], clockTall: [11,6], painting: [12,6],
      chairTeal: [13,6], kettleCast: [14,6], scarfTeal: [15,6], bikeTeal: [5,4],
      roof: [1,0], leaf: [12,1], flowerY: [5,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    const cx = px => ((px - 160) / 160) * 10.6;
    const cz = py => ((py - 130) / 50) * 13.4 - 4.6;

    /* 1. 26×26 室内木地板底座（Z ∈ [-8.8, +11.0]）+ 窗外真实 3D 雪坡后院（Z ∈ [-15.0, -8.8]） */
    addBox([0, -0.70, 1.10], [BOARD_SIZE, 1.40, 19.80],
      [T.cabinPlinth, T.cabinPlinth, T.floorPlank, T.darkWood, T.cabinPlinth, T.cabinPlinth]);
    addBox([0, -0.66, -11.90], [BOARD_SIZE, 1.48, 6.20],
      [T.cabinPlinth, T.cabinPlinth, T.lhWhite, T.darkWood, T.cabinPlinth, T.cabinPlinth]);

    // 窗外真实 3D 皑皑雪松林（旋转到背面或透过木屋窗户都能看到立体雪松！）
    function addSnowPine(px0, pz0, r, h) {
      addBox([px0, 0.55, pz0], [0.30, 1.10, 0.30], T.darkWood);
      addSceneCone(px0, 0.85, pz0, r, r, h * 0.48, 6, T.pineForest, 0);
      addSceneCone(px0, 0.85 + h * 0.28, pz0, r * 0.82, r * 0.82, h * 0.44, 6, T.lhWhite, 0);
      addSceneCone(px0, 0.85 + h * 0.48, pz0, r * 0.66, r * 0.66, h * 0.44, 6, T.pineForest, 0);
      addSceneCone(px0, 0.85 + h * 0.72, pz0, r * 0.42, r * 0.42, h * 0.36, 6, T.lhWhite, 0);
    }
    for (const [px0, pz0, r, h] of [
      [-11.5, -11.4, 1.20, 4.5], [-9.4, -12.6, 1.35, 5.2], [-6.6, -11.6, 1.45, 5.8],
      [-3.8, -12.9, 1.55, 6.4], [-1.0, -11.8, 1.25, 4.9], [ 3.0, -13.1, 1.45, 5.6], [ 8.5, -12.6, 1.50, 5.9],
    ]) addSnowPine(px0, pz0, r, h);

    /* 2. L 型微缩剖面原木墙：后墙（Z = -8.6，镂空开窗）+ 右侧剖面墙（X = +11.8，默认等轴测视角完全不遮挡室内！） */
    const wallZ = -8.60, wallH = 8.40;
    // 后墙分块绕开雪山窗洞（窗洞 X ∈ [-7.4, -3.2], Y ∈ [3.1, 6.2]）
    addBox([-10.20, wallH * 0.5, wallZ], [5.60, wallH, 0.62], T.logWall); // 窗左墙
    addBox([-5.30, 1.55, wallZ], [4.20, 3.10, 0.62], T.logWall);          // 窗下墙
    addBox([-5.30, 7.30, wallZ], [4.20, 2.20, 0.62], T.logWall);          // 窗上墙
    addBox([ 4.40, wallH * 0.5, wallZ], [15.20, wallH, 0.62], T.logWall); // 窗右大墙
    // 右侧剖面半墙（带顶梁与踢脚线）
    addBox([11.80, wallH * 0.5, -2.50], [0.60, wallH, 12.80], T.logWall);
    addBox([0, wallH + 0.16, wallZ], [24.2, 0.34, 0.86], T.darkWood);
    addBox([11.80, wallH + 0.16, -2.50], [0.84, 0.34, 13.0], T.darkWood);
    addBox([-0.4, 0.24, wallZ + 0.36], [24.0, 0.48, 0.14], T.darkWood);

    // 左侧雪景十字木框大窗 + 两侧褶皱砖红窗帘 + 黄铜帘杆
    addBox([-5.30, 3.14, wallZ + 0.18], [4.55, 0.22, 0.72], T.wood); // 窗台
    addBox([-5.30, 6.22, wallZ + 0.10], [4.55, 0.20, 0.68], T.wood);
    addBox([-7.36, 4.68, wallZ + 0.08], [0.22, 3.10, 0.68], T.wood);
    addBox([-3.24, 4.68, wallZ + 0.08], [0.22, 3.10, 0.68], T.wood);
    addBox([-5.30, 4.68, wallZ + 0.08], [0.16, 3.00, 0.18], T.wood); // 十字窗棂竖框
    addBox([-5.30, 4.68, wallZ + 0.08], [4.10, 0.16, 0.18], T.wood); // 十字窗棂横框
    addBox([-5.30, 6.72, wallZ + 0.54], [6.60, 0.14, 0.14], T.step); // 帘杆
    addBox([-7.90, 4.25, wallZ + 0.52], [1.10, 4.85, 0.26], T.curtainRed);
    addBox([-2.70, 4.25, wallZ + 0.52], [1.10, 4.85, 0.26], T.curtainRed);

    /* 3. 室内左、中、右标志性家具（1:1 对齐 cabin.webp） */
    // 最左立体敞开式胡桃木高书架（真隔板 + 独立 3D 彩色精装书册 + 收纳木盒 + 顶部蓝花瓶与枯枝！）
    const bsX = -10.35, bsZ = wallZ + 0.85;
    addBox([bsX, 2.75, bsZ - 0.46], [2.10, 5.50, 0.14], T.darkWood); // 背板
    addBox([bsX - 0.98, 2.75, bsZ], [0.16, 5.50, 1.05], T.darkWood); // 左板
    addBox([bsX + 0.98, 2.75, bsZ], [0.16, 5.50, 1.05], T.darkWood); // 右板
    addBox([bsX, 5.54, bsZ + 0.04], [2.26, 0.22, 1.16], T.darkWood); // 顶檐
    addBox([bsX, 0.18, bsZ], [2.10, 0.36, 1.04], T.darkWood);        // 底座
    for (const sy of [1.52, 2.95, 4.35]) addBox([bsX, sy, bsZ], [1.92, 0.14, 0.96], T.wood);
    // 上层彩色竖放书籍 + 陶瓷白罐
    for (const [ox, bh, bw, col] of [[-0.68,0.88,0.22,T.roof],[-0.44,0.96,0.20,T.bikeTeal],[-0.20,0.80,0.22,T.flowerY],[0.04,0.92,0.20,T.wood],[0.26,0.74,0.18,T.roof]]) {
      addBox([bsX + ox, 4.42 + bh * 0.5, bsZ + 0.05], [bw, bh, 0.62], col);
    }
    addBox([bsX + 0.62, 4.78, bsZ + 0.05], [0.36, 0.58, 0.36], T.lhWhite); // 白瓷罐
    // 中层叠放书本 + 相框 + 青蓝书立盒
    addBox([bsX - 0.45, 3.12, bsZ + 0.05], [0.76, 0.18, 0.56], T.roof);
    addBox([bsX - 0.45, 3.30, bsZ + 0.05], [0.68, 0.16, 0.52], T.flowerY);
    addBox([bsX - 0.45, 3.68, bsZ + 0.05], [0.44, 0.52, 0.12], T.step);     // 小相框
    addBox([bsX + 0.48, 3.42, bsZ + 0.05], [0.62, 0.78, 0.62], T.bikeTeal); // 青色收纳盒
    // 底层木储物箱 + 蓝红书册
    addBox([bsX - 0.42, 0.76, bsZ + 0.05], [0.78, 0.68, 0.68], T.wood);
    for (const [ox, bh, col] of [[0.22,0.86,T.bikeTeal],[0.44,0.94,T.metal],[0.66,0.78,T.roof]]) {
      addBox([bsX + ox, 0.36 + bh * 0.5, bsZ + 0.05], [0.20, bh, 0.62], col);
    }
    // 书架顶部蓝釉花瓶与枝叶 + 平放精装书
    addBox([bsX - 0.45, 5.95, bsZ + 0.05], [0.44, 0.62, 0.44], T.bikeTeal);
    addBox([bsX - 0.45, 6.45, bsZ + 0.05], [0.10, 0.48, 0.10], T.leaf);
    addBox([bsX + 0.42, 5.76, bsZ + 0.05], [0.78, 0.18, 0.56], T.roof);

    // 左前精致复古咖啡磨豆机边桌 + 热气咖啡杯 + 地板一双毛绒雪地靴！（1:1 对齐 cabin.webp）
    const cfX = cx(22), cfZ = cz(154);
    addBox([cfX, 0.96, cfZ], [1.65, 0.16, 1.15], T.wood); // 桌面
    addBox([cfX, 0.36, cfZ], [1.40, 0.10, 0.92], T.darkWood);
    for (const [ox, oz] of [[-0.68,-0.44],[0.68,-0.44],[-0.68,0.44],[0.68,0.44]]) {
      addBox([cfX + ox, 0.48, cfZ + oz], [0.14, 0.96, 0.14], T.darkWood);
    }
    // 复古手摇咖啡磨豆机（木盒机身 + 小抽屉 + 铜漏斗 + 手摇曲柄）+ 青绿热咖啡杯与蒸汽
    addBox([cfX - 0.32, 1.28, cfZ - 0.05], [0.64, 0.48, 0.60], T.darkWood);
    addBox([cfX - 0.32, 1.22, cfZ + 0.27], [0.36, 0.20, 0.06], T.step);  // 咖啡粉抽屉
    addBox([cfX - 0.32, 1.62, cfZ - 0.05], [0.46, 0.22, 0.46], T.step);  // 铜豆斗
    addBox([cfX - 0.32, 1.82, cfZ - 0.05], [0.08, 0.26, 0.08], T.metal); // 摇柄立轴
    addBox([cfX - 0.06, 1.92, cfZ - 0.05], [0.56, 0.08, 0.08], T.metal); // 摇臂
    addBox([cfX + 0.20, 2.02, cfZ - 0.05], [0.12, 0.16, 0.12], T.wood);  // 木摇手
    addBox([cfX + 0.44, 1.22, cfZ + 0.10], [0.30, 0.34, 0.30], T.bikeTeal); // 咖啡杯
    addBox([cfX + 0.44, 1.64, cfZ + 0.10], [0.22, 0.22, 0.22], T.smoke, { part: 6, pivot: [cfX + 0.44, 1.42, cfZ + 0.10], tag: 7 });
    // 咖啡桌旁的一双厚实雪地靴（棕色防滑鞋底 + 高筒深灰靴筒 + 白色羊羔绒靴口！）
    for (const [bx, bz, rotY] of [[cfX + 1.38, cfZ - 0.18, 0.18], [cfX + 2.02, cfZ + 0.02, -0.10]]) {
      addBox([bx, 0.14, bz + 0.14], [0.42, 0.26, 0.68], T.darkWood, { rot: [0, rotY, 0] }); // 靴脚
      addBox([bx, 0.46, bz - 0.04], [0.40, 0.56, 0.42], T.metal,    { rot: [0, rotY, 0] }); // 靴筒
      addBox([bx, 0.78, bz - 0.04], [0.46, 0.16, 0.48], T.lhWhite,  { rot: [0, rotY, 0] }); // 白毛绒靴口
    }

    // 窗下银灰铸铁暖气片（2D x=79）
    addBox([-5.30, 1.25, wallZ + 0.68], [3.35, 1.72, 0.52], T.radiator, { stretch: true });

    // 后墙中段：装裱雪山画 + 真实走时与摆动钟摆复古大挂钟（part: 15/16/8）+ 挂墙木吉他 + 小书架
    addBox([-1.45, 4.95, wallZ + 0.40], [1.55, 1.55, 0.14],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.painting, T.darkWood], { stretch: true });
    // 复古大摆钟（木框钟壳 + 奶油圆钟面 + 实时联动时针/分针 + 下窗动态晃动黄铜大钟摆！）
    const ckX = 0.45, ckZ = wallZ + 0.52;
    addBox([ckX, 4.20, ckZ], [1.46, 3.80, 0.44], T.darkWood);          // 钟壳主体
    addBox([ckX, 6.16, ckZ + 0.04], [1.66, 0.22, 0.54], T.darkWood);   // 钟顶冠饰
    addBox([ckX, 2.26, ckZ + 0.04], [1.62, 0.20, 0.52], T.darkWood);   // 钟底托
    addBox([ckX, 5.18, ckZ + 0.24], [1.14, 1.14, 0.10], T.lhWhite);    // 洁白钟盘
    addBox([ckX, 5.18, ckZ + 0.30], [0.12, 0.12, 0.08], T.step);       // 铜表心
    // 实时时针（part: 15）与分针（part: 16），精准跟随时间轮盘转动！
    addBox([ckX, 5.36, ckZ + 0.31], [0.09, 0.38, 0.05], T.interior, { part: 15, pivot: [ckX, 5.18, ckZ + 0.31] });
    addBox([ckX, 5.42, ckZ + 0.33], [0.06, 0.50, 0.05], T.roof,     { part: 16, pivot: [ckX, 5.18, ckZ + 0.33] });
    // 下部深色摆窗 + 动态左右摇摆的黄铜钟摆（part: 8）
    addBox([ckX, 3.45, ckZ + 0.22], [0.96, 1.92, 0.06], T.interior);
    addBox([ckX, 3.65, ckZ + 0.28], [0.07, 1.25, 0.06], T.step, { part: 8, pivot: [ckX, 4.28, ckZ + 0.28] });
    addBox([ckX, 2.96, ckZ + 0.30], [0.34, 0.34, 0.08], T.step, { rot: [0, 0, 0.785], part: 8, pivot: [ckX, 4.28, ckZ + 0.28] });
    // 挂墙木吉他（2D x=196）
    addBox([2.45, 4.25, wallZ + 0.46], [1.05, 1.25, 0.24], T.step);
    addBox([2.45, 4.35, wallZ + 0.58], [0.36, 0.36, 0.08], T.interior);
    addBox([2.45, 5.65, wallZ + 0.46], [0.24, 1.65, 0.16], T.darkWood);
    addBox([2.35, 2.55, wallZ + 0.58], [1.65, 0.14, 0.48], T.wood); // 小书架

    // 右侧标志性巨型灰石拱门壁炉 + 烟囱 + 跳动火焰 + 铸铁水壶 + 蜡烛与老收音机（2D x=250）
    const fpX = cx(250), fpZ = wallZ + 1.05;
    addBox([fpX, 2.10, fpZ], [4.65, 4.20, 1.65], T.fireplaceStone);
    addBox([fpX, 5.20, fpZ - 0.15], [3.55, 2.20, 1.35], T.fireplaceStone);
    addBox([fpX, 7.60, fpZ - 0.25], [2.45, 3.20, 1.15], T.fireplaceStone); // 冲出屋顶的石烟囱
    addBox([fpX, 1.35, fpZ + 0.58], [2.40, 2.15, 0.65], T.interior);       // 深色拱形炉膛
    addBox([fpX, 0.12, fpZ + 1.95], [5.10, 0.24, 2.35], T.fireplaceStone); // 壁炉石地台
    // 壁炉原木 + 熊熊火焰 + 左侧铸铁烧水壶
    addBox([fpX + 0.15, 0.38, fpZ + 0.72], [1.25, 0.22, 0.34], T.darkWood, { rot: [0, 0.3, 0] });
    addBox([fpX + 0.15, 0.96, fpZ + 0.75], [0.78, 1.15, 0.62], T.fire, { part: 5, pivot: [fpX + 0.15, 0.42, fpZ + 0.75], tag: 6, stretch: true });
    addBox([fpX - 0.78, 0.56, fpZ + 0.78], [0.56, 0.52, 0.52], T.kettleCast);
    addBox([fpX - 0.78, 1.15, fpZ + 0.78], [0.24, 0.22, 0.24], T.smoke, { part: 6, pivot: [fpX - 0.78, 0.85, fpZ + 0.78], tag: 7 });
    // 壁炉木架 + 发光白蜡烛 + 复古胡桃木收音机
    addBox([fpX, 4.22, fpZ + 0.38], [5.05, 0.24, 1.25], T.darkWood);
    addBox([fpX - 0.95, 4.72, fpZ + 0.52], [0.26, 0.78, 0.26], T.lhWhite);
    addBox([fpX - 0.95, 5.24, fpZ + 0.52], [0.18, 0.28, 0.18], T.lantern, { tag: 5, stretch: true });
    addBox([fpX + 0.95, 4.82, fpZ + 0.48], [1.55, 0.96, 0.72],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.radioWood, T.darkWood], { stretch: true });
    // 右侧柴火篮 + 挂墙蓝绿围巾
    const lbX = cx(298), lbZ = cz(145);
    addBox([lbX, 0.42, lbZ], [1.35, 0.74, 0.96], T.darkWood);
    addBox([lbX, 0.86, lbZ], [1.10, 0.34, 0.74], [T.logEnd, T.logEnd, T.wood, T.wood, T.wood, T.wood]);
    addBox([11.35, 2.75, -5.20], [0.22, 1.85, 0.72], T.scarfTeal);

    /* 4. 中央前景起居区：酒红奶油编织地毯 + 蓝绿垫木摇椅 + 脚凳 + 边几与热咖啡 */
    addBox([-0.10, 0.02, 2.80], [8.80, 0.04, 9.60], T.rugRed);
    addBox([-0.10, 0.032, 2.80], [7.40, 0.04, 8.20], T.rugCream);
    // 木摇椅（2D x=140, y=160，带弧形摇木脚、格纹织毯与真实轻缓摇晃动效 part: 14！）
    const rcX = cx(136), rcZ = cz(156), rcPiv = [rcX, 0.16, rcZ];
    for (const oz of [-0.72, 0.72]) {
      addBox([rcX, 0.12, rcZ + oz], [1.45, 0.12, 0.14], T.darkWood, { part: 14, pivot: rcPiv });
      addBox([rcX - 0.92, 0.26, rcZ + oz], [0.85, 0.12, 0.14], T.darkWood, { rot: [0, 0, -0.32], part: 14, pivot: rcPiv });
      addBox([rcX + 0.92, 0.26, rcZ + oz], [0.85, 0.12, 0.14], T.darkWood, { rot: [0, 0,  0.32], part: 14, pivot: rcPiv });
      addBox([rcX - 0.55, 0.55, rcZ + oz], [0.14, 0.72, 0.14], T.darkWood, { part: 14, pivot: rcPiv });
      addBox([rcX + 0.55, 0.55, rcZ + oz], [0.14, 0.72, 0.14], T.darkWood, { part: 14, pivot: rcPiv });
    }
    addBox([rcX, 0.88, rcZ], [1.65, 0.34, 1.48], T.chairTeal, { part: 14, pivot: rcPiv });
    addBox([rcX - 0.72, 2.05, rcZ], [0.34, 2.15, 1.44], T.chairTeal, { rot: [0, 0, 0.22], part: 14, pivot: rcPiv });
    addBox([rcX - 0.62, 2.05, rcZ], [0.38, 1.75, 0.56], T.curtainRed, { rot: [0, 0, 0.22], part: 14, pivot: rcPiv });
    addBox([rcX + 0.05, 1.32, rcZ - 0.70], [1.45, 0.14, 0.16], T.darkWood, { part: 14, pivot: rcPiv });
    addBox([rcX + 0.05, 1.32, rcZ + 0.70], [1.45, 0.14, 0.16], T.darkWood, { part: 14, pivot: rcPiv });
    // 脚凳 + 边几（书 + 热咖啡杯）
    addBox([rcX + 1.65, 0.48, rcZ + 0.15], [0.92, 0.64, 0.84], T.wood);
    addBox([rcX + 1.65, 0.84, rcZ + 0.15], [0.84, 0.18, 0.76], T.curtainRed);
    const tbX = cx(186), tbZ = cz(154);
    addBox([tbX, 0.76, tbZ], [1.55, 0.14, 1.15], T.wood);
    for (const [ox, oz] of [[-0.62,-0.44],[0.62,-0.44],[-0.62,0.44],[0.62,0.44]]) {
      addBox([tbX + ox, 0.38, tbZ + oz], [0.14, 0.76, 0.14], T.darkWood);
    }
    addBox([tbX - 0.26, 0.90, tbZ], [0.64, 0.12, 0.52], T.curtainRed); // 翻开的书
    addBox([tbX + 0.42, 0.98, tbZ + 0.10], [0.28, 0.30, 0.28], T.bikeTeal); // 热咖啡杯
  }

  /* ==================== 8. 按 2D 原画 1:1 搭建 26×26 樱花庭院 (GARDEN) ==================== */
  function buildGardenSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], stone: [10,0], lantern: [14,0], metal: [15,0],
      flowerY: [5,1], flowerP: [6,1], plaster: [7,1], leaf: [12,1], roof: [1,0],
      chime: [3,2], smoke: [4,2], mtnFar: [8,2], mtnMid: [9,2], pine: [11,2], birdBlue: [8,4],
      kettleCast: [14,6], mossTop: [0,7], mossSide: [1,7], zenGravel: [2,7],
      sakuraPink: [3,7], bambooFence: [4,7], teaRoof: [5,7], shoji: [6,7],
      norenBlue: [7,7], pondWater: [8,7], lilyPad: [9,7], tanuki: [10,7],
      lanternStone: [11,7], bambooRod: [12,7], lhWhite: [10,5],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    const gx = px => ((px - 160) / 160) * 11.2;
    const gz = py => ((py - 88) / 92) * 16.0 - 5.6;

    /* 1. 26×26 分区庭院底座：左半苔藓草地（X ∈ [-13, +2.0]），右半枯山水白砂（X ∈ [+2.0, +13]） */
    addBox([-5.50, -0.70, BOARD_CENTER_Z], [15.00, 1.40, BOARD_SIZE],
      [T.mossSide, T.mossSide, T.mossTop, T.darkWood, T.mossSide, T.mossSide], { tag: 1 });
    addBox([7.50, -0.70, BOARD_CENTER_Z], [11.00, 1.40, BOARD_SIZE],
      [T.mossSide, T.mossSide, T.zenGravel, T.darkWood, T.mossSide, T.mossSide]);

    // 穿庭竖向流动小溪（tag: 18 沿 Z 轴竖着流淌！）+ 岸边石块
    for (let z = -6.6; z <= 10.6; z += 1.6) {
      const bx = 2.0 + Math.sin(z * 0.26) * 0.65;
      addBox([bx, 0.015, z], [1.45, 0.04, 1.85], T.pondWater, { tag: 18 });
    }
    for (const [rx, rz] of [[1.05,-3.2],[2.75,-1.8],[0.85,0.6],[2.85,1.4],[1.10,4.5],[2.65,7.2]]) {
      addBox([rx, 0.14, rz], [0.68, 0.28, 0.56], T.lanternStone, { rot: [0, rz * 0.5, 0] });
    }
    // 枯山水汀步石（右半白砂上的灰石板）
    for (const [px, py] of [[270,104],[252,116],[238,128],[262,148],[272,168],[285,176]]) {
      addBox([gx(px), 0.05, gz(py)], [1.15, 0.10, 0.72], T.lanternStone);
    }

    /* 2. 左前景翡翠锦鲤池塘（tag: 17 轻漾涟漪！）+ 荷叶莲花 + 小青蛙 + 锦鲤 */
    const pdX = gx(100), pdZ = gz(150);
    addBox([pdX, 0.016, pdZ], [7.20, 0.04, 4.90], T.pondWater, { tag: 17 });
    addBox([pdX, 0.016, pdZ], [6.20, 0.04, 5.80], T.pondWater, { tag: 17 });
    for (const [ox, oz, rw] of [[-3.7,-1.5,1.1],[-3.8,1.2,1.0],[-1.8,2.9,1.2],[1.4,2.8,1.1],[3.6,1.2,1.1],[3.4,-1.7,1.0],[0.2,-2.9,1.0]]) {
      addBox([pdX + ox, 0.24, pdZ + oz], [rw, 0.44, rw * 0.8], T.lanternStone, { rot: [0, ox, 0] });
    }
    for (const [lx, lz] of [[-2.0,-0.4],[-0.8,0.4],[1.2,-0.8],[1.9,0.9],[-1.6,1.4]]) {
      addBox([pdX + lx, 0.05, pdZ + lz], [0.92, 0.05, 0.82], T.lilyPad, { stretch: true });
    }
    // 3 朵精致立体多层粉荷花（绿花茎 + 外层舒展粉花瓣 + 内层半合粉瓣 + 金黄花蕊！）
    function add3DLotus(fx, fz, sc = 1.0) {
      addBox([fx, 0.16 * sc, fz], [0.06 * sc, 0.28 * sc, 0.06 * sc], T.leaf);
      const y0 = 0.28 * sc;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addBox([fx + Math.cos(a) * 0.20 * sc, y0, fz + Math.sin(a) * 0.20 * sc], [0.24 * sc, 0.09 * sc, 0.15 * sc],
          T.flowerP, { rot: [0, -a, -0.32] });
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        addBox([fx + Math.cos(a) * 0.12 * sc, y0 + 0.08 * sc, fz + Math.sin(a) * 0.12 * sc], [0.16 * sc, 0.14 * sc, 0.12 * sc],
          T.sakuraPink, { rot: [0, -a, -0.68] });
      }
      addBox([fx, y0 + 0.12 * sc, fz], [0.14 * sc, 0.12 * sc, 0.14 * sc], T.flowerY); // 金色花蕊
    }
    add3DLotus(pdX - 1.85, pdZ - 0.35, 1.05);
    add3DLotus(pdX + 1.15, pdZ - 0.78, 1.00);
    add3DLotus(pdX + 2.05, pdZ + 0.65, 0.88);
    // 两只荷叶小青蛙 + 两条彩色锦鲤
    addBox([pdX - 0.8, 0.20, pdZ + 0.4], [0.30, 0.22, 0.28], T.leaf, { part: 9, pivot: [pdX - 0.8, 0.06, pdZ + 0.4] });
    addBox([pdX + 1.9, 0.20, pdZ + 0.9], [0.30, 0.22, 0.28], T.leaf, { part: 9, pivot: [pdX + 1.9, 0.06, pdZ + 0.9] });
    addBox([pdX + 0.2, 0.06, pdZ + 0.1], [0.46, 0.06, 0.16], T.roof, { rot: [0, 0.4, 0], part: 2, pivot: [pdX + 0.2, 0.06, pdZ + 0.1] });
    addBox([pdX + 0.7, 0.06, pdZ + 0.7], [0.44, 0.06, 0.15], T.flowerY, { rot: [0, -0.6, 0], part: 2, pivot: [pdX + 0.7, 0.06, pdZ + 0.7] });

    /* 3. 左侧标志性巨型盛放樱花树（2D x=48, y=98）+ 树下长凳与野餐篮 */
    const skX = gx(48), skZ = gz(98);
    addBox([skX, 1.55, skZ], [1.05, 3.10, 1.05], T.darkWood, { rot: [0, 0, -0.06] });
    addBox([skX, 0.24, skZ], [1.55, 0.48, 1.45], T.darkWood);
    addBox([skX - 1.25, 2.85, skZ], [2.15, 0.42, 0.46], T.darkWood, { rot: [0, 0, -0.42] });
    addBox([skX + 1.35, 2.95, skZ], [2.35, 0.44, 0.46], T.darkWood, { rot: [0, 0,  0.38] });
    // 丰满舒展的 12 簇粉白樱花大树冠（自然云朵状轮廓 + 低垂樱枝 + 飘落樱瓣）
    for (const [ox, oy, oz, sw, sh, sd] of [
      [ 0.00, 4.55,  0.00, 5.60, 1.45, 4.20], [-2.10, 4.75,  0.30, 3.20, 1.35, 3.10],
      [ 2.15, 4.65, -0.20, 3.40, 1.30, 3.10], [-3.10, 3.95,  0.45, 1.95, 0.95, 2.05],
      [ 3.05, 4.00,  0.35, 2.05, 0.95, 2.00], [ 0.00, 5.65, -0.10, 4.40, 1.15, 3.40],
      [-1.35, 5.95,  0.40, 2.60, 0.95, 2.40], [ 1.35, 5.85,  0.25, 2.75, 0.95, 2.40],
      [ 0.25, 6.50,  0.05, 2.65, 0.78, 2.10], [-0.95, 4.15,  1.65, 2.30, 0.85, 1.45],
      [ 1.20, 4.20, -1.65, 2.40, 0.85, 1.45],
    ]) addBox([skX + ox, oy, skZ + oz], [sw, sh, sd], T.sakuraPink);
    for (const [px0, pz0] of [[-9.6,-1.6],[-7.4,-1.0],[-6.0,-2.1],[-8.5,0.6],[-5.2,0.4],[-10.4,-3.2],[-6.8,3.8],[-4.5,4.5]]) {
      addBox([px0, 0.04, pz0], [0.24, 0.04, 0.22], T.flowerP);
    }
    // 枝头两只小鸟
    addBox([skX - 2.05, 3.38, skZ + 0.35], [0.34, 0.28, 0.32], T.birdBlue, { part: 9, pivot: [skX - 2.05, 3.25, skZ + 0.35], stretch: true });
    addBox([skX + 2.15, 3.52, skZ + 0.30], [0.34, 0.28, 0.32], T.flowerY, { part: 9, pivot: [skX + 2.15, 3.38, skZ + 0.30], stretch: true });
    // 樱花树下木长凳 + 野餐篮 + 紫花丛
    const bnX = gx(96), bnZ = gz(109);
    addBox([bnX, 0.56, bnZ], [2.15, 0.16, 0.74], T.wood);
    addBox([bnX - 0.82, 0.28, bnZ], [0.18, 0.56, 0.60], T.darkWood);
    addBox([bnX + 0.82, 0.28, bnZ], [0.18, 0.56, 0.60], T.darkWood);
    addBox([gx(71), 0.34, gz(107)], [0.76, 0.58, 0.56], T.step); // 野餐篮
    for (const [fx, fy] of [[116,112],[136,105],[158,108]]) {
      addBox([gx(fx), 0.18, gz(fy)], [0.65, 0.32, 0.55], T.leaf, { tag: 1 });
      addBox([gx(fx), 0.36, gz(fy)], [0.36, 0.16, 0.34], T.flowerP);
    }

    /* 4. 中景青竹篱笆 + 摇动鹿威子（shishi-odoshi）+ 春日石灯笼 */
    addBox([-0.65, 1.38, -6.45], [10.40, 2.76, 0.36], T.bambooFence);
    for (let x = -5.6; x <= 4.4; x += 2.5) addBox([x, 1.48, -6.45], [0.28, 2.96, 0.44], T.bambooRod);
    // 鹿威子（2D x=182, y=104）
    const shX = gx(182), shZ = gz(104);
    addBox([shX - 0.65, 1.15, shZ], [0.16, 2.30, 0.16], T.darkWood);
    addBox([shX - 0.15, 2.22, shZ], [1.15, 0.14, 0.16], T.bambooRod);
    addBox([shX + 0.42, 0.56, shZ], [0.14, 1.12, 0.14], T.darkWood);
    addBox([shX + 0.42, 0.98, shZ], [0.22, 1.65, 0.22], T.bambooRod, { rot: [0, 0, -0.35], part: 8, pivot: [shX + 0.42, 0.85, shZ] });
    // 春日型石灯笼（2D x=214, y=124，夜间暖黄灯窗！）
    const slX = gx(214), slZ = gz(124);
    addBox([slX, 0.24, slZ], [1.22, 0.48, 1.22], T.lanternStone);
    addBox([slX, 0.96, slZ], [0.46, 0.96, 0.46], T.lanternStone);
    addBox([slX, 1.54, slZ], [1.08, 0.24, 1.08], T.lanternStone);
    addBox([slX, 2.02, slZ], [0.82, 0.72, 0.82], T.lanternStone);
    addBox([slX, 2.02, slZ], [0.88, 0.46, 0.56], T.lantern, { tag: 5, stretch: true });
    addBox([slX, 2.02, slZ], [0.56, 0.46, 0.88], T.lantern, { tag: 5, stretch: true });
    addSceneCone(slX, 2.38, slZ, 1.08, 1.08, 0.68, 4, T.lanternStone, 3);
    addBox([slX, 3.12, slZ], [0.24, 0.24, 0.24], T.lanternStone);

    /* 5. 右后方传统日式茶室（缘侧 + 暖光障子门 + 靛蓝暖帘 + 铁茶壶 + 风铃 + 狸猫像 + 雨链水钵） */
    const thX = 8.40, thZ = -7.80, thW = 8.40, thD = 4.40;
    addBox([thX, 0.34, thZ + 0.45], [thW + 0.30, 0.68, thD + 1.15], T.wood);      // 缘侧木台
    addBox([thX, 1.92, thZ], [thW - 0.20, 2.55, thD - 0.20], T.plaster);           // 茶室主体
    // 障子门（tag: 14 夜晚暖黄透光！）+ 靛蓝暖帘 + 茶室铁壶冒汽 + 檐下风铃
    addBox([thX - 2.35, 1.80, thZ + thD * 0.5 - 0.04], [2.15, 1.95, 0.14], T.shoji, { stretch: true, tag: 14 });
    addBox([thX + 0.15, 2.15, thZ + thD * 0.5 + 0.02], [2.25, 1.25, 0.12], T.norenBlue, { stretch: true });
    addBox([thX + 0.15, 1.35, thZ + thD * 0.5 - 0.18], [2.15, 1.25, 0.14], T.shoji, { stretch: true, tag: 14 });
    addBox([thX + 2.45, 1.75, thZ + thD * 0.5 - 0.04], [2.10, 1.85, 0.14], T.shoji, { stretch: true, tag: 14 });
    // 缘侧立柱
    for (const px of [-3.95, -1.15, 1.35, 3.95]) {
      addBox([thX + px, 1.90, thZ + thD * 0.5 + 0.40], [0.22, 2.50, 0.22], T.darkWood);
    }
    // 茶室煮水铁壶 + 袅袅热气 + 檐下风铃 + 锁樋雨链滴水石钵 + 枯山水木耙 + 狸猫像
    addBox([thX + 2.15, 1.02, thZ + thD * 0.5 + 0.15], [0.58, 0.52, 0.52], T.kettleCast);
    addBox([thX + 2.15, 1.65, thZ + thD * 0.5 + 0.15], [0.26, 0.24, 0.26], T.smoke, { part: 6, pivot: [thX + 2.15, 1.32, thZ + thD * 0.5 + 0.15], tag: 7 });
    addBox([thX - 1.25, 2.65, thZ + thD * 0.5 + 0.65], [0.24, 0.52, 0.20], T.chime, { part: 8, pivot: [thX - 1.25, 3.05, thZ + thD * 0.5 + 0.65], stretch: true });
    // 石钵（蹲踞）+ 铜杯锁樋雨链 + 动态滴落水丝与水面涟漪！
    const sbX = thX + 3.25, sbZ = thZ + thD * 0.5 + 1.55;
    addBox([sbX, 0.22, sbZ], [0.86, 0.44, 0.86], T.lanternStone);        // 石钵底座
    addBox([sbX, 0.54, sbZ], [1.26, 0.36, 1.26], T.lanternStone);        // 宽口圆石钵
    addBox([sbX, 0.70, sbZ], [0.92, 0.10, 0.92], T.pondWater, { tag: 17 }); // 钵内漾波水池
    // 铜锁樋雨链（从茶室檐口垂下 6 只铜莲杯 + 顺链滴落水柱与水珠！）
    for (let i = 0; i < 6; i++) {
      const cy = 1.02 + i * 0.38;
      addBox([sbX, cy, sbZ], [0.22, 0.18, 0.22], T.step, { rot: [0, i * 0.55, 0] });
    }
    addBox([sbX, 1.95, sbZ], [0.09, 2.38, 0.09], T.pondWater, { tag: 18 }); // 竖向流动滴水水丝
    addBox([sbX, 0.82, sbZ], [0.34, 0.06, 0.34], T.lhWhite, { part: 2, pivot: [sbX, 0.80, sbZ] }); // 滴水浪花环
    // 石钵旁的枯山水木耙（斜倚长木柄 + 耙头横梁 + 5 根木耙齿，1:1 复刻 garden.webp！）
    const rkX = sbX + 0.82, rkZ = sbZ + 0.65;
    addBox([rkX + 0.18, 1.28, rkZ - 0.18], [0.10, 2.55, 0.10], T.wood, { rot: [-0.14, 0, -0.22] }); // 长木耙柄
    addBox([rkX - 0.08, 0.18, rkZ], [1.18, 0.12, 0.16], T.darkWood); // 耙头横木
    for (const tx of [-0.46, -0.23, 0.0, 0.23, 0.46]) {
      addBox([rkX - 0.08 + tx, 0.08, rkZ], [0.07, 0.18, 0.09], T.wood); // 5 根木耙齿
    }
    addBox([gx(243), 0.62, gz(101)], [0.84, 1.15, 0.78],
      [T.wood, T.wood, T.darkWood, T.darkWood, T.tanuki, T.wood], { stretch: true }); // 可爱狸猫像
    // 多层出檐日式青瓦顶
    addBox([thX, 3.35, thZ + 0.15], [thW + 1.55, 0.36, thD + 1.85], T.teaRoof, { tag: 3 });
    addBox([thX, 3.85, thZ + 0.10], [thW + 0.45, 0.68, thD + 0.55], T.teaRoof, { tag: 3 });
    addBox([thX, 4.42, thZ + 0.05], [thW - 0.85, 0.56, thD - 0.95], T.teaRoof, { tag: 3 });
    addBox([thX, 4.86, thZ + 0.05], [thW - 0.45, 0.24, 0.46], T.metal); // 瓦脊

    /* 6. 后方薄雾远丘与京都隐隐松影（严格位于 Z ∈ [-15.0, -10.8]） */
    addSceneRidgeHill(-8.5, 2.5, -13.8, 5.0, 5.5, 2.5, T.mtnFar, 9, -11.0);
    addSceneRidgeHill(-1.5, 3.1, -13.6, 5.5, 5.5, 2.6, T.mtnMid, 10, -10.8);
    addSceneRidgeHill( 5.5, 2.6, -13.9, 5.0, 5.5, 2.5, T.mtnFar, 9, -11.2);
    for (const [px0, pz0, h] of [[-10.2,-12.2,2.2],[-4.8,-11.8,2.5],[0.4,-12.0,2.4],[3.6,-12.2,2.1]]) {
      addSceneCone(px0, 0.6, pz0, 0.68, 0.68, h, 5, T.pine, 2);
    }
  }

  /* ==================== 9. 按 2D 原画 1:1 搭建 26×26 自习室剖面箱庭 (STUDY) ==================== */
  function buildStudySceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], grassTop: [5,0], stone: [10,0],
      lantern: [14,0], metal: [15,0], leaf: [12,1], skyMid: [13,3], skyFar: [14,3],
      bikeTeal: [5,4], floorPlank: [1,6], bookshelf: [8,6], clockTall: [11,6],
      studyWall: [0,8], studyWainscot: [1,8], corkBoard: [2,8], studyDesk: [3,8],
      lampGreen: [4,8], fanTeal: [5,8], ventGrate: [6,8], openBook: [7,8],
      studyBlinds: [14,8], studySide: [15,8], plaster: [7,1], roof: [1,0],
      lhWhite: [10,5], interior: [8,0], flowerY: [5,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    const sx = px => ((px - 160) / 160) * 10.6;
    const sz = py => ((py - 144) / 36) * 12.6 - 2.2;

    /* 1. 26×26 室内木地板（Z ∈ [-8.6, +11.0]）+ 窗外真实 3D 校园街景与远楼（Z ∈ [-15.0, -8.6]） */
    addBox([0, -0.70, 1.20], [BOARD_SIZE, 1.40, 19.60],
      [T.studySide, T.studySide, T.floorPlank, T.darkWood, T.studySide, T.studySide]);
    addBox([0, -0.70, -11.80], [BOARD_SIZE, 1.40, 6.40],
      [T.studySide, T.studySide, T.grassTop, T.darkWood, T.studySide, T.studySide]);
    // 窗外校园绿树与教学楼/城市远景（透过右侧百叶大窗真实可见！）
    for (const [bx, bh, bw] of [[1.6, 5.2, 2.3], [4.6, 6.1, 2.6], [7.8, 5.6, 2.5], [10.6, 4.6, 2.2]]) {
      addBox([bx, bh * 0.5, -13.6], [bw, bh, 1.6], T.skyFar, { tag: 12 });
    }
    for (const [tx0, tz0] of [[2.2, -10.8], [5.4, -10.5], [8.8, -11.0]]) {
      addBox([tx0, 1.3, tz0], [0.42, 2.6, 0.42], T.darkWood);
      addBox([tx0, 3.1, tz0], [2.1, 1.8, 1.9], T.leaf);
    }

    /* 2. L 型剖面自习室墙面（后墙 Z = -8.6 绕开大窗 + 右侧剖面墙 X = +11.8） */
    const wallZ = -8.60, wallH = 8.40;
    // 窗洞位置：X ∈ [1.8, 10.2], Y ∈ [3.2, 6.8]
    addBox([-5.20, wallH * 0.5, wallZ], [14.00, wallH, 0.58], T.studyWall); // 窗左主墙
    addBox([ 6.00, 1.60, wallZ], [8.40, 3.20, 0.58], T.studyWall);         // 窗下墙
    addBox([ 6.00, 7.60, wallZ], [8.40, 1.60, 0.58], T.studyWall);         // 窗上墙
    addBox([11.00, wallH * 0.5, wallZ], [1.60, wallH, 0.58], T.studyWall); // 窗右柱墙
    addBox([11.80, wallH * 0.5, -2.50], [0.58, wallH, 12.60], T.studyWall);
    // 灰绿护墙板腰线 + 顶角线
    addBox([-0.20, 1.05, wallZ + 0.34], [24.0, 2.10, 0.12], T.studyWainscot);
    addBox([11.46, 1.05, -2.50], [0.12, 2.10, 12.4], T.studyWainscot);
    addBox([0, wallH + 0.14, wallZ], [24.2, 0.28, 0.78], T.plaster);
    addBox([11.80, wallH + 0.14, -2.50], [0.78, 0.28, 12.8], T.plaster);
    // 右侧木框百叶大窗
    addBox([6.00, 3.20, wallZ + 0.18], [8.80, 0.24, 0.76], T.wood);
    addBox([6.00, 6.82, wallZ + 0.12], [8.80, 0.24, 0.72], T.wood);
    addBox([1.82, 5.00, wallZ + 0.10], [0.22, 3.60, 0.68], T.wood);
    addBox([10.18, 5.00, wallZ + 0.10], [0.22, 3.60, 0.68], T.wood);
    addBox([6.00, 5.00, wallZ + 0.08], [0.18, 3.55, 0.20], T.wood);
    addBox([6.00, 6.40, wallZ + 0.24], [8.30, 0.76, 0.14], T.studyBlinds); // 卷起的木百叶

    /* 3. 墙面与地面核心元素（1:1 对齐 study.webp） */
    // 左高立体敞开式 4 层胡桃木大书架（真隔板 + 20 余册独立 3D 彩色藏书、横叠书本与档案木盒！）
    const sbX = -10.15, sbZ = wallZ + 0.88;
    addBox([sbX, 2.85, sbZ - 0.50], [2.36, 5.70, 0.14], T.darkWood); // 背板
    addBox([sbX - 1.12, 2.85, sbZ], [0.16, 5.70, 1.14], T.darkWood); // 左侧板
    addBox([sbX + 1.12, 2.85, sbZ], [0.16, 5.70, 1.14], T.darkWood); // 右侧板
    addBox([sbX, 5.76, sbZ + 0.05], [2.56, 0.24, 1.24], T.darkWood); // 顶冠檐
    addBox([sbX, 0.18, sbZ], [2.36, 0.36, 1.12], T.darkWood);        // 踢脚底座
    for (const sy of [1.45, 2.78, 4.12]) addBox([sbX, sy, sbZ], [2.18, 0.14, 1.04], T.wood);
    // 4 层饱满错落的 3D 藏书与档案盒
    for (const [ox, bh, bw, col] of [[-0.82,0.92,0.22,T.bikeTeal],[-0.56,0.98,0.22,T.roof],[-0.30,0.82,0.20,T.flowerY],[-0.06,0.96,0.22,T.metal],[0.20,0.84,0.20,T.roof]]) {
      addBox([sbX + ox, 4.19 + bh * 0.5, sbZ + 0.06], [bw, bh, 0.68], col);
    }
    addBox([sbX + 0.66, 4.30, sbZ + 0.06], [0.68, 0.18, 0.56], T.bikeTeal); // 顶层平叠书
    addBox([sbX + 0.66, 4.48, sbZ + 0.06], [0.60, 0.16, 0.52], T.plaster);
    for (const [ox, bh, col] of [[-0.82,0.88,T.metal],[-0.58,0.94,T.bikeTeal],[-0.34,0.78,T.wood],[-0.10,0.90,T.roof]]) {
      addBox([sbX + ox, 2.85 + bh * 0.5, sbZ + 0.06], [0.20, bh, 0.68], col);
    }
    addBox([sbX + 0.54, 3.24, sbZ + 0.06], [0.84, 0.68, 0.72], T.wood);     // 档案木盒
    addBox([sbX + 0.54, 3.24, sbZ + 0.44], [0.34, 0.14, 0.06], T.lhWhite);  // 标签牌
    for (const [ox, bh, col] of [[-0.82,0.92,T.roof],[-0.58,0.84,T.roof],[-0.34,0.74,T.bikeTeal],[-0.10,0.96,T.wood],[0.14,0.82,T.metal]]) {
      addBox([sbX + ox, 1.52 + bh * 0.5, sbZ + 0.06], [0.20, bh, 0.68], col);
    }
    addBox([sbX + 0.64, 1.64, sbZ + 0.06], [0.68, 0.18, 0.56], T.bikeTeal);
    addBox([sbX + 0.64, 1.82, sbZ + 0.06], [0.58, 0.16, 0.52], T.flowerY);
    for (const [ox, bh, col] of [[-0.76,0.86,T.bikeTeal],[-0.52,0.86,T.bikeTeal],[-0.20,0.92,T.plaster],[0.04,0.96,T.metal],[0.28,0.92,T.bikeTeal],[0.54,0.86,T.plaster]]) {
      addBox([sbX + ox, 0.36 + bh * 0.5, sbZ + 0.06], [0.22, bh, 0.68], col);
    }
    addBox([-9.40, 0.02, 2.80], [2.45, 0.04, 1.65], T.ventGrate, { stretch: true });
    // 软木公告栏（自习/借阅/安排）+ 真实走时与动态晃动钟摆的复古挂钟（part: 15/16/8！）
    addBox([-4.55, 5.15, wallZ + 0.42], [5.60, 2.95, 0.18],
      [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.corkBoard, T.darkWood], { stretch: true });
    const scX = -0.05, scZ = wallZ + 0.50;
    addBox([scX, 5.25, scZ], [1.48, 3.55, 0.42], T.darkWood);
    addBox([scX, 7.10, scZ + 0.04], [1.68, 0.22, 0.52], T.darkWood);
    addBox([scX, 3.40, scZ + 0.04], [1.62, 0.20, 0.50], T.darkWood);
    addBox([scX, 6.18, scZ + 0.22], [1.14, 1.14, 0.10], T.lhWhite);
    addBox([scX, 6.18, scZ + 0.28], [0.12, 0.12, 0.08], T.step);
    addBox([scX, 6.36, scZ + 0.29], [0.09, 0.36, 0.05], T.interior, { part: 15, pivot: [scX, 6.18, scZ + 0.29] });
    addBox([scX, 6.42, scZ + 0.31], [0.06, 0.48, 0.05], T.roof,     { part: 16, pivot: [scX, 6.18, scZ + 0.31] });
    addBox([scX, 4.52, scZ + 0.20], [0.94, 1.72, 0.06], T.interior);
    addBox([scX, 4.72, scZ + 0.26], [0.07, 1.15, 0.06], T.step, { part: 8, pivot: [scX, 5.30, scZ + 0.26] });
    addBox([scX, 4.08, scZ + 0.28], [0.34, 0.34, 0.08], T.step, { rot: [0, 0, 0.785], part: 8, pivot: [scX, 5.30, scZ + 0.28] });

    /* 4. 左右两张宽敞自习木书桌 + 椅 + 经典绿罩台灯 + 书本笔记 + 复古落地风扇 */
    function addStudyDesk(dx, dz) {
      addBox([dx, 1.56, dz], [6.40, 0.22, 2.40], T.studyDesk);
      for (const [ox, oz] of [[-2.85,-0.95],[2.85,-0.95],[-2.85,0.95],[2.85,0.95]]) {
        addBox([dx + ox, 0.78, dz + oz], [0.18, 1.56, 0.18], T.darkWood);
      }
      // 桌后木椅
      addBox([dx, 0.92, dz - 1.35], [1.45, 0.14, 1.15], T.wood);
      addBox([dx, 1.82, dz - 1.85], [1.45, 1.65, 0.14], T.wood);
      addBox([dx - 0.62, 0.46, dz - 1.35], [0.12, 0.92, 0.95], T.darkWood);
      addBox([dx + 0.62, 0.46, dz - 1.35], [0.12, 0.92, 0.95], T.darkWood);
    }
    const d1X = -3.70, d2X = 4.20, dZ = -3.40;
    addStudyDesk(d1X, dZ);
    addStudyDesk(d2X, dZ);
    // 左桌：摊开大书 + 标志性祖母绿银行家台灯（夜间暖光！）+ 桌下废纸篓
    addBox([d1X - 1.45, 1.74, dZ + 0.15], [1.75, 0.14, 1.25],
      [T.darkWood, T.darkWood, T.openBook, T.darkWood, T.darkWood, T.darkWood], { stretch: true });
    const lpX = d1X + 1.55, lpZ = dZ - 0.10;
    addBox([lpX, 1.76, lpZ], [0.85, 0.16, 0.75], T.step);
    addBox([lpX, 2.25, lpZ], [0.14, 0.86, 0.14], T.step);
    addBox([lpX, 2.66, lpZ], [1.45, 0.44, 0.86], T.lampGreen);
    addBox([lpX, 2.42, lpZ], [0.68, 0.22, 0.48], T.lantern, { tag: 5, stretch: true });
    addBox([d1X + 2.15, 0.52, dZ + 0.55], [0.76, 0.96, 0.76], T.metal);
    // 右桌：叠放书本 + 蓝灰马克杯 + 红色保温杯 + 笔记本与铅笔 + 桌下蓝书包
    addBox([d2X - 1.95, 1.82, dZ - 0.15], [1.35, 0.30, 0.95], T.bikeTeal);
    addBox([d2X - 1.85, 2.08, dZ - 0.15], [1.20, 0.22, 0.85], T.roof);
    addBox([d2X - 0.55, 1.86, dZ + 0.10], [0.44, 0.42, 0.44], T.bikeTeal);
    addBox([d2X + 0.45, 2.12, dZ - 0.12], [0.46, 0.86, 0.46], T.roof);
    addBox([d2X + 1.80, 1.74, dZ + 0.10], [1.55, 0.14, 1.15],
      [T.darkWood, T.darkWood, T.openBook, T.darkWood, T.darkWood, T.darkWood], { stretch: true });
    addBox([d2X + 0.35, 0.62, dZ + 0.35], [0.85, 1.05, 0.55], T.bikeTeal); // 书包
    // 最右复古青绿落地电风扇（网罩与电机左右平滑摇头 part: 17 + 内部 3 叶高速旋转且随头摇摆 part: 18！）
    const fnX = 9.90, fnZ = -2.60, fnPiv = [fnX, 2.85, fnZ];
    addBox([fnX, 0.12, fnZ], [1.32, 0.18, 1.22], T.fanTeal);
    addBox([fnX, 1.38, fnZ], [0.22, 2.38, 0.22], T.fanTeal);
    addBox([fnX, 1.55, fnZ + 0.13], [0.32, 0.44, 0.08], T.metal); // 档位开关盒
    // 摇头扇头（后电机壳 + 八角网罩外框 + 中心护盖，随 part: 17 绕 Y 轴左右平滑摇头！）
    addBox([fnX, 2.85, fnZ - 0.34], [0.68, 0.68, 0.64], T.metal,   { part: 17, pivot: fnPiv });
    addBox([fnX, 2.85, fnZ + 0.04], [1.62, 1.62, 0.28], T.fanTeal, { stretch: true, part: 17, pivot: fnPiv });
    addBox([fnX, 2.85, fnZ + 0.28], [0.34, 0.34, 0.14], T.fanTeal, { part: 17, pivot: fnPiv });
    // 扇叶转子（先绕 Z 轴旋转、再随扇头绕 Y 轴左右摇摆 part: 18！）
    for (let i = 0; i < 3; i++) {
      addBox([fnX, 2.85, fnZ + 0.20], [1.22, 0.24, 0.08], T.plaster,
        { rot: [0, 0, i * Math.PI / 3], part: 18, pivot: fnPiv });
    }
  }

  /* ==================== 10. 按 2D 原画 1:1 搭建 26×26 夏日荷塘 (POND) ==================== */
  function buildPondSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], roof: [1,0], ridge: [2,0], darkWood: [3,0], step: [4,0],
      grassTop: [5,0], grassSide: [6,0], stone: [10,0], lantern: [14,0], metal: [15,0],
      plaster: [7,1], win: [8,1], door: [9,1], leaf: [12,1], flowerP: [6,1], flowerY: [5,1],
      mtnFar: [8,2], mtnMid: [9,2], birdBlue: [8,4], pondWater: [8,7], lilyPad: [9,7],
      wheatGold: [8,8], willowLeaf: [9,8], pierPlank: [10,8], pondLotus: [11,8],
      waterWheel: [12,8], scarecrow: [13,8],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    const px = x => ((x - 160) / 160) * 11.2;
    const pz = y => ((y - 82) / 98) * 16.4 - 5.8;

    /* 1. 26×26 分区底座：前景木栈道 + 中央翡翠荷塘 + 远岸金黄麦田 */
    // 水塘主体（tag: 17 夏日水波微澜！）
    addBox([0, -0.78, 2.70], [BOARD_SIZE, 1.24, 16.60],
      [T.grassSide, T.grassSide, T.pondWater, T.darkWood, T.grassSide, T.grassSide], { tag: 17 });
    // 远岸金黄麦田高岸（Z ∈ [-15.0, -5.6]）
    addBox([0, -0.70, -10.30], [BOARD_SIZE, 1.40, 9.40],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    addBox([0, 0.36, -7.70], [BOARD_SIZE, 0.72, 3.90], T.wheatGold); // 丰茂金黄麦浪带
    // 左岸垂柳小土坡（Z ∈ [-1.5, +6.2], X ∈ [-13.0, -5.8]）
    addBox([-9.40, -0.58, 2.40], [7.20, 1.56, 7.60],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });

    /* 2. 前景滨水木栈道（Z ∈ [+5.6, +11.0], 顶面 y = +0.28）+ 中央跨塘木栈桥（2D x=181 → X=+1.47） */
    addBox([0, 0.14, 8.30], [BOARD_SIZE, 0.28, 5.40], T.pierPlank);
    const brX = px(181);
    addBox([brX, 0.16, 0.10], [3.60, 0.24, 11.60], T.pierPlank);
    // 栈道护栏柱 + 栈桥两侧扶手柱
    for (let x = -11.4; x <= 11.4; x += 2.8) {
      if (Math.abs(x - brX) < 2.2) continue;
      addBox([x, 0.68, 5.75], [0.22, 0.88, 0.22], T.darkWood);
    }
    addBox([-5.8, 0.92, 5.75], [12.4, 0.08, 0.08], T.step);
    addBox([ 8.0, 0.92, 5.75], [ 8.8, 0.08, 0.08], T.step);
    for (let z = -5.2; z <= 5.2; z += 2.6) {
      addBox([brX - 1.72, 0.68, z], [0.20, 0.86, 0.20], T.darkWood);
      addBox([brX + 1.72, 0.68, z], [0.20, 0.86, 0.20], T.darkWood);
    }
    addBox([brX - 1.72, 0.96, 0.0], [0.10, 0.10, 11.2], T.wood);
    addBox([brX + 1.72, 0.96, 0.0], [0.10, 0.10, 11.2], T.wood);

    // 栈道道具：左端油灯、小木凳、竹篮、钓鱼竿、木灯柱、晒茶簸箕
    addBox([px(22), 0.56, 7.20], [0.36, 0.52, 0.36], T.lantern, { tag: 5, stretch: true });
    addBox([px(40), 0.52, 7.60], [0.95, 0.48, 0.68], T.wood);
    addBox([px(60), 0.56, 7.50], [0.85, 0.58, 0.72], T.step);
    addBox([px(138), 1.05, 5.95], [0.08, 2.20, 0.08], T.step, { rot: [0.2, 0, 0.45] }); // 钓鱼竿
    const lnX = px(218);
    addBox([lnX, 1.15, 5.85], [0.24, 1.85, 0.24], T.darkWood);
    addBox([lnX, 2.15, 5.85], [0.68, 0.68, 0.68], T.lantern, { tag: 5, stretch: true });
    addBox([lnX, 2.58, 5.85], [0.92, 0.18, 0.92], T.darkWood);
    addBox([px(292), 0.36, 8.20], [1.65, 0.14, 1.05], T.step); // 晒茶簸箕

    /* 3. 左侧精致垂柳大树（斜倚沧桑老干 + 三叉伸展大枝 + 圆润不规则穹顶柳冠 + 22 条纤细轻盈飘垂柳丝 + 水边香蒲！） */
    const wlX = px(58), wlZ = 3.10;
    addBox([wlX - 0.65, 0.34, wlZ], [1.65, 0.56, 1.40], T.darkWood);
    addBox([wlX - 0.25, 1.55, wlZ], [0.88, 2.65, 0.85], T.darkWood, { rot: [0, 0, -0.24] });
    addBox([wlX + 0.35, 3.15, wlZ], [0.68, 2.25, 0.65], T.darkWood, { rot: [0, 0, -0.34] });
    // 三根斜伸树杈支撑宽阔柳冠
    addBox([wlX - 1.15, 3.85, wlZ + 0.15], [2.45, 0.36, 0.38], T.darkWood, { rot: [0, 0, -0.45] });
    addBox([wlX + 1.55, 4.10, wlZ - 0.10], [2.75, 0.36, 0.38], T.darkWood, { rot: [0, 0,  0.38] });
    addBox([wlX + 0.25, 4.45, wlZ + 0.95], [0.36, 0.36, 2.10], T.darkWood, { rot: [0.38, 0, 0] });
    // 10 簇蓬松不对称柳冠云团（彻底告别方盒子！）
    for (const [ox, oy, oz, sw, sh, sd] of [
      [ 0.35, 5.15,  0.00, 3.80, 1.10, 3.10], [-1.75, 4.85,  0.35, 2.60, 0.95, 2.40],
      [ 2.25, 4.95,  0.20, 2.85, 0.98, 2.55], [ 0.45, 6.05, -0.15, 3.10, 0.88, 2.50],
      [-0.85, 5.80,  0.45, 2.25, 0.82, 2.05], [ 1.65, 5.75, -0.30, 2.35, 0.82, 2.05],
      [ 0.15, 6.68,  0.00, 1.95, 0.62, 1.65], [-2.55, 4.45, -0.55, 1.85, 0.78, 1.75],
      [ 2.85, 4.50, -0.50, 1.95, 0.78, 1.80], [ 0.30, 4.70,  1.55, 2.50, 0.80, 1.45],
    ]) addBox([wlX + ox, oy, wlZ + oz], [sw, sh, sd], T.willowLeaf, { tag: 2 });
    // 22 条纤细长短错落的垂柳细丝帘（仅 0.15~0.18 宽，自然垂拂水面！）
    const willowStrands = [
      [-3.1, 0.5, 2.6], [-2.7, 1.2, 3.2], [-2.1, 1.7, 3.5], [-1.4, 2.0, 3.3], [-0.6, 2.1, 3.6],
      [ 0.2, 2.2, 3.4], [ 1.0, 2.1, 3.7], [ 1.8, 1.9, 3.5], [ 2.5, 1.5, 3.2], [ 3.1, 0.8, 2.8],
      [ 3.4,-0.1, 2.9], [ 3.1,-1.0, 2.7], [ 2.4,-1.6, 3.0], [ 1.4,-1.9, 2.8], [ 0.3,-2.0, 2.9],
      [-0.8,-1.9, 2.7], [-1.8,-1.6, 2.8], [-2.7,-1.0, 2.6], [-3.2,-0.2, 2.5],
      [-1.0, 1.1, 3.0], [ 1.2, 1.0, 3.1], [ 2.2, 0.2, 2.9],
    ];
    for (const [ox, oz, h] of willowStrands) {
      const topY = 4.60 - Math.hypot(ox, oz) * 0.12;
      addBox([wlX + ox, topY - h * 0.5, wlZ + oz], [0.16, h, 0.16],
        T.willowLeaf, { part: 8, pivot: [wlX + ox, topY, wlZ + oz], tag: 2 });
    }
    // 柳树树干上的 2 只夏蝉（知了：深棕蝉身 + 浅米折翼，紧贴柳树干前侧微颤鸣叫 part: 9，1:1 复刻 pond.webp！）
    for (const [cx0, cy0] of [[wlX - 0.16, 2.05], [wlX - 0.56, 1.12]]) {
      const cp = [cx0, cy0, wlZ + 0.46];
      addBox([cx0, cy0, wlZ + 0.46], [0.24, 0.34, 0.18], T.darkWood, { rot: [0, 0, -0.22], part: 9, pivot: cp });
      addBox([cx0 + 0.08, cy0 - 0.04, wlZ + 0.52], [0.16, 0.30, 0.08], T.plaster, { rot: [0, 0, -0.10], part: 9, pivot: cp });
      addBox([cx0 - 0.08, cy0 - 0.04, wlZ + 0.52], [0.16, 0.30, 0.08], T.plaster, { rot: [0, 0, -0.34], part: 9, pivot: cp });
    }
    // 柳树水畔几株香蒲芦苇
    for (const [cx0, cz0] of [[-4.8, 3.8], [-4.3, 4.2], [-3.6, 3.9]]) {
      addBox([cx0, 0.65, cz0], [0.10, 1.30, 0.10], T.leaf);
      addBox([cx0, 1.15, cz0], [0.18, 0.36, 0.18], T.darkWood);
    }

    /* 4. 荷塘立体多层粉荷、翠绿荷叶、小青蛙、小木船与引水灌溉稻田的连续旋转大木水车！ */
    function addPondLotus(lx, lz, bud = false) {
      addBox([lx, 0.20, lz], [0.07, 0.52, 0.07], T.leaf);
      if (bud) {
        addBox([lx, 0.52, lz], [0.22, 0.34, 0.22], T.flowerP);
        addBox([lx, 0.72, lz], [0.12, 0.14, 0.12], T.flowerP);
        return;
      }
      const y0 = 0.48;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addBox([lx + Math.cos(a) * 0.22, y0, lz + Math.sin(a) * 0.22], [0.28, 0.10, 0.17], T.flowerP, { rot: [0, -a, -0.32] });
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        addBox([lx + Math.cos(a) * 0.13, y0 + 0.09, lz + Math.sin(a) * 0.13], [0.18, 0.16, 0.13], T.flowerP, { rot: [0, -a, -0.68] });
      }
      addBox([lx, y0 + 0.14, lz], [0.16, 0.14, 0.16], T.flowerY); // 金黄莲蓬花蕊
    }
    for (const [lx, lz, mode] of [
      [-4.2, 1.4, 1], [-2.8, 3.4, 0], [-1.4, -0.8, 1], [-1.8, 2.8, 2],
      [4.2, 2.2, 1], [5.4, -0.6, 2], [6.6, 2.8, 0], [9.8, 2.4, 1],
    ]) {
      addBox([lx, -0.08, lz], [1.08, 0.08, 0.98], T.lilyPad, { stretch: true });
      if (mode === 1) addPondLotus(lx, lz, false);
      else if (mode === 2) addPondLotus(lx, lz, true);
    }
    addBox([-1.1, 0.08, -0.4], [0.30, 0.24, 0.30], T.leaf, { part: 9, pivot: [-1.1, -0.05, -0.4] });
    addBox([5.6, 0.08, 0.8], [0.30, 0.24, 0.30], T.leaf, { part: 9, pivot: [5.6, -0.05, 0.8] });
    // 停泊的小木船 + 连续旋转大木水车（part: 11）+ 高架木引水渠一直通向后方金色稻田！
    const btX = px(262), btZ = 3.80;
    addBox([btX, 0.06, btZ], [2.85, 0.38, 1.05], T.wood, { part: 2, pivot: [btX, 0.0, btZ] });
    const whX = px(274), whZ = 0.60;
    addBox([whX - 1.15, 0.65, whZ], [0.22, 1.70, 0.22], T.darkWood, { rot: [0, 0, -0.24] });
    addBox([whX + 1.15, 0.65, whZ], [0.22, 1.70, 0.22], T.darkWood, { rot: [0, 0,  0.24] });
    addBox([whX, 2.15, whZ], [0.38, 0.38, 1.35], T.darkWood);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      addBox([whX, 2.15, whZ], [3.55, 0.20, 0.58], T.waterWheel, { rot: [0, 0, a], part: 11, pivot: [whX, 2.15, whZ] });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addBox([whX + Math.cos(a) * 1.72, 2.15 + Math.sin(a) * 1.72, whZ], [0.26, 0.62, 0.64],
        T.waterWheel, { rot: [0, 0, a], part: 11, pivot: [whX, 2.15, whZ] });
    }
    // 高架木引水渠（从水车顶接水槽一路向后延伸至 Z=-6.4 的金黄稻田，带支撑木架、渠道流水 tag: 18 与稻田出水口！）
    const chX = whX + 0.55;
    addBox([chX, 3.65, whZ], [1.10, 0.28, 0.95], T.wood); // 水车顶接水木斗
    addBox([chX, 2.55, -2.90], [0.58, 0.16, 7.20], T.wood, { rot: [-0.30, 0, 0] });       // 引水渠底板（向稻田缓倾）
    addBox([chX - 0.26, 2.68, -2.90], [0.10, 0.26, 7.20], T.darkWood, { rot: [-0.30, 0, 0] }); // 渠左帮
    addBox([chX + 0.26, 2.68, -2.90], [0.10, 0.26, 7.20], T.darkWood, { rot: [-0.30, 0, 0] }); // 渠右帮
    addBox([chX, 2.66, -2.90], [0.40, 0.08, 7.10], T.pondWater, { rot: [-0.30, 0, 0], tag: 18 }); // 渠内流动清泉！
    for (const [tz, th] of [[-0.8, 3.15], [-3.2, 2.40], [-5.4, 1.70]]) {
      addBox([chX - 0.24, th * 0.5, tz], [0.14, th, 0.14], T.darkWood); // 引水渠支撑木架
      addBox([chX + 0.24, th * 0.5, tz], [0.14, th, 0.14], T.darkWood);
      addBox([chX, th - 0.18, tz], [0.64, 0.12, 0.16], T.darkWood);
    }
    addBox([chX, 0.88, -6.25], [0.24, 1.15, 0.24], T.pondWater, { tag: 18 }); // 注入稻田的水柱
    addBox([chX, 0.74, -6.30], [1.35, 0.08, 1.05], T.pondWater, { tag: 17 }); // 稻田进水涟漪水洼

    /* 5. 麦田远岸：红顶白墙小屋 + 稻草人 + 青翠夏日远山 */
    const fhX = px(216), fhZ = -10.20;
    addBox([fhX, 1.10, fhZ], [3.10, 1.85, 2.30], T.plaster);
    addBox([fhX, 2.25, fhZ], [3.55, 0.58, 2.65], T.roof, { tag: 3 });
    addBox([fhX, 2.62, fhZ], [2.65, 0.42, 1.85], T.roof, { tag: 3 });
    addBox([fhX, 0.72, fhZ + 1.18], [0.58, 0.92, 0.10], T.door, { stretch: true });
    addBox([fhX - 0.85, 1.15, fhZ + 1.18], [0.52, 0.52, 0.10], T.win, { stretch: true, tag: 4 });
    addBox([fhX + 0.85, 1.15, fhZ + 1.18], [0.52, 0.52, 0.10], T.win, { stretch: true, tag: 4 });
    // 田边稻草人（2D x=276, y=85）
    const scX = px(276), scZ = -8.10;
    addBox([scX, 1.05, scZ], [0.16, 2.10, 0.16], T.darkWood);
    addBox([scX, 1.48, scZ], [1.95, 0.16, 0.16], T.darkWood);
    addBox([scX, 1.55, scZ], [0.78, 0.92, 0.48], [T.wood, T.wood, T.wood, T.wood, T.scarecrow, T.wood], { stretch: true });
    addBox([scX, 2.28, scZ], [1.18, 0.24, 1.12], T.wheatGold); // 草帽
    addBox([scX + 0.82, 1.72, scZ], [0.34, 0.28, 0.30], T.birdBlue, { part: 9, pivot: [scX + 0.82, 1.58, scZ], stretch: true });
    // 远山
    addSceneRidgeHill(-8.5, 4.2, -13.8, 5.5, 5.5, 2.6, T.mtnMid, 10, -10.8);
    addSceneRidgeHill(-1.0, 4.6, -13.7, 5.5, 5.5, 2.7, T.mtnMid, 10, -10.8);
    addSceneRidgeHill( 8.0, 4.0, -13.8, 5.5, 5.5, 2.6, T.mtnFar, 9, -11.0);
  }

  /* ==================== 11. 按 2D 原画 1:1 搭建 26×26 列车车厢剖面箱庭 (TRAIN) ==================== */
  function buildTrainSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      wood: [0,0], roof: [1,0], darkWood: [3,0], step: [4,0], grassTop: [5,0],
      lantern: [14,0], metal: [15,0], plaster: [7,1], leaf: [12,1], mtnFar: [8,2], mtnMid: [9,2],
      bikeTeal: [5,4], clock: [4,4], plinthSide: [2,3], lhWhite: [10,5],
      trainWall: [0,9], trainFloor: [1,9], trainSeat: [2,9], vendingFront: [3,9],
      trainDoor: [4,9], suitcaseRed: [5,9], trainLight: [6,9], routeMap: [7,9], interior: [8,0],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });

    /* 1. 26×26 分区底座：车厢室内过道地板（Z ∈ [-8.2, +11.0]）+ 窗外真实 3D 田野山丘风光（Z ∈ [-15.0, -8.2]） */
    addBox([0, -0.70, 1.40], [BOARD_SIZE, 1.40, 19.20],
      [T.plinthSide, T.plinthSide, T.trainFloor, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.72, -11.60], [BOARD_SIZE, 1.36, 6.80],
      [T.plinthSide, T.plinthSide, T.grassTop, T.darkWood, T.plinthSide, T.plinthSide]);
    // 窗外立体田园风光（与 2D 一致：列车开动时窗外青山慢速视差、林木/电线杆/红顶村舍持续无缝飞驰滚动！）
    addSceneRidgeHill(-7.5, 4.4, -14.0, 5.5, 5.5, 2.2, T.mtnFar, 9, -11.8);
    addSceneRidgeHill( 0.5, 5.1, -14.1, 6.0, 6.0, 2.2, T.mtnFar, 9, -11.8);
    addSceneRidgeHill( 8.2, 4.2, -13.9, 5.5, 5.5, 2.2, T.mtnMid, 10, -11.8);
    // 中景飞驰绿树与灌木（part: 19 无缝循环滚动 + tag: 19 精准裁切在箱庭边缘内！）
    for (const [tx0, tz0, s] of [
      [-10.8,-10.9,0.95],[-7.4,-11.4,0.85],[-4.4,-10.8,1.10],[-0.8,-10.6,0.95],
      [  2.8,-11.2,1.05],[ 6.8,-10.8,0.92],[10.4,-11.3,1.00],
    ]) {
      const piv = [tx0, 0, tz0];
      addBox([tx0, 1.15 * s, tz0], [0.34 * s, 2.30 * s, 0.34 * s], T.darkWood, { part: 19, pivot: piv, tag: 19 });
      addBox([tx0, 2.55 * s, tz0], [1.75 * s, 1.35 * s, 1.65 * s], T.leaf, { part: 19, pivot: piv, tag: 19 });
      addBox([tx0 + 0.35 * s, 3.15 * s, tz0 - 0.1], [1.25 * s, 0.95 * s, 1.20 * s], T.leaf, { part: 19, pivot: piv, tag: 19 });
    }
    // 标志性飞驰木质电线杆（3 根等距排布随列车开动疾驰掠过 + 窗外通长高压电线）
    for (const px of [-9.20, -0.60, 8.00]) {
      const piv = [px, 0, -10.05];
      addBox([px, 3.15, -10.05], [0.22, 6.30, 0.22], T.darkWood, { part: 19, pivot: piv, tag: 19 });
      addBox([px, 5.45, -10.05], [1.55, 0.14, 0.14], T.darkWood, { part: 19, pivot: piv, tag: 19 });
      addBox([px, 4.95, -10.05], [1.25, 0.12, 0.12], T.darkWood, { part: 19, pivot: piv, tag: 19 });
    }
    addBox([0.0, 5.38, -10.05], [25.6, 0.05, 0.05], T.metal);
    addBox([0.0, 4.90, -10.05], [25.6, 0.05, 0.05], T.metal);
    // 远处掠过的两栋小红顶田园村舍（part: 19 随车滚动！）
    for (const [hx, hz, hw] of [[5.20, -11.65, 2.40], [-6.20, -11.85, 2.10]]) {
      const piv = [hx, 0, hz];
      addBox([hx, 1.05, hz], [hw, 1.45, 1.65], T.plaster, { part: 19, pivot: piv, tag: 19 });
      addBox([hx, 2.02, hz], [hw + 0.36, 0.56, 1.92], T.roof, { part: 19, pivot: piv, tag: 19 });
      addBox([hx, 2.42, hz], [hw * 0.72, 0.36, 1.35], T.roof, { part: 19, pivot: piv, tag: 19 });
    }

    /* 2. L 型剖面列车车厢壁（三扇宽景大车窗 + 右侧车厢端门剖面壁） */
    const wallZ = -8.20, wallH = 8.40;
    addBox([0, 1.60, wallZ], [24.2, 3.20, 0.56], T.trainWall);
    addBox([0, 7.50, wallZ], [24.2, 1.80, 0.56], T.trainWall);
    addBox([-11.30, 4.90, wallZ], [1.80, 3.40, 0.56], T.trainWall);
    addBox([-3.90,  4.90, wallZ], [1.00, 3.40, 0.56], T.trainWall);
    addBox([ 2.70,  4.90, wallZ], [1.00, 3.40, 0.56], T.trainWall);
    addBox([ 9.55,  4.90, wallZ], [5.10, 3.40, 0.56], T.trainWall);
    addBox([11.80, wallH * 0.5, -2.10], [0.58, wallH, 12.60], T.trainWall);
    // 右侧车厢滑动端门 + 门轨 + 上方暖黄 LED 到站显示屏
    addBox([11.42, 3.20, -4.60], [0.22, 6.20, 3.40],
      [T.trainDoor, T.trainDoor, T.metal, T.metal, T.metal, T.metal], { stretch: true });
    addBox([11.36, 6.45, -4.60], [0.28, 0.24, 3.70], T.metal);
    addBox([11.34, 7.15, -4.60], [0.24, 0.72, 2.80], T.darkWood);
    addBox([11.20, 7.15, -4.60], [0.10, 0.42, 2.40], T.lantern, { tag: 5, stretch: true });
    // 三扇车窗木窗台、上方卷帘窗帘、镀铬扶手横杆与 6 只摇摆吊环！
    addBox([-1.40, 6.85, wallZ + 1.05], [21.0, 0.10, 0.10], T.metal); // 吊环横杆
    for (const [wx0, wx1] of [[-10.4,-4.4],[-3.4,2.2],[3.2,7.0]]) {
      const mx = (wx0 + wx1) * 0.5, mw = wx1 - wx0;
      addBox([mx, 3.22, wallZ + 0.18], [mw + 0.28, 0.18, 0.72], T.wood);
      addBox([mx, 6.62, wallZ + 0.14], [mw + 0.28, 0.18, 0.64], T.metal);
      addBox([mx, 6.32, wallZ + 0.04], [mw - 0.10, 0.42, 0.10], T.lhWhite); // 半拉窗帘
      addBox([wx0, 4.90, wallZ + 0.14], [0.16, 3.45, 0.64], T.metal);
      addBox([wx1, 4.90, wallZ + 0.14], [0.16, 3.45, 0.64], T.metal);
    }
    // 6 只随列车行进晃动的吊环拉手（皮带 + 环体）
    for (const hx of [-9.0, -5.8, -2.0, 0.8, 4.2, 6.0]) {
      addBox([hx, 6.28, wallZ + 1.05], [0.08, 1.10, 0.08], T.darkWood, { part: 8, pivot: [hx, 6.85, wallZ + 1.05] });
      addBox([hx, 5.66, wallZ + 1.05], [0.38, 0.10, 0.10], T.bikeTeal, { part: 8, pivot: [hx, 6.85, wallZ + 1.05] });
      addBox([hx - 0.16, 5.48, wallZ + 1.05], [0.08, 0.34, 0.10], T.bikeTeal, { part: 8, pivot: [hx, 6.85, wallZ + 1.05] });
      addBox([hx + 0.16, 5.48, wallZ + 1.05], [0.08, 0.34, 0.10], T.bikeTeal, { part: 8, pivot: [hx, 6.85, wallZ + 1.05] });
      addBox([hx, 5.32, wallZ + 1.05], [0.38, 0.10, 0.10], T.lhWhite,  { part: 8, pivot: [hx, 6.85, wallZ + 1.05] });
    }
    // 车窗台上的温热纸咖啡杯
    addBox([-1.15, 3.52, wallZ + 0.32], [0.28, 0.38, 0.28], T.lhWhite);
    addBox([-1.15, 3.74, wallZ + 0.32], [0.32, 0.07, 0.32], T.darkWood);
    // 三根顶天立地镀铬竖扶手柱
    for (const gx of [-7.35, -0.50, 6.35]) {
      addBox([gx, 4.15, wallZ + 2.15], [0.12, 8.20, 0.12], T.metal);
    }
    // 顶部双排车厢照明灯带 + 行李架支架 + 复古行李箱（含皮带扣与提手）
    addBox([-4.80, 8.15, wallZ + 1.15], [7.20, 0.26, 0.46], T.trainLight, { tag: 5, stretch: true });
    addBox([ 4.40, 8.15, wallZ + 1.15], [7.20, 0.26, 0.46], T.trainLight, { tag: 5, stretch: true });
    addBox([-1.00, 6.95, wallZ + 0.92], [21.6, 0.12, 1.35], T.metal);
    for (const bx of [-10.6, -5.8, -0.8, 4.2, 9.2]) {
      addBox([bx, 6.95, wallZ + 0.92], [0.12, 0.24, 1.38], T.metal);
    }
    addBox([-8.40, 7.62, wallZ + 0.92], [2.45, 1.20, 1.05], T.suitcaseRed, { stretch: true });
    addBox([-8.40, 8.28, wallZ + 0.92], [0.58, 0.14, 0.14], T.darkWood);
    addBox([-4.20, 7.50, wallZ + 0.92], [1.55, 0.96, 0.92], T.bikeTeal);
    addBox([-4.20, 7.50, wallZ + 1.40], [0.18, 0.94, 0.08], T.step);
    addBox([ 3.80, 7.56, wallZ + 0.92], [2.55, 1.05, 0.98], T.plaster);
    addBox([ 3.25, 7.56, wallZ + 1.42], [0.16, 1.04, 0.08], T.darkWood);
    addBox([ 4.35, 7.56, wallZ + 1.42], [0.16, 1.04, 0.08], T.darkWood);
    // 车厢实时走时挂钟（part: 15/16）+ 路线图 + 红皮复古饮料贩卖机
    addBox([2.70, 5.45, wallZ + 0.36], [0.84, 0.84, 0.16], T.metal);
    addBox([2.70, 5.45, wallZ + 0.44], [0.68, 0.68, 0.06], T.lhWhite);
    addBox([2.70, 5.56, wallZ + 0.49], [0.06, 0.24, 0.04], T.interior, { part: 15, pivot: [2.70, 5.45, wallZ + 0.49] });
    addBox([2.70, 5.60, wallZ + 0.51], [0.04, 0.32, 0.04], T.roof,     { part: 16, pivot: [2.70, 5.45, wallZ + 0.51] });
    addBox([8.95, 5.40, wallZ + 0.36], [2.20, 1.75, 0.12],
      [T.metal, T.metal, T.metal, T.metal, T.routeMap, T.metal], { stretch: true });
    addBox([8.95, 0.18, wallZ + 1.05], [2.52, 0.36, 1.50], T.metal);
    addBox([8.95, 2.35, wallZ + 1.05], [2.45, 4.15, 1.45],
      [T.roof, T.roof, T.roof, T.roof, T.vendingFront, T.roof], { stretch: true, tag: 14 });
    addBox([8.95, 0.72, wallZ + 1.80], [1.75, 0.46, 0.08], T.darkWood);

    /* 3. 五座复古青蓝丝绒长排座椅（带斜倚靠背、底座踢脚板、白色头枕巾与金属弧形扶手） */
    for (const sx0 of [-8.80, -5.80, -2.00, 1.00, 4.90]) {
      addBox([sx0, 0.24, wallZ + 1.15], [2.35, 0.48, 1.55], T.metal); // 座椅底座踢脚
      addBox([sx0, 0.76, wallZ + 1.28], [2.55, 0.56, 1.82], T.trainSeat);
      addBox([sx0, 1.94, wallZ + 0.62], [2.45, 1.88, 0.44], T.trainSeat, { rot: [-0.12, 0, 0] });
      addBox([sx0, 2.74, wallZ + 0.82], [1.85, 0.56, 0.22], T.lhWhite, { rot: [-0.12, 0, 0] });
      addBox([sx0 - 1.24, 1.22, wallZ + 1.25], [0.14, 0.46, 1.45], T.metal);
      addBox([sx0 + 1.24, 1.22, wallZ + 1.25], [0.14, 0.46, 1.45], T.metal);
    }
    // 座位旁旅行手提袋 + 过道防滑金属导轨
    addBox([-10.55, 0.52, wallZ + 2.60], [0.85, 0.96, 0.52], T.suitcaseRed, { rot: [0, 0.25, 0], stretch: true });
    addBox([-0.60, 0.02, 2.60], [22.0, 0.04, 0.22], T.metal);
    addBox([-0.60, 0.02, 7.40], [22.0, 0.04, 0.22], T.metal);
  }

  /* ==================== 12. 按 2D 原画 1:1 搭建 26×26 星际空间站轨道箱庭 (SPACE) ==================== */
  function buildSpaceSceneCuboids() {
    cuboids = [];
    customTris = [];
    const T = {
      metal: [15,0], lantern: [14,0], step: [4,0], lhWhite: [10,5], roof: [1,0],
      spaceWall: [8,9], spaceFloor: [9,9], spaceConsole: [10,9], spaceWindow: [11,9],
      earthSurface: [12,9], moonSurface: [13,9], spaceTank: [14,9], spacePlinth: [15,9],
      trainLight: [6,9], darkWood: [3,0],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });

    /* 1. 26×26 空间站轨道甲板底座（舱内 Z ∈ [-8.0, +11.0]，舱外深空完全开放悬浮着真球体地球与月球！） */
    addBox([0, -0.70, 1.50], [BOARD_SIZE, 1.40, 19.00],
      [T.spacePlinth, T.spacePlinth, T.spaceFloor, T.metal, T.spacePlinth, T.spacePlinth]);
    for (let x = -5.4; x <= 5.4; x += 1.5) addBox([x, 0.03, 9.40], [0.75, 0.04, 0.24], T.step);
    // 地板通道防滑钢格栅线条
    for (const gx of [-3.2, 3.2]) addBox([gx, 0.02, 0.80], [0.22, 0.04, 15.6], T.metal);

    /* 2. 舱外深空：高精细像素风自转 3D 蔚蓝地球（tag: 20 大陆/云层/极冠/青色大气辉光！）+ 人造卫星 + 高精细环形山月球（tag: 21） */
    const eX = -0.85, eY = 3.65, eZ = -11.35;
    addSceneSphere(eX, eY, eZ, 2.24, 2.24, 2.24, 16, 24, T.earthSurface, 20, 2, [eX, eY, eZ], false);
    const satX = eX - 2.75, satY = eY + 1.65, satZ = eZ + 1.45;
    addBox([satX, satY, satZ], [0.46, 0.42, 0.42], T.lhWhite, { part: 2, pivot: [satX, satY, satZ] });
    addBox([satX, satY + 0.34, satZ], [0.10, 0.34, 0.10], T.step, { part: 2, pivot: [satX, satY, satZ] });
    addBox([satX, satY + 0.54, satZ], [0.36, 0.10, 0.36], T.step, { part: 2, pivot: [satX, satY, satZ] });
    addBox([satX - 0.70, satY, satZ], [0.80, 0.34, 0.08], T.spaceConsole, { tag: 15, part: 2, pivot: [satX, satY, satZ] });
    addBox([satX + 0.70, satY, satZ], [0.80, 0.34, 0.08], T.spaceConsole, { tag: 15, part: 2, pivot: [satX, satY, satZ] });
    const mX = 7.45, mY = 4.40, mZ = -10.95;
    addSceneSphere(mX, mY, mZ, 1.08, 1.08, 1.08, 12, 18, T.moonSurface, 21, 2, [mX, mY, mZ], false);

    /* 3. L 型剖面太空舱装甲舱壁（八角倒角主观测舷窗 + 右侧八角月球窗 + 右侧装甲气闸门壁） */
    const wallZ = -8.00, wallH = 8.80;
    addBox([-9.30, wallH * 0.5, wallZ], [5.40, wallH, 0.68], T.spaceWall);
    addBox([-2.00, 0.90, wallZ], [9.20, 1.80, 0.68], T.spaceWall);
    addBox([-2.00, 8.00, wallZ], [9.20, 1.60, 0.68], T.spaceWall);
    addBox([ 3.40, wallH * 0.5, wallZ], [1.60, wallH, 0.68], T.spaceWall);
    addBox([ 6.20, 1.60, wallZ], [4.00, 3.20, 0.68], T.spaceWall);
    addBox([ 6.20, 7.80, wallZ], [4.00, 2.00, 0.68], T.spaceWall);
    addBox([10.10, wallH * 0.5, wallZ], [3.80, wallH, 0.68], T.spaceWall);
    addBox([11.80, wallH * 0.5, -1.80], [0.64, wallH, 12.80], T.spaceWall);
    // 装甲气闸舱门 + 状态指示灯
    addBox([11.35, 3.20, -3.60], [0.24, 5.60, 3.40], T.metal);
    addBox([11.20, 3.20, -3.60], [0.14, 4.90, 2.75], T.spaceWall);
    addBox([11.12, 3.65, -3.60], [0.12, 0.72, 1.25], T.spaceConsole, { tag: 15, stretch: true });
    addBox([11.18, 6.25, -3.60], [0.16, 0.24, 0.85], T.lantern, { tag: 5, stretch: true });
    // 双舷窗重型八角倒角金属舷框（四边 + 四角 45° 斜切角铁！）
    for (const [wx0, wx1, wy0, wy1, ch] of [[-6.6, 2.6, 1.8, 7.2, 0.82], [4.2, 8.2, 3.2, 6.8, 0.56]]) {
      const mx = (wx0 + wx1) * 0.5, mw = wx1 - wx0, my = (wy0 + wy1) * 0.5, mh = wy1 - wy0;
      addBox([mx, wy0, wallZ + 0.14], [mw + 0.55, 0.34, 0.92], T.metal);
      addBox([mx, wy1, wallZ + 0.14], [mw + 0.55, 0.34, 0.92], T.metal);
      addBox([wx0, my, wallZ + 0.14], [0.34, mh + 0.55, 0.92], T.metal);
      addBox([wx1, my, wallZ + 0.14], [0.34, mh + 0.55, 0.92], T.metal);
      for (const [cx0, cy0, rz] of [
        [wx0 + ch * 0.42, wy0 + ch * 0.42, -0.785],
        [wx1 - ch * 0.42, wy0 + ch * 0.42,  0.785],
        [wx0 + ch * 0.42, wy1 - ch * 0.42,  0.785],
        [wx1 - ch * 0.42, wy1 - ch * 0.42, -0.785],
      ]) {
        addBox([cx0, cy0, wallZ + 0.14], [ch * 1.35, 0.28, 0.94], T.metal, { rot: [0, 0, rz] });
      }
    }
    for (const lx of [-7.5, -1.8, 4.2, 9.2]) {
      addBox([lx, wallH - 0.12, wallZ + 0.65], [3.20, 0.16, 0.28], T.spaceConsole, { tag: 15, stretch: true });
    }

    /* 4. 空间站特色设备（双管气压氧罐、全息通讯台、双节机械臂、太空咖啡机与双凳、双侧全息控制台） */
    addBox([-9.60, 4.10, wallZ + 0.85], [1.95, 4.10, 1.25],
      [T.metal, T.metal, T.metal, T.metal, T.spaceTank, T.metal], { stretch: true });
    addBox([-10.75, 4.20, wallZ + 0.72], [0.22, 4.80, 0.22], T.step); // 输氧管
    addBox([-8.45,  4.20, wallZ + 0.72], [0.22, 4.80, 0.22], T.metal);
    addBox([-9.60, 6.45, wallZ + 0.85], [1.40, 0.42, 0.42], T.metal);
    addBox([4.60, 2.15, wallZ + 0.72], [3.25, 1.55, 0.72],
      [T.spaceWall, T.spaceWall, T.spaceWall, T.spaceWall, T.spaceConsole, T.spaceWall], { stretch: true, tag: 15 });
    // 双节 Articulated 机械臂（带关节与发光感应钳）
    addBox([10.35, 8.15, wallZ + 0.95], [0.76, 0.56, 0.76], T.metal);
    addBox([9.80, 7.20, wallZ + 0.95], [0.28, 2.10, 0.28], T.metal, { rot: [0, 0, 0.45], part: 8, pivot: [10.35, 8.10, wallZ + 0.95] });
    addBox([9.20, 6.05, wallZ + 0.95], [0.22, 1.35, 0.22], T.step,  { rot: [0, 0, -0.30], part: 8, pivot: [10.35, 8.10, wallZ + 0.95] });
    addBox([9.05, 5.38, wallZ + 0.95], [0.44, 0.26, 0.24], T.spaceConsole, { tag: 15, part: 8, pivot: [10.35, 8.10, wallZ + 0.95] });
    // 中央太空咖啡吧台 + 太空咖啡机 + 咖啡杯 + 左右宇航员圆凳
    addBox([0.0, 1.35, 3.60], [5.80, 0.22, 1.20], T.metal);
    for (const bx of [-2.4, 2.4]) addBox([bx, 0.68, 3.60], [0.34, 1.32, 0.85], T.spaceWall);
    addBox([0.0, 2.22, 3.60], [1.75, 1.55, 1.25], T.spaceWall);
    addBox([0.0, 2.12, 4.24], [0.85, 0.76, 0.10], T.lantern, { tag: 5, stretch: true });
    addBox([1.45, 1.65, 3.65], [0.34, 0.38, 0.34], T.lhWhite); // 太空保温杯
    for (const sx of [-1.85, 1.85]) {
      addBox([sx, 0.42, 4.85], [0.22, 0.82, 0.22], T.metal);
      addBox([sx, 0.86, 4.85], [0.92, 0.18, 0.92], T.spaceWall);
    }
    // 左右双全息主控制台（含倾斜按键键盘面与发光全息屏）
    for (const cx0 of [-7.40, 7.40]) {
      addBox([cx0, 0.95, 6.80], [6.40, 1.90, 2.40], T.spaceWall);
      addBox([cx0, 1.98, 6.50], [6.10, 0.24, 1.95], T.spaceConsole, { rot: [0.34, 0, 0], tag: 15, stretch: true });
      addBox([cx0, 1.10, 8.04], [5.80, 1.15, 0.14], T.spaceConsole, { tag: 15, stretch: true });
      addBox([cx0, 0.16, 8.04], [6.20, 0.22, 0.18], T.step); // 警示黄边条
    }
  }

  /* ==================== 13. 云海飞艇 (AIRSHIP) ==================== */
  function buildAirshipSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], lantern: [14,0], metal: [15,0],
      win: [8,1], fire: [15,1], smoke: [4,2], birdBlue: [8,4], bikeTeal: [5,4],
      cafeRoof: [10,3], mtnFar: [8,2], lhWhite: [10,5], roof: [1,0], interior: [8,0], flowerY: [5,1],
      balloonStripe: [0,10], cloudSea: [1,10], floorPlank: [1,6], cabinPlinth: [2,6], openBook: [7,8],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 底座：前半木质飞艇甲板（Z ∈ [-6.2, +11.0]），后半层叠蓬松白云海与远方雪峰（Z ∈ [-15.0, -6.2]）
    addBox([0, -0.70, 2.40], [BOARD_SIZE, 1.40, 17.20],
      [T.cabinPlinth, T.cabinPlinth, T.floorPlank, T.darkWood, T.cabinPlinth, T.cabinPlinth]);
    addBox([0, -0.82, -10.60], [BOARD_SIZE, 1.16, 8.80],
      [T.cloudSea, T.cloudSea, T.cloudSea, T.cloudSea, T.cloudSea, T.cloudSea]);
    // 蓬松多层立体白云海（part: 19 随飞艇航行缓缓向后流动 + tag: 19 精准裁切在箱庭边缘内！）
    for (const [cx0, cy0, cz0, cw, ch, cd] of [
      [-10.2, 0.25, -8.4, 4.8, 0.85, 3.4], [-6.6, 0.55, -9.2, 4.2, 1.10, 3.2],
      [-2.8, 0.35, -8.8, 5.4, 0.95, 3.6], [ 1.6, 0.65, -9.8, 4.8, 1.20, 3.4],
      [ 5.6, 0.35, -8.6, 5.0, 0.90, 3.2], [ 9.8, 0.50, -9.6, 4.6, 1.15, 3.4],
      [-4.6, 0.15, -7.2, 3.6, 0.65, 2.4], [ 3.8, 0.20, -7.4, 3.8, 0.70, 2.4],
    ]) {
      const cp = [cx0, 0, cz0];
      addBox([cx0, cy0, cz0], [cw, ch, cd], T.cloudSea, { part: 19, pivot: cp, tag: 19 });
      addBox([cx0 + 0.4, cy0 + ch * 0.48, cz0 - 0.15], [cw * 0.62, ch * 0.55, cd * 0.65], T.lhWhite, { part: 19, pivot: cp, tag: 19 });
    }
    // 远方连绵雪峰群（part: 20 慢速视差缓缓后移，呈现飞艇穿越云海雪山之感！）
    addSceneRidgeHill(-7.5, 4.8, -14.0, 5.2, 5.2, 2.2, T.mtnFar, 19, -11.8, 20, [-7.5, 0, -14.0]);
    addSceneRidgeHill( 0.5, 6.4, -14.1, 5.8, 5.8, 2.4, T.lhWhite, 19, -11.8, 20, [ 0.5, 0, -14.1]);
    addSceneRidgeHill( 8.2, 5.2, -14.0, 5.2, 5.2, 2.2, T.mtnFar, 19, -11.8, 20, [ 8.2, 0, -14.0]);
    // 甲板后木栏杆与 6 根斜拉承重缆绳连接上方梭形曲面红白条纹飞艇气囊（半剖悬浮，绝不遮挡甲板！）
    for (let x = -10.8; x <= 10.8; x += 2.16) addBox([x, 0.95, -5.85], [0.22, 1.90, 0.22], T.wood);
    addBox([0, 1.88, -5.85], [23.2, 0.20, 0.26], T.darkWood);
    addBox([0, 1.05, -5.85], [23.0, 0.14, 0.18], T.wood);
    for (const [rx, rz] of [[-7.2, -0.22], [-3.8, -0.10], [-0.4, 0.0], [3.0, 0.08], [6.4, 0.16], [9.4, 0.24]]) {
      addBox([rx, 4.75, -6.28], [0.12, 6.00, 0.12], T.darkWood, { rot: [0.06, 0, rz] });
    }
    // 梭形流线曲面气囊（中段宽厚 + 两端收尖 + 底部木龙骨与黄铜系缆扣 + 尾翼）
    const blPiv = [1.2, 8.6, -7.1];
    addBox([1.20, 8.65, -7.10], [16.5, 2.25, 4.40], T.balloonStripe, { part: 2, pivot: blPiv });
    addBox([1.20, 8.75, -7.10], [20.6, 1.75, 3.60], T.balloonStripe, { part: 2, pivot: blPiv });
    addBox([1.20, 8.80, -7.10], [23.2, 1.15, 2.50], T.balloonStripe, { part: 2, pivot: blPiv });
    addBox([1.20, 7.50, -7.10], [17.8, 0.42, 3.10], T.darkWood,      { part: 2, pivot: blPiv });
    for (const cx of [-6.0, -2.0, 2.0, 6.0]) {
      addBox([cx + 1.2, 7.26, -6.45], [0.42, 0.30, 0.36], T.step, { part: 2, pivot: blPiv });
    }
    addBox([11.8, 9.65, -7.10], [2.40, 1.10, 0.24], T.roof, { rot: [0, 0, 0.22], part: 2, pivot: blPiv }); // 尾翼
    // 左侧木质驾驶舱（青绿弧顶 + 3 扇黄铜八角舷窗 + 青绿舱门 + 冒烟烟囱 + 旋转风向标！）
    const cbX = -7.80, cbZ = -3.40;
    addBox([cbX, 1.75, cbZ], [7.20, 3.50, 4.40], T.wood);
    addBox([cbX, 0.24, cbZ], [7.45, 0.48, 4.65], T.darkWood);
    addBox([cbX, 3.70, cbZ], [7.80, 0.46, 4.85], T.cafeRoof);
    addBox([cbX, 4.16, cbZ], [6.60, 0.46, 3.90], T.cafeRoof);
    addBox([cbX, 4.54, cbZ], [4.90, 0.32, 2.75], T.cafeRoof);
    addBox([cbX - 2.2, 5.10, cbZ], [0.76, 1.35, 0.76], T.metal);
    addBox([cbX - 2.2, 5.82, cbZ], [0.94, 0.18, 0.94], T.darkWood);
    addBox([cbX - 2.2, 6.15, cbZ], [0.38, 0.36, 0.38], T.smoke, { part: 6, pivot: [cbX - 2.2, 5.7, cbZ], tag: 7 });
    // 驾驶舱顶精致箭头风向标（明确指向右侧风向 +X：垂直轴 + 十字方位杆 + 铜箭杆 + 尖三角箭头 + 红色尾羽，随风微幅摆动 part: 22！）
    const wvX = cbX + 1.8, wvY = 5.68, wvZ = cbZ, wvPiv = [wvX, wvY, wvZ];
    addBox([wvX, 5.15, wvZ], [0.12, 1.18, 0.12], T.metal);
    addBox([wvX, 5.34, wvZ], [0.68, 0.08, 0.08], T.darkWood); // 固定方位横杆
    addBox([wvX, 5.34, wvZ], [0.08, 0.08, 0.68], T.darkWood);
    addBox([wvX + 0.05, wvY, wvZ], [1.45, 0.10, 0.10], T.step, { part: 22, pivot: wvPiv }); // 铜箭杆
    addBox([wvX + 0.80, wvY, wvZ], [0.36, 0.36, 0.12], T.step, { rot: [0, 0, 0.785], part: 22, pivot: wvPiv }); // 尖箭头(+X)
    addBox([wvX - 0.68, wvY + 0.04, wvZ], [0.44, 0.34, 0.08], T.roof, { part: 22, pivot: wvPiv }); // 红尾翼(-X)
    for (const wx of [-2.4, -0.8, 0.8]) {
      addBox([cbX + wx, 2.05, cbZ + 2.22], [1.06, 1.06, 0.16], T.step, { rot: [0, 0, 0.785] });
      addBox([cbX + wx, 2.05, cbZ + 2.28], [0.76, 0.76, 0.12], T.win,  { stretch: true, tag: 4 });
    }
    addBox([cbX + 2.45, 1.50, cbZ + 2.24], [1.18, 2.65, 0.16], T.bikeTeal);
    addBox([cbX + 2.05, 1.45, cbZ + 2.34], [0.14, 0.14, 0.14], T.step); // 门把手
    // 中央航海图桌 + 摊开海图 + 圆凳 + 船钟木架 + 停栖蓝燕 + 三脚架黄铜望远镜 + 提灯 + 盘绳
    addBox([-2.0, 0.82, -3.4], [2.45, 0.14, 1.45], T.wood);
    addBox([-2.0, 0.93, -3.4], [1.45, 0.08, 0.92], T.openBook, { stretch: true });
    addBox([-1.05, 0.96, -3.15], [0.24, 0.14, 0.24], T.step); // 铜罗盘
    addBox([-3.0, 0.41, -3.4], [0.16, 0.82, 1.25], T.darkWood);
    addBox([-1.0, 0.41, -3.4], [0.16, 0.82, 1.25], T.darkWood);
    // 船钟架
    addBox([0.55, 1.25, -4.45], [0.16, 2.40, 0.16], T.darkWood);
    addBox([1.55, 1.25, -4.45], [0.16, 2.40, 0.16], T.darkWood);
    addBox([1.05, 2.42, -4.45], [1.35, 0.18, 0.22], T.darkWood);
    addSceneCone(1.05, 1.72, -4.45, 0.34, 0.34, 0.56, 6, T.step, 0);
    // 停栖蓝燕 + 三脚架黄铜望远镜 + 甲板提灯 + 盘绕缆绳 + 飘扬三角船旗
    addBox([-2.8, 2.10, -5.85], [0.38, 0.30, 0.34], T.birdBlue, { part: 9, pivot: [-2.8, 1.98, -5.85], stretch: true });
    for (const [lx, lz, rx, rz] of [[-0.32, 0.28, 0.22, -0.22], [0.32, 0.28, 0.22, 0.22], [0.0, -0.32, -0.26, 0]]) {
      addBox([3.2 + lx, 0.58, -3.4 + lz], [0.10, 1.25, 0.10], T.darkWood, { rot: [rx, 0, rz] });
    }
    addBox([3.2, 1.38, -3.4], [1.65, 0.26, 0.26], T.step, { rot: [0, 0, 0.42] });
    addBox([4.6, 0.65, -3.6], [0.46, 0.78, 0.46], T.lantern, { tag: 5, stretch: true });
    addBox([4.6, 0.12, -1.8], [1.15, 0.26, 1.15], T.step); // 盘绳
    addBox([-11.0, 2.85, -5.85], [0.14, 2.60, 0.14], T.darkWood);
    addBox([-10.2, 3.85, -5.85], [1.45, 0.52, 0.10], T.roof, { part: 8, pivot: [-11.0, 3.85, -5.85] });
    // 右侧复古蒸汽锅炉（深凹铸铁炉膛 + 交叉燃烧木柴 + 精致三层跳动尖火苗 + 压力表 + 烟囱 + 红蒸汽阀门 + 柴火堆）
    const stX = 8.00, stZ = -3.80;
    addBox([stX, 1.48, stZ], [3.40, 2.95, 2.50], T.metal);
    addBox([stX, 3.06, stZ], [3.65, 0.24, 2.72], T.darkWood);
    // 炉膛铜边框 + 深暗内腔 + 燃烧木柴 + 三层立体尖火舌（外红焰 + 中橙焰 + 内亮黄芯，告别粗糙扁橙块！）
    addBox([stX, 1.05, stZ + 1.24], [2.16, 1.56, 0.14], T.step);     // 黄铜炉门框
    addBox([stX, 1.05, stZ + 1.27], [1.88, 1.32, 0.12], T.interior); // 深暗炉膛底
    addBox([stX - 0.20, 0.56, stZ + 1.34], [1.18, 0.18, 0.20], T.darkWood, { rot: [0, 0,  0.14] }); // 炉内木柴
    addBox([stX + 0.22, 0.58, stZ + 1.36], [1.10, 0.18, 0.20], T.wood,     { rot: [0, 0, -0.16] });
    const fpiv = [stX, 0.62, stZ + 1.38];
    addBox([stX,        0.88, stZ + 1.36], [0.68, 0.72, 0.22], T.roof,    { part: 5, pivot: fpiv, tag: 6 }); // 外层橘红火舌
    addBox([stX - 0.34, 0.80, stZ + 1.37], [0.36, 0.52, 0.18], T.fire,    { part: 5, pivot: fpiv, tag: 6 }); // 左跃小火苗
    addBox([stX + 0.32, 0.84, stZ + 1.37], [0.34, 0.56, 0.18], T.fire,    { part: 5, pivot: fpiv, tag: 6 }); // 右跃小火苗
    addBox([stX,        0.96, stZ + 1.39], [0.38, 0.66, 0.16], T.fire,    { part: 5, pivot: fpiv, tag: 6, stretch: true }); // 中层金焰
    addBox([stX,        0.80, stZ + 1.42], [0.22, 0.38, 0.12], T.flowerY, { part: 5, pivot: fpiv, tag: 6 }); // 亮黄焰心
    addBox([stX - 0.95, 2.38, stZ + 1.28], [0.56, 0.56, 0.14], T.step); // 压力表
    addBox([stX, 3.95, stZ], [0.85, 1.85, 0.85], T.metal);
    addBox([stX, 5.15, stZ], [0.42, 0.42, 0.42], T.smoke, { part: 7, pivot: [stX, 4.8, stZ], tag: 7 });
    addBox([stX + 2.05, 2.55, stZ], [0.72, 0.72, 0.22], T.roof, { part: 11, pivot: [stX + 2.05, 2.55, stZ] });
    for (const lz of [-0.45, 0.0, 0.45]) addBox([stX + 2.45, 0.22, stZ + 1.5 + lz], [1.15, 0.26, 0.26], T.darkWood);
  }

  /* ==================== 14. 自助洗衣店 (LAUNDRY) ==================== */
  function buildLaundrySceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], metal: [15,0], skyFar: [14,3], bikeTeal: [5,4],
      clock: [4,4], studyWainscot: [1,8], studySide: [15,8], vendingFront: [3,9], trainLight: [6,9],
      washerFront: [2,10], tileWall: [3,10], potPlant: [12,10], marbleFloor: [7,12], roof: [1,0],
      lhWhite: [10,5], lantern: [14,0], step: [4,0], spaceConsole: [10,9], leaf: [12,1], interior: [8,0], flowerY: [5,1], pondWater: [8,7],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 底座：室内浅灰瓷砖地板（Z ∈ [-8.4, +11.0]）+ 左侧玻璃橱窗外雨街斑马线与远楼（Z ∈ [-15.0, -8.4]）
    addBox([0, -0.70, 1.30], [BOARD_SIZE, 1.40, 19.40],
      [T.studySide, T.studySide, T.marbleFloor, T.darkWood, T.studySide, T.studySide]);
    addBox([0, -0.72, -11.70], [BOARD_SIZE, 1.36, 6.60],
      [T.studySide, T.studySide, T.metal, T.darkWood, T.studySide, T.studySide]);
    // 窗外雨夜斑马线 + 暖黄街灯 + 远楼剪影（带微亮窗光 tag: 12）
    for (const zx of [-10.2, -8.8, -7.4, -6.0, -4.6]) {
      addBox([zx, 0.02, -10.8], [0.68, 0.04, 2.60], T.lhWhite);
    }
    addBox([-10.8, 2.80, -9.60], [0.22, 5.60, 0.22], T.metal);
    addBox([-10.2, 5.45, -9.60], [1.35, 0.16, 0.18], T.metal);
    addBox([-9.65, 5.20, -9.60], [0.52, 0.42, 0.42], T.lantern, { tag: 5, stretch: true });
    for (const [bx, bh, bw] of [[-9.8, 6.2, 2.6], [-6.6, 7.2, 3.0], [-3.4, 5.5, 2.5]]) {
      addBox([bx, bh * 0.5, -13.6], [bw, bh, 1.8], T.skyFar, { tag: 12 });
    }
    // L 型瓷砖剖面墙（左侧整面落地玻璃橱窗 X ∈ [-10.8, -4.4]，Y ∈ [0.4, 7.2]）
    const wallZ = -8.40, wallH = 8.40;
    addBox([-11.70, wallH * 0.5, wallZ], [1.80, wallH, 0.56], T.tileWall);
    addBox([-7.60, 7.80, wallZ], [6.40, 1.20, 0.56], T.tileWall);
    addBox([ 3.80, wallH * 0.5, wallZ], [16.40, wallH, 0.56], T.tileWall);
    addBox([11.80, wallH * 0.5, -2.20], [0.56, wallH, 12.60], T.tileWall);
    addBox([ 3.80, 1.35, wallZ + 0.32], [16.20, 2.70, 0.12], T.studyWainscot);
    // 玻璃推拉门框、横把手、发光 24H 霓虹牌、门边雨伞桶
    for (const gx of [-10.75, -7.60, -4.45]) addBox([gx, 3.80, wallZ + 0.10], [0.22, 7.00, 0.45], T.metal);
    addBox([-7.60, 7.20, wallZ + 0.10], [6.50, 0.24, 0.48], T.metal);
    addBox([-7.60, 0.22, wallZ + 0.10], [6.50, 0.28, 0.48], T.metal);
    addBox([-9.18, 3.10, wallZ + 0.36], [1.95, 0.12, 0.16], T.metal); // 玻璃门推手
    addBox([-6.02, 3.10, wallZ + 0.36], [1.95, 0.12, 0.16], T.metal);
    addBox([-6.00, 6.20, wallZ + 0.32], [2.45, 0.68, 0.14], T.spaceConsole, { tag: 15, stretch: true }); // 24H 霓虹牌
    // 雨伞桶与插着的红/青雨伞
    addBox([-4.95, 0.62, wallZ + 1.15], [0.76, 1.22, 0.76], T.metal);
    addBox([-5.08, 1.38, wallZ + 1.15], [0.16, 1.15, 0.16], T.roof,     { rot: [0, 0,  0.14] });
    addBox([-4.82, 1.32, wallZ + 1.15], [0.16, 1.05, 0.16], T.bikeTeal, { rot: [0, 0, -0.16] });
    // 顶部三条冷白荧光灯管
    for (const lx of [-7.0, 0.5, 7.6]) addBox([lx, 8.05, wallZ + 0.90], [5.40, 0.24, 0.42], T.trainLight, { tag: 5, stretch: true });
    // 三台大型滚筒洗衣机（精致圆舷窗内胆 + 水中翻滚的精致彩色衣物团与洁白皂泡 part: 11，告别粗糙大十字！）
    for (const [wx, rimCol, clothes] of [
      [-1.80, T.metal,    [[ -0.34,  0.22, 0.34, 0.26, T.roof],     [ 0.26, -0.26, 0.36, 0.24, T.lhWhite], [ 0.28,  0.24, 0.24, 0.22, T.bikeTeal], [-0.22, -0.30, 0.28, 0.20, T.step]]],
      [ 1.55, T.metal,    [[  0.30,  0.24, 0.34, 0.24, T.bikeTeal], [-0.30, -0.22, 0.32, 0.26, T.lhWhite], [-0.24,  0.28, 0.24, 0.20, T.flowerY],  [ 0.24, -0.28, 0.26, 0.20, T.roof]]],
      [ 4.90, T.roof,     [[ -0.28,  0.26, 0.34, 0.24, T.step],     [ 0.30, -0.24, 0.34, 0.26, T.roof],    [ 0.22,  0.26, 0.24, 0.22, T.lhWhite],  [-0.26, -0.24, 0.28, 0.22, T.bikeTeal]]],
    ]) {
      addBox([wx, 1.95, wallZ + 1.35], [3.05, 3.90, 2.15],
        [T.tileWall, T.tileWall, T.tileWall, T.tileWall, T.washerFront, T.tileWall], { stretch: true });
      // 滚筒外圆边框 + 深暗玻璃内胆 + 翻滚衣物团与气泡（part: 11 绕滚筒中心平滑翻转！）
      const wpiv = [wx, 1.72, wallZ + 2.48];
      addBox([wx, 1.72, wallZ + 2.44], [1.78, 1.78, 0.10], rimCol, { rot: [0, 0, 0.785] });
      addBox([wx, 1.72, wallZ + 2.46], [1.46, 1.46, 0.08], T.interior, { rot: [0, 0, 0.785] });
      addBox([wx, 1.46, wallZ + 2.48], [1.22, 0.56, 0.06], T.pondWater); // 滚筒下半洗衣液水层
      for (const [ox, oy, cw, ch, col] of clothes) {
        addBox([wx + ox, 1.72 + oy, wallZ + 2.51], [cw, ch, 0.09], col, { rot: [0, 0, ox * 1.6], part: 11, pivot: wpiv });
      }
      addBox([wx + 0.04, 1.72 - 0.06, wallZ + 2.52], [0.22, 0.18, 0.08], T.lhWhite, { part: 11, pivot: wpiv }); // 泡沫团
      // 顶部洗衣液投料盒与旋钮
      addBox([wx - 0.85, 3.55, wallZ + 2.45], [0.78, 0.38, 0.10], T.lhWhite);
      addBox([wx + 0.75, 3.55, wallZ + 2.45], [0.28, 0.28, 0.12], T.metal);
    }
    // 精致立体小盆栽构造器（收口红陶花盆 + 盆沿 + 细绿枝茎 + 多片高低舒展绿叶，告别贴图方块！）
    function addFinePotPlant(px, baseY, pz, sc = 1.0) {
      addBox([px, baseY + 0.20 * sc, pz], [0.54 * sc, 0.40 * sc, 0.54 * sc], T.roof);
      addBox([px, baseY + 0.42 * sc, pz], [0.64 * sc, 0.10 * sc, 0.64 * sc], T.roof);
      addBox([px, baseY + 0.46 * sc, pz], [0.50 * sc, 0.06 * sc, 0.50 * sc], T.darkWood); // 盆土
      addBox([px, baseY + 0.72 * sc, pz], [0.08 * sc, 0.52 * sc, 0.08 * sc], T.leaf);     // 主茎
      for (const [ox, oy, oz, rz, lw] of [
        [-0.24, 0.86,  0.08,  0.48, 0.38], [ 0.26, 0.82, -0.06, -0.45, 0.40],
        [ 0.02, 1.02,  0.14,  0.12, 0.36], [-0.16, 1.10, -0.10,  0.30, 0.32],
        [ 0.18, 1.08,  0.10, -0.28, 0.32],
      ]) {
        addBox([px + ox * sc, baseY + oy * sc, pz + oz * sc], [lw * sc, 0.12 * sc, 0.24 * sc], T.leaf, { rot: [0.18, ox * 1.4, rz] });
      }
    }
    // 上方两层洗衣液与折叠毛巾木架 + 精致绿植 + 2D 同款青绿圆框实时走时挂钟 + 右侧红售货机与精致盆栽
    addBox([1.55, 4.45, wallZ + 0.72], [10.60, 0.18, 0.98], T.wood);
    addBox([1.55, 5.75, wallZ + 0.65], [5.20, 0.16, 0.82], T.wood);
    for (const [px, col] of [[-2.5, T.roof], [-1.75, T.bikeTeal], [-1.0, T.step], [3.5, T.bikeTeal], [4.25, T.roof]]) {
      addBox([px, 4.92, wallZ + 0.72], [0.46, 0.76, 0.44], col);
      addBox([px, 5.36, wallZ + 0.72], [0.22, 0.16, 0.22], T.lhWhite);
    }
    for (const [tx, ty] of [[0.6, 6.00], [0.6, 6.24], [0.6, 6.48], [2.2, 6.00], [2.2, 6.24]]) {
      addBox([tx, ty, wallZ + 0.68], [1.18, 0.20, 0.68], T.lhWhite);
    }
    addFinePotPlant(5.75, 4.54, wallZ + 0.72, 1.05);
    // 2D 同款圆框青绿边实时走时墙面挂钟（带 12/3/6/9 刻度 + 实时时针 part: 15 与分针 part: 16！）
    const lcX = 5.45, lcY = 6.85, lcZ = wallZ + 0.38;
    addBox([lcX, lcY, lcZ], [1.26, 1.26, 0.16], T.bikeTeal);
    addBox([lcX, lcY, lcZ], [1.26, 1.26, 0.14], T.bikeTeal, { rot: [0, 0, 0.785] });
    addBox([lcX, lcY, lcZ + 0.08], [1.02, 1.02, 0.06], T.lhWhite);
    addBox([lcX, lcY, lcZ + 0.08], [1.02, 1.02, 0.05], T.lhWhite, { rot: [0, 0, 0.785] });
    for (const [tx, ty] of [[0,0.42],[0,-0.42],[0.42,0],[-0.42,0]]) addBox([lcX + tx, lcY + ty, lcZ + 0.12], [0.08, 0.08, 0.04], T.interior);
    addBox([lcX, lcY + 0.16, lcZ + 0.14], [0.08, 0.34, 0.04], T.interior, { part: 15, pivot: [lcX, lcY, lcZ + 0.14] });
    addBox([lcX, lcY + 0.22, lcZ + 0.16], [0.05, 0.44, 0.04], T.roof,     { part: 16, pivot: [lcX, lcY, lcZ + 0.16] });
    addBox([9.10, 2.05, wallZ + 1.35], [3.10, 4.10, 1.95],
      [T.roof, T.roof, T.roof, T.roof, T.vendingFront, T.roof], { stretch: true, tag: 14 });
    addFinePotPlant(9.55, 4.10, wallZ + 1.12, 1.05);
    // 前景双洗衣篮（装满洁白衣物）+ 带 3 块青绿软垫的等候长椅 + 叠衣木桌与叠好的衣物
    addBox([-9.20, 0.62, 6.20], [1.95, 1.24, 1.55], T.bikeTeal);
    addBox([-9.20, 1.32, 6.20], [1.55, 0.34, 1.18], T.lhWhite);
    addBox([-6.90, 0.56, 6.40], [1.65, 1.12, 1.35], T.wood);
    addBox([-6.90, 1.18, 6.40], [1.30, 0.30, 1.00], T.roof);
    addBox([ 0.20, 0.58, 3.60], [5.60, 0.22, 1.38], T.wood);
    for (const bx of [-1.70, 0.20, 2.10]) addBox([bx, 0.78, 3.60], [1.65, 0.20, 1.18], T.bikeTeal);
    addBox([-2.20, 0.28, 3.60], [0.22, 0.56, 1.15], T.metal);
    addBox([ 2.60, 0.28, 3.60], [0.22, 0.56, 1.15], T.metal);
    addBox([ 5.40, 0.96, 3.60], [2.80, 0.20, 1.65], T.wood);
    for (const [ox, oz] of [[-1.2,-0.65],[1.2,-0.65],[-1.2,0.65],[1.2,0.65]]) {
      addBox([5.40 + ox, 0.48, 3.60 + oz], [0.16, 0.96, 0.16], T.metal);
    }
    addBox([4.85, 1.20, 3.60], [0.95, 0.26, 0.78], T.lhWhite);
    addBox([5.95, 1.18, 3.60], [0.85, 0.22, 0.72], T.bikeTeal);
  }

  /* ==================== 15. 竹林寺院 (BAMBOO) ==================== */
  function buildBambooSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], stone: [10,0], lantern: [14,0], metal: [15,0],
      roof: [1,0], birdBlue: [8,4], mossTop: [0,7], mossSide: [1,7], zenGravel: [2,7],
      teaRoof: [5,7], pondWater: [8,7], lilyPad: [9,7], lanternStone: [11,7], bambooRod: [12,7],
      templeRed: [4,10], bronzeBell: [5,10], leaf: [12,1], flowerP: [6,1], flowerY: [5,1],
      smoke: [4,2], pineForest: [3,5],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 苔藓庭院底座 + 中央白砂石径与汀步石 + 左前涟漪锦鲤莲池（tag: 17）
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.mossSide, T.mossSide, T.mossTop, T.darkWood, T.mossSide, T.mossSide], { tag: 1 });
    addBox([1.20, 0.02, 5.20], [5.80, 0.04, 11.40], T.zenGravel);
    for (const [sx, sz] of [[1.0, 2.0],[1.6, 4.2],[0.8, 6.4],[1.4, 8.6]]) {
      addBox([sx, 0.05, sz], [1.45, 0.08, 0.95], T.lanternStone);
    }
    addBox([-8.80, 0.016, 6.20], [7.40, 0.04, 6.90], T.pondWater, { tag: 17 });
    for (const [rx, rz] of [[-12.2,4.4],[-11.2,3.0],[-7.8,2.8],[-5.2,4.2],[-5.2,7.8],[-9.2,9.5]]) {
      addBox([rx, 0.24, rz], [1.15, 0.48, 0.95], T.stone, { rot: [0, rx * 0.5, 0] });
    }
    // 竹制惊鹿流水口（tag: 16 流动水柱）
    addBox([-11.6, 0.65, 3.6], [0.22, 1.25, 0.22], T.bambooRod);
    addBox([-10.8, 1.05, 3.6], [1.65, 0.18, 0.18], T.bambooRod, { rot: [0, 0, -0.18] });
    addBox([-10.0, 0.48, 3.6], [0.16, 0.92, 0.16], T.pondWater, { tag: 16 });
    for (const [lx, lz] of [[-10.4,5.0],[-8.2,7.2],[-6.8,4.6],[-9.4,8.2],[-6.4,7.4]]) {
      addBox([lx, 0.05, lz], [0.98, 0.05, 0.88], T.lilyPad, { stretch: true });
    }
    addBox([-7.6, 0.18, 5.2], [0.46, 0.24, 0.46], T.flowerP);
    addBox([-7.6, 0.30, 5.2], [0.20, 0.12, 0.20], T.flowerY);
    addBox([-9.3, 0.18, 8.1], [0.42, 0.22, 0.42], T.flowerP);
    // 左侧飞檐钟楼（翘角多层歇山顶 + 锥形古铜大钟 + 悬吊撞钟木梁 + 双檐下小鸟）
    const blX = -6.80, blZ = -2.20;
    addBox([blX, 0.35, blZ], [6.60, 0.70, 5.60], T.stone);
    addBox([blX, 0.18, blZ + 3.05], [2.40, 0.36, 0.75], T.lanternStone);
    for (const [ox, oz] of [[-2.6,-2.1],[2.6,-2.1],[-2.6,2.1],[2.6,2.1]]) {
      addBox([blX + ox, 2.35, blZ + oz], [0.36, 3.40, 0.36], T.roof);
      addBox([blX + ox, 3.95, blZ + oz], [0.62, 0.26, 0.62], T.darkWood); // 斗拱木托
    }
    addBox([blX, 4.18, blZ], [7.80, 0.38, 6.50], T.teaRoof, { tag: 3 });
    // 四角翘起飞檐
    for (const [sx, sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
      addBox([blX + sx * 3.95, 4.38, blZ + sz * 3.30], [0.92, 0.22, 0.92], T.teaRoof, { rot: [-sz * 0.22, 0, sx * 0.22], tag: 3 });
    }
    addScenePitchedRoof(blX, 4.36, blZ, 7.10, 5.80, 1.55, T.teaRoof, 3);
    addBox([blX, 5.95, blZ], [4.10, 0.24, 0.42], T.metal);
    // 精细整体摇摆古铜大钟（蒲牢挂钮 + 钟肩 + 弦纹乳钉钟腰 + 敞口厚钟裙，全部统一绑定同一悬挂轴心 part: 8 刚体整体摆动！）
    const bellPiv = [blX, 3.88, blZ];
    addBox([blX, 3.68, blZ], [0.22, 0.44, 0.22], T.metal,      { part: 8, pivot: bellPiv }); // 吊环
    addBox([blX, 3.40, blZ], [0.58, 0.28, 0.58], T.bronzeBell, { part: 8, pivot: bellPiv }); // 蒲牢钮座
    addBox([blX, 3.10, blZ], [1.26, 0.38, 1.26], T.bronzeBell, { part: 8, pivot: bellPiv }); // 钟肩圆台
    addSceneCone(blX, 1.56, blZ, 1.16, 1.16, 1.85, 8, T.bronzeBell, 0, null, 8, bellPiv);    // 锥形钟体（与底裙同步整体摇摆！）
    addBox([blX, 2.54, blZ], [1.62, 0.14, 1.62], T.step,       { part: 8, pivot: bellPiv }); // 上道青铜弦纹带
    addBox([blX, 2.02, blZ], [1.96, 0.14, 1.96], T.step,       { part: 8, pivot: bellPiv }); // 下道青铜弦纹带
    addBox([blX, 1.54, blZ], [2.36, 0.34, 2.36], T.bronzeBell, { part: 8, pivot: bellPiv }); // 敞口莲瓣厚钟裙
    addBox([blX, 1.38, blZ], [2.46, 0.12, 2.46], T.step,       { part: 8, pivot: bellPiv }); // 钟口鎏金边沿
    // 悬吊撞钟大木梁（木梁与双悬绳共享同一悬挂轴心整体微摆！）
    const logPiv = [blX + 2.05, 4.00, blZ];
    addBox([blX + 2.05, 2.05, blZ], [2.45, 0.40, 0.40], T.darkWood, { part: 8, pivot: logPiv });
    addBox([blX + 0.85, 2.05, blZ], [0.16, 0.44, 0.44], T.step,     { part: 8, pivot: logPiv }); // 铜箍撞头
    for (const rx of [1.45, 2.65]) addBox([blX + rx, 3.05, blZ], [0.08, 1.90, 0.08], T.step, { part: 8, pivot: logPiv });
    addBox([blX - 0.9, 6.20, blZ], [0.36, 0.30, 0.34], T.birdBlue, { part: 9, pivot: [blX - 0.9, 6.05, blZ], stretch: true });
    addBox([blX + 0.8, 6.20, blZ], [0.34, 0.28, 0.32], T.birdBlue, { part: 9, pivot: [blX + 0.8, 6.05, blZ], stretch: true });
    // 右侧朱门大雄宝殿（双阶石台阶 + 石护栏 + 4 扇朱红格子门 + 金匾 + 双红灯笼 + 歇山青瓦翘角顶）
    const tmX = 6.60, tmZ = -3.40;
    addBox([tmX, 0.55, tmZ], [9.20, 1.10, 6.60], T.stone);
    addBox([tmX, 0.42, tmZ + 3.70], [5.20, 0.84, 1.10], T.lanternStone);
    addBox([tmX, 0.20, tmZ + 4.45], [5.20, 0.40, 0.95], T.lanternStone);
    for (const sx of [-2.75, 2.75]) addBox([tmX + sx, 0.72, tmZ + 4.05], [0.32, 0.85, 1.85], T.lanternStone);
    addBox([tmX, 2.75, tmZ], [7.80, 3.30, 5.20], T.templeRed);
    for (const ox of [-3.6, -1.6, 1.6, 3.6]) addBox([tmX + ox, 2.75, tmZ + 2.65], [0.30, 3.30, 0.30], T.roof);
    addBox([tmX, 2.45, tmZ + 2.66], [4.95, 2.65, 0.14], T.templeRed, { stretch: true });
    addBox([tmX, 4.18, tmZ + 2.76], [2.95, 0.76, 0.16], T.darkWood);
    addBox([tmX, 4.18, tmZ + 2.86], [2.45, 0.46, 0.08], T.step); // 鎏金寺匾
    for (const ox of [-2.85, 2.85]) addBox([tmX + ox, 3.65, tmZ + 2.88], [0.58, 0.86, 0.58], T.lantern, { tag: 5, stretch: true });
    addBox([tmX, 4.65, tmZ], [10.80, 0.44, 7.80], T.teaRoof, { tag: 3 });
    for (const [sx, sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
      addBox([tmX + sx * 5.45, 4.86, tmZ + sz * 3.95], [1.05, 0.24, 1.05], T.teaRoof, { rot: [-sz * 0.22, 0, sx * 0.22], tag: 3 });
    }
    addScenePitchedRoof(tmX, 4.86, tmZ, 9.80, 7.00, 1.95, T.teaRoof, 3);
    addBox([tmX, 6.86, tmZ], [5.80, 0.30, 0.50], T.metal);
    // 中央春日石灯笼 + 三足铜香炉（袅袅青烟 part: 6）
    addBox([-0.8, 1.15, 0.6], [0.52, 2.30, 0.52], T.lanternStone);
    addBox([-0.8, 2.35, 0.6], [0.85, 0.68, 0.85], T.lantern, { tag: 5, stretch: true });
    addSceneCone(-0.8, 2.70, 0.6, 1.08, 1.08, 0.68, 4, T.lanternStone, 3);
    addBox([-3.4, 0.58, 2.4], [1.30, 0.78, 0.98], T.bronzeBell);
    addBox([-3.4, 1.25, 2.4], [0.30, 0.28, 0.30], T.smoke, { part: 6, pivot: [-3.4, 0.95, 2.4], tag: 7 });
    // 茂密层次感翠绿修竹林（后景 + 左右两侧 + 中景钟楼与大殿之间大量修竹，带清晰竹节、细竹枝与轻盈细碎羽状竹叶！）
    function addFineBamboo(bx, bz, h, tilt) {
      addBox([bx, h * 0.5, bz], [0.18, h, 0.18], T.bambooRod, { rot: [0, 0, tilt] });
      // 清晰的深绿竹节环（每隔 1.65 单位一节）
      for (let ny = 1.4; ny < h - 0.6; ny += 1.65) {
        const nx = bx - Math.sin(tilt) * (ny - h * 0.5);
        addBox([nx, ny, bz], [0.24, 0.07, 0.24], T.pineForest, { rot: [0, 0, tilt] });
      }
      // 纤细侧竹枝与多簇错落细碎竹叶（薄片细长，深浅绿交织，彻底告别厚块！）
      const topX = bx - Math.sin(tilt) * (h * 0.42);
      for (const [dy, dx, dz, rz, w, col] of [
        [-0.20,  0.52,  0.14, -0.34, 1.35, T.leaf],
        [-0.55, -0.48, -0.14,  0.32, 1.25, T.pineForest],
        [-1.05,  0.44, -0.20, -0.26, 1.18, T.leaf],
        [-1.65, -0.42,  0.22,  0.28, 1.10, T.leaf],
        [-2.35,  0.38,  0.12, -0.24, 0.96, T.pineForest],
      ]) {
        const py = h + dy;
        if (py < 3.2) continue;
        addBox([topX + dx, py, bz + dz], [w, 0.11, 0.46], col,
          { rot: [0.16, dx * 0.7, rz], tag: 2, part: 8, pivot: [topX, py + 0.08, bz] });
      }
    }
    for (const [bx, bz, h, tilt] of [
      // 后排高大密竹林
      [-12.2,-10.8,8.8, 0.04],[-10.8,-12.2,9.6,-0.03],[-9.2,-11.0,8.4, 0.05],[-7.6,-12.0,9.4,-0.04],
      [ -5.8,-12.6,9.8, 0.03],[ -4.0,-11.4,8.8,-0.03],[-2.4,-12.4,9.6, 0.04],[-0.6,-11.6,9.2,-0.04],
      [  1.2,-12.6,9.8, 0.03],[  3.0,-11.4,8.9,-0.05],[ 4.8,-12.8,9.6, 0.04],[ 6.8,-11.6,9.0,-0.03],
      [  8.8,-12.4,9.4, 0.05],[ 10.8,-11.6,9.2,-0.04],[12.0,-10.4,8.6, 0.04],
      // 中景核心修竹群（钟楼与大雄宝殿之间及石灯笼后方，还原 2D 满眼青翠竹海！）
      [ -2.4, -7.8,8.4, 0.04],[ -1.2, -6.2,7.8,-0.05],[ -0.1, -8.4,8.8, 0.03],[  0.6, -5.2,7.4,-0.04],
      [  1.5, -7.2,8.2, 0.05],[ -2.8, -4.4,7.2,-0.04],[ -1.5, -2.6,7.0, 0.04],[  0.2, -3.2,7.6,-0.03],
      [  1.4, -4.6,7.2, 0.04],[ -4.0, -7.4,8.0,-0.04],[  2.0, -9.2,8.6,-0.03],[ -0.8, -9.6,9.0, 0.04],
      // 左右两侧围合竹丛
      [-12.0, -6.8,8.4, 0.05],[-11.2, -4.2,7.8,-0.04],[-11.8, -1.2,7.6, 0.04],[-11.4, 1.4,7.2,-0.04],
      [ 11.8, -7.2,8.6,-0.05],[ 11.5, -4.4,8.0, 0.04],[ 11.8, -1.0,7.6,-0.04],[ 11.4, 1.8,7.2, 0.04],
    ]) {
      addFineBamboo(bx, bz, h, tilt);
    }
  }

  /* ==================== 16. 沙漠风塔驿站 (DESERT) ==================== */
  function buildDesertSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], stone: [10,0], lantern: [14,0], step: [4,0],
      sandTop: [5,5], sandSide: [6,5], palmTrunk: [11,5], palmLeaf: [12,5],
      pondWater: [8,7], adobeWall: [6,10], desertAwning: [7,10], desertRug: [8,10], roof: [1,0],
      bikeTeal: [5,4], flowerY: [5,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 沙漠黄沙底座 + 后方起伏金色沙丘
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.sandSide, T.sandSide, T.sandTop, T.darkWood, T.sandSide, T.sandSide]);
    addSceneRidgeHill(-8.5, 3.4, -13.8, 6.2, 6.2, 2.8, T.sandTop, 0, -10.8);
    addSceneRidgeHill( 0.0, 2.8, -13.9, 5.8, 5.8, 2.6, T.adobeWall, 0, -10.8);
    addSceneRidgeHill( 7.2, 4.0, -13.9, 6.6, 6.6, 2.8, T.adobeWall, 0, -10.8);
    // 主体土坯沙漠驿站（锯齿垛口女儿墙 + 阶梯拱门框与铆钉深木双门 + 挂灯 + 狭长小窗）
    const hX = 2.60, hZ = -6.20, hW = 16.40, hD = 5.40;
    addBox([hX, 2.25, hZ], [hW, 4.50, hD], T.adobeWall);
    addBox([hX, 4.56, hZ + hD * 0.46], [hW + 0.15, 0.20, 0.56], T.sandSide);
    for (let x = hX - hW * 0.46; x <= hX + hW * 0.46; x += 1.48) {
      addBox([x, 4.84, hZ + hD * 0.46], [0.76, 0.44, 0.46], T.adobeWall);
    }
    // 阶梯状土坯门楼框 + 拱顶门洞 + 铆钉深木大门 + 铜门环 + 暖灯
    addBox([3.40, 1.85, hZ + hD * 0.5 + 0.10], [3.30, 3.70, 0.36], T.adobeWall);
    addBox([3.40, 3.78, hZ + hD * 0.5 + 0.14], [3.65, 0.24, 0.46], T.bikeTeal); // 青绿琉璃装饰带
    addBox([3.40, 1.48, hZ + hD * 0.5 + 0.26], [2.40, 2.95, 0.20], T.darkWood);
    addBox([3.40, 3.05, hZ + hD * 0.5 + 0.26], [1.80, 0.42, 0.20], T.darkWood);
    for (const ox of [-0.45, 0.45]) addBox([3.40 + ox, 1.55, hZ + hD * 0.5 + 0.40], [0.16, 0.22, 0.10], T.step);
    addBox([5.40, 2.25, hZ + hD * 0.5 + 0.34], [0.46, 0.68, 0.46], T.lantern, { tag: 5, stretch: true });
    for (const wx of [-2.4, -0.4, 7.6]) addBox([wx, 2.85, hZ + hD * 0.5 + 0.06], [0.68, 1.15, 0.16], T.darkWood);
    // 标志性右侧三孔波斯风塔（Badgir：青绿琉璃腰带 + 深凹三拱通气竖井 + 横木百叶 + 传统外伸木梁！）
    const twX = 7.40, twZ = hZ - 0.30;
    addBox([twX, 6.45, twZ], [4.90, 3.90, 3.90], T.adobeWall);
    addBox([twX, 4.78, twZ], [5.15, 0.28, 4.15], T.bikeTeal); // 青绿彩砖装饰腰线
    addBox([twX, 8.48, twZ], [5.50, 0.36, 4.40], T.adobeWall);
    for (const mx of [-2.1, -0.7, 0.7, 2.1]) addBox([twX + mx, 8.84, twZ + 1.98], [0.62, 0.36, 0.42], T.adobeWall);
    for (const ox of [-1.45, 0.0, 1.45]) {
      addBox([twX + ox, 6.60, twZ + 1.94], [0.78, 2.10, 0.20], T.darkWood);
      addBox([twX + ox, 7.72, twZ + 1.94], [0.56, 0.24, 0.20], T.darkWood);
      addBox([twX + ox, 6.60, twZ + 2.02], [0.12, 2.00, 0.08], T.wood); // 中竖百叶木
    }
    for (const ly of [5.4, 7.6]) addBox([twX, ly, twZ], [5.85, 0.16, 0.16], T.darkWood); // 波斯风塔特征外伸木梁
    // 左侧赤陶条纹大遮阳篷（4 立柱 + 斜撑 + 波浪垂檐布幔 + 两张西域波斯毯 + 彩绣靠垫 + 铜茶几茶壶）
    const awX = -4.80, awZ = 0.20;
    for (const [ox, oz] of [[-4.8,-2.8],[4.8,-2.8],[-4.8,2.8],[4.8,2.8]]) {
      addBox([awX + ox, 1.65, awZ + oz], [0.26, 3.30, 0.26], T.darkWood);
    }
    addBox([awX, 3.45, awZ], [10.9, 0.22, 6.50], T.desertAwning, { rot: [0.15, 0, 0] });
    for (let x = -9.6; x <= 0.0; x += 1.2) {
      addBox([x, 2.74, awZ + 3.16], [1.05, 0.46, 0.12], T.desertAwning, { part: 8, pivot: [x, 2.98, awZ + 3.16] });
    }
    addBox([awX - 2.3, 0.04, awZ + 0.4], [3.90, 0.06, 3.50], T.desertRug, { stretch: true });
    addBox([awX + 2.3, 0.04, awZ + 0.4], [3.90, 0.06, 3.50], T.desertRug, { stretch: true });
    for (const [cx0, cz0, col] of [[-7.8,-1.1,T.roof],[-6.9,1.6,T.bikeTeal],[-2.0,1.6,T.roof],[-1.6,-0.9,T.step]]) {
      addBox([cx0, 0.28, cz0], [1.05, 0.42, 0.72], col, { rot: [0, cx0 * 0.2, 0] });
    }
    // 毯上低矮铜茶托盘与高颈阿拉伯茶壶
    addBox([awX, 0.26, awZ + 0.35], [1.35, 0.14, 1.10], T.step);
    addBox([awX - 0.18, 0.56, awZ + 0.35], [0.34, 0.52, 0.34], T.step);
    addBox([awX + 0.32, 0.42, awZ + 0.45], [0.18, 0.22, 0.18], T.bikeTeal);
    // 左后两棵绿洲椰枣树（微弯多节树干 + 7 片双节弧垂羽叶 + 金黄椰枣串！）
    for (const [px0, pz0, h, lean] of [[-11.0, -4.5, 4.8, 0.12], [-8.6, -6.0, 3.9, -0.10]]) {
      addBox([px0, h * 0.28, pz0], [0.46, h * 0.56, 0.46], T.palmTrunk, { rot: [0, 0, lean] });
      const topX = px0 - Math.sin(lean) * h * 0.48;
      addBox([topX, h * 0.76, pz0], [0.38, h * 0.52, 0.38], T.palmTrunk, { rot: [0, 0, lean * 1.4] });
      addBox([topX, h - 0.12, pz0 + 0.25], [0.45, 0.42, 0.45], T.flowerY); // 椰枣果串
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        addBox([topX + c * 0.95, h + 0.22, pz0 + s * 0.95], [1.65, 0.14, 0.48],
          T.palmLeaf, { rot: [0, -a, -0.22], part: 8, pivot: [topX, h, pz0] });
        addBox([topX + c * 2.05, h - 0.26, pz0 + s * 2.05], [1.30, 0.12, 0.36],
          T.palmLeaf, { rot: [0, -a, -0.68], part: 8, pivot: [topX, h, pz0] });
      }
    }
    // 右前绿洲石水槽（涟漪水面 tag: 17）+ 精致收口双耳赤陶双层水罐（告别死板正方体！）
    addBox([6.4, 0.42, 5.2], [3.50, 0.74, 1.72], T.adobeWall);
    addBox([6.4, 0.74, 5.2], [2.95, 0.16, 1.22], T.pondWater, { tag: 17 });
    for (const [jx, jz, js] of [[7.6, 2.2, 1.05], [9.1, 2.5, 0.82], [10.2, 2.8, 0.66]]) {
      addBox([jx, js * 0.20, jz], [js * 0.66, js * 0.40, js * 0.66], T.roof);
      addBox([jx, js * 0.62, jz], [js * 0.98, js * 0.56, js * 0.98], T.roof);
      addBox([jx, js * 1.06, jz], [js * 0.46, js * 0.36, js * 0.46], T.adobeWall);
      addBox([jx, js * 1.26, jz], [js * 0.58, 0.10, js * 0.58], T.roof);
    }
  }

  /* ==================== 17. 凌晨夜渡码头 (NIGHTFERRY) ==================== */
  function buildNightferrySceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], stone: [10,0], lantern: [14,0], metal: [15,0], step: [4,0],
      plinthSide: [2,3], teaRoof: [5,7], mtnFar: [8,2], lifebuoy: [15,7], bikeTeal: [5,4],
      ferryWater: [9,10], ferryHull: [10,10], roof: [1,0], lhWhite: [10,5], win: [8,1], smoke: [4,2],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 分区底座：前半石砌夜渡码头（Z ∈ [-0.8, +11.0]），后半月色粼粼港湾水面（tag: 17 实时水波！）
    addBox([0, -0.70, 5.10], [BOARD_SIZE, 1.40, 11.80],
      [T.plinthSide, T.plinthSide, T.stone, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.86, -7.90], [BOARD_SIZE, 1.08, 14.20],
      [T.plinthSide, T.plinthSide, T.ferryWater, T.darkWood, T.plinthSide, T.plinthSide], { tag: 17 });
    // 码头石护沿、系缆桩（4座铸铁系船柱）、下水石阶与登船木跳板
    addBox([0, 0.08, -0.58], [BOARD_SIZE, 0.22, 0.48], T.stone);
    for (const bx of [-10.2, -3.6, 2.2, 8.8]) {
      addBox([bx, 0.36, -0.52], [0.44, 0.56, 0.44], T.metal);
      addBox([bx, 0.66, -0.52], [0.62, 0.14, 0.62], T.metal);
    }
    addBox([4.40, -0.06, -1.25], [2.40, 0.20, 0.90], T.stone);
    addBox([4.40, -0.26, -2.05], [2.40, 0.20, 0.90], T.stone);
    addBox([6.40, 0.16, -2.10], [1.45, 0.12, 3.05], T.wood, { rot: [-0.08, 0.05, 0] }); // 登船木跳板
    addSceneRidgeHill(-7.0, 2.8, -14.1, 6.0, 6.0, 2.2, T.mtnFar, 9, -12.0);
    addSceneRidgeHill( 6.0, 3.2, -14.1, 6.5, 6.5, 2.2, T.mtnFar, 9, -12.0);
    // 左侧木质候船售票亭（歇山坡屋顶 + 暖光售票窗 + 班次木牌 + 双暖灯 + 木长桌）
    const pvX = -7.20, pvZ = 2.40;
    addBox([pvX, 0.12, pvZ], [6.80, 0.24, 4.20], T.stone);
    for (const [ox, oz] of [[-3.1,-1.8],[3.1,-1.8],[-3.1,1.8],[3.1,1.8]]) {
      addBox([pvX + ox, 1.72, pvZ + oz], [0.28, 3.30, 0.28], T.darkWood);
    }
    addBox([pvX, 1.70, pvZ - 1.75], [6.20, 2.95, 0.24], T.wood);
    addBox([pvX - 1.2, 2.05, pvZ - 1.56], [2.10, 1.45, 0.14], T.win, { stretch: true, tag: 4 }); // 售票暖窗
    addBox([pvX + 1.5, 2.25, pvZ - 1.56], [1.65, 1.10, 0.12], T.darkWood); // 船期时刻表
    addBox([pvX, 3.45, pvZ], [8.10, 0.36, 5.40], T.teaRoof, { tag: 3 });
    addScenePitchedRoof(pvX, 3.62, pvZ, 7.60, 4.90, 1.55, T.teaRoof, 3);
    addBox([pvX - 2.3, 2.68, pvZ + 1.5], [0.46, 0.64, 0.46], T.lantern, { tag: 5, stretch: true });
    addBox([pvX + 2.3, 2.68, pvZ + 1.5], [0.46, 0.64, 0.46], T.lantern, { tag: 5, stretch: true });
    addBox([pvX, 0.82, pvZ + 0.55], [4.60, 0.16, 1.25], T.wood);
    for (const ox of [-1.95, 1.95]) addBox([pvX + ox, 0.42, pvZ + 0.55], [0.18, 0.78, 1.05], T.darkWood);
    // 两盏码头暖黄木灯柱（带斜挑灯臂）+ 带腿候船椅 + 右侧货箱木架与救生圈
    for (const [lx, lz] of [[-1.50, 0.20], [7.20, 0.20]]) {
      addBox([lx, 1.75, lz], [0.24, 3.50, 0.24], T.darkWood);
      addBox([lx, 3.45, lz - 0.35], [0.16, 0.16, 0.85], T.metal);
      addBox([lx, 3.15, lz - 0.65], [0.56, 0.66, 0.56], T.lantern, { tag: 5, stretch: true });
      addBox([lx, 3.54, lz - 0.65], [0.74, 0.12, 0.74], T.darkWood);
    }
    for (const chx of [-4.2, -2.3]) {
      addBox([chx, 0.58, 6.2], [1.48, 0.22, 1.35], T.bikeTeal);
      addBox([chx, 1.25, 5.6], [1.48, 1.22, 0.22], T.bikeTeal, { rot: [-0.12, 0, 0] });
      for (const ox of [-0.62, 0.62]) {
        addBox([chx + ox, 0.28, 6.2], [0.14, 0.56, 1.15], T.darkWood);
        addBox([chx + ox, 0.84, 6.2], [0.14, 0.14, 1.20], T.darkWood);
      }
    }
    addBox([9.8, 0.62, 2.6], [3.2, 1.15, 1.5], T.darkWood);
    addBox([9.2, 1.48, 2.5], [1.25, 0.75, 1.15], T.wood); // 叠放木货箱
    addBox([10.4, 1.45, 1.8], [0.22, 2.60, 0.22], T.darkWood);
    addBox([10.4, 2.20, 1.96], [1.20, 1.20, 0.24], T.lifebuoy, { stretch: true });
    // 水面：摇晃的钟形航标浮标（带顶灯）+ 精致尖艏双层暖窗夜渡客船（part: 2 随波起伏！）
    const byPiv = [0.6, 0.0, -4.6];
    addBox([0.6, 0.32, -4.6], [1.25, 0.52, 1.25], T.roof, { part: 2, pivot: byPiv });
    addBox([0.6, 1.05, -4.6], [0.22, 1.05, 0.22], T.metal, { part: 2, pivot: byPiv });
    addBox([0.6, 1.66, -4.6], [0.36, 0.36, 0.36], T.lantern, { tag: 5, part: 2, pivot: byPiv, stretch: true });
    const frX = 6.20, frZ = -4.90, frPiv = [frX, 0.0, frZ];
    // 流线尖艏船体 + 白色甲板栏杆 + 暖灯客舱 + 上层驾驶室 + 红黑烟囱与飘扬船旗
    addBox([frX, 0.48, frZ], [6.60, 1.00, 2.85], T.roof, { part: 2, pivot: frPiv });
    addBox([frX - 3.75, 0.56, frZ], [1.35, 0.92, 1.95], T.roof, { part: 2, pivot: frPiv }); // 尖船头
    addBox([frX - 4.45, 0.64, frZ], [0.75, 0.80, 1.05], T.roof, { part: 2, pivot: frPiv });
    addBox([frX + 3.55, 0.52, frZ], [1.05, 0.96, 2.25], T.roof, { part: 2, pivot: frPiv }); // 船尾
    addBox([frX, 1.04, frZ], [7.20, 0.14, 3.05], T.lhWhite, { part: 2, pivot: frPiv });
    addBox([frX, 1.88, frZ], [5.50, 1.55, 2.30], T.ferryHull, { stretch: true, tag: 14, part: 2, pivot: frPiv });
    addBox([frX - 0.85, 3.02, frZ], [2.45, 0.95, 1.75], T.lhWhite, { part: 2, pivot: frPiv }); // 上层驾驶室
    addBox([frX - 0.85, 3.06, frZ + 0.90], [1.85, 0.52, 0.10], T.win, { tag: 4, stretch: true, part: 2, pivot: frPiv });
    addBox([frX + 1.25, 3.30, frZ], [0.70, 1.25, 0.70], T.roof, { part: 2, pivot: frPiv });     // 红烟囱
    addBox([frX + 1.25, 3.98, frZ], [0.74, 0.24, 0.74], T.darkWood, { part: 2, pivot: frPiv });
    addBox([frX + 1.25, 4.45, frZ], [0.36, 0.34, 0.36], T.smoke, { part: 6, pivot: [frX + 1.25, 4.1, frZ], tag: 7 });
    addBox([frX + 3.45, 1.95, frZ], [0.10, 1.65, 0.10], T.metal, { part: 2, pivot: frPiv });
    addBox([frX + 3.95, 2.52, frZ], [0.95, 0.42, 0.08], T.roof, { part: 8, pivot: [frX + 3.45, 2.52, frZ] });
  }

  /* ==================== 18. 雨夜玻璃温室 (GREENHOUSE) ==================== */
  function buildGreenhouseSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], stone: [10,0], lantern: [14,0], metal: [15,0], roof: [1,0],
      leaf: [12,1], flowerP: [6,1], flowerY: [5,1], pineForest: [3,5], plinthSide: [2,3],
      ghGlass: [11,10], potPlant: [12,10], fanTeal: [5,8], lhWhite: [10,5], bikeTeal: [5,4],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 底座：温室深石地砖（Z ∈ [-8.2, +11.0]）+ 室外暗绿雨夜松林（Z ∈ [-15.0, -8.2]）
    addBox([0, -0.70, 1.40], [BOARD_SIZE, 1.40, 19.20],
      [T.plinthSide, T.plinthSide, T.stone, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.72, -11.60], [BOARD_SIZE, 1.36, 6.80],
      [T.plinthSide, T.plinthSide, T.pineForest, T.darkWood, T.plinthSide, T.plinthSide]);
    for (const [px0, pz0, h] of [[-9.5,-11.5,5.8],[-5.5,-12.2,6.4],[-1.0,-11.8,5.6],[3.5,-12.4,6.2],[8.5,-11.6,6.0]]) {
      addSceneCone(px0, 0.5, pz0, 1.50, 1.50, h * 0.65, 6, T.pineForest, 0);
      addSceneCone(px0, h * 0.42, pz0, 1.15, 1.15, h * 0.58, 6, T.pineForest, 0);
    }
    // 优雅维多利亚深铁艺温室骨架 + 顶部斜人字玻璃屋架横梁 + 右壁玻璃框 + 旋转换气扇（part: 11！）
    const wallZ = -8.20;
    for (const gx of [-11.4, -7.6, -3.8, -2.0, 2.0, 5.8, 9.2, 11.4]) addBox([gx, 4.10, wallZ], [0.22, 8.20, 0.26], T.metal);
    addBox([0, 8.20, wallZ], [23.2, 0.28, 0.34], T.metal);
    addBox([0, 5.60, wallZ], [23.2, 0.20, 0.24], T.metal);
    addBox([0, 1.10, wallZ], [23.2, 0.22, 0.26], T.metal);
    // 顶部坡面铁艺屋架与纵脊梁（半敞开剖面，极具温室建筑感且绝不遮挡植物！）
    addBox([0, 9.55, -5.20], [23.2, 0.24, 0.26], T.metal); // 顶部脊梁
    for (const gx of [-11.4, -5.8, 0.0, 5.8, 11.4]) {
      addBox([gx, 8.88, -6.70], [0.18, 0.22, 3.40], T.metal, { rot: [-0.42, 0, 0] });
    }
    // 右侧通透铁艺骨架边墙
    for (const rz of [-4.2, -0.2, 3.8]) addBox([11.40, 4.10, rz], [0.22, 8.20, 0.24], T.metal);
    addBox([11.40, 8.20, -2.20], [0.26, 0.26, 12.20], T.metal);
    addBox([11.40, 5.60, -2.20], [0.22, 0.18, 12.20], T.metal);
    // 中央双开玻璃门 + 门把手 + 右上旋转换气扇（part: 11 持续旋转！）
    addBox([0, 2.90, wallZ], [3.90, 5.80, 0.22], T.ghGlass, { stretch: true });
    addBox([0, 2.90, wallZ + 0.12], [0.16, 5.80, 0.18], T.metal);
    addBox([8.60, 6.20, wallZ + 0.18], [2.05, 2.05, 0.32], T.fanTeal, { stretch: true });
    for (let i = 0; i < 3; i++) {
      addBox([8.60, 6.20, wallZ + 0.38], [1.45, 0.22, 0.10], T.metal,
        { rot: [0, 0, i * Math.PI / 3], part: 11, pivot: [8.60, 6.20, wallZ + 0.38] });
    }
    // 两盏温暖垂吊植物生长灯 + 4 只垂吊藤蔓花篮（随气流微摆 part: 8！）
    for (const lx of [-5.80, 5.80]) {
      addBox([lx, 7.65, -4.60], [0.10, 2.60, 0.10], T.metal);
      addBox([lx, 6.25, -4.60], [2.20, 0.36, 1.65], T.darkWood);
      addBox([lx, 6.00, -4.60], [1.75, 0.18, 1.25], T.lantern, { tag: 5, stretch: true });
    }
    for (const [hx, hz] of [[-9.2, -5.0], [-2.8, -5.2], [2.8, -5.2], [9.2, -5.0]]) {
      const hp = [hx, 8.6, hz];
      addBox([hx, 7.65, hz], [0.06, 1.90, 0.06], T.metal, { part: 8, pivot: hp });
      addBox([hx, 6.55, hz], [0.95, 0.56, 0.95], T.roof,  { part: 8, pivot: hp });
      addBox([hx, 6.95, hz], [1.35, 0.45, 1.35], T.leaf,  { tag: 2, part: 8, pivot: hp });
      addBox([hx - 0.52, 6.15, hz + 0.25], [0.16, 1.05, 0.16], T.leaf, { tag: 2, part: 8, pivot: hp });
      addBox([hx + 0.48, 6.05, hz - 0.20], [0.16, 1.20, 0.16], T.leaf, { tag: 2, part: 8, pivot: hp });
    }
    // 左右双层育苗花架（形态丰富的热带蕨类、龟背竹、红陶盆花朵与育苗盘，不再千篇一律！）
    function addPlantBench(bx, bz) {
      addBox([bx, 2.35, bz], [7.60, 0.20, 2.15], T.wood);
      addBox([bx, 1.05, bz + 0.65], [7.60, 0.20, 2.15], T.wood);
      for (const ox of [-3.5, 0.0, 3.5]) addBox([bx + ox, 1.18, bz], [0.20, 2.35, 2.00], T.darkWood);
      for (let i = -2; i <= 2; i++) {
        const px = bx + i * 1.48;
        // 上层：交替摆放赤陶花盆+宽叶/花簇
        addBox([px, 2.74, bz], [0.76, 0.62, 0.76], T.roof);
        if ((i + 2) % 3 === 0) {
          addBox([px, 3.42, bz], [1.25, 0.92, 1.15], T.leaf, { tag: 2 });
          addBox([px + 0.18, 3.92, bz], [0.34, 0.30, 0.34], i < 0 ? T.flowerP : T.flowerY);
        } else if ((i + 2) % 3 === 1) {
          addBox([px, 3.22, bz], [0.95, 1.15, 0.95], T.potPlant, { stretch: true });
        } else {
          addBox([px, 3.28, bz], [1.10, 0.70, 1.05], T.pineForest, { tag: 2 });
          addBox([px, 3.72, bz], [0.72, 0.42, 0.72], T.flowerP);
        }
        // 下层：高低错落盆栽与育苗盘
        addBox([px, 1.48, bz + 0.65], [0.82, 0.68, 0.82], i % 2 === 0 ? T.potPlant : T.roof, { stretch: true });
        if (i % 2 !== 0) addBox([px, 2.02, bz + 0.65], [1.18, 0.56, 1.05], T.leaf, { tag: 2 });
      }
    }
    addPlantBench(-7.40, -4.80);
    addPlantBench( 7.40, -4.80);
    // 中央园艺木工作台（双层台面 + 龟背竹盆栽 + 长嘴铁浇水壶 + 空红陶盆叠放 + 种子袋）+ 角落木雨水桶
    addBox([0.0, 1.24, -1.60], [4.80, 0.20, 2.15], T.wood);
    addBox([0.0, 0.45, -1.60], [4.40, 0.14, 1.85], T.wood);
    for (const [ox, oz] of [[-2.1,-0.85],[2.1,-0.85],[-2.1,0.85],[2.1,0.85]]) addBox([ox, 0.62, -1.60 + oz], [0.20, 1.24, 0.20], T.darkWood);
    addBox([-1.15, 1.62, -1.60], [0.78, 0.62, 0.78], T.roof);
    addBox([-1.15, 2.26, -1.60], [1.35, 0.92, 1.20], T.leaf, { tag: 2 });
    addBox([ 0.25, 1.66, -1.55], [0.75, 0.66, 0.75], T.potPlant, { stretch: true });
    // 长嘴浇水壶（壶身 + 斜嘴 + 提手）
    addBox([ 1.55, 1.62, -1.55], [0.68, 0.56, 0.58], T.bikeTeal);
    addBox([ 2.08, 1.72, -1.55], [0.58, 0.12, 0.12], T.bikeTeal, { rot: [0, 0, 0.42] });
    addBox([ 1.15, 1.68, -1.55], [0.16, 0.42, 0.14], T.metal);
    // 角落木箍蓄水桶 + 叠放红陶花盆
    addBox([-10.2, 0.95, 3.60], [1.75, 1.90, 1.75], T.darkWood);
    addBox([-10.2, 1.85, 3.60], [1.45, 0.14, 1.45], T.ghGlass);
    for (const [px, py] of [[-7.8, 0.35], [-7.8, 0.78], [-6.7, 0.35]]) {
      addBox([px, py, 3.60], [0.74, 0.52, 0.74], T.roof);
    }
  }

  /* ==================== 19. 山间露天温泉 (HOTSPRING) ==================== */
  function buildHotspringSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], dirt: [7,0], stone: [10,0], lantern: [14,0],
      plaster: [7,1], smoke: [4,2], mtnFar: [8,2], lhWhite: [10,5], pineForest: [3,5],
      teaRoof: [5,7], shoji: [6,7], lanternStone: [11,7], bambooRod: [12,7],
      kettleCast: [14,6], onsenWater: [13,10], grassSide: [6,0], fire: [15,1], bikeTeal: [5,4],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 温泉石地底座 + 中央宽阔乳青冒气露天汤池（tag: 17 实时温泉水波涟漪！）
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.grassSide, T.grassSide, T.dirt, T.darkWood, T.grassSide, T.grassSide]);
    addBox([-1.20, 0.02, -0.40], [14.40, 0.04, 11.20], T.onsenWater, { tag: 17 });
    addBox([-1.20, 0.02, -0.40], [11.60, 0.04, 13.20], T.onsenWater, { tag: 17 });
    // 入池石阶
    addBox([3.20, 0.10, 4.60], [2.40, 0.20, 1.15], T.lanternStone);
    addBox([2.60, 0.02, 3.60], [2.20, 0.14, 0.95], T.lanternStone);
    // 环绕汤池的天然错落火山岩与扁平青石（大小起伏有机堆叠，告别整齐方石！）
    for (const [rx, rz, rw, rh, rd] of [
      [-8.6,-3.8,2.2,1.35,1.8],[-9.1,0.4,2.4,1.65,1.9],[-8.0,4.6,2.1,1.05,1.7],[-5.6,6.1,1.8,0.72,1.5],
      [-2.8,6.5,2.2,0.88,1.5],[ 0.4,6.4,1.9,0.78,1.4],[ 5.2,5.0,2.1,1.15,1.7],[ 6.3,1.2,2.0,1.25,1.8],
      [ 5.6,-3.5,2.2,1.45,1.7],[ 1.6,-6.3,2.4,1.50,1.9],[-3.2,-6.5,2.5,1.65,1.8],[-6.8,-5.7,2.0,1.20,1.6],
    ]) {
      addBox([rx, rh * 0.48, rz], [rw, rh, rd], T.stone, { rot: [0, rx * 0.37, 0] });
      if (rh > 1.25) addBox([rx + 0.35, rh * 0.32, rz + 0.45], [rw * 0.65, rh * 0.65, rd * 0.68], T.lanternStone, { rot: [0, rx * 0.8, 0] });
    }
    // 温泉竹制引水笕（带真实倾泻温泉水柱 tag: 16！）+ 丰富升腾热雾（part: 6 / 7）
    addBox([-8.8, 0.95, -2.6], [0.24, 1.85, 0.24], T.bambooRod);
    addBox([-7.6, 1.25, -2.6], [2.15, 0.24, 0.24], T.bambooRod, { rot: [0, 0, -0.18] });
    addBox([-6.6, 0.56, -2.6], [0.20, 1.05, 0.20], T.onsenWater, { tag: 16 });
    for (const [sx, sz, p, sc] of [
      [-5.2,-2.2,6,1.25],[-1.8,-0.6,7,1.40],[1.6,0.8,6,1.20],[-2.0,-3.8,7,1.35],[3.2,-2.0,6,1.15],[0.2,2.8,7,1.10],
    ]) {
      addBox([sx, 0.85, sz], [sc, 0.42, sc * 0.92], T.smoke, { part: p, pivot: [sx, 0.35, sz], tag: 7 });
    }
    // 左右春日石灯笼 + 双杆木毛巾架 + 泡汤原木长凳 + 桧木桶与清酒浮盘 + 炭火煮茶炉
    for (const [lx, lz] of [[-8.6, 1.2], [5.8, -1.8]]) {
      addBox([lx, 0.95, lz], [0.46, 1.90, 0.46], T.lanternStone);
      addBox([lx, 1.95, lz], [0.78, 0.62, 0.78], T.lantern, { tag: 5, stretch: true });
      addSceneCone(lx, 2.28, lz, 0.98, 0.98, 0.62, 4, T.lanternStone, 3);
    }
    for (const ox of [-11.0, -9.4]) addBox([ox, 0.65, 7.6], [0.16, 1.30, 0.16], T.darkWood);
    addBox([-10.2, 1.22, 7.6], [1.95, 0.12, 0.16], T.wood);
    addBox([-10.55, 0.78, 7.6], [0.62, 0.92, 0.22], T.lhWhite); // 白毛巾
    addBox([ -9.85, 0.82, 7.6], [0.56, 0.84, 0.22], T.bikeTeal); // 青蓝浴衣巾
    addBox([ 8.4, 0.52, 8.2], [3.80, 0.22, 1.05], T.wood);
    for (const ox of [6.8, 10.0]) addBox([ox, 0.26, 8.2], [0.22, 0.52, 0.90], T.darkWood);
    addBox([ 8.2, 0.58, 5.6], [1.15, 0.88, 1.15], T.wood);      // 桧木桶
    addBox([ 8.2, 0.94, 5.6], [0.92, 0.14, 0.92], T.onsenWater, { tag: 17 });
    addBox([-0.6, 0.10, 1.4], [0.95, 0.10, 0.68], T.wood, { part: 2, pivot: [-0.6, 0.05, 1.4] }); // 水面漂浮清酒木托盘
    addBox([-0.8, 0.34, 1.4], [0.22, 0.38, 0.22], T.lhWhite, { part: 2, pivot: [-0.6, 0.05, 1.4] });
    // 炭火煮茶炉（带发光红炭火）
    addBox([ 9.5, 0.45, 2.6], [1.45, 0.72, 1.45], T.stone);
    addBox([ 9.5, 0.84, 2.6], [0.92, 0.16, 0.92], T.fire, { part: 5, pivot: [9.5, 0.82, 2.6], tag: 6, stretch: true });
    addBox([ 9.5, 1.24, 2.6], [0.82, 0.72, 0.82], T.kettleCast);
    // 右后方日式温泉旅馆（木缘侧游廊 + 暖光障子门 + 双挂灯 + 覆雪青瓦歇山坡顶！）
    const ryX = 8.40, ryZ = -6.80;
    addBox([ryX, 0.24, ryZ + 0.65], [8.60, 0.48, 6.40], T.darkWood); // 缘侧木台
    addBox([ryX, 1.95, ryZ], [7.80, 3.40, 5.20], T.wood);
    addBox([ryX - 1.6, 1.95, ryZ + 2.62], [2.85, 2.25, 0.14], T.shoji, { stretch: true, tag: 14 });
    addBox([ryX + 2.0, 1.95, ryZ + 2.62], [2.15, 2.25, 0.14], T.shoji, { stretch: true, tag: 14 });
    for (const ox of [-3.9, 3.9]) addBox([ryX + ox, 1.95, ryZ + 3.45], [0.22, 3.40, 0.22], T.darkWood);
    addBox([ryX - 2.8, 3.10, ryZ + 3.45], [0.46, 0.66, 0.46], T.lantern, { tag: 5, stretch: true });
    addBox([ryX + 2.8, 3.10, ryZ + 3.45], [0.46, 0.66, 0.46], T.lantern, { tag: 5, stretch: true });
    addBox([ryX, 3.78, ryZ + 0.40], [9.60, 0.36, 7.20], T.teaRoof, { tag: 3 });
    addScenePitchedRoof(ryX, 3.96, ryZ + 0.20, 9.00, 6.40, 1.85, T.teaRoof, 3);
    // 后方雪顶双峰与层次冷杉林
    addSceneRidgeHill(-5.8, 6.4, -13.8, 6.0, 6.0, 2.8, T.lhWhite, 9, -10.8);
    addSceneRidgeHill( 2.2, 7.0, -13.9, 6.5, 6.5, 2.8, T.lhWhite, 9, -10.8);
    for (const [px0, pz0, h] of [[-11.2,-10.2,4.6],[-9.0,-11.2,5.0],[-5.8,-10.6,4.0],[-3.0,-10.5,4.2],[1.2,-10.8,4.4]]) {
      addBox([px0, 0.45, pz0], [0.32, 0.90, 0.32], T.darkWood);
      addSceneCone(px0, 0.85, pz0, 1.25, 1.25, h * 0.62, 6, T.pineForest, 2);
      addSceneCone(px0, 0.85 + h * 0.36, pz0, 0.92, 0.92, h * 0.56, 6, T.pineForest, 2);
    }
  }

  /* ==================== 20. 深海海底隧道 (DEEP) ==================== */
  function buildDeepSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      metal: [15,0], step: [4,0], bikeTeal: [5,4], openBook: [7,8], lantern: [14,0],
      spaceWall: [8,9], spaceConsole: [10,9], spacePlinth: [15,9], trainLight: [6,9],
      deepGlass: [14,10], deepFloor: [15,10], shroomPurple: [1,12], shroomTeal: [2,12],
      roof: [1,0], darkWood: [3,0], lhWhite: [10,5],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 底座：深海海底观测舱钢板地板（Z ∈ [-8.2, +11.0]）+ 舱外深蓝海床、水藻与荧光生物（Z ∈ [-15.0, -8.2]）
    addBox([0, -0.70, 1.40], [BOARD_SIZE, 1.40, 19.20],
      [T.spacePlinth, T.spacePlinth, T.deepFloor, T.metal, T.spacePlinth, T.spacePlinth]);
    addBox([0, -0.76, -11.60], [BOARD_SIZE, 1.28, 6.80],
      [T.spacePlinth, T.spacePlinth, T.deepGlass, T.metal, T.spacePlinth, T.spacePlinth], { tag: 17 });
    // 海床暗礁丘陵 + 摇曳深海海带（part: 8）+ 圆穹顶发光水母（addSceneDome）+ 蝠鲼 + 迷你深海潜航器！
    addSceneRidgeHill(-7.8, 2.4, -14.0, 5.2, 5.2, 2.2, T.spacePlinth, 0, -11.5);
    addSceneRidgeHill( 6.8, 2.6, -14.0, 5.5, 5.5, 2.2, T.spacePlinth, 0, -11.5);
    for (const [kx, kz, kh] of [[-7.2,-10.8,3.6],[-5.8,-11.6,4.2],[-1.6,-12.2,3.4],[3.6,-11.4,4.0],[6.4,-10.8,3.2]]) {
      addBox([kx, kh * 0.5, kz], [0.22, kh, 0.22], T.shroomTeal, { tag: 15, part: 8, pivot: [kx, 0.0, kz] });
    }
    // 3 只圆伞盖发光荧光水母（穹顶伞盖 + 4 条摇曳荧光触须）
    for (const [jx, jy, jz, jr] of [[-5.2, 4.3, -11.4, 1.05], [0.2, 5.0, -11.8, 1.20], [5.0, 5.6, -11.2, 0.95]]) {
      addSceneDome(jx, jy, jz, jr, jr, jr * 0.78, 8, T.shroomPurple, 15);
      for (const [tx, tz, th] of [[-0.42, 0.15, 1.65], [-0.14, -0.18, 2.05], [0.18, 0.16, 1.85], [0.42, -0.14, 1.55]]) {
        addBox([jx + tx, jy - th * 0.48, jz + tz], [0.10, th, 0.10], T.spaceConsole, { tag: 15, part: 2, pivot: [jx, jy, jz] });
      }
    }
    // 滑翔深海蝠鲼（展翅优雅身姿）
    const mx = -2.2, my = 3.2, mz = -10.8;
    addBox([mx, my, mz], [1.45, 0.24, 1.15], T.bikeTeal, { part: 2, pivot: [mx, my, mz] });
    addBox([mx - 1.15, my + 0.10, mz], [1.15, 0.14, 0.85], T.bikeTeal, { rot: [0, 0, 0.18], part: 2, pivot: [mx, my, mz] });
    addBox([mx + 1.15, my + 0.10, mz], [1.15, 0.14, 0.85], T.bikeTeal, { rot: [0, 0, -0.18], part: 2, pivot: [mx, my, mz] });
    // 深海探索潜航器（红白艇身 + 指挥塔 + 探照灯 + 尾部旋转螺旋桨 part: 11！）
    const sbX = 5.8, sbY = 2.9, sbZ = -11.0;
    addBox([sbX, sbY, sbZ], [2.35, 1.15, 1.15], T.roof, { part: 2, pivot: [sbX, sbY, sbZ] });
    addBox([sbX - 0.15, sbY + 0.78, sbZ], [0.78, 0.56, 0.72], T.step, { part: 2, pivot: [sbX, sbY, sbZ] });
    addBox([sbX - 1.24, sbY, sbZ], [0.28, 0.58, 0.58], T.lantern, { tag: 5, stretch: true, part: 2, pivot: [sbX, sbY, sbZ] });
    addBox([sbX + 1.38, sbY, sbZ], [0.18, 0.75, 0.18], T.metal, { part: 11, pivot: [sbX + 1.38, sbY, sbZ] });
    // L 型耐压全景观察舱壁（八角倒角耐压主窗 + 顶部耐压肋梁 + 右侧全景窗）
    const wallZ = -8.20, wallH = 8.40;
    addBox([-10.20, wallH * 0.5, wallZ], [4.00, wallH, 0.68], T.spaceWall);
    addBox([  0.00, 1.10, wallZ], [16.40, 2.20, 0.68], T.spaceWall);
    addBox([  0.00, 7.60, wallZ], [16.40, 1.60, 0.68], T.spaceWall);
    addBox([ 10.20, wallH * 0.5, wallZ], [4.00, wallH, 0.68], T.spaceWall);
    addBox([ 11.80, wallH * 0.5, -2.00], [0.64, wallH, 12.80], T.spaceWall);
    // 主观察窗八角耐压钢框与倒角加强筋
    addBox([ 0.0, 2.20, wallZ + 0.14], [16.8, 0.34, 0.90], T.metal);
    addBox([ 0.0, 6.80, wallZ + 0.14], [16.8, 0.34, 0.90], T.metal);
    for (const [cx0, cy0, rz] of [[-7.6,2.75,-0.785],[7.6,2.75,0.785],[-7.6,6.25,0.785],[7.6,6.25,-0.785]]) {
      addBox([cx0, cy0, wallZ + 0.14], [1.45, 0.30, 0.92], T.metal, { rot: [0, 0, rz] });
    }
    addBox([ 11.45, 4.40, -3.00], [0.22, 4.80, 7.20], T.deepGlass, { stretch: true });
    addBox([ 11.38, 6.85, -3.00], [0.34, 0.28, 7.60], T.metal);
    addBox([ 11.38, 1.95, -3.00], [0.34, 0.28, 7.60], T.metal);
    for (const lx of [-5.2, 4.8]) addBox([lx, 8.05, wallZ + 1.05], [4.60, 0.24, 0.44], T.trainLight, { tag: 5, stretch: true });
    // 地板钢格栅通道
    for (const gx of [-4.6, 2.2]) addBox([gx, 0.02, 1.2], [0.42, 0.04, 15.2], T.metal);
    // 室内深海站设备：左潜水服储物柜（带青蓝潜水服+黄铜头盔）+ 四辐铜阀轮、观景沙发、荧光标本架、声呐台与科考桌
    addBox([-8.4, 2.05, wallZ + 1.35], [3.50, 3.70, 1.65], T.spaceWall);
    addBox([-8.8, 2.05, wallZ + 2.20], [1.15, 2.15, 0.22], T.bikeTeal); // 潜水服躯干
    addBox([-8.8, 3.32, wallZ + 2.22], [0.68, 0.68, 0.68], T.step);     // 黄铜潜水头盔
    addBox([-8.8, 3.32, wallZ + 2.58], [0.34, 0.34, 0.10], T.spaceConsole, { tag: 15 });
    for (let i = 0; i < 4; i++) {
      addBox([-10.5, 2.35, wallZ + 1.80], [1.28, 0.18, 0.18], T.step, { rot: [0, 0, i * Math.PI / 4] });
    }
    // 中央带扶手观景双人沙发 + 矮茶几
    addBox([-1.2, 0.68, -1.80], [5.00, 0.72, 2.10], T.bikeTeal);
    addBox([-1.2, 1.55, -2.65], [5.00, 1.25, 0.44], T.bikeTeal, { rot: [-0.12, 0, 0] });
    for (const ox of [-2.45, 2.45]) addBox([-1.2 + ox, 1.08, -1.80], [0.36, 0.72, 2.10], T.bikeTeal);
    addBox([-1.2, 0.46, 0.45], [3.20, 0.16, 1.25], T.metal);
    // 标本实验台 + 4 只发光荧光深海生物标本罐
    addBox([ 5.2, 1.25, wallZ + 1.45], [3.50, 0.18, 1.55], T.metal);
    for (const ox of [-1.5, 1.5]) addBox([5.2 + ox, 0.62, wallZ + 1.45], [0.18, 1.24, 1.35], T.metal);
    for (const [ox, col] of [[-1.1, T.spaceConsole], [-0.36, T.shroomPurple], [0.36, T.shroomTeal], [1.1, T.spaceConsole]]) {
      addBox([5.2 + ox, 1.78, wallZ + 1.45], [0.50, 0.84, 0.50], col, { tag: 15 });
      addBox([5.2 + ox, 2.24, wallZ + 1.45], [0.54, 0.12, 0.54], T.step);
    }
    // 右侧声呐控制台 + 前景科考日志桌
    addBox([ 9.2, 1.15, -3.20], [2.90, 2.25, 2.45], T.spaceWall);
    addBox([ 9.2, 2.75, -3.50], [2.45, 1.48, 0.55], T.spaceConsole, { tag: 15, stretch: true });
    addBox([ 9.2, 2.02, -2.35], [2.30, 0.18, 0.75], T.spaceConsole, { rot: [0.28, 0, 0], tag: 15 });
    addBox([ 6.6, 0.92, 4.80], [2.80, 0.20, 1.75], T.spaceWall);
    for (const [ox, oz] of [[-1.2,-0.7],[1.2,-0.7],[-1.2,0.7],[1.2,0.7]]) addBox([6.6 + ox, 0.46, 4.80 + oz], [0.16, 0.92, 0.16], T.metal);
    addBox([ 6.6, 1.08, 4.80], [1.85, 0.12, 1.25], T.openBook, { stretch: true });
  }

  /* ==================== 21. 老式印刷工坊 (PRINTSHOP) ==================== */
  function buildPrintshopSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], roof: [1,0], darkWood: [3,0], step: [4,0], grassTop: [5,0],
      lantern: [14,0], metal: [15,0], plaster: [7,1], leaf: [12,1], mtnFar: [8,2],
      floorPlank: [1,6], rugRed: [4,6], rugCream: [3,6], clockTall: [11,6], studySide: [15,8],
      lampGreen: [4,8], openBook: [7,8], pressGreen: [0,11], printWall: [1,11], printPoster: [2,11],
      win: [8,1], bikeTeal: [5,4], lhWhite: [10,5],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 底座：温暖老木地板 + 窗外欧式小镇尖顶屋（addScenePitchedRoof）与青山
    addBox([0, -0.70, 1.40], [BOARD_SIZE, 1.40, 19.20],
      [T.studySide, T.studySide, T.floorPlank, T.darkWood, T.studySide, T.studySide]);
    addBox([0, -0.72, -11.60], [BOARD_SIZE, 1.36, 6.80],
      [T.studySide, T.studySide, T.grassTop, T.darkWood, T.studySide, T.studySide]);
    addSceneRidgeHill(-6.5, 4.8, -14.1, 6.0, 6.0, 2.2, T.mtnFar, 9, -11.8);
    for (const [hx, hw, hh, rc] of [[-9.0, 2.5, 3.0, T.roof], [-5.2, 2.8, 3.4, T.metal], [-2.2, 2.2, 2.6, T.roof]]) {
      addBox([hx, hh * 0.5, -11.6], [hw, hh, 2.1], T.plaster);
      addScenePitchedRoof(hx, hh, -11.6, hw + 0.45, 2.50, 1.35, rc, 3);
      addBox([hx, hh * 0.55, -10.52], [0.75, 0.82, 0.08], T.win, { stretch: true, tag: 4 });
    }
    // L 型工坊剖面墙（左大木窗 X ∈ [-10.2, -2.0], Y ∈ [3.2, 7.0]）
    const wallZ = -8.20, wallH = 8.40;
    addBox([-11.30, wallH * 0.5, wallZ], [2.20, wallH, 0.58], T.printWall);
    addBox([ -6.10, 1.60, wallZ], [8.20, 3.20, 0.58], T.printWall);
    addBox([ -6.10, 7.70, wallZ], [8.20, 1.40, 0.58], T.printWall);
    addBox([  4.90, wallH * 0.5, wallZ], [13.80, wallH, 0.58], T.printWall);
    addBox([ 11.80, wallH * 0.5, -2.00], [0.58, wallH, 12.80], T.printWall);
    addBox([-6.10, 3.22, wallZ + 0.16], [8.50, 0.24, 0.76], T.darkWood);
    addBox([-6.10, 7.00, wallZ + 0.14], [8.50, 0.22, 0.68], T.darkWood);
    for (const wx of [-8.1, -6.1, -4.1]) addBox([wx, 5.10, wallZ + 0.08], [0.16, 3.80, 0.20], T.darkWood);
    addBox([-6.10, 5.10, wallZ + 0.08], [8.20, 0.16, 0.20], T.darkWood);
    // 落地摆钟 + 油墨瓶壁架 + 晾晒铁丝绳上用木夹挂起的 4 张随风微晃版画样张（part: 8）
    addBox([0.30, 5.45, wallZ + 0.44], [1.45, 2.85, 0.36], [T.darkWood, T.darkWood, T.darkWood, T.darkWood, T.clockTall, T.darkWood], { stretch: true });
    addBox([6.40, 6.95, wallZ + 0.46], [8.80, 0.06, 0.06], T.metal); // 晾晒绳
    for (const [px, ph] of [[3.2, 2.1], [5.4, 1.9], [7.5, 2.05], [9.6, 1.75]]) {
      addBox([px, 6.92, wallZ + 0.46], [0.18, 0.24, 0.14], T.wood); // 木晾衣夹
      addBox([px, 5.82, wallZ + 0.46], [1.48, ph, 0.08], T.printPoster, { stretch: true, part: 8, pivot: [px, 6.92, wallZ + 0.46] });
    }
    // 墙面油墨颜料瓶架
    addBox([6.40, 3.85, wallZ + 0.65], [6.80, 0.16, 0.72], T.wood);
    for (const [bx, col] of [[3.8, T.roof], [4.5, T.bikeTeal], [5.2, T.darkWood], [5.9, T.step], [6.6, T.roof], [7.3, T.pressGreen]]) {
      addBox([bx, 4.22, wallZ + 0.68], [0.38, 0.56, 0.38], col);
      addBox([bx, 4.56, wallZ + 0.68], [0.22, 0.14, 0.22], T.metal);
    }
    // 左侧活字铅字抽屉柜（带分层木抽屉与铜拉手 + 倾斜排字盘！）
    addBox([-7.60, 1.45, wallZ + 1.75], [5.60, 2.90, 2.25], T.wood);
    for (const dy of [0.55, 1.15, 1.75, 2.35]) {
      addBox([-7.60, dy, wallZ + 2.90], [5.10, 0.42, 0.08], T.darkWood);
      for (const hx of [-9.0, -6.2]) addBox([hx, dy, wallZ + 2.98], [0.36, 0.10, 0.10], T.step);
    }
    addBox([-7.60, 3.12, wallZ + 1.75], [4.80, 0.18, 1.65], T.metal, { rot: [0.18, 0, 0] }); // 倾斜铅字盘
    // 中央制版校样木桌 + 精致银行家绿罩台灯（黄铜底座+曲臂+绿罩+暖灯泡）+ 滚墨辊
    addBox([-1.40, 1.55, -2.80], [5.40, 0.22, 2.40], T.wood);
    addBox([-1.40, 0.58, -2.80], [4.90, 0.14, 1.95], T.darkWood);
    for (const [ox, oz] of [[-2.4,-0.9],[2.4,-0.9],[-2.4,0.9],[2.4,0.9]]) addBox([-1.4 + ox, 0.78, -2.8 + oz], [0.18, 1.56, 0.18], T.darkWood);
    addBox([-1.10, 1.70, -2.70], [1.95, 0.10, 1.25], T.openBook, { stretch: true });
    addBox([ 0.55, 1.76, -2.65], [0.68, 0.22, 0.22], T.metal); // 油墨滚轮
    addBox([-2.75, 1.72, -3.05], [0.56, 0.14, 0.56], T.step);  // 台灯铜座
    addBox([-2.75, 2.15, -3.05], [0.12, 0.78, 0.12], T.step, { rot: [0, 0, -0.22] });
    addBox([-2.55, 2.58, -3.05], [0.95, 0.42, 0.65], T.lampGreen);
    addBox([-2.55, 2.34, -3.05], [0.52, 0.20, 0.40], T.lantern, { tag: 5, stretch: true });
    // 右侧标志性墨绿铸铁活版大印刷机（阶梯底座 + 双立柱 + 送纸木台 + 曲柄连杆 + 连续旋转黄铜大飞轮 part: 11！）
    const prX = 5.40, prZ = -3.40;
    addBox([prX, 0.30, prZ], [4.90, 0.60, 2.95], T.metal);
    addBox([prX, 1.15, prZ], [4.40, 1.35, 2.60], T.pressGreen);
    addBox([prX - 1.55, 2.15, prZ + 0.95], [1.95, 0.18, 1.55], T.wood, { rot: [0.18, 0, 0] }); // 送纸木台
    for (const ox of [-1.25, 1.25]) addBox([prX + ox, 3.15, prZ], [0.62, 2.85, 1.65], T.pressGreen);
    addBox([prX, 3.05, prZ], [1.95, 0.75, 1.45], T.metal); // 压印压盘
    addBox([prX, 4.65, prZ], [3.55, 0.48, 1.98], T.pressGreen);
    // 连续旋转八辐黄铜大飞轮（part: 11 + 外圈轮辋！）
    const fwX = prX + 2.58, fwY = 2.95, fwZ = prZ;
    for (let i = 0; i < 4; i++) {
      addBox([fwX, fwY, fwZ], [2.95, 0.20, 0.26], T.step, { rot: [0, 0, i * Math.PI / 4], part: 11, pivot: [fwX, fwY, fwZ] });
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox([fwX + Math.cos(a) * 1.40, fwY + Math.sin(a) * 1.40, fwZ], [0.24, 1.18, 0.30],
        T.pressGreen, { rot: [0, 0, a], part: 11, pivot: [fwX, fwY, fwZ] });
    }
    // 成品白纸推车 + 前景红波斯地毯
    addBox([prX + 4.4, 0.78, -1.6], [2.05, 0.86, 1.70], T.wood);
    addBox([prX + 4.4, 1.48, -1.6], [1.62, 0.58, 1.34], T.lhWhite);
    addBox([prX + 4.4, 1.88, -1.6], [1.45, 0.24, 1.20], T.printPoster, { stretch: true });
    addBox([0.50, 0.03, 4.60], [10.4, 0.05, 5.20], T.rugRed);
  }

  /* ==================== 22. 溶洞地下河 (KARST) ==================== */
  function buildKarstSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], stone: [10,0], lantern: [14,0], metal: [15,0], step: [4,0],
      openBook: [7,8], plinthSide: [2,3], karstRock: [3,11], karstWater: [4,11], spaceConsole: [10,9],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 溶洞底座：前景岩石步道（Z ∈ [3.6, +11.0]）+ 中后部幽青流动地下暗河（tag: 16 实时流动！）
    addBox([0, -0.70, 7.30], [BOARD_SIZE, 1.40, 7.40],
      [T.plinthSide, T.plinthSide, T.stone, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.84, -5.70], [BOARD_SIZE, 1.12, 18.60],
      [T.plinthSide, T.plinthSide, T.karstWater, T.darkWood, T.plinthSide, T.plinthSide], { tag: 16 });
    // 天然错落喀斯特溶洞岩壁拱穹（告别平直横梁！用层叠高低嶙峋岩块围合拱顶！）
    addSceneRidgeHill(-9.6, 8.2, -13.6, 4.6, 5.4, 4.0, T.karstRock, 0, -9.0);
    addSceneRidgeHill( 9.6, 8.6, -13.6, 5.4, 4.6, 4.0, T.karstRock, 0, -9.0);
    for (const [ax, ay, az, aw, ah, ad, rz] of [
      [-9.2, 6.8, -13.4, 5.2, 2.2, 3.2,  0.22],
      [-4.6, 7.8, -13.6, 5.6, 2.0, 2.8,  0.10],
      [ 0.0, 8.2, -13.7, 6.2, 1.9, 2.6,  0.00],
      [ 4.6, 7.7, -13.6, 5.6, 2.0, 2.8, -0.10],
      [ 9.2, 6.7, -13.4, 5.2, 2.2, 3.2, -0.22],
    ]) {
      addBox([ax, ay, az], [aw, ah, ad], T.karstRock, { rot: [0, 0, rz] });
    }
    // 14 根真实倒悬钟乳石群（addSceneInvertedCone！高低参差垂悬于溶洞拱顶！）
    for (const [cx0, cy0, cz0, cr, ch] of [
      [-10.2, 6.6, -12.4, 0.65, 2.8], [-8.0, 7.1, -12.8, 0.52, 2.4], [-6.2, 7.5, -13.0, 0.72, 3.2],
      [ -4.0, 7.7, -13.2, 0.48, 2.1], [-2.2, 7.9, -13.3, 0.62, 2.9], [-0.4, 8.0, -13.2, 0.42, 1.8],
      [  1.2, 8.0, -13.3, 0.68, 3.1], [ 3.0, 7.8, -13.1, 0.50, 2.2], [ 4.8, 7.6, -13.0, 0.74, 3.3],
      [  6.6, 7.3, -12.8, 0.55, 2.5], [ 8.4, 6.9, -12.6, 0.66, 2.9], [10.4, 6.5, -12.2, 0.58, 2.6],
      [ -5.2, 7.3, -11.9, 0.44, 1.9], [ 5.6, 7.2, -11.9, 0.46, 2.0],
    ]) {
      addSceneInvertedCone(cx0, cy0, cz0, cr, ch, 6, T.karstRock, 0);
    }
    // 水中拔地而起的雄奇喀斯特石笋与石柱群
    for (const [sx, sz, r, h] of [
      [-10.2,-3.2,1.25,6.8],[-7.8,-8.8,1.35,7.4],[7.6,-3.8,1.30,7.2],[10.4,-8.2,1.40,7.6],
      [-4.2,-7.5,0.82,3.8],[ 3.5,-6.5,0.90,4.4],[5.8, 1.8,1.20,4.2],[-1.6, 4.2,0.74,2.2],
      [ 0.4,-9.6,0.75,3.2],[-6.0,-5.4,0.68,2.6],
    ]) {
      addSceneCone(sx, 0.0, sz, r, r, h, 6, T.karstRock, 0);
    }
    // 左侧四阶层叠有机钙华池（碧蓝涟漪池水 tag: 17！）
    for (const [tx, ty, tz, tw, td] of [
      [-7.8, 0.22, 1.5, 4.2, 1.85], [-8.2, 0.58, 0.2, 3.5, 1.65],
      [-8.5, 0.96,-0.9, 2.8, 1.45], [-8.8, 1.32,-1.8, 2.1, 1.25],
    ]) {
      addBox([tx, ty, tz], [tw, 0.38, td], T.karstRock, { rot: [0, 0.14, 0] });
      addBox([tx, ty + 0.16, tz], [tw - 0.48, 0.12, td - 0.42], T.karstWater, { rot: [0, 0.14, 0], tag: 17 });
    }
    // 发光蓝晶簇 + 步道护栏木桩绳索 + 指路木牌、营灯、科考桌椅与三脚架探照灯
    for (const [cx0, cz0, ch] of [[-5.6, 3.4, 0.85], [-5.2, 3.6, 0.55], [7.8, 3.5, 0.72]]) {
      addSceneCone(cx0, 0.0, cz0, 0.24, 0.24, ch, 5, T.spaceConsole, 15);
    }
    for (const rx of [-10.8, -6.8, -2.4, 2.6, 7.2, 11.0]) {
      addBox([rx, 0.52, 3.72], [0.16, 1.05, 0.16], T.darkWood);
    }
    addBox([0.0, 0.88, 3.72], [22.0, 0.08, 0.08], T.step); // 步道安全护绳
    addBox([-9.8, 1.15, 4.8], [0.18, 2.30, 0.18], T.darkWood);
    addBox([-9.3, 1.88, 4.8], [1.45, 0.42, 0.12], T.wood); // 洞穴指路牌
    addBox([-9.8, 0.42, 5.5], [0.48, 0.74, 0.48], T.lantern, { tag: 5, stretch: true });
    addBox([-4.2, 0.62, 5.4], [3.60, 0.22, 1.25], T.wood);
    for (const ox of [-5.7, -2.7]) addBox([ox, 0.31, 5.4], [0.18, 0.62, 1.05], T.darkWood);
    addBox([ 1.2, 0.96, 5.4], [3.20, 0.20, 1.50], T.wood);
    for (const [ox, oz] of [[-1.3,-0.6],[1.3,-0.6],[-1.3,0.6],[1.3,0.6]]) addBox([1.2 + ox, 0.48, 5.4 + oz], [0.16, 0.96, 0.16], T.darkWood);
    addBox([ 1.2, 1.10, 5.4], [1.55, 0.08, 1.02], T.openBook, { stretch: true });
    // 三脚架科考强光探照灯（三根斜脚 + 灯头）
    for (const [lx, lz, rx, rz] of [[-0.36, 0.32, 0.22, -0.22], [0.36, 0.32, 0.22, 0.22], [0.0, -0.36, -0.24, 0]]) {
      addBox([9.6 + lx, 0.68, 4.8 + lz], [0.10, 1.48, 0.10], T.metal, { rot: [rx, 0, rz] });
    }
    addBox([ 9.6, 1.48, 4.8], [0.72, 0.62, 0.58], T.metal);
    addBox([ 9.6, 1.48, 4.46], [0.56, 0.48, 0.14], T.lantern, { tag: 5, stretch: true });
  }

  /* ==================== 23. 旧戏院放映室 (PROJECTION) ==================== */
  function buildProjectionSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      darkWood: [3,0], wood: [0,0], step: [4,0], lantern: [14,0], metal: [15,0], floorPlank: [1,6], rugRed: [4,6],
      studySide: [15,8], printPoster: [2,11], cinemaWall: [5,11], cinemaScreen: [6,11], cinemaSeat: [7,11],
      lhWhite: [10,5],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 复古深红木地板 + L 型暗紫酒红戏院剖面壁与天花灯槽
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.studySide, T.studySide, T.floorPlank, T.darkWood, T.studySide, T.studySide]);
    const wallZ = -9.60, wallH = 8.80;
    addBox([0, wallH * 0.5, wallZ], [24.2, wallH, 0.62], T.cinemaWall);
    addBox([11.80, wallH * 0.5, -2.00], [0.62, wallH, 15.60], T.cinemaWall);
    addBox([0, wallH - 0.18, wallZ + 0.45], [24.2, 0.36, 0.85], T.darkWood);
    addBox([-2.20, 0.03, 1.40], [12.80, 0.05, 11.80], T.rugRed);
    // 巨大发光复古电影银幕（带台口木踏步 + 两侧深红丝绒帷幕 + 金边画框！）
    addBox([-3.40, 0.25, wallZ + 1.05], [13.20, 0.50, 1.65], T.darkWood); // 银幕小舞台
    addBox([-3.40, 4.65, wallZ + 0.42], [11.80, 6.50, 0.26], T.darkWood);
    addBox([-3.40, 4.65, wallZ + 0.56], [10.80, 5.70, 0.14], T.cinemaScreen, { stretch: true, tag: 15 });
    for (const cx of [-9.45, 2.65]) {
      addBox([cx, 4.65, wallZ + 0.68], [1.15, 6.90, 0.42], T.cinemaSeat); // 两侧帷幕褶皱
      addBox([cx + (cx < 0 ? 0.45 : -0.45), 4.65, wallZ + 0.72], [0.42, 6.80, 0.36], T.rugRed);
    }
    addBox([-3.40, 8.05, wallZ + 0.72], [13.20, 0.58, 0.48], T.cinemaSeat); // 顶部幔头
    // 戏院墙面复古暖光壁灯
    for (const [lx, lz] of [[3.8, wallZ + 0.55], [11.35, -5.8], [11.35, 1.2]]) {
      addBox([lx, 5.20, lz], [0.38, 0.68, 0.38], T.lantern, { tag: 5, stretch: true });
    }
    // 右后壁两张带金框复古电影海报 + 胶片收纳柜（台面叠放圆形银色电影胶片盒！）
    for (const [px, pw, ph] of [[5.60, 2.40, 3.40], [8.80, 2.20, 3.10]]) {
      addBox([px, 5.45, wallZ + 0.38], [pw + 0.24, ph + 0.24, 0.12], T.step);
      addBox([px, 5.45, wallZ + 0.46], [pw, ph, 0.10], T.printPoster, { stretch: true });
    }
    addBox([7.40, 1.35, wallZ + 1.55], [5.80, 2.70, 1.75], T.darkWood);
    for (const [fx, fy] of [[5.6, 2.86], [5.6, 3.12], [5.6, 3.38], [7.2, 2.86], [7.2, 3.12], [8.8, 2.86]]) {
      addBox([fx, fy, wallZ + 1.55], [1.15, 0.22, 1.15], T.metal);
    }
    // 三排精致复古红绒电影院观众席（带木扶手、椅脚与倾斜丝绒靠背，面朝银幕！）
    for (const rz of [-4.20, -1.20, 1.80]) {
      for (const sx of [-7.4, -4.8, -2.2, 0.4]) {
        addBox([sx, 0.26, rz], [1.65, 0.48, 0.95], T.darkWood);
        addBox([sx, 0.64, rz], [1.95, 0.44, 1.35], T.cinemaSeat);
        addBox([sx, 1.40, rz + 0.56], [1.95, 1.44, 0.34], T.cinemaSeat, { rot: [0.10, 0, 0] });
        addBox([sx - 1.00, 0.92, rz + 0.08], [0.16, 0.28, 1.25], T.darkWood);
        addBox([sx + 1.00, 0.92, rz + 0.08], [0.16, 0.28, 1.25], T.darkWood);
      }
    }
    // 右前景标志性复古双大胶片盘电影放映机（底座控制台 + 黄铜镜头筒 + 连续旋转双胶片大盘 part: 11！）
    const pjX = 5.60, pjZ = 3.20;
    addBox([pjX, 1.15, pjZ], [3.60, 2.30, 2.20], T.darkWood);
    addBox([pjX, 1.65, pjZ + 1.14], [2.60, 0.85, 0.10], T.metal); // 放映机控制面板
    addBox([pjX, 3.05, pjZ], [3.10, 1.75, 1.65], T.metal);
    addBox([pjX - 1.72, 3.15, pjZ - 0.35], [0.95, 0.72, 0.72], T.step); // 黄铜镜头筒
    addBox([pjX - 2.24, 3.15, pjZ - 0.35], [0.22, 0.56, 0.56], T.lantern, { tag: 5, stretch: true }); // 发光镜头光斑
    // 双连续旋转镂空电影胶片盘（part: 11 辐条 + 外圈轮辋！）
    for (const [rx, ry, rr] of [[-0.90, 4.78, 1.05], [0.95, 4.42, 0.82]]) {
      const rcx = pjX + rx, rcy = ry;
      addBox([rcx, rcy - rr * 0.65, pjZ], [0.22, rr * 1.1, 0.22], T.darkWood); // 胶片臂
      for (let i = 0; i < 3; i++) {
        addBox([rcx, rcy, pjZ], [rr * 1.95, 0.16, 0.22], T.metal, { rot: [0, 0, i * Math.PI / 3], part: 11, pivot: [rcx, rcy, pjZ] });
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addBox([rcx + Math.cos(a) * rr * 0.92, rcy + Math.sin(a) * rr * 0.92, pjZ], [0.18, rr * 0.78, 0.26],
          T.step, { rot: [0, 0, a], part: 11, pivot: [rcx, rcy, pjZ] });
      }
    }
  }

  /* ==================== 24. 高原气象站 (WEATHERSTATION) ==================== */
  function buildWeatherstationSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], stone: [10,0], lantern: [14,0], metal: [15,0], roof: [1,0],
      plaster: [7,1], win: [8,1], door: [9,1], wellRoof: [11,1], mtnFar: [8,2], lhWhite: [10,5],
      grassSide: [6,0], bikeTeal: [5,4], openBook: [7,8], flowerY: [5,1], flowerP: [6,1],
      solarPanel: [8,11], windsock: [9,11], alpineGrass: [10,11], step: [4,0],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 高原草甸底座 + 零星高原野花与岩石 + 后方壮丽雪峰群
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.grassSide, T.grassSide, T.alpineGrass, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    for (const [fx, fz, col] of [[-10.2,4.5,T.flowerY],[-7.8,6.8,T.flowerP],[-3.4,7.4,T.flowerY],[2.2,6.8,T.flowerP],[8.6,6.4,T.flowerY],[10.4,1.8,T.flowerP]]) {
      addBox([fx, 0.14, fz], [0.34, 0.24, 0.34], col);
    }
    addSceneRidgeHill(-7.5, 7.2, -13.8, 6.2, 6.2, 3.0, T.lhWhite, 9, -10.4);
    addSceneRidgeHill( 1.0, 5.4, -13.9, 5.5, 5.5, 2.6, T.mtnFar, 9, -10.8);
    addSceneRidgeHill( 7.6, 7.8, -13.8, 6.4, 6.4, 3.0, T.lhWhite, 9, -10.4);
    // 左侧高原气象观测站小屋（石基与入口台阶 + 斜铁皮顶 + 太阳能阵列 + 真球面玻璃气象穹顶 addSceneDome + 通信天线！）
    const stX = -5.60, stZ = -4.20;
    addBox([stX, 0.24, stZ], [8.00, 0.48, 5.40], T.stone);
    addBox([stX, 0.16, stZ + 2.95], [2.10, 0.32, 0.72], T.stone);
    addBox([stX, 1.85, stZ], [7.20, 2.85, 4.60], T.plaster);
    addBox([stX, 3.55, stZ], [8.25, 0.48, 5.45], T.wellRoof, { rot: [0.12, 0, 0], tag: 3 });
    addBox([stX - 1.35, 3.92, stZ + 0.55], [3.75, 0.14, 2.35], T.solarPanel, { rot: [0.14, 0, 0], stretch: true });
    // 半球玻璃气象观测穹顶（基环 + addSceneDome 多面圆穹！）
    addBox([stX + 1.85, 3.92, stZ - 0.60], [2.25, 0.36, 2.25], T.metal);
    addSceneDome(stX + 1.85, 4.10, stZ - 0.60, 1.15, 1.15, 1.18, 10, T.bikeTeal, 0);
    addBox([stX - 3.3, 4.75, stZ - 1.8], [0.12, 2.10, 0.12], T.metal); // 无线电接收天线
    addBox([stX - 3.3, 5.45, stZ - 1.8], [1.10, 0.08, 0.08], T.metal);
    addBox([stX, 1.48, stZ + 2.34], [1.28, 2.18, 0.14], T.door, { stretch: true });
    for (const ox of [-2.15, 2.15]) addBox([stX + ox, 1.85, stZ + 2.34], [1.58, 1.22, 0.12], T.win, { stretch: true, tag: 4 });
    // 中央三节渐变收窄的橙白条纹风向袋（随高原强风飘扬 part: 8！）
    addBox([1.40, 2.95, -3.20], [0.20, 5.90, 0.20], T.metal);
    addBox([1.40, 0.20, -3.20], [0.85, 0.40, 0.85], T.stone);
    const wsPiv = [1.50, 5.65, -3.20];
    addBox([2.15, 5.52, -3.20], [1.15, 0.78, 0.78], T.windsock, { rot: [0, 0, -0.10], part: 8, pivot: wsPiv, stretch: true });
    addBox([3.12, 5.38, -3.20], [0.95, 0.56, 0.56], T.windsock, { rot: [0, 0, -0.16], part: 8, pivot: wsPiv, stretch: true });
    addBox([3.92, 5.20, -3.20], [0.75, 0.36, 0.36], T.roof,     { rot: [0, 0, -0.22], part: 8, pivot: wsPiv });
    // 右侧真交叉斜撑钢格构测风高塔 + 橙色攀爬梯 + 护栏平台 + 绕 Y 轴连续旋转三杯风速仪（part: 12！）+ 红航空灯
    const twX = 7.80, twZ = -3.80;
    addBox([twX, 0.22, twZ], [3.30, 0.44, 2.95], T.stone);
    for (const [ox, oz] of [[-1.35,-1.15],[1.35,-1.15],[-1.35,1.15],[1.35,1.15]]) {
      addBox([twX + ox, 3.35, twZ + oz], [0.16, 6.50, 0.16], T.metal);
    }
    for (const hy of [1.7, 3.6, 5.5]) {
      addBox([twX, hy, twZ + 1.15], [2.75, 0.12, 0.12], T.metal);
      addBox([twX, hy, twZ - 1.15], [2.75, 0.12, 0.12], T.metal);
      addBox([twX - 1.35, hy, twZ], [0.12, 0.12, 2.35], T.metal);
      addBox([twX + 1.35, hy, twZ], [0.12, 0.12, 2.35], T.metal);
      // 正面交叉斜拉钢撑（真格构塔！）
      addBox([twX, hy - 0.85, twZ + 1.15], [3.15, 0.10, 0.10], T.metal, { rot: [0, 0,  0.58] });
      addBox([twX, hy - 0.85, twZ + 1.15], [3.15, 0.10, 0.10], T.metal, { rot: [0, 0, -0.58] });
    }
    // 橙色攀爬铁梯
    for (let ry = 0.8; ry <= 6.2; ry += 0.62) addBox([twX - 0.85, ry, twZ + 1.24], [0.58, 0.08, 0.08], T.roof);
    addBox([twX, 6.62, twZ], [3.30, 0.20, 2.90], T.metal);
    addBox([twX, 7.22, twZ + 1.40], [3.30, 0.10, 0.10], T.metal); // 顶部护栏
    addBox([twX, 7.22, twZ - 1.40], [3.30, 0.10, 0.10], T.metal);
    addBox([twX, 7.65, twZ], [0.18, 1.85, 0.18], T.metal);
    // 绕 Y 轴连续旋转的三杯风速仪（part: 12！）
    const anPiv = [twX, 8.38, twZ];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addBox([twX + Math.cos(a) * 0.52, 8.38, twZ + Math.sin(a) * 0.52], [1.02, 0.10, 0.10], T.metal, { rot: [0, -a, 0], part: 12, pivot: anPiv });
      addBox([twX + Math.cos(a) * 1.04, 8.38, twZ + Math.sin(a) * 1.04], [0.28, 0.28, 0.28], T.bikeTeal, { rot: [0, -a, 0], part: 12, pivot: anPiv });
    }
    addBox([twX + 1.28, 7.85, twZ], [0.36, 0.36, 0.36], T.lantern, { tag: 5, stretch: true });
    // 前景带腿原木观测记录台（观测日记 + 保温杯）+ 带靠背高原木长凳
    addBox([-1.0, 1.08, 2.80], [3.50, 0.20, 1.80], T.wood);
    for (const [ox, oz] of [[-1.5,-0.7],[1.5,-0.7],[-1.5,0.7],[1.5,0.7]]) addBox([-1.0 + ox, 0.54, 2.80 + oz], [0.18, 1.08, 0.18], T.darkWood);
    addBox([-1.25, 1.24, 2.80], [1.65, 0.10, 1.05], T.openBook, { stretch: true });
    addBox([ 0.20, 1.40, 2.65], [0.30, 0.44, 0.30], T.roof); // 保温水壶
    addBox([ 4.4, 0.72, 3.40], [4.30, 0.22, 1.28], T.wood);
    for (const ox of [2.6, 6.2]) addBox([ox, 0.36, 3.40], [0.20, 0.72, 1.10], T.darkWood);
    addBox([ 4.4, 1.38, 2.85], [4.30, 0.92, 0.18], T.wood, { rot: [-0.10, 0, 0] });
  }

  /* ==================== 25. 河谷水磨坊 (WATERMILL) ==================== */
  function buildWatermillSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], grassTop: [5,0], grassSide: [6,0],
      dirt: [7,0], stone: [10,0], lantern: [14,0], plaster: [7,1], win: [8,1], door: [9,1],
      leaf: [12,1], mtnFar: [8,2], mtnMid: [9,2], pondWater: [8,7], pierPlank: [10,8],
      waterWheel: [12,8], millRoof: [11,11], flourSack: [12,11], smoke: [4,2],
      lhWhite: [10,5], roof: [1,0], flowerY: [5,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 分区底座：前景河岸草地土路 + 中央清澈流动河谷水流（tag: 16 实时流动！）+ 远岸青山林带
    addBox([0, -0.70, 6.80], [BOARD_SIZE, 1.40, 8.40],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    addBox([0, 0.02, 6.80], [BOARD_SIZE, 0.04, 2.60], T.dirt);
    addBox([0, -0.82, -2.60], [BOARD_SIZE, 1.16, 10.40],
      [T.grassSide, T.grassSide, T.pondWater, T.darkWood, T.grassSide, T.grassSide], { tag: 16 });
    addBox([0, -0.70, -11.40], [BOARD_SIZE, 1.40, 7.20],
      [T.grassSide, T.grassSide, T.grassTop, T.darkWood, T.grassSide, T.grassSide], { tag: 1 });
    // 河岸石块 + 漂浮可爱小木帆船（part: 2）
    for (const [rx, rz] of [[-11.2,2.4],[-1.0,2.5],[2.2,2.2],[7.6,2.4],[10.8,2.1]]) {
      addBox([rx, 0.14, rz], [1.15, 0.34, 0.85], T.stone, { rot: [0, rx * 0.4, 0] });
    }
    const btPiv = [4.6, 0.0, -3.4];
    addBox([4.6, 0.06, -3.4], [1.45, 0.32, 0.68], T.wood,    { part: 2, pivot: btPiv });
    addBox([4.6, 0.72, -3.4], [0.08, 1.15, 0.08], T.darkWood,{ part: 2, pivot: btPiv });
    addBox([4.8, 0.82, -3.4], [0.68, 0.82, 0.08], T.lhWhite, { part: 2, pivot: btPiv });
    addSceneRidgeHill(-7.0, 4.8, -14.0, 6.0, 6.0, 2.6, T.mtnFar, 9, -11.2);
    addSceneRidgeHill( 6.0, 5.2, -14.0, 6.5, 6.5, 2.6, T.mtnMid, 10, -11.2);
    for (const [tx0, tz0, s] of [[2.8,-9.2,1.0],[5.6,-9.6,1.15],[8.4,-9.0,0.95],[10.8,-9.5,1.05],[-11.0,-9.2,1.1]]) {
      addBox([tx0, 1.15 * s, tz0], [0.36 * s, 2.30 * s, 0.36 * s], T.darkWood);
      addBox([tx0, 2.65 * s, tz0], [2.15 * s, 1.55 * s, 1.95 * s], T.leaf, { tag: 2 });
      addBox([tx0 + 0.3 * s, 3.45 * s, tz0], [1.45 * s, 1.05 * s, 1.35 * s], T.leaf, { tag: 2 });
    }
    // 左侧河上木构水磨坊小屋（石墩地基 + 半木骨架白墙 + 真四坡木瓦顶 addScenePitchedRoof + 炊烟烟囱！）
    const mX = -5.20, mZ = -2.40;
    addBox([mX, 0.35, mZ], [8.00, 0.70, 5.80], T.stone);
    addBox([mX, 2.15, mZ], [7.20, 2.90, 4.80], T.plaster);
    for (const ox of [-3.55, 0.0, 3.55]) addBox([mX + ox, 2.15, mZ + 2.42], [0.24, 2.95, 0.14], T.darkWood);
    addBox([mX, 3.64, mZ], [8.60, 0.34, 6.20], T.millRoof, { tag: 3 });
    addScenePitchedRoof(mX, 3.80, mZ, 8.20, 5.60, 2.15, T.millRoof, 3);
    addBox([mX + 1.4, 5.55, mZ - 0.6], [1.05, 1.45, 1.05], T.stone);
    addBox([mX + 1.4, 6.65, mZ - 0.6], [0.42, 0.40, 0.42], T.smoke, { part: 6, pivot: [mX + 1.4, 6.2, mZ - 0.6], tag: 7 });
    addBox([mX, 1.65, mZ + 2.44], [1.45, 2.10, 0.14], T.door, { stretch: true });
    for (const ox of [-2.25, 2.25]) addBox([mX + ox, 2.15, mZ + 2.44], [1.38, 1.26, 0.12], T.win, { stretch: true, tag: 4 });
    // 跨河斜木桥（带木护栏立柱与横扶手）连接磨坊正门与前景步道
    addBox([mX + 0.5, 0.34, 2.10], [3.30, 0.24, 5.30], T.pierPlank, { rot: [0.06, 0, 0] });
    for (const ox of [-1.52, 1.52]) {
      addBox([mX + 0.5 + ox, 1.15, 2.10], [0.14, 0.14, 5.20], T.darkWood, { rot: [0.06, 0, 0] });
      for (const pz of [-0.2, 1.4, 3.0, 4.4]) addBox([mX + 0.5 + ox, 0.68, pz], [0.16, 1.05, 0.16], T.darkWood);
    }
    // 磨坊右侧巨型连续旋转木水轮（part: 11 持续平顺转动 + 导水木槽流动水流 tag: 16！）
    const whX = mX + 4.45, whZ = mZ + 0.20, whPiv = [whX, 2.05, whZ];
    addBox([whX - 0.45, 2.05, whZ], [1.15, 0.36, 0.36], T.darkWood); // 水轮驱动轴
    for (let i = 0; i < 6; i++) {
      addBox([whX, 2.05, whZ], [3.85, 0.22, 0.64], T.waterWheel, { rot: [0, 0, (i / 6) * Math.PI], part: 11, pivot: whPiv });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addBox([whX + Math.cos(a) * 1.88, 2.05 + Math.sin(a) * 1.88, whZ], [0.28, 0.66, 0.68],
        T.waterWheel, { rot: [0, 0, a], part: 11, pivot: whPiv });
    }
    addBox([whX, 3.72, whZ - 1.95], [0.76, 0.28, 3.60], T.wood);
    addBox([whX, 3.84, whZ - 1.95], [0.46, 0.12, 3.50], T.pondWater, { tag: 16 });
    // 河岸带腿木长凳 + 双灯柱 + 带闸轮水闸木架 + 右侧鼓鼓系口麻布面粉袋与谷筐
    addBox([-8.2, 0.72, 5.6], [3.70, 0.22, 1.18], T.wood);
    for (const ox of [-9.7, -6.7]) addBox([ox, 0.36, 5.6], [0.18, 0.72, 1.00], T.darkWood);
    addBox([ 3.4, 1.25, 2.8], [2.45, 2.15, 0.75], T.darkWood);
    addBox([ 3.4, 2.48, 2.8], [0.85, 0.85, 0.18], T.step); // 闸门升降转轮
    for (const lx of [-10.8, 6.8]) {
      addBox([lx, 1.05, 3.8], [0.22, 2.10, 0.22], T.darkWood);
      addBox([lx, 2.15, 3.8], [0.54, 0.62, 0.54], T.lantern, { tag: 5, stretch: true });
    }
    addBox([9.8, 0.20, 4.6], [3.4, 0.22, 2.6], T.darkWood);
    for (const [fx, fz] of [[9.0, 4.1], [10.4, 4.2], [9.7, 5.2]]) {
      addBox([fx, 0.82, fz], [1.08, 1.14, 0.98], T.flourSack, { stretch: true });
      addBox([fx, 1.46, fz], [0.48, 0.20, 0.48], T.flourSack); // 扎口袋颈
    }
    addBox([7.8, 0.52, 5.4], [0.95, 0.78, 0.95], T.wood);
    addBox([7.8, 0.94, 5.4], [0.82, 0.16, 0.82], T.flowerY); // 满筐麦粒
  }

  /* ==================== 26. 极光冰湖 (AURORA) ==================== */
  function buildAuroraSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], lantern: [14,0], metal: [15,0], chime: [3,2], step: [4,0],
      lhWhite: [10,5], pineForest: [3,5], mtnFar: [8,2], plinthSide: [2,3], fire: [15,1], smoke: [4,2],
      auroraIce: [13,11], auroraRibbon: [14,11], snowGround: [15,11],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 极地冰湖底座：前景皑皑雪岸 + 中央镜面微漾极光冰湖（tag: 17）+ 远岸针叶林与极地雪峰
    addBox([0, -0.70, 6.60], [BOARD_SIZE, 1.40, 8.80],
      [T.plinthSide, T.plinthSide, T.snowGround, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.80, -3.40], [BOARD_SIZE, 1.20, 11.20],
      [T.plinthSide, T.plinthSide, T.auroraIce, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.70, -12.00], [BOARD_SIZE, 1.40, 6.00],
      [T.plinthSide, T.plinthSide, T.snowGround, T.darkWood, T.plinthSide, T.plinthSide]);
    // 极地锯齿雪峰 + 远岸双层覆雪极地冷杉林
    addSceneRidgeHill(-8.5, 5.6, -13.9, 5.2, 5.2, 2.4, T.snowGround, 9, -11.4);
    addSceneRidgeHill(-3.2, 4.6, -14.0, 4.5, 4.5, 2.2, T.mtnFar, 9, -11.6);
    addSceneRidgeHill( 5.8, 6.4, -13.9, 5.8, 5.8, 2.5, T.snowGround, 9, -11.4);
    for (let x = -11.6; x <= 11.6; x += 2.15) {
      const th = 2.3 + (Math.abs(Math.sin(x * 1.7)) * 1.1);
      addSceneCone(x, 0.15, -10.2, 0.78, 0.78, th * 0.65, 5, T.pineForest, 0);
      addSceneCone(x, 0.15 + th * 0.36, -10.2, 0.56, 0.56, th * 0.58, 5, T.snowGround, 0);
    }
    // 两道交错飞舞的 S 形 3D 发光翡翠紫极光帷幕！（双层重叠波浪丝带，极具立体层次！）
    for (let i = 0; i < 10; i++) {
      const ax = -10.4 + i * 2.32;
      const ay = 7.2 + Math.sin(i * 0.75) * 1.25;
      const az = -12.5 + Math.cos(i * 0.68) * 1.25;
      addBox([ax, ay, az], [2.65, 3.45, 0.14], T.auroraRibbon,
        { rot: [0, Math.sin(i * 0.55) * 0.34, 0], tag: 15, stretch: true, part: 8, pivot: [ax, ay + 1.6, az] });
    }
    for (let i = 0; i < 6; i++) {
      const ax = -6.8 + i * 2.75;
      const ay = 9.0 + Math.cos(i * 0.82) * 0.85;
      const az = -10.8 + Math.sin(i * 0.72) * 0.90;
      addBox([ax, ay, az], [2.85, 2.40, 0.12], T.auroraRibbon,
        { rot: [0, -Math.cos(i * 0.6) * 0.30, 0], tag: 15, stretch: true, part: 8, pivot: [ax, ay + 1.2, az] });
    }
    // 冰湖前景极地营地道具：铜角装备木箱+营灯、三连黄铜风铃木架、红火燃烧露营铁炉+柴堆、覆雪木长凳与极地高灯
    addBox([-8.8, 0.62, 4.4], [2.45, 1.15, 1.50], T.darkWood);
    addBox([-8.8, 1.24, 4.4], [2.52, 0.14, 1.56], T.snowGround);
    addBox([-8.2, 1.66, 4.4], [0.46, 0.72, 0.46], T.lantern, { tag: 5, stretch: true });
    // 三联风铃架
    addBox([-4.8, 1.25, 3.8], [0.16, 2.40, 0.16], T.darkWood);
    addBox([-4.0, 2.40, 3.8], [1.75, 0.16, 0.16], T.darkWood);
    for (const bx of [-4.45, -3.95, -3.45]) {
      addBox([bx, 1.82, 3.8], [0.28, 0.76, 0.18], T.chime, { part: 8, pivot: [bx, 2.38, 3.8], stretch: true });
    }
    // 中央暖炉（带红橙燃烧火光 part: 5, tag: 6 + 高烟囱袅袅白烟 + 旁侧木柴堆）
    addBox([ 0.0, 0.82, 4.6], [1.65, 1.48, 1.32], T.metal);
    addBox([ 0.0, 0.88, 5.30], [0.92, 0.68, 0.12], T.fire, { part: 5, pivot: [0.0, 0.65, 5.30], tag: 6, stretch: true });
    addBox([ 0.6, 2.15, 4.4], [0.22, 1.75, 0.22], T.metal);
    addBox([ 0.6, 3.35, 4.4], [0.34, 0.34, 0.34], T.smoke, { part: 6, pivot: [0.6, 3.0, 4.4], tag: 7 });
    for (const lx of [1.55, 1.88]) addBox([lx, 0.20, 4.8], [0.26, 0.26, 1.05], T.darkWood);
    // 覆雪带腿极地长凳 + 高杆极地露营灯
    addBox([ 6.0, 0.68, 4.8], [4.50, 0.24, 1.38], T.wood);
    addBox([ 6.0, 0.84, 4.8], [4.40, 0.10, 1.28], T.snowGround);
    for (const ox of [4.2, 7.8]) addBox([ox, 0.34, 4.8], [0.20, 0.68, 1.15], T.darkWood);
    addBox([ 6.0, 1.34, 4.18], [4.50, 0.72, 0.20], T.wood);
    addBox([ 9.6, 0.92, 4.4], [0.66, 0.98, 0.66], T.lantern, { tag: 5, stretch: true });
    addBox([ 9.6, 1.48, 4.4], [0.84, 0.16, 0.84], T.darkWood);
  }

  /* ==================== 27. 巨菇灯径 (GLOWGROVE) ==================== */
  function buildGlowgroveSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      darkWood: [3,0], stone: [10,0], leaf: [12,1], mossTop: [0,7], mossSide: [1,7], lantern: [14,0],
      pondWater: [8,7], shroomRed: [0,12], shroomPurple: [1,12], shroomTeal: [2,12], shroomGill: [3,12],
      spaceConsole: [10,9], flowerY: [5,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 魔法荧光苔藓林底座 + 蜿蜒自然石板汀步林径
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.mossSide, T.mossSide, T.mossTop, T.darkWood, T.mossSide, T.mossSide]);
    for (const [px, pz, pw, pd, r] of [
      [-1.8,-4.2,2.2,2.0,0.25],[-0.4,-1.8,2.4,2.2,0.10],[1.4,0.6,2.5,2.2,-0.25],
      [ 3.8, 3.0,2.7,2.4,-0.35],[ 6.2, 5.6,2.8,2.4,-0.22],[8.4,8.2,3.0,2.5,-0.15],
    ]) {
      addBox([px, 0.03, pz], [pw, 0.06, pd], T.stone, { rot: [0, r, 0] });
    }
    // 标志性参天圆穹荧光大蘑菇群（告别尖圆锥！采用 addSceneDome 圆润饱满伞盖 + 渐变粗细微弯菇柄 + 暖黄发光菌褶！）
    function addGiantShroom(mx, mz, h, r, capTile, glow, lean = 0) {
      addBox([mx, h * 0.24, mz], [r * 0.44, h * 0.50, r * 0.44], T.stone, { rot: [0, 0, lean] });
      const topX = mx - Math.sin(lean) * h * 0.45;
      addBox([topX, h * 0.72, mz], [r * 0.30, h * 0.54, r * 0.30], T.stone, { rot: [0, 0, lean * 0.6] });
      addBox([topX, h * 0.76, mz], [r * 0.52, 0.22, r * 0.52], T.shroomGill); // 菌环裙领
      // 底部发光菌褶圆盘（八角双层，暖黄透亮！）
      addBox([topX, h, mz], [r * 1.58, 0.28, r * 1.58], T.shroomGill, { tag: glow ? 5 : 0 });
      addBox([topX, h, mz], [r * 1.58, 0.28, r * 1.58], T.shroomGill, { rot: [0, 0.785, 0], tag: glow ? 5 : 0 });
      // 圆润饱满多面圆穹菇盖（addSceneDome！）
      addSceneDome(topX, h + 0.10, mz, r * 1.24, r * 1.24, r * 0.88, 10, capTile, 0);
    }
    // 左英雄巨型红斑蘑菇 + 右英雄巨型紫斑蘑菇 + 后排青绿/紫/红魔幻菇林 + 前景迷你发光菇
    addGiantShroom(-7.6, -1.8, 5.2, 3.1, T.shroomRed, true, 0.08);
    addGiantShroom( 7.2, -1.2, 5.8, 3.3, T.shroomPurple, true, -0.07);
    addGiantShroom(-9.8, -8.8, 7.2, 3.4, T.shroomPurple, false, 0.05);
    addGiantShroom(-4.6, -9.2, 6.8, 3.2, T.shroomTeal, false, -0.06);
    addGiantShroom( 1.2, -9.8, 6.0, 2.8, T.shroomPurple, false, 0.04);
    addGiantShroom( 6.8, -9.0, 7.0, 3.2, T.shroomTeal, false, -0.05);
    addGiantShroom(10.6, -6.2, 5.6, 2.5, T.shroomPurple, false, -0.08);
    addGiantShroom(-2.8, -4.6, 4.0, 1.8, T.shroomPurple, true, 0.06);
    addGiantShroom( 2.8, -4.4, 3.6, 1.7, T.shroomTeal, true, -0.06);
    addGiantShroom( 2.2,  2.2, 2.0, 1.3, T.shroomRed, true, 0.05);
    for (const [mx, mz, tile] of [[-10.6,3.5,T.shroomPurple],[-5.8,2.4,T.shroomPurple],[9.6,3.2,T.shroomRed],[10.8,5.8,T.shroomPurple],[-8.2,6.8,T.shroomTeal]]) {
      addGiantShroom(mx, mz, 1.15, 0.72, tile, true, 0.06);
    }
    // 林间荧光孢子灯草 + 蕨类灌丛 + 根腿苔藓叶长椅 + 涟漪荧光泉水石盆（tag: 17）
    for (const [fx, fz] of [[-5.4, 0.6], [-2.2, 5.2], [4.8, 1.2], [7.8, 4.4], [-9.2, 1.4]]) {
      addBox([fx, 0.35, fz], [1.25, 0.62, 1.15], T.leaf, { rot: [0, fx * 0.4, 0], tag: 2 });
      addBox([fx + 0.35, 0.78, fz], [0.22, 0.30, 0.22], T.spaceConsole, { tag: 15, part: 2, pivot: [fx + 0.35, 0.78, fz] });
    }
    addBox([-3.6, 0.72, 3.2], [3.70, 0.28, 1.32], T.leaf);
    addBox([-3.6, 1.24, 2.65], [3.70, 0.74, 0.28], T.leaf, { rot: [-0.14, 0, 0] });
    for (const ox of [-5.1, -2.1]) addBox([ox, 0.36, 3.2], [0.24, 0.72, 1.05], T.darkWood);
    addBox([-0.8, 0.32, 0.8], [2.15, 0.46, 1.60], T.stone);
    addBox([-0.8, 0.50, 0.8], [1.62, 0.14, 1.15], T.pondWater, { tag: 17 });
  }

  /* ==================== 28. 老钟塔机芯阁 (CLOCKTOWER) ==================== */
  function buildClocktowerSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], lantern: [14,0], metal: [15,0], roof: [1,0],
      plaster: [7,1], leaf: [12,1], floorPlank: [1,6], rugRed: [4,6], studySide: [15,8],
      bikeTeal: [5,4], clockFace: [4,12], gearBrass: [5,12], towerStone: [6,12],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 老木板地板 + L 型暖砂岩钟塔剖面墙 + 窗外微缩村庄尖顶屋与树影
    addBox([0, -0.70, 1.40], [BOARD_SIZE, 1.40, 19.20],
      [T.studySide, T.studySide, T.floorPlank, T.darkWood, T.studySide, T.studySide]);
    addBox([0, -0.72, -11.60], [BOARD_SIZE, 1.36, 6.80],
      [T.studySide, T.studySide, T.leaf, T.darkWood, T.studySide, T.studySide]);
    addBox([-9.2, 1.6, -11.4], [2.6, 2.8, 2.2], T.plaster);
    addScenePitchedRoof(-9.2, 3.0, -11.4, 3.0, 2.6, 1.35, T.roof, 3);
    const wallZ = -8.20, wallH = 8.60;
    // 左拱窗洞 X ∈ [-10.4, -7.8], Y ∈ [2.2, 6.8]（含十字木窗格与石窗台）
    addBox([-11.40, wallH * 0.5, wallZ], [2.00, wallH, 0.62], T.towerStone);
    addBox([ -9.10, 1.10, wallZ], [2.60, 2.20, 0.62], T.towerStone);
    addBox([ -9.10, 7.70, wallZ], [2.60, 1.80, 0.62], T.towerStone);
    addBox([  2.10, wallH * 0.5, wallZ], [19.80, wallH, 0.62], T.towerStone);
    addBox([ 11.80, wallH * 0.5, -2.00], [0.62, wallH, 12.80], T.towerStone);
    addBox([ -9.10, 2.24, wallZ + 0.14], [2.95, 0.24, 0.78], T.darkWood);
    addBox([ -9.10, 4.50, wallZ + 0.08], [0.16, 4.60, 0.20], T.darkWood);
    addBox([ -9.10, 4.50, wallZ + 0.08], [2.60, 0.16, 0.20], T.darkWood);
    addBox([0, wallH + 0.16, wallZ], [24.2, 0.34, 0.85], T.darkWood);
    // 左中巨型复古罗马数字大钟盘（八角厚实木表框 + 发光钟面 + 3D 立体铜时针/分针与表心！）
    const cfX = -4.20, cfY = 4.85;
    addBox([cfX, cfY, wallZ + 0.45], [5.95, 5.95, 0.46], T.darkWood);
    addBox([cfX, cfY, wallZ + 0.45], [5.95, 5.95, 0.42], T.darkWood, { rot: [0, 0, 0.785] });
    addBox([cfX, cfY, wallZ + 0.72], [5.20, 5.20, 0.14], T.clockFace, { stretch: true, tag: 14 });
    addBox([cfX, cfY, wallZ + 0.86], [0.42, 0.42, 0.22], T.gearBrass); // 表芯轴
    addBox([cfX + 0.48, cfY + 0.35, wallZ + 0.86], [1.45, 0.16, 0.10], T.darkWood, { rot: [0, 0, 0.52] }); // 时针
    addBox([cfX - 0.12, cfY + 0.82, wallZ + 0.88], [0.12, 2.05, 0.10], T.darkWood, { rot: [0, 0, 0.14] }); // 分针
    // 右侧巨型铸铁机芯框架 + 5 枚连续咬合旋转黄铜大齿轮（part: 11 带齿圈！）+ 摆动钟摆 + 双垂吊黄铜重锤！
    addBox([ 4.40, 4.35, wallZ + 0.62], [10.0, 6.80, 0.56], T.metal);
    for (const [gx, gy, gs] of [[1.8, 5.2, 3.1], [5.2, 5.0, 2.4], [7.8, 5.8, 2.5], [2.8, 2.8, 1.9], [7.0, 3.6, 1.9]]) {
      const gp = [gx, gy, wallZ + 1.12];
      for (let i = 0; i < 4; i++) {
        addBox([gx, gy, wallZ + 1.12], [gs, 0.30, 0.26], T.gearBrass, { rot: [0, 0, i * Math.PI / 4], part: 11, pivot: gp });
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addBox([gx + Math.cos(a) * gs * 0.44, gy + Math.sin(a) * gs * 0.44, wallZ + 1.12], [0.24, gs * 0.36, 0.28],
          T.gearBrass, { rot: [0, 0, a], part: 11, pivot: gp });
      }
      addBox([gx, gy, wallZ + 1.16], [gs * 0.42, gs * 0.42, 0.34], T.step, { part: 11, pivot: gp });
    }
    // 摆动大钟摆（part: 8）+ 旁侧双悬链黄铜重锤
    addBox([5.40, 2.45, wallZ + 1.38], [0.16, 3.60, 0.16], T.gearBrass, { part: 8, pivot: [5.4, 4.2, wallZ + 1.38] });
    addBox([5.40, 0.85, wallZ + 1.38], [1.02, 1.02, 0.26], T.gearBrass, { rot: [0, 0, 0.785], part: 8, pivot: [5.4, 4.2, wallZ + 1.38] });
    for (const [wx, wy] of [[0.65, 2.20], [9.15, 1.75]]) {
      addBox([wx, wy + 2.4, wallZ + 1.25], [0.08, 4.4, 0.08], T.metal);
      addBox([wx, wy, wallZ + 1.25], [0.56, 1.18, 0.56], T.gearBrass);
    }
    // 双壁灯 + 带腿青绒长凳 + 紫红波斯地毯 + 复古皮箱 + 钟表匠工作台与维修座钟
    for (const lx of [-0.90, 10.60]) addBox([lx, 3.20, wallZ + 0.65], [0.58, 0.86, 0.58], T.lantern, { tag: 5, stretch: true });
    addBox([-4.2, 0.78, 3.6], [4.60, 0.34, 1.65], T.bikeTeal);
    for (const [ox, oz] of [[-2.0,-0.6],[2.0,-0.6],[-2.0,0.6],[2.0,0.6]]) addBox([-4.2 + ox, 0.34, 3.6 + oz], [0.18, 0.68, 0.18], T.darkWood);
    addBox([-8.8, 0.58, 3.2], [2.10, 1.12, 1.35], T.darkWood); // 工具行李箱
    addBox([-8.8, 0.62, 3.90], [0.34, 0.22, 0.08], T.gearBrass);
    addBox([ 1.8, 0.03, 4.6], [6.40, 0.05, 5.20], T.rugRed);
    addBox([ 8.2, 1.05, 2.6], [4.30, 0.22, 2.15], T.wood);
    for (const [ox, oz] of [[-1.9,-0.85],[1.9,-0.85],[-1.9,0.85],[1.9,0.85]]) addBox([8.2 + ox, 0.52, 2.6 + oz], [0.18, 1.04, 0.18], T.darkWood);
    addBox([ 8.2, 2.10, 2.6], [1.95, 1.95, 0.55], T.clockFace, { stretch: true });
    addBox([ 6.6, 1.24, 2.8], [0.56, 0.16, 0.56], T.gearBrass); // 拆下的齿轮零件
  }

  /* ==================== 29. 彩窗光廊 (GLASSHALL) ==================== */
  function buildGlasshallSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      darkWood: [3,0], wood: [0,0], step: [4,0], lantern: [14,0], metal: [15,0], openBook: [7,8], plinthSide: [2,3],
      marbleFloor: [7,12], marbleWall: [8,12], stainedCenter: [9,12], stainedSide: [10,12], organPipes: [11,12],
      lhWhite: [10,5],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 洁白大理石圣殿地板 + L 型哥特灰白石墙与四根带柱础柱头的高耸哥特石柱
    addBox([0, -0.70, BOARD_CENTER_Z], [BOARD_SIZE, 1.40, BOARD_SIZE],
      [T.plinthSide, T.plinthSide, T.marbleFloor, T.darkWood, T.plinthSide, T.plinthSide]);
    const wallZ = -9.60, wallH = 9.00;
    addBox([0, wallH * 0.5, wallZ], [24.2, wallH, 0.65], T.marbleWall);
    addBox([11.80, wallH * 0.5, -2.00], [0.65, wallH, 15.60], T.marbleWall);
    addBox([0, wallH - 0.18, wallZ + 0.55], [24.2, 0.36, 1.15], T.marbleWall); // 顶部石檐线
    for (const cx of [-10.8, -4.4, 4.4, 10.8]) {
      addBox([cx, 0.32, wallZ + 0.58], [1.45, 0.64, 1.45], T.marbleWall); // 柱础
      addBox([cx, wallH * 0.5, wallZ + 0.58], [0.95, wallH, 0.95], T.marbleWall);
      addBox([cx, wallH - 0.35, wallZ + 0.58], [1.55, 0.56, 1.55], T.marbleWall); // 柱头
    }
    // 三座巨幅发光哥特尖拱彩绘花窗（带哥特尖拱石框 + 地面七彩折射光影！）
    for (const [wx, wy, ww, wh, tile] of [
      [ 0.00, 4.85, 6.20, 6.40, T.stainedCenter],
      [-7.60, 4.65, 4.60, 5.50, T.stainedSide],
      [ 7.60, 4.65, 4.60, 5.50, T.stainedSide],
    ]) {
      addBox([wx, wy, wallZ + 0.42], [ww, wh, 0.18], tile, { stretch: true, tag: 15 });
      // 哥特尖拱阶梯石券框
      addBox([wx - ww * 0.28, wy + wh * 0.5 + 0.25, wallZ + 0.52], [ww * 0.58, 0.36, 0.34], T.marbleWall, { rot: [0, 0,  0.34] });
      addBox([wx + ww * 0.28, wy + wh * 0.5 + 0.25, wallZ + 0.52], [ww * 0.58, 0.36, 0.34], T.marbleWall, { rot: [0, 0, -0.34] });
      addBox([wx, wy - wh * 0.5 - 0.14, wallZ + 0.52], [ww + 0.35, 0.28, 0.36], T.marbleWall);
    }
    addBox([ 0.00, 0.025, 2.20], [6.20, 0.04, 4.80], T.stainedCenter, { stretch: true }); // 彩窗投地光影
    addBox([-6.60, 0.022, 3.60], [3.60, 0.04, 3.20], T.stainedSide,   { stretch: true });
    addBox([ 6.60, 0.022, 3.60], [3.60, 0.04, 3.20], T.stainedSide,   { stretch: true });
    // 石柱双火炬壁灯
    for (const lx of [-4.4, 4.4]) {
      addBox([lx, 4.45, wallZ + 1.15], [0.22, 0.72, 0.22], T.step);
      addBox([lx, 5.05, wallZ + 1.25], [0.58, 0.92, 0.58], T.lantern, { tag: 5, stretch: true });
    }
    // 左侧精致雕塑感展翅大理石天使像（阶梯基座 + 长袍身姿 + 头颅金光环 + 舒展斜羽双翼！）
    const anX = -9.8, anZ = -5.6;
    addBox([anX, 0.32, anZ], [1.95, 0.64, 1.75], T.marbleWall);
    addBox([anX, 1.55, anZ], [1.10, 1.85, 0.95], T.lhWhite);
    addBox([anX, 2.75, anZ], [0.58, 0.60, 0.58], T.lhWhite); // 天使头
    addBox([anX, 3.16, anZ], [0.68, 0.08, 0.68], T.step);    // 金光环
    addBox([anX - 0.92, 2.05, anZ - 0.28], [1.15, 1.45, 0.18], T.lhWhite, { rot: [0, 0.25,  0.38] }); // 左翼
    addBox([anX + 0.92, 2.05, anZ - 0.28], [1.15, 1.45, 0.18], T.lhWhite, { rot: [0,-0.25, -0.38] }); // 右翼
    // 哥特银管管风琴（胡桃木琴座 + 象牙琴键 + 9 根高低对称排布的亮银风琴管 + 琴凳！）
    const ogX = -6.2, ogZ = -6.4;
    addBox([ogX, 0.85, ogZ], [3.50, 1.70, 1.75], T.darkWood);
    addBox([ogX, 1.45, ogZ + 0.92], [2.60, 0.20, 0.48], T.lhWhite); // 象牙琴键
    for (let i = -4; i <= 4; i++) {
      const ph = 3.20 - Math.abs(i) * 0.26;
      addBox([ogX + i * 0.36, 1.70 + ph * 0.5, ogZ - 0.25], [0.22, ph, 0.22], T.metal);
    }
    addBox([ogX, 0.52, ogZ + 1.85], [2.20, 0.22, 0.72], T.darkWood);
    // 雕花木礼拜长椅 + 右侧高腿讲经台与圣典 + 三头黄铜礼拜烛台
    addBox([-5.6, 0.78, 2.6], [5.40, 0.28, 1.75], T.darkWood);
    addBox([-5.6, 1.48, 1.82], [5.40, 1.25, 0.28], T.darkWood, { rot: [-0.10, 0, 0] });
    for (const ox of [-2.65, 0.0, 2.65]) addBox([-5.6 + ox, 0.75, 2.45], [0.24, 1.50, 1.85], T.darkWood);
    addBox([ 6.4, 1.25, 1.4], [3.20, 0.24, 1.95], T.darkWood);
    for (const [ox, oz] of [[-1.3,-0.75],[1.3,-0.75],[-1.3,0.75],[1.3,0.75]]) addBox([6.4 + ox, 0.62, 1.4 + oz], [0.20, 1.24, 0.20], T.darkWood);
    addBox([ 6.4, 1.44, 1.4], [1.95, 0.12, 1.32], T.openBook, { rot: [0.16, 0, 0], stretch: true });
    // 三分支黄铜高脚烛台
    addBox([ 9.8, 0.65, 2.4], [0.24, 1.30, 0.24], T.step);
    addBox([ 9.8, 0.14, 2.4], [1.10, 0.24, 0.90], T.step);
    addBox([ 9.8, 1.28, 2.4], [1.65, 0.16, 0.24], T.step);
    for (const [ox, ch] of [[-0.68, 0.78], [0.0, 1.02], [0.68, 0.78]]) {
      addBox([9.8 + ox, 1.34 + ch * 0.42, 2.4], [0.18, ch * 0.78, 0.18], T.lhWhite);
      addBox([9.8 + ox, 1.34 + ch * 0.88, 2.4], [0.20, 0.28, 0.20], T.lantern, { tag: 5, stretch: true });
    }
  }

  /* ==================== 30. 盛夏风筝台 (KITEROOF) ==================== */
  function buildKiteroofSceneCuboids() {
    cuboids = []; customTris = [];
    const T = {
      wood: [0,0], darkWood: [3,0], step: [4,0], lantern: [14,0], metal: [15,0], roof: [1,0],
      plaster: [7,1], win: [8,1], leaf: [12,1], mtnFar: [8,2], birdBlue: [8,4], bikeTeal: [5,4],
      rugRed: [4,6], potPlant: [12,10], adobeWall: [6,10], plinthSide: [2,3], lhWhite: [10,5],
      roofTileFloor: [12,12], kiteRed: [13,12], terracottaTown: [14,12], kiteAwning: [15,12],
      flowerY: [5,1], flowerP: [6,1],
    };
    const addBox = (pos, size, tiles, opt = {}) => cuboids.push({
      pos, size, rot: opt.rot || [0, 0, 0],
      tiles: Array.isArray(tiles[0]) ? tiles : [tiles, tiles, tiles, tiles, tiles, tiles],
      tag: opt.tag || 0, stretch: !!opt.stretch, part: opt.part || 0, pivot: opt.pivot || [0, 0, 0],
    });
    // 26×26 盛夏天台底座（前半暖黄天台地砖 Z ∈ [-4.4, +11.0] + 后半微缩山城陶瓦坡顶屋海 Z ∈ [-15.0, -4.4]）
    addBox([0, -0.70, 3.30], [BOARD_SIZE, 1.40, 15.40],
      [T.plinthSide, T.plinthSide, T.roofTileFloor, T.darkWood, T.plinthSide, T.plinthSide]);
    addBox([0, -0.82, -9.70], [BOARD_SIZE, 1.16, 10.60],
      [T.plinthSide, T.plinthSide, T.adobeWall, T.darkWood, T.plinthSide, T.plinthSide]);
    // 天台暖砖女儿墙与石柱 + 停栖两只咕咕白鸽
    addBox([0, 1.15, -4.40], [BOARD_SIZE, 2.30, 0.56], T.adobeWall);
    addBox([0, 2.38, -4.40], [BOARD_SIZE + 0.2, 0.24, 0.78], T.plaster);
    for (const px of [-11.5, -4.2, 3.8, 11.5]) addBox([px, 1.30, -4.40], [0.78, 2.60, 0.84], T.plaster);
    addBox([7.4, 2.66, -4.40], [0.38, 0.30, 0.34], T.birdBlue, { part: 9, pivot: [7.4, 2.5, -4.4], stretch: true });
    addBox([8.6, 2.66, -4.40], [0.38, 0.30, 0.34], T.birdBlue, { part: 9, pivot: [8.6, 2.5, -4.4], stretch: true });
    // 女儿墙外层叠夏日山城陶瓦坡屋海（每栋全部采用 addScenePitchedRoof 真斜坡陶瓦顶 + 小烟囱 + 暖窗！）
    addSceneRidgeHill(-6.5, 4.8, -14.2, 6.5, 6.5, 2.0, T.mtnFar, 9, -12.0);
    addSceneRidgeHill( 6.5, 5.0, -14.2, 6.5, 6.5, 2.0, T.mtnFar, 9, -12.0);
    for (const [hx, hz, hw, hh] of [
      [-9.8,-7.8,3.6,2.8],[-5.4,-8.2,3.8,3.2],[-0.8,-7.6,4.0,3.0],[4.0,-8.0,3.8,3.4],[8.8,-7.8,4.0,2.9],
      [-7.6,-11.4,4.0,3.6],[-2.4,-11.6,4.2,3.8],[2.8,-11.2,4.0,3.5],[7.8,-11.5,4.2,3.6],
    ]) {
      addBox([hx, hh * 0.5, hz], [hw, hh, 2.8], T.plaster);
      addScenePitchedRoof(hx, hh, hz, hw + 0.50, 3.25, 1.55, T.terracottaTown, 3);
      addBox([hx + hw * 0.28, hh + 0.85, hz - 0.3], [0.46, 0.95, 0.46], T.adobeWall); // 屋顶小烟囱
      addBox([hx - hw * 0.22, hh * 0.58, hz + 1.44], [0.68, 0.72, 0.08], T.win, { stretch: true, tag: 4 });
      addBox([hx + hw * 0.22, hh * 0.58, hz + 1.44], [0.68, 0.72, 0.08], T.win, { stretch: true, tag: 4 });
    }
    // 三只高飞在盛夏晴空中的彩色菱形风筝（含竹骨架十字 + 三节波浪飘带长尾巴 + 牵引风筝线！）
    for (const [kx, ky, kz, ks, col] of [
      [-8.6, 8.6, -5.2, 1.55, T.kiteRed],
      [-1.8, 9.8, -6.0, 1.45, T.bikeTeal],
      [ 7.2, 9.1, -5.6, 1.60, T.kiteRed],
    ]) {
      const kp = [kx, ky - 2.4, kz];
      addBox([kx, ky, kz], [ks, ks, 0.08], col, { rot: [0.18, 0.1, 0.785], part: 8, pivot: kp, stretch: true });
      addBox([kx, ky, kz + 0.05], [ks * 1.36, 0.08, 0.06], T.darkWood, { rot: [0.18, 0.1, 0.0], part: 8, pivot: kp });
      addBox([kx, ky, kz + 0.05], [0.08, ks * 1.36, 0.06], T.darkWood, { rot: [0.18, 0.1, 0.0], part: 8, pivot: kp });
      // 三节飘曳彩带风筝尾（红黄白蝴蝶结！）
      addBox([kx - 0.15, ky - 1.25, kz], [0.12, 0.85, 0.08], T.lhWhite, { rot: [0, 0,  0.22], part: 8, pivot: kp });
      addBox([kx - 0.35, ky - 1.98, kz], [0.34, 0.22, 0.08], T.flowerY, { rot: [0, 0, -0.18], part: 8, pivot: kp });
      addBox([kx - 0.52, ky - 2.65, kz], [0.12, 0.85, 0.08], T.flowerP, { rot: [0, 0,  0.30], part: 8, pivot: kp });
    }
    // 天台设施：左粉白条纹凉棚（带波浪垂檐 + 野餐垫 + 彩抱枕与夏日茶果盘）+ 繁花花槽
    const pgX = -6.80, pgZ = 1.60;
    for (const [ox, oz] of [[-3.4,-2.4],[3.4,-2.4],[-3.4,2.4],[3.4,2.4]]) addBox([pgX + ox, 1.55, pgZ + oz], [0.22, 3.10, 0.22], T.metal);
    addBox([pgX, 3.18, pgZ], [7.80, 0.22, 5.50], T.kiteAwning, { rot: [0.08, 0, 0] });
    for (let x = pgX - 3.2; x <= pgX + 3.2; x += 1.08) {
      addBox([x, 2.74, pgZ + 2.68], [0.95, 0.40, 0.10], T.kiteAwning, { part: 8, pivot: [x, 2.95, pgZ + 2.68] });
    }
    addBox([pgX, 0.04, pgZ + 0.4], [5.80, 0.05, 4.20], T.rugRed);
    addBox([pgX - 1.6, 0.24, pgZ + 0.2], [0.95, 0.34, 0.85], T.bikeTeal); // 抱枕
    addBox([pgX + 1.5, 0.24, pgZ + 0.8], [0.95, 0.34, 0.85], T.flowerY);
    addBox([pgX, 0.22, pgZ + 0.5], [1.25, 0.14, 0.95], T.wood);           // 夏日水果茶盘
    addBox([pgX - 0.2, 0.42, pgZ + 0.5], [0.42, 0.26, 0.38], T.leaf);     // 西瓜
    // 两侧丰茂赤陶花槽（盛开粉黄花朵）
    for (const fx of [-11.0, 10.8]) {
      addBox([fx, 0.48, 2.0], [1.65, 0.96, 2.75], T.adobeWall);
      addBox([fx, 1.24, 2.0], [1.85, 0.78, 2.85], T.leaf, { tag: 2 });
      addBox([fx, 1.72, 1.4], [0.46, 0.36, 0.46], T.flowerP);
      addBox([fx, 1.72, 2.6], [0.46, 0.36, 0.46], T.flowerY);
    }
    // 中央带腿手工风筝制作木桌（桌上摆风筝半成品 + 绕线轴）+ 右侧宽木躺椅（带斜靠背与椅腿）
    addBox([-0.6, 1.05, 1.8], [3.50, 0.20, 1.90], T.wood);
    for (const [ox, oz] of [[-1.5,-0.75],[1.5,-0.75],[-1.5,0.75],[1.5,0.75]]) addBox([-0.6 + ox, 0.52, 1.8 + oz], [0.18, 1.04, 0.18], T.darkWood);
    addBox([-1.0, 1.22, 1.8], [1.25, 0.10, 1.15], T.kiteRed, { rot: [0, 0.35, 0], stretch: true });
    addBox([ 0.45, 1.34, 1.75], [0.44, 0.38, 0.44], T.step); // 风筝线轴
    addBox([ 6.2, 0.72, 2.2], [4.70, 0.24, 2.40], T.wood);
    for (const [ox, oz] of [[-2.0,-0.95],[2.0,-0.95],[-2.0,0.95],[2.0,0.95]]) addBox([6.2 + ox, 0.36, 2.2 + oz], [0.20, 0.72, 0.20], T.darkWood);
    addBox([ 6.2, 1.45, 1.15], [4.70, 1.05, 0.22], T.wood, { rot: [-0.24, 0, 0] });
    addBox([ 6.2, 0.90, 2.25], [4.25, 0.18, 2.00], T.lhWhite); // 躺椅软垫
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

  // 返回 (px,py,pz) => AO 系数，用于给每个顶点烘焙接触阴影
  function buildOccupancyAo() {
    const CELL = AO_CELL;
    const gx0 = BOARD_MIN_X - 1.5, gy0 = -1.8, gz0 = BOARD_MIN_Z - 1.5;
    const nx = Math.ceil((BOARD_SIZE + 3.0) / CELL), ny = Math.ceil(12.0 / CELL), nz = Math.ceil((BOARD_SIZE + 3.0) / CELL);
    const occ = new Uint8Array(nx * ny * nz);
    const boxes = cuboids.map(cuboidAabb);
    cuboids.forEach((b, bi) => {
      if (b.tag === 6 || b.tag === 7 || b.tag === 8 || isMovingPart(b)) return;
      const [x0, x1, y0, y1, z0, z1] = boxes[bi];
      const i0 = Math.max(0, Math.ceil((x0 - gx0) / CELL - 0.5)), i1 = Math.min(nx - 1, Math.floor((x1 - gx0) / CELL - 0.5));
      const j0 = Math.max(0, Math.ceil((y0 - gy0) / CELL - 0.5)), j1 = Math.min(ny - 1, Math.floor((y1 - gy0) / CELL - 0.5));
      const k0 = Math.max(0, Math.ceil((z0 - gz0) / CELL - 0.5)), k1 = Math.min(nz - 1, Math.floor((z1 - gz0) / CELL - 0.5));
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) occ[(k * ny + j) * nx + i] = 1;
    });
    const occAt = (x, y, z) => {
      const i = Math.floor((x - gx0) / CELL), j = Math.floor((y - gy0) / CELL), k = Math.floor((z - gz0) / CELL);
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return 0;
      return occ[(k * ny + j) * nx + i];
    };
    return (px, py, pz) => {
      let c = 0;
      for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        c += occAt(px + di * CELL, py + dj * CELL, pz + dk * CELL);
      }
      return Math.max(0.45, 1 - 0.75 * c / 27);
    };
  }

  // 地面接触 AO：把落在地表上的构件投影成一张 128×128 的遮挡图（1=无遮挡）
  function buildGroundAoTexture() {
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
    cuboids.forEach((b) => {
      if (b.tag === 6 || b.tag === 7 || b.tag === 8 || isMovingPart(b)) return;
      const [x0, x1, y0, y1, z0, z1] = cuboidAabb(b);
      if (y1 <= 0.12 || y0 > 6.5) return;
      if (x1 - x0 < 0.28 || z1 - z0 < 0.28 || (x1 - x0) * (z1 - z0) < 0.15) return;
      const w = y0 <= 0.45 ? 1.0 : 0.36;
      const i0 = Math.max(0, Math.floor((x0 - bx0) / bs * N)), i1 = Math.min(N - 1, Math.floor((x1 - bx0) / bs * N));
      const k0 = Math.max(0, Math.floor((z0 - bz0) / bs * N)), k1 = Math.min(N - 1, Math.floor((z1 - bz0) / bs * N));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) g[k * N + i] = Math.max(g[k * N + i], w);
    });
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
  function harvestSceneLights() {
    const boxes = cuboids.map(b => ({ b, aabb: cuboidAabb(b) }));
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
      } else if (t === 16 || t === 17 || t === 18 || t === 19) {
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
          radius: 4.4,
          strength: 0.90,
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

  function buildCuboidBatch() {
    const unit = buildUnitCubeGeo();
    const stride = 16;
    const totalVerts = cuboids.length * unit.count + customTris.length * 3;
    const data = new Float32Array(totalVerts * stride);
    const aoAt = buildOccupancyAo();
    const finishes = festivalMaterialTags[currentSceneId];
    let ptr = 0;

    cuboids.forEach(b => {
      const m = Mat4.trs(b.pos, b.rot, b.size);
      const mr = Mat4.trs([0, 0, 0], b.rot, [1, 1, 1]);
      const piv = b.pivot || [0, 0, 0];
      // 整块底座只有 4 个顶角，逐顶点 AO 只会拉出一条横跨全场的错误渐变，地面改由 AO 贴图负责
      const useAo = !(b.size[0] >= 18 && b.size[2] >= 18);
      // 草簇/碎石/小花这类小细节件不参与烘焙 AO（否则 2~3 像素的小方块会被压成一团黑）
      const isDetail = Math.max(b.size[0], b.size[1], b.size[2]) <= 0.5;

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
        data[ptr++] = b.tag + (finishes?.get(ty*16+tx) || 0);
        data[ptr++] = b.part;
        data[ptr++] = piv[0]; data[ptr++] = piv[1]; data[ptr++] = piv[2];
        data[ptr++] = isDetail ? 2.0 : (useAo ? aoAt(wx + wnx * 0.42, wy + wny * 0.42, wz + wnz * 0.42) : 1.0);
      }
    });

    // 追加棱面 3D 像素山脉、球体、穹顶与帐篷三角形
    customTris.forEach(tr => {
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
    });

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
    cuboidBatch = { vao, count: totalVerts, groundAoTex: buildGroundAoTexture(), lights: harvestSceneLights() };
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

    // 采样棱面 3D 山脉三角形到像素点云（确保 Splat 模式下远山同样呈现自然棱面山峰！）
    customTris.forEach(tr => {
      const step = tr.tag === 2 ? 0.14 : 0.23;
      const e1 = Math.hypot(tr.b[0] - tr.a[0], tr.b[1] - tr.a[1], tr.b[2] - tr.a[2]);
      const e2 = Math.hypot(tr.c[0] - tr.a[0], tr.c[1] - tr.a[1], tr.c[2] - tr.a[2]);
      const n = Math.max(2, Math.round(Math.max(e1, e2) / step));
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
    splatBatch = { vao, count };
    const cKey = currentSceneCacheKey();
    if (sceneCache[cKey]) sceneCache[cKey].splatBatch = splatBatch;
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
    const targetId = SUPPORTED_SCENES.has(id) ? id : 'farm';
    currentSceneId = targetId;
    if (!initialized) return;
    const cacheKey = currentSceneCacheKey(targetId);
    let entry = sceneCache[cacheKey];
    if (!entry) {
      (SCENE_BUILDERS[targetId] || buildFarmSceneCuboids)();
      buildCuboidBatch();
      entry = { cuboids, customTris, cuboidBatch, splatBatch: null };
      sceneCache[cacheKey] = entry;
    } else {
      cuboids = entry.cuboids;
      customTris = entry.customTris;
      cuboidBatch = entry.cuboidBatch;
      splatBatch = entry.splatBatch;
    }
    if (cfg.mode === 'splat' && !splatBatch) ensureSplatBatch();
    notifyStats();
  }

  /* ==================== 动态宠物 3D 挤出切片 + 地面影子缓冲 ==================== */
  function buildPetDynamicBuffers() {
    petVao = gl.createVertexArray();
    gl.bindVertexArray(petVao);
    petVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, petVbo);
    // 每只宠物/小摆件 3 层立体切片 × 6 顶点 × 7 floats (pos3, uv2, shade1, depthBias1)
    gl.bufferData(gl.ARRAY_BUFFER, 48 * 3 * 6 * 7 * 4, gl.DYNAMIC_DRAW);
    const B = 4, S = 7 * B;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, S, 3 * B);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, S, 5 * B);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, S, 6 * B);
    gl.bindVertexArray(null);

    shadowVao = gl.createVertexArray();
    gl.bindVertexArray(shadowVao);
    shadowVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, shadowVbo);
    // 每只影子 6 顶点 × 6 floats (pos3, localUv2, kind1: 0=影子 1=点击波纹)
    gl.bufferData(gl.ARRAY_BUFFER, 52 * 6 * 6 * 4, gl.DYNAMIC_DRAW);
    const SS = 6 * B;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, SS, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, SS, 3 * B);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, SS, 5 * B);
    gl.bindVertexArray(null);
  }

  /* ==================== 3D 天气雨丝(LINES)/雪花(POINTS)粒子缓冲 ==================== */
  function buildWeatherParticles() {
    weatherCount = 280;
    const snowArr = new Float32Array(weatherCount * 5);
    const rainArr = new Float32Array(weatherCount * 2 * 5);
    let s = 9182;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < weatherCount; i++) {
      const x = (rnd() - 0.5) * BOARD_SIZE;
      const y = rnd() * 11.5;
      const z = BOARD_CENTER_Z + (rnd() - 0.5) * BOARD_SIZE;
      const ph = rnd();
      snowArr[i * 5 + 0] = x; snowArr[i * 5 + 1] = y; snowArr[i * 5 + 2] = z; snowArr[i * 5 + 3] = ph; snowArr[i * 5 + 4] = 0.0;
      const r0 = i * 10;
      rainArr[r0 + 0] = x; rainArr[r0 + 1] = y; rainArr[r0 + 2] = z; rainArr[r0 + 3] = ph; rainArr[r0 + 4] = 0.0;
      rainArr[r0 + 5] = x; rainArr[r0 + 6] = y; rainArr[r0 + 7] = z; rainArr[r0 + 8] = ph; rainArr[r0 + 9] = 1.0;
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
      gl.bindVertexArray(null);
      return vao;
    };
    weatherVao = makeWeatherVao(snowArr);
    rainVao = makeWeatherVao(rainArr);
  }

  /* ==================== 着色器 ==================== */
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function link(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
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

  vec3 shadeWorld(vec3 albedo, vec3 W, vec3 N, float ao, float tag, vec3 fabricPos) {
    int t = int(tag + 0.5);
    if (t == 6) {
      if (uFireStr < 0.05) return vec3(0.24, 0.12, 0.10);
      return albedo * (1.28 + 0.25 * uFireStr);
    }
    if (t == 7) {
      return mix(vec3(0.76, 0.80, 0.86), vec3(0.42, 0.46, 0.56), uWinGlow * 0.65) * uBright;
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
    vec3 col = c * (hemi * ao + uSunCol * ndl * (0.45 + 0.55 * ao));

    if (t == 9) col = mix(col, uSkyCol * 1.18, 0.16);
    else if (t == 10) col = mix(col, uSkyCol * 1.12, 0.07);
    else if (t == 12) col = mix(col, uSkyCol * 1.05, 0.16);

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
    if (t == 5 && uLanternStr > 0.05) {
      float isGlass = smoothstep(0.45, 0.75, albedo.r);
      col = mix(col, vec3(1.0, 0.92, 0.62) * 1.40, isGlass * clamp(uLanternStr * 1.6, 0.0, 1.0));
    }
    if (t >= 16 && t <= 19) {
      // 节日发光灯饰（红宫灯 / 金星南瓜月灯 / 紫粉星灯 / 青玉花灯）：日间鲜明、入夜自发光通透
      float glowK = clamp(0.28 + uWinGlow * 0.72 + uLanternStr * 0.35, 0.0, 1.0);
      float lumF = dot(albedo, vec3(0.30, 0.59, 0.11));
      float litMask = smoothstep(0.22, 0.62, lumF);
      vec3 litCol = albedo * 1.28 + vec3(0.14, 0.10, 0.08);
      col = mix(col, litCol, litMask * glowK);
    }
    return col;
  }`;

  function initShaders() {
    const cuboidVS = `#version 300 es
    layout(location=0) in vec3 aPos;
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
    uniform float uClockOn;

    out vec3 vWPos;
    out vec3 vFabricPos;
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
      if (int(aTag + 0.5) == 8 && uRainOn < 0.5) {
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
      } else if (pid == 22) {
        // 风向标：保持指向风向并随气流微幅摆动（不瞎转圈）
        float yaw = sin(uTime * 1.8) * 0.14;
        p = aPivot + rotY(p - aPivot, yaw); n = rotY(n, yaw);
      }

      vec4 vp = uV * vec4(p, 1.0);
      vWPos = p;
      vFabricPos = aPos;
      vWNrm = normalize(n);
      vVNrm = normalize(mat3(uV) * n);
      vLocalUv = aLocalUv;
      vTile = aTile;
      vTag = aTag;
      vViewZ = -vp.z;
      vAO = aAO;
      gl_Position = uVP * vec4(p, 1.0);
    }`;

    const cuboidFS = `#version 300 es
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

    void main() {
      int tId = int(vTag + 0.5);
      if ((tId == 13 || tId == 19) && abs(vWPos.x) > 12.92) discard;
      vec3 N = normalize(vWNrm);
      if (tId == 20) {
        // 星际空间站：高精细像素风 3D 蔚蓝地球（自转大陆、浮云、极冠、晨昏线与青色大气层辉光）
        float lon = atan(N.x, N.z) + uTime * 0.08;
        float lat = asin(clamp(N.y, -1.0, 1.0));
        vec2 q = floor(vec2(lon * 11.5, lat * 15.0)) / vec2(11.5, 15.0);
        float cont = sin(q.x * 1.9 + 0.65) * cos(q.y * 2.2 - 0.15)
                   + 0.50 * sin(q.x * 3.7 - q.y * 2.8 + 1.35)
                   + 0.26 * cos(q.x * 6.0 + q.y * 5.2);
        vec3 col = vec3(0.12, 0.36, 0.66); // 深海蔚蓝
        if (cont > 0.02) col = vec3(0.20, 0.54, 0.78); // 浅海青蓝
        if (cont > 0.16) col = vec3(0.42, 0.69, 0.42); // 翠绿大陆
        if (cont > 0.50) col = vec3(0.68, 0.72, 0.48); // 高原暖黄绿
        if (abs(q.y) > 1.12) col = vec3(0.88, 0.95, 1.0); // 南北极冰冠
        vec2 qc = floor(vec2((lon + uTime * 0.04) * 14.0, lat * 16.0)) / vec2(14.0, 16.0);
        float cld = sin(qc.x * 3.1 + 1.9) * cos(qc.y * 4.3 + 0.6) + 0.48 * sin(qc.x * 6.2 - qc.y * 4.8);
        if (cld > 0.66) col = mix(col, vec3(0.94, 0.98, 1.0), 0.86);
        float ndl = dot(N, normalize(vec3(-0.55, 0.46, 0.70)));
        float lit = ndl > 0.28 ? 1.06 : (ndl > -0.14 ? 0.78 : 0.26);
        float rim = pow(1.0 - max(0.0, N.z), 2.2);
        col = col * lit + vec3(0.36, 0.80, 1.0) * rim * (0.45 + 0.45 * max(0.0, ndl + 0.3));
        outColor = vec4(clamp(col * uBright, 0.0, 1.0), 1.0);
        outMeta = vec4(normalize(vVNrm) * 0.5 + 0.5, clamp(vViewZ / 86.0, 0.0, 1.0));
        return;
      }
      if (tId == 21) {
        // 星际空间站：高精细像素风 3D 环形山月球（月海暗斑、环形山、立体晨昏明暗）
        float lon = atan(N.x, N.z);
        float lat = asin(clamp(N.y, -1.0, 1.0));
        vec2 q = floor(vec2(lon * 10.5, lat * 12.5)) / vec2(10.5, 12.5);
        float maria = sin(q.x * 2.4 + 0.8) * cos(q.y * 2.8 - 0.3) + 0.45 * sin(q.x * 5.2 - q.y * 4.1);
        vec3 col = maria > 0.28 ? vec3(0.56, 0.60, 0.68) : vec3(0.84, 0.82, 0.77);
        vec2 cell = fract(vec2(q.x * 2.6 + 0.4, q.y * 3.1 + 0.2)) - 0.5;
        float cd = length(cell);
        if (cd < 0.22) col *= 0.82;
        else if (cd < 0.30) col *= 1.06;
        float ndl = dot(N, normalize(vec3(-0.62, 0.44, 0.65)));
        float lit = ndl > 0.22 ? 1.06 : (ndl > -0.18 ? 0.74 : 0.24);
        col *= lit;
        outColor = vec4(clamp(col * uBright, 0.0, 1.0), 1.0);
        outMeta = vec4(normalize(vVNrm) * 0.5 + 0.5, clamp(vViewZ / 86.0, 0.0, 1.0));
        return;
      }
      vec2 uvIn = vLocalUv;
      if (tId == 16) {
        uvIn += vec2(-uTime * 0.48, sin(vWPos.x * 0.7 + uTime * 1.5) * 0.04);
      } else if (tId == 17) {
        uvIn += vec2(sin(vWPos.z * 0.85 + uTime * 1.1) * 0.06, -uTime * 0.24);
      } else if (tId == 18) {
        // 竖向 Z 轴流水（樱花庭院溪流 / 水车引水渠）
        uvIn += vec2(sin(vWPos.z * 0.9 + uTime * 1.4) * 0.04, -uTime * 0.52);
      }
      vec2 fuv = fract(uvIn);
      vec2 atlasUv = (vTile * 16.0 + clamp(fuv * 16.0, 0.25, 15.75)) / 256.0;
      vec3 albedo = texture(uAtlas, atlasUv).rgb;
      if (tId == 16 && N.y > 0.5) {
        // 顺着河道 X 轴水平滑行的纤细像素流丝
        float lane = floor(vWPos.z * 2.1 + 0.5);
        float laneBand = 1.0 - smoothstep(0.08, 0.22, abs(fract(vWPos.z * 2.1) - 0.5));
        float dash = step(0.68, sin(vWPos.x * 0.95 - uTime * 2.6 + lane * 2.37) * 0.5 + 0.5);
        albedo = mix(albedo, vec3(0.86, 0.96, 1.0), laneBand * dash * 0.42);
      } else if (tId == 17 && N.y > 0.5) {
        // 柔和向岸推进的水平海浪浪脊与稀疏星点波光
        float waveBand = smoothstep(0.78, 0.96, sin(vWPos.z * 1.45 - uTime * 2.2 + sin(vWPos.x * 0.45) * 0.65));
        float waveBreak = smoothstep(-0.2, 0.5, sin(vWPos.x * 1.1 + floor(vWPos.z * 0.8) * 2.1 + uTime * 0.6));
        float sparkle = step(0.92, sin(vWPos.x * 2.9 + uTime * 1.8) * cos(vWPos.z * 2.5 - uTime * 1.3));
        albedo = mix(albedo, vec3(0.90, 0.97, 1.0), clamp(waveBand * waveBreak * 0.34 + sparkle * 0.24, 0.0, 0.48));
      } else if (tId == 18 && N.y > 0.5) {
        // 顺着竖向溪道 +Z 方向流动的纤细像素水丝
        float lane = floor(vWPos.x * 2.3 + 0.5);
        float laneBand = 1.0 - smoothstep(0.08, 0.24, abs(fract(vWPos.x * 2.3) - 0.5));
        float dash = step(0.66, sin(vWPos.z * 1.05 - uTime * 2.8 + lane * 2.19) * 0.5 + 0.5);
        albedo = mix(albedo, vec3(0.86, 0.96, 1.0), laneBand * dash * 0.45);
      }

      float ao = 1.0;
      {
        bool isDetail = vAO > 1.5;
        ao = isDetail ? 1.0 : vAO;
        if (!isDetail) {
          if (N.y > 0.5 && vWPos.y < 0.06 && vWPos.y > -0.02) {
            ao *= texture(uGroundAO, (vWPos.xz - uBoard.xy) / uBoard.zw).r;
          }
          if (abs(N.y) < 0.5 && vWPos.y > -0.05) ao *= mix(0.74, 1.0, smoothstep(0.0, 0.65, vWPos.y));
        }
      }

      vec3 col = shadeWorld(albedo, vWPos, N, ao, vTag, vFabricPos);
      float alpha = int(vTag + 0.5) == 7 ? 0.82 : 1.0;
      outColor = vec4(col, alpha);
      outMeta = vec4(normalize(vVNrm) * 0.5 + 0.5, clamp(vViewZ / 86.0, 0.0, 1.0));
    }`;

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

    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;

    void main() {
      vec2 pc = gl_PointCoord * 2.0 - 1.0;
      if (dot(pc, pc) > 1.0) discard;
      vec3 N = normalize(vWNrm);
      float dome = 0.93 + 0.10 * (1.0 - dot(pc, pc));
      vec3 col = shadeWorld(vCol * dome, vWPos, N, vAo, vTag, vWPos);
      float alpha = int(vTag + 0.5) == 7 ? 0.82 : 1.0;
      outColor = vec4(col, alpha);
      outMeta = vec4(normalize(vVNrm) * 0.5 + 0.5, clamp(vViewZ / 86.0, 0.0, 1.0));
    }`;

    // 3D 实时行走宠物立牌着色器（3 层挤出立体厚度 + 真实昼夜/篝火/提灯光照）
    const petVS = `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec2 aUv;
    layout(location=2) in float aShade;
    layout(location=3) in float aActive;
    uniform mat4 uVP;
    uniform mat4 uV;
    out vec3 vWPos;
    out vec2 vUv;
    out float vShade;
    out float vViewZ;
    out float vGlow;
    void main() {
      vec4 vp = uV * vec4(aPos, 1.0);
      vWPos = aPos;
      vUv = aUv;
      vShade = aShade;
      vViewZ = -vp.z;
      vGlow = step(1.5, aActive);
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
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec2 aUv;
    layout(location=2) in float aKind;
    uniform mat4 uVP;
    out vec2 vUv;
    out float vKind;
    void main() {
      vUv = aUv;
      vKind = aKind;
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
    layout(location=1) in float aEnd;
    uniform mat4 uVP;
    uniform float uTime;
    uniform int uWeatherMode; // 0=雨丝 1=雪花 2=樱花花瓣
    uniform float uMinZ;
    uniform float uMaxZ;
    void main() {
      float zNorm = clamp((aSeed.z - (-15.0)) / 26.0, 0.0, 1.0);
      float zBase = mix(uMinZ, uMaxZ, zNorm);
      float spd = uWeatherMode == 0 ? 7.8 : (uWeatherMode == 1 ? 0.65 : 0.72);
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
      } else {
        x -= y * 0.08;
        if (aEnd > 0.5) {
          x += 0.14;
          y += 0.76;
        }
      }
      gl_Position = uVP * vec4(x, y, z, 1.0);
      gl_PointSize = uWeatherMode == 2 ? 3.2 : 2.4;
    }`;

    const weatherFS = `#version 300 es
    precision highp float;
    precision highp int;
    uniform int uWeatherMode;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      if (uWeatherMode == 2) {
        outColor = vec4(1.0, 0.75, 0.85, 0.92);
      } else if (uWeatherMode == 1) {
        outColor = vec4(0.96, 0.98, 1.0, 0.82);
      } else {
        outColor = vec4(0.68, 0.80, 0.94, 0.74);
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

    void main() {
      vec2 pxCoord = floor(vUv * uTexSize);
      vec2 uv = (pxCoord + 0.5) / uTexSize;
      vec2 texel = 1.0 / uTexSize;

      vec4 base = texture(uColorTex, uv);
      vec4 meta = texture(uMetaTex, uv);
      bool isBg = base.a < 0.5;

      vec3 sky = mix(uSkyBot, uSkyTop, clamp(uv.y * 1.08, 0.0, 1.0));
      if (isBg && uStarVis > 0.15) {
        vec2 sc = floor(pxCoord / 2.0);
        float h = fract(sin(dot(sc, vec2(127.1, 311.7))) * 43758.5453);
        if (h > 0.9965 && uv.y > 0.28) {
          float tw = 0.60 + 0.40 * sin(uTime * 2.3 + h * 100.0);
          sky += vec3(0.96, 0.93, 0.80) * tw * 0.72 * uStarVis;
        }
      }
      // 天空与场景受光面同步变亮/变暗，场景本体的倍率在 shadeWorld 里按材质标签处理
      sky = clamp(sky * uBright, 0.0, 1.0);

      vec3 col = isBg ? sky : base.rgb;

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
        float dg = length((uv - gs.xy) * asp);
        if (dg > 0.32) continue;
        float occ = isBg ? 1.0 : smoothstep(-0.045, 0.025, meta.a - gc.w);
        float outer = exp(-dg * gs.z);
        float core = exp(-dg * gs.z * 2.8);
        haloAcc += gc.rgb * (outer * 0.16 + core * 0.14) * gs.w * (0.28 + 0.72 * occ);
      }
      col += haloAcc / (vec3(1.0) + haloAcc * 1.15);

      if (uDither == 1) {
        float b = bayer4(pxCoord);
        float levels = 20.0;
        col = floor(clamp(col, 0.0, 1.0) * levels + b * 0.85 + 0.5) / levels;
      } else {
        col = clamp(col, 0.0, 1.0);
      }

      fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`;

    cuboidProg = link(cuboidVS, cuboidFS);
    // 烘焙光影风格用：把同一批构件沿太阳方向压到地表，形成平面投影阴影
    const castShadowVS = cuboidVS
      .replace('uniform mat4 uVP;', 'uniform mat4 uVP;\n    uniform vec3 uSunDir;')
      .replace('out float vAO;', 'out float vAO;\n    out float vSrcY;')
      .replace('gl_Position = uVP * vec4(p, 1.0);', `
      int sTag = int(aTag + 0.5);
      int sPart = int(aPart + 0.5);
      if (sTag == 6 || sTag == 7 || sTag == 8 || sPart == 19 || sPart == 20) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vSrcY = p.y;
      vec3 sp = p - uSunDir * (max(p.y - 0.03, 0.0) / max(uSunDir.y, 0.08));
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
    castShadowProg = link(castShadowVS, castShadowFS);
    splatProg = link(splatVS, splatFS);
    petProg = link(petVS, petFS);
    shadowProg = link(shadowVS, shadowFS);
    weatherProg = link(weatherVS, weatherFS);
    beamProg = link(beamVS, beamFS);
    postProg = link(postVS, postFS);
    emptyVao = gl.createVertexArray();
    // 构建灯塔双交叉面体积光束（水平扇面 + 竖直扇面，任意 3D 视角都立体可见）
    const L = 14.8, W = 3.8, H = 2.6, drop = -1.8;
    const beamVerts = new Float32Array([
      // 水平扇面
      0, 0, -0.25, 0, -0.2,   0, 0,  0.25, 0,  0.2,   L, drop,  W, 1,  1,
      0, 0, -0.25, 0, -0.2,   L, drop,  W, 1,  1,     L, drop, -W, 1, -1,
      // 竖直扇面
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
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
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
      L.skyTop = mix3(L.skyTop, [0.36, 0.44, 0.54], 0.38);
      L.skyBot = mix3(L.skyBot, [0.58, 0.65, 0.72], 0.35);
      L.sunCol = mix3(L.sunCol, [0.72, 0.78, 0.84], 0.38);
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
    const builtIn = cuboidBatch?.lights;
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
    const shadowData = [];
    const petData = [];

    // 相机水平右向量与前向量（让 3D 挤出立牌永远端正面向观察者，旋转 360° 始终清晰立体！）
    const rightX = Math.cos(cfg.yaw), rightZ = -Math.sin(cfg.yaw);
    const fwdX = Math.sin(cfg.yaw), fwdZ = Math.cos(cfg.yaw);

    const pushShadowQuad = (wx, wz, rx, rz, kind) => {
      const y = groundYAt(wx, wz) + 0.016;
      const v0 = [wx - rx, y, wz - rz, 0, 0, kind];
      const v1 = [wx + rx, y, wz - rz, 1, 0, kind];
      const v2 = [wx + rx, y, wz + rz, 1, 1, kind];
      const v3 = [wx - rx, y, wz + rz, 0, 1, kind];
      shadowData.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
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
        const wx = mapX(p.x);
        const wz = isSpace ? (-4.6 + ((i * 3.7) % 8.4)) : mapZ(p.y);
        const worldW = (sp.w / 16) * 1.28 * p.scale;
        const worldH = (sp.h / 16) * 1.28 * p.scale;
        const hopY = Math.max(0, -(p.hopY || 0) * 0.085);
        const spaceBaseY = isSpace
          ? (lerp(6.4, 0.8, clamp01((p.y - 19) / 154)) + Math.sin(animTime * 2.1 + i * 1.35) * 0.16)
          : 0;

        // 脚下接地柔影（失重空间站里宠物悬浮空中，不画地面投影）
        if (!isSpace) pushShadowQuad(wx, wz, worldW * 0.42, worldW * 0.30, 0.0);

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
          const y0 = isSpace ? spaceBaseY : (groundYAt(wx, wz) + 0.02 + hopY), y1 = y0 + worldH;
          const act = p.active ? 1.0 : 0.0;
          petData.push(
            x0, y0, z0, uL, sp.v1, shade, act,
            x1, y0, z1, uR, sp.v1, shade, act,
            x1, y1, z1, uR, sp.v0, shade, act,
            x0, y0, z0, uL, sp.v1, shade, act,
            x1, y1, z1, uR, sp.v0, shade, act,
            x0, y1, z0, uL, sp.v0, shade, act,
          );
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
        petData.push(
          x0, y0, z0, sp.u0, sp.v1, shade, lit,
          x1, y0, z1, sp.u1, sp.v1, shade, lit,
          x1, y1, z1, sp.u1, sp.v0, shade, lit,
          x0, y0, z0, sp.u0, sp.v1, shade, lit,
          x1, y1, z1, sp.u1, sp.v0, shade, lit,
          x0, y1, z0, sp.u0, sp.v0, shade, lit,
        );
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
    if (shadowData.length) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(shadowProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(shadowProg, 'uVP'), false, VP);
      gl.bindVertexArray(shadowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, shadowVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(shadowData));
      gl.drawArrays(gl.TRIANGLES, 0, shadowData.length / 6);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 2) 画 3D 挤出像素宠物（真实深度测试与建筑前后遮挡！）
    if (petData.length) {
      gl.disable(gl.CULL_FACE);
      gl.useProgram(petProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(petProg, 'uVP'), false, VP);
      gl.uniformMatrix4fv(gl.getUniformLocation(petProg, 'uV'), false, V);
      gl.uniform3fv(gl.getUniformLocation(petProg, 'uSunCol'), L.sunCol);
      gl.uniform3fv(gl.getUniformLocation(petProg, 'uSkyCol'), L.skyCol);
      gl.uniform3fv(gl.getUniformLocation(petProg, 'uGroundCol'), L.groundCol);
      gl.uniform3fv(gl.getUniformLocation(petProg, 'uFirePos'), firePos);
      gl.uniform1f(gl.getUniformLocation(petProg, 'uFireStr'), fireStr);
      gl.uniform3fv(gl.getUniformLocation(petProg, 'uLanternPos'), lanternPos);
      gl.uniform1f(gl.getUniformLocation(petProg, 'uLanternStr'), lanternStr);
      gl.uniform1i(gl.getUniformLocation(petProg, 'uExtraLightCount'), extraLightCount);
      gl.uniform4fv(gl.getUniformLocation(petProg, 'uExtraLightPos[0]'), extraLightPosBuf);
      gl.uniform4fv(gl.getUniformLocation(petProg, 'uExtraLightCol[0]'), extraLightColBuf);
      gl.uniform1f(gl.getUniformLocation(petProg, 'uBright'), cfg.bright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, getActivePetAtlasTex());
      gl.uniform1i(gl.getUniformLocation(petProg, 'uPetAtlas'), 0);
      gl.bindVertexArray(petVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, petVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(petData));
      gl.drawArrays(gl.TRIANGLES, 0, petData.length / 7);
    }
  }

  /* ==================== 渲染主帧 ==================== */
  function resizeCanvas() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(r.width * dpr));
    const h = Math.max(1, Math.floor(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  let targetFps = 60;
  function renderFrame(now) {
    rafId = 0;
    if (!enabled || paused || !gl) return;
    if (now - lastT < 1000 / targetFps - 0.5) {
      rafId = requestAnimationFrame(renderFrame);
      return;
    }
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    animTime += dt;
    if (cfg.spin) cfg.yaw += dt * 0.30;

    resizeCanvas();
    const asp = canvas.width / Math.max(1, canvas.height);
    const lh = cfg.res === 0 ? canvas.height : cfg.res;
    const lw = cfg.res === 0 ? canvas.width : Math.max(160, Math.round(lh * asp));
    ensureFbo(lw, lh);

    const target = [0.0, 2.0, -1.6];
    const dist = 40.0 / cfg.zoom;
    const cp = Math.cos(cfg.pitch), sp = Math.sin(cfg.pitch);
    const eye = [
      target[0] + Math.sin(cfg.yaw) * cp * dist,
      target[1] + sp * dist,
      target[2] + Math.cos(cfg.yaw) * cp * dist,
    ];
    const V = Mat4.lookAt(eye, target, [0, 1, 0]);
    const isOrtho = cfg.cam !== 'persp';
    const halfH = (cfg.cam === 'front' ? 9.0 : 12.0) / cfg.zoom;
    const P = isOrtho
      ? Mat4.ortho(-halfH * asp, halfH * asp, -halfH, halfH, 0.5, 115.0)
      : Mat4.persp(34 * Math.PI / 180, asp, 0.5, 130.0);
    const VP = Mat4.mul(P, V);
    lastVP = VP;

    const L = evalLighting();
    const hasSeasons = currentSceneId === 'farm' || currentSceneId === 'camp' || currentSceneId === 'garden';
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
      lanternPos = [mapX(79), 0.65, mapZ(129)];
      fireStr = live.fireOn ? (0.55 + 0.95 * L.winGlow) * flicker : 0.0;
      lanternStr = L.lantern * 0.82 * flicker;
    } else if (currentSceneId === 'sea') {
      firePos = [mapX(150), 0.62, mapZ(144)];
      lanternPos = [mapX(266), 7.25, mapZ(118)];
      fireStr = live.fireOn ? (0.50 + 0.85 * L.winGlow) * flicker : 0.0;
      lanternStr = (0.35 + L.lantern * 1.15) * (0.86 + 0.14 * Math.sin(animTime * 2.2));
    } else if (currentSceneId === 'cabin') {
      firePos = [mapX(250) + 0.15, 1.15, -6.80];
      lanternPos = [mapX(250) - 0.95, 5.25, -7.05];
      fireStr = live.fireOn ? (0.88 + 0.92 * L.winGlow) * flicker : 0.0;
      lanternStr = (0.55 + 0.60 * L.winGlow) * flicker;
    } else if (currentSceneId === 'garden') {
      firePos = [7.80, 1.85, -5.50];
      lanternPos = [mapX(214), 2.05, mapZ(124)];
      fireStr = L.winGlow * 0.78;
      lanternStr = L.lantern * 0.75 * flicker;
    } else if (currentSceneId === 'study') {
      firePos = [-2.15, 2.35, -3.50];
      lanternPos = [4.50, 3.60, -4.50];
      fireStr = (0.45 + 0.95 * L.winGlow) * flicker;
      lanternStr = 0.25 + 0.45 * L.winGlow;
    } else if (currentSceneId === 'pond') {
      firePos = [mapX(22), 0.70, 7.20];
      lanternPos = [mapX(218), 2.20, 5.85];
      fireStr = L.lantern * 0.65 * flicker;
      lanternStr = L.lantern * 0.85 * flicker;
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
      firePos = [8.00, 1.35, -2.50];
      lanternPos = [4.40, 0.85, -3.60];
      fireStr = (0.65 + 0.80 * L.winGlow) * flicker;
      lanternStr = L.lantern * 0.78 * flicker;
    } else if (currentSceneId === 'laundry') {
      firePos = [9.10, 2.30, -6.50];
      lanternPos = [0.50, 7.60, -7.20];
      fireStr = 0.40 + 0.58 * L.winGlow;
      lanternStr = 0.45 + 0.52 * L.winGlow;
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
      firePos = [-1.50, 3.50, 0.20];
      lanternPos = [7.20, 3.50, 0.20];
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
      lanternPos = [9.05, 7.85, -3.80];
      fireStr = L.lantern * 0.62;
      lanternStr = L.lantern * 0.85;
    } else if (currentSceneId === 'watermill') {
      firePos = [-10.80, 2.15, 3.80];
      lanternPos = [6.80, 2.15, 3.80];
      fireStr = L.lantern * 0.72 * flicker;
      lanternStr = L.lantern * 0.72 * flicker;
    } else if (currentSceneId === 'aurora') {
      firePos = [0.00, 1.05, 5.20];
      lanternPos = [9.60, 1.05, 4.40];
      fireStr = 0.85 * flicker;
      lanternStr = 0.92 * flicker;
    } else if (currentSceneId === 'glowgrove') {
      firePos = [-7.60, 4.60, -1.80];
      lanternPos = [7.20, 5.20, -1.20];
      fireStr = 0.95 * flicker;
      lanternStr = 0.95 * flicker;
    } else if (currentSceneId === 'clocktower') {
      firePos = [-0.90, 3.20, -7.20];
      lanternPos = [10.60, 3.20, -7.20];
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
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 1.0, 1.0]);
    gl.clearBufferfi(gl.DEPTH_STENCIL, 0, 1.0, 0);

    const festivalColors = currentSceneId === 'farm' ? null : festivalDioramaColors[live.festival];
    const festivalPattern = festivalColors ? FESTIVAL_DEFS.findIndex(fest => fest.id === live.festival) + 1 : 0;
    const applyCommon = prog => {
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uVP'), false, VP);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uV'), false, V);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uSunDir'), L.sunDir);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uSunCol'), L.sunCol);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uSkyCol'), L.skyCol);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uGroundCol'), L.groundCol);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uFirePos'), firePos);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFireStr'), fireStr);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uLanternPos'), lanternPos);
      gl.uniform1f(gl.getUniformLocation(prog, 'uLanternStr'), lanternStr);
      gl.uniform1i(gl.getUniformLocation(prog, 'uExtraLightCount'), extraLightCount);
      gl.uniform4fv(gl.getUniformLocation(prog, 'uExtraLightPos[0]'), extraLightPosBuf);
      gl.uniform4fv(gl.getUniformLocation(prog, 'uExtraLightCol[0]'), extraLightColBuf);
      gl.uniform1f(gl.getUniformLocation(prog, 'uWinGlow'), L.winGlow);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uGrassTint'), S.grassTint);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uLeafTint'), S.leafTint);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uMtnFarTint'), S.mtnFarTint);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uMtnMidTint'), S.mtnMidTint);
      gl.uniform1f(gl.getUniformLocation(prog, 'uSnowMix'), S.snowMix);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFireOn'), live.fireOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uRainOn'), live.rainOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uBright'), cfg.bright);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFestivalPattern'), festivalPattern);
      if (festivalColors) {
        gl.uniform3f(gl.getUniformLocation(prog, 'uFestivalBase'), festivalColors[0], festivalColors[1], festivalColors[2]);
        gl.uniform3f(gl.getUniformLocation(prog, 'uFestivalHighlight'), festivalColors[3], festivalColors[4], festivalColors[5]);
      }
    };

    if (currentSceneId === 'train' && live.trainOn) live.trainScroll += dt * 4.4;
    if (currentSceneId === 'airship') live.airshipScroll += dt * 1.15;
    const scrollX = currentSceneId === 'train' ? live.trainScroll : (currentSceneId === 'airship' ? live.airshipScroll : 0.0);

    if (cfg.mode === 'cuboid') {
      gl.enable(gl.CULL_FACE);
      gl.useProgram(cuboidProg);
      applyCommon(cuboidProg);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uTime'), animTime);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uTrainX'), trainX);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uClockHour'), live.clock);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uScrollX'), scrollX);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uFanOn'), live.fanOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uClockOn'), live.clockOn ? 1.0 : 0.0);
      gl.uniform4f(gl.getUniformLocation(cuboidProg, 'uBoard'), BOARD_MIN_X, BOARD_MIN_Z, BOARD_SIZE, BOARD_SIZE);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.uniform1i(gl.getUniformLocation(cuboidProg, 'uAtlas'), 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, cuboidBatch.groundAoTex);
      gl.uniform1i(gl.getUniformLocation(cuboidProg, 'uGroundAO'), 2);
      gl.bindVertexArray(cuboidBatch.vao);
      gl.drawArrays(gl.TRIANGLES, 0, cuboidBatch.count);
    } else {
      ensureSplatBatch();
      gl.disable(gl.CULL_FACE);
      gl.useProgram(splatProg);
      applyCommon(splatProg);
      const ptScale = isOrtho ? (lh / (halfH * 2.0)) * 1.20 : (lh * 1.66);
      gl.uniform1f(gl.getUniformLocation(splatProg, 'uPointScale'), ptScale);
      gl.uniform1i(gl.getUniformLocation(splatProg, 'uIsOrtho'), isOrtho ? 1 : 0);
      gl.bindVertexArray(splatBatch.vao);
      gl.drawArrays(gl.POINTS, 0, splatBatch.count);
    }

    // 把全部构件沿太阳方向压到地表，叠一层不重复压暗的平面投影阴影
    if (L.sunDir[1] > 0.12 && cuboidBatch) {
      const sunLum = L.sunCol[0] * 0.30 + L.sunCol[1] * 0.50 + L.sunCol[2] * 0.20;
      const shA = 0.36 * Math.min(1.0, Math.max(0.35, sunLum));
      gl.useProgram(castShadowProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(castShadowProg, 'uVP'), false, VP);
      gl.uniformMatrix4fv(gl.getUniformLocation(castShadowProg, 'uV'), false, V);
      gl.uniform3fv(gl.getUniformLocation(castShadowProg, 'uSunDir'), L.sunDir);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uTime'), animTime);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uFireOn'), live.fireOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uRainOn'), live.rainOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uTrainX'), trainX);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uClockHour'), live.clock);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uScrollX'), scrollX);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uFanOn'), live.fanOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uClockOn'), live.clockOn ? 1.0 : 0.0);
      gl.uniform4f(gl.getUniformLocation(castShadowProg, 'uBoard'), BOARD_MIN_X, BOARD_MIN_Z, BOARD_SIZE, BOARD_SIZE);
      gl.uniform1f(gl.getUniformLocation(castShadowProg, 'uShadowA'), shA);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2.0, -4.0);
      gl.bindVertexArray(cuboidBatch.vao);
      gl.drawArrays(gl.TRIANGLES, 0, cuboidBatch.count);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.STENCIL_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 渲染实时在 3D 庭院行走的全部宠物（含接地柔影与真实 3D 遮挡！）
    renderLivePets(VP, V, L, firePos, fireStr, lanternPos, lanternStr, extraLightCount, dt);

    // 海边灯塔 3D 旋转探照光束（双侧对称扫过海面与沙滩，日夜皆清晰可见！）
    if (currentSceneId === 'sea') {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(beamProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(beamProg, 'uVP'), false, VP);
      gl.uniform3fv(gl.getUniformLocation(beamProg, 'uOrigin'), [mapX(266), 7.25, mapZ(118)]);
      gl.uniform1f(gl.getUniformLocation(beamProg, 'uStrength'), 0.48 + L.winGlow * 0.34);
      gl.bindVertexArray(beamVao);
      const baseAng = animTime * 0.55 + 2.85;
      gl.uniform1f(gl.getUniformLocation(beamProg, 'uAngle'), baseAng);
      gl.drawArrays(gl.TRIANGLES, 0, 12);
      gl.uniform1f(gl.getUniformLocation(beamProg, 'uAngle'), baseAng + Math.PI);
      gl.drawArrays(gl.TRIANGLES, 0, 12);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 3D 雨丝(LINES) / 雪花(POINTS) / 樱花花瓣粒子：
    // 室内带窗场景雨雪严格限定在室外窗外区域（z ∈ [-14.8, -8.6]），绝不飘进室内！
    const noWeatherScenes = currentSceneId === 'projection' || currentSceneId === 'space'
      || currentSceneId === 'deep' || currentSceneId === 'karst' || currentSceneId === 'glasshall';
    const windowedIndoor = currentSceneId === 'cabin' || currentSceneId === 'study'
      || currentSceneId === 'train' || currentSceneId === 'laundry'
      || currentSceneId === 'printshop' || currentSceneId === 'clocktower'
      || currentSceneId === 'greenhouse';
    const showSnow = !noWeatherScenes && (S.snowMix > 0.55 || (currentSceneId === 'cabin' && live.snowOn));
    const showRain = !noWeatherScenes && live.rainOn && !showSnow;
    if (showRain || showSnow) {
      const isSnow = showSnow;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(weatherProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(weatherProg, 'uVP'), false, VP);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uTime'), animTime);
      gl.uniform1i(gl.getUniformLocation(weatherProg, 'uWeatherMode'), isSnow ? 1 : 0);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uMinZ'), -14.8);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uMaxZ'), windowedIndoor ? -8.65 : 10.8);
      gl.bindVertexArray(isSnow ? weatherVao : rainVao);
      gl.drawArrays(isSnow ? gl.POINTS : gl.LINES, 0, isSnow ? weatherCount : weatherCount * 2);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    // 樱花庭院：3D 樱花花瓣漫天轻舞飘落（对应 2D 飘瓣特效！）
    if (currentSceneId === 'garden' && !showSnow) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(weatherProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(weatherProg, 'uVP'), false, VP);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uTime'), animTime);
      gl.uniform1i(gl.getUniformLocation(weatherProg, 'uWeatherMode'), 2);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uMinZ'), -11.5);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uMaxZ'), 10.5);
      gl.bindVertexArray(weatherVao);
      gl.drawArrays(gl.POINTS, 0, Math.floor(weatherCount * 0.65));
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    /* --- Pass 2: 描边 + Bayer 抖动 + NEAREST 上屏 --- */
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(postProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    gl.uniform1i(gl.getUniformLocation(postProg, 'uColorTex'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, metaTex);
    gl.uniform1i(gl.getUniformLocation(postProg, 'uMetaTex'), 1);

    gl.uniform2f(gl.getUniformLocation(postProg, 'uTexSize'), lw, lh);
    gl.uniform1i(gl.getUniformLocation(postProg, 'uOutline'), cfg.outline ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(postProg, 'uDither'), cfg.dither ? 1 : 0);
    gl.uniform3fv(gl.getUniformLocation(postProg, 'uSkyTop'), L.skyTop);
    gl.uniform3fv(gl.getUniformLocation(postProg, 'uSkyBot'), L.skyBot);
    gl.uniform2fv(gl.getUniformLocation(postProg, 'uFireScreen'), projectUv(VP, firePos));
    gl.uniform1f(gl.getUniformLocation(postProg, 'uFireGlow'), fireStr * 0.72);
    gl.uniform2fv(gl.getUniformLocation(postProg, 'uLanternScreen'), projectUv(VP, lanternPos));
    gl.uniform1f(gl.getUniformLocation(postProg, 'uLanternGlow'), clamp01(lanternStr * 0.52));
    gl.uniform1i(gl.getUniformLocation(postProg, 'uGlowCount'), glowCount);
    gl.uniform4fv(gl.getUniformLocation(postProg, 'uGlowScreen[0]'), glowScreenBuf);
    gl.uniform4fv(gl.getUniformLocation(postProg, 'uGlowCol[0]'), glowColBuf);
    gl.uniform1f(gl.getUniformLocation(postProg, 'uStarVis'), L.starVis);
    gl.uniform1f(gl.getUniformLocation(postProg, 'uTime'), animTime);
    gl.uniform1f(gl.getUniformLocation(postProg, 'uBright'), cfg.bright);

    gl.bindVertexArray(emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    rafId = requestAnimationFrame(renderFrame);
  }

  function notifyStats() {
    if (!onStatsCallback) return;
    onStatsCallback({
      w: fbW, h: fbH,
      cuboidCount: cuboids.length,
      splatCount: splatBatch ? splatBatch.count : 0,
      mode: cfg.mode,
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
    return { wx, wz, px: unmapX(wx), py: unmapY(wz) };
  }

  function initGL() {
    if (initialized) return true;
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return false;
    buildAtlas();
    buildPetSpriteAtlas();
    buildPetDynamicBuffers();
    buildWeatherParticles();
    initShaders();
    initialized = true;
    activateScene(currentSceneId);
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
        cfg.yaw -= dx * 0.008;
        cfg.pitch = Math.max(0.04, Math.min(1.26, cfg.pitch + dy * 0.008));
      }
    });
    el.addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false;
      if (!moved && onGroundClickCallback) {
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
      cfg.zoom = Math.max(0.62, Math.min(2.6, cfg.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    }, { passive: false });
    el.addEventListener('dblclick', () => {
      cfg.yaw = cfg.cam === 'front' ? 0.0 : -0.46;
      cfg.pitch = cfg.cam === 'front' ? 0.14 : 0.48;
      cfg.zoom = 1.0;
    });
  }

  return {
    mount(canvasEl, onStats, onGroundClick) {
      canvas = canvasEl;
      onStatsCallback = onStats || null;
      onGroundClickCallback = onGroundClick || null;
      bindPointerControls(canvas);
    },
    setEnabled(on) {
      if (on === enabled) return true;
      if (on) {
        if (!initGL()) return false;
        enabled = true;
        canvas.hidden = false;
        lastT = performance.now();
        if (cfg.mode === 'splat') ensureSplatBatch();
        notifyStats();
        if (!paused) rafId = requestAnimationFrame(renderFrame);
      } else {
        enabled = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        if (canvas) canvas.hidden = true;
      }
      return true;
    },
    isEnabled() { return enabled; },
    setPaused(value) {
      paused = value;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastT = performance.now();
      if (enabled && !paused) rafId = requestAnimationFrame(renderFrame);
    },
    setTargetFps(fps) {
      targetFps = Math.max(15, Math.min(60, Number(fps) || 60));
    },
    renderOnce() {
      if (!enabled || !gl) return;
      const wasPaused = paused;
      paused = false;
      lastT = performance.now() - 1000 / Math.max(15, targetFps);
      renderFrame(performance.now());
      if (wasPaused) {
        paused = true;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      }
    },
    setConfig(patch) {
      Object.assign(cfg, patch);
      cfg.bright = Math.min(1.2, Math.max(0.3, Number(cfg.bright) || 1.0));
      if (patch.cam) {
        if (patch.cam === 'front') { cfg.yaw = 0.0; cfg.pitch = 0.14; cfg.zoom = 1.06; }
        else if (patch.cam === 'iso') { cfg.yaw = -0.46; cfg.pitch = 0.48; cfg.zoom = 1.0; }
        else { cfg.yaw = -0.38; cfg.pitch = 0.36; cfg.zoom = 1.05; }
      }
      if (cfg.mode === 'splat' && initialized) ensureSplatBatch();
      notifyStats();
    },
    getConfig() { return { ...cfg }; },
    supportsScene(id) { return SUPPORTED_SCENES.has(id); },
    setScene(id) {
      if (!SUPPORTED_SCENES.has(id)) return false;
      currentSceneId = id;
      if (initialized) activateScene(id);
      return true;
    },
    syncFromApp(appState) {
      if (appState.clock !== undefined) live.clock = appState.clock;
      if (appState.season !== undefined) live.season = appState.season;
      if (appState.fireOn !== undefined) live.fireOn = !!appState.fireOn;
      if (appState.rainOn !== undefined) live.rainOn = !!appState.rainOn;
      if (appState.snowOn !== undefined) live.snowOn = !!appState.snowOn;
      if (appState.chimeOn !== undefined) live.chimeOn = !!appState.chimeOn;
      if (appState.trainOn !== undefined) live.trainOn = !!appState.trainOn;
      if (appState.fanOn !== undefined) live.fanOn = !!appState.fanOn;
      if (appState.clockOn !== undefined) live.clockOn = !!appState.clockOn;
      if (appState.cafeOn !== undefined) live.cafeOn = !!appState.cafeOn;
      if (appState.bakeryOn !== undefined) live.bakeryOn = !!appState.bakeryOn;
      if (appState.pets !== undefined) live.pets = appState.pets;
      if (appState.decors !== undefined) live.decors = appState.decors;
      if (appState.festival !== undefined && appState.festival !== live.festival) {
        live.festival = appState.festival;
        if (initialized && currentSceneId === 'farm') activateScene('farm');
      }
    },
  };
})();
