'use strict';
/* ---------- 心情配方预设 · 收藏 · 随机摇一摇 · 分享码 ---------- */
const MOOD_PRESETS = [
  {
    id: 'rainy-study', name: '雨夜赶稿', tag: '自习室 · 专注',
    scene: 'study', clock: 22.5, season: 2, clockMode: 'fixed', mode: 'free', spatial: 'binaural',
    sounds: { rain: [1, .85], lamp: [1, .55], pen: [1, .75], book: [1, .6], clock: [1, .45], piano: [1, .5], corridor: [0, .5], fan: [0, .5] },
  },
  {
    id: 'cabin-snow', name: '炉火听雪', tag: '雪山木屋 · 助眠',
    scene: 'cabin', clock: 21.5, season: 3, clockMode: 'fixed', mode: 'free', spatial: 'binaural',
    sounds: { fire: [1, .9], snow: [1, .78], wind: [1, .55], kettle: [1, .58], cat: [1, .72], clock: [1, .45], chair: [1, .5], radio: [0, .5], radiator: [0, .5] },
  },
  {
    id: 'summer-yard', name: '夏日午后', tag: '乡间小院 · 治愈',
    scene: 'farm', clock: 15, season: 1, clockMode: 'fixed', mode: 'pet', spatial: 'binaural',
    sounds: { rain: [0, .7], fire: [0, .6], hen: [1, .68], dog: [1, .52], cat: [1, .6], well: [1, .6], chime: [1, .85], bird: [1, .82] },
  },
  {
    id: 'autumn-mill', name: '秋水磨坊', tag: '水磨坊 · 慢流',
    scene: 'watermill', clock: 17.5, season: 2, clockMode: 'flow', mode: 'free', spatial: 'binaural',
    sounds: { wheel: [1, .82], stone: [1, .62], grain: [1, .48], river: [1, .88] },
  },
  {
    id: 'starry-camp', name: '林间夜营', tag: '森林营地 · 星空',
    scene: 'camp', clock: 22.5, season: 1, clockMode: 'fixed', mode: 'pet', spatial: 'binaural',
    sounds: { rain: [0, .7], fire: [1, .92], stream: [1, .72], owl: [1, .68], cricket: [1, .75], wind: [1, .55], dog: [1, .5], cat: [1, .6] },
  },
  {
    id: 'sunset-sea', name: '海风微醺', tag: '海边灯塔 · 黄昏',
    scene: 'sea', clock: 17.75, season: 1, clockMode: 'fixed', mode: 'free', spatial: 'binaural',
    sounds: { waves: [1, .86], wind: [1, .72], gulls: [1, .7], bonfire: [1, .65], chime: [1, .62], shorePebbles: [1, .62], foghorn: [0, .5], boat: [0, .5] },
  },
  {
    id: 'zen-bamboo', name: '竹院听禅', tag: '竹林寺院 · 清晨',
    scene: 'bamboo', clock: 8.5, season: 0, clockMode: 'fixed', mode: 'free', spatial: 'binaural',
    sounds: { stream: [1, .76], wind: [1, .74], birds: [1, .66], chime: [1, .72], incense: [1, .5], muyu: [1, .55], bell: [1, .48], book: [0, .5], chant: [0, .5] },
  },
  {
    id: 'aurora-lake', name: '极光冰湖', tag: '极光冰湖 · 冥想',
    scene: 'aurora', clock: 23, season: 3, clockMode: 'fixed', mode: 'free', spatial: 'binaural',
    sounds: { wind: [1, .76], ice: [1, .72], shelter: [1, .66], trailBell: [1, .72] },
  },
];

const SAVED_RECIPES_KEY = 'wn-saved-recipes-v1';

