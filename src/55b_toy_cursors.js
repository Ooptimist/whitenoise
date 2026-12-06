'use strict';
/* ---------- 12 种轻互动小道具专属 16×16 像素光标（2× 硬边导出 32×32 PNG，含常态 + 按下态 + 场景感知切换） ---------- */
const CURSOR_INK = {
  o: '#241b26', // 深像素描边（白天草地、雪地与深夜都清晰可读）
  w: '#ffffff', // 纯白高光
  c: '#fff4d6', // 奶白柔光
  y: '#ffd859', // 亮金黄
  g: '#f2a638', // 暖橙金
  r: '#e85668', // 绯红
  d: '#9c2d3f', // 深酒红
  p: '#ff9eb5', // 柔粉
  s: '#ffd6b8', // 暖肤色
  S: '#e0a984', // 肤色暗部
  b: '#b87a4b', // 暖木棕
  B: '#7a4a2a', // 深木棕
  k: '#d9b07e', // 牛皮纸浅色
  K: '#b08452', // 牛皮纸阴影
  m: '#6dd4b0', // 薄荷绿
  M: '#3b9c7e', // 薄荷暗部
  a: '#8ae0ff', // 天蓝/泡泡高光
  A: '#4ba3d9', // 蓝暗部
  v: '#c8a6ff', // 淡紫
  l: '#9ce075', // 嫩绿
  e: '#cfd6e0', // 银灰
  E: '#8a95a6', // 银灰暗部
};

