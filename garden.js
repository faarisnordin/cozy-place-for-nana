// A Cozy Place for Nana: the land of flowers, reached through the safe in the room.
// A garden that never wilts: the camera spirals down from a sunset sky into a field of
// roses, peonies, marigolds and ferns, glides low through them, night falls with stars and
// a rising moon, and fireflies gather in the sky into "for you" with little hearts.
// Every flower is painted on a canvas here (no image files), then drawn as instanced billboards.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = x => Math.min(1, Math.max(0, x));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ================= the flower atlas (8 × 4 cells of 256px) ================= */
const COLS = 8, ROWS = 4, CELL = 256;
function petalPath(g, len, wid, ruffle = 0) {
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(-wid, -len * .25, -wid * 1.05, -len * .85, -wid * .3, -len);
  if (ruffle) { for (let i = 1; i <= 4; i++) g.quadraticCurveTo(-wid * .3 + (wid * .6) * (i - .5) / 4, -len - ruffle * (i % 2 ? 1 : -.4), -wid * .3 + (wid * .6) * i / 4, -len); }
  else g.quadraticCurveTo(0, -len * 1.06, wid * .3, -len);
  g.bezierCurveTo(wid * 1.05, -len * .85, wid, -len * .25, 0, 0);
  g.closePath();
}
function shadedPetal(g, len, wid, h, s, l, ruffle) {
  petalPath(g, len, wid, ruffle);
  const gr = g.createLinearGradient(0, 0, 0, -len);
  gr.addColorStop(0, `hsl(${h},${s}%,${Math.max(6, l - 26)}%)`);
  gr.addColorStop(.55, `hsl(${h},${s}%,${l}%)`);
  gr.addColorStop(1, `hsl(${h},${Math.max(0, s - 12)}%,${Math.min(97, l + 14)}%)`);
  g.fillStyle = gr; g.fill();
  g.strokeStyle = `hsla(${h},${s}%,${Math.min(98, l + 25)}%,.35)`; g.lineWidth = 1.2; g.stroke();
}
function inCell(g, i, draw) {
  const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL;
  g.save(); g.beginPath(); g.rect(x, y, CELL, CELL); g.clip(); g.translate(x + CELL / 2, y + CELL / 2);
  g.shadowColor = 'rgba(30,0,10,.45)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
  draw(g);
  // light it like a real bloom: soft sun from the upper left, a deep cupped centre, fine petal texture
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.globalCompositeOperation = 'source-atop';
  const sun = g.createRadialGradient(-50, -60, 10, 0, 0, 150);
  sun.addColorStop(0, 'rgba(255,245,225,.30)'); sun.addColorStop(.45, 'rgba(255,240,220,0)'); sun.addColorStop(1, 'rgba(40,0,15,.38)');
  g.fillStyle = sun; g.fillRect(-128, -128, 256, 256);
  const cup = g.createRadialGradient(0, 0, 0, 0, 0, 46);
  cup.addColorStop(0, 'rgba(30,0,10,.35)'); cup.addColorStop(1, 'rgba(30,0,10,0)');
  g.fillStyle = cup; g.fillRect(-128, -128, 256, 256);
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * 6.28, r = Math.random() * 120;
    g.strokeStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '40,0,10'},${rand(.04, .1)})`; g.lineWidth = rand(.6, 1.6);
    g.beginPath(); g.moveTo(Math.cos(a) * r * .3, Math.sin(a) * r * .3); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  g.restore();
}
function rose(g, h, s, l) {
  const rings = [[7, 112, 88], [6, 92, 72], [6, 72, 58], [5, 54, 44], [4, 38, 32], [3, 24, 22]];
  rings.forEach(([n, len, wid], k) => {
    for (let i = 0; i < n; i++) {
      g.save(); g.rotate(i / n * Math.PI * 2 + k * .55 + rand(-.12, .12));
      shadedPetal(g, len, wid, h, s, l - k * 3); g.restore();
    }
  });
  g.shadowBlur = 0; g.strokeStyle = `hsla(${h},${s}%,${Math.max(5, l - 30)}%,.8)`; g.lineWidth = 3;
  for (let r = 4; r < 22; r += 5) { g.beginPath(); g.arc(rand(-2, 2), rand(-2, 2), r, rand(0, 3), rand(3.5, 6)); g.stroke(); }
}
function peony(g, h, s, l) {
  for (let k = 0; k < 90; k++) {
    const r = Math.sqrt(Math.random()) * 70, a = rand(0, 7);
    g.save(); g.translate(Math.cos(a) * r * .4, Math.sin(a) * r * .4); g.rotate(a + Math.PI / 2 + rand(-.4, .4));
    shadedPetal(g, 70 - r * .45 + rand(0, 20), 34 + rand(0, 14), h, s, l + (70 - r) * .12 - 6, 7); g.restore();
  }
}
function marigold(g, h, l) {
  for (let k = 0; k < 7; k++) {
    const n = 22 - k * 2, len = 112 - k * 14;
    for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2 + k * .3); shadedPetal(g, len, 15, h + rand(-4, 4), 92, l - k * 2, 5); g.restore(); }
  }
  g.fillStyle = `hsl(${h - 8},90%,${l - 25}%)`; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill();
}
function dahlia(g, h, s, l) {
  for (let k = 0; k < 6; k++) {
    const n = 16 - k, len = 114 - k * 17;
    for (let i = 0; i < n; i++) {
      g.save(); g.rotate(i / n * Math.PI * 2 + k * .4);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-16, -len * .6, 0, -len); g.quadraticCurveTo(16, -len * .6, 0, 0);
      const gr = g.createLinearGradient(0, 0, 0, -len); gr.addColorStop(0, `hsl(${h},${s}%,${l - 24}%)`); gr.addColorStop(1, `hsl(${h},${s - 8}%,${l + 12}%)`);
      g.fillStyle = gr; g.fill(); g.restore();
    }
  }
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
}
function cosmos(g, h, s, l) {
  for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * Math.PI * 2); shadedPetal(g, 112, 40, h, s, l, 6); g.restore(); }
  g.shadowBlur = 0; g.fillStyle = '#f3c63c';
  for (let i = 0; i < 40; i++) { const r = Math.sqrt(Math.random()) * 18, a = rand(0, 7); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6, 0, 7); g.fill(); }
}
function daisy(g) {
  for (let i = 0; i < 18; i++) { g.save(); g.rotate(i / 18 * Math.PI * 2); shadedPetal(g, 108, 15, 40, 20, 92); g.restore(); }
  g.shadowBlur = 0; const gr = g.createRadialGradient(-4, -4, 2, 0, 0, 22); gr.addColorStop(0, '#ffe36b'); gr.addColorStop(1, '#d99a1c');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
}
function ranunculus(g, h, s, l) {
  for (let r = 110; r > 8; r -= 9) {
    const gr = g.createRadialGradient(0, -r * .2, r * .2, 0, 0, r);
    gr.addColorStop(0, `hsl(${h},${s}%,${l + 10 - r * .1}%)`); gr.addColorStop(1, `hsl(${h},${s}%,${l - 14}%)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, r * .05, r, r * .92, 0, 0, 7); g.fill();
  }
}
function fern(g, hue) {
  g.shadowBlur = 4; g.rotate(rand(-.2, .2));
  g.strokeStyle = '#3d6b2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 125); g.quadraticCurveTo(14, 0, -4, -122); g.stroke();
  for (let i = 0; i < 22; i++) {
    const t = i / 22, y = 118 - t * 236, x = 14 * (1 - t) * Math.sin(t * 3), len = 70 * Math.sin(Math.PI * (t * .9 + .08));
    [-1, 1].forEach(sd => {
      g.save(); g.translate(x, y); g.rotate(sd * (1.1 - t * .4));
      for (let j = 0; j < 7; j++) { const u = j / 7; g.fillStyle = `hsl(${hue},${55 + u * 10}%,${26 + u * 14}%)`; g.beginPath(); g.ellipse(0, -len * u - 4, 6 * (1 - u * .6), 9 * (1 - u * .5), 0, 0, 7); g.fill(); }
      g.restore();
    });
  }
}
function leaves(g) {
  for (let i = 0; i < 5; i++) {
    g.save(); g.rotate(rand(-1.2, 1.2) + Math.PI); g.translate(0, -10);
    const gr = g.createLinearGradient(0, 0, 0, -120); gr.addColorStop(0, '#24481b'); gr.addColorStop(1, '#6f9e3b');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-38, -60, 0, -122); g.quadraticCurveTo(38, -60, 0, 0); g.fill();
    g.strokeStyle = 'rgba(200,230,150,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -118); g.stroke(); g.restore();
  }
}
// cells 0..27 are flowers (with how often each appears), 28..29 ferns, 30..31 leaves
const KINDS = [];
function buildAtlas() {
  const c = document.createElement('canvas'); c.width = COLS * CELL; c.height = ROWS * CELL;
  const g = c.getContext('2d');
  const jobs = [
    [g => rose(g, 352, 82, 40), 5], [g => rose(g, 348, 85, 30), 5], [g => rose(g, 358, 88, 46), 4], [g => rose(g, 340, 70, 62), 3],
    [g => rose(g, 345, 60, 74), 3], [g => rose(g, 30, 25, 90), 2], [g => rose(g, 8, 88, 54), 3], [g => rose(g, 335, 75, 52), 3],
    [g => peony(g, 345, 70, 72), 4], [g => peony(g, 350, 60, 80), 3], [g => peony(g, 330, 70, 62), 3], [g => peony(g, 20, 30, 92), 2],
    [g => marigold(g, 24, 56), 4], [g => marigold(g, 32, 58), 3], [g => marigold(g, 44, 58), 2], [g => ranunculus(g, 14, 85, 60), 3],
    [g => dahlia(g, 330, 82, 46), 3], [g => dahlia(g, 348, 90, 40), 3], [g => dahlia(g, 290, 55, 50), 2], [g => ranunculus(g, 350, 80, 56), 3],
    [g => cosmos(g, 335, 80, 66), 3], [g => cosmos(g, 350, 85, 50), 3], [g => cosmos(g, 0, 85, 42), 3], [g => daisy(g), 3],
    [g => daisy(g), 2], [g => rose(g, 352, 82, 36), 4], [g => peony(g, 355, 75, 55), 3], [g => cosmos(g, 270, 45, 60), 2],
    [g => fern(g, 105), 0], [g => fern(g, 95), 0], [g => leaves(g), 0], [g => leaves(g), 0]
  ];
  jobs.forEach(([draw, weight], i) => { inCell(g, i, draw); for (let k = 0; k < weight; k++) KINDS.push(i); });
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  return t;
}