function loadSavedRecipes() {
  try {
    const raw = localStorage.getItem(SAVED_RECIPES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(r => r && typeof r.scene === 'string') : [];
  } catch (e) { return []; }
}

function saveSavedRecipes(list) {
  try { localStorage.setItem(SAVED_RECIPES_KEY, JSON.stringify(list.slice(0, 24))); } catch (e) { /* 忽略存储受限 */ }
}

function encodeRecipeCode(recipe) {
  const payload = {
    s: recipe.scene,
    t: Math.round((recipe.clock ?? 15) * 60),
    se: Math.round(recipe.season ?? 0),
    cm: recipe.clockMode || 'fixed',
    m: recipe.mode || 'pet',
    sp: recipe.spatial || 'binaural',
    it: {},
  };
  if (Number.isFinite(recipe.volume)) payload.v = Math.round(clamp(recipe.volume, 0, 1) * 100);
  if (typeof recipe.muted === 'boolean') payload.mu = recipe.muted ? 1 : 0;
  if (typeof recipe.roam === 'boolean') payload.rm = recipe.roam ? 1 : 0;
  if (typeof recipe.activePet === 'string' && recipe.activePet) payload.ap = recipe.activePet;
  if (typeof recipe.planet === 'string' && recipe.planet) payload.pl = recipe.planet;
  if (recipe.sounds) {
    for (const [id, entry] of Object.entries(recipe.sounds)) {
      const [on, vol = 1, pin = 0] = entry;
      payload.it[id] = pin ? [on ? 1 : 0, Math.round(vol * 100), 1] : [on ? 1 : 0, Math.round(vol * 100)];
    }
  }
  if (recipe.tracks && Object.keys(recipe.tracks).length) payload.tr = recipe.tracks;
  if (recipe.pets && Object.keys(recipe.pets).length) payload.pt = recipe.pets;
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'WN1-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeRecipeCode(input) {
  if (!input || typeof input !== 'string') return null;
  let token = input.trim();
  const urlMatch = token.match(/[?&]recipe=(WN1-[A-Za-z0-9_-]+)/);
  if (urlMatch) token = urlMatch[1];
  const codeMatch = token.match(/(WN1-[A-Za-z0-9_-]+)/);
  if (!codeMatch) return null;
  try {
    let b64 = codeMatch[1].slice(4).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || typeof data.s !== 'string') return null;
    const sounds = {};
    if (data.it && typeof data.it === 'object') {
      for (const [id, arr] of Object.entries(data.it)) {
        if (!Array.isArray(arr)) continue;
        sounds[id] = [arr[0] ? 1 : 0, clamp((arr[1] ?? 100) / 100, 0, 1), arr[2] ? 1 : 0];
      }
    }
    const tracks = {};
    if (data.tr && typeof data.tr === 'object') {
      for (const [id, tid] of Object.entries(data.tr)) {
        if (typeof tid === 'string') tracks[id] = tid;
      }
    }
    const petsMap = {};
    if (data.pt && typeof data.pt === 'object') {
      for (const [spr, arr] of Object.entries(data.pt)) {
        if (!Array.isArray(arr)) continue;
        petsMap[spr] = [arr[0] ? 1 : 0, Number.isFinite(arr[1]) ? Math.round(arr[1]) : null, Number.isFinite(arr[2]) ? Math.round(arr[2]) : null];
      }
    }
    return {
      scene: data.s,
      clock: Number.isFinite(data.t) ? clamp(data.t / 60, 0, 24) : 15,
      season: Number.isFinite(data.se) ? ((Math.round(data.se) % 4) + 4) % 4 : 0,
      clockMode: ['fixed', 'realtime', 'flow'].includes(data.cm) ? data.cm : 'fixed',
      mode: data.m === 'free' ? 'free' : 'pet',
      spatial: ['mono', 'stereo', 'binaural'].includes(data.sp) ? data.sp : 'binaural',
      volume: Number.isFinite(data.v) ? clamp(data.v / 100, 0, 1) : undefined,
      muted: typeof data.mu === 'number' ? !!data.mu : undefined,
      roam: typeof data.rm === 'number' ? !!data.rm : undefined,
      activePet: typeof data.ap === 'string' ? data.ap : undefined,
      planet: typeof data.pl === 'string' ? data.pl : undefined,
      sounds,
      tracks: Object.keys(tracks).length ? tracks : undefined,
      pets: Object.keys(petsMap).length ? petsMap : undefined,
    };
  } catch (e) {
    return null;
  }
}