const TOY_CURSOR_SPRITES = {
  /* 1. 抚摸：极简柔和的像素小手（用浅肤暗影轻轻区分手指，无生硬黑线 -> 按下微收轻拍） */
  pet: {
    hx: 7, hy: 7,
    normal: [
      '......oo........',
      '....ooSsoo......',
      '...osSssSso.....',
      '...osSssSsSo....',
      '...osSssSsSso...',
      '.ooosssssssso...',
      'osssSssssssso...',
      'osssSssssssSo...',
      '.osssssssssSo...',
      '..osssssssSSo...',
      '...osssssSSo....',
      '....osssSSo.....',
      '....oSSSSo......',
      '.....oooo.......',
      '................',
      '................',
    ],
    active: [
      '................',
      '................',
      '....oooooo......',
      '...osSssSso.....',
      '..osSsssSsso....',
      '.ossSssSssSo....',
      '.osssssssssSo...',
      '..ossssssssSo...',
      '...ossssssSSo...',
      '....ossssSSo....',
      '....oSSSSSSo....',
      '.....oooooo.....',
      '................',
      '................',
      '................',
      '................',
    ],
  },

  /* 2. 零食：牛皮纸零食袋（带小鱼标装饰纹，常态直立 -> 按下45°倾斜张开袋口倒出真实零食） */
  treat: {
    hx: 3, hy: 9,
    normal: [
      '....o.o.o.o.....',
      '...okokokoko....',
      '...okckckkko....',
      '...oKKKKKKKo....',
      '..okckkkkkkKo...',
      '..okckkcckkKo...',
      '..okkkcaaakKo...',
      '..okkkkcckkKo...',
      '..okkkkkkkkKo...',
      '..okkkbkbkkKo...',
      '..okkkkkkkkKo...',
      '..oKKKKKKKKKo...',
      '...ooooooooo....',
      '................',
      '................',
      '................',
    ],
    active: [
      '........ooo.....',
      '.......okKko....',
      '......okckkKo...',
      '.....okckkkkKo..',
      '....okkkcckkkKo.',
      '...oKKkcaakkkKo.',
      '..oBKKkkcckkKo..',
      '..oBKKKKkkkkKo..',
      '...oBKKkkkkKo...',
      '....oBKKKKKo....',
      '.....ooKKoo.....',
      '.......oo.......',
      '................',
      '................',
      '................',
      '................',
    ],
  },

  /* 3. 许愿：星辰魔法棒（尖端发光金星 -> 按下白金十字星芒绽放） */
  wish: {
    hx: 4, hy: 4,
    normal: [
      '....oo..........',
      '...oyyo.........',
      '.oooyyooo.......',
      'oywyyyyyyo......',
      '.ooyyygoo.......',
      '..oyygyyo.......',
      '..oyoooyyo......',
      '...o..oBbo......',
      '.......oBbo.....',
      '........oBbo....',
      '.........oBbo...',
      '..........oBbo..',
      '...........oBbo.',
      '............ooo.',
      '................',
      '................',
    ],
    active: [
      '....ww..........',
      '..w.yy.w........',
      '.woywwyow.......',
      'wyywwwwyyw......',
      '.woywwyow.......',
      '..w.yg.w........',
      '....ww.oBbo.....',
      '........oBbo....',
      '.........oBbo...',
      '..........oBbo..',
      '...........oBbo.',
      '............oBbo',
      '.............ooo',
      '................',
      '................',
      '................',
    ],
  },

  /* 4. 毛线球：彩色条纹毛线团 -> 按下蓄力；悬停已有球时切 ballDismiss 提示可消除 */
  ball: {
    hx: 7, hy: 7,
    normal: [
      '....oooooo......',
      '..oorrppproo....',
      '.orwpprrrprro...',
      '.orrprrppprdo...',
      'orrrppprrprddo..',
      'orppprrrppdddo..',
      'orprrrppprdddo..',
      '.orrppprrdddo...',
      '.orrrprdddddo...',
      '..oodddddddoo...',
      '....oooooo..o...',
      '.............o..',
      '............or..',
      '...........o....',
      '................',
      '................',
    ],
    active: [
      '................',
      '...oooooooo.....',
      '.oorwppprrroo...',
      'orrpprrrppprdo..',
      'orrrppprrprddo..',
      'orppprrrppdddo..',
      'orrrppprrddddo..',
      '.oorrprddddoo...',
      '...oooooooo.....',
      '............o...',
      '...........or...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  ballDismiss: {
    hx: 7, hy: 7,
    normal: [
      '....oooooo..ooo.',
      '..oorrppproorwro',
      '.orwpprrrprowrwo',
      '.orrprrppprorwro',
      'orrrppprrprdooo.',
      'orppprrrppdddo..',
      'orprrrppprdddo..',
      '.orrppprrdddo...',
      '.orrrprdddddo...',
      '..oodddddddoo...',
      '....oooooo......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    active: [
      '....oooooo..ooo.',
      '..oorrppproowwwo',
      '.orwpprrrprowrwo',
      '.orrprrppprowwwo',
      'orrrppprrprdooo.',
      'orppprrrppdddo..',
      'orprrrppprdddo..',
      '.orrppprrdddo...',
      '.orrrprdddddo...',
      '..oodddddddoo...',
      '....oooooo......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },

  /* 5. 吹泡泡：薄荷泡泡棒（彩虹反光圆环 -> 按下环口冒出亮泡泡） */
  bubble: {
    hx: 5, hy: 5,
    normal: [
      '...oooooo.......',
      '..omwmmMMo......',
      '.ommoaaoMMo.....',
      '.ommoppaoMo.....',
      '.ommoaaaoMo.....',
      '.ommo..oMMo.....',
      '..oMmoomMo......',
      '...ooMMoo.......',
      '.....oMmo.......',
      '......oMmo......',
      '.......oMmo.....',
      '........oMmo....',
      '.........oMmo...',
      '..........ooo...',
      '................',
      '................',
    ],
    active: [
      '.ooooooo........',
      'oaw..oMMo.......',
      'oa..oaaoMMo.....',
      '.oo.oppaoMo.....',
      '.ommoaaaoMo.....',
      '.ommo..oMMo.....',
      '..oMmoomMo......',
      '...ooMMoo.......',
      '.....oMmo.......',
      '......oMmo......',
      '.......oMmo.....',
      '........oMmo....',
      '.........oMmo...',
      '..........ooo...',
      '................',
      '................',
    ],
  },

  /* 6. 小木哨：极简圆柱体小木笛（无末端凸起，干净 3 音孔 -> 按下飘出清脆小金音光） */
  whistle: {
    hx: 3, hy: 11,
    normal: [
      '................',
      '................',
      '...........ooo..',
      '..........okbbo.',
      '.........okbBbo.',
      '........okobbo..',
      '.......okbBbo...',
      '......okobbo....',
      '.....okbBbo.....',
      '....okobbo......',
      '...okbBbo.......',
      '..okbBbo........',
      '..oBboo.........',
      '...oo...........',
      '................',
      '................',
    ],
    active: [
      '................',
      '.....y.....ooo..',
      '....wy....okbbo.',
      '.....y...okbBbo.',
      '........okobbo..',
      '..y....okbBbo...',
      '......okobbo....',
      '.....okbBbo.....',
      '....okobbo......',
      '...okbBbo.......',
      '..okbBbo........',
      '..oBboo.........',
      '...oo...........',
      '................',
      '................',
      '................',
    ],
  },

  /* 7. 孔明灯：夜晚=上宽下略窄梯形暖光小孔明灯；白天=彩色像素小气球 */
  lanternNight: {
    hx: 7, hy: 10,
    normal: [
      '....oooooo......',
      '...oggggggo.....',
      '..ogyyyyyggo....',
      '..ogycccyggo....',
      '..ogycccyggo....',
      '..ogyycyyggo....',
      '...ogyyyggo.....',
      '...ogycyggo.....',
      '...ogcwcggo.....',
      '...oBBBBBo......',
      '....ooBoo.......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    active: [
      '....oooooo......',
      '...oyyyyyyo.....',
      '..oyyccccyyo....',
      '..oycwwwwcyo....',
      '..oycwwwwcyo....',
      '..oyyccccyyo....',
      '...oyyyyyyo.....',
      '...oycwwcyo.....',
      '...oBwwwwBo.....',
      '...oBBBBBo......',
      '....ooyoo.......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  lanternDay: {
    hx: 7, hy: 7,
    normal: [
      '....oooooo......',
      '...orppprro.....',
      '..orwpprrrro....',
      '..orprrrrrdo....',
      '..orrrrrrrdo....',
      '..orrrrrdddo....',
      '...orrrdddo.....',
      '....ooddoo......',
      '.....orro.......',
      '......oe........',
      '.......oe.......',
      '......oe........',
      '.......oe.......',
      '................',
      '................',
      '................',
    ],
    active: [
      '....oooooo......',
      '...oapppaao.....',
      '..oawppaaaao....',
      '..oapaaaaaAo....',
      '..oaaaaaaaAo....',
      '..oaaaaaAAAo....',
      '...oaaaAAAo.....',
      '....ooAAoo......',
      '.....oaao.......',
      '......oe........',
      '.......oe.......',
      '......oe........',
      '................',
      '................',
      '................',
      '................',
    ],
  },

  /* 8. 萤火棒：细银铁丝仙女棒（顶端暖金火花 -> 按下炸开大十字星火） */
  sparkler: {
    hx: 4, hy: 4,
    normal: [
      '....y...........',
      '..y.w.y.........',
      '...ywy..........',
      '.yywwwyy........',
      '...ywy..........',
      '..y.w.oe........',
      '....y..oe.......',
      '........oe......',
      '.........oe.....',
      '..........oe....',
      '...........oe...',
      '............oe..',
      '.............oe.',
      '..............o.',
      '................',
      '................',
    ],
    active: [
      '....w...........',
      '.y..y..y........',
      '..y.w.y.........',
      'wyywwwyyw.......',
      '..y.w.y.........',
      '.y..y.oe........',
      '....w..oe.......',
      '........oe......',
      '.........oe.....',
      '..........oe....',
      '...........oe...',
      '............oe..',
      '.............oe.',
      '..............o.',
      '................',
      '................',
    ],
  },

  /* 9. 小烟花：红金条纹手持小花筒（顶端亮火花引线） */
  firework: {
    hx: 4, hy: 3,
    normal: [
      '...y............',
      '..ywy...........',
      '...yoo..........',
      '....oBo.........',
      '.....oooo.......',
      '....orrrro......',
      '....oyyyyo......',
      '....orrrro......',
      '....orrrdo......',
      '....oyyygo......',
      '....orrrdo......',
      '....oddddo......',
      '.....oooo.......',
      '......oBo.......',
      '......oBo.......',
      '.......o........',
    ],
    active: [
      '...w............',
      '.y.w.y..........',
      '..ywyoo.........',
      '.y.yoBo.........',
      '.....oooo.......',
      '....orrrro......',
      '....oyyyyo......',
      '....orrrro......',
      '....orrrdo......',
      '....oyyygo......',
      '....orrrdo......',
      '....oddddo......',
      '.....oooo.......',
      '......oBo.......',
      '......oBo.......',
      '.......o........',
    ],
  },

  /* 10. 大烟花：红金双环庆典大礼花炮筒（顶口金星装饰，比小烟花明显更威风） */
  bigfirework: {
    hx: 7, hy: 3,
    normal: [
      '......y.y.......',
      '.....yywyy......',
      '....ooooooo.....',
      '...oyyyyyyyo....',
      '...orrrrrrdo....',
      '...orrrwrrdo....',
      '...orryyyrdo....',
      '...orrrwrrdo....',
      '...oyyyyyygo....',
      '...orrrrrrdo....',
      '...orrrrrddo....',
      '...oyyyyyggo....',
      '...oddddddoo....',
      '....ooooooo.....',
      '................',
      '................',
    ],
    active: [
      '...y..w..y......',
      '....yywyy.......',
      '..wyywwwyyw.....',
      '...oyyyyyyyo....',
      '...orrrrrrdo....',
      '...orrrwrrdo....',
      '...orryyyrdo....',
      '...orrrwrrdo....',
      '...oyyyyyygo....',
      '...orrrrrrdo....',
      '...orrrrrddo....',
      '...oyyyyyggo....',
      '...oddddddoo....',
      '....ooooooo.....',
      '................',
      '................',
    ],
  },

  /* 11. 四季风：四叶彩色像素小风车（按下旋转 45°） */
  breeze: {
    hx: 7, hy: 6,
    normal: [
      '.....ooo........',
      '....opppo.......',
      '....opppo.......',
      '....oppaooo.....',
      '.oooooyoaaao....',
      'olllloooaaao....',
      'ollloyyoooo.....',
      '.oooyyyo........',
      '....oyyo........',
      '....oyyo........',
      '.....oBo........',
      '.....oBo........',
      '.....oBo........',
      '.....oBo........',
      '......o.........',
      '................',
    ],
    active: [
      '..ooo...ooo.....',
      '.opppo.oaaao....',
      '.opppoooaaao....',
      '..ooppyyaoo.....',
      '...ooyyyoo......',
      '..oollyyppo.....',
      '.olllo.oyyyo....',
      '.olllo.oyyyo....',
      '..ooo..oooo.....',
      '.....oBo........',
      '.....oBo........',
      '.....oBo........',
      '.....oBo........',
      '......o.........',
      '................',
      '................',
    ],
  },

  /* 12. 风铃琴：原木小音槌（奶油白圆槌头 + 旁侧小音符 -> 按下轻敲倾角） */
  chime: {
    hx: 4, hy: 4,
    normal: [
      '..oooo..........',
      '.ocwwco...oo....',
      'ocwwccco..oao...',
      'occcccko..oa....',
      '.occcko..ooa....',
      '..oooo..oaa.....',
      '.....oBo.oo.....',
      '......oBo.......',
      '.......oBo......',
      '........oBo.....',
      '.........oBo....',
      '..........oBo...',
      '...........oBo..',
      '............oo..',
      '................',
      '................',
    ],
    active: [
      '................',
      '.oooo....oo.....',
      'ocwwco..oyyo....',
      'owwccco..oy.....',
      'occccko.ooy.....',
      '.occko..oyy.....',
      '..ooooBo.oo.....',
      '......oBo.......',
      '.......oBo......',
      '........oBo.....',
      '.........oBo....',
      '..........oBo...',
      '...........oo...',
      '................',
      '................',
      '................',
    ],
  },
};

const toyCursorCache = new Map();

function buildPixelCursorCss(rows, hx, hy) {
  const scale = 2;
  const w = 16 * scale, h = 16 * scale;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = CURSOR_INK[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  const url = c.toDataURL('image/png');
  return `url("${url}") ${hx * scale} ${hy * scale}, auto`;
}

function getToyCursor(toyId, opts = {}) {
  if (!toyId) return '';
  let key = toyId;
  if (toyId === 'ball' && opts.overBall) key = 'ballDismiss';
  else if (toyId === 'lantern') key = opts.night ? 'lanternNight' : 'lanternDay';
  const def = TOY_CURSOR_SPRITES[key];
  if (!def) return 'crosshair';
  const mode = opts.pressed ? 'active' : 'normal';
  const cacheKey = key + ':' + mode;
  let css = toyCursorCache.get(cacheKey);
  if (!css) {
    css = buildPixelCursorCss(def[mode] || def.normal, def.hx, def.hy);
    toyCursorCache.set(cacheKey, css);
  }
  return css;
}
