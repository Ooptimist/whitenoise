'use strict';

// Each group identifies a surface type in that scene's existing palette.
const seasonalProfiles = {
  aurora:{defaultPhase:3,snowfallScale:.24},
  glowgrove:{
    defaultPhase:1,snowfallScale:.58,
    sky:'groveSky groveSkyMid groveSkyLow',distance:'groveMist groveHaze groveSporeStem groveSporeStemLit groveSporeGill groveSporeBank groveSporeBankShade',
    green:'groveFern groveLeaf groveLeafLit groveVineDark groveVineMid groveVineLight',ground:'groveFloor groveMoss groveLoam',
    soil:'grovePath groveEdge groveSandLit groveSandDark',water:'groveWater',frost:'groveStoneLit',
    mushroomCap:'groveCap groveCapTop groveCapShade grovePink grovePinkLit grovePinkShade groveViolet groveSporeFar groveSporeFarRim groveSporeRose groveSporeLilac groveSporeTeal groveSporeRim groveSporeClay groveSporeCapShade groveCapJade groveCapJadeLight groveCapJadeShade groveCapPlum groveCapPlumLight groveCapPlumShade groveCapAmber groveCapAmberLight groveCapAmberShade groveCapLilac groveCapLilacLight groveCapLilacShade',
    caps:[['groveBench',91,136,126,142,2],['groveBench',90,136,142,148,2],['groveDew',126,153,102,114,1]],
    drifts:[[20,172,15,3],[53,143,12,2],[75,166,11,2],[156,164,16,3],[204,171,13,2],[240,150,10,2],[307,176,13,3]],
    litter:[[26,156,13,7],[72,169,21,7],[134,168,14,6],[181,155,18,6],[237,163,16,8],[290,151,13,5]],
    tracks:(_x,y)=>y>=151,
  },
  clocktower:{snowfall:false},
  glasshall:{snowfall:false},
  kiteroof:{
    defaultPhase:1,sky:'kiteSky kiteSkyMid kiteHaze',ground:'kitePave kitePaveLit kiteTileRim kiteGrout kiteFloorShade',
    green:'kiteGreen kiteLeaf kiteLeafDeep kitePlantAccent kiteCityMoss',
    snowSurface:'kiteTile kiteRoof kiteRoofDeep kiteFarRoof kiteFarRoofShade kiteCityRoofLight',
    snowTones:{kitePave:'snowSurface',kiteFloorShade:'snowSurface',kitePaveLit:'snowPowder',kiteTileRim:'snowPowder',kiteGrout:'snowShade'},
    caps:[['kiteBench',220,277,123,143,2]],
    tracks:(x,y)=>y>=137,
  },
  town: {
    green: 'G h u I i v R', ground: 'J Q',
    snowSurface: 'seasonTownPaver seasonTownJoint seasonTownCurb townRoad townRoadWet townRoadDust townRoadEdge townRoadEdgeWet townRoadMark townRoadMarkWet townDrainCap townManholeTop townSnowCafeRoof townSnowBakeryRoof townSnowRoofEdge townSnowCafeAwning townSnowBakeryAwning townSnowAwningStripe',
    snowPowder: 'seasonTownGreenLight', snowShade: 'townDistantRoofFar',
    frost: 'seasonBikeMetal seasonBikeSaddle seasonBikeTire seasonTownGreen townDistantRoofMid townDistantRoofNear', sky: 'E V Y',
    blooms: [[113,99],[111,102],[122,101],[291,104],[298,102],[305,104],[312,103],[199,97]],
    litter: [[7,101,12,10],[111,110,20,9],[182,125,29,15],[295,111,21,12],[272,169,41,4]],
    caps: [['benchShelter',134,176,80,91,4],['planter',285,313,93,108,3],
      ['postbox',174,189,103,118,2],['lamp1',120,137,52,64,2],['lamp2',188,205,52,64,2],
      ['menu',townMenu.x-5,townMenu.x+6,townMenu.y-16,townMenu.y-12,3],['table',56,70,102,105,3],
      ['cafe',townClock.x-5,townClock.x+7,townClock.y-7,townClock.y-3,2]],
    drifts: [[4,110,17,2],[102,111,15,2],[117,113,16,2],[200,111,16,2],[305,112,22,3],[8,169,17,2],[298,170,21,2]],
    tracks: (x,y) => y<townGutter[0] || y>=townGutter[1],
  },
  camp: {
    evergreen: 'a G u h I', green: 'l i R v', snowSurface: 'campGrass campGrassDark campGrassLight campEarth campEarthShade campSnowTentWarm campSnowTentShade campSnowTentOchre campSnowTentLight campSnowTentSeam campSnowTentDark',
    snowFir: 'campFirShade campFirLight campDistanceFloor campFarPine campMidPine',
    frost: 'campShrubDust', snowPowder: 'campPineDust campPineShoulder', snowShade: 'campReed campGroundContact',
    water: 't se1 se2', sky: 'E V Y',
    blooms: [[21,115],[26,117],[78,133],[80,136],[97,147],[113,152],[205,154],[273,152],[299,137]],
    litter: [[25,132,23,15],[95,144,24,15],[214,141,21,12],[297,136,19,15]],
    caps: [[campTrailSign.id,campTrailSign.x-5,campTrailSign.x+7,campTrailSign.y-13,campTrailSign.y-7,3],
      ...campLogs.map(({id,x,y})=>[id,x-16,x+17,y-10,y-1,3]),
      ...campBushes.map(({id,x,y})=>[id,x-16,x+17,y-17,y,3]),
      [campSupplies.id,campSupplies.x-15,campSupplies.x+16,campSupplies.y-19,campSupplies.y-5,3]],
    drifts: [[11,121,15,3],[89,144,19,3],[114,155,16,3],[220,151,23,3],[286,148,19,3]],
    tracks: (x,y) => y < campBankY(x)-2,
  },
  sea: {
    defaultPhase: 1, evergreen: 'G h gl1 gl2 u I', green: 'bb1 bb2 R i',
    water: 'coastDeep coastBlue coastMid coastShallow coastWash', sky: 'E V Y',
    snowSurface: 'seasonSurfboardDeck seasonSurfboardStripe seasonSurfboardTrim seaBeachDry seaBeachSlope seaBeachGrain seaBeachContact seaSkiffRim seaSkiffSeat seaSkiffCanvas seaSkiffFold',
    palmSnow: 'seasonPalmDust seasonPalmSun',
    snowPowder: 'seaBeachDrift seaPalmBarkTop', snowShade: 'seaBeachDriftShade seaPalmBarkSide seaBeachWash',
    blooms: [[7,157],[10,168],[251,174],[270,168],[296,173],[311,170]],
    litter: [[17,151,18,11],[283,173,21,6]],
    caps: [['lh',255,278,33,39,2],['lh',253,280,48,53,2],['rockL',0,41,119,136,3],
      ['rockR',227,295,113,132,3],[seaDriftwood.id,82,115,145,152,2],
      ['post',102,115,102,105,2]],
    drifts: [[12,151,12,2],[82,174,13,2],[110,165,18,2],[178,170,14,2],[246,174,14,2],[306,168,16,2]],
    tracks: (x,y) => y > shoreEdgeY(x)+9,
  },
  cabin: {
    defaultPhase: 3, evergreen: 'seasonCabinPine seasonCabinPineDark seasonCabinPineLight',
    distance: 'townFar townMid townNear',
    pineSnow: 'seasonCabinBranch seasonCabinBranchShade seasonCabinBank seasonCabinBankShade seasonCabinRidgeSnow',
    sky: 'E V Y',
  },
  garden: {
    green: 'gardenMaple gardenMapleLight', ground: 'gardenMoss gardenMossDark gardenMossLight',
    bloom: 'gardenBloomDark gardenBloom gardenBloomLight sp2 sp3',
    soil: 'gardenSand gardenSandShade', distance: 'gardenHill gardenPines',
    water: 'gardenWater gardenDeep gardenShallows', sky: 'E V Y',
    snowSurface: 'seasonRoofTile seasonRoofLight seasonRoofShade seasonRoofSeam seasonRoofRidge seasonRoofLip seasonGardenReedTip seasonRockTop seasonRockSide seasonRockWetTop seasonShishiBamboo seasonShishiPost',
    snowWoods: 'seasonGardenReed',
    snowPowder: 'gardenBankGrass gardenBankTuft', snowShade: 'gardenBankShade',
    blooms: [[20,107],[24,109],[17,147],[25,150],[59,173],[68,175],[152,168],[156,173]],
    litter: [[40,108,26,13],[37,137,23,7],[152,105,26,10],[268,153,18,13]],
    caps: [['fence',99,220,62,77,2],['lantern',90,270,72,108,3],
      [gardenBench.id,gardenBench.x-20,gardenBench.x+21,gardenBench.y-16,gardenBench.y-2,2]],
    drifts: [[17,128,15,3],[57,125,13,2],[163,116,13,2],[39,166,14,2],[149,173,12,3],[246,169,13,2]],
    tracks: (x,y) => y>=95,
  },
  study: {
    green: 'studyLeaf studyLeafLight studyYew', ground: 'studyDistantGreen',
    sky: 'studySky studyMist V',
  },
  pond: {
    defaultPhase: 1, green: 'pondWillowDark pondWillow pondWillowLight pondWillowTip i I R rc1 rc2',
    crop: 'pondWheatShade pondWheatEarth pondWheatChaff pondWheatStem pondWheatGold pondWheatTip',
    distance: 'pondHaze pondHill pondFoothill pondForest', ground: 'pondBank pondBankShade',
    water: 'pondDeep pondWater pondShallows pondGlint', frost: 'seasonPondRoof',
    snowSurface: 'seasonDeckWood seasonDeckWarm seasonDeckLight seasonDeckJoint seasonDeckGrain pondPadLight pondPad pondPadShade',
    snowPowder: 'pondWillowBranchTop', snowShade: 'pondWillowBranchEdge',
    sky: 'E V Y',
    blooms: [[18,151],[23,151],[29,151],[98,149],[103,150],[111,151],[119,151]],
    litter: [[24,162,17,6],[57,168,21,8],[105,161,18,6]],
    caps: [['pierFence',0,320,142,155,2],['lantern',212,225,123,134,2],
      ['wheelFrame',291,314,90,110,2],...pondStools.map(({id,x,y})=>[id,x-7,x+8,y-10,y,2])],
    drifts: [[19,163,12,2],[83,165,17,2],[132,171,14,2],[234,168,12,2],[309,173,15,2]],
    tracks: (x,y) => y>=pondPierY+2 || y<=pondFieldFront || Math.abs(x-pondBridge.x)<8,
  },
  train: {
    snowWoods: 'trHedge trHedgeDark trHedgeLight trRim trHaze trFar trFarDeep trWetHaze trWetFar trWetDeep',
    snowSurface: 'trGrass trGrassLight trGrassDark trFieldA trFieldB trFieldC trRoad trRoadShade',
    water: 'trWater trWaterLight', frost: 'trRoof trRoofLight seasonTrainTreeTip', sky: 'E V Y',
  },
  space: {},
  airship: {
    sky: 'airSky airSkyMid airSkyRim', alpine: 'airRidgeFar airRidge airRidgeShade',
    clouds: 'airCloudShade airCloudMid airCloudLight airCloudTop airMist', frost: 'seasonAirRail airSnowShade',
    caps: [['cabin',16,30,54,59,3],['cargo',110,162,127,150,2]],
    drifts: [[6,160,12,2],[71,169,13,2],[113,173,12,2],[199,166,17,2],[309,171,14,2]],
    snowSurface: 'seasonDeckWood seasonDeckWarm seasonDeckDark seasonDeckLight seasonDeckJoint seasonDeckGrain seasonAirTableTop seasonAirTableEdge seasonAirBrassTop seasonAirBrassEdge seasonAirLampCap seasonAirRoofBase seasonAirRoofSide seasonAirRoofTop seasonAirRoofRidge',
    snowPowder: 'seasonAirWindowTop', snowShade: 'seasonAirWindowShade',
    tracks: (x,y) => y>=149,
  },
  laundry: { sky: 'E V Y' },
  deep: {snowfall:false},
  printshop: {},
  karst: {water:'cavePool caveWater caveRim',snowfall:false},
  projection: {snowfall:false},
  weatherstation: {
    sky:'metSkyHigh metSky metSkyHaze',alpine:'metFar metBlue metPeak metShadow metRidgeFog metGlacier metSnowLight metRift metAlpineShade metFoothill',
    ground:'metGrass metMeadow metTurfDark metTurfGold',soil:'metRoad metPaver metEarth',snowSurface:'metRoof metRoofLit',
    blooms:[[19,150],[36,168],[115,174],[295,156],[312,166]],
    caps:[['metBench',185+metBenchShift,240+metBenchShift,135,152,2],['metBoard',125,171,130,141,2],['metStool',169,186,147,152,2],
      ['metTower',247,279,43,53,2]],
    tracks:(x,y)=>y>=137,
  },
  watermill: {
    sky:'millSkyHigh millSky millSkyHaze',distance:'millFar millHill millRidgeMist millRidgeFace millRidgeShade millSlopeLight millSlopeGreen',
    green:'millLeaf millFoliage millFoliageLit',evergreen:'millPine millPineDark millPineLit',
    ground:'millGrass millShore millTurfShade millTurfWarm',soil:'millPath millMud',
    water:'millRiver millDeep millEddy millWaterLit millRippleShade',
    snowSurface:'millTile millRoof millRoofLit millTileShade millTileWarm millTileHighlight',
    blooms:[[23,157],[40,166],[171,152],[228,158],[266,162],[308,154]],
    litter:[[29,156,16,8],[149,168,25,9],[239,159,23,11]],
    caps:[['millBench',53+millBenchOffset,107+millBenchOffset,141,153,2],
      ['millSacks',270,306,132,150,2],['millGate',187,218,117,123,2],['millRoadLampA',9,23,127,135,2],
      ['millRoadLampB',247,260,123,131,2]],
    tracks:(x,y)=>y>=bambooProfile(millChannelBottom,x)+2&&(y<millBridgeFar||y>millBridgeNear||x<millBridgeLeft(y)||x>millBridgeRight(y)),
  },
  greenhouse: { evergreen:'glassLeaf glassLeafLight glassLeafSun glassPineFar glassPineDeep glassPine glassPineLight',
    distance:'glassHillFar glassHillLight glassHillShade glassHillNear', sky:'glassSky' },
  desert: { sky:'duneSky duneHaze', distance:'duneFar' },
  hotspring: {
    snowFir:'springFir springFirDark springFirLit springJuniper',
    snowSurface:'springDeck springDeckShade springDeckFace springRoof springRoofLit springRoofJoint',
    ground:'springSoil springGrass springRockMoss', water:'springWater springWaterDeep springShallow springWaterShelf springWaterShadow springWaterEdge',
    tracks:(x,y)=>y>=160,
  },
  nightferry: { water:'ferryDeep ferryWater ferryLap', distance:'ferryHill ferryFar ferryVillage',
    snowSurface:'ferryStone ferryStoneLit ferryStoneShade ferryPierStone ferryWetStone ferryBank ferrySalt ferryRoof ferryRoofLit ferryRoofJoint ferryBlueRail',
    tracks:(x,y)=>y>=ferryShoreY(x)+6 },
  bamboo: {
    evergreen: 'bambooMid bambooDeep bambooLeaf bambooLeafLight bambooCulm bambooCulmLight bm1',
    distance: 'bambooHaze bambooRidge bambooFar', ground: 'bambooSoil bambooGrass bambooMoss',
    soil: 'bambooPath bambooPathShade', water: 'bambooWater bambooWaterDeep bambooWaterRim bambooWaterLight',
    sky: 'E V Y',
    snowSurface: 'seasonStep seasonStepLight seasonStepShade seasonRockTop seasonRockSide',
    blooms: [[107,154],[122,151],[141,169],[157,157],[205,171],[268,172],[277,165],[301,150]],
    litter: [[113,166,19,10],[171,171,24,8],[220,166,17,10],[300,153,16,12]],
    caps: [['lantern',139,159,112,130,3],
      ['stairLeft',203,222,120,154,2],['stairRight',283,308,120,154,2]],
    drifts: [[4,143,10,3],[69,160,13,3],[112,166,16,2],[135,175,15,2],[231,174,18,2],[293,159,14,3]],
    tracks: (x,y) => y>=129,
  },
};

