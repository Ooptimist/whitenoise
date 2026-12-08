'use strict';
/* ---------- 24 种可持久摆放的宠物互动小摆件（12 日常 + 12 发光 · 统一场景像素画风 · 昼夜光影融合 · 分层遮挡） ---------- */
const MAX_SCENE_DECORS = 12;
const DECOR_STORAGE_KEY = 'wn-scene-decors-v1';

const DECOR_DEFS = [
  { id: 'box', name: '瓦楞纸箱', cat: 'daily', icon: 'i-decor-box', hint: '宠物会跳进纸箱露头张望，点击可探头打招呼', w: 20, h: 13, maxPets: 1, layered: true, prefers: ['petA', 'petB', 'petRedPanda', 'petFox', 'petFerret', 'petRabbit'] },
  { id: 'cushion', name: '软绵坐垫', cat: 'daily', icon: 'i-decor-cushion', hint: '宠物会自动窝上软垫打盹冒 Zzz', w: 22, h: 9, maxPets: 1, layered: false, prefers: ['petA', 'petB', 'petCorgi', 'petSheep', 'petPanda', 'petHedgehog'] },
  { id: 'tent', name: '小帐篷', cat: 'daily', icon: 'i-decor-tent', hint: '可钻进 1~2 只宠物躲雨休息，夜晚亮暖灯', w: 26, h: 21, maxPets: 2, layered: true, prefers: ['petFox', 'petRabbit', 'petCorgi', 'petSquirrel', 'petHedgehog', 'petRedPanda'] },
  { id: 'trampoline', name: '小蹦床', cat: 'daily', icon: 'i-decor-trampoline', hint: '宠物跳上去连续高高弹跳并冒小星星', w: 22, h: 10, maxPets: 1, layered: false, prefers: ['petRabbit', 'petFrog', 'petSquirrel', 'petCorgi', 'petTit', 'petA'] },
  { id: 'seesaw', name: '跷跷板', cat: 'daily', icon: 'i-decor-seesaw', hint: '双宠联动！吸引两只宠物一上一下合玩', w: 28, h: 11, maxPets: 2, layered: false, prefers: ['petA', 'petB', 'petRabbit', 'petCorgi', 'petPanda', 'petPenguin'] },
  { id: 'scratch', name: '猫抓柱', cat: 'daily', icon: 'i-decor-scratch', hint: '宠物会靠过来抓柱磨爪，顶部毛球随之晃动', w: 18, h: 21, maxPets: 1, layered: false, prefers: ['petA', 'petB', 'petFox', 'petRedPanda', 'petSquirrel', 'petFerret'] },
  { id: 'pinwheel', name: '小风车', cat: 'daily', icon: 'i-decor-pinwheel', hint: '随微风旋转，宠物会仰头轻拍让风车加速', w: 16, h: 21, maxPets: 1, layered: false, prefers: ['petTit', 'petRabbit', 'petSquirrel', 'petDuck', 'petFox'] },
  { id: 'bowl', name: '干饭碗', cat: 'daily', icon: 'i-decor-bowl', hint: '常驻自助食盆，宠物轮流来干饭；点击可加满', w: 16, h: 10, maxPets: 2, layered: false, prefers: ['petCorgi', 'petPanda', 'petCapybara', 'petOtter', 'petDuck', 'petA', 'petB'] },
  { id: 'tub', name: '泡澡桶', cat: 'daily', icon: 'i-decor-tub', hint: '冒白雾的迷你温泉桶，水豚/鸭子/青蛙超爱泡', w: 22, h: 14, maxPets: 1, layered: true, prefers: ['petCapybara', 'petOtter', 'petDuck', 'petFrog', 'petPenguin', 'petTurtle'] },
  { id: 'picnic', name: '野餐垫', cat: 'daily', icon: 'i-decor-picnic', hint: '格子小餐布配茶点，吸引 2~3 只宠物开茶话会', w: 30, h: 13, maxPets: 3, layered: false, prefers: ['petRabbit', 'petSheep', 'petPanda', 'petA', 'petB', 'petTit'] },
  { id: 'gramophone', name: '留声机', cat: 'daily', icon: 'i-decor-gramophone', hint: '点击开关轻柔八音盒，宠物会围着跟拍摇摆', w: 18, h: 19, maxPets: 2, layered: false, prefers: ['petTit', 'petPenguin', 'petFox', 'petFerret', 'petA', 'petB'] },
  { id: 'hearth', name: '小暖炉', cat: 'glow', glow: true, icon: 'i-decor-hearth', hint: '雨夜雪天暖火光晕，宠物围炉取暖；点击添柴', w: 18, h: 16, maxPets: 3, layered: false, prefers: ['petA', 'petB', 'petCorgi', 'petHedgehog', 'petSheep', 'petCapybara'] },
  /* ---- 12 款全新多色冷暖发光小摆件 ---- */
  { id: 'stone_lantern', name: '石灯笼', cat: 'glow', glow: true, icon: 'i-decor-stone-lantern', hint: '苔藓石灯笼亮起暖烛微光，宠物静坐伴灯；点击祈福添暖', w: 18, h: 23, maxPets: 2, layered: false, prefers: ['petFox', 'petRedPanda', 'petCapybara', 'petTurtle', 'petA', 'petB'] },
  { id: 'fairy_lights', name: '串灯拱门', cat: 'glow', glow: true, icon: 'i-decor-fairy-lights', hint: '藤蔓暖星串灯拱门，宠物会走到灯门下赏光；点击逐盏闪烁', w: 32, h: 25, maxPets: 2, layered: true, prefers: ['petRabbit', 'petSheep', 'petTit', 'petCorgi', 'petA', 'petB'] },
  { id: 'pumpkin_lamp', name: '南瓜提灯', cat: 'glow', glow: true, icon: 'i-decor-pumpkin-lamp', hint: '铁艺架上摇晃的笑脸南瓜灯，宠物爱凑近偷看；点击晃灯冒星', w: 20, h: 20, maxPets: 2, layered: false, prefers: ['petB', 'petFox', 'petSquirrel', 'petHedgehog', 'petFerret'] },
  { id: 'firefly_jar', name: '萤火虫罐', cat: 'glow', glow: true, icon: 'i-decor-firefly-jar', hint: '玻璃罐里飞舞着暖绿萤火虫，宠物会扑玻璃追光；点击放飞萤光', w: 18, h: 18, maxPets: 2, layered: false, prefers: ['petFrog', 'petA', 'petB', 'petTit', 'petFerret', 'petRabbit'] },
  { id: 'glow_mushroom', name: '荧光蘑菇', cat: 'glow', glow: true, icon: 'i-decor-glow-mushroom', hint: '青碧荧光蘑菇簇轻缓呼吸发光，点击喷出微光孢子', w: 22, h: 17, maxPets: 2, layered: false, prefers: ['petFrog', 'petHedgehog', 'petTurtle', 'petSquirrel', 'petRabbit', 'petFox'] },
  { id: 'lotus_lamp', name: '莲花水灯', cat: 'glow', glow: true, icon: 'i-decor-lotus-lamp', hint: '石盘浅水托起粉瓣金芯莲花灯，点击荡开光晕涟漪', w: 22, h: 15, maxPets: 2, layered: false, prefers: ['petDuck', 'petOtter', 'petFrog', 'petCapybara', 'petTurtle'] },
  { id: 'moon_lamp', name: '星月夜灯', cat: 'glow', glow: true, icon: 'i-decor-moon-lamp', hint: '黄铜弯架悬浮微光新月，宠卧月下入眠；点击洒下星尘', w: 18, h: 24, maxPets: 2, layered: false, prefers: ['petA', 'petB', 'petSheep', 'petRabbit', 'petPenguin', 'petPanda'] },
  { id: 'snow_globe', name: '雪花晶球', cat: 'glow', glow: true, icon: 'i-decor-snow-globe', hint: '水晶球里藏着亮窗小屋与飘雪，点击摇晃漫天飞雪', w: 20, h: 21, maxPets: 2, layered: false, prefers: ['petPenguin', 'petFox', 'petRabbit', 'petTit', 'petSheep', 'petCorgi'] },
  { id: 'aurora_prism', name: '极光水晶', cat: 'glow', glow: true, icon: 'i-decor-aurora-prism', hint: '折射紫青粉三色极光的水晶簇，点击奏响空灵晶鸣', w: 20, h: 22, maxPets: 2, layered: false, prefers: ['petFox', 'petPenguin', 'petTit', 'petFerret', 'petA'] },
  { id: 'red_lantern', name: '红灯笼架', cat: 'glow', glow: true, icon: 'i-decor-red-lantern', hint: '飞檐木架下随风摇曳的绯红宫灯，宠物会伸爪拍流苏', w: 20, h: 25, maxPets: 2, layered: false, prefers: ['petPanda', 'petRedPanda', 'petA', 'petB', 'petCorgi'] },
  { id: 'mini_lamp_post', name: '复古路灯', cat: 'glow', glow: true, icon: 'i-decor-lamp-post', hint: '铁艺花纹街角小路灯，雨夜倾洒一池暖光吸引宠物小憩', w: 18, h: 27, maxPets: 2, layered: false, prefers: ['petCorgi', 'petA', 'petB', 'petFox', 'petHedgehog', 'petOtter'] },
  { id: 'mini_carousel', name: '旋转木马', cat: 'glow', glow: true, icon: 'i-decor-carousel', hint: '自带串灯与八音盒的迷你旋转木马，点击开关转动与音乐', w: 26, h: 26, maxPets: 2, layered: false, prefers: ['petRabbit', 'petCorgi', 'petTit', 'petPanda', 'petSheep', 'petA'] },
];
const DECOR_BY_ID = Object.fromEntries(DECOR_DEFS.map(d => [d.id, d]));

/* 与乡间小院 / 全部 28 个场景统一色调的复古暖像素调色板（含柔和冷暖发光色阶） */
const decorInk = {
  o: '#362c38', // 柔和暖紫炭描边
  k: '#593e36', // 深木影 / 暗缝
  b: '#855a45', // 暗木 / 纸箱内壁
  m: '#b2805a', // 中木 / 纸箱主色
  h: '#d2a478', // 浅木 / 剑麻高光
  c: '#ebd0a6', // 奶油高光 / 封箱胶带
  s: '#b0a292', // 暗帆布 / 暖石影
  w: '#e2d6c0', // 暖亚麻米白
  W: '#f6efe0', // 柔奶油白
  R: '#8a464e', // 深莓红 / 红灯笼暗面
  r: '#c26866', // 温柔珊瑚砖红
  P: '#e26258', // 绯红灯笼透光色
  p: '#dfa0a0', // 柔粉高光
  I: '#434b5a', // 深铸铁 / 暗石岩
  i: '#697689', // 铸铁灰蓝 / 瓷碗暗面
  J: '#91a0b5', // 铸铁亮边
  S: '#74787d', // 苔藓花岗岩暗面
  q: '#989d9e', // 花岗岩中灰
  Q: '#c2c7c2', // 花岗岩亮面
  u: '#7ba0b8', // 柔和瓷蓝 / 蹦床布
  U: '#b2cedc', // 浅瓷蓝 / 玻璃水光
  t: '#57858c', // 温泉深水
  T: '#8abbc0', // 温泉浅水
  g: '#946a3b', // 暗黄铜
  G: '#c89b55', // 复古黄铜
  y: '#e8c477', // 暖金
  Y: '#f9edbc', // 暖灯 / 亮火心
  H: '#fff9e6', // 炽白暖光芯
  e: '#446a4e', // 深苔藓 / 暗叶
  v: '#6b966c', // 鼠尾草绿
  V: '#a2c794', // 嫩叶高光
  f: '#d86842', // 暖橙火外焰
  F: '#efa64b', // 金黄火中焰
  K: '#9d4c2c', // 南瓜深棱
  O: '#d67339', // 南瓜主橙
  j: '#f0a650', // 南瓜高光
  l: '#6ea85c', // 萤火浅绿
  L: '#b9eb78', // 萤火虫亮绿黄
  E: '#f1ffc4', // 萤火光心
  a: '#39888d', // 荧光蘑菇深青
  A: '#6cd2ca', // 荧光蘑菇碧青
  M: '#c8fbf0', // 荧光蘑菇亮菌褶
  d: '#b85c79', // 莲花深粉瓣
  D: '#e492ac', // 莲花柔粉瓣
  B: '#ffd6e3', // 莲花透光粉芯
  n: '#577ab4', // 月光/雪球深蓝
  N: '#95bdec', // 月光淡蓝
  C: '#ddf1ff', // 冰月高光白蓝
  z: '#6a579e', // 极光水晶暗紫
  Z: '#a98de2', // 极光水晶主紫
  X: '#e6d8ff', // 极光水晶亮棱
};

