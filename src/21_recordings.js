'use strict';

const recordingGroups = {
  rain: createRecordingGroup('rain', '雨声'),
  campfire: createRecordingGroup('campfire', '篝火'),
  'chicken-coop': createRecordingGroup('chicken-coop', '鸡舍', [1, 0.5], ['零星轻叫', '轻声应和']),
  doghouse: createRecordingGroup('doghouse', '狗屋', [0.5, 0.5], ['零星轻吠', '轻哼短吠']),
};
const recordingBuffers = new Map();
const recordingBufferSizes = new Map();
const RECORDING_CACHE_LIMIT = 32 * 1024 * 1024;
let recordingCacheBytes = 0;
const farmRecordingGroups = {
  cat: farmRecording('cat', '窗台的猫', '慵懒低喵', 2.09, true),
  well: farmRecording('well', '水井', '清脆单滴', 0.55, false),
  chime: farmRecording('chime', '风铃', ['清脆风铃', '金属管连响'], [1.75, 1.14], false),
  bird: farmRecording('bird', '小鸟', ['单鸟疏鸣', '双鸟应和'], [1.33, 5.53], true),
  yardWind: farmRecording('yard-wind', '风拂草叶', '草叶轻擦', 11.92, true),
  thunder: farmRecording('thunder', '远处闷雷', '低沉远滚', 1.87, false),
  runoff: farmRecording('runoff', '雨后檐滴', '屋檐落滴', 0.55, false),
  snow: farmRecording('snow', '轻雪', '雪粒轻落', 6.4, true),
  footsteps: farmRecording('footsteps', '宠物脚步', '软爪踏土', 1.17, true),
};
const townRecordingGroups = {
  bakeryGuests: sceneRecording('town-bakery-voices', '烘焙人声', '柜台轻谈', 3.19, true),
  cafeGuests: sceneRecording('town-cafe-voices', '咖啡闲谈', '满座低语', 0.28, true),
  streetWind: sceneRecording('town-street-wind', '街口微风', '巷口轻风', 4.13, true),
  train: sceneRecording('town-tram', '末班电车', '轻缓驶过', 1.35, false),
  gutter: sceneRecording('town-gutter', '街边水流', '石沟细流', 0.94, true),
  crowd: sceneRecording('town-street-voices', '街道人流', '稀疏路人', 2.82, true),
  cricket: sceneRecording('town-cricket', '花坛虫鸣', '疏落蟋蟀', 4.43, true),
  bell: sceneRecording('town-bakery-bell', '面包门铃', '进门轻响', 0.51, false),
  cafe: sceneRecording('town-cafe-box', '八音盒', '窗边轻奏', 0.87, true),
  cat: reuseRecordingGroup('town-cat', '巷口的猫', farmRecordingGroups.cat),
  shelterBirds: reuseRecordingGroup('town-shelter-birds', '雨棚鸟鸣', farmRecordingGroups.bird),
  runoff: farmRecordingGroups.runoff,
  snow: farmRecordingGroups.snow,
  thunder: farmRecordingGroups.thunder,
  footsteps: farmRecordingGroups.footsteps,
};
const campRecordingGroups = {
  campTea: sceneRecording('camp-kettle', '水壶轻沸', '小火咕嘟', 7.77, true),
  tentCloth: sceneRecording('camp-tent-cloth', '帐布轻响', '布面轻动', 5.53, false),
  owl: sceneRecording('camp-owl', '猫头鹰', '疏落低鸣', 1.05, true),
  stream: sceneRecording('camp-creek', '小溪', '浅石溪流', 0.73, true),
  cricket: reuseRecordingGroup('camp-cricket', '草丛虫鸣', townRecordingGroups.cricket),
  dog: reuseRecordingGroup('camp-dog', '营地的狗', recordingGroups.doghouse),
  cat: reuseRecordingGroup('camp-cat', '烤火的猫', farmRecordingGroups.cat),
  wind: sceneRecording('camp-treetop-wind', '林间风声', '树梢轻拂', 0.96, true),
  forestBirds: reuseRecordingGroup('camp-forest-birds', '远处鸟鸣', farmRecordingGroups.bird),
  runoff: reuseRecordingGroup('camp-runoff', '帐边滴水', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  thunder: farmRecordingGroups.thunder,
  footsteps: farmRecordingGroups.footsteps,
};
const seaRecordingGroups = {
  buoyBell: sceneRecording('sea-buoy-bell', '浮标闷铃', '随浪闷响', 0.25, false),
  boat: sceneRecording('sea-boat-motor', '渔船马达', '小船低转', 0.76, true),
  chime: sceneRecording('sea-shell-chime', '贝壳风铃', '海边轻响', 1.32, false),
  foghorn: sceneRecording('sea-foghorn', '灯塔雾笛', '远处一声', 0.18, false),
  grill: sceneRecording('sea-grill', '烤串滋滋', '炉上轻滋', 1, true),
  gulls: sceneRecording('sea-gulls', '海鸥', '远处疏鸣', 0.44, true),
  shorePebbles: sceneRecording('sea-shore-pebbles', '退潮碎石', '湿石轻滚', 1.2, false),
  waves: sceneRecording('sea-waves', '海浪', '缓浪拍岸', 2.54, true),
  beachGrass: sceneRecording('sea-beach-grass', '滨海草声', '草叶轻擦', 6.8, true),
  canvasFlap: reuseRecordingGroup('sea-canvas', '帆布轻拍', campRecordingGroups.tentCloth),
  wind: reuseRecordingGroup('sea-wind', '海风椰棕', campRecordingGroups.wind),
  runoff: reuseRecordingGroup('sea-runoff', '伞沿滴水', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  thunder: farmRecordingGroups.thunder,
  footsteps: farmRecordingGroups.footsteps,
};
const cabinRecordingGroups = {
  radiator: sceneRecording('cabin-radiator', '暖气片', '温水轻行', 2.95, true),
  radio: sceneRecording('cabin-radio', '老收音机', '电台低语', 1.2, true),
  chair: sceneRecording('cabin-rocking-chair', '摇椅', '木椅轻摇', 0.56, false),
  cat: sceneRecording('cabin-cat-purr', '炉边的猫', '安稳呼噜', 2.08, true),
  clock: sceneRecording('cabin-clock', '挂钟', '钟摆轻响', 0.36, false),
  fire: reuseRecordingGroup('cabin-fire', '壁炉', recordingGroups.campfire),
  kettle: reuseRecordingGroup('cabin-kettle', '烧水壶', campRecordingGroups.campTea),
  snow: reuseRecordingGroup('cabin-snow', '窗外风雪', farmRecordingGroups.snow),
  wind: reuseRecordingGroup('cabin-wind', '木屋风声', townRecordingGroups.streetWind),
  runoff: reuseRecordingGroup('cabin-runoff', '窗檐滴水', farmRecordingGroups.runoff),
  footsteps: farmRecordingGroups.footsteps,
};
const gardenRecordingGroups = {
  frogs: sceneRecording('garden-frogs', '池塘蛙鸣', '疏落蛙声', 1.12, true),
  knock: sceneRecording('garden-shishi-odoshi', '鹿威子', '竹筒轻叩', 0.24, false),
  chime: reuseRecordingGroup('garden-chime', '檐下风铃', farmRecordingGroups.chime, 1),
  stream: reuseRecordingGroup('garden-stream', '庭中小溪', campRecordingGroups.stream),
  birds: reuseRecordingGroup('garden-birds', '枝头小鸟', farmRecordingGroups.bird),
  kettle: reuseRecordingGroup('garden-kettle', '茶室煮水', campRecordingGroups.campTea),
  wind: reuseRecordingGroup('garden-wind', '落樱与风', campRecordingGroups.wind),
  rainChain: sceneRecording('garden-rain-chain', '雨链滴水', '落入石钵', 0.64, false),
  eveningInsects: reuseRecordingGroup('garden-evening-insects', '竹篱暮虫', townRecordingGroups.cricket),
  snow: farmRecordingGroups.snow,
  thunder: farmRecordingGroups.thunder,
  footsteps: farmRecordingGroups.footsteps,
};
const cabinPropRecordings = {
  cabinGrinder: { id: 'cabin-grinder-01', gain: 1.11 },
  cabinGuitar: { id: 'cabin-guitar-01', gain: 0.38 },
  page: { id: 'cabin-page-01', gain: 1.07 },
};
const gardenPropRecordings = {
  gardenPlaque: { id: 'garden-wooden-plaque-01', gain: 0.34 },
  gardenKoi: { id: 'garden-koi-splash-01', gain: 0.65 },
  gardenTea: { id: 'garden-tea-pour-01', gain: 0.75 },
};
const studyRecordingGroups = {
  piano: sceneRecording('study-downstairs-piano', '楼下钢琴', '隔层琴声', 0.73, true),
  fan: sceneRecording('study-desk-fan', '老式风扇', '低档轻转', 2.07, true),
  pen: sceneRecording('study-pen-writing', '写字', '笔尖轻划', 1.6, true),
  lamp: sceneRecording('study-lamp-hum', '台灯', '微弱电流声', 3.31, true),
  book: {
    ...createRecordingGroup('study-book', '翻书', [cabinPropRecordings.page.gain], ['轻翻一页'], 'cabin-page'),
    oneShot: true,
  },
  clock: reuseRecordingGroup('study-clock', '挂钟', cabinRecordingGroups.clock),
  roomAir: reuseRecordingGroup('study-room-air', '室内微风', townRecordingGroups.streetWind),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const studyPropRecordings = {
  studyLoanStamp: { id: 'study-loan-card-stamp-01', gain: 0.3 },
  studyLoanSlide: { id: 'study-loan-card-slide-01', gain: 0.9 },
  corridorWet: { id: 'study-corridor-wet-01', gain: 0.5 },
  corridorDry: { id: 'study-corridor-dry-01', gain: 0.92 },
};
const pondRecordingGroups = {
  pondFlame: sceneRecording('pond-lamp-wick', '油灯火芯', '微火细响', 1.46, true),
  pondWater: sceneRecording('pond-water-lap', '荷塘轻拍', '静水微拍', 2.32, true),
  wheel: sceneRecording('pond-waterwheel', '灌溉水车', '慢转舀水', 0.47, true),
  cicada: sceneRecording('pond-cicada', '树上蝉鸣', '疏落夏蝉', 4.39, true),
  frogs: reuseRecordingGroup('pond-frogs', '荷塘蛙鸣', gardenRecordingGroups.frogs),
  boat: sceneRecording('pond-boat-knock', '木船碰桩', '船舷轻叩', 0.33, false),
  fieldBird: reuseRecordingGroup('pond-field-birds', '麦田鸟鸣', farmRecordingGroups.bird),
  wind: sceneRecording('pond-wheat-rustle', '麦田风浪', '麦穗轻擦', 7.87, true),
  cricket: reuseRecordingGroup('pond-cricket', '草丛蟋蟀', townRecordingGroups.cricket),
  thunder: reuseRecordingGroup('pond-thunder', '远处雷声', farmRecordingGroups.thunder),
  runoff: reuseRecordingGroup('pond-runoff', '田舍檐滴', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const trainVendorDispense = sceneRecording('train-vendor-dispense', '售货机', '饮料罐轻落', 1.75, false);
const trainRecordingGroups = {
  rail: sceneRecording('train-rail', '轨道哐当', '平稳行进', 0.68, true),
  announce: sceneRecording('train-announce', '车厢广播', '低声播报', 0.42, false),
  vendor: sceneRecording('train-vendor-idle', '售货机', '低声待机', 5.6, true),
  wind: reuseRecordingGroup('train-wind', '车厢漏风', townRecordingGroups.streetWind),
  clock: reuseRecordingGroup('train-clock', '车厢时钟', cabinRecordingGroups.clock),
  snow: reuseRecordingGroup('train-snow', '窗外飘雪', farmRecordingGroups.snow),
  footsteps: farmRecordingGroups.footsteps,
};
const spaceRecordingGroups = {
  air: reuseRecordingGroup('space-air', '循环风', studyRecordingGroups.fan),
  beep: sceneRecording('space-instrument-beep', '仪器提示', '柔和双音', 1.1, false),
  pump: sceneRecording('space-air-pump', '气泵', '一次轻压送气', 3.2, false),
  meteor: sceneRecording('space-hull-impact', '陨石敲舱', '隔舱闷击', 0.34, false),
  comm: sceneRecording('space-comm-static', '通讯静电', '轻微沙响', 7.5, true),
  coffee: sceneRecording('space-coffee-brew', '咖啡机', '短促萃取', 1.25, false),
  arm: sceneRecording('space-robotic-arm', '机械臂', '伺服轻转', 0.9, false),
};
const airshipRecordingGroups = {
  steam: sceneRecording('airship-steam-release', '蒸汽泄压', '轻柔排汽', 0.85, false),
  pigeons: sceneRecording('airship-pigeons', '信鸽', '零星咕咕', 1.22, true),
  vane: sceneRecording('airship-wind-vane', '风向标', '转轴轻响', 0.49, false),
  fire: reuseRecordingGroup('airship-fire', '锅炉火焰', recordingGroups.campfire),
  wind: reuseRecordingGroup('airship-wind', '风吹飞艇', townRecordingGroups.streetWind, 1, ['舱外轻风']),
  bell: reuseRecordingGroup('airship-bell', '船钟', seaRecordingGroups.buoyBell, 1, ['低沉短鸣']),
  thunder: reuseRecordingGroup('airship-thunder', '云中闷雷', farmRecordingGroups.thunder),
  wood: reuseRecordingGroup('airship-wood', '旧木轻响', cabinRecordingGroups.chair, 1, ['木板轻响']),
  runoff: reuseRecordingGroup('airship-runoff', '舱顶滴水', farmRecordingGroups.runoff, 1, ['雨后落滴']),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const laundryRecordingGroups = {
  drum: sceneRecording('laundry-washer', '滚筒洗衣', '慢转水洗', 10.5, true),
  spin: sceneRecording('laundry-spin', '甩干', '匀速脱水', 2, true),
  dryer: sceneRecording('laundry-dryer', '烘干机', '干衣轻滚', 3, true),
  light: reuseRecordingGroup('laundry-light', '日光灯', studyRecordingGroups.lamp),
  bell: reuseRecordingGroup('laundry-bell', '门铃', townRecordingGroups.bell),
  coin: reuseRecordingGroup('laundry-vendor', '售货机', trainRecordingGroups.vendor),
  roomAir: reuseRecordingGroup('laundry-room-air', '室内微风', townRecordingGroups.streetWind, 1, ['轻柔气流']),
  distantPeople: reuseRecordingGroup('laundry-street-voices', '街外人声', townRecordingGroups.crowd, 1, ['稀疏低语']),
  snow: reuseRecordingGroup('laundry-snow', '窗外飘雪', farmRecordingGroups.snow),
  footsteps: farmRecordingGroups.footsteps,
};
const bambooRecordingGroups = {
  bell: sceneRecording('bamboo-temple-bell', '大钟', '低沉长鸣', 0.75, false),
  muyu: sceneRecording('bamboo-wooden-fish', '木鱼', '空心轻叩', 0.34, false),
  chime: sceneRecording('bamboo-eave-bell', '檐角铜铃', '清透短鸣', 0.53, false),
  chant: sceneRecording('bamboo-distant-chant', '远处诵经', '殿内低声', 1.8, true),
  stream: reuseRecordingGroup('bamboo-stream', '溪水', campRecordingGroups.stream),
  birds: reuseRecordingGroup('bamboo-birds', '鸟鸣', farmRecordingGroups.bird),
  incense: reuseRecordingGroup('bamboo-incense', '香炉', pondRecordingGroups.pondFlame, 1, ['微火细响']),
  book: reuseRecordingGroup('bamboo-book', '经卷翻页', studyRecordingGroups.book),
  wind: reuseRecordingGroup('bamboo-wind', '风吹竹叶', campRecordingGroups.wind, 1, ['叶梢轻拂']),
  runoff: reuseRecordingGroup('bamboo-runoff', '寺檐滴水', farmRecordingGroups.runoff),
  insects: reuseRecordingGroup('bamboo-insects', '暮色虫鸣', townRecordingGroups.cricket),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const greenhouseRecordingGroups = {
  mist: sceneRecording('greenhouse-mist-valve', '喷雾阀', '细雾轻喷', 4.2, false),
  vent: reuseRecordingGroup('greenhouse-vent', '循环风机', studyRecordingGroups.fan),
  drip: sceneRecording('greenhouse-leaf-drip', '叶尖滴水', '清澈落水', 0.7, false),
  grow: reuseRecordingGroup('greenhouse-grow-light', '育苗灯', studyRecordingGroups.lamp),
  rainBarrel: reuseRecordingGroup('greenhouse-rain-chain', '雨链落水', gardenRecordingGroups.rainChain, 1, ['落水轻响']),
  snow: reuseRecordingGroup('greenhouse-snow', '窗外飘雪', farmRecordingGroups.snow),
  footsteps: farmRecordingGroups.footsteps,
};
const hotspringRecordingGroups = {
  bucket: sceneRecording('hotspring-wooden-bucket', '木桶碰水', '桶沿轻触', 1.43, false),
  bubbles: sceneRecording('hotspring-spring-bubbles', '泉底冒泡', '细泡浮起', 0.84, false),
  teaStove: reuseRecordingGroup('hotspring-teaStove', '茶炉轻沸', campRecordingGroups.campTea),
  steam: reuseRecordingGroup('hotspring-steam', '岩缝蒸汽', airshipRecordingGroups.steam),
  current: reuseRecordingGroup('hotspring-current', '泉水入池', campRecordingGroups.stream),
  mountainWind: reuseRecordingGroup('hotspring-mountainWind', '山间微风', campRecordingGroups.wind),
  forestBirds: reuseRecordingGroup('hotspring-forestBirds', '远处鸟鸣', farmRecordingGroups.bird),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const nightferryRecordingGroups = {
  rope: sceneRecording('nightferry-mooring-rope', '浮桥缆绳', '受力轻响', 0.39, false),
  lamp: reuseRecordingGroup('nightferry-lamp', '码头雾灯', studyRecordingGroups.lamp),
  bellBuoy: { ...createRecordingGroup('nightferry-bellBuoy', '浮标低铃', [.75], ['随浪闷响'], 'nightferry-buoy-bell'), oneShot: true },
  ferry: reuseRecordingGroup('nightferry-ferry', '往返渡船', seaRecordingGroups.boat),
  water: reuseRecordingGroup('nightferry-water', '水拍石阶', pondRecordingGroups.pondWater),
  fog: reuseRecordingGroup('nightferry-fog', '雾中微风', townRecordingGroups.streetWind, 1, ['轻柔气流']),
  thunder: reuseRecordingGroup('nightferry-thunder', '远处闷雷', farmRecordingGroups.thunder),
  runoff: reuseRecordingGroup('nightferry-runoff', '码头檐滴', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const deepRecordingGroups = {
  current: sceneRecording('deep-underwater-current', '深海暗流', '隔舷低涌', 1.2, true),
  sonar: sceneRecording('deep-hydrophone-echo', '水听回声', '低柔回波', 1.64, false),
  bubble: reuseRecordingGroup('deep-bubble', '气泡浮升', hotspringRecordingGroups.bubbles),
  light: reuseRecordingGroup('deep-light', '舱顶照明', studyRecordingGroups.lamp),
  vent: reuseRecordingGroup('deep-vent', '舱顶换气', studyRecordingGroups.fan),
  pump: reuseRecordingGroup('deep-pump', '循环泵鸣', trainRecordingGroups.vendor, 1, ['低声运转']),
  footsteps: farmRecordingGroups.footsteps,
};
const printshopRecordingGroups = {
  type: sceneRecording('printshop-metal-type', '活字碰响', '轻碰两下', 1.21, false),
  press: sceneRecording('printshop-printing-press', '印刷节拍', '压版缓转', 1.07, true),
  paper: reuseRecordingGroup('printshop-paper', '晾纸沙沙', studyRecordingGroups.book, 1, ['纸张轻动']),
  lamp: reuseRecordingGroup('printshop-lamp', '台灯低鸣', studyRecordingGroups.lamp),
  clock: reuseRecordingGroup('printshop-clock', '摆钟滴答', cabinRecordingGroups.clock),
  wood: reuseRecordingGroup('printshop-wood', '旧木轻响', cabinRecordingGroups.chair, 1, ['木材轻响']),
  distantPeople: reuseRecordingGroup('printshop-distantPeople', '街外人声', townRecordingGroups.crowd, 1, ['稀疏低语']),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const karstRecordingGroups = {
  water: sceneRecording('karst-underground-river', '地下河流', '洞内低流', 0.6, true),
  echo: sceneRecording('karst-cave-stone-echo', '洞壁回响', '石声远回', 4.24, false),
  drips: reuseRecordingGroup('karst-drips', '溶洞滴水', greenhouseRecordingGroups.drip),
  lantern: reuseRecordingGroup('karst-lantern', '洞灯火苗', pondRecordingGroups.pondFlame),
  rims: reuseRecordingGroup('karst-rims', '石池漫水', townRecordingGroups.gutter),
  footsteps: farmRecordingGroups.footsteps,
};
const projectionRecordingGroups = {
  film: sceneRecording('projection-film-flutter', '胶片沙沙', '片带轻掠', 6.31, false),
  projector: sceneRecording('projection-film-projector', '放映齿轮', '匀速机芯', 0.68, true),
  vent: reuseRecordingGroup('projection-vent', '排风扇', studyRecordingGroups.fan),
  screen: reuseRecordingGroup('projection-screen', '幕后电流', studyRecordingGroups.lamp),
  wood: reuseRecordingGroup('projection-wood', '旧木轻响', cabinRecordingGroups.chair, 1, ['木材轻响']),
  footsteps: farmRecordingGroups.footsteps,
};
const weatherstationRecordingGroups = {
  air: sceneRecording('weatherstation-tower-wind', '塔架风鸣', '缝隙低鸣', 12.85, true),
  cups: sceneRecording('weatherstation-anemometer-cups', '风杯轻响', '轴承轻擦', 0.91, false),
  wind: reuseRecordingGroup('weatherstation-wind', '高原风声', townRecordingGroups.streetWind, 1, ['开阔轻风']),
  station: reuseRecordingGroup('weatherstation-station', '观测灯鸣', studyRecordingGroups.lamp),
  thunder: reuseRecordingGroup('weatherstation-thunder', '远处闷雷', farmRecordingGroups.thunder),
  runoff: reuseRecordingGroup('weatherstation-runoff', '站房檐滴', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const watermillCogRecording = sceneRecording('watermill-wooden-cog', '木水轮齿轮', '木齿轻叩', 0.4, false);
const watermillRecordingGroups = {
  grain: sceneRecording('watermill-grain-sack', '谷袋窸窣', '粗布轻动', 4.51, false),
  stone: sceneRecording('watermill-millstone', '石磨低响', '缓磨石声', 0.82, true),
  wheel: reuseRecordingGroup('watermill-wheel', '木水轮', pondRecordingGroups.wheel),
  river: reuseRecordingGroup('watermill-river', '河谷流水', campRecordingGroups.stream),
  yardWind: reuseRecordingGroup('watermill-yardWind', '风拂草叶', farmRecordingGroups.yardWind),
  forestBirds: reuseRecordingGroup('watermill-forestBirds', '远处鸟鸣', farmRecordingGroups.bird),
  runoff: reuseRecordingGroup('watermill-runoff', '磨坊檐滴', farmRecordingGroups.runoff),
  insects: reuseRecordingGroup('watermill-insects', '暮色虫鸣', townRecordingGroups.cricket),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const auroraDustRecording = sceneRecording('aurora-powder-rustle', '雪粉轻动', '细粒掠过', 4.02, false);
const auroraRecordingGroups = {
  ice: sceneRecording('aurora-ice-groan', '冰层低鸣', '低沉缓鸣', 3.17, false),
  wind: sceneRecording('aurora-ice-lake-wind', '冰湖雪风', '湖面冷风', 4.46, true),
  shelter: reuseRecordingGroup('aurora-shelter', '雪岸灯火', pondRecordingGroups.pondFlame),
  trailBell: reuseRecordingGroup('aurora-trailBell', '雪岸铜铃', bambooRecordingGroups.chime),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const glowgroveRecordingGroups = {
  dew: reuseRecordingGroup('glowgrove-dew', '叶尖落水', greenhouseRecordingGroups.drip),
  insects: reuseRecordingGroup('glowgrove-insects', '苔间虫鸣', townRecordingGroups.cricket),
  wind: reuseRecordingGroup('glowgrove-wind', '叶片窸窣', campRecordingGroups.wind),
  lantern: reuseRecordingGroup('glowgrove-lantern', '菌灯细虫', pondRecordingGroups.cicada),
  forestBirds: reuseRecordingGroup('glowgrove-forestBirds', '远处鸟鸣', farmRecordingGroups.bird),
  runoff: reuseRecordingGroup('glowgrove-runoff', '菌盖滴水', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const clocktowerRecordingGroups = {
  gears: sceneRecording('clocktower-clock-gears', '铜轮轻啮', '机芯轻扣', 1.02, false),
  pendulum: reuseRecordingGroup('clocktower-pendulum', '钟摆滴答', cabinRecordingGroups.clock),
  beams: reuseRecordingGroup('clocktower-beams', '木梁轻响', cabinRecordingGroups.chair, 1, ['木材轻响']),
  roomAir: reuseRecordingGroup('clocktower-roomAir', '室内微风', townRecordingGroups.streetWind, 1, ['轻柔气流']),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const glasshallRecordingGroups = {
  echo: sceneRecording('glasshall-hall-footstep', '脚步回声', '石廊远步', 3.39, false),
  window: sceneRecording('glasshall-stained-glass-frame', '彩窗轻响', '窗框微颤', 8.27, false),
  air: reuseRecordingGroup('glasshall-air', '长廊过风', townRecordingGroups.streetWind, 1, ['长廊轻风']),
  runoff: reuseRecordingGroup('glasshall-runoff', '石檐滴水', farmRecordingGroups.runoff),
  quietFire: reuseRecordingGroup('glasshall-quietFire', '烛芯轻响', pondRecordingGroups.pondFlame),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const kiteroofRecordingGroups = {
  line: sceneRecording('kiteroof-kite-line', '筝线轻振', '绷线轻颤', 0.79, false),
  cloth: reuseRecordingGroup('kiteroof-cloth', '遮布轻拍', campRecordingGroups.tentCloth),
  birds: reuseRecordingGroup('kiteroof-birds', '远处鸽鸣', airshipRecordingGroups.pigeons),
  roofWind: reuseRecordingGroup('kiteroof-roofWind', '楼顶微风', townRecordingGroups.streetWind, 1, ['屋顶轻风']),
  thunder: reuseRecordingGroup('kiteroof-thunder', '远处闷雷', farmRecordingGroups.thunder),
  runoff: reuseRecordingGroup('kiteroof-runoff', '遮布滴水', farmRecordingGroups.runoff),
  snow: farmRecordingGroups.snow,
  footsteps: farmRecordingGroups.footsteps,
};
const sceneRecordingGroups = {
  farm: farmRecordingGroups, town: townRecordingGroups, camp: campRecordingGroups, sea: seaRecordingGroups,
  cabin: cabinRecordingGroups, garden: gardenRecordingGroups, study: studyRecordingGroups, pond: pondRecordingGroups,
  train: trainRecordingGroups, space: spaceRecordingGroups, airship: airshipRecordingGroups, laundry: laundryRecordingGroups,
  bamboo: bambooRecordingGroups, greenhouse: greenhouseRecordingGroups,
  hotspring: hotspringRecordingGroups, nightferry: nightferryRecordingGroups, deep: deepRecordingGroups,
  printshop: printshopRecordingGroups, karst: karstRecordingGroups, projection: projectionRecordingGroups,
  weatherstation: weatherstationRecordingGroups,
  watermill: watermillRecordingGroups, aurora: auroraRecordingGroups, glowgrove: glowgroveRecordingGroups,
  clocktower: clocktowerRecordingGroups, glasshall: glasshallRecordingGroups, kiteroof: kiteroofRecordingGroups,
};

function playCabinPropSound(type, options) {
  playScenePropSound(cabinPropRecordings[type], type, AE.bus, options);
}

function playGardenPropSound(type, out = AE.bus) {
  playScenePropSound(gardenPropRecordings[type], type, out);
}

function playScenePropSound(track, type, out, options) {
  const context = AE.ctx;
  if (!context) return;
  if (!track) {
    ACCENTS[type](out, context.currentTime + .02, options);
    return;
  }
  const sceneEffects = fx;
  loadRecordingBuffer(context, track.id).then(buffer => {
    if (fx !== sceneEffects) return;
    const source = context.createBufferSource();
    const level = AE.gain(track.gain);
    source.buffer = buffer;
    chain(source, level, out);
    source.onended = () => { source.disconnect(); level.disconnect(); };
    source.start(context.currentTime + .02, track.offset ?? 0, track.duration);
  }).catch(error => console.error('无法播放场景音效', error));
}

function farmRecording(id, name, description, gain, loop) {
  return sceneRecording(`farm-${id}`, name, description, gain, loop);
}

function sceneRecording(id, name, description, gain, loop) {
  return { ...createRecordingGroup(id, name, [].concat(gain), [].concat(description)), oneShot: !loop };
}

function reuseRecordingGroup(id, name, group, count = group.tracks.length, descriptions = []) {
  const tracks = group.tracks.slice(0, count);
  const gains = tracks.map(track => track.gain);
  const labels = tracks.map((track, index) => descriptions[index] ?? track.description);
  return { ...createRecordingGroup(id, name, gains, labels, group.filePrefix), oneShot: group.oneShot ?? false };
}

function createRecordingGroup(id, name, gains = [1, 1, 1, 1], descriptions = [], filePrefix = id) {
  const tracks = gains.map((gain, i) => {
    const trackName = `${name} 0${i + 1}`;
    const description = descriptions[i];
    return {
      id: `${filePrefix}-0${i + 1}`, name: trackName, description, gain,
      label: description ? `${trackName} · ${description}` : trackName,
    };
  });
  const storageKey = `wn-${id}`;
  let selected = tracks[0].id;
  try {
    const saved = localStorage.getItem(storageKey);
    if (tracks.some(track => track.id === saved)) selected = saved;
  } catch (error) { /* 本地存储不可用时使用第一项 */ }
  return { id, name, filePrefix, tracks, storageKey, selected };
}

const defaultRecordingGroups = new Map();

function defaultRecordingGroup(def) {
  const id = `default-${def.id}`;
  if (defaultRecordingGroups.has(id)) return defaultRecordingGroups.get(id);
  const name = `${def.name} 01`;
  const group = {
    id, name: def.name, storageKey: `wn-${id}`, selected: 'default', synthetic: true,
    oneShot: !def.bed?.length,
    tracks: [{ id: 'default', name, description: '默认音效', label: `${name} · 默认音效` }],
  };
  defaultRecordingGroups.set(id, group);
  restoreUserRecordingGroup(group);
  return group;
}

function recordingGroup(def) {
  if (def.recording) return def.recording;
  if (def.id === 'rain') return recordingGroups.rain;
  if (def.bed?.includes('campfire')) return recordingGroups.campfire;
  if (def.bed?.includes('chicken-coop')) return recordingGroups['chicken-coop'];
  if (def.bed?.includes('doghouse')) return recordingGroups.doghouse;
}

function loadRecordingBuffer(context, id, asset = recordings[id]) {
  if (!recordingBuffers.has(id)) {
    const file = userRecordingFiles.get(id);
    return cacheRecordingBuffer(id, file
      ? file.arrayBuffer().then(bytes => context.decodeAudioData(bytes))
      : decodeEmbeddedAudio(context, asset));
  }
  const decoding = recordingBuffers.get(id);
  recordingBuffers.delete(id);
  recordingBuffers.set(id, decoding);
  return decoding;
}

function evictRecordingBuffer(id) {
  recordingCacheBytes -= recordingBufferSizes.get(id) ?? 0;
  recordingBufferSizes.delete(id);
  recordingBuffers.delete(id);
}

function trimRecordingCache(keepIds = null, limitBytes = RECORDING_CACHE_LIMIT) {
  for (const key of Array.from(recordingBuffers.keys())) {
    if (recordingCacheBytes <= limitBytes) break;
    if (keepIds && keepIds.has(key)) continue;
    if (recordingBufferSizes.has(key)) evictRecordingBuffer(key);
  }
}

function cacheRecordingBuffer(id, pending) {
  const decoding = pending.then(buffer => {
    if (recordingBuffers.get(id) !== decoding) return buffer;
    const bytes = buffer.length * buffer.numberOfChannels * 4;
    recordingBufferSizes.set(id, bytes);
    recordingCacheBytes += bytes;
    // 播放中的声源保留自己的 buffer，正在解码的请求继续合并。
    for (const key of recordingBuffers.keys()) {
      if (recordingCacheBytes <= RECORDING_CACHE_LIMIT) break;
      if (recordingBufferSizes.has(key)) evictRecordingBuffer(key);
    }
    return buffer;
  }).catch(error => {
    if (recordingBuffers.get(id) === decoding) evictRecordingBuffer(id);
    throw error;
  });
  recordingBuffers.set(id, decoding);
  return decoding;
}

function selectRecordingTrack(group, id, persist = true) {
  if (id === group.selected || !group.tracks.some(track => track.id === id)) return false;
  NativeLoops.invalidate();
  const wasSyntheticDefault = group.synthetic && group.selected === 'default';
  group.selected = id;
  if (persist) {
    try { localStorage.setItem(group.storageKey, id); } catch (error) { /* 忽略 */ }
  }
  for (const item of items) {
    if (!item.src || recordingGroup(item.def) !== group) continue;
    if (group.synthetic && (id === 'default' || wasSyntheticDefault)) {
      AE.destroySource(item.src);
      item.src = AE.createSource(item.def);
    } else item.src.beds.forEach(bed => bed.select?.(id));
  }
  return true;
}

function createRecordedAccent(out, stops, group) {
  const context = AE.ctx;
  const buffers = new Map();
  let disposed = false, pendingPlay = null;
  function select(id) {
    if (disposed || buffers.has(id)) return;
    loadRecordingBuffer(context, id).then(buffer => {
      // Playing nodes own their audio. Don't pin every previously auditioned
      // recording here after eviction from the shared decoded-audio cache.
      if (!disposed && group.selected === id) {
        buffers.clear();
        buffers.set(id, buffer);
        if (pendingPlay?.id === id) {
          const {t, offset} = pendingPlay;
          pendingPlay = null;
          if (context.currentTime - t < 1) play(Math.max(t, context.currentTime), offset);
        }
      }
    }).catch(error => console.error(`无法播放${group.name}`, error));
  }
  select(group.selected);
  const level = AE.gain(1);
  const panner = group.id === 'town-tram' ? context.createStereoPanner() : null;
  const singleVoice = ['farm-chime', 'sea-shell-chime', 'cabin-rocking-chair', 'airship-wood', 'garden-chime', 'garden-rain-chain',
    'train-announce'].includes(group.id);
  level.connect(panner ?? out);
  panner?.connect(out);
  const playing = new Map();
  stops.push({ stop() {
    disposed = true;
    for (const source of playing.keys()) source.stop();
    playing.clear();
    level.disconnect();
    panner?.disconnect();
  } });
  return { select, play, cueInfo() {
    // Preserve the tram's moving pan in the browser. Stationary cues
    // can share the native effects chain with continuous recorded loops.
    const id=group.selected,buffer=buffers.get(id);
    if(panner || !buffer)return null;
    return {id,play,single:singleVoice,gain:group.tracks.find(track=>track.id===id).gain,
      valid:()=>!disposed&&group.selected===id&&buffers.has(id),pcm:()=>buffer,offset:()=>0};
  }, forget(id) {
    if (pendingPlay?.id === id) pendingPlay = null;
    buffers.delete(id);
    for (const [source, trackId] of playing) if (trackId === id) source.stop();
  } };
  function play(t, offset = 0, restoring = false) {
    if (disposed || (singleVoice && playing.size)) return;
    const buffer = buffers.get(group.selected);
    if (!buffer) {
      // A previously disabled voice can be triggered while its first decode
      // is still pending. Keep the latest event, never replay a stale burst.
      pendingPlay = {id:group.selected, t, offset};
      select(group.selected);
      return;
    }
    const track = group.tracks.find(track => track.id === group.selected);
    if (NativeLoops.cue(play,track.custom?0:offset,t-context.currentTime,singleVoice)) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    if(restoring){
      const fade=context.createGain();
      fade.gain.setValueAtTime(0,t);
      fade.gain.linearRampToValueAtTime(1,t+.12);
      chain(source,fade,level);
    }else source.connect(level);
    level.gain.setValueAtTime(track.gain, t);
    if (panner) {
      panner.pan.cancelScheduledValues(t);
      panner.pan.setValueAtTime(-0.8, t);
      panner.pan.linearRampToValueAtTime(0.8, t + buffer.duration);
    }
    source.onended = () => { source.disconnect(); playing.delete(source); };
    source.start(t, track.custom && !restoring ? 0 : offset);
    playing.set(source, track.id);
  }
}

function createRecordingBed(out, stops, group) {
  if (group.oneShot) return createRecordedAccent(out, stops, group);
  const context = AE.ctx;
  let current, disposed = false, version = 0;
  const playing = new Set();
  stops.push({ stop() {
    disposed = true;
    version++;
    for (const voice of playing) { voice.source.stop(); voice.level.disconnect(); }
    playing.clear();
  } });
  async function select(id) {
    const request = ++version;
    try {
      const buffer = await loadRecordingBuffer(context, id);
      if (disposed || request !== version) return;
      playBuffer(id,buffer,NativeLoops.resumeOffset(id,buffer.duration),.3);
    } catch (error) { console.error(`无法播放${group.name}`, error); }
  }
  function playBuffer(id,buffer,offset,fade) {
      const source = context.createBufferSource(), level = context.createGain();
      const voice = { source, level, id, started:context.currentTime-offset };
      source.buffer = buffer; source.loop = true;
      source.connect(level); level.connect(out);
      const now = context.currentTime;
      const gain = group.tracks.find(track => track.id === id).gain;
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(gain, now + fade);
      source.onended = () => { source.disconnect(); level.disconnect(); playing.delete(voice); };
      source.start(now,offset); playing.add(voice);
      if (current) {
        current.level.gain.cancelAndHoldAtTime(now);
        current.level.gain.linearRampToValueAtTime(0, now + .3);
        current.source.stop(now + .32);
      }
      current = voice;
  }
  select(group.selected);
  return {
    select,
    loopInfo() {
      if (disposed || !current || current.id!==group.selected || playing.size!==1) return null;
      const {id,source,started}=current;
      const duration=source.buffer.duration;
      const gain=group.tracks.find(track=>track.id===id).gain;
      const stamp=version;
      return {
        id, duration, gain,
        valid:()=>!disposed && stamp===version && group.selected===id,
        pcm:()=>current?.source.buffer,
        offset:()=>Math.max(0,context.currentTime-started)%duration,
        release() {
          const now=context.currentTime;
          current.level.gain.cancelAndHoldAtTime(now);
          current.level.gain.linearRampToValueAtTime(0,now+.12);
          current.source.stop(now+.14);
          current=null;
          evictRecordingBuffer(id);
        },
        reload:()=>loadRecordingBuffer(context,id),
        restore(buffer,offset) {
          if(this.valid() && !current) playBuffer(id,buffer,offset%duration,.12);
        }
      };
    }
  };
}

function buildRecordingPicker(item, group) {
  const pickerId = `${group.id}Picker`;
  const label = `选择${group.name}`;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'recording-choice';
  trigger.textContent = '♫';
  trigger.setAttribute('aria-label', label);
  trigger.setAttribute('popovertarget', pickerId);

  const picker = document.createElement('div');
  picker.id = pickerId;
  picker.className = 'recording-picker';
  picker.setAttribute('popover', 'auto');
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', `${group.name}版本`);
  const tracks = document.createElement('div');
  tracks.className = 'recording-picker-tracks';
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'recording-upload';
  add.innerHTML = '<span aria-hidden="true">＋</span> 上传录音';
  add.addEventListener('click', () => openRecordingUpload(group, picker, add));
  picker.append(tracks, add);
  if (CSS.supports('bottom: anchor(top)')) {
    const anchor = `--${group.id}-choice`;
    trigger.style.setProperty('anchor-name', anchor);
    picker.style.setProperty('position-anchor', anchor);
  } else {
    picker.addEventListener('beforetoggle', event => {
      if (event.newState !== 'open') return;
      const rect = trigger.getBoundingClientRect();
      picker.style.setProperty('--recording-choice-top', `${rect.top}px`);
      picker.style.setProperty('--recording-choice-bottom', `${rect.bottom}px`);
      picker.style.setProperty('--recording-choice-right', `${rect.right}px`);
      picker.toggleAttribute('data-below', rect.top < Math.min(innerHeight * .45, 290) + 46 && innerHeight - rect.bottom > rect.top);
    });
  }
  function renderTracks() {
    trigger.title = `${label} · ${group.tracks.find(track => track.id === group.selected).label}`;
    tracks.replaceChildren();
    for (const track of group.tracks) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'recording-option';
      option.dataset.recordingId = track.id;
      option.textContent = track.name;
      if (track.description) {
        const description = document.createElement('span');
        description.className = 'recording-description';
        description.textContent = track.description;
        option.append(description);
      }
      option.setAttribute('aria-pressed', String(group.selected === track.id));
      option.addEventListener('click', () => {
        selectRecordingTrack(group, track.id);
        if (track.custom) {
          setItemOn(item, true);
          if (group.oneShot) scheduleSourceAccents(item);
        }
        renderTracks();
        picker.hidePopover();
        trigger.focus();
      });
      if (!track.custom) {
        tracks.append(option);
        continue;
      }
      const row = document.createElement('div');
      row.className = 'recording-custom-row';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'recording-remove';
      remove.setAttribute('aria-label', `删除 ${track.name}`);
      remove.title = `删除 ${track.name}`;
      remove.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg>';
      remove.addEventListener('click', () => openRecordingDelete(group, track, picker, add));
      row.append(option, remove);
      tracks.append(row);
    }
  }
  picker.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') {
      const rect = trigger.getBoundingClientRect();
      const available = Math.max(rect.top, innerHeight - rect.bottom);
      picker.style.setProperty('--recording-tracks-height', `${Math.max(48, available - 64)}px`);
      renderTracks();
    }
  });
  renderTracks();
  return [trigger, picker];
}