const seasonalTones = {
  green: [[-8,8,-8], [179,106,50], [160,181,168]],
  evergreen: [[-9,8,-4], [111,116,58], [90,125,122]],
  ground: [[-10,9,-10], [183,150,82], [208,224,225]],
  soil: [[5,3,-7], [180,140,90], [183,200,210]],
  distance: [[-8,5,1], [165,145,105], [173,197,210]],
  coast: [[4,3,1], [201,169,115], [192,197,193]],
  water: [[-6,6,9], [97,129,128], [119,156,174]],
  sky: [[-4,2,8], [147,175,192], [166,192,215]],
  alpine: [[2,-1,7], [137,137,157], [171,197,214]],
  snowSurface: [[0,0,0], null, [232,241,245]],
  snowPowder: [[0,0,0], null, [245,249,252]],
  snowShade: [[0,0,0], null, [193,218,232]],
  snowFir: [[-8,4,-5], [153,142,104], [196,216,223]],
  snowWoods: [[-8,6,-5], [162,145,103], [169,185,197]],
  palmSnow: [[-3,6,-5], [113,133,75], [212,230,232]],
  clouds: [[2,1,4], [187,186,202], [199,216,233]],
  crop: [[0,0,0], [196,151,73], [186,196,184]],
  bloom: [[-123,10,-58], [198,130,61], [170,180,167]],
  frost: [[1,5,3], [129,126,75], [224,236,234]],
  pineSnow: [[-33,17,-20], [146,146,105], null],
  mushroomCap: [[19,-8,-9], [187,119,83], [234,241,249]],
};