let DECOR_SPR = null;
function ensureDecorSprites() {
  if (DECOR_SPR) return DECOR_SPR;
  const mk = rows => sprite(rows, decorInk);
  DECOR_SPR = {
    /* 1. 瓦楞纸箱（前后两层：宠物稳稳坐进纸箱中间，只露圆脑袋和耳朵！） */
    boxBack: mk([
      '....oooooooooooo....',
      '...ohhhhhhhhhhhho...',
      '..ohbbbbbbbbbbbbho..',
      '.oohbkkkkkkkkkkbhoo.',
      'ochbbkkkkkkkkkkbbhco',
      'oohbbbbbbbbbbbbbbhoo',
      '..obbbbbbbbbbbbbbo..',
      '..obbbbbbbbbbbbbbo..',
      '..obbbbbbbbbbbbbbo..',
      '..obbbbbbbbbbbbbbo..',
      '..obbbbbbbbbbbbbbo..',
      '...oooooooooooooo...',
    ]),
    boxFront: mk([
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '.oo..............oo.',
      'ohhoooooooooooooohho',
      'oohhhhmccmmhhhhhhhoo',
      '..ommmmccmmmmmmmmo..',
      '..ommmmmmmmmmbbmmo..',
      '..obmmmmmmmmbkkbbo..',
      '...oooooooooooooo...',
    ]),

    /* 2. 软绵坐垫（蓬松绗缝宠物软窝，带受压微陷帧） */
    cushionIdle: mk([
      '....oooooooooooooo....',
      '..ooppppppppppppppoo..',
      '.opprrrrrrrrrrrrrrppo.',
      'oprrpprrrrRrrrrpprrrpo',
      'orrRrrrrrrrrrrrrrrRrro',
      'orrrrrrrrrrrrrrrrrrrro',
      'oRRRRrrrrrrrrrrrrRRRRo',
      '.ooRRRRRRRRRRRRRRRRoo.',
      '...oooooooooooooooo...',
    ]),
    cushionSquish: mk([
      '......................',
      '...oooooooooooooooo...',
      '.ooppppppppppppppppoo.',
      'opprrrpprrRrrpprrrrrpo',
      'orrRrrrrrrrrrrrrrrRrro',
      'orrrrrrrrrrrrrrrrrrrro',
      'oRRRRrrrrrrrrrrrrRRRRo',
      '.ooRRRRRRRRRRRRRRRRoo.',
      '...oooooooooooooooo...',
    ]),

    /* 3. 迷你小帐篷（后层只画深色/暖灯内腔；前层画完整帆布外壳+镂空拱门，宠物绝不穿透到帐篷外面！） */
    tentBackDay: mk([
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '...........oooo...........',
      '.........ookkkkoo.........',
      '........okkkkkkkko........',
      '.......okkkkkkkkkko.......',
      '.......okkkkkkkkkko.......',
      '......okkkkkkkkkkkko......',
      '......okkkkkkkkkkkko......',
      '......okkkkkkkkkkkko......',
      '......okkkkkkkkkkkko......',
      '......okkkkkkkkkkkko......',
      '.......oooooooooooo.......',
    ]),
    tentBackLit: mk([
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '..........................',
      '...........oooo...........',
      '.........ookyYkoo.........',
      '........okkyYYykko........',
      '.......okFyyyyyyFko.......',
      '.......okFFyyyyFFko.......',
      '......okbFFyyyyFFbko......',
      '......okbbFFFFFFbbko......',
      '......okbbbFFFFbbbko......',
      '......okbbbbFFbbbbko......',
      '......okbbbbbbbbbbko......',
      '.......oooooooooooo.......',
    ]),
    tentFront: mk([
      '...........o..o...........',
      '..........ohorho..........',
      '...........obro...........',
      '..........oommoo..........',
      '.........oWwwwwWo.........',
      '........oWwwwwwwWo........',
      '.......oWwswwwwswWo.......',
      '......oWwwwwwwwwwwWo......',
      '.....oWrrpppppppprrWo.....',
      '....oWrrrrrrrrrrrrrrWo....',
      '...oWwswwwwoooowwwwswWo...',
      '..oWwwwwwro....orwwwwwWo..',
      '..oWwwwwro......orwwwwWo..',
      '.oWwswwrro......orrwwswWo.',
      '.oWrrrwrro......orrwrrrWo.',
      'oWrrrrwRro......orRwrrrrWo',
      'oWRRRRwRro......orRwRRRRWo',
      'oWsssswRro......orRwssssWo',
      'oWwwwworoo......oorowwwwWo',
      '.oooooooo........oooooooo.',
    ]),

    /* 4. 迷你小蹦床（圆润珊瑚防撞软边 + 柔和瓷蓝弹力网 + 弧形铁腿） */
    trampIdle: mk([
      '....oooooooooooooo....',
      '..oorppuuuuuuuupproo..',
      '.orpruUUUUUUUUUUurpro.',
      'orruUUUUuuuuuuUUUUurro',
      'oRRrruuuuuuuuuuuurrRRo',
      '.ooRRRRRRRRRRRRRRRRoo.',
      '..oIo..oo....oo..oIo..',
      '..oIo..oIo..oIo..oIo..',
      '..oio..oio..oio..oio..',
      '..ooo..ooo..ooo..ooo..',
    ]),
    trampDip: mk([
      '......................',
      '....oooooooooooooo....',
      '..oorppuuuuuuuupproo..',
      '.orpruuuuUUUUuuuUrpro.',
      'orruuUUUUUUUUUUUUuurro',
      '.ooRRRRRRRRRRRRRRRRoo.',
      '..oIo..oo....oo..oIo..',
      '..oIo..oIo..oIo..oIo..',
      '..oio..oio..oio..oio..',
      '..ooo..ooo..ooo..ooo..',
    ]),

    /* 5. 猫抓柱爬架（软垫圆底座 + 斜纹剑麻绳柱 + 顶栖木台） */
    scratchPost: mk([
      '....oooooooooo....',
      '...oppppppppppo...',
      '..oprrrrrrrrrrpo..',
      '..oRRRRRRRRRRRRo..',
      '...oooohhhhhooo...',
      '......ohcmcho.....',
      '......omhhmho.....',
      '......ohcmcho.....',
      '......omhhmho.....',
      '......ohcmcho.....',
      '......omhhmho.....',
      '......ohcmcho.....',
      '......omhhmho.....',
      '......ohcmcho.....',
      '......obmmmbo.....',
      '...ooooppppoooo...',
      '..oprrrrrrrrrrpo..',
      '.orrrrrrrrrrrrrro.',
      '.oRRRRRRRRRRRRRRo.',
      '..oooooooooooooo..',
    ]),

    /* 6. 自助干饭碗（釉面瓷蓝小碗 + 奶油小爪印 + 3 档粮堆） */
    bowlFull: mk([
      '.....oooooo.....',
      '....occhhhco....',
      '...ochmmhmhco...',
      '..ohmmmmUummho..',
      '.oouuuuuuuuuuoo.',
      'ouUUUUUUUUUUUUuo',
      'ouuuuiiWWiuiuuuo',
      'oiiiuuWWWWuiiiio',
      '.oiiiiiuuiiiiio.',
      '..oooooooooooo..',
    ]),
    bowlHalf: mk([
      '................',
      '................',
      '....oooooooo....',
      '...ochmhhmcho...',
      '.oouuuuuuuuuuoo.',
      'ouUUUUUUUUUUUUuo',
      'ouuuuiiWWiuiuuuo',
      'oiiiuuWWWWuiiiio',
      '.oiiiiiuuiiiiio.',
      '..oooooooooooo..',
    ]),
    bowlEmpty: mk([
      '................',
      '................',
      '................',
      '...oooooooooo...',
      '.oouuiiiiiiuuoo.',
      'ouUUUUUUUUUUUUuo',
      'ouuuuiiWWiuiuuuo',
      'oiiiuuWWWWuiiiio',
      '.oiiiiiuuiiiiio.',
      '..oooooooooooo..',
    ]),

    /* 7. 迷你温泉木桶（柏木竖板 + 折叠白毛巾 + 青蓝温泉水 + 铁箍前后分层！） */
    tubBack: mk([
      '....oooooooooooooo....',
      '..oohhhhhhhhWWWWWooo..',
      '.ohbTTTTTTTWWwwwWWbho.',
      'ohbTTTTUUUUTWwwwWTTbho',
      'obTTTTTUUUUTTTTTTTTbbo',
      'obtttttttttttttttttbbo',
      'obtttttttttttttttttbbo',
      'obbbbbbbbbbbbbbbbbbbbo',
      'obbbbbbbbbbbbbbbbbbbbo',
      'obbbbbbbbbbbbbbbbbbbbo',
      '.obbbbbbbbbbbbbbbbbbo.',
      '..oooooooooooooooooo..',
    ]),
    tubFront: mk([
      '......................',
      '......................',
      '......................',
      '......................',
      '......................',
      '.ooUUUUUTTTTTTUUUUUoo.',
      'ohmmmmhmmmmhmmmmhmmmho',
      'oIIGGIIGGIIGGIIGGIIGIo',
      'obmmmmbmmmmbmmmmbmmmbo',
      'obmmhmbmmhmbmmhmbmmhbo',
      '.oIIGGIIGGIIGGIIGGIIo.',
      '..oooooooooooooooooo..',
    ]),

    /* 8. 野餐茶话垫（透视红白格子野餐布 + 编织篮 + 白瓷茶壶 + 草莓小蛋糕） */
    picnicMat: mk([
      '..............oooo............',
      '.............oWWWWo...........',
      '............oWuWWuWo..........',
      '.....ooooo..oWWuuWWo..........',
      '....omhmhmo..oooooo...........',
      '...oombmbmoo..oWWo..oo........',
      '..oWWrrWWrrWWoWWWoWWrrWWo.....',
      '.oWrrWWrrWWrrWWrrWWrrWWrrWo...',
      '.orrWWrrWWrrWWrrWWrrWWrrWro...',
      'oWWrrWWrrWWrrWWrrWWrrWWrrWWo..',
      'oWrrWWrrWWrrWWrrWWrrWWrrWWro..',
      '.oooooooooooooooooooooooooo...',
    ]),

    /* 9. 复古小留声机（雕花胡桃木柜 + 黑胶唱片 + 喇叭花形复古黄铜号角） */
    gramIdle: mk([
      '..........ooooo...',
      '.........oGyyyGo..',
      '........oGyyYYyGo.',
      '.......oGGyyYYyGo.',
      '......ogGGyyyyGGo.',
      '.....ogGGGyyyGGo..',
      '......oogGGGGoo...',
      '.......ogGGo......',
      '....oooogGo.......',
      '...oIIIIIIoo......',
      '..ooommmmmmooo....',
      '.ohhhhhhhhhhhho...',
      '.ommbGGbbGGbmmo...',
      '.ommbGGbbGGbmmo...',
      '.ommmmmmmmmmmmo...',
      '.obbbbbbbbbbbbo...',
      '..okko....okko....',
      '...oo......oo.....',
    ]),
    gramPulse: mk([
      '.........oooooo...',
      '........oGyyyyGo..',
      '.......oGyyYYYyyo.',
      '......oGGyyYYYyyo.',
      '.....ogGGyyyyGGGo.',
      '.....ogGGGyyyGGo..',
      '......oogGGGGoo...',
      '.......ogGGo......',
      '....oooogGo.......',
      '...oIIIIIIoo......',
      '..ooommmmmmooo....',
      '.ohhhhhhhhhhhho...',
      '.ommbGGbbGGbmmo...',
      '.ommbGGbbGGbmmo...',
      '.ommmmmmmmmmmmo...',
      '.obbbbbbbbbbbbo...',
      '..okko....okko....',
      '...oo......oo.....',
    ]),

    /* 10. 迷你小暖炉（精致铸铁三脚火盆 + 交叉炭木 + 3 帧自然尖舌像素火苗！） */
    hearthF0: mk([
      '........o.........',
      '.......ofo........',
      '......ofFfo.......',
      '.....ofFYFfo......',
      '....ofFYYYFfo.....',
      '....ofFYYYFfo.....',
      '.....ofFFFfo......',
      '...ookbffbfkoo....',
      '..oIIkkkkkkkIIo...',
      '.oIiiifFiFiiiiiIo.',
      '.oIiiiiiiiiiiiiIo.',
      '..oIIiiiiiiiIIo...',
      '...oIo..o..oIo....',
      '...ooo..o..ooo....',
    ]),
    hearthF1: mk([
      '.........o........',
      '........ofo.......',
      '......oofFfo......',
      '.....ofFFYFfo.....',
      '.....ofFYYFfo.....',
      '....ofFYYYFfo.....',
      '.....ofFFFfo......',
      '...ookbffbfkoo....',
      '..oIIkkkkkkkIIo...',
      '.oIiiifFiFiiiiiIo.',
      '.oIiiiiiiiiiiiiIo.',
      '..oIIiiiiiiiIIo...',
      '...oIo..o..oIo....',
      '...ooo..o..ooo....',
    ]),
    hearthF2: mk([
      '.......o..........',
      '.......ofo.o......',
      '......ofFffo......',
      '.....ofFYYFfo.....',
      '....ofFYYYFfo.....',
      '....ofFYYYFfo.....',
      '.....ofFFFfo......',
      '...ookbffbfkoo....',
      '..oIIkkkkkkkIIo...',
      '.oIiiifFiFiiiiiIo.',
      '.oIiiiiiiiiiiiiIo.',
      '..oIIiiiiiiiIIo...',
      '...oIo..o..oIo....',
      '...ooo..o..ooo....',
    ]),

    /* 11. 和风石灯笼（宝珠顶 + 苔藓翘檐笠 + 雕窗火袋 + 八角中台 + 苔柱基础） */
    stoneLantern: mk([
      '........oo........',
      '.......oQqo.......',
      '......ooSqoo......',
      '....ooQvVqqSoo....',
      '..ooQqqvvqqqSSoo..',
      '.oQQqqqqqqqqqqSSo.',
      'oQSSqqqqqqqqqqSSSo',
      '.ooSSSSSSSSSSSSoo.',
      '....oqoFYYFoSo....',
      '....oqoFYHYoSo....',
      '....oqoFYYYoSo....',
      '....oqoFFFFoSo....',
      '...ooQQqqqqSSoo...',
      '..oQQqqqvqqqqSSo..',
      '...ooSSSeSSSSoo...',
      '.....oQqqqSSo.....',
      '.....oQqvqSSo.....',
      '.....oQqqqSSo.....',
      '.....oQqqSSSo.....',
      '...ooQqqqqqSSoo...',
      '..oQQqvvqqqqqSSo..',
      '.oQSSeeSSSSSSeeSo.',
      '..oooooooooooooo..',
    ]),

    /* 12. 星光串灯拱门（前后两层：宠物稳稳坐在灯门底下，藤蔓与暖星串灯垂挂于前！） */
    fairyArchBack: mk([
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '...oo......................oo...',
      '..ohbo....................ohbo..',
      '..ohmo....................ohmo..',
      '..ommo....................ommo..',
      '..ombmo..................ombmo..',
      '..ommo....................ommo..',
      '..ohmo....................ohmo..',
      '..ommo....................ommo..',
      '..obmo....................obmo..',
      '..ommo....................ommo..',
      '..ohmo....................ohmo..',
      '..ommo....................ommo..',
      '..obmo....................obmo..',
      '..ommo....................ommo..',
      '..obbo....................obbo..',
      '.oekko....................oekko.',
      '.ovekko..................oekveo.',
      'oVvveeko................oevvVevo',
      '.oooooo..................oooooo.',
    ]),
    fairyArchFront: mk([
      '................................',
      '................................',
      '....oo....................oo....',
      '...oVvo..................oVvo...',
      '..oeveoo................ooeveo..',
      '.oVveooeeoooo......ooooeeooevVo.',
      '..oo..oVveeeooooooooeeevVo..oo..',
      '......oGo.oovveeeevvoo.oGo......',
      '......oYo..oGo.oo.oGo..oYo......',
      '.......o...oYo.oGo.oYo..o.......',
      '............o..oYo..o...........',
      '................o...............',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
    ]),

    /* 13. 童话南瓜提灯（卷铁艺牧羊钩 + 立体棱纹大南瓜 + 藤蔓卷须 + 暖笑脸透光） */
    pumpkinLamp: mk([
      '......ooooooo.......',
      '.....oJiiiiiio......',
      '....oJioooooiIo.....',
      '...oJio.....oIo.....',
      '...oIo.....oVveo....',
      '...oIo....ooVeoo....',
      '...oIo..ooOjjOooo...',
      '...oIo.oKOjOOjOOKo..',
      '...oIo.oKOOjjOOOKo..',
      '...oIooKOjFYOFYOKOo.',
      '...oIooKOjYHOYHOKOo.',
      '...oIooKOOjOOjOOOKo.',
      '...oIooKOOFYYFFOKOo.',
      '...oIo.oKOjFFjOOKo..',
      '...oIo..oKKOOKKKo...',
      '...oIo...ooooooo....',
      '...oIo..............',
      '..oJiIo.............',
      '.oIiiIIo............',
      '.ooooooo............',
    ]),

    /* 14. 萤火虫玻璃罐（木塞麻绳瓶口 + 弧面高光玻璃罐 + 内部蕨叶 + 苔藓圆木垫） */
    fireflyJar: mk([
      '......oooooo......',
      '.....ohmmmbho.....',
      '.....ommmmmbo.....',
      '....oocchhccoo....',
      '...oUoUUUUUUoUo...',
      '..oUCIIIIIIIIUUo..',
      '.oUCWIIIIIIeIIUUo.',
      '.oUCIIIIIeVeIIIUo.',
      '.oUIIIIIeVveIIIUo.',
      '.oUIIIIIIevIIIIUo.',
      '.oUIIIIIIIeIIIIUo.',
      '.oUIIIIIIIIIIIIUo.',
      '.oUItIIIIIIIIIiUo.',
      '..oUUttttttttUUo..',
      '.ooehhhhhhhhhheoo.',
      'oVvebmmmmmmmmbevVo',
      '.oekbbbbbbbbbbkeo.',
      '..oooooooooooooo..',
    ]),

    /* 15. 荧光蘑菇簇（一大两小三朵错落青碧伞盖 + 发光星点菌褶 + 苔藓树根土丘） */
    glowMushroom: mk([
      '......oooooo..........',
      '....ooAAMAAAoo........',
      '...oAMAAAMAAAAo.......',
      '..oAAMAAMAAAMAAo......',
      '.oAAAMAAAAMAAAAao.....',
      '.oaaAAMAAAMAAaaoo.....',
      '..oooMMMMMMMooAAMoo...',
      '....ooowWWoooAMAMAAo..',
      '......owWwo.oAAMAAAao.',
      '......owWwo..oMMMMao..',
      '.....oowWsoo..owWwo...',
      '...ooAMowso...owWso...',
      '..oAMAAowso...owWso...',
      '..ooMMoowso..oowWsoo..',
      '.oVveewWwsveevvevVeVo.',
      'oekbveevvvveebkbveebko',
      '.oooooooooooooooooooo.',
    ]),

    /* 16. 莲花祈福水灯（苔藓石水盆 + 碧波浮萍 + 多层粉瓣莲花 + 金芯祈福烛光） */
    lotusLamp: mk([
      '..........oo..........',
      '........ooBBoo........',
      '.......oDBYYBDo.......',
      '.....ooDBYHHYBDo......',
      '....oDDBBBYYBBBDo.....',
      '...odDDBBBBBBBDDdo....',
      '..oodddDDDDDDDDddoo...',
      '..oVveoddddddddoeeo...',
      '.oQQvTeoooooooooTTQo..',
      'oQSTTTTUUUTTTUUUTTSQo.',
      'oQSStttttttttttttSSQo.',
      '.oQQSSqqqqqqqqqSSQQo..',
      '..oSSSqvvqqqqqqSSSo...',
      '...ooSSeeSSSSSSSoo....',
      '.....ooooooooooo......',
    ]),

    /* 17. 悬浮星月夜灯（胡桃木黄铜底座 + 复古雕花弯月支架；新月与小星动态浮空渲染） */
    moonLampStand: mk([
      '......ooooooo.....',
      '....ooGyyyyGGo....',
      '...oGyoo...oGgo...',
      '...oGo......oGgo..',
      '.............oGgo.',
      '..............oGo.',
      '..............oGo.',
      '..............oGo.',
      '..............oGo.',
      '..............oGo.',
      '..............oGo.',
      '..............oGo.',
      '.............oGgo.',
      '............oGgo..',
      '..........ooGgo...',
      '........ooGGgo....',
      '......ooGyyGoo....',
      '.....oGGGGGGGo....',
      '....oohhhhhhhoo...',
      '...ohmmmmmmmmmho..',
      '..ommmmGGGGGmmmmo.',
      '..obbbbbbbbbbbbbo.',
      '...ooooooooooooo..',
    ]),

    /* 18. 微光雪花水晶球（圆润高光玻璃球 + 球内雪松暖窗小屋 + 雕花胡桃木黄铜底座） */
    snowGlobe: mk([
      '......oooooooo......',
      '....ooUCCCCCCUoo....',
      '...oUCWnnnnnnnUUo...',
      '..oUCWnnnnnnnnnnUo..',
      '..oUCnnnnennnnnnUo..',
      '.oUUnnnneVennoooUUo.',
      '.oUUnnneWveWorrrroUo',
      '.oUUnneWvVevWWkWWoUo',
      '.oUUnnnevveoWYHYWoUo',
      '.oUUnnnnkkkoWWkWWoUo',
      '.oUUCCWWWWWWWWWWCUo.',
      '..oUWWWWWWWWWWWWUo..',
      '..oUCCCCCCCCCCCCUo..',
      '...ooUUUUUUUUUUoo...',
      '....ooGGyyyyGGoo....',
      '...oohhhhhhhhhhoo...',
      '..ohmmmGGyyGGmmmho..',
      '..ommmmmmmmmmmmmmo..',
      '.obbbbbbbbbbbbbbbbo.',
      '.okkkkkkkkkkkkkkkko.',
      '..oooooooooooooooo..',
    ]),

    /* 19. 极光棱镜水晶（三棱切面紫晶柱簇 + 苔藓暗岩基座，极光彩芒在自发光层流转） */
    auroraPrism: mk([
      '.........oo.........',
      '........oXXo........',
      '........oZXo........',
      '.......oZZXXo.......',
      '.......oZZZXo.......',
      '......oZzZZXXo..oo..',
      '......oZzZZZXo.oXXo.',
      '..oo..oZzZZZXooZZXo.',
      '.oXXo.oZzZZZXoZzZXo.',
      '.oZXo.ozZZZXXoZzZXo.',
      '.oZZXoozZZZXooZzZXo.',
      '..oZZXoZZZXo.oZzZzo.',
      '..oZzXoZZZXo.ozZZzo.',
      '..oZzXoZZZXoozZZzzo.',
      '...oZzozZZXoZzZZzo..',
      '..ooIoozZZzoZzZzoIo.',
      '.oVveIozZZzozZZoIeVo',
      'oISqveIIzzzIIzzIvSqo',
      'oIISSSeeIIIIIIeeSSIo',
      '.oIIISSSqqqqSSSIISo.',
      '..oooooooooooooooo..',
    ]),

    /* 20. 摇曳红灯笼架（暗雪松木架 + 小瓦飞檐；绯红丝绸灯笼与金流苏在绘制层随风摆动） */
    redLanternPost: mk([
      '.........oooooo.....',
      '.......ooJiiiiIoo...',
      '.....ooJiiIIIIIIoo..',
      '...ooIiiiiiiiiiiiiIo',
      '..oIIkkkkkIIIIIIIIIo',
      '...oohmmmhhhhhhoo...',
      '....ohmo.....oko....',
      '....ommo............',
      '....obmo............',
      '....ommo............',
      '....ohmo............',
      '....ommo............',
      '....obmo............',
      '....ommo............',
      '....ohmo............',
      '....ommo............',
      '....obmo............',
      '....ommo............',
      '....obmo............',
      '....ommo............',
      '...oohboo...........',
      '..oQqqSSqo..........',
      '.oQSSqqSSSo.........',
      '..oooooooo..........',
    ]),

    /* 21. 复古铁艺小路灯（欧式花纹铁柱 + 铜框六角灯罩 + 炽亮钨丝核心） */
    miniLampPost: mk([
      '........oo........',
      '.......oGGo.......',
      '.....ooIiiIoo.....',
      '....oJiiiiiiIo....',
      '...oIIiiiiiiIIo...',
      '....ooGYYYYGoo....',
      '....oGoYHHYoGo....',
      '....oGoYHHYoGo....',
      '....oGoFYYFoGo....',
      '.....oGGFFGGo.....',
      '......ooGGoo......',
      '.....oIooIIo......',
      '....oJio.oIo......',
      '.....oo..oIo......',
      '........oJiIo.....',
      '........oIio......',
      '........oIio......',
      '........oIio......',
      '........oIio......',
      '........oIio......',
      '........oIio......',
      '.......oJiiIo.....',
      '.......oIiiIo.....',
      '......oJiiiiIo....',
      '.....oIiiiiiiIo...',
      '....oIIiiiiiiIIo..',
      '.....oooooooooo...',
    ]),

    /* 22. 迷你发光旋转木马（条纹圆顶篷 + 彩灯花边 + 金柱舞台；小马在绘制层公转起伏） */
    carouselBase: mk([
      '............oo............',
      '...........oGyo...........',
      '..........ooGGoo..........',
      '........ooWWrrWWoo........',
      '......ooWWrrWWrrWWoo......',
      '....ooWWrrpWrrWpprWWoo....',
      '..ooWWrrWWrrWWrrWWrrWWoo..',
      '.oWWrrWWrrWWrrWWrrWWrrWWo.',
      'oRRpRRpRRpRRpRRpRRpRRpRRpo',
      '.oYoGoYoGoYoGoYoGoYoGoYo..',
      '..oo......oGyo......oo....',
      '..........oGyo............',
      '..........oGgo............',
      '..........oGyo............',
      '..........oGgo............',
      '..........oGyo............',
      '..........oGgo............',
      '..........oGyo............',
      '..........oGgo............',
      '..........oGyo............',
      '...oooooooGGGGooooooo.....',
      '..ohmmmmGGyyyyGGmmmmho....',
      '.ohmmmmmmmmmmmmmmmmmmho...',
      '.obbbbGGbbbbbbbbGGbbbbo...',
      '..okkkkkkkkkkkkkkkkkko....',
      '...oooooooooooooooooo.....',
    ]),
  };
  return DECOR_SPR;
}