/* ================= shaders ================= */
const FOG = `uniform vec3 uFogColor; uniform float uFogNear, uFogFar; varying float vFog;`;
const skyVS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w; }`;
const skyFS = `
uniform float uNight; uniform vec3 uSunDir; varying vec3 vDir;
void main(){
  float h = vDir.y;
  vec3 dHor = vec3(1.0,.74,.46), dMid = vec3(.97,.47,.40), dTop = vec3(.52,.40,.62);
  vec3 nHor = vec3(.18,.18,.30), nMid = vec3(.07,.09,.18), nTop = vec3(.02,.03,.08);
  float t1 = smoothstep(-.02,.16,h), t2 = smoothstep(.14,.7,h);
  vec3 day = mix(mix(dHor,dMid,t1),dTop,t2), night = mix(mix(nHor,nMid,t1),nTop,t2);
  vec3 c = mix(day, night, uNight);
  float sun = max(dot(vDir,uSunDir),0.);
  c += vec3(1.,.72,.42) * (pow(sun,10.)*.45 + pow(sun,600.)*1.6) * (1.-uNight);
  gl_FragColor = vec4(c,1.);
}`;
const groundVS = `${FOG} varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mv = viewMatrix*w; vFog = 0.; gl_Position = projectionMatrix*mv; }`;
const groundFS = `${FOG}
uniform float uNight; varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5, s=0.; mat2 m=mat2(.8,-.6,.6,.8); for(int i=0;i<5;i++){ s+=a*noise(p); p=m*p*2.03; a*=.5; } return s*1.03; }
void main(){
  vec2 p = vW.xz;
  float drift = fbm(p*.045);                                    // drifts of colour, like rows in a flower farm
  vec3 green = mix(vec3(.20,.40,.11), vec3(.36,.54,.17), noise(p*.3));
  vec2 cell = floor(p*3.2); float r = hash(cell), q = hash(cell+17.3);
  vec2 f = fract(p*3.2)-.5;
  vec3 fc = q<.34 ? vec3(.80,.08,.17) : q<.55 ? vec3(.93,.38,.55) : q<.70 ? vec3(.95,.90,.88) : q<.84 ? vec3(.95,.45,.16) : vec3(.78,.16,.46);
  if (drift > .62) fc = mix(fc, vec3(.96,.93,.9), .6);
  if (drift < .3) fc = mix(fc, vec3(.85,.1,.15), .5);
  float dens = smoothstep(.25,.75,drift*1.15);
  float dist = length(vW - cameraPosition);
  float spot = step(r, .35 + dens*.5) * smoothstep(.42,.22,length(f));
  float detail = 1. - smoothstep(12., 60., dist);
  vec3 avg = mix(green, mix(vec3(.80,.12,.20), vec3(.92,.86,.84), smoothstep(.55,.8,drift)), .08 + dens*.24);
  vec3 col = mix(avg, mix(green, fc, spot), detail);
  col *= mix(vec3(1.06,.95,.86), vec3(.22,.24,.38), uNight);
  float fog = smoothstep(uFogNear, uFogFar, dist);           // per pixel: the ground is one huge plane
  gl_FragColor = vec4(mix(col, uFogColor, fog), 1.);
}`;
const grassVS = `${FOG}
attribute vec3 aOffset; attribute vec4 aParams;
uniform float uTime; varying float vY; varying float vShade;
void main(){
  float h=aParams.x, w=aParams.y, a=aParams.z, ph=aParams.w;
  vec3 p = position; float y = p.y;
  p.x *= w*(1.-y*.88); p.y *= h;
  float bend = y*y;
  float wind = sin(uTime*1.5 + aOffset.x*.3 + aOffset.z*.22 + ph)*.16 + sin(uTime*3.3+ph*3.)*.04;
  float c=cos(a), s=sin(a);
  vec3 q = vec3(p.x*c, p.y, p.x*s);
  q.x += (wind+.1)*bend*h; q.z += wind*.5*bend*h;
  vec4 mv = viewMatrix*vec4(q+aOffset,1.);
  vFog = smoothstep(uFogNear,uFogFar,-mv.z); vY=y; vShade=fract(ph*7.31);
  gl_Position = projectionMatrix*mv;
}`;
const grassFS = `${FOG}
uniform float uNight; varying float vY; varying float vShade;
void main(){
  vec3 base = vec3(.07,.17,.05), tip = mix(vec3(.40,.60,.17), vec3(.62,.70,.26), vShade);
  vec3 col = mix(base, tip, smoothstep(0.,1.,vY));
  col += vec3(.30,.14,.03)*vY*(1.-uNight)*.55;
  col *= mix(vec3(1.), vec3(.22,.30,.46), uNight);
  gl_FragColor = vec4(mix(col,uFogColor,vFog),1.);
}`;
const flowerVS = `${FOG}
attribute vec3 aOffset; attribute vec4 aParams;
uniform float uTime, uGrow; varying vec2 vUv; varying float vLit;
void main(){
  float size=aParams.x, cell=aParams.y, ph=aParams.z, delay=aParams.w;
  float g = smoothstep(delay, delay+.35, uGrow);              // flowers bloom open as she arrives
  vec3 c = aOffset;
  c.x += sin(uTime*1.2+ph)*.05*c.y; c.z += cos(uTime*.9+ph)*.03*c.y;
  vec4 mv = viewMatrix*vec4(c,1.);
  float r = cos(ph*3.)*.25;
  vec2 corner = position.xy * size * g;
  mv.xy += vec2(corner.x*cos(r)-corner.y*sin(r), corner.x*sin(r)+corner.y*cos(r));
  vFog = smoothstep(uFogNear,uFogFar,-mv.z);
  float col = mod(cell, ${COLS}.), row = floor(cell / ${COLS}.);
  vUv = vec2((col + uv.x) / ${COLS}., 1. - (row + 1. - uv.y) / ${ROWS}.);
  vLit = fract(ph*13.7);
  gl_Position = projectionMatrix*mv;
}`;
const flowerFS = `${FOG}
uniform sampler2D uAtlas; uniform float uNight, uTime; varying vec2 vUv; varying float vLit;
void main(){
  vec4 t = texture2D(uAtlas, vUv);
  if (t.a < .5) discard;
  vec3 col = t.rgb * mix(vec3(1.08,.96,.88), vec3(.55,.48,.78), uNight);
  col += t.rgb * uNight * .32;                                   // the night garden glows softly
  float sparkle = pow(max(0., sin(uTime*2.3 + vLit*40.)), 30.) * uNight;
  col += vec3(1.,.95,1.) * sparkle * .8;
  gl_FragColor = vec4(mix(col,uFogColor,vFog), 1.);
}`;
const pointsVS = `
attribute vec3 aStart; attribute vec2 aTarget; attribute vec3 aRand;
uniform float uTime, uForm, uScale, uPix; uniform vec3 uCenter, uRight, uUp;
varying float vA; varying float vTw;
void main(){
  float d = aRand.x * .45;
  float k = smoothstep(d, d + .55, uForm);
  vec3 wander = aStart + vec3(sin(uTime*.6 + aRand.y*9.)*1.6, sin(uTime*.8 + aRand.z*7.)*.7, cos(uTime*.5 + aRand.y*5.)*1.6);
  vec3 tgt = uCenter + uRight*aTarget.x*uScale + uUp*aTarget.y*uScale;
  tgt += vec3(sin(uTime*2.+aRand.y*20.), cos(uTime*1.7+aRand.z*20.), 0.)*.03;
  vec3 p = mix(wander, tgt, k*k*(3.-2.*k));
  vec4 mv = modelViewMatrix*vec4(p,1.);
  vTw = .55 + .45*sin(uTime*(3.+aRand.z*4.) + aRand.y*30.);
  vA = mix(.65, 1., k);
  gl_PointSize = uPix * (1.1 + aRand.z) * (30. / -mv.z);
  gl_Position = projectionMatrix*mv;
}`;
const pointsFS = `
uniform float uNight; uniform vec3 uColor; varying float vA; varying float vTw;
void main(){
  vec2 c = gl_PointCoord - .5; float r = length(c);
  float a = smoothstep(.5, 0., r); a = a*a;
  float star = max(0., 1. - abs(c.x)*14.) * smoothstep(.5,0.,abs(c.y)) + max(0., 1. - abs(c.y)*14.) * smoothstep(.5,0.,abs(c.x));
  gl_FragColor = vec4(uColor, (a + star*.35) * vA * vTw * uNight);
}`;

/* ================= the garden ================= */
export function createGarden(renderer, { mobile, words = 'for you' }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, .05, 2000);
  const U = {
    uTime: { value: 0 }, uNight: { value: 0 }, uGrow: { value: 0 },
    uFogColor: { value: new THREE.Color() }, uFogNear: { value: 18 }, uFogFar: { value: 170 }
  };
  const SUN = new THREE.Vector3(.12, .05, -1).normalize();

  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false,
    uniforms: { uNight: U.uNight, uSunDir: { value: SUN } }
  }));
  sky.renderOrder = -2; scene.add(sky);

  // stars
  {
    const n = 2600, pos = new Float32Array(n * 3), start = new Float32Array(n * 3), tg = new Float32Array(n * 2), rnd = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), e = Math.asin(rand(.04, 1)), r = 800;
      start.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
      rnd.set([0, rand(0, 1), rand(0, .8)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
    g.setAttribute('aTarget', new THREE.BufferAttribute(tg, 2)); g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 3));
    const m = new THREE.ShaderMaterial({ vertexShader: pointsVS.replace('vec3 wander = aStart + vec3(sin(uTime*.6 + aRand.y*9.)*1.6, sin(uTime*.8 + aRand.z*7.)*.7, cos(uTime*.5 + aRand.y*5.)*1.6);', 'vec3 wander = aStart + cameraPosition;'),
      fragmentShader: pointsFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uNight: U.uNight, uForm: { value: 0 }, uScale: { value: 0 }, uPix: { value: 70 * renderer.getPixelRatio() }, uCenter: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(1, 1, 1) } } });
    const stars = new THREE.Points(g, m); stars.frustumCulled = false; stars.renderOrder = -1; scene.add(stars);
  }

  // the moon
  const moonTex = new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const glow = g.createRadialGradient(128, 128, 20, 128, 128, 128); glow.addColorStop(0, 'rgba(255,255,240,1)'); glow.addColorStop(.28, 'rgba(255,252,235,1)'); glow.addColorStop(.32, 'rgba(230,235,255,.35)'); glow.addColorStop(1, 'rgba(200,210,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(200,200,190,.35)'; [[110, 115, 9], [140, 135, 6], [125, 145, 5], [145, 108, 4]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    return c;
  })());
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  moon.scale.setScalar(70); scene.add(moon);

  // the ground: drifts of tiny flowers that go on to the horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.ShaderMaterial({ vertexShader: groundVS, fragmentShader: groundFS, uniforms: U }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  // grass, grown in tufts
  {
    const blade = new THREE.PlaneGeometry(1, 1, 1, 4); blade.translate(0, .5, 0);
    const g = new THREE.InstancedBufferGeometry(); g.index = blade.index; g.attributes.position = blade.attributes.position; g.attributes.uv = blade.attributes.uv;
    const n = mobile ? 55000 : 140000, off = new Float32Array(n * 3), prm = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const tx = rand(-24, 24), tz = rand(-70, 14), k = Math.random() * 6 | 0;   // tuft centre
      for (let j = 0; j < 1 && i < n; j++) {
        off.set([tx + rand(-.25, .25), 0, tz + rand(-.25, .25)], i * 3);
        prm.set([rand(.35, .8) * smooth(24, 15, Math.abs(tx)) * smooth(-70, -58, tz) * smooth(14, 8, tz), rand(.035, .06), rand(0, Math.PI), rand(0, 6.28) + k], i * 4);
      }
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3)); g.setAttribute('aParams', new THREE.InstancedBufferAttribute(prm, 4));
    g.instanceCount = n;
    const grass = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: grassVS, fragmentShader: grassFS, uniforms: U, side: THREE.DoubleSide }));
    grass.frustumCulled = false; scene.add(grass);
  }

  // the flowers
  const atlas = buildAtlas();
  {
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
    const n = mobile ? 5000 : 11000, off = new Float32Array(n * 3), prm = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = rand(-24, 24) * Math.sqrt(Math.random()), z = rand(-70, 14), foliage = Math.random() < .12;
      const nearPath = Math.abs(x) < 3 && z < 2 && z > -40;
      const size = foliage ? rand(.55, 1.0) : rand(.28, .62) * (nearPath ? 1.25 : 1);
      off.set([x, foliage ? rand(.25, .45) : rand(.42, .9), z], i * 3);
      prm.set([size, foliage ? 28 + (Math.random() * 4 | 0) : KINDS[Math.random() * KINDS.length | 0], rand(0, 6.28), clamp01((12 - z) / 76) * .6 + rand(0, .2)], i * 4);
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3)); g.setAttribute('aParams', new THREE.InstancedBufferAttribute(prm, 4));
    g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ vertexShader: flowerVS, fragmentShader: flowerFS, uniforms: { ...U, uAtlas: { value: atlas } }, side: THREE.DoubleSide });
    m.alphaToCoverage = true;
    const flowers = new THREE.Mesh(g, m); flowers.frustumCulled = false; scene.add(flowers);
  }

  // fireflies that gather into "for you" and hearts
  const END = new THREE.Vector3(0, 1.2, -36), ENDDIR = new THREE.Vector3(0, .42, -1).normalize();
  const fly = (() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 560; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '230px "Great Vibes", cursive'; g.fillText(words, 600, 280);
    const hrt = new Path2D('M12 21s-7-4.4-9.5-9C.8 8.6 3 5 6.5 5c2 0 3.6 1.2 5.5 3.2C13.9 6.2 15.5 5 17.5 5 21 5 23.2 8.6 21.5 12 19 16.6 12 21 12 21z');
    g.strokeStyle = '#fff'; g.lineWidth = 1.6;
    [[90, 150, 4.2], [1080, 120, 4.6], [150, 420, 3.2], [1040, 420, 3.6], [610, 60, 2.6], [330, 470, 2.4], [860, 480, 2.6], [40, 300, 2.2], [1150, 280, 2.2]].forEach(([x, y, s]) => {
      g.save(); g.translate(x - 12 * s, y - 13 * s); g.scale(s, s); g.stroke(hrt); g.restore();
    });
    const d = g.getImageData(0, 0, 1200, 560).data, pts = [];
    for (let y = 0; y < 560; y += 3) for (let x = 0; x < 1200; x += 3) if (d[(y * 1200 + x) * 4 + 3] > 140) pts.push([(x - 600) / 1200, (280 - y) / 1200]);
    const n = Math.min(pts.length, mobile ? 2600 : 4200);
    pts.sort(() => Math.random() - .5);
    const total = n + 900;                                   // plus drifting sparkles that never settle
    const start = new Float32Array(total * 3), tg = new Float32Array(total * 2), rnd = new Float32Array(total * 3);
    for (let i = 0; i < total; i++) {
      start.set([rand(-14, 14), rand(.3, 9), END.z + rand(-26, 18)], i * 3);
      if (i < n) tg.set(pts[i], i * 2); else tg.set([NaN, NaN], i * 2);
      rnd.set([i < n ? rand(0, 1) : 99, rand(0, 1), rand(0, .9)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3));
    geo.setAttribute('aStart', new THREE.BufferAttribute(start, 3)); geo.setAttribute('aTarget', new THREE.BufferAttribute(tg, 2)); geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 3));
    const mat = new THREE.ShaderMaterial({
      vertexShader: pointsVS.replace('vec3 p = mix(wander, tgt, k*k*(3.-2.*k));', 'vec3 p = aRand.x > 9. ? wander : mix(wander, tgt, k*k*(3.-2.*k));'),
      fragmentShader: pointsFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uNight: U.uNight, uForm: { value: 0 }, uScale: { value: 20 }, uPix: { value: 5.5 * renderer.getPixelRatio() },
        uCenter: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uColor: { value: new THREE.Color('#fff3d6') } }
    });
    const p = new THREE.Points(geo, mat); p.frustumCulled = false; scene.add(p);
    return mat;
  })();

  /* ---------- camera choreography ---------- */
  let aspect = 1;
  function resize() { aspect = innerWidth / innerHeight; camera.aspect = aspect; camera.fov = aspect < .8 ? 62 : 52; camera.updateProjectionMatrix(); }
  resize(); addEventListener('resize', resize);

  const S = new THREE.Vector3(0, 0, -6);
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  const dayHor = new THREE.Color(1.0, .74, .46), nightHor = new THREE.Color(.18, .18, .30);
  let t0 = performance.now(), last = t0;
  function placeText() {
    // the words float in the sky in front of the final view, as wide as the screen allows
    const right = new THREE.Vector3().crossVectors(ENDDIR, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, ENDDIR).normalize();
    const D = 30, halfW = D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect;
    fly.uniforms.uCenter.value.copy(END).addScaledVector(ENDDIR, D).addScaledVector(up, aspect < .8 ? 2.2 : 1.2);
    fly.uniforms.uRight.value.copy(right); fly.uniforms.uUp.value.copy(up);
    fly.uniforms.uScale.value = halfW * 2 * (aspect < .8 ? 1.45 : .8);
  }
  function update(now, turn) {
    const tg = (now - t0) / 1000; last = now;
    U.uTime.value = now / 1000;
    U.uGrow.value = clamp01(tg / 9);
    const night = smooth(16, 24, tg); U.uNight.value = night;
    U.uFogColor.value.copy(dayHor).lerp(nightHor, night);
    U.uFogNear.value = 40 + camera.position.y * 3; U.uFogFar.value = 260 - night * 80 + camera.position.y * 9;
    fly.uniforms.uForm.value = clamp01((tg - 23.5) / 6);

    if (tg < 8.5) {                                            // spiral down from the sky into her garden
      const k = ease(tg / 8.5), th = Math.PI * 1.35 * (1 - k);
      const r = 2 + 24 * (1 - k), h = 1.2 + 19 * Math.pow(1 - k, 1.5);
      pos.set(S.x + Math.sin(th) * r, h, S.z + Math.cos(th) * r);
      look.set(0, 0, -70).lerp(tmp.set(0, 1.0, -22), k);
    } else if (tg < 21) {                                      // glide low through the flowers
      const k = ease(clamp01((tg - 8.5) / 12.5));
      pos.set(Math.sin(tg * .32) * .5, 1.2 + Math.sin(tg * 1.1) * .07, -4 - 32 * k);
      const lift = smooth(15, 21, tg);
      look.copy(pos).add(tmp.set(Math.sin(tg * .32 + .6) * .3, -.25 + lift * 1.92, -4.5));
    } else {                                                   // stay, looking up at the night sky
      pos.set(Math.sin(tg * .32) * .5 * Math.max(0, 1 - (tg - 21) / 4), 1.2 + Math.sin(tg * .6) * .04, -36);
      look.copy(pos).addScaledVector(ENDDIR, 10).add(tmp.set(Math.sin(tg * .15) * .4, 0, 0));
    }
    camera.position.copy(pos); camera.lookAt(look);
    if (turn) { camera.rotateOnWorldAxis(camera.up, turn.yaw); camera.rotateX(turn.pitch); }   // she can look around
    sky.position.copy(camera.position);
    // the moon rises in the evening
    const me = .03 + night * .42, ma = .5;
    moon.position.copy(camera.position).add(tmp.set(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me)).multiplyScalar(700));
    moon.material.opacity = smooth(.15, .8, night);
    return tg;
  }

  return {
    scene, camera, update,
    start() { t0 = performance.now(); placeText(); },
    resize() { resize(); placeText(); },
    get time() { return (last - t0) / 1000; }
  };
}