const SNOW_PROP=1, SNOW_ROOF=2, SNOW_GROUND=3;
FARM.seasons.snowMaterials=new Uint8Array(PAL_KEYS.length);
for(const key of farmGroundColorKeys)FARM.seasons.snowMaterials[PAL_KEYS.indexOf(key)]=SNOW_GROUND;
const snowMaterialRoles = new Set(['snowSurface','snowPowder','snowShade','snowFir','ground','soil','frost','palmSnow','pineSnow','crop','mushroomCap']);
const roofSnowGeometry = {
  town: {
    keys:'townSnowCafeRoof townSnowBakeryRoof townSnowRoofEdge townSnowCafeAwning townSnowBakeryAwning townSnowAwningStripe',
    spans:[[14,27,104,29],[203,35,305,37],[16,66,102,71],[208,69,305,73]],
  },
  camp: {
    keys:'campSnowTentWarm campSnowTentShade campSnowTentOchre campSnowTentLight campSnowTentSeam campSnowTentDark',
    spans:campTents.map(({x,y,w,h})=>[x-w/2-2,y-h,x+w/2+2,y-1]),
  },
  garden: {
    keys:'seasonRoofTile seasonRoofLight seasonRoofShade seasonRoofSeam seasonRoofRidge seasonRoofLip',
    spans:[[209,31,W,64]],
  },
  pond: {keys:'seasonPondRoof',spans:[[195,49,240,56]]},
  airship: {
    keys:'seasonAirRoofBase seasonAirRoofSide seasonAirRoofTop seasonAirRoofRidge',
    spans:[[0,73,104,96]],
  },
  hotspring:{keys:'springRoof springRoofLit springRoofJoint',spans:[[216,52,319,79]]},
  nightferry:{keys:'ferryRoof ferryRoofLit ferryRoofJoint ferryBlueRail',spans:[[10,76,113,100]]},
  weatherstation:{keys:'metRoof metRoofLit',spans:[[31,73,155,95]]},
  watermill:{keys:'millTile millRoof millRoofLit millTileShade millTileWarm millTileHighlight',spans:[[27,64,158,94]]},
  kiteroof:{
    keys:seasonalProfiles.kiteroof.snowSurface,
    spans:roofTownBlocks.slice().reverse().flatMap(row=>row.map(([x,y,w,h])=>[x-2,y-h-5,x+w+2,y+2])),
  },
  glowgrove:{
    keys:seasonalProfiles.glowgrove.mushroomCap,
    spans:groveCaps.map(({id,x,y,h,r})=>[x-r-7,Math.floor(y-h-r*(id==='groveRight'?.95:.58)),x+r+8,Math.ceil(y-h+r*.21)]),
  },
};
const groundSnowKeys = {
  town:'seasonTownPaver seasonTownJoint seasonTownCurb townRoad townRoadWet townRoadDust townRoadEdge townRoadEdgeWet townRoadMark townRoadMarkWet',
  camp:'campGrass campGrassDark campGrassLight campEarth campEarthShade campReed campGroundContact',
  sea:'seaBeachDry seaBeachSlope seaBeachGrain seaBeachContact seaBeachDrift seaBeachDriftShade seaBeachWash',
  cabin:'seasonCabinBank seasonCabinBankShade',
  garden:'gardenBankGrass gardenBankShade gardenBankTuft',
  pond:'seasonDeckWood seasonDeckWarm seasonDeckLight seasonDeckJoint seasonDeckGrain',
  train:'trGrass trGrassLight trGrassDark trFieldA trFieldB trFieldC trRoad trRoadShade',
  airship:'seasonDeckWood seasonDeckWarm seasonDeckDark seasonDeckLight seasonDeckJoint seasonDeckGrain',
  hotspring:'springDeck springDeckShade springDeckFace',
  nightferry:'ferryStone ferryStoneLit ferryStoneShade ferryPierStone ferryWetStone ferryBank ferrySalt',
  weatherstation:'metGrass metMeadow metTurfDark metTurfGold metRoad metPaver metEarth',
  watermill:'millGrass millShore millTurfShade millTurfWarm millPath millMud',
};
const fullySnowy = {spring:0,summer:0,autumn:0,winter:1};