/* 用于把小摆件实时融入当前场景昼夜/雨雾氛围的微小离屏缓冲（44×36 像素） */
const { c: decorBuf, g: decorBufCtx } = makeCanvas(44, 36);

const decorState = {
  items: [],
  particles: [],
  inviteTimer: 1.4,
  dragDecor: null,
  dragOffsetX: 0,
  dragOffsetY: 0,
  dragMoved: false,
};

let decorUidSeq = 1;

function playDecorSfx(kind, x = W * 0.5) {
  if (!AE || !AE.ctx || AE.ctx.state !== 'running') return;
  const ctxA = AE.ctx;
  const now = ctxA.currentTime;
  const panVal = clamp((x / W) * 2 - 1, -0.85, 0.85);
  const out = ctxA.createGain();
  if (typeof ctxA.createStereoPanner === 'function') {
    const pan = ctxA.createStereoPanner();
    pan.pan.value = panVal * 0.55;
    out.connect(pan);
    pan.connect(AE.bus);
  } else {
    out.connect(AE.bus);
  }

  const tone = (freq0, freq1, dur, gainPeak, type = 'sine', delay = 0) => {
    const osc = ctxA.createOscillator();
    const g = ctxA.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now + delay);
    if (freq1 !== freq0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), now + delay + dur);
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  if (kind === 'place') {
    tone(240, 390, 0.09, 0.075, 'triangle');
    tone(520, 620, 0.07, 0.045, 'sine', 0.03);
  } else if (kind === 'remove') {
    tone(420, 210, 0.11, 0.055, 'triangle');
  } else if (kind === 'boing') {
    tone(180, 420, 0.16, 0.05, 'sine');
  } else if (kind === 'splash') {
    tone(480, 740, 0.09, 0.04, 'sine');
    tone(660, 520, 0.08, 0.03, 'sine', 0.04);
  } else if (kind === 'refill') {
    tone(440, 587, 0.09, 0.055, 'triangle');
    tone(587, 784, 0.12, 0.055, 'triangle', 0.07);
  } else if (kind === 'stoke') {
    tone(160, 240, 0.12, 0.05, 'triangle');
  } else if (kind === 'note') {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const f = scale[Math.floor(Math.random() * scale.length)];
    tone(f, f * 1.003, 0.34, 0.026, 'sine');
  } else if (kind === 'scratch') {
    tone(320, 260, 0.05, 0.02, 'triangle');
  } else if (kind === 'munch') {
    tone(380, 250, 0.055, 0.024, 'triangle');
    tone(460, 310, 0.05, 0.020, 'triangle', 0.065);
  } else if (kind === 'chime') {
    tone(659.25, 661, 0.28, 0.036, 'sine');
    tone(987.77, 990, 0.34, 0.028, 'sine', 0.06);
  } else if (kind === 'crystal') {
    const notes = [783.99, 987.77, 1174.66, 1318.51];
    notes.forEach((f, idx) => tone(f, f * 1.004, 0.36, 0.024, 'sine', idx * 0.045));
  } else if (kind === 'bell') {
    tone(587.33, 585, 0.32, 0.032, 'sine');
    tone(1174.66, 1170, 0.24, 0.018, 'triangle', 0.03);
  } else if (kind === 'swirl') {
    tone(880, 1318, 0.14, 0.022, 'sine');
    tone(1046.5, 1568, 0.16, 0.020, 'sine', 0.05);
    tone(1318.5, 1760, 0.18, 0.016, 'sine', 0.10);
  } else if (kind === 'switch') {
    tone(320, 460, 0.05, 0.045, 'triangle');
    tone(640, 720, 0.09, 0.03, 'sine', 0.035);
  }
}

