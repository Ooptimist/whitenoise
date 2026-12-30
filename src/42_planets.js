'use strict';

const orbitDestinations = {
  mercury: { name: '水星', radius: 23, rock: ['#252734','#424451','#626271','#83828a','#a2a1a5','#c2c0bf','#e5dfd8'], terrain: 'mercury', tint: '#b4b5c1', initialSpin: -.10 },
  venus: { name: '金星', radius: 32, bands: ['#3e2d46','#69495a','#9a6c5b','#ca995d','#ebc875','#fff0b9'], weather: 'venus', tint: '#ebba69', spin: -.025 },
  earth: { name: '地球', radius: 36, tint: '#68b6ed', moon: { name: '月球', radius: 13 } },
  mars: { name: '火星', radius: 28, rock: ['#362338','#633a40','#8d473e','#b7533e','#cf6d49','#e58f61','#f2b27f'], terrain: 'mars', initialSpin: -.17,
    tint: '#e59671', moon: { name: '火卫一', radius: 9, irregular: true } },
  jupiter: { name: '木星', radius: 39, bands: ['#392937','#684553','#99615c','#bf8e77','#e4c3a3','#fff0d0'], tint: '#eab18e', weather: 'jupiter', initialSpin: 0, spin: .061,
    moon: { name: '木卫一', radius: 12, rock: ['#302738','#4f4242','#77674e','#a28c53','#cbac60','#ead07f','#fff0b2'] } },
  saturn: { name: '土星', radius: 27, bands: ['#383246','#60555f','#8f7e6e','#bfa47c','#dec28d','#f7e1af'], tint: '#ecd39a', weather: 'saturn', rings: 'saturn', axis: .19,
    moon: { name: '土卫六', radius: 13, bands: ['#342b45','#60504f','#887054','#ad8851','#d3ac6d','#eed498'] } },
  uranus: { name: '天王星', radius: 31, bands: ['#18374c','#265c6e','#428b92','#70b9b4','#9bddd0','#c7f0dd'], tint: '#8ed8d8', weather: 'uranus', rings: 'uranus', axis: 1.34,
    moon: { name: '天卫三', radius: 12, rock: ['#25253a','#41404e','#62606a','#827781','#a49a9a','#c4b3aa','#e1d0c5'] } },
  neptune: { name: '海王星', radius: 33, bands: ['#192347','#2b3b79','#3a5da1','#557bbc','#79abd2','#abd6ec'], tint: '#81b6fb', weather: 'neptune', initialSpin: -.2, axis: .24,
    moon: { name: '海卫一', radius: 12, rock: ['#262b47','#49485d','#696b83','#908a9f','#ada1a7','#ccc0be','#edf0e3'] } },
};

// The painted keys and their interactive hit areas share scene coordinates.
const orbitJumpDuration = .74;
const orbitKeys = Object.keys(orbitDestinations).map((id,i) => ({
  id, x:14+i%4*22, y:144+Math.floor(i/4)*14, w:21, h:13,
  size:[7,9,9,7,11,9,9,9][i],
}));

function syncOrbitKeys(nav) {
  for (const button of document.getElementById('orbitControls').children) {
    button.setAttribute('aria-pressed', String(button.dataset.planet === nav.current));
  }
  for (const button of document.getElementById('v3dOrbitControls').children) {
    button.setAttribute('aria-pressed', String(button.dataset.orbit === nav.current));
  }
  const planet = orbitDestinations[nav.current];
  document.getElementById('v3dOrbitStatus').textContent = planet.moon
    ? planet.name + ' · ' + planet.moon.name : planet.name;
}

function jumpOrbit(nav,id) {
  if (nav.current === id) return;
  const departing = nav.age < orbitJumpDuration/2 && nav.previous;
  if (!departing) nav.departureSpin = nav.spinAge;
  // A 3D selection is already at its destination when the 2D view reopens.
  const in3d = window.Farm3D?.isEnabled();
  nav.previous = in3d ? null : departing || nav.current;
  nav.current = id;
  nav.age = in3d ? orbitJumpDuration : 0;
  nav.spinAge = 0;
  syncOrbitKeys(nav);
  if (in3d) {
    window.Farm3D.syncFromApp({planet:id});
    renderStaticFrameIfAudioOnly();
  }
}

function mountOrbitControls(scene, fx) {
  const controls = document.getElementById('orbitControls');
  const panel = document.getElementById('v3dOrbitControls');
  const space = scene.id === 'space';
  controls.hidden = !space || !!window.Farm3D?.isEnabled();
  document.getElementById('v3dOrbitRow').hidden = !space;
  if (!space) {
    controls.replaceChildren();
    panel.replaceChildren();
    return;
  }
  const nav = fx.environment.orbit;
  panel.replaceChildren(...orbitKeys.map(({id,size}) => {
    const button = document.createElement('button');
    const planet = orbitDestinations[id];
    button.type = 'button';
    button.dataset.orbit = id;
    const {c,g} = makeCanvas(15,11);
    c.setAttribute('aria-hidden','true');
    drawOrbitIcon(g,planet,7,5,size);
    button.append(c,planet.name);
    button.onclick = () => jumpOrbit(nav,id);
    return button;
  }));

  // Pointer hit testing stays on the canvas so a pet or floating prop can pass in front of a key.
  controls.replaceChildren(...orbitKeys.map(({id,x,y,w,h}) => {
    const button = document.createElement('button');
    const name = orbitDestinations[id].name;
    button.type = 'button';
    button.className = 'orbit-cell';
    button.dataset.planet = id;
    button.setAttribute('aria-label', name);
    Object.assign(button.style, {left:`${x/W*100}%`,top:`${y/H*100}%`,width:`${w/W*100}%`,height:`${h/H*100}%`});
    const label = document.createElement('span');
    label.className = 'orbit-label';
    label.setAttribute('aria-hidden','true');
    label.textContent = name;
    button.append(label);
    button.onclick = () => jumpOrbit(nav,id);
    return button;
  }));
  syncOrbitKeys(nav);
}