function seasonalColorDelta(original, role, season) {
  const [summer, autumn, winter] = seasonalTones[role];
  const luminance = original[0]*.28 + original[1]*.57 + original[2]*.15;
  const shift = (target, channel, strength) => target
    ? (target[channel] + (luminance-132)*.54 - original[channel])*strength : 0;
  return original.map((_,channel) => {
    if (role === 'snowSurface' || role==='snowPowder' || role==='snowShade') {
      const packedSnow=clamp(winter[channel]+(luminance-118)*.20,0,251);
      return (packedSnow-original[channel])*season.winter;
    }
    if (role === 'crop') {
      const spring = [102,155,72][channel] + (luminance-132)*.72 - original[channel];
      return spring*season.spring + shift(autumn,channel,.65)*season.autumn + shift(winter,channel,.9)*season.winter;
    }
    if (role === 'pineSnow') {
      const grass = [89,129,88][channel] + (luminance-170)*.68 - original[channel];
      return grass*season.spring + (grass+summer[channel]*.35)*season.summer + shift(autumn,channel,.86)*season.autumn;
    }
    if (role === 'mushroomCap') {
      const spring=[8,11,23][channel];
      return spring*season.spring + summer[channel]*season.summer + shift(autumn,channel,.70)*season.autumn +
        shift(winter,channel,.95)*season.winter;
    }
    const strength = role === 'palmSnow' || role==='snowFir' ? .96 : role === 'green' ? .84 :
      role === 'water' || role === 'coast' || role === 'sky' ? .48 : .78;
    return summer[channel]*season.summer + shift(autumn,channel,strength)*season.autumn +
      shift(winter,channel,strength)*season.winter;
  });
}

