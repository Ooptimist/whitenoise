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
  let currentSceneId = 'farm';
  function mapX(px) { return ((px - 160) / 160) * (currentSceneId === 'town' ? 10.2 : 10.0); }
  function mapZ(py) {
    if (currentSceneId === 'town') return ((py - 96) / 84) * 15.6 - 4.8;
    return ((py - 88) / 90) * 15.6 - 5.6;
  }
  function unmapX(wx) { return (wx / (currentSceneId === 'town' ? 10.2 : 10.0)) * 160 + 160; }
  function unmapY(wz) {
    if (currentSceneId === 'town') return ((wz + 4.8) / 15.6) * 84 + 96;
    return ((wz + 5.6) / 15.6) * 90 + 88;
  }
  function groundYAt(wx, wz) {
    if (currentSceneId === 'town') return wz <= -1.8 ? 0.18 : 0.02;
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
    yaw: -0.46,       // 偏正面略带等轴测纵深，一眼看清与 2D 一致的左屋右树空间关系！
    pitch: 0.48,
    zoom: 1.0,
  };

  const live = {
    clock: 15,
    season: 0,
    fireOn: true,
    rainOn: false,
    chimeOn: true,
    trainOn: true,
    trainT: 0,
    cafeOn: true,
    bakeryOn: true,
    pets: [],         // 来自主程序的实时宠物列表 [{ spr, frame, x, y, facing, scale, hopY, active }]
    clickRing: null,  // { wx, wz, t }
  };

  let enabled = false;
  let initialized = false;
  let canvas = null;
  let gl = null;
  let rafId = 0;
  let lastT = 0;
  let animTime = 0;
  let onStatsCallback = null;
  let onGroundClickCallback = null;
  let lastVP = null;

  // GL 资源（多场景缓存：farm / town 各自缓存 GPU 批次，切换零卡顿）
  let atlasCanvas = null, actx = null, atlasTex = null;
  let petAtlasTex = null, petSpriteMap = new Map();
  let cuboids = [];
  let customTris = []; // 斜面多面体三角面（用于自然尖顶/棱面 3D 像素山脉与远坡松树）
  let cuboidBatch = null;
  let splatBatch = null;
  const sceneCache = {};
  let cuboidProg = null, splatProg = null, postProg = null, weatherProg = null, petProg = null, shadowProg = null;
  let emptyVao = null, weatherVao = null, rainVao = null, weatherCount = 0;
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

    let cx = 1, cy = 1, rowH = 0;
    for (const key of Object.keys(SPR)) {
      if (!key.startsWith('pet')) continue;
      const frames = SPR[key];
      if (!Array.isArray(frames)) continue;
      frames.forEach((img, fi) => {
        if (!img || !img.width || !img.height) return;
        const w = img.width, h = img.height;
        if (cx + w + 2 > AW) { cx = 1; cy += rowH + 2; rowH = 0; }
        if (cy + h + 2 > AH) return;
        g.drawImage(img, cx, cy);
        petSpriteMap.set(key + ':' + fi, {
          u0: cx / AW, v0: cy / AH,
          u1: (cx + w) / AW, v1: (cy + h) / AH,
          w, h,
        });
        cx += w + 2;
        if (h > rowH) rowH = h;
      });
    }

    petAtlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, petAtlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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

  function buildCuboidBatch() {
    const unit = buildUnitCubeGeo();
    const stride = 15;
    const totalVerts = cuboids.length * unit.count + customTris.length * 3;
    const data = new Float32Array(totalVerts * stride);
    let ptr = 0;

    cuboids.forEach(b => {
      const m = Mat4.trs(b.pos, b.rot, b.size);
      const mr = Mat4.trs([0, 0, 0], b.rot, [1, 1, 1]);
      const piv = b.pivot || [0, 0, 0];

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
        const isGrassSide = (tx === 6 && ty === 0) || (tx === 2 && ty === 3);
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
        data[ptr++] = b.tag;
        data[ptr++] = b.part;
        data[ptr++] = piv[0]; data[ptr++] = piv[1]; data[ptr++] = piv[2];
      }
    });

    // 追加棱面 3D 像素山脉与山坡松树三角形
    customTris.forEach(tr => {
      const [tx, ty] = tr.tile;
      for (const v of [tr.a, tr.b, tr.c]) {
        const u = (v[0] + v[2] * 0.5) / (TILE_WORLD * 1.6);
        const vv = v[1] / (TILE_WORLD * 1.4);
        data[ptr++] = v[0]; data[ptr++] = v[1]; data[ptr++] = v[2];
        data[ptr++] = tr.n[0]; data[ptr++] = tr.n[1]; data[ptr++] = tr.n[2];
        data[ptr++] = u; data[ptr++] = vv;
        data[ptr++] = tx; data[ptr++] = ty;
        data[ptr++] = tr.tag;
        data[ptr++] = 0;
        data[ptr++] = 0; data[ptr++] = 0; data[ptr++] = 0;
      }
    });

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const B = 4;
    for (const [loc, sz, off] of [[0,3,0],[1,3,3],[2,2,6],[3,2,8],[4,1,10],[5,1,11],[6,3,12]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, stride * B, off * B);
    }
    gl.bindVertexArray(null);
    cuboidBatch = { vao, count: totalVerts };
  }

  /* ==================== 惰性构建 Pixel Splats 点云 ==================== */
  function ensureSplatBatch() {
    if (splatBatch) return;
    const splats = [];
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
        const isGrassSide = (tile[0] === 6 && tile[1] === 0) || (tile[0] === 2 && tile[1] === 3);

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
            splats.push(wx + j, wy + j * 0.5, wz + j, wnx, wny, wnz, r, g, bl, step * (1.38 + rand() * 0.16), ao, b.tag);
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
          splats.push(wx + jj, wy + jj * 0.4, wz + jj, tr.n[0], tr.n[1], tr.n[2], r, g, bl, step * 1.42, ao, tr.tag);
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
    if (sceneCache[currentSceneId]) sceneCache[currentSceneId].splatBatch = splatBatch;
  }

  function activateScene(id) {
    const targetId = id === 'town' ? 'town' : 'farm';
    currentSceneId = targetId;
    if (!initialized) return;
    let entry = sceneCache[targetId];
    if (!entry) {
      if (targetId === 'town') buildTownSceneCuboids();
      else buildFarmSceneCuboids();
      buildCuboidBatch();
      entry = { cuboids, customTris, cuboidBatch, splatBatch: null };
      sceneCache[targetId] = entry;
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
    // 每只宠物 3 层立体切片 × 6 顶点 × 7 floats (pos3, uv2, shade1, depthBias1)
    gl.bufferData(gl.ARRAY_BUFFER, 32 * 3 * 6 * 7 * 4, gl.DYNAMIC_DRAW);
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
    gl.bufferData(gl.ARRAY_BUFFER, 36 * 6 * 6 * 4, gl.DYNAMIC_DRAW);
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

  const COMMON_LIGHT_GLSL = `
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyCol;
  uniform vec3 uGroundCol;
  uniform vec3 uFirePos;
  uniform float uFireStr;
  uniform vec3 uLanternPos;
  uniform float uLanternStr;
  uniform float uWinGlow;
  uniform vec3 uGrassTint;
  uniform vec3 uLeafTint;
  uniform vec3 uMtnFarTint;
  uniform vec3 uMtnMidTint;
  uniform float uSnowMix;
  uniform float uRainOn;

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

  vec3 shadeWorld(vec3 albedo, vec3 W, vec3 N, float ao, float tag) {
    int t = int(tag + 0.5);
    if (t == 6) {
      if (uFireStr < 0.05) return vec3(0.24, 0.12, 0.10);
      return albedo * (1.28 + 0.25 * uFireStr);
    }
    if (t == 7) {
      return mix(vec3(0.76, 0.80, 0.86), vec3(0.42, 0.46, 0.56), uWinGlow * 0.65);
    }
    vec3 c = applySeason(albedo, W, N, tag);
    float ndl = max(dot(N, normalize(uSunDir)), 0.0);
    vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
    vec3 col = c * (hemi * ao + uSunCol * ndl * (0.45 + 0.55 * ao));

    if (t == 9) col = mix(col, uSkyCol * 1.18, 0.16);
    else if (t == 10) col = mix(col, uSkyCol * 1.12, 0.07);
    else if (t == 12) {
      col = mix(col, uSkyCol * 1.05, 0.16);
      float isWall = 1.0 - step(0.5, abs(N.y));
      float isWin = isWall * smoothstep(0.24, 0.34, albedo.b - albedo.r);
      col = mix(col, vec3(0.98, 0.80, 0.44) * 1.18, isWin * uWinGlow * 0.92);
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
    if ((t == 4 || t == 13) && uWinGlow > 0.02) {
      float isGlass = smoothstep(0.05, 0.18, albedo.b - albedo.r * 0.75);
      vec3 warmWin = mix(vec3(1.0, 0.80, 0.38), vec3(1.0, 0.93, 0.66), albedo.g);
      col = mix(col, warmWin * 1.28, isGlass * uWinGlow);
    }
    if (t == 5 && uLanternStr > 0.05) {
      float isGlass = smoothstep(0.45, 0.75, albedo.r);
      col = mix(col, vec3(1.0, 0.92, 0.62) * 1.40, isGlass * clamp(uLanternStr * 1.6, 0.0, 1.0));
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

    uniform mat4 uVP;
    uniform mat4 uV;
    uniform float uTime;
    uniform float uFireOn;
    uniform float uRainOn;
    uniform float uTrainX;

    out vec3 vWPos;
    out vec3 vWNrm;
    out vec3 vVNrm;
    out vec2 vLocalUv;
    flat out vec2 vTile;
    flat out float vTag;
    out float vViewZ;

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
        float a = sin(uTime * 2.6) * 0.10;
        p = aPivot + rotZ(p - aPivot, a); n = rotZ(n, a);
      } else if (pid == 9) {
        p.y += abs(sin(uTime * 3.2 + aPivot.x * 2.0)) * 0.035;
      } else if (pid == 10) {
        p.x += uTrainX;
      }

      vec4 vp = uV * vec4(p, 1.0);
      vWPos = p;
      vWNrm = normalize(n);
      vVNrm = normalize(mat3(uV) * n);
      vLocalUv = aLocalUv;
      vTile = aTile;
      vTag = aTag;
      vViewZ = -vp.z;
      gl_Position = uVP * vec4(p, 1.0);
    }`;

    const cuboidFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec3 vWPos;
    in vec3 vWNrm;
    in vec3 vVNrm;
    in vec2 vLocalUv;
    flat in vec2 vTile;
    flat in float vTag;
    in float vViewZ;

    uniform sampler2D uAtlas;
    ${COMMON_LIGHT_GLSL}

    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;

    void main() {
      if (int(vTag + 0.5) == 13 && abs(vWPos.x) > 13.0) discard;
      vec2 fuv = fract(vLocalUv);
      vec2 atlasUv = (vTile * 16.0 + clamp(fuv * 16.0, 0.25, 15.75)) / 256.0;
      vec3 albedo = texture(uAtlas, atlasUv).rgb;
      vec3 N = normalize(vWNrm);

      float ao = 1.0;
      if (vWPos.y < 0.08 && int(vTag + 0.5) == 1) {
        if (vWPos.x > -9.6 && vWPos.x < -4.2 && vWPos.z > -8.3 && vWPos.z < -4.0) ao *= 0.68;
        if (vWPos.x > -4.6 && vWPos.x < -1.9 && vWPos.z > -1.9 && vWPos.z < 0.8) ao *= 0.72;
        if (length(vWPos.xz - vec2(0.06, -0.57)) < 1.35) ao *= 0.72;
        if (length(vWPos.xz - vec2(8.0, -3.5)) < 2.8) ao *= 0.74;
      }

      vec3 col = shadeWorld(albedo, vWPos, N, ao, vTag);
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
      vec3 col = shadeWorld(vCol * dome, vWPos, N, vAo, vTag);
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
    void main() {
      vec4 vp = uV * vec4(aPos, 1.0);
      vWPos = aPos;
      vUv = aUv;
      vShade = aShade;
      vViewZ = -vp.z;
      gl_Position = uVP * vec4(aPos, 1.0);
    }`;

    const petFS = `#version 300 es
    precision highp float;
    precision highp int;
    in vec3 vWPos;
    in vec2 vUv;
    in float vShade;
    in float vViewZ;
    uniform sampler2D uPetAtlas;
    uniform vec3 uSunCol;
    uniform vec3 uSkyCol;
    uniform vec3 uGroundCol;
    uniform vec3 uFirePos;
    uniform float uFireStr;
    uniform vec3 uLanternPos;
    uniform float uLanternStr;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      vec4 tex = texture(uPetAtlas, vUv);
      if (tex.a < 0.5) discard;
      // 宠物自带明亮可爱的像素上色，随昼夜/篝火/提灯柔和融入 3D 氛围光
      vec3 amb = mix(uGroundCol, uSkyCol, 0.65) + uSunCol * 0.58;
      amb = clamp(amb, vec3(0.36, 0.42, 0.54), vec3(1.12, 1.08, 1.04));
      vec3 col = tex.rgb * amb * vShade;
      if (uFireStr > 0.02) {
        float dF = length(uFirePos - vWPos);
        col += tex.rgb * vec3(1.0, 0.62, 0.26) * (uFireStr * 1.15 / (1.0 + dF * dF * 0.22));
      }
      if (uLanternStr > 0.02) {
        float dL = length(uLanternPos - vWPos);
        col += tex.rgb * vec3(1.0, 0.78, 0.38) * (uLanternStr * 0.95 / (1.0 + dL * dL * 0.65));
      }
      // 保留宠物原有像素描边与细节，alpha=0.88 避免二次粗描边糊掉小宠物五官
      outColor = vec4(col, 0.88);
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
    uniform int uSnow;
    void main() {
      float spd = uSnow == 1 ? 0.65 : 7.8;
      float y = mod(aSeed.y - uTime * spd - aSeed.w * 10.0, 10.0) + 0.1;
      float x = aSeed.x + (uSnow == 1 ? sin(uTime * 1.4 + aSeed.w * 12.0) * 0.50 : -y * 0.08);
      float z = aSeed.z + (uSnow == 1 ? cos(uTime * 1.1 + aSeed.w * 9.0) * 0.36 : 0.0);
      if (uSnow == 0 && aEnd > 0.5) {
        x += 0.14;
        y += 0.76;
      }
      gl_Position = uVP * vec4(x, y, z, 1.0);
      gl_PointSize = 2.4;
    }`;

    const weatherFS = `#version 300 es
    precision highp float;
    precision highp int;
    uniform int uSnow;
    layout(location=0) out vec4 outColor;
    layout(location=1) out vec4 outMeta;
    void main() {
      outColor = uSnow == 1 ? vec4(0.96, 0.98, 1.0, 0.80) : vec4(0.68, 0.80, 0.94, 0.74);
      outMeta = vec4(0.5, 0.5, 1.0, 0.05);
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
    uniform float uStarVis;
    uniform float uTime;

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

      if (uDither == 1) {
        float b = bayer4(pxCoord);
        float levels = 20.0;
        col = floor(clamp(col, 0.0, 1.0) * levels + b * 0.85 + 0.5) / levels;
      }

      fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`;

    cuboidProg = link(cuboidVS, cuboidFS);
    splatProg = link(splatVS, splatFS);
    petProg = link(petVS, petFS);
    shadowProg = link(shadowVS, shadowFS);
    weatherProg = link(weatherVS, weatherFS);
    postProg = link(postVS, postFS);
    emptyVao = gl.createVertexArray();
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
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, metaTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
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

  /* ==================== 渲染 18 只实时行走的 3D 像素宠物 + 地面影子 ==================== */
  function renderLivePets(VP, V, L, firePos, fireStr, lanternPos, lanternStr, dt) {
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

        const wx = mapX(p.x);
        const wz = mapZ(p.y);
        const worldW = (sp.w / 16) * 1.28 * p.scale;
        const worldH = (sp.h / 16) * 1.28 * p.scale;
        const hopY = Math.max(0, -(p.hopY || 0) * 0.085);

        // 脚下接地柔影
        pushShadowQuad(wx, wz, worldW * 0.42, worldW * 0.30, 0.0);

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
          const y0 = groundYAt(wx, wz) + 0.02 + hopY, y1 = y0 + worldH;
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
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, petAtlasTex);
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

  function renderFrame(now) {
    if (!enabled || !gl) return;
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
    const S = currentSceneId === 'farm' ? evalSeason() : {
      grassTint: [1, 1, 1], leafTint: [1, 1, 1], mtnFarTint: [1, 1, 1], mtnMidTint: [1, 1, 1], snowMix: 0.0,
    };
    const flicker = 0.92 + 0.08 * Math.sin(animTime * 8.1) + 0.04 * Math.cos(animTime * 14.3);
    const isTown = currentSceneId === 'town';
    const firePos = isTown ? [mapX(128), 3.42, mapZ(108)] : [mapX(206), 0.58, mapZ(134)];
    const lanternPos = isTown ? [mapX(196), 3.42, mapZ(108)] : [mapX(108) + 1.34, 0.92, mapZ(117) + 1.08];
    const fireStr = isTown ? L.lantern * 0.56 : (live.fireOn ? (0.45 + 0.90 * L.winGlow) * flicker : 0.0);
    const lanternStr = isTown ? L.lantern * 0.56 : L.lantern * flicker;
    const trainX = isTown
      ? (live.trainOn
        ? (((animTime * 2.6 + 18.0) % 34.0) - 17.0)
        : (((animTime * 1.3 + 21.0) % 44.0) - 22.0))
      : -40.0;

    /* --- Pass 1: 离屏低分辨率像素缓冲 --- */
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 1.0, 1.0]);
    gl.clearBufferfv(gl.DEPTH, 0, [1.0]);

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
      gl.uniform1f(gl.getUniformLocation(prog, 'uWinGlow'), L.winGlow);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uGrassTint'), S.grassTint);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uLeafTint'), S.leafTint);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uMtnFarTint'), S.mtnFarTint);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uMtnMidTint'), S.mtnMidTint);
      gl.uniform1f(gl.getUniformLocation(prog, 'uSnowMix'), S.snowMix);
      gl.uniform1f(gl.getUniformLocation(prog, 'uFireOn'), live.fireOn ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, 'uRainOn'), live.rainOn ? 1.0 : 0.0);
    };

    if (cfg.mode === 'cuboid') {
      gl.enable(gl.CULL_FACE);
      gl.useProgram(cuboidProg);
      applyCommon(cuboidProg);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uTime'), animTime);
      gl.uniform1f(gl.getUniformLocation(cuboidProg, 'uTrainX'), trainX);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.uniform1i(gl.getUniformLocation(cuboidProg, 'uAtlas'), 0);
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

    // 渲染实时在 3D 庭院行走的全部宠物（含接地柔影与真实 3D 遮挡！）
    renderLivePets(VP, V, L, firePos, fireStr, lanternPos, lanternStr, dt);

    // 3D 雨丝(LINES) / 雪花(POINTS)粒子
    if (live.rainOn || S.snowMix > 0.55) {
      const isSnow = S.snowMix > 0.55;
      gl.useProgram(weatherProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(weatherProg, 'uVP'), false, VP);
      gl.uniform1f(gl.getUniformLocation(weatherProg, 'uTime'), animTime);
      gl.uniform1i(gl.getUniformLocation(weatherProg, 'uSnow'), isSnow ? 1 : 0);
      gl.bindVertexArray(isSnow ? weatherVao : rainVao);
      gl.drawArrays(isSnow ? gl.POINTS : gl.LINES, 0, isSnow ? weatherCount : weatherCount * 2);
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
    gl.uniform1f(gl.getUniformLocation(postProg, 'uStarVis'), L.starVis);
    gl.uniform1f(gl.getUniformLocation(postProg, 'uTime'), animTime);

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
        rafId = requestAnimationFrame(renderFrame);
      } else {
        enabled = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        if (canvas) canvas.hidden = true;
      }
      return true;
    },
    isEnabled() { return enabled; },
    setConfig(patch) {
      Object.assign(cfg, patch);
      if (patch.cam) {
        if (patch.cam === 'front') { cfg.yaw = 0.0; cfg.pitch = 0.14; cfg.zoom = 1.06; }
        else if (patch.cam === 'iso') { cfg.yaw = -0.46; cfg.pitch = 0.48; cfg.zoom = 1.0; }
        else { cfg.yaw = -0.38; cfg.pitch = 0.36; cfg.zoom = 1.05; }
      }
      if (cfg.mode === 'splat' && initialized) ensureSplatBatch();
      notifyStats();
    },
    getConfig() { return { ...cfg }; },
    supportsScene(id) { return id === 'farm' || id === 'town'; },
    setScene(id) {
      if (id !== 'farm' && id !== 'town') return false;
      currentSceneId = id;
      if (initialized) activateScene(id);
      return true;
    },
    syncFromApp(appState) {
      if (appState.clock !== undefined) live.clock = appState.clock;
      if (appState.season !== undefined) live.season = appState.season;
      if (appState.fireOn !== undefined) live.fireOn = !!appState.fireOn;
      if (appState.rainOn !== undefined) live.rainOn = !!appState.rainOn;
      if (appState.chimeOn !== undefined) live.chimeOn = !!appState.chimeOn;
      if (appState.trainOn !== undefined) live.trainOn = !!appState.trainOn;
      if (appState.cafeOn !== undefined) live.cafeOn = !!appState.cafeOn;
      if (appState.bakeryOn !== undefined) live.bakeryOn = !!appState.bakeryOn;
      if (appState.pets !== undefined) live.pets = appState.pets;
    },
  };
})();
