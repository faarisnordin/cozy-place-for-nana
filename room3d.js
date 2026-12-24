// A Cozy Place for Nana: the room as a real 3D scene (three.js).
// index.html calls window.Room3D.create(...) after the photos are unlocked.
// If WebGL or this module can't load, the flat 2D room in index.html stays as a fallback.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TeapotGeometry } from 'three/addons/geometries/TeapotGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGarden } from './garden.js';

const rand = (a, b) => a + Math.random() * (b - a);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/* ---------- canvas textures ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function cover(g, img, x, y, w, h) {             // draw an image like object-fit: cover
  const s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); g.restore();
}
function heart(g, x, y, s, col) {
  g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.fillStyle = col;
  g.fill(new Path2D('M12 21s-7-4.4-9.5-9C.8 8.6 3 5 6.5 5c2 0 3.6 1.2 5.5 3.2C13.9 6.2 15.5 5 17.5 5 21 5 23.2 8.6 21.5 12 19 16.6 12 21 12 21z'));
  g.restore();
}
const glowTex = canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,230,180,.55)'); r.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});

// quilted, cushioned wall panels with little hearts, like a padded nook
function wallTex(cols, rows) {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#a86a49'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = i * 256 + 5, y = j * 256 + 5, s = 246;
      const r = g.createRadialGradient(x + s * .42, y + s * .38, 8, x + s / 2, y + s / 2, s * .78);
      r.addColorStop(0, '#ffe2c4'); r.addColorStop(.55, '#f3bf96'); r.addColorStop(1, '#c4835c');
      g.fillStyle = r; g.beginPath(); g.roundRect(x, y, s, s, 34); g.fill();
    }
    [[128, 128], [384, 384], [384, 128], [128, 384]].forEach(([x, y], k) => {
      heart(g, x - 9 + (k % 2) * 18, y - 30 + (k > 1 ? 40 : 0), 18, '#c23b55');
      g.strokeStyle = '#5f8a4f'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 2, y + 8); g.quadraticCurveTo(x + 12, y + 20, x + 4, y + 30); g.stroke();
    });
  }, [cols, rows]);
}
function spineTex(base, accent, title, pattern) {
  return canvasTex(128, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 512);
    g.fillStyle = accent;
    if (pattern === 'dots') for (let y = 10; y < 512; y += 22) for (let x = (y / 22 % 2) * 11 + 6; x < 128; x += 22) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    if (pattern === 'stripes') for (let y = 0; y < 512; y += 28) g.fillRect(0, y, 128, 10);
    g.fillStyle = '#fff6ea'; g.fillRect(16, 46, 96, 70);
    g.fillStyle = accent; g.font = '44px serif'; g.textAlign = 'center'; g.fillText('✿', 64, 98);
    g.save(); g.translate(70, 330); g.rotate(-Math.PI / 2); g.fillStyle = '#fff6ea'; g.font = 'italic 700 34px Fraunces, serif'; g.textAlign = 'center'; g.fillText(title, 0, 0); g.restore();
    const sh = g.createLinearGradient(0, 0, 128, 0); sh.addColorStop(0, 'rgba(0,0,0,.25)'); sh.addColorStop(.3, 'rgba(255,255,255,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = sh; g.fillRect(0, 0, 128, 512);
  });
}
function polaroidTex(img, cap) {
  return canvasTex(256, 304, (g) => {
    g.fillStyle = '#fbf7f0'; g.fillRect(0, 0, 256, 304);
    cover(g, img, 16, 16, 224, 224);
    g.fillStyle = '#6b4a3a'; g.font = '700 26px Caveat, cursive'; g.textAlign = 'center'; g.fillText(cap, 128, 280);
  });
}

/* ---------- build ---------- */
export function create({ canvas, photos, captions, film, onPick, skyWords }) {
  const mobile = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a1610');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .3;

  const camera = new THREE.PerspectiveCamera(32, 1, .1, 200);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const add = (mesh, parent = scene, cast = true) => { mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
  const pickables = [];
  const pickable = (group, pick) => { group.userData.pick = pick; group.userData.baseY = group.position.y; pickables.push(group); scene.add(group); return group; };

  /* lights: warm key with soft shadows, a sky/ground fill, candles */
  scene.add(new THREE.HemisphereLight(0xffd9bd, 0x6a3a24, .55));
  const key = new THREE.DirectionalLight(0xffc48f, 2.5);
  key.position.set(3.5, 11, 7); key.target.position.set(0, 0, -.5); scene.add(key.target);
  key.castShadow = true; key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 });
  key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffc9d6, .5); fill.position.set(-6, 5, 4); scene.add(fill);

  /* the nook: back wall, side walls, desk */
  const W = 18.2, D0 = -4.4, D1 = 8.6, H = 15.6;
  add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), std({ map: wallTex(W / 2.6, H / 2.6), roughness: .9 })), scene, false).position.set(0, H / 2 - .2, D0);
  [-1, 1].forEach(s => {
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(D1 - D0, H), std({ map: wallTex((D1 - D0) / 2.6, H / 2.6), roughness: .9, color: 0xf0e0d4 })), scene, false);
    m.rotation.y = -s * Math.PI / 2; m.position.set(s * W / 2, H / 2 - .2, (D0 + D1) / 2);
  });
  const desk = add(new THREE.Mesh(new RoundedBoxGeometry(W + .4, 1.2, D1 - D0 + .2, 4, .12), std({ color: 0xf7eee8, roughness: .5 })), scene, false);
  desk.position.set(0, -.6, (D0 + D1) / 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(W + .4, 10, .3), std({ color: 0xe9c8b8, roughness: .7 })), scene, false).position.set(0, -6.2, D1 + .05);

  // bunting along the front edge
  const bcols = [0xf29bb0, 0x9fcf9f, 0xf6d27a, 0xb8a3e6, 0xf4a483];
  const flag = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-.28, 0), new THREE.Vector2(.28, 0), new THREE.Vector2(0, -.55)]));
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(flag, std({ color: bcols[i % 5], roughness: .8, side: THREE.DoubleSide }));
    m.position.set(-8.7 + i * .6, -1.25 - Math.sin(i / 29 * Math.PI) * .15, D1 + .24); scene.add(m);
  }

  /* fairy lights along the top of the back wall */
  const bulbs = [];
  const wirePts = [];
  for (let i = 0; i <= 60; i++) { const t = i / 60, x = -W / 2 + t * W; wirePts.push(new THREE.Vector3(x, 7.85 - Math.abs(Math.sin(t * Math.PI * 2)) * .75, D0 + .06)); }
  const wire = new THREE.CatmullRomCurve3(wirePts);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 200, .015, 5), new THREE.MeshBasicMaterial({ color: 0x3a2a1e })));
  for (let i = 1; i < 44; i++) {
    const p = wire.getPoint(i / 44);
    const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe3a6 }));
    b.position.set(p.x, p.y - .08, p.z + .02); scene.add(b);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc46e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.setScalar(.55); s.position.copy(b.position); s.position.z += .05; scene.add(s);
    bulbs.push({ s, ph: rand(0, 6), sp: rand(1, 2.4) });
  }

  /* petals scattered on the desk */
  const petalGeo = new THREE.SphereGeometry(.12, 10, 6); petalGeo.scale(1, .12, .62);
  const petals = new THREE.InstancedMesh(petalGeo, std({ roughness: .55 }), 70);
  const pc = [new THREE.Color('#d81f3f'), new THREE.Color('#ef6f87'), new THREE.Color('#b8122e')], mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 70; i++) {
    q.setFromEuler(new THREE.Euler(rand(-.2, .2), rand(0, 6.3), rand(-.2, .2)));
    mtx.compose(new THREE.Vector3(rand(-8.4, 8.4), .02, rand(-3.8, 8.2)), q, new THREE.Vector3().setScalar(rand(.7, 1.3)));
    petals.setMatrixAt(i, mtx); petals.setColorAt(i, pc[i % 3]);
  }
  petals.receiveShadow = true; scene.add(petals);

  /* books on the left */
  const books = new THREE.Group(); books.position.set(-6.8, 0, -3);
  [[.62, 3.1, '#e9a1b4', '#f7d4dc', 'love notes', 'dots'], [.55, 2.8, '#9a7bd1', '#c9b6ee', 'poems', 'stripes'], [.5, 3.3, '#e7c25e', '#f6e3a4', 'us', 'dots'], [.58, 2.9, '#8fbf98', '#cfe8d2', 'someday', 'stripes']]
    .forEach(([w, h, base, acc, title, pat], i) => {
      const g = new THREE.Group(); g.position.set(-.9 + i * .66, 0, 0);
      add(new THREE.Mesh(new RoundedBoxGeometry(w, h, 2, 3, .05), std({ color: base, roughness: .7 })), g).position.y = h / 2;
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(w * .96, h * .98), std({ map: spineTex(base, acc, title, pat), roughness: .65 }));
      sp.position.set(0, h / 2, 1.005); g.add(sp); books.add(g);
    });
  scene.add(books);

  // the photo album
  const album = new THREE.Group(); album.position.set(-3.5, 0, -1.3);
  const albumBody = new THREE.Group(); albumBody.rotation.x = -.16; album.add(albumBody);
  add(new THREE.Mesh(new RoundedBoxGeometry(1.9, 2.5, .32, 3, .05), std({ color: 0x8c3b4c, roughness: .6 })), albumBody).position.y = 1.25;
  const albumCover = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 2.44), std({ roughness: .55, map: canvasTex(384, 512, (g) => {
    g.fillStyle = '#93404f'; g.fillRect(0, 0, 384, 512);
    g.fillStyle = '#7a2e3d'; g.fillRect(0, 26, 384, 64);
    g.fillStyle = '#fff4ea'; g.font = '40px serif'; g.textAlign = 'center'; g.fillText('✿', 192, 72);
    g.font = 'italic 800 40px Fraunces, serif'; g.fillText('our little days', 192, 150);
    g.save(); g.translate(192, 300); g.rotate(-.04); g.fillStyle = '#fbf7f0'; g.fillRect(-100, -100, 200, 228); cover(g, photos[6], -88, -88, 176, 176); g.restore();
    g.fillStyle = '#f3d6c9'; g.font = '700 18px Nunito, sans-serif'; g.fillText('V O L U M E   1', 192, 478);
  }) }));
  albumCover.position.set(0, 1.25, .165); albumBody.add(albumCover);
  pickable(album, 'album');

  // a little plant
  const plant = new THREE.Group(); plant.position.set(-6.9, 0, 1.2);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.42, .32, .75, 24), std({ color: 0xd9775a, roughness: .8 })), plant).position.y = .375;
  add(new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .04, 24), std({ color: 0x4a3426 })), plant).position.y = .73;
  for (let i = 0; i < 9; i++) {
    const l = add(new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), std({ color: i % 2 ? 0x5f9a62 : 0x4c8a55, roughness: .6 })), plant);
    l.scale.set(.45, 1.2, .14); const a = i / 9 * Math.PI * 2;
    l.position.set(Math.cos(a) * .2, 1.05 + rand(0, .25), Math.sin(a) * .2); l.rotation.set(Math.sin(a) * .7, -a, Math.cos(a) * .7);
  }
  scene.add(plant);

  /* the portable DVD player */
  const silver = std({ color: 0xd9d5da, metalness: .55, roughness: .32 });
  const dvd = new THREE.Group(); dvd.position.set(0, 0, -1.3);
  add(new THREE.Mesh(new RoundedBoxGeometry(3.4, .55, 2.5, 4, .12), silver), dvd).position.y = .275;
  add(new THREE.Mesh(new THREE.CylinderGeometry(.82, .82, .04, 48), std({ color: 0xc9c4cb, metalness: .5, roughness: .25 })), dvd).position.set(-.45, .56, .1);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .05, 24), std({ color: 0xb6b0b8, metalness: .5, roughness: .3 })), dvd).position.set(-.45, .57, .1);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++)
    add(new THREE.Mesh(new RoundedBoxGeometry(.22, .06, .16, 2, .03), std({ color: 0xa9a3ab, metalness: .4, roughness: .4 })), dvd).position.set(1.0 + c * .3, .57, -.25 + r * .26);
  add(new THREE.Mesh(new THREE.BoxGeometry(3.36, .1, .02), std({ color: 0xe0703f, roughness: .4 })), dvd).position.set(0, .14, 1.255);
  add(new THREE.Mesh(new THREE.BoxGeometry(.6, .12, .02), std({ color: 0x5a555c })), dvd).position.set(0, .36, 1.255);
  const led = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4d64 })); led.position.set(1.4, .36, 1.26); dvd.add(led);
  // the lid stands up from the back hinge
  const lid = new THREE.Group(); lid.position.set(0, .55, -1.15); lid.rotation.x = -.1; dvd.add(lid);
  add(new THREE.Mesh(new RoundedBoxGeometry(3.4, 2.4, .16, 4, .1), silver), lid).position.y = 1.2;
  add(new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.5), std({ color: 0x18181e, roughness: .3 })), lid).position.set(0, 1.25, .081);
  const screenCanvas = document.createElement('canvas'); screenCanvas.width = 640; screenCanvas.height = 420;
  const sg = screenCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.38), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, 1.25, .085); lid.add(screen);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.38), std({ color: 0xffffff, transparent: true, opacity: .06, roughness: .05, metalness: 1 }));
  glass.position.set(0, 1.25, .087); lid.add(glass);
  const grille = canvasTex(64, 160, (g) => { g.fillStyle = '#cfcad0'; g.fillRect(0, 0, 64, 160); g.fillStyle = '#7d777f'; for (let y = 8; y < 160; y += 11) for (let x = (y / 11 % 2) * 5.5 + 6; x < 62; x += 11) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } });
  [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, 1.05), std({ map: grille, metalness: .4, roughness: .45 })); m.position.set(s * 1.43, 1.2, .082); lid.add(m); });
  pickable(dvd, 'dvd');

  /* the photo frame on the right */
  const frame = new THREE.Group(); frame.position.set(5.1, 0, -2.6);
  const frameBody = new THREE.Group(); frameBody.rotation.x = -.13; frame.add(frameBody);
  add(new THREE.Mesh(new RoundedBoxGeometry(2.0, 2.55, .16, 3, .04), std({ color: 0xd65a2e, roughness: .45 })), frameBody).position.y = 1.3;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.25), std({ color: 0xfbf6ef, roughness: .9 })); mat.position.set(0, 1.3, .082); frameBody.add(mat);
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.7), std({ roughness: .6, map: canvasTex(300, 408, (g) => cover(g, photos[0], 0, 0, 300, 408)) }));
  fp.position.set(0, 1.3, .084); frameBody.add(fp);
  pickable(frame, 'photo:0');

  /* glass vase with pink flowers (the ending) */
  const vase = new THREE.Group(); vase.position.set(2.8, 0, -2);
  const prof = [[0, 0], [.26, 0], [.3, .12], [.26, .5], [.15, .85], [.13, 1.0], [.17, 1.08]].map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, transparent: true, opacity: .32, roughness: .05, metalness: 0, clearcoat: 1, side: THREE.DoubleSide })), vase, false);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.24, .27, .45, 24), std({ color: 0xcfeaf2, transparent: true, opacity: .35 })), vase, false).position.y = .25;
  [[-.2, 2.3, .1], [.25, 2.0, -.05], [0, 2.55, -.1]].forEach(([x, h, z], i) => {
    const stem = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .1, 0), new THREE.Vector3(x * .4, 1.2, z * .4), new THREE.Vector3(x, h, z)]);
    add(new THREE.Mesh(new THREE.TubeGeometry(stem, 20, .022, 6), std({ color: 0x4f8a55 })), vase);
    const head = new THREE.Group(); head.position.set(x, h, z); head.rotation.x = .9; head.rotation.z = x;
    const col = [0xf27a9a, 0xf59ab0, 0xe8466a][i];
    for (let k = 0; k < 14; k++) {
      const p = add(new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), std({ color: col, roughness: .55 })), head);
      const a = k / 14 * Math.PI * 2; p.scale.set(2.2, .3, .8); p.position.set(Math.cos(a) * .2, 0, Math.sin(a) * .2); p.rotation.y = -a;
    }
    add(new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), std({ color: 0xf2c14e, roughness: .7 })), head).scale.y = .5;
    vase.add(head);
  });
  pickable(vase, 'vase');

  /* teapot with polka dots, cup of tea */
  const tea = new THREE.Group(); tea.position.set(6.6, 0, 1.0); tea.rotation.y = -.6;
  const potTex = canvasTex(512, 256, (g) => { g.fillStyle = '#e66f3c'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff3e2'; for (let y = 16; y < 256; y += 32) for (let x = (y / 32 % 2) * 16 + 8; x < 512; x += 32) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } });
  const pot = add(new THREE.Mesh(new TeapotGeometry(.62, 10), std({ map: potTex, roughness: .28, metalness: 0 })), tea);
  pot.position.y = .48;
  const cup = new THREE.Group(); cup.position.set(-.3, 0, 1.6); tea.add(cup);
  add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.6, 0], [.66, .06], [.62, .08], [.3, .05], [0, .05]].map(([r, y]) => new THREE.Vector2(r, y)), 40), std({ color: 0xf3eee8, roughness: .25 })), cup);
  add(new THREE.Mesh(new THREE.LatheGeometry([[0, .06], [.26, .07], [.38, .25], [.42, .55], [.4, .56], [.36, .26], [.24, .1], [0, .1]].map(([r, y]) => new THREE.Vector2(r, y)), 40), std({ color: 0x23201f, roughness: .2, side: THREE.DoubleSide })), cup);
  add(new THREE.Mesh(new THREE.CircleGeometry(.38, 32), std({ color: 0x6a3a1c, roughness: .15 })), cup).rotation.x = -Math.PI / 2;
  cup.children.at(-1).position.y = .48;
  add(new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 8, 20, Math.PI * 1.2), std({ color: 0x23201f, roughness: .2 })), cup).position.set(.45, .35, 0);
  cup.children.at(-1).rotation.z = -Math.PI * .6;
  pickable(tea, 'tea');

  /* candles in tulip glass holders */
  const flames = [];
  [[1.95, 1.0], [-2.2, 1.1]].forEach(([x, z]) => {
    const c = new THREE.Group(); c.position.set(x, 0, z);
    add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.22, 0], [.3, .1], [.36, .38], [.42, .55], [.4, .56], [.33, .38], [0, .1]].map(([r, y]) => new THREE.Vector2(r, y)), 6), std({ color: 0xe9cf7a, emissive: 0xff9a2e, emissiveIntensity: .22, transparent: true, opacity: .7, roughness: .2, flatShading: true, side: THREE.DoubleSide })), c, false);
    add(new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .25, 20), std({ color: 0xfff1dc, emissive: 0xffa040, emissiveIntensity: .15 })), c, false).position.y = .2;
    const core = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }));
    core.scale.set(1, 2.4, 1); core.position.y = .42; c.add(core);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb54a, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.y = .48; f.scale.set(.3, .5, 1); c.add(f);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a3a, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: .45 })); halo.position.y = .45; halo.scale.setScalar(2.4); c.add(halo);
    const pl = new THREE.PointLight(0xffa14a, 3.5, 6, 2); pl.position.y = .7; c.add(pl);
    flames.push({ f, halo, pl, ph: rand(0, 9) });
    scene.add(c);
  });

  /* the notebook */
  const note = new THREE.Group(); note.position.set(-3.5, 0, 3.9); note.rotation.y = .22;
  add(new THREE.Mesh(new RoundedBoxGeometry(2.2, .16, 1.7, 2, .04), std({ color: 0x1d1a1a, roughness: .7 })), note).position.y = .08;
  const nt = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.66), std({ roughness: .7, map: canvasTex(512, 384, (g) => {
    g.fillStyle = '#1c1919'; g.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,255,255,${rand(.25, .9)})`; g.beginPath(); g.ellipse(rand(0, 512), rand(0, 384), rand(1, 7), rand(1, 4), rand(0, 3), 0, 7); g.fill(); }
    g.fillStyle = '#0c0a0a'; g.fillRect(0, 0, 40, 384);
    g.fillStyle = '#fffaf0'; g.fillRect(150, 140, 240, 100);
    g.fillStyle = '#9b1027'; g.font = '700 46px Caveat, cursive'; g.textAlign = 'center'; g.fillText('for nana', 270, 204);
  }) }));
  nt.rotation.x = -Math.PI / 2; nt.position.y = .165; note.add(nt);
  pickable(note, 'note');

  /* the open DVD case lying on the desk */
  const dcase = new THREE.Group(); dcase.position.set(-.1, 0, 2.9); dcase.rotation.y = -.08;
  add(new THREE.Mesh(new RoundedBoxGeometry(1.5, .08, 2, 2, .03), std({ color: 0xe8ecef, roughness: .3 })), dcase).position.set(-.78, .04, 0);
  const cv = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), std({ roughness: .5, map: canvasTex(280, 380, (g) => {
    cover(g, photos[2], 0, 0, 280, 380);
    const gr = g.createLinearGradient(0, 260, 0, 380); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = gr; g.fillRect(0, 260, 280, 120);
    g.fillStyle = '#fff'; g.font = 'italic 800 34px Fraunces, serif'; g.fillText('our film ▶', 16, 360);
  }) }));
  cv.rotation.x = -Math.PI / 2; cv.position.set(-.78, .085, 0); dcase.add(cv);
  add(new THREE.Mesh(new RoundedBoxGeometry(1.5, .06, 2, 2, .03), new THREE.MeshPhysicalMaterial({ color: 0xf4f7fa, transparent: true, opacity: .55, roughness: .1, clearcoat: 1 })), dcase).position.set(.78, .03, 0);
  const discTex = canvasTex(256, 256, (g) => {
    const cg = g.createConicGradient(.5, 128, 128);
    ['#f6d9e6', '#d8f0ff', '#fff6c9', '#e3d6ff', '#d6ffe9', '#ffd9d9', '#f6d9e6'].forEach((c, i) => cg.addColorStop(i / 6, c));
    g.fillStyle = cg; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    g.fillStyle = '#e8ecef'; g.beginPath(); g.arc(128, 128, 30, 0, 7); g.fill();
    g.fillStyle = '#7a3a4a'; g.font = '700 30px Caveat, cursive'; g.textAlign = 'center'; g.fillText('for nana', 128, 80);
  });
  const disc = add(new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .02, 48), [std({ color: 0xdfe3e8, metalness: .8, roughness: .2 }), std({ map: discTex, metalness: .6, roughness: .15 }), std({ color: 0xdfe3e8 })]), dcase);
  disc.position.set(.78, .075, 0);
  pickable(dcase, 'case');

  /* polaroids pinned on the wall */
  [[-7.0, 5.9, -.12, 1, 'my favourite smile'], [-4.4, 6.2, .08, 4, 'us, being us'], [4.4, 6.2, .1, 8, 'keep this one forever'], [6.9, 5.4, -.06, 3, 'the day I knew'], [-3.6, 4.3, .05, 11, 'look at us']]
    .forEach(([x, y, r, i, cap]) => {
      const g = new THREE.Group(); g.position.set(x, y, D0 + .03); g.rotation.z = r;
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.25), std({ map: polaroidTex(photos[i % photos.length], cap), roughness: .7 })), g); m.castShadow = true;
      const tape = new THREE.Mesh(new THREE.PlaneGeometry(.4, .14), std({ color: 0xf6e6c2, transparent: true, opacity: .8 })); tape.position.set(0, .62, .01); tape.rotation.z = .1; g.add(tape);
      pickable(g, `photo:${i}:${cap}`);
    });

  /* the little safe: tap it and it unlocks, opens, and leads into the land of flowers */
  const gold = std({ color: 0xe2b04a, metalness: .9, roughness: .25 });
  const safe = new THREE.Group(); safe.position.set(3.1, 0, 3.9); safe.rotation.y = -.3;
  const safeRed = std({ color: 0x7a1626, metalness: .55, roughness: .38 });
  add(new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.45, 1.35, 4, .1), safeRed), safe).position.y = .82;
  [[-.6, -.55], [.6, -.55], [-.6, .55], [.6, .55]].forEach(([x, z]) => add(new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .1, 12), gold), safe).position.set(x, .05, z));
  // warm light waiting inside, hidden by the door
  const glowCanvasTex = canvasTex(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 10, 128, 128, 140); r.addColorStop(0, '#fffbe8'); r.addColorStop(.45, '#ffd58a'); r.addColorStop(1, '#c86a2a');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  });
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.16), new THREE.MeshBasicMaterial({ map: glowCanvasTex, toneMapped: false }));
  inside.position.set(0, .82, .676); safe.add(inside);
  const safeLight = new THREE.PointLight(0xffc06a, 0, 7, 2); safeLight.position.set(0, .85, 1.2); safe.add(safeLight);
  // the door swings on hinges at its left edge
  const hinge = new THREE.Group(); hinge.position.set(-.64, .82, .7); safe.add(hinge);
  const door = new THREE.Group(); door.position.x = .64; hinge.add(door);
  add(new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.24, .09, 3, .04), std({ color: 0x8d1f31, metalness: .55, roughness: .32 })), door);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.3, .025, 10, 48), gold); rim.position.z = .06; door.add(rim);
  const dial = new THREE.Group(); dial.position.z = .06; door.add(dial);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .06, 48), [gold, std({ metalness: .7, roughness: .3, map: canvasTex(256, 256, (g) => {
    g.fillStyle = '#d9a640'; g.fillRect(0, 0, 256, 256); g.translate(128, 128);
    for (let i = 0; i < 40; i++) { g.save(); g.rotate(i / 40 * Math.PI * 2); g.fillStyle = '#5a3a10'; g.fillRect(-1.5, -118, 3, i % 5 ? 14 : 26); g.restore(); }
    g.fillStyle = '#5a3a10'; g.font = '700 22px Nunito, sans-serif'; g.textAlign = 'center';
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.fillText(String(i * 5), Math.sin(a) * 74, -Math.cos(a) * 74 + 8); }
    heart(g, -18, -20, 36, '#9b1027');
  }) }), gold]), dial).rotation.x = Math.PI / 2;
  const handle = new THREE.Group(); handle.position.set(.4, -.3, .06); door.add(handle);
  add(new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .09, 16), gold), handle).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Group(); sp.rotation.z = i / 3 * Math.PI * 2; handle.add(sp);
    add(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .24, 8), gold), sp).position.set(0, .12, .06);
    add(new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), gold), sp).position.set(0, .25, .06);
  }
  [.38, -.38].forEach(y => add(new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .2, 12), gold), safe).position.set(-.68, .82 + y, .72));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.62, .16), std({ metalness: .8, roughness: .3, map: canvasTex(256, 64, (g) => {
    g.fillStyle = '#e2b04a'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#5a1a14'; g.font = '700 34px Caveat, cursive'; g.textAlign = 'center'; g.fillText('open me, nana', 128, 44);
  }) }));
  plate.position.set(-.18, .4, .05); door.add(plate);
  // little sparkles that burst out when it opens
  const sparks = [];
  for (let i = 0; i < 46; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 3 ? 0xffd27a : 0xff8fb0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    s.scale.setScalar(rand(.12, .3)); safe.add(s);
    sparks.push({ s, v: new THREE.Vector3(rand(-1.2, 1.2), rand(.4, 2.2), rand(1.2, 3)), d: rand(0, .5) });
  }
  const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe2a8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  burst.position.set(0, .82, .9); safe.add(burst);
  // a little letter propped on top of the safe
  const letter = new THREE.Group(); letter.position.set(.05, 1.92, .05); letter.rotation.set(-.38, .08, -.05); safe.add(letter);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.2, .78, .02), std({ roughness: .8, map: canvasTex(512, 332, (g) => {
    g.fillStyle = '#fff6ea'; g.fillRect(0, 0, 512, 332);
    g.strokeStyle = '#e7cdb4'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 328); g.lineTo(256, 210); g.lineTo(508, 328); g.stroke();
    g.fillStyle = '#7a2238'; g.textAlign = 'center'; g.font = '700 50px Caveat, cursive';
    g.fillText('the PIN you have', 256, 78); g.fillText('been waiting for', 256, 136);
    g.fillStyle = '#b3123a'; g.beginPath(); g.arc(256, 222, 34, 0, 7); g.fill(); heart(g, 236, 200, 40, '#ffd6df');
  }) })), letter);
  const lstand = add(new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .4), std({ color: 0xe2b04a, metalness: .8, roughness: .3 })), letter);
  lstand.position.set(0, -.37, -.12); lstand.rotation.x = .38;
  pickable(safe, 'safe');

  /* ---------- camera ---------- */
  const T = new THREE.Vector3(0, 2.4, 0);
  const dir = new THREE.Vector3();
  let dist = 20, aspect = 1;
  // finger / mouse rotation: one small orbit for the room, one for the safe close-up, one for the garden
  const clamp = THREE.MathUtils.clamp;
  const orbit = (maxYaw, minPitch, maxPitch, home = 0) => ({ yaw: 0, yawT: 0, pitch: home, pitchT: home, maxYaw, minPitch, maxPitch, home });
  const roomTurn = orbit(.62, .16, .95, Math.atan(.46)), safeTurn = orbit(.75, -.18, .6), gardenTurn = orbit(1.2, -.35, .7);
  let pinch = 1, pinchT = 1;
  function turn(o, dYaw, dPitch) { o.yawT = clamp(o.yawT + dYaw, -o.maxYaw, o.maxYaw); o.pitchT = clamp(o.pitchT + dPitch, o.minPitch, o.maxPitch); }
  let glide = .14;                                           // per-frame easing, set from the real frame time in the loop
  function settle(o) { o.yaw += (o.yawT - o.yaw) * glide; o.pitch += (o.pitchT - o.pitch) * glide; }
  function home(o, now) { o.yawT = 0; o.pitchT = o.home; if (now) { o.yaw = 0; o.pitch = o.home; } }
  const par = new THREE.Vector2(), parT = new THREE.Vector2();
  function fit() {
    const w = innerWidth, h = innerHeight; aspect = w / h;
    renderer.setSize(w, h, false); camera.aspect = aspect; camera.updateProjectionMatrix();
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * aspect;
    const needW = aspect < .8 ? 4.6 : 8.2;               // phones see the middle and can swipe sideways
    dist = Math.max(6.1 / tv, needW / th);

  }
  addEventListener('resize', fit); fit();

  // camera state blends between the room view and a close-up of the DVD player or the safe
  let zoom = 0, zoomTo = 0, zoomFrom = 0, zoomT0 = 0, intro = 1, focus = 'dvd';
  const roomPos = new THREE.Vector3(), roomLook = new THREE.Vector3(), dvdPos = new THREE.Vector3(), dvdLook = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  function dvdView() {
    const target = focus === 'safe' ? inside : screen;
    target.getWorldPosition(dvdLook);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(target.getWorldQuaternion(new THREE.Quaternion()));
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * aspect;
    if (focus === 'safe') {
      const d = Math.max(1.5 / th, 1.7 / tv);
      const off = n.multiplyScalar(d).add(new THREE.Vector3(0, d * .28, 0));
      off.applyAxisAngle(new THREE.Vector3().crossVectors(off, UP).normalize(), safeTurn.pitch).applyAxisAngle(UP, safeTurn.yaw);
      dvdPos.copy(dvdLook).add(off);
      return;
    }
    const d = Math.max(1.75 / th, 1.6 / tv);
    dvdLook.y -= .45;                                       // leave room for the buttons below
    dvdPos.copy(dvdLook).addScaledVector(n, d);
  }

  /* ---------- the safe opening, then the land of flowers ---------- */
  let mode = 'room', safeT0 = -1, garden = null, gardenUi = false;
  const flash = document.getElementById('flash');
  const say = (name) => dispatchEvent(new Event(name));
  const nearSafe = () => mode === 'room' && focus === 'safe' && zoomTo === 1 && safeT0 < 0;
  const buildGarden = () => { garden ||= createGarden(renderer, { mobile, words: skyWords }); };
  function zoomSafe(on) {                                    // first tap: come closer (and step back again)
    if (safeT0 >= 0) return;
    focus = 'safe'; zoomFrom = zoom; zoomTo = on ? 1 : 0; zoomT0 = performance.now(); hovered = null;
    if (on) { home(safeTurn, true); setTimeout(buildGarden, 1300); }   // build the garden while she looks at the safe
    say(on ? 'safe:near' : 'safe:far');
  }
  function openSafe() {                                      // second tap: open it
    if (safeT0 >= 0) return;
    buildGarden(); home(safeTurn);
    const close = focus === 'safe' && zoom > .9;
    if (!close) { focus = 'safe'; zoomFrom = zoom; zoomTo = 1; zoomT0 = performance.now(); }
    hovered = null;
    safeT0 = performance.now() - (close ? 600 : 0); say('safe:open');
  }
  function resetSafe() {
    safeT0 = -1; dial.rotation.z = 0; handle.rotation.z = 0; hinge.rotation.y = 0;
    safeLight.intensity = 0; burst.material.opacity = 0; sparks.forEach(p => p.s.material.opacity = 0);
  }
  function animateSafe(now) {
    if (safeT0 < 0) return 0;
    const s = (now - safeT0) / 1000, k = (a, b) => ease(Math.min(1, Math.max(0, (s - a) / (b - a))));
    dial.rotation.z = -k(.9, 2.3) * Math.PI * 4 + Math.sin(s * 40) * .01 * (s > .9 && s < 2.3);
    handle.rotation.z = k(2.3, 2.8) * Math.PI / 2;
    hinge.rotation.y = -k(2.8, 4.0) * 1.95;
    safeLight.intensity = k(2.8, 3.6) * 9;
    sparks.forEach(p => {
      const u = Math.max(0, s - 3.0 - p.d);
      p.s.position.set(0, .82, .8).addScaledVector(p.v, u * .9).add(new THREE.Vector3(0, -u * u * .25, 0));
      p.s.material.opacity = u > 0 ? Math.max(0, 1 - u / 1.8) : 0;
    });
    burst.material.opacity = k(3.4, 4.8); burst.scale.setScalar(.5 + k(3.4, 5.2) * 6);
    if (s > 4.5 && !flash.classList.contains('on')) flash.classList.add('on');
    if (s > 5.4) {                                           // into the garden
      mode = 'garden'; zoom = zoomFrom = zoomTo = 0; focus = 'dvd'; resetSafe();
      home(gardenTurn, true); home(roomTurn, true); pinch = pinchT = 1;
      garden.resize(); garden.start(); gardenUi = false;
      say('garden:enter');
      setTimeout(() => flash.classList.remove('on'), 120);
    }
    return k(3.6, 5.4);                                     // how far the camera pushes into the light
  }
  function leaveGarden() {
    flash.classList.add('on');
    setTimeout(() => { mode = 'room'; say('garden:exit'); flash.classList.remove('on'); }, 900);
  }

  /* ---------- picking, hover, swipe ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let hovered = null, down = null;
  function pickAt(e) {
    ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    for (const hit of ray.intersectObjects(pickables, true)) {
      let o = hit.object; while (o && !o.userData.pick) o = o.parent;
      if (o) return o;
    }
    return null;
  }
  // one finger turns the view, two fingers pinch closer or twist; a tap that does not move picks things
  const fingers = new Map();
  let two = null, lastDrag = 0;
  const active = () => mode === 'garden' ? gardenTurn : nearSafe() ? safeTurn : zoomTo === 0 ? roomTurn : null;
  const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  canvas.addEventListener('pointerdown', e => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) down = { x: e.clientX, y: e.clientY, moved: false };
    else { if (down) down.moved = true; two = fingers.size === 2 ? spread() : null; }
  });
  addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId), o = active();
    if (f) {
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      f.x = e.clientX; f.y = e.clientY;
      if (two && fingers.size === 2) {
        const s = spread(); let da = s.a - two.a;
        if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2;
        if (o) { turn(o, da, 0); lastDrag = performance.now(); }
        if (o === roomTurn) pinchT = clamp(pinchT * two.d / Math.max(1, s.d), .5, 1.12);
        two = s;
      } else if (down && fingers.size === 1) {
        if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
        if (down.moved && o) {
          const k = 1.9 / Math.min(innerWidth, 900);
          turn(o, o === gardenTurn ? dx * k : -dx * k, dy * k * .8);
          lastDrag = performance.now();
        }
      }
    }
    if (e.pointerType === 'mouse') {
      parT.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5);
      if (f || e.target !== canvas) return;
      const o2 = mode === 'room' && (zoomTo === 0 || nearSafe()) ? pickAt(e) : null;
      hovered = zoomTo === 0 ? o2 : null;
      canvas.style.cursor = o2 && (zoomTo === 0 || o2 === safe) ? 'pointer' : 'grab';
    }
  });
  const lift = (e, tap) => {
    if (!fingers.delete(e.pointerId)) return;
    two = null;
    if (fingers.size) return;                                // wait for the last finger
    if (tap && down && !down.moved && mode === 'room') {
      const o = pickAt(e), pick = o && o.userData.pick;
      if (nearSafe()) { if (zoom > .85) pick === 'safe' ? openSafe() : zoomSafe(false); }
      else if (zoomTo === 0 && pick) pick === 'safe' ? zoomSafe(true) : onPick(pick);
    }
    down = null;
  };
  addEventListener('pointerup', e => lift(e, true));
  addEventListener('pointercancel', e => lift(e, false));
  /* ---------- moving the phone turns the view (swiping still works on top of it) ---------- */
  const eul = new THREE.Euler(), qDev = new THREE.Quaternion(), qScr = new THREE.Quaternion(), aim = new THREE.Vector3();
  const qBack = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), Z = new THREE.Vector3(0, 0, 1), rad = THREE.MathUtils.degToRad;
  let held = null, tilting = false;                          // where the phone pointed at the last reading
  function onTilt(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    const angle = screenAngle();
    qDev.setFromEuler(eul.set(rad(e.beta), rad(e.alpha), -rad(e.gamma), 'YXZ')).multiply(qBack).multiply(qScr.setFromAxisAngle(Z, -rad(angle)));
    aim.set(0, 0, -1).applyQuaternion(qDev);                 // the way the back of the phone points
    const next = { yaw: Math.atan2(-aim.x, -aim.z), pitch: Math.asin(clamp(aim.y, -1, 1)), angle };
    const was = held; held = next;
    if (!tilting) { tilting = true; say('tilt:on'); }
    if (!was || was.angle !== angle) return;                 // first reading, or the screen just flipped
    let dy = next.yaw - was.yaw;
    if (dy > Math.PI) dy -= Math.PI * 2; else if (dy < -Math.PI) dy += Math.PI * 2;
    if (Math.abs(aim.y) > .97) dy = 0;                       // lying flat: there is no left or right to read
    const dp = next.pitch - was.pitch, o = active();
    if (!o || Math.abs(dy) > .6 || Math.abs(dp) > .6) return;
    if (o === gardenTurn) turn(o, dy, dp); else turn(o, -dy * 1.5, -dp);
    if (Math.abs(dy) + Math.abs(dp) > .004) lastDrag = performance.now();
  }
  const screenAngle = () => (window.screen.orientation ? window.screen.orientation.angle : window.orientation) || 0;
  async function enableTilt() {                              // must be called from a tap: iPhones ask permission first
    const D = window.DeviceOrientationEvent;
    if (!D || !matchMedia('(pointer: coarse)').matches) return;
    try { if (D.requestPermission && await D.requestPermission() !== 'granted') return; } catch (e) { return; }
    addEventListener('deviceorientation', onTilt);
  }
  document.addEventListener('visibilitychange', () => { held = null; });

  /* ---------- the DVD screen ---------- */
  let lastShot = -1, shotAt = 0;
  function drawScreen(now) {
    const st = film();
    const w = 640, h = 420;
    if (!st.playing) {
      const g = sg, t = now / 1000;
      const bg = g.createRadialGradient(w / 2, h * .45, 20, w / 2, h / 2, w * .7); bg.addColorStop(0, '#2c55d2'); bg.addColorStop(1, '#0b1a5c');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const x = w / 2 + Math.sin(t * .7) * 140, y = h / 2 + Math.sin(t * .53) * 90;
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'italic 800 84px Fraunces, serif'; g.fillText('DVD', x, y + 10);
      g.font = '700 18px Nunito, sans-serif'; g.globalAlpha = .75; g.fillText('F O R   N A N A', x, y + 44); g.globalAlpha = 1;
    } else {
      if (st.shot !== lastShot) { lastShot = st.shot; shotAt = now; }
      const img = photos[st.shot % photos.length], k = Math.min(1, (now - shotAt) / 4200);
      sg.fillStyle = '#000'; sg.fillRect(0, 0, w, h);
      const s = 1.04 + k * .12;
      sg.save(); sg.globalAlpha = Math.min(1, (now - shotAt) / 700);
      sg.translate(w / 2 - k * 14, h / 2 - k * 10); sg.scale(s, s); cover(sg, img, -w / 2, -h / 2, w, h); sg.restore();
      sg.globalAlpha = 1;
      sg.font = '700 26px Nunito, sans-serif'; sg.textAlign = 'center'; sg.lineWidth = 6; sg.strokeStyle = 'rgba(0,0,0,.6)'; sg.fillStyle = '#fff';
      const cap = captions[st.shot] || ''; sg.strokeText(cap, w / 2, h - 46); sg.fillText(cap, w / 2, h - 46);
      const m = String(st.secs / 60 | 0).padStart(2, '0'), sc = String(st.secs % 60).padStart(2, '0');
      sg.font = '700 18px monospace'; sg.textAlign = 'right'; sg.fillStyle = 'rgba(0,0,0,.45)'; sg.fillRect(w - 128, h - 34, 118, 26);
      sg.fillStyle = '#fff'; sg.fillText(`00:${m}:${sc}`, w - 16, h - 15);
    }
    const sh = sg.createLinearGradient(0, 0, w, h); sh.addColorStop(0, 'rgba(255,255,255,.14)'); sh.addColorStop(.4, 'rgba(255,255,255,0)');
    sg.fillStyle = sh; sg.fillRect(0, 0, w, h);
    screenTex.needsUpdate = true;
  }

  /* ---------- loop ---------- */
  let t0 = performance.now(), prev = t0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(.25, Math.max(0, (now - prev) / 1000)); prev = now; glide = 1 - Math.exp(-dt * 9);
    if (mode === 'garden') {
      if (!fingers.size && now - lastDrag > 2500) { const b = Math.exp(-dt * 1.8); gardenTurn.yawT *= b; gardenTurn.pitchT *= b; }   // drift back to the path
      settle(gardenTurn);
      const tg = garden.update(now, gardenTurn);
      if (tg > 30 && !gardenUi) { gardenUi = true; say('garden:ui'); }
      renderer.render(garden.scene, garden.camera);
      return;
    }
    const t = (now - t0) / 1000;
    intro = Math.max(0, 1 - t / 3.2);
    par.lerp(parT, .05);
    settle(roomTurn); settle(safeTurn); pinch += (pinchT - pinch) * glide;
    dir.set(Math.sin(roomTurn.yaw) * Math.cos(roomTurn.pitch), Math.sin(roomTurn.pitch), Math.cos(roomTurn.yaw) * Math.cos(roomTurn.pitch));
    // turning also slides along the desk, so a phone can reach the things at the sides
    const halfView = dist * pinch * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect;
    const panX = roomTurn.yaw / roomTurn.maxYaw * Math.max(0, 7.4 - halfView);
    // room view: slow settle-in dolly, a gentle idle sway and mouse parallax
    const sway = Math.sin(t * .25) * .12;
    roomLook.copy(T).add(new THREE.Vector3(panX * .92 + par.x * .3, -par.y * .2, 0));
    roomPos.copy(T).addScaledVector(dir, dist * pinch * (1 - ease(intro) * .25)).add(new THREE.Vector3(panX + sway - par.x * .9, par.y * .6 + ease(intro) * 1.2, 0));
    if (zoomTo !== zoomFrom) { const k = Math.min(1, (now - zoomT0) / 1100); zoom = zoomFrom + (zoomTo - zoomFrom) * ease(k); if (k === 1) zoomFrom = zoomTo; }
    if (zoom > 0) dvdView();
    const push = animateSafe(now);
    if (mode === 'garden') return;
    camera.position.lerpVectors(roomPos, dvdPos, zoom);
    if (push > 0) camera.position.lerp(dvdLook, push * .9);
    const look = new THREE.Vector3().lerpVectors(roomLook, dvdLook, zoom);
    camera.lookAt(look);

    bulbs.forEach(b => { b.s.material.opacity = .55 + .45 * Math.sin(t * b.sp + b.ph); });
    flames.forEach(f => {
      const n = Math.sin(t * 13 + f.ph) * .5 + Math.sin(t * 7.3 + f.ph * 2) * .5;
      f.f.scale.set(.28 + n * .03, .48 + n * .06, 1); f.pl.intensity = 3.2 + n * .7; f.halo.material.opacity = .38 + n * .07;
    });
    pickables.forEach(o => { o.position.y += ((o === hovered ? .14 : 0) + o.userData.baseY - o.position.y) * .15; });
    drawScreen(now);
    renderer.render(scene, camera);
  });

  return {
    reveal() { t0 = performance.now(); },
    zoomDvd(on) { focus = 'dvd'; zoomFrom = zoom; zoomTo = on ? 1 : 0; zoomT0 = performance.now(); hovered = null; },
    openSafe, zoomSafe, enableTilt,
    leaveGarden,
    replayGarden() { garden?.start(); gardenUi = false; },
  };
}

window.Room3D = { create };
dispatchEvent(new Event('room3d-ready'));