for (const scene of SCENES) {
  if (scene === FARM) continue;
  const profile = seasonalProfiles[scene.id];
  scene.seasons = profile;
  profile.palette = [];
  profile.snowMaterials = new Uint8Array(PAL_KEYS.length);
  const roof = roofSnowGeometry[scene.id], roofKeys = new Set(roof?.keys.split(' '));
  const groundKeys = new Set(groundSnowKeys[scene.id]?.split(' '));
  for (const role of Object.keys(seasonalTones)) {
    if (!profile[role]) continue;
    for (const key of profile[role].split(' ')) {
      const index = PAL_KEYS.indexOf(key);
      if (index < 0) continue;
      profile.palette.push([index, role]);
      if (!snowMaterialRoles.has(role) || key==='airSnowShade') continue;
      profile.snowMaterials[index] = roofKeys.has(key) ? SNOW_ROOF :
        groundKeys.has(key) || role==='ground' || role==='soil' || role==='crop' ? SNOW_GROUND : SNOW_PROP;
    }
  }
}

function snowCoverageField(scene) {
  const profile=scene.seasons;
  if (profile.snowField) return profile.snowField;
  const area=W*H, field=new Uint8Array(area*4);
  const roof=roofSnowGeometry[scene.id]?.spans ?? [];
  const random=seeded(scene.seed*713);
  function snowNoise(spacing) {
    const columns=Math.ceil(W/spacing)+1, rows=Math.ceil(H/spacing)+1;
    const samples=Array.from({length:columns*rows},random);
    return (x,y)=>{
      const col=Math.floor(x/spacing), row=Math.floor(y/spacing), at=row*columns+col;
      const dx=smooth01(x/spacing-col), dy=smooth01(y/spacing-row);
      return lerp(lerp(samples[at],samples[at+1],dx),
        lerp(samples[at+columns],samples[at+columns+1],dx),dy);
    };
  }
  const wide=snowNoise(29), local=snowNoise(11);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
    const at=y*W+x;
    const ripple=Math.sin(x*.34+y*.57)*.12+Math.sin(x*.14-y*.29)*.10;
    const patch=.07+.59*wide(x,y)+.31*local(x,y)+ripple*.16;
    field[SNOW_PROP*area+at]=Math.round(clamp(.14+patch*.68+ripple*.33,.07,.95)*255);
    field[SNOW_GROUND*area+at]=Math.round(clamp(.19+patch*.79,.13,.98)*255);
    field[SNOW_ROOF*area+at]=field[SNOW_PROP*area+at];
    const span=roof.find(([a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d);
    if (!span) continue;
    const [,top,,bottom]=span;
    const edge=(local(x,top)-.5)*.17+Math.sin(x*.43)*.024;
    field[SNOW_ROOF*area+at]=Math.round(clamp(.075+.84*(y-top)/(bottom-top)+edge,.04,.98)*255);
  }
  return profile.snowField=field;
}

function snowMaterialTable(dn,index,position) {
  if (!dn.snowTable) return dn.table;
  const kind=dn.snowMaterials[index];
  return kind && dn.snowLevel>=dn.snowField[kind*W*H+position] ? dn.snowTable : dn.table;
}

function groundHasSnow(scene,x,y,cover) {
  const at=Math.floor(y)*W+Math.floor(x);
  return Math.round(cover*255)>=snowCoverageField(scene)[SNOW_GROUND*W*H+at];
}

let lastSeasonTable;
function sceneSeasonLight(dn, scene, season, snowCover=season.winter) {
  if (scene === FARM) return farmSeasonLight(dn, season, snowCover);
  const snowLevel=Math.round(snowCover*255);
  let cached = lastSeasonTable;
  if (cached?.base !== dn.table || cached?.scene !== scene || cached?.key !== season.key || !!cached?.snowTable!==!!snowLevel) {
    const table = new Uint8ClampedArray(dn.table), influence = .35 + dn.day*.65;
    const snowTable=snowLevel ? new Uint8ClampedArray(dn.table) : null;
    const snowMaterials=scene.seasons.snowMaterials;
    const bare={...season,winter:0};
    bare.autumn+=season.winter*.65;
    bare.spring+=season.winter*.35;
    for (const [index,role] of scene.seasons.palette) {
      const at = index*3;
      const delta = seasonalColorDelta(PAL_RGB[index],role,snowMaterials[index]?bare:season);
      for (let c=0;c<3;c++) table[at+c] = dn.table[at+c] + delta[c]*influence;
      if (snowTable && snowMaterials[index]) {
        const snowTone=scene.seasons.snowTones?.[PAL_KEYS[index]]??role;
        const covered=seasonalColorDelta(PAL_RGB[index],snowTone,fullySnowy);
        for(let c=0;c<3;c++)snowTable[at+c]=dn.table[at+c]+covered[c]*influence;
      }
    }
    cached = lastSeasonTable = {base:dn.table,scene,key:season.key,table,snowTable};
  }
  const seasonal={...dn,table:cached.table,season,snowLevel,snowCover,snowTable:cached.snowTable,
    snowMaterials:scene.seasons.snowMaterials,snowField:snowLevel?snowCoverageField(scene):null};
  // Train scenery shares palette entries with indoor props. Apply outdoor colors only to the window layer.
  if(scene===CARRIAGE)return {...dn,season,snowCover,outside:seasonal};
  return seasonal;
}

function seasonalSunHour(hour,season) {
  const shift=season.winter*1.12-season.summer*.95+season.autumn*.29;
  return hour+Math.sin((hour-12)*TAU/24)*shift;
}

function seasonOutsideColor(day, base, night, role, season) {
  const delta = seasonalColorDelta(base,role,season);
  return 'rgb('+base.map((v,i)=>Math.round(clamp(lerp(night[i],v,day)+delta[i]*(.33+.67*day),0,255))).join(',')+')';
}

const seasonCapCache = new WeakMap();
function sceneSnowCapColumns(scene) {
  if (seasonCapCache.has(scene)) return seasonCapCache.get(scene);
  const columns = [];
  for (const [id,left,right,top,bottom,depth] of scene.seasons.caps ?? []) {
    const mask = scene.casters.find(c=>c.id===id)?.own;
    if (!mask) continue;
    for (let x=Math.max(0,left);x<Math.min(right,W);x++) {
      for (let y=Math.max(0,top);y<bottom;y++) {
        if (!mask[y*W+x]) continue;
        const thickness=Math.max(1,Math.round(depth*(.80+.17*Math.sin(x*.4))));
        columns.push([x,y,thickness]);
        break;
      }
    }
  }
  seasonCapCache.set(scene,columns);
  return columns;
}

const sceneSeasonTree = makeCanvas(W,H,{willReadFrequently:true});
let seasonTreePose = '';
function prepareSeasonTreeCaster(scene, season) {
  const garden = scene === GARDEN, id = garden ? 'tree' : 'willow';
  const leafCover = Math.round((1-season.winter-season.autumn*.27)*16)/16;
  const pose = scene.id+'|'+leafCover;
  if (pose === seasonTreePose) return sceneSeasonTree.c;
  seasonTreePose = pose;
  const g = sceneSeasonTree.g, caster = scene.casters.find(c=>c.id===id);
  const shape = {leafCover,winter:0};
  g.clearRect(0,0,W,H);
  if (garden) drawGardenSakura(g,0,0,0,shape);
  else drawPondWillow(g,0,0,shape);
  readSeasonCaster(g,caster);
  refreshSeasonCasterBlocks(scene,caster.y);
  return sceneSeasonTree.c;
}

function readSeasonCaster(g,caster) {
  const rgba=g.getImageData(0,0,W,H).data,xs=[],ys=[];
  caster.own.fill(0);
  for(let i=0;i<W*H;i++) {
    if (!rgba[i*4+3]) continue;
    caster.own[i]=1;xs.push(i%W);ys.push(Math.floor(i/W));
  }
  caster.xs=Int16Array.from(xs);
  caster.ys=Int16Array.from(ys);
}

function refreshSeasonCasterBlocks(scene,depth) {
  for (const receiver of scene.casters) {
    if (receiver.y>depth) continue;
    receiver.block.fill(0);
    for (const other of scene.casters) {
      if (other.y<receiver.y) continue;
      for(let i=0;i<other.xs.length;i++)receiver.block[other.ys[i]*W+other.xs[i]]=1;
    }
  }
  shadowKey='';
}

const campSeasonTreeLayers=['treeL','treeR'].map(id=>({
  ...makeCanvas(W,H,{willReadFrequently:true}),caster:CAMP.casters.find(caster=>caster.id===id),
}));
let campSeasonTreePose='';

function prepareCampSeasonTrees(season) {
  const winter=Math.round(season.winter*20)/20;
  const snow=Math.round(season.snowCover*20)/20;
  const pose=winter+'|'+snow;
  if(pose===campSeasonTreePose)return;
  campSeasonTreePose=pose;
  for(const {g,c,caster} of campSeasonTreeLayers) {
    g.clearRect(0,0,W,H);
    drawCampTree(g,caster.id,winter,snow);
    readSeasonCaster(g,caster);
    const mask=CAMP.petMasks.find(mask=>mask.id===caster.id).masks[0];
    mask.image=c;
    mask.bounds={left:Math.min(...caster.xs),right:Math.max(...caster.xs),top:Math.min(...caster.ys),bottom:Math.max(...caster.ys)};
    mask.alpha=caster.own;
  }
  refreshSeasonCasterBlocks(CAMP,campSeasonTreeLayers[0].caster.y);
}

function seasonSnowLedge(g,x,y,w,depth,amount,light,shade) {
  if (amount<.045) return;
  for (let i=0;i<w;i++) {
    const edge=Math.min(i,w-i-1);
    const start=.10+.38*(1-edge/Math.max(1,w/2))+Math.sin((x+i)*.43)*.08;
    if(amount<start)continue;
    const thickness=clamp((amount-start)/.52,0,1);
    const height=Math.max(1,Math.round(thickness*(depth*Math.min(1,.45+edge*.26)+Math.sin((x+i)*.71)*.52)));
    rect(g,x+i,y,1,height,light);
    if(height>1)px(g,x+i,y+height-1,shade);
  }
}

function drawSceneSeasonCaps(g,scene,dn) {
  const cover=dn.snowCover;
  if (cover<=.025) return;
  const snow=farmSeasonTone(dn,'farmSnow'), shade=farmSeasonTone(dn,'farmSnowSlope');
  for (const [x,y,depth] of sceneSnowCapColumns(scene)) {
    const start=.19+Math.sin(x*.21+y*.12)*.12+Math.sin(x*.49)*.07;
    if(cover<start)continue;
    const height=Math.max(1,Math.round(depth*clamp((cover-start)/.59,0,1)));
    rect(g,x,y-(height>2?1:0),1,height,snow);
    if(height>1)px(g,x,y+height-1-(height>2?1:0),shade);
  }
}

function drawPondSeasonSnow(g,dn) {
  const winter=dn.snowCover;
  if(winter<.10)return;
  drawSceneSeasonCaps(g,POND,dn);
  const snow=farmSeasonTone(dn,'farmSnow'),shade=farmSeasonTone(dn,'farmSnowSlope');
  for(let y=123;y<pondPierY-2;y++) {
    const x=pondBankEdge(y);
    const reach=Math.round(Math.max(0,winter-.17)*(3.1+1.8*Math.sin(y*.6)));
    if(y%7<5)rect(g,x-reach,y,reach,1,shade);
  }
  for (let y=pondBridge.far+2;y<pondBridge.near-2;y++) {
    const [left,right]=pondBridgeEdge(y);
    const width=Math.round(Math.max(0,winter-.24)*(3+Math.sin(y*.37)*2));
    if(!width)continue;
    rect(g,left+2,y,width,1,shade);
    rect(g,right-width-1,y,width,1,y%7?snow:shade);
  }
  for (const y of pondBridgeStops) for(let side=0;side<2;side++) {
    const post=pondBridgePost(y,side);
    seasonSnowLedge(g,post.x-2,y-post.height-1,5,1,winter,snow,shade);
  }
}

function snowDriftSize(x,y,cover) {
  const start=.12+.11*Math.sin(x*.08+y*.12);
  return smooth01((cover-start)/(1-start));
}

function drawSceneSeasonSurfaces(g,scene,dn,fx) {
  const {spring,summer,autumn}=dn.season,profile=scene.seasons,winter=dn.snowCover;
  const snow=farmSeasonTone(dn,'farmSnow'), shade=farmSeasonTone(dn,'farmSnowSlope');
  if (scene!==POND) drawSceneSeasonCaps(g,scene,dn);
  g.save();
  if (winter>.025) {
    for (const [x,y,width,depth] of profile.drifts ?? []) {
      const size=snowDriftSize(x,y,winter);
      const radius=Math.round(width*size);
      if(radius<2)continue;
      const height=Math.max(1,Math.round(depth*size));
      farmOval(g,x,y,radius,height,shade);
      if(radius>3)farmOval(g,x-1,y-1,radius-2,Math.max(1,height-1),snow);
    }
    drawFarmTracks(g,fx.seasonSteps.tracks,dn);
  }
  const bloom = spring*.88 + summer*.45;
  if (bloom>.025) {
    const colors=['sp3','P','y','gardenVioletLight'].map(k=>farmSeasonTone(dn,k));
    g.globalAlpha=bloom;
    for (const [i,[x,y]] of (profile.blooms ?? []).entries()) {
      const h=i%3===0?3:2;
      rect(g,x,y-h,1,h,farmSeasonTone(dn,'farmGrassShade'));
      rect(g,x-1,y-h-1,3,1,colors[i%colors.length]);
      px(g,x,y-h-2,colors[i%colors.length]);
    }
  }
  if (autumn>.025) {
    const colors=['br1','ct1','ck2'].map(k=>farmSeasonTone(dn,k));
    g.globalAlpha=autumn*.84;
    for (const [cx,cy,w,h] of profile.litter ?? []) {
      const random=seeded(cx*719);
      for (let i=0;i<13;i++) {
        const x=Math.round(cx+(random()-.5)*w*2),y=Math.round(cy+(random()-.5)*h*2);
        if(walkable(x,y))rect(g,x,y,i%3?1:2,1,colors[i%3]);
      }
    }
  }
  g.restore();
}

function drawSeasonLeaves(g,scene,dn,t,wind) {
  const autumn=dn.season.autumn;
  if(autumn<.06 || !scene.seasons.litter?.length) return;
  const leaf=['br1','ct1','ck2'].map(k=>farmSeasonTone(dn,k));
  g.save();
  for(const [i,[cx,cy,w,h]] of scene.seasons.litter.entries()) {
    for(let j=0;j<3;j++) {
      const phase=(t*(.057+.023*j)+i*.37+j*.3)%1;
      const x=cx-w+phase*(w*2+wind*12)+Math.sin(t*2.1+i+j)*3;
      const y=cy-h-16+34*phase+Math.sin(t*.9+i)*4;
      g.globalAlpha=autumn*.84*Math.sin(phase*Math.PI);
      rect(g,x,y,Math.sin(t*7+j)>.05?2:1,1,leaf[(i+j)%3]);
    }
  }
  g.restore();
}

const sceneSnowFlakes=(()=>{
  const random=seeded(2170);
  return Array.from({length:150},()=>({x:random()*(W+30),y:random()*H,v:9+random()*26,p:random()*TAU}));
})();

function drawSceneSnowfall(g,dn,t,amount,panes,drift=0) {
  if (amount<.035) return;
  g.save();
  if (panes instanceof Path2D) g.clip(panes);
  else if (panes) {
    g.beginPath();
    for (const pane of panes) g.rect(...pane);
    g.clip();
  }
  const bright=farmSeasonTone(dn,'farmSnow'), soft=farmSeasonTone(dn,'farmSnowSlope');
  const count = panes ? sceneSnowFlakes.length : 90;
  for (let i=0;i<count;i++) {
    const flake=sceneSnowFlakes[i];
    const x=(((flake.x+Math.sin(t*.78+flake.p)*6-t*3-drift)%(W+30))+(W+30))%(W+30)-15;
    const y=(flake.y+t*flake.v)%(H+8)-4;
    g.globalAlpha=amount*(i%4===0?.90:.60);
    rect(g,x,y,i%11===0?2:1,1,i%3?soft:bright);
    if(i%11===0)px(g,x+1,y-1,soft);
  }
  g.restore();
}