function readAllSavedDecors() {
  try {
    const raw = localStorage.getItem(DECOR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    return {};
  }
}

function saveSceneDecors() {
  if (!scene) return;
  try {
    const all = readAllSavedDecors();
    if (!decorState.items.length) {
      delete all[scene.id];
    } else {
      all[scene.id] = decorState.items.map(d => {
        const rec = { id: d.id, x: Math.round(d.x), y: Math.round(d.y) };
        if (d.id === 'bowl') rec.food = d.food;
        if (d.id === 'gramophone' || d.id === 'mini_carousel') rec.playing = d.playing ? 1 : 0;
        return rec;
      });
    }
    localStorage.setItem(DECOR_STORAGE_KEY, JSON.stringify(all));
  } catch (err) { /* 忽略存储异常 */ }
}

function settleDecorPoint(rawX, rawY) {
  if (!scene) return { x: clamp(rawX, 18, W - 18), y: clamp(rawY, 40, H - 8) };
  const s = settle(rawX, rawY);
  const w = scene.walk || { x0: 16, x1: W - 16, y0: 48, y1: H - 8 };
  return {
    x: clamp(Math.round(s.x), Math.max(16, w.x0 + 6), Math.min(W - 16, w.x1 - 6)),
    y: clamp(Math.round(s.y), Math.max(36, w.y0 + 4), Math.min(H - 6, w.y1 - 2)),
  };
}

function createDecorInstance(id, x, y, extra = {}) {
  const def = DECOR_BY_ID[id];
  if (!def) return null;
  const pt = settleDecorPoint(x, y);
  return {
    uid: decorUidSeq++,
    id,
    def,
    x: pt.x,
    y: pt.y,
    pop: extra.noPop ? 0 : 1,
    slots: new Array(def.maxPets).fill(null),
    wiggleT: 0,
    dip: 0,
    tilt: 0,
    spin: rand(TAU),
    spinBoost: 0,
    ballPhase: rand(TAU),
    ballSwing: 0,
    food: id === 'bowl' ? (typeof extra.food === 'number' ? clamp(extra.food, 0, 5) : 5) : 0,
    playing: (id === 'gramophone' || id === 'mini_carousel') ? (extra.playing !== undefined ? !!extra.playing : true) : false,
    noteT: rand(0.6, 1.5),
    steamT: rand(0.1, 0.4),
    sparkT: rand(0.1, 0.4),
    stokeT: 0,
    rippleT: 0,
    clickT: 0,
    burstT: 0,
    swayBoost: 0,
  };
}

function releasePetDecor(p) {
  if (!p || !p.decorRef) return;
  const { decor, slot } = p.decorRef;
  if (decor && decor.slots && decor.slots[slot] === p) {
    decor.slots[slot] = null;
  }
  p.decorRef = null;
  if (p.state === 'sit') p.state = 'idle';
}

function releaseAllPetsFromDecor(decor) {
  if (!decor || !decor.slots) return;
  for (let i = 0; i < decor.slots.length; i++) {
    const p = decor.slots[i];
    if (p) {
      p.decorRef = null;
      p.state = 'idle';
      p.timer = rand(1.0, 2.5);
      decor.slots[i] = null;
    }
  }
}

function loadSceneDecors(sceneId) {
  for (const d of decorState.items) releaseAllPetsFromDecor(d);
  decorState.items.length = 0;
  decorState.particles.length = 0;
  decorState.dragDecor = null;
  const all = readAllSavedDecors();
  const saved = Array.isArray(all[sceneId]) ? all[sceneId] : [];
  for (const rec of saved.slice(0, MAX_SCENE_DECORS)) {
    const inst = createDecorInstance(rec.id, rec.x, rec.y, {
      noPop: true,
      food: rec.food,
      playing: rec.playing,
    });
    if (inst) decorState.items.push(inst);
  }
  if (typeof syncDecorDockUi === 'function') syncDecorDockUi();
}

function decorSlotPos(d, slotIdx) {
  switch (d.id) {
    case 'box': return { x: d.x, y: d.y - 1 };
    case 'cushion': return { x: d.x, y: d.y };
    case 'tent': return { x: d.x + (slotIdx === 0 ? -1 : 2), y: d.y - 1 };
    case 'trampoline': return { x: d.x, y: d.y - 1 };
    case 'seesaw': return { x: d.x + (slotIdx === 0 ? -10 : 10), y: d.y };
    case 'scratch': return { x: d.x + 10, y: d.y + 1 };
    case 'pinwheel': return { x: d.x + 9, y: d.y + 1 };
    case 'bowl': return { x: d.x + (slotIdx === 0 ? -7 : 7), y: d.y + 1 };
    case 'tub': return { x: d.x, y: d.y - 1 };
    case 'picnic': {
      const offs = [[-11, 0], [11, 0], [0, 4]];
      const o = offs[slotIdx % offs.length];
      return { x: d.x + o[0], y: d.y + o[1] };
    }
    case 'gramophone': return { x: d.x + (slotIdx === 0 ? 12 : -12), y: d.y + 1 };
    case 'hearth': {
      const offs = [[-13, 1], [13, 1], [0, 7]];
      const o = offs[slotIdx % offs.length];
      return { x: d.x + o[0], y: d.y + o[1] };
    }
    case 'fairy_lights':
      return { x: d.x + (slotIdx === 0 ? -4 : 5), y: d.y - 1 };
    case 'mini_carousel':
      return { x: d.x + (slotIdx === 0 ? -14 : 14), y: d.y + 2 };
    case 'stone_lantern':
    case 'pumpkin_lamp':
    case 'firefly_jar':
    case 'glow_mushroom':
    case 'lotus_lamp':
    case 'moon_lamp':
    case 'snow_globe':
    case 'aurora_prism':
    case 'red_lantern':
    case 'mini_lamp_post':
      return { x: d.x + (slotIdx === 0 ? -11 : 11), y: d.y + 1 };
    default: return { x: d.x, y: d.y };
  }
}

function invitePetToDecor(d, preferredSlot = -1) {
  if (!pets || !pets.length) return false;
  if (d.id === 'bowl' && d.food <= 0) return false;
  let slot = preferredSlot;
  if (slot < 0) slot = d.slots.findIndex(s => !s);
  if (slot < 0 || d.slots[slot]) return false;

  const candidates = pets.filter(p =>
    p.on && p.vis > 0.5 && dragPet !== p &&
    !p.decorRef && !p.treatTarget && !p.seat &&
    !p.interaction && !(fx?.moment?.playing)
  );
  if (!candidates.length) return false;

  candidates.sort((a, b) => {
    const pa = d.def.prefers.includes(a.spr) ? -34 : 0;
    const pb = d.def.prefers.includes(b.spr) ? -34 : 0;
    const da = Math.hypot(a.x - d.x, a.y - d.y) + pa + rand(-12, 12);
    const db = Math.hypot(b.x - d.x, b.y - d.y) + pb + rand(-12, 12);
    return da - db;
  });

  const chosen = candidates[0];
  if (!chosen) return false;
  const pt = decorSlotPos(d, slot);
  const clamped = settleDecorPoint(pt.x, pt.y);
  standPet(chosen);
  chosen.target = { x: clamped.x, y: clamped.y };
  chosen.react = 0;
  chosen.decorRef = {
    decor: d,
    slot,
    phase: 'walk',
    timer: rand(8.5, 14.5),
    age: 0,
    munchTick: 0,
    heartTick: rand(1.4, 2.8),
  };
  d.slots[slot] = chosen;
  return true;
}

function placeDecorAt(id, rawX, rawY) {
  const def = DECOR_BY_ID[id];
  if (!def || !scene) return null;
  if (decorState.items.length >= MAX_SCENE_DECORS) {
    if (typeof showToast === 'function') showToast(`当前场景最多摆放 ${MAX_SCENE_DECORS} 件小摆件，右键可收回不需要的`);
    return null;
  }
  const inst = createDecorInstance(id, rawX, rawY);
  if (!inst) return null;
  decorState.items.push(inst);
  saveSceneDecors();
  playDecorSfx('place', inst.x);
  for (let i = 0; i < 5; i++) {
    decorState.particles.push({
      kind: 'spark',
      x: inst.x + rand(-6, 6), y: inst.y - rand(2, 7),
      vx: rand(-12, 12), vy: rand(-16, -5),
      age: 0, life: rand(0.32, 0.55), color: decorInk.y,
    });
  }
  invitePetToDecor(inst);
  if (inst.id === 'seesaw' || inst.id === 'picnic') invitePetToDecor(inst);
  if (typeof syncDecorDockUi === 'function') syncDecorDockUi();
  return inst;
}

function removeDecorAt(index) {
  if (index < 0 || index >= decorState.items.length) return false;
  const d = decorState.items[index];
  releaseAllPetsFromDecor(d);
  decorState.items.splice(index, 1);
  saveSceneDecors();
  playDecorSfx('remove', d.x);
  if (typeof showToast === 'function') showToast(`已收回「${d.def.name}」`);
  if (typeof syncDecorDockUi === 'function') syncDecorDockUi();
  return true;
}

function clearSceneDecors() {
  if (!decorState.items.length) return;
  for (const d of decorState.items) releaseAllPetsFromDecor(d);
  decorState.items.length = 0;
  decorState.particles.length = 0;
  saveSceneDecors();
  playDecorSfx('remove', W * 0.5);
  if (typeof showToast === 'function') showToast('已清空当前场景的全部小摆件');
  if (typeof syncDecorDockUi === 'function') syncDecorDockUi();
}

function hitDecorAt(pxX, pxY) {
  for (let i = decorState.items.length - 1; i >= 0; i--) {
    const d = decorState.items[i];
    const hw = Math.max(8, d.def.w * 0.52);
    const hh = Math.max(9, d.def.h + 1);
    if (pxX >= d.x - hw && pxX <= d.x + hw && pxY >= d.y - hh && pxY <= d.y + 4) {
      return i;
    }
  }
  return -1;
}

function interactDecor(d) {
  if (!d) return;
  d.clickT = 0.45;
  if (d.id === 'bowl') {
    d.food = 5;
    saveSceneDecors();
    playDecorSfx('refill', d.x);
    spawnPetHearts(d.x, d.y - 8, 2);
    invitePetToDecor(d);
    if (typeof showToast === 'function') showToast('🍚 已加满干饭碗');
    return;
  }
  if (d.id === 'gramophone') {
    d.playing = !d.playing;
    saveSceneDecors();
    playDecorSfx(d.playing ? 'note' : 'remove', d.x);
    if (d.playing) invitePetToDecor(d);
    if (typeof showToast === 'function') showToast(d.playing ? '🎵 小留声机开始播放轻音乐' : '🔇 已暂停小留声机');
    return;
  }
  if (d.id === 'hearth') {
    d.stokeT = 1.6;
    playDecorSfx('stoke', d.x);
    for (let i = 0; i < 6; i++) {
      decorState.particles.push({
        kind: 'ember', x: d.x + rand(-4, 4), y: d.y - 8,
        vx: rand(-7, 7), vy: rand(-17, -8), age: 0, life: rand(0.55, 0.95), color: decorInk.y,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'pinwheel') {
    d.spinBoost = 11;
    playDecorSfx('place', d.x);
    return;
  }
  if (d.id === 'tub') {
    d.rippleT = 0.85;
    playDecorSfx('splash', d.x);
    for (let i = 0; i < 4; i++) {
      decorState.particles.push({
        kind: 'steam', x: d.x + rand(-5, 5), y: d.y - 9,
        vx: rand(-2.5, 2.5), vy: rand(-8, -4.5), age: 0, life: rand(0.7, 1.15), color: decorInk.W,
      });
    }
    if (!d.slots[0]) invitePetToDecor(d);
    return;
  }
  if (d.id === 'box') {
    d.wiggleT = 0.65;
    playDecorSfx('place', d.x);
    if (d.slots[0]) petTouchReaction(d.slots[0], true);
    else invitePetToDecor(d);
    return;
  }
  if (d.id === 'trampoline') {
    d.dip = 1;
    playDecorSfx('boing', d.x);
    if (!d.slots[0]) invitePetToDecor(d);
    return;
  }
  if (d.id === 'scratch') {
    d.ballSwing = 1.1;
    playDecorSfx('scratch', d.x);
    if (!d.slots[0]) invitePetToDecor(d);
    return;
  }
  if (d.id === 'stone_lantern') {
    d.burstT = 2.0;
    playDecorSfx('bell', d.x);
    for (let i = 0; i < 6; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-4, 4), y: d.y - 13,
        vx: rand(-5, 5), vy: rand(-12, -5), age: 0, life: rand(0.75, 1.3),
        color: i % 2 ? decorInk.H : decorInk.y,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'fairy_lights') {
    d.burstT = 2.2;
    playDecorSfx('crystal', d.x);
    for (let i = 0; i < 8; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x - 10 + i * 3 + rand(-1, 1), y: d.y - 16 + Math.abs(i - 3.5) * 0.7,
        vx: rand(-4, 4), vy: rand(4, 10), age: 0, life: rand(0.7, 1.25),
        color: i % 2 ? decorInk.H : decorInk.Y,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'pumpkin_lamp') {
    d.burstT = 1.8;
    d.swayBoost = 1.6;
    playDecorSfx('boing', d.x);
    for (let i = 0; i < 6; i++) {
      decorState.particles.push({
        kind: 'spark', x: d.x + 2 + rand(-4, 4), y: d.y - 9,
        vx: rand(-11, 11), vy: rand(-15, -6), age: 0, life: rand(0.45, 0.8),
        color: i % 2 ? decorInk.Y : decorInk.j,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'firefly_jar') {
    d.burstT = 2.2;
    d.wiggleT = 0.4;
    playDecorSfx('chime', d.x);
    for (let i = 0; i < 7; i++) {
      decorState.particles.push({
        kind: 'firefly', x: d.x + rand(-4, 4), y: d.y - 13,
        vx: rand(-8, 8), vy: rand(-12, -4), age: 0, life: rand(1.1, 1.9),
        color: i % 2 ? decorInk.E : decorInk.L,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'glow_mushroom') {
    d.burstT = 2.2;
    playDecorSfx('chime', d.x);
    for (let i = 0; i < 8; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-7, 7), y: d.y - rand(6, 12),
        vx: rand(-5, 5), vy: rand(-11, -4.5), age: 0, life: rand(0.95, 1.65),
        color: i % 2 ? decorInk.M : decorInk.A,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'lotus_lamp') {
    d.burstT = 2.0;
    d.rippleT = 1.1;
    playDecorSfx('bell', d.x);
    for (let i = 0; i < 6; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-6, 6), y: d.y - 9,
        vx: rand(-4.5, 4.5), vy: rand(-10, -4), age: 0, life: rand(0.9, 1.5),
        color: i % 2 ? decorInk.B : decorInk.Y,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'moon_lamp') {
    d.burstT = 2.2;
    playDecorSfx('crystal', d.x);
    for (let i = 0; i < 7; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-5, 5), y: d.y - 14 + rand(-3, 3),
        vx: rand(-5, 5), vy: rand(-9, -2), age: 0, life: rand(0.9, 1.5),
        color: i % 2 ? decorInk.C : decorInk.Y,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'snow_globe') {
    d.burstT = 2.8;
    d.wiggleT = 0.45;
    playDecorSfx('swirl', d.x);
    for (let i = 0; i < 6; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-5, 5), y: d.y - 14 + rand(-3, 2),
        vx: rand(-6, 6), vy: rand(-7, -2), age: 0, life: rand(0.75, 1.2),
        color: decorInk.C,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'aurora_prism') {
    d.burstT = 2.4;
    playDecorSfx('crystal', d.x);
    const cols = [decorInk.X, decorInk.M, decorInk.B, decorInk.Z];
    for (let i = 0; i < 8; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-5, 5), y: d.y - rand(9, 16),
        vx: rand(-7, 7), vy: rand(-14, -5), age: 0, life: rand(0.85, 1.45),
        color: cols[i % cols.length],
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'red_lantern') {
    d.burstT = 2.0;
    d.swayBoost = 2.2;
    playDecorSfx('bell', d.x);
    for (let i = 0; i < 6; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + 3 + rand(-4, 4), y: d.y - 13,
        vx: rand(-6, 6), vy: rand(-11, -4), age: 0, life: rand(0.7, 1.2),
        color: i % 2 ? decorInk.Y : decorInk.P,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'mini_lamp_post') {
    d.burstT = 2.4;
    playDecorSfx('switch', d.x);
    for (let i = 0; i < 5; i++) {
      decorState.particles.push({
        kind: 'glow', x: d.x + rand(-4, 4), y: d.y - 20,
        vx: rand(-6, 6), vy: rand(-6, 5), age: 0, life: rand(0.65, 1.1),
        color: decorInk.H,
      });
    }
    invitePetToDecor(d);
    return;
  }
  if (d.id === 'mini_carousel') {
    d.playing = !d.playing;
    d.burstT = d.playing ? 2.0 : 0.6;
    saveSceneDecors();
    playDecorSfx(d.playing ? 'crystal' : 'remove', d.x);
    if (d.playing) invitePetToDecor(d);
    if (typeof showToast === 'function') showToast(d.playing ? '🎠 迷你旋转木马转起来啦' : '🎠 迷你旋转木马已暂停');
    return;
  }
  playDecorSfx('place', d.x);
  const occupied = d.slots.find(Boolean);
  if (occupied) petTouchReaction(occupied, false);
  else invitePetToDecor(d);
}

function updateDecors(dt) {
  for (let i = decorState.particles.length - 1; i >= 0; i--) {
    const pt = decorState.particles[i];
    pt.age += dt;
    if (pt.age >= pt.life) {
      decorState.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'spark') pt.vy += 32 * dt;
    if (pt.kind === 'firefly') {
      pt.x += Math.sin(pt.age * 7.5 + pt.life * 11) * 11 * dt;
      pt.vy *= Math.pow(0.55, dt);
    }
    if (pt.kind === 'glow') {
      pt.vx *= Math.pow(0.65, dt);
    }
  }

  if (decorState.items.length && state.roam && pets && pets.length) {
    decorState.inviteTimer -= dt;
    if (decorState.inviteTimer <= 0) {
      decorState.inviteTimer = rand(2.6, 4.8);
      const raining = (fx?.rainI || 0) > 0.25 || (fx?.snowCover || 0) > 0.35;
      const openDecors = decorState.items.filter(d => {
        if (d.id === 'bowl' && d.food <= 0) return false;
        return d.slots.some(s => !s);
      });
      if (openDecors.length) {
        let pick = openDecors.find(d => d.id === 'seesaw' && d.slots.some(Boolean));
        if (!pick && raining) pick = openDecors.find(d => d.id === 'tent' || d.id === 'hearth');
        if (!pick) pick = openDecors[Math.floor(Math.random() * openDecors.length)];
        invitePetToDecor(pick);
      }
    }
  }

  for (const d of decorState.items) {
    if (d.pop > 0) d.pop = Math.max(0, d.pop - dt * 4.2);
    if (d.wiggleT > 0) d.wiggleT = Math.max(0, d.wiggleT - dt);
    if (d.dip > 0) d.dip = Math.max(0, d.dip - dt * 5);
    if (d.stokeT > 0) d.stokeT = Math.max(0, d.stokeT - dt);
    if (d.rippleT > 0) d.rippleT = Math.max(0, d.rippleT - dt);
    if (d.clickT > 0) d.clickT = Math.max(0, d.clickT - dt);
    if (d.burstT > 0) d.burstT = Math.max(0, d.burstT - dt);
    if (d.swayBoost > 0) d.swayBoost = Math.max(0, d.swayBoost - dt * 1.4);
    if (d.ballSwing > 0) d.ballSwing = Math.max(0, d.ballSwing - dt * 0.85);

    if (d.id === 'pinwheel') {
      const baseWind = 1.6 + (fx?.windI || 0) * 4.5 + (toyState?.petals?.length ? 4 : 0);
      d.spin += (baseWind + d.spinBoost) * dt;
      d.spinBoost = Math.max(0, d.spinBoost - dt * 4.8);
    }

    if (d.id === 'scratch') d.ballPhase += dt * (4.2 + d.ballSwing * 5);

    if (d.id === 'tub') {
      d.steamT -= dt;
      if (d.steamT <= 0) {
        d.steamT = rand(0.32, 0.62);
        decorState.particles.push({
          kind: 'steam', x: d.x + rand(-5, 5), y: d.y - 9,
          vx: rand(-1.8, 1.8), vy: rand(-6.5, -4), age: 0, life: rand(0.85, 1.35), color: decorInk.W,
        });
      }
    }

    if (d.id === 'hearth') {
      d.sparkT -= dt;
      if (d.sparkT <= 0) {
        d.sparkT = d.stokeT > 0 ? rand(0.09, 0.18) : rand(0.32, 0.60);
        decorState.particles.push({
          kind: 'ember', x: d.x + rand(-3, 3), y: d.y - 9,
          vx: rand(-3.5, 3.5), vy: rand(-12, -6.5), age: 0, life: rand(0.5, 0.95),
          color: Math.random() < 0.5 ? decorInk.y : decorInk.f,
        });
      }
    }

    if (d.id === 'gramophone' && d.playing) {
      d.noteT -= dt;
      if (d.noteT <= 0) {
        d.noteT = rand(1.2, 1.9);
        decorState.particles.push({
          kind: 'note', x: d.x + 5, y: d.y - 15,
          vx: rand(2, 5.5), vy: rand(-8.5, -5.5), age: 0, life: 1.25,
          color: Math.random() < 0.5 ? decorInk.U : decorInk.y,
        });
        playDecorSfx('note', d.x);
      }
    }

    if (d.id === 'mini_carousel' && d.playing) {
      d.spin += dt * 1.75;
      d.noteT -= dt;
      if (d.noteT <= 0) {
        d.noteT = rand(1.45, 2.25);
        decorState.particles.push({
          kind: 'note', x: d.x + rand(-6, 6), y: d.y - 23,
          vx: rand(-3.5, 3.5), vy: rand(-8.5, -5), age: 0, life: 1.25,
          color: Math.random() < 0.5 ? decorInk.B : decorInk.Y,
        });
        playDecorSfx('note', d.x);
      }
    }

    if (d.id === 'firefly_jar') {
      d.sparkT -= dt;
      if (d.sparkT <= 0) {
        d.sparkT = rand(0.9, 1.8);
        decorState.particles.push({
          kind: 'firefly', x: d.x + rand(-5, 5), y: d.y - rand(9, 14),
          vx: rand(-3, 3), vy: rand(-6, -2.5), age: 0, life: rand(1.2, 2.0),
          color: Math.random() < 0.5 ? decorInk.E : decorInk.L,
        });
      }
    }

    if (d.id === 'glow_mushroom') {
      d.sparkT -= dt;
      if (d.sparkT <= 0) {
        d.sparkT = rand(0.85, 1.65);
        decorState.particles.push({
          kind: 'glow', x: d.x + rand(-7, 7), y: d.y - rand(6, 12),
          vx: rand(-2, 2), vy: rand(-6, -3), age: 0, life: rand(1.0, 1.7),
          color: Math.random() < 0.5 ? decorInk.M : decorInk.A,
        });
      }
    }

    if (d.id === 'aurora_prism') {
      d.sparkT -= dt;
      if (d.sparkT <= 0) {
        d.sparkT = rand(0.95, 1.8);
        const cols = [decorInk.X, decorInk.M, decorInk.B];
        decorState.particles.push({
          kind: 'glow', x: d.x + rand(-5, 5), y: d.y - rand(10, 18),
          vx: rand(-2.5, 2.5), vy: rand(-7, -3.5), age: 0, life: rand(0.9, 1.5),
          color: cols[Math.floor(Math.random() * cols.length)],
        });
      }
    }

    if (d.id === 'seesaw') {
      const p0 = d.slots[0]?.decorRef?.phase === 'use' ? d.slots[0] : null;
      const p1 = d.slots[1]?.decorRef?.phase === 'use' ? d.slots[1] : null;
      let targetTilt = 0;
      if (p0 && p1) targetTilt = Math.sin(time * 3.6 + d.uid) * 1.0;
      else if (p0) targetTilt = -0.85;
      else if (p1) targetTilt = 0.85;
      d.tilt += (targetTilt - d.tilt) * Math.min(1, dt * 7);
    }

    for (let si = 0; si < d.slots.length; si++) {
      const p = d.slots[si];
      if (!p) continue;
      if (!p.on || p.vis < 0.3 || dragPet === p || p.decorRef?.decor !== d) {
        d.slots[si] = null;
        if (p.decorRef?.decor === d) p.decorRef = null;
        continue;
      }
      const ref = p.decorRef;
      const pt = decorSlotPos(d, si);

      if (ref.phase === 'walk') {
        const dist = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (dist < 4.5 || !p.target) {
          p.x = pt.x; p.y = pt.y; p.target = null;
          ref.phase = 'use';
          ref.age = 0;
          if (d.id === 'box') { d.wiggleT = 0.5; playDecorSfx('place', d.x); }
          if (d.id === 'tub') { d.rippleT = 0.6; playDecorSfx('splash', d.x); }
          if (d.id === 'trampoline') { d.dip = 1; playDecorSfx('boing', d.x); }
        }
        continue;
      }

      ref.age += dt;
      ref.timer -= dt;
      p.target = null;
      p.x = pt.x; p.y = pt.y;
      if (d.id === 'scratch' || d.id === 'pinwheel') p.facing = -1;
      else if (d.id === 'bowl' || d.id === 'hearth' || d.id === 'gramophone' || d.id === 'picnic' || d.def.glow) {
        p.facing = p.x < d.x ? 1 : -1;
      } else if (d.id === 'seesaw') {
        p.facing = si === 0 ? 1 : -1;
      }

      if (d.id === 'cushion' || d.id === 'tent' || d.id === 'tub' || d.id === 'hearth' ||
          d.id === 'stone_lantern' || d.id === 'glow_mushroom' || d.id === 'lotus_lamp' ||
          d.id === 'moon_lamp' || d.id === 'mini_lamp_post' || d.id === 'fairy_lights') {
        p.state = 'sit';
        if ((d.id === 'cushion' || d.id === 'hearth' || d.id === 'moon_lamp' || d.id === 'mini_lamp_post') && Math.random() < dt * 0.55) {
          decorState.particles.push({
            kind: 'zzz', x: p.x + 5, y: p.y - 10,
            vx: 2, vy: -5, age: 0, life: 1.2, color: decorInk.W,
          });
        }
      } else if (d.id === 'firefly_jar' || d.id === 'pumpkin_lamp' || d.id === 'red_lantern' || d.id === 'snow_globe' || d.id === 'aurora_prism') {
        const curious = (ref.age % 3.2) < 1.3;
        p.state = curious ? 'react' : 'idle';
        if (d.id === 'red_lantern' && curious && Math.random() < dt * 0.9) d.swayBoost = Math.max(d.swayBoost, 1.0);
        if (d.id === 'pumpkin_lamp' && curious && Math.random() < dt * 0.6) d.swayBoost = Math.max(d.swayBoost, 0.9);
      } else if (d.id === 'mini_carousel') {
        p.state = d.playing ? 'idle' : 'sit';
      } else if (d.id === 'box') {
        p.state = 'sit';
        if (Math.random() < dt * 0.5) {
          d.wiggleT = 0.35;
          p.facing = Math.random() < 0.5 ? 1 : -1;
        }
      } else if (d.id === 'trampoline') {
        p.state = 'idle';
        const cycle = (ref.age * 2.4) % 1;
        if (cycle < 0.1 && (ref.lastBounce || 0) !== Math.floor(ref.age * 2.4)) {
          ref.lastBounce = Math.floor(ref.age * 2.4);
          d.dip = 1;
          playDecorSfx('boing', d.x);
          decorState.particles.push({
            kind: 'spark', x: d.x + rand(-5, 5), y: d.y - 12,
            vx: rand(-10, 10), vy: rand(-14, -6), age: 0, life: 0.45, color: decorInk.y,
          });
        }
      } else if (d.id === 'scratch') {
        p.state = 'react';
        d.ballSwing = Math.max(d.ballSwing, 0.55);
        if (Math.random() < dt * 2.4) {
          decorState.particles.push({
            kind: 'spark', x: d.x + 3, y: d.y - rand(5, 11),
            vx: rand(4, 11), vy: rand(-7, -2), age: 0, life: 0.35, color: decorInk.c,
          });
        }
      } else if (d.id === 'pinwheel') {
        p.state = 'idle';
        if (Math.random() < dt * 0.55) {
          d.spinBoost = Math.min(12, d.spinBoost + 7);
          p.joyT = Math.max(p.joyT || 0, 0.45);
        }
      } else if (d.id === 'bowl') {
        /* 节奏感干饭动画：低头前倾咬食 + 咀嚼起伏 + 飞出饼干碎屑 + 轻快咔嚓声 */
        const eatCycle = ref.age % 1.35;
        const biting = eatCycle < 0.85;
        p.state = biting ? 'react' : 'idle';
        if (biting && (!p.munchT || p.munchT < 0.04)) p.munchT = 0.36;
        ref.crumbTick = (ref.crumbTick || 0) + dt;
        if (biting && ref.crumbTick >= 0.42) {
          ref.crumbTick = 0;
          playDecorSfx('munch', d.x);
          for (let ci = 0; ci < 3; ci++) {
            decorState.particles.push({
              kind: 'spark',
              x: d.x + (p.facing > 0 ? -2 : 2) + rand(-2, 2),
              y: d.y - 5,
              vx: rand(-10, 10),
              vy: rand(-15, -7),
              age: 0,
              life: rand(0.32, 0.55),
              color: ci === 0 ? decorInk.y : decorInk.h,
            });
          }
        }
        ref.munchTick += dt;
        if (ref.munchTick >= 2.5) {
          ref.munchTick = 0;
          if (d.food > 0) {
            d.food = Math.max(0, d.food - 1);
            saveSceneDecors();
            spawnPetHearts(p.x, p.y - 12, 2);
            if (d.food === 0) ref.timer = 0.25;
          }
        }
      } else if (d.id === 'seesaw' || d.id === 'picnic') {
        p.state = 'sit';
      } else if (d.id === 'gramophone') {
        p.state = d.playing ? 'idle' : 'sit';
      }

      ref.heartTick -= dt;
      if (ref.heartTick <= 0) {
        ref.heartTick = rand(3.2, 5.6);
        if (d.id !== 'cushion') spawnPetHearts(p.x, p.y - 12, 1);
      }

      if (ref.timer <= 0) {
        releasePetDecor(p);
        p.timer = rand(1.5, 3.2);
      }
    }
  }
}

function petDecorPose(p) {
  const ref = p?.decorRef;
  if (!ref || ref.phase !== 'use') return null;
  const d = ref.decor;
  if (!d) return null;
  if (d.id === 'box') {
    /* 宠物稳稳坐在纸箱中间，探头起伏清晰露出脑袋和耳朵 */
    const peek = Math.sin(time * 2.3 + d.uid) > 0.1 ? -1 : 0;
    const wig = d.wiggleT > 0 ? Math.round(Math.sin(d.wiggleT * 38)) : 0;
    return { x: d.x + wig, y: d.y - 2 + peek, shadow: false };
  }
  if (d.id === 'tub') {
    /* 宠物下半身浸入温泉水面以下，头部稳露在木桶前缘之上 */
    return { x: d.x, y: d.y - 2, shadow: false };
  }
  if (d.id === 'tent') {
    const alone = !d.slots[1] && ref.slot === 0;
    const tx = alone ? d.x : (d.x + (ref.slot === 0 ? -2 : 2));
    return { x: tx, y: d.y, shadow: false };
  }
  if (d.id === 'bowl') {
    /* 干饭时有节奏地向前低头凑进碗里咀嚼，再抬头咽下 */
    const eatCycle = ref.age % 1.35;
    if (eatCycle < 0.85) {
      const chew = Math.sin(eatCycle * 22) > 0 ? 1 : 0;
      return { x: p.x + p.facing * 2, y: p.y + 1 + chew, shadow: true };
    }
    return { x: p.x, y: p.y, shadow: true };
  }
  if (d.id === 'cushion') {
    const sq = Math.sin(time * 2.5 + d.uid) > 0 ? 1 : 0;
    return { x: d.x, y: d.y - 3 + sq, shadow: false };
  }
  if (d.id === 'trampoline') {
    const phase = (ref.age * 2.4) % 1;
    const jump = Math.round(Math.sin(phase * Math.PI) * 10.5);
    const dip = jump === 0 ? 1 : 0;
    return { x: d.x, y: d.y - 5 + dip - jump, shadow: false };
  }
  if (d.id === 'seesaw') {
    const side = ref.slot === 0 ? -1 : 1;
    const dy = Math.round(side * d.tilt * 3.5);
    return { x: d.x + side * 10, y: d.y - 5 + dy, shadow: false };
  }
  if ((d.id === 'gramophone' || d.id === 'mini_carousel') && d.playing) {
    const sway = Math.round(Math.sin(time * 5.2 + ref.slot * 2) * 1.3);
    const hop = Math.abs(Math.sin(time * 5.2)) > 0.72 ? -1 : 0;
    return { x: p.x + sway, y: p.y + hop, shadow: true };
  }
  return null;
}

function petDecorSleepFrame(p) {
  const ref = p?.decorRef;
  if (!ref || ref.phase !== 'use') return false;
  const id = ref.decor?.id;
  return id === 'cushion' || id === 'tub' || id === 'hearth' || id === 'moon_lamp' || id === 'mini_lamp_post';
}

/* 在离屏 44×36 画布上绘制手绘像素精灵，并按当前场景昼夜/阴雨色调自然融合，再贴到主画布 */
function paintDecorRaw(g, d, part, t, cx, by) {
  const S = ensureDecorSprites();
  const showBack = part === 'all' || part === 'back';
  const showFront = part === 'all' || part === 'front';
  const blit = (img, x, y) => g.drawImage(img, Math.round(x - (img.width >> 1)), Math.round(y - img.height));

  switch (d.id) {
    case 'box': {
      const wig = d.wiggleT > 0 ? Math.round(Math.sin(d.wiggleT * 38)) : 0;
      if (showBack) blit(S.boxBack, cx + wig, by);
      if (showFront) blit(S.boxFront, cx + wig, by);
      break;
    }
    case 'cushion': {
      if (!showBack) break;
      const occ = d.slots[0]?.decorRef?.phase === 'use';
      const sq = occ && Math.sin(t * 2.5 + d.uid) > 0;
      blit(sq ? S.cushionSquish : S.cushionIdle, cx, by);
      break;
    }
    case 'tent': {
      const lit = (state?.dn?.lit || 0) > 0.2 || (scene?.night || 0) > 0.25;
      if (showBack) blit(lit ? S.tentBackLit : S.tentBackDay, cx, by);
      if (showFront) blit(S.tentFront, cx, by);
      break;
    }
    case 'trampoline': {
      if (!showBack) break;
      blit(d.dip > 0.2 ? S.trampDip : S.trampIdle, cx, by);
      break;
    }
    case 'seesaw': {
      if (!showBack) break;
      // 精致橡木支架 + 黄铜中轴 + 倾斜带软座垫木板
      rect(g, cx - 4, by - 2, 8, 2, decorInk.o);
      rect(g, cx - 3, by - 4, 6, 3, decorInk.o);
      rect(g, cx - 2, by - 5, 4, 3, decorInk.o);
      rect(g, cx - 2, by - 3, 4, 2, decorInk.b);
      rect(g, cx - 1, by - 4, 2, 2, decorInk.m);
      for (let i = -13; i <= 13; i++) {
        const yy = by - 5 + Math.round((i / 3.7) * d.tilt);
        rect(g, cx + i, yy - 1, 1, 3, decorInk.o);
        const col = Math.abs(i) >= 8 && Math.abs(i) <= 12 ? (i % 2 === 0 ? decorInk.p : decorInk.r)
          : (i % 4 === 0 ? decorInk.h : decorInk.m);
        px(g, cx + i, yy, col);
      }
      // 中心黄铜销钉 + 两侧小扶手
      px(g, cx, by - 5, decorInk.y);
      const yL = by - 5 + Math.round((-8 / 3.7) * d.tilt);
      const yR = by - 5 + Math.round((8 / 3.7) * d.tilt);
      rect(g, cx - 8, yL - 3, 1, 2, decorInk.o); px(g, cx - 7, yL - 3, decorInk.o);
      rect(g, cx + 8, yR - 3, 1, 2, decorInk.o); px(g, cx + 7, yR - 3, decorInk.o);
      break;
    }
    case 'scratch': {
      if (!showBack) break;
      blit(S.scratchPost, cx, by);
      // 顶台左侧柔和摆动的毛线小吊球
      const swing = Math.round(Math.sin(d.ballPhase) * (1.1 + d.ballSwing * 2.2));
      const bx = cx - 6 + swing;
      rect(g, cx - 6, by - 16, 1, 4, decorInk.k);
      rect(g, bx - 1, by - 13, 3, 3, decorInk.o);
      px(g, bx, by - 12, decorInk.p);
      px(g, bx, by - 11, decorInk.r);
      break;
    }
    case 'pinwheel': {
      if (!showBack) break;
      // 底部草簇 + 木插杆
      rect(g, cx - 3, by - 2, 6, 2, decorInk.o);
      rect(g, cx - 2, by - 1, 4, 1, decorInk.v);
      px(g, cx - 1, by - 2, decorInk.V); px(g, cx + 1, by - 2, decorInk.v);
      rect(g, cx - 1, by - 14, 3, 13, decorInk.o);
      rect(g, cx, by - 13, 1, 11, decorInk.m);
      px(g, cx, by - 12, decorInk.h);
      // 四片柔和折纸风车叶（主色+高光双层）
      const bladeCols = [
        [decorInk.r, decorInk.p],
        [decorInk.G, decorInk.y],
        [decorInk.u, decorInk.U],
        [decorInk.v, decorInk.V],
      ];
      const hy = by - 15;
      for (let k = 0; k < 4; k++) {
        const a = d.spin + k * (Math.PI * 0.5);
        const mx = cx + Math.round(Math.cos(a) * 3.5);
        const my = hy + Math.round(Math.sin(a) * 3.5);
        const tx = cx + Math.round(Math.cos(a + 0.42) * 5.2);
        const ty = hy + Math.round(Math.sin(a + 0.42) * 5.2);
        rect(g, mx - 2, my - 2, 4, 4, decorInk.o);
        rect(g, mx - 1, my - 1, 2, 2, bladeCols[k][0]);
        px(g, tx, ty, decorInk.o);
        px(g, mx, my, bladeCols[k][1]);
      }
      rect(g, cx - 1, hy - 1, 3, 3, decorInk.o);
      px(g, cx, hy, decorInk.Y);
      break;
    }
    case 'bowl': {
      if (!showBack) break;
      const img = d.food >= 4 ? S.bowlFull : d.food >= 1 ? S.bowlHalf : S.bowlEmpty;
      blit(img, cx, by);
      break;
    }
    case 'tub': {
      if (showBack) blit(S.tubBack, cx, by);
      if (showFront) {
        blit(S.tubFront, cx, by);
        // 动态轻柔水波高光
        const rx = cx - 4 + (Math.floor(t * 3.5) % 5);
        rect(g, rx, by - 7, 3, 1, d.rippleT > 0 ? decorInk.W : decorInk.U);
      }
      break;
    }
    case 'picnic': {
      if (!showBack) break;
      blit(S.picnicMat, cx, by);
      break;
    }
    case 'gramophone': {
      if (!showBack) break;
      const pulse = d.playing && Math.floor(t * 4.5) % 2;
      blit(pulse ? S.gramPulse : S.gramIdle, cx, by);
      break;
    }
    case 'hearth': {
      if (!showBack) break;
      const fi = Math.floor(t * (d.stokeT > 0 ? 11 : 6.5) + d.uid) % 3;
      const img = fi === 0 ? S.hearthF0 : fi === 1 ? S.hearthF1 : S.hearthF2;
      blit(img, cx, by);
      break;
    }
    case 'stone_lantern': {
      if (!showBack) break;
      blit(S.stoneLantern, cx, by);
      break;
    }
    case 'fairy_lights': {
      if (showBack) blit(S.fairyArchBack, cx, by);
      if (showFront) blit(S.fairyArchFront, cx, by);
      break;
    }
    case 'pumpkin_lamp': {
      if (!showBack) break;
      const bob = d.swayBoost > 0.15 ? Math.round(Math.sin(t * 16 + d.uid)) : 0;
      blit(S.pumpkinLamp, cx + (bob ? 0 : 0), by - Math.abs(bob));
      break;
    }
    case 'firefly_jar': {
      if (!showBack) break;
      const wig = d.wiggleT > 0 ? Math.round(Math.sin(d.wiggleT * 36)) : 0;
      blit(S.fireflyJar, cx + wig, by);
      break;
    }
    case 'glow_mushroom': {
      if (!showBack) break;
      blit(S.glowMushroom, cx, by);
      break;
    }
    case 'lotus_lamp': {
      if (!showBack) break;
      blit(S.lotusLamp, cx, by);
      const rx = cx - 4 + (Math.floor(t * 2.5) % 6);
      rect(g, rx, by - 6, 3, 1, d.rippleT > 0 ? decorInk.W : decorInk.U);
      break;
    }
    case 'moon_lamp': {
      if (!showBack) break;
      blit(S.moonLampStand, cx, by);
      break;
    }
    case 'snow_globe': {
      if (!showBack) break;
      const wig = d.wiggleT > 0 ? Math.round(Math.sin(d.wiggleT * 34)) : 0;
      blit(S.snowGlobe, cx + wig, by);
      break;
    }
    case 'aurora_prism': {
      if (!showBack) break;
      blit(S.auroraPrism, cx, by);
      break;
    }
    case 'red_lantern': {
      if (!showBack) break;
      blit(S.redLanternPost, cx, by);
      // 随风或点击轻晃的精致丝绸宫灯（带深紫描边、金帽、棱纹与流苏）
      const windA = 0.7 + (fx?.windI || 0) * 1.1 + d.swayBoost * 1.4;
      const sway = Math.round(Math.sin(t * 2.4 + d.uid) * windA);
      const lx = cx + 4 + sway;
      const ly = by - 17;
      px(g, cx + 4, ly - 1, decorInk.o);
      px(g, lx, ly, decorInk.G);
      // 上金帽
      rect(g, lx - 2, ly + 1, 5, 1, decorInk.o);
      rect(g, lx - 1, ly + 1, 3, 1, decorInk.y);
      // 饱满灯笼身（外描边 + 深红/绯红丝绸分瓣）
      rect(g, lx - 3, ly + 2, 7, 6, decorInk.o);
      rect(g, lx - 4, ly + 3, 9, 4, decorInk.o);
      rect(g, lx - 3, ly + 3, 7, 4, decorInk.R);
      rect(g, lx - 2, ly + 2, 5, 6, decorInk.r);
      rect(g, lx - 2, ly + 3, 5, 4, decorInk.P);
      // 垂直灯骨细节
      rect(g, lx - 1, ly + 3, 1, 4, decorInk.r);
      rect(g, lx + 1, ly + 3, 1, 4, decorInk.r);
      // 下金帽 + 轻摆红金流苏
      rect(g, lx - 2, ly + 8, 5, 1, decorInk.o);
      rect(g, lx - 1, ly + 8, 3, 1, decorInk.G);
      const tSway = Math.round(Math.sin(t * 2.4 - 0.7 + d.uid) * windA);
      px(g, lx, ly + 9, decorInk.y);
      rect(g, lx + tSway, ly + 10, 1, 2, decorInk.r);
      px(g, lx + tSway, ly + 12, decorInk.R);
      break;
    }
    case 'mini_lamp_post': {
      if (!showBack) break;
      blit(S.miniLampPost, cx, by);
      break;
    }
    case 'mini_carousel': {
      if (!showBack) break;
      blit(S.carouselBase, cx, by);
      // 三匹绕中心金柱公转并上下起伏的复古涂漆像素小木马
      const horses = [
        { phase: 0, body: decorInk.W, mane: decorInk.p, saddle: decorInk.r },
        { phase: TAU / 3, body: decorInk.C, mane: decorInk.N, saddle: decorInk.y },
        { phase: (TAU * 2) / 3, body: decorInk.Y, mane: decorInk.F, saddle: decorInk.d },
      ];
      const angBase = d.playing ? d.spin : 0.4;
      const ordered = horses.map(h => {
        const a = angBase + h.phase;
        return { ...h, a, depth: Math.sin(a), ox: Math.cos(a) * 7.2 };
      }).sort((a, b) => a.depth - b.depth);
      for (const h of ordered) {
        const hx = Math.round(cx + h.ox);
        const bob = Math.round(Math.sin(h.a * 2 + t * (d.playing ? 2.4 : 0)) * 1.4);
        const hy = by - 10 + bob;
        // 细金杆
        rect(g, hx, by - 16, 1, 10, decorInk.G);
        // 像素小马剪影（描边+马身+鞍座+小马头+马腿）
        const dir = h.depth >= 0 ? 1 : -1;
        rect(g, hx - 2, hy - 2, 5, 3, decorInk.o);
        rect(g, hx - 1, hy - 1, 3, 2, h.body);
        px(g, hx, hy - 1, h.saddle);
        rect(g, hx + dir * 2, hy - 4, 2, 3, decorInk.o);
        px(g, hx + dir * 2, hy - 3, h.body);
        px(g, hx + dir * 2, hy - 2, h.body);
        px(g, hx + dir, hy - 2, h.mane);
        px(g, hx - 1, hy + 1, decorInk.o);
        px(g, hx + 1, hy + 1, decorInk.o);
      }
      break;
    }
  }
}

/* 自发光像素叠层：在昼夜压暗之后叠加，让灯芯、萤火虫、水晶棱面与星灯在深夜依然清澈璀璨 */
function paintDecorEmissive(g, d, part, t, cx, by) {
  const showBack = part === 'all' || part === 'back';
  const showFront = part === 'all' || part === 'front';

  switch (d.id) {
    case 'hearth': {
      if (!showBack) break;
      const flicker = Math.floor(t * (d.stokeT > 0 ? 12 : 7) + d.uid) % 2;
      rect(g, cx - 2, by - 10, 4, 2, decorInk.Y);
      rect(g, cx - 1, by - 11 + flicker, 2, 2, decorInk.H);
      break;
    }
    case 'stone_lantern': {
      if (!showBack) break;
      const flk = Math.sin(t * 11 + d.uid) > 0 ? 1 : 0;
      rect(g, cx - 2, by - 15, 4, 4, decorInk.F);
      rect(g, cx - 1, by - 15 + flk, 2, 3, decorInk.Y);
      px(g, cx, by - 14, decorInk.H);
      if (d.burstT > 0) rect(g, cx - 1, by - 14, 2, 2, decorInk.H);
      break;
    }
    case 'fairy_lights': {
      if (!showFront) break;
      const bulbs = [[-9, -16], [-4, -15], [0, -14], [4, -15], [8, -16]];
      bulbs.forEach(([bx, byOff], idx) => {
        const wave = d.burstT > 0
          ? Math.sin((2.2 - d.burstT) * 9 - idx * 0.9) > -0.2
          : Math.sin(t * 3.2 + idx * 1.4 + d.uid) > -0.25;
        px(g, cx + bx, by + byOff, wave ? decorInk.H : decorInk.Y);
        if (wave) px(g, cx + bx, by + byOff - 1, decorInk.Y);
      });
      break;
    }
    case 'pumpkin_lamp': {
      if (!showBack) break;
      const bob = d.swayBoost > 0.15 ? Math.round(Math.sin(t * 16 + d.uid)) : 0;
      const py = by - Math.abs(bob);
      const bright = Math.sin(t * 9 + d.uid) > -0.3 || d.burstT > 0;
      // 雕刻暖眼与笑嘴
      rect(g, cx + 1, py - 11, 2, 2, decorInk.F);
      rect(g, cx + 4, py - 11, 2, 2, decorInk.F);
      px(g, cx + 1, py - 10, bright ? decorInk.H : decorInk.Y);
      px(g, cx + 4, py - 10, bright ? decorInk.H : decorInk.Y);
      rect(g, cx + 1, py - 8, 5, 1, decorInk.F);
      rect(g, cx + 2, py - 8, 3, 1, bright ? decorInk.H : decorInk.Y);
      break;
    }
    case 'firefly_jar': {
      if (!showBack) break;
      const wig = d.wiggleT > 0 ? Math.round(Math.sin(d.wiggleT * 36)) : 0;
      // 玻璃罐内 4 只灵动游走的荧光绿萤火虫
      for (let i = 0; i < 4; i++) {
        const fxP = Math.round(Math.sin(t * (1.7 + i * 0.45) + i * 2.1 + d.uid) * 3.4);
        const fyP = Math.round(Math.cos(t * (2.1 + i * 0.35) + i * 1.7 + d.uid) * 2.6);
        const blink = Math.sin(t * (4.2 + i) + i * 2.3) > -0.35 || d.burstT > 0;
        px(g, cx + wig + fxP, by - 9 + fyP, blink ? decorInk.E : decorInk.L);
      }
      // 玻璃高光微反光
      px(g, cx + wig - 6, by - 12, decorInk.C);
      break;
    }
    case 'glow_mushroom': {
      if (!showBack) break;
      const pulse = Math.sin(t * 2.4 + d.uid) > 0 || d.burstT > 0;
      const cSpot = pulse ? decorInk.H : decorInk.M;
      // 大菇伞盖荧光点 & 发光菌褶
      px(g, cx - 5, by - 16, cSpot);
      px(g, cx - 7, by - 14, decorInk.M);
      px(g, cx - 3, by - 14, cSpot);
      px(g, cx - 1, by - 13, decorInk.M);
      rect(g, cx - 6, by - 11, 7, 1, pulse ? decorInk.H : decorInk.M);
      // 右侧中菇发光点与菌褶
      px(g, cx + 4, by - 11, cSpot);
      px(g, cx + 6, by - 9, decorInk.M);
      rect(g, cx + 3, by - 8, 4, 1, decorInk.M);
      // 左前小菇芽
      px(g, cx - 6, by - 5, cSpot);
      rect(g, cx - 7, by - 4, 2, 1, decorInk.M);
      break;
    }
    case 'lotus_lamp': {
      if (!showBack) break;
      const flk = Math.sin(t * 8 + d.uid) > 0 ? 1 : 0;
      // 内层透光粉瓣 + 金色祈福烛芯
      px(g, cx - 2, by - 12, decorInk.B);
      px(g, cx + 1, by - 12, decorInk.B);
      rect(g, cx - 2, by - 11, 4, 1, decorInk.B);
      rect(g, cx - 1, by - 13 + flk, 2, 2, decorInk.Y);
      px(g, cx, by - 12, decorInk.H);
      break;
    }
    case 'moon_lamp': {
      if (!showBack) break;
      // 悬浮在黄铜弯架内、轻盈上下浮动的清晰弯弯月牙（☾）+ 悬垂小星星
      const floatY = Math.round(Math.sin(t * 2.2 + d.uid) * 1.1);
      const my = by - 14 + floatY;
      const mx = cx - 2;
      const moonRows = [
        '...ooo..',
        '..oCCoo.',
        '.oCCHo..',
        'oNCCHo..',
        'oNCCo...',
        'oNCCHo..',
        '.oCCHoo.',
        '..oCCCo.',
        '...ooo..',
      ];
      for (let ry = 0; ry < moonRows.length; ry++) {
        const row = moonRows[ry];
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx];
          if (ch !== '.' && decorInk[ch]) px(g, mx - 4 + rx, my - 4 + ry, decorInk[ch]);
        }
      }
      // 弯月怀抱里的闪烁暖金小星
      const starCol = Math.sin(t * 5.2 + d.uid) > 0 || d.burstT > 0 ? decorInk.H : decorInk.Y;
      px(g, mx + 2, my - 1, starCol);
      px(g, mx + 1, my, decorInk.y);
      px(g, mx + 2, my, starCol);
      px(g, mx + 3, my, decorInk.y);
      px(g, mx + 2, my + 1, decorInk.y);
      break;
    }
    case 'snow_globe': {
      if (!showBack) break;
      const wig = d.wiggleT > 0 ? Math.round(Math.sin(d.wiggleT * 34)) : 0;
      // 球内小屋暖黄小窗
      rect(g, cx + wig + 3, by - 13, 2, 1, decorInk.H);
      px(g, cx + wig + 4, by - 13, decorInk.Y);
      // 球内飘落的动态像素雪花（点击摇晃时加密飞舞！）
      const flakeCount = d.burstT > 0 ? 9 : 4;
      const speed = d.burstT > 0 ? 4.8 : 1.7;
      for (let i = 0; i < flakeCount; i++) {
        const sx = Math.round(Math.sin(t * speed * 0.7 + i * 2.3 + d.uid) * 4.2);
        const sy = Math.round((((t * speed * 2.2 + i * 3.1) % 8.5) - 4.2));
        if (sx * sx + sy * sy <= 23) {
          px(g, cx + wig + sx, by - 14 + sy, i % 2 ? decorInk.H : decorInk.C);
        }
      }
      // 玻璃球高光弧
      px(g, cx + wig - 6, by - 17, decorInk.H);
      break;
    }
    case 'aurora_prism': {
      if (!showBack) break;
      const cyc = (t * 0.75 + d.uid) % 3;
      const c1 = cyc < 1 ? decorInk.X : cyc < 2 ? decorInk.M : decorInk.B;
      const c2 = cyc < 1 ? decorInk.M : cyc < 2 ? decorInk.B : decorInk.X;
      // 中央主棱柱流光棱脊
      px(g, cx, by - 20, decorInk.H);
      rect(g, cx, by - 18, 1, 5, c1);
      rect(g, cx + 1, by - 16, 1, 4, decorInk.H);
      rect(g, cx - 1, by - 12, 1, 4, c2);
      // 左右辅晶棱光
      px(g, cx - 7, by - 12, c2);
      px(g, cx - 6, by - 10, decorInk.H);
      px(g, cx + 6, by - 14, c1);
      px(g, cx + 5, by - 11, c2);
      break;
    }
    case 'red_lantern': {
      if (!showBack) break;
      const windA = 0.7 + (fx?.windI || 0) * 1.1 + d.swayBoost * 1.4;
      const sway = Math.round(Math.sin(t * 2.4 + d.uid) * windA);
      const lx = cx + 4 + sway;
      const ly = by - 17;
      // 灯笼腹芯透出的暖红金光
      rect(g, lx - 1, ly + 4, 3, 2, decorInk.F);
      px(g, lx, ly + 4, decorInk.H);
      px(g, lx, ly + 5, decorInk.Y);
      break;
    }
    case 'mini_lamp_post': {
      if (!showBack) break;
      // 六角灯罩内炽亮钨丝核心
      rect(g, cx - 2, by - 21, 4, 3, decorInk.Y);
      rect(g, cx - 1, by - 21, 2, 2, decorInk.H);
      // 夜晚绕路灯盘旋的小飞蛾光点
      if ((state?.dn?.dark || scene?.night || 0) > 0.25) {
        const m1x = Math.round(Math.cos(t * 3.1 + d.uid) * 5.2);
        const m1y = Math.round(Math.sin(t * 4.3 + d.uid) * 2.2);
        px(g, cx + m1x, by - 20 + m1y, decorInk.Y);
      }
      break;
    }
    case 'mini_carousel': {
      if (!showBack) break;
      // 顶篷花边一圈交替闪烁的暖金彩灯
      const xs = [-11, -7, -3, 1, 5, 9];
      xs.forEach((bx, idx) => {
        const on = !d.playing || ((Math.floor(t * 4.5) + idx) % 2 === 0);
        px(g, cx + bx, by - 17, on ? decorInk.H : decorInk.F);
      });
      px(g, cx, by - 25, decorInk.H);
      break;
    }
  }
}

function drawDecorItem(g, d, part = 'all', t = 0, rawMode = false) {
  const cx = Math.round(d.x);
  const by = Math.round(d.y);
  const popScale = d.pop > 0 ? (1 + Math.sin(d.pop * Math.PI) * 0.16) : 1;

  // 1) 在贴地层画与宠物一致的正片叠底柔和接地影（仅在 back/all 层画一次，不在 3D 图集贴图里画）
  if (!rawMode && (part === 'all' || part === 'back') && d.id !== 'picnic') {
    const sw = Math.max(10, d.def.w - 2);
    if (typeof groundShadow === 'function') groundShadow(cx, by + 1, sw, g);
  }

  // 2) 画到 44×36 离屏画布并融合场景当前昼夜/雨雾氛围（非自发光部位随夜色柔暗）
  const ox = 22, oy = 32;
  decorBufCtx.clearRect(0, 0, 44, 36);
  paintDecorRaw(decorBufCtx, d, part, t, ox, oy);

  if (!rawMode) {
    const dn = state?.dn;
    const rain = fx?.rainI || 0;
    const dark = dn ? dn.dark : (scene?.night || 0);
    const dusk = dn ? (dn.dusk || 0) : 0;
    // 发光摆件本体减轻压暗，同时在压暗后叠加纯净自发光像素层，明暗层次与场景完美融合
    const selfLit = !!d.def.glow || (d.id === 'tent' && ((dn?.lit || 0) > 0.2 || (scene?.night || 0) > 0.25));
    const shadeAlpha = clamp((dark * (selfLit ? 0.24 : 0.42)) + (rain * 0.12), 0, 0.50);
    if (shadeAlpha > 0.02) {
      decorBufCtx.save();
      decorBufCtx.globalCompositeOperation = 'source-atop';
      decorBufCtx.fillStyle = `rgba(26, 36, 62, ${shadeAlpha.toFixed(3)})`;
      decorBufCtx.fillRect(0, 0, 44, 36);
      decorBufCtx.restore();
    }
    if (dusk > 0.06) {
      decorBufCtx.save();
      decorBufCtx.globalCompositeOperation = 'source-atop';
      decorBufCtx.fillStyle = `rgba(218, 122, 74, ${(dusk * 0.22).toFixed(3)})`;
      decorBufCtx.fillRect(0, 0, 44, 36);
      decorBufCtx.restore();
    }
  }

  // 3) 叠加不被夜色压暗的发光像素核心（灯芯、萤火虫、水晶棱光、雪球飘雪、串灯珠等）
  paintDecorEmissive(decorBufCtx, d, part, t, ox, oy);

  g.save();
  if (popScale !== 1) {
    g.translate(cx, by);
    g.scale(popScale, popScale);
    g.translate(-cx, -by);
  }
  g.drawImage(decorBuf, cx - ox, by - oy);
  g.restore();
}

function drawDecorParticles(g) {
  for (const pt of decorState.particles) {
    const a = clamp(1 - pt.age / pt.life, 0, 1);
    const x = Math.round(pt.x), y = Math.round(pt.y);
    g.save();
    g.globalAlpha = pt.kind === 'steam' ? a * 0.55 : a;
    if (pt.kind === 'zzz') {
      rect(g, x - 1, y - 1, 5, 5, decorInk.o);
      rect(g, x, y, 3, 1, decorInk.W);
      px(g, x + 1, y + 1, decorInk.W);
      rect(g, x, y + 2, 3, 1, decorInk.W);
    } else if (pt.kind === 'note') {
      rect(g, x, y, 1, 3, pt.color);
      rect(g, x + 1, y, 2, 1, pt.color);
      px(g, x - 1, y + 2, pt.color);
    } else if (pt.kind === 'steam') {
      rect(g, x, y, 2, 2, pt.color);
    } else if (pt.kind === 'firefly' || pt.kind === 'glow') {
      g.globalAlpha = a * 0.32;
      rect(g, x - 1, y - 1, 3, 3, pt.color);
      g.globalAlpha = a;
      px(g, x, y, pt.color);
    } else {
      px(g, x, y, pt.color);
    }
    g.restore();
  }
}

/* 统一计算 14 种发光摆件（暖炉 + 亮灯帐篷 + 12 款全新冷暖色发光摆件）的多色光晕参数 */
function getDecorLightSpecs(d, t, nightK = 0) {
  const burst = 1 + clamp((d.burstT || 0) * 0.16, 0, 0.34);
  const breathe = (spd, amp) => 1 + amp * Math.sin(t * spd + d.uid * 1.7);
  const flicker = 1 + 0.05 * Math.sin(t * 10.5 + d.uid) + 0.03 * Math.sin(t * 23 + d.uid);

  switch (d.id) {
    case 'hearth': {
      const stoke = d.stokeT > 0 ? 1.25 : 1;
      return [{
        x: d.x, y: d.y - 9, r: 28 * flicker * stoke, punchR: 34 * flicker * stoke,
        coreR: 9.5 * flicker * stoke, str: (0.30 + nightK * 0.50) * stoke, punchP: 0.92,
        core: '255,248,212', inner: '255,224,148', mid: '255,184,92', outer: '224,102,42',
      }];
    }
    case 'tent': {
      if (nightK < 0.12) return [];
      return [{
        x: d.x, y: d.y - 6, r: 20, punchR: 24, coreR: 0,
        str: nightK * 0.42, punchP: clamp(nightK * 0.72, 0, 0.72),
        core: '255,240,192', inner: '255,218,136', mid: '248,168,78', outer: '224,108,44',
      }];
    }
    case 'stone_lantern':
      return [{
        x: d.x, y: d.y - 13, r: 26 * flicker * burst, punchR: 32 * flicker * burst,
        coreR: 8 * flicker * burst, str: (0.22 + nightK * 0.48) * burst, punchP: 0.86,
        core: '255,246,204', inner: '255,214,132', mid: '246,162,74', outer: '216,104,42',
      }];
    case 'fairy_lights': {
      const p0 = breathe(2.8, 0.06) * burst;
      return [
        {
          x: d.x - 8, y: d.y - 15, r: 17 * p0, punchR: 21 * p0, coreR: 5 * p0,
          str: (0.18 + nightK * 0.36) * burst, punchP: 0.72,
          core: '255,250,222', inner: '255,226,154', mid: '248,182,92', outer: '224,132,54',
        },
        {
          x: d.x, y: d.y - 14, r: 21 * p0, punchR: 26 * p0, coreR: 6 * p0,
          str: (0.20 + nightK * 0.40) * burst, punchP: 0.78,
          core: '255,250,224', inner: '255,228,156', mid: '248,184,96', outer: '224,132,54',
        },
        {
          x: d.x + 8, y: d.y - 15, r: 17 * p0, punchR: 21 * p0, coreR: 5 * p0,
          str: (0.18 + nightK * 0.36) * burst, punchP: 0.72,
          core: '255,250,222', inner: '255,226,154', mid: '248,182,92', outer: '224,132,54',
        },
      ];
    }
    case 'pumpkin_lamp':
      return [{
        x: d.x + 3, y: d.y - 9, r: 25 * flicker * burst, punchR: 31 * flicker * burst,
        coreR: 8.5 * flicker * burst, str: (0.24 + nightK * 0.48) * burst, punchP: 0.85,
        core: '255,240,184', inner: '255,186,88', mid: '240,126,46', outer: '204,76,28',
      }];
    case 'firefly_jar': {
      const p = breathe(2.6, 0.08) * burst;
      return [{
        x: d.x, y: d.y - 9, r: 25 * p, punchR: 31 * p, coreR: 8 * p,
        str: (0.22 + nightK * 0.46) * burst, punchP: 0.82,
        core: '244,255,204', inner: '198,246,120', mid: '132,212,86', outer: '72,152,66',
      }];
    }
    case 'glow_mushroom': {
      const p = breathe(1.8, 0.09) * burst;
      return [{
        x: d.x - 1, y: d.y - 10, r: 26 * p, punchR: 32 * p, coreR: 9 * p,
        str: (0.22 + nightK * 0.48) * burst, punchP: 0.84,
        core: '220,255,248', inner: '116,240,226', mid: '62,196,192', outer: '34,132,146',
      }];
    }
    case 'lotus_lamp': {
      const p = breathe(2.2, 0.06) * burst;
      return [{
        x: d.x, y: d.y - 11, r: 24 * p, punchR: 30 * p, coreR: 7.5 * p,
        str: (0.22 + nightK * 0.46) * burst, punchP: 0.82,
        core: '255,246,216', inner: '255,192,210', mid: '236,132,168', outer: '188,78,126',
      }];
    }
    case 'moon_lamp': {
      const p = breathe(1.9, 0.07) * burst;
      return [{
        x: d.x - 2, y: d.y - 14, r: 27 * p, punchR: 33 * p, coreR: 9 * p,
        str: (0.22 + nightK * 0.48) * burst, punchP: 0.86,
        core: '238,248,255', inner: '170,214,255', mid: '108,162,240', outer: '64,106,196',
      }];
    }
    case 'snow_globe': {
      const p = breathe(2.1, 0.06) * burst;
      return [{
        x: d.x, y: d.y - 14, r: 24 * p, punchR: 30 * p, coreR: 8 * p,
        str: (0.20 + nightK * 0.45) * burst, punchP: 0.80,
        core: '232,246,255', inner: '162,212,252', mid: '102,158,228', outer: '64,108,184',
      }];
    }
    case 'aurora_prism': {
      const p = breathe(2.0, 0.08) * burst;
      // 平滑循环紫晶 -> 极光青 -> 星光粉，呈现真实极光折射光晕
      const ph = (t * 0.55 + d.uid) % 3;
      const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',');
      const cA = [194, 152, 255], cB = [112, 238, 214], cC = [244, 148, 206];
      const oA = [112, 74, 198], oB = [44, 156, 154], oC = [184, 72, 138];
      let innerRgb, outerRgb;
      if (ph < 1) { innerRgb = mix(cA, cB, ph); outerRgb = mix(oA, oB, ph); }
      else if (ph < 2) { innerRgb = mix(cB, cC, ph - 1); outerRgb = mix(oB, oC, ph - 1); }
      else { innerRgb = mix(cC, cA, ph - 2); outerRgb = mix(oC, oA, ph - 2); }
      return [{
        x: d.x, y: d.y - 13, r: 28 * p, punchR: 34 * p, coreR: 9.5 * p,
        str: (0.24 + nightK * 0.50) * burst, punchP: 0.86,
        core: '244,238,255', inner: innerRgb, mid: innerRgb, outer: outerRgb,
      }];
    }
    case 'red_lantern': {
      const windA = 0.7 + (fx?.windI || 0) * 1.1 + d.swayBoost * 1.4;
      const sway = Math.sin(t * 2.4 + d.uid) * windA;
      return [{
        x: d.x + 4 + sway, y: d.y - 13, r: 27 * flicker * burst, punchR: 33 * flicker * burst,
        coreR: 8.5 * flicker * burst, str: (0.24 + nightK * 0.48) * burst, punchP: 0.86,
        core: '255,234,178', inner: '252,144,104', mid: '234,88,76', outer: '182,42,48',
      }];
    }
    case 'mini_lamp_post': {
      const p = breathe(3.2, 0.03) * burst;
      return [
        {
          x: d.x, y: d.y - 20, r: 28 * p, punchR: 35 * p, coreR: 9.5 * p,
          str: (0.24 + nightK * 0.52) * burst, punchP: 0.90,
          core: '255,250,218', inner: '255,218,136', mid: '248,176,84', outer: '216,126,46',
        },
        {
          x: d.x, y: d.y - 2, r: 18 * p, punchR: 22 * p, coreR: 0, sy: 0.48,
          str: (0.08 + nightK * 0.24) * burst, punchP: 0.52,
          core: '255,238,184', inner: '255,204,116', mid: '242,164,74', outer: '210,122,42',
        },
      ];
    }
    case 'mini_carousel': {
      const p = breathe(3.5, 0.05) * burst;
      return [{
        x: d.x, y: d.y - 14, r: 29 * p, punchR: 35 * p, coreR: 10 * p,
        str: (0.24 + nightK * 0.48) * burst, punchP: 0.88,
        core: '255,248,214', inner: '255,212,152', mid: '246,162,138', outer: '210,104,118',
      }];
    }
    default:
      return [];
  }
}

/* 在夜晚暗幕上为全部发光小摆件挖出由中心向四周平滑衰减的照明光圈 */
function punchDecorLights(lg, t, darkK = 1) {
  for (const d of decorState.items) {
    const specs = getDecorLightSpecs(d, t, darkK);
    for (const s of specs) {
      const power = s.punchP;
      if (power < 0.05) continue;
      lg.save();
      if (s.sy) {
        lg.translate(s.x, s.y);
        lg.scale(1, s.sy);
        lg.translate(-s.x, -s.y);
      }
      const gr = lg.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.punchR);
      gr.addColorStop(0, `rgba(0,0,0,${power.toFixed(3)})`);
      gr.addColorStop(0.26, `rgba(0,0,0,${(power * 0.68).toFixed(3)})`);
      gr.addColorStop(0.55, `rgba(0,0,0,${(power * 0.26).toFixed(3)})`);
      gr.addColorStop(0.82, `rgba(0,0,0,${(power * 0.06).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = gr;
      lg.fillRect(s.x - s.punchR, s.y - s.punchR, s.punchR * 2, s.punchR * 2);
      lg.restore();
    }
  }
}

/* 由里到外明显衰减的多色冷暖发光光晕：中心炽亮、外圈柔和渐暗 */
function drawDecorGlows(g, nightK = 0) {
  for (const d of decorState.items) {
    const specs = getDecorLightSpecs(d, time, nightK);
    if (!specs.length) continue;

    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const s of specs) {
      if (s.str < 0.05) continue;
      g.save();
      if (s.sy) {
        g.translate(s.x, s.y);
        g.scale(1, s.sy);
        g.translate(-s.x, -s.y);
      }
      // 1) 外圈：非线性平滑由内向外渐暗的彩色氛围光晕
      const outer = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
      outer.addColorStop(0.00, `rgba(${s.inner}, ${(s.str * 0.56).toFixed(3)})`);
      outer.addColorStop(0.24, `rgba(${s.mid}, ${(s.str * 0.30).toFixed(3)})`);
      outer.addColorStop(0.50, `rgba(${s.outer}, ${(s.str * 0.12).toFixed(3)})`);
      outer.addColorStop(0.78, `rgba(${s.outer}, ${(s.str * 0.03).toFixed(3)})`);
      outer.addColorStop(1.00, `rgba(${s.outer}, 0)`);
      g.fillStyle = outer;
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, TAU);
      g.fill();

      // 2) 内核：明亮灯芯光点，强化中心亮度与层次衰减
      if (s.coreR > 0) {
        const core = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.coreR);
        core.addColorStop(0.00, `rgba(${s.core}, ${(Math.min(0.84, s.str * 0.74)).toFixed(3)})`);
        core.addColorStop(0.45, `rgba(${s.inner}, ${(s.str * 0.28).toFixed(3)})`);
        core.addColorStop(1.00, `rgba(${s.mid}, 0)`);
        g.fillStyle = core;
        g.beginPath();
        g.arc(s.x, s.y, s.coreR, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }
}

function drawDecorGhost(g, id, rawX, rawY) {
  const def = DECOR_BY_ID[id];
  if (!def) return;
  const pt = settleDecorPoint(rawX, rawY);
  const ghost = {
    uid: 0, id, def, x: pt.x, y: pt.y, pop: 0, slots: [],
    wiggleT: 0, dip: 0, tilt: 0, spin: time * 2, spinBoost: 0,
    ballPhase: 0, ballSwing: 0, food: 5, playing: true, stokeT: 0, rippleT: 0,
    burstT: 0, swayBoost: 0,
  };
  g.save();
  g.globalAlpha = 0.65;
  drawDecorItem(g, ghost, 'all', time, true);
  g.globalAlpha = 0.85;
  rect(g, pt.x - 4, pt.y + 1, 9, 1, decorInk.W);
  px(g, pt.x, pt.y, decorInk.y);
  g.restore();
}

function collectFarm3dDecors() {
  return decorState.items.map(d => ({
    uid: d.uid,
    id: d.id,
    x: d.x,
    y: d.y,
    lit: !!d.def.glow || (d.id === 'tent' && ((state?.dn?.lit || 0) > 0.2 || (scene?.night || 0) > 0.25)),
  }));
}
