/* The 3D home page (homePage: "3d" in js/config.js): the house, drawn with WebGL 2 and no libraries, and the page's behaviour.
   Markup: tools/home3d.mjs. Styles: css/home3d.css. Prices, times and the founding offer come from js/config.js.
   The waitlist form is bindWaitlist() in js/site.js. Without WebGL the page shows a still picture and everything else works.
   Whole-line comments are dropped from js/home3d.min.js: edit this file, then run `node tools/build.mjs`. */
(function(){
"use strict";
/* Nest & Rest: the 3D home. Plain WebGL2, no library.
   One rounded-block mesh, drawn many times. Every piece of furniture is a list of blocks, so prices and rooms can drive it. */
const Home3D = (canvas, small, s0 = { season: "winter" }) => {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const CELL = 3.4, MAX = 1400, F = 18;
  // ---------- shaders ----------
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 a0; layout(location=1) in vec4 a1;
  layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2; layout(location=5) in vec4 i3; layout(location=6) in vec2 i4;
  uniform mat4 uVP; uniform vec2 uOff;
  out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vM;
  vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
  void main(){
    float R=i0.w, r=i1.w; vec3 h=i1.xyz;
    vec2 xz=(a0.zw*(h.xz-R)+a0.xy*(R-r+r*a1.x))*a1.w;
    vec3 p=vec3(xz.x, a1.z*(h.y-r)+r*a1.y, xz.y);
    vP=rot(i2,p)+i0.xyz; vN=rot(i2,vec3(a0.x*a1.x,a1.y,a0.y*a1.x)); vC=i3; vM=i4;
    gl_Position=uVP*vec4(vP,1.); gl_Position.xy+=uOff*gl_Position.w;
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vM; out vec4 o;
  uniform sampler2DShadow uSh; uniform mat4 uLM; uniform vec3 uSun,uSunC,uSkyC,uGndC,uCam,uBg; uniform float uNight,uT,uTex; uniform vec4 uRoom[16]; uniform vec4 uLamp[4]; uniform vec4 uRect; uniform sampler2D uMask; uniform float uPlay,uFog;
  float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float ns(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float shade(vec3 p, vec3 n){
    vec4 l=uLM*vec4(p+n*.03,1.); vec3 c=l.xyz/l.w*.5+.5; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.;
    float s=0.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s+=texture(uSh, vec3(c.xy+vec2(x,y)*uTex*1.35, c.z-.0012)); return s/9.; }
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  void main(){
    vec3 n=normalize(vN); float sh=shade(vP,n);
    if(vM.x<-.5){ // ground: exactly the page colour, with the home's shadow on it
      vec2 q=max(uRect.xy-vP.xz, vP.xz-uRect.zw); float d=length(max(q,0.)); float ao=exp(-d*1.5)*.22;
      float s=(1.-sh)*mix(.2,.1,uNight)+ao*mix(1.,.8,uNight); o=vec4(uBg*(1.-s*vec3(1.,.9,.74)),1.); return; }
    vec3 base=lin(vC.rgb); float gloss=vC.a, shine=gloss;
    vec2 cc=clamp(floor(vP.xz/${CELL.toFixed(1)}),vec2(0.),vec2(7.,1.)); vec2 lc=vP.xz-cc*${CELL.toFixed(1)}; vec4 rm=uRoom[int(cc.y*8.+cc.x)];
    float edge=0.;
    if(vM.y<.5 && rm.x>.01 && vP.y<2.2 && vP.y>-.12){
      float wob=ns(vP*2.3)*.09; float f=(lc.x+lc.y)/${(CELL * 2).toFixed(1)}+wob; float k=rm.y*1.22-.06;
      float clean=smoothstep(f-.015,f+.015,k); if(uPlay>.5) clean=max(clean,smoothstep(.25,.75,texture(uMask,vP.xz/6.8).r)); float dirt=rm.x*(1.-clean);
      float m=ns(vP*1.7+3.)*.6+ns(vP*11.)*.4; float spots=smoothstep(.62,.9,ns(vP*4.1+7.))*step(.5,n.y); float up=mix(.5,1.,step(.5,n.y));
      vec3 dull=mix(base,vec3(dot(base,vec3(.35,.5,.15))),.42)*vec3(.66,.58,.48);
      base=mix(base,dull,dirt*up*(.5+.42*m)); base=mix(base,vec3(.20,.14,.08),dirt*spots*.34); shine*=1.-dirt;
      edge=exp(-pow((k-f)*26.,2.))*rm.x*step(.01,rm.y)*step(rm.y,.99);
      shine+=clean*rm.x*(1.-smoothstep(.0,.35,k-f))*.5;
    }
    float ao=mix(.8,1.,smoothstep(-.05,.55,vP.y)); if(n.y>.6&&vP.y<.12&&vM.y<.5) ao=mix(.8,1.,smoothstep(0.,.55,lc.x))*mix(.84,1.,smoothstep(0.,.55,lc.y));
    float ndl=max(dot(n,uSun),0.);
    vec3 v=normalize(uCam-vP), hv=normalize(v+uSun); float fr=pow(1.-max(dot(n,v),0.),4.);
    vec3 col=base*(mix(uGndC,uSkyC,n.y*.5+.5)*ao+uSunC*ndl*sh);
    col+=uSunC*sh*pow(max(dot(n,hv),0.),70.)*shine*.55*step(.001,ndl); col+=uSkyC*fr*shine*.6;
    for(int i=0;i<4;i++){ vec3 L=uLamp[i].xyz-vP; float d=length(L); vec2 lcell=floor(uLamp[i].xz/${CELL.toFixed(1)}); float same=lcell==cc?1.:.1;
      col+=base*vec3(1.,.66,.33)*uLamp[i].w*same*(max(dot(n,L/d),0.)*.75+.25)/(.35+d*d*.75); }
    col+=base*vM.x*mix(vec3(1.),vec3(1.,.74,.42)*1.5,uNight);
    col+=vec3(.5,.85,.95)*edge*.42;
    col=col*(1.+col*.06)/(1.+col*.36); col=pow(clamp(col,0.,1.),vec3(1./2.2));
    if(vM.y>1.5){ vec3 q=floor(vP*vec3(2.6,2.6,2.6)+.01), fq=fract(vP*2.6+.01); float face=step(abs(n.y),.5); float a=abs(n.x)>abs(n.z)?fq.z:fq.x; float lit=step(.58,h3(q*.37+3.))*step(.22,a)*step(a,.74)*step(.25,fq.y)*step(fq.y,.72)*face; col=mix(col,uBg,mix(uFog,.62,uNight)); col+=lit*vec3(1.,.78,.45)*.62*uNight; col=mix(col,col*.93,lit*(1.-uNight)); }
    o=vec4(col,1.);
  }`;
  const FD = `#version 300 es
  precision mediump float; in vec2 vM; void main(){ if(vM.x<-.5) discard; }`;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
  const P = prog(VS, FS), D = prog(VS, FD), U = {}, UD = {};
  for (const [p, u] of [[P, U], [D, UD]]) { const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } }
  // ---------- the one mesh: a block with rounded plan corners (R) and a soft edge (r). R = half the width makes a cylinder; r = R makes a ball ----------
  const V = [], I = [], N = 5, M = 4, ring = 4 * (N + 1), S4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const sy of [-1, 1]) for (let m = 0; m <= M; m++) { const ph = (sy < 0 ? m / M - 1 : m / M) * Math.PI / 2; for (let q = 0; q < 4; q++) for (let k = 0; k <= N; k++) { const t = (q + k / N) * Math.PI / 2; V.push(Math.cos(t), Math.sin(t), ...S4[q], Math.cos(ph), Math.sin(ph), sy, 1); } }
  const rings = 2 * (M + 1); for (let a = 0; a < rings - 1; a++) for (let k = 0; k < ring; k++) { const b = (k + 1) % ring, x = a * ring; I.push(x + k, x + ring + k, x + b, x + b, x + ring + k, x + ring + b); }
  const c0 = V.length / 8; V.push(1, 0, 1, 1, 0, -1, -1, 0, 1, 0, 1, 1, 0, 1, 1, 0); for (let k = 0; k < ring; k++) { const b = (k + 1) % ring, t = (rings - 1) * ring; I.push(c0, k, b, c0 + 1, t + b, t + k); }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  const inst = new Float32Array(MAX * F), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  [4, 4, 4, 4, 2].reduce((o, n, i) => { gl.enableVertexAttribArray(i + 2); gl.vertexAttribPointer(i + 2, n, gl.FLOAT, false, F * 4, o); gl.vertexAttribDivisor(i + 2, 1); return o + n * 4; }, 0);
  const SM = small ? 1280 : 2048, st = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, st); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, st, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST);
  const MK = 64, mask = new Uint8Array(MK * MK), mt = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, MK, MK, 0, gl.RED, gl.UNSIGNED_BYTE, mask); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); let maskNew = false;
  // ---------- small maths ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const look = (e, t) => { const z = nrm(sub(e, t)), x = nrm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
  const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
  const ortho = (s, n, r) => [1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (r - n), 0, 0, 0, -(r + n) / (r - n), 1];
  const quat = (x, y, z) => { const a = Math.cos(x / 2), b = Math.sin(x / 2), c = Math.cos(y / 2), d = Math.sin(y / 2), e = Math.cos(z / 2), f = Math.sin(z / 2); return [c * b * e + d * a * f, d * a * e - c * b * f, c * a * f - d * b * e, c * a * e + d * b * f]; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, back = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  // ---------- furniture ----------
  const W = '#f6f0e3', WH = '#fdfcf7', NV = '#174a86', TE = '#2fa4a6', SA = '#efd9ae', SK = '#8fd0e6', WD = '#e2bd8a', WK = '#b9824e', TC = '#d98a5b', GR = '#5c9c66', GD = '#3f7d52', DK = '#233247', ST = '#cfd6dc';
  let L; // list being filled
  // x, z centre, y bottom; w, h, d full size. o: R plan corner, r soft edge, ry/rx/rz turn, g gloss, e glow, nd never dusty, m [dx,dy,dz,ry,rz,rx,scale] where it lies when the room is a mess
  const B = (x, y, z, w, h, d, c, o = {}) => L.push({ p: [x, y + h / 2, z], h: [w / 2, h / 2, d / 2], R: o.R ?? .03, r: o.r ?? .02, c: hex(c), g: o.g || 0, e: o.e || 0, nd: o.nd ? 1 : 0, q: [o.rx || 0, o.ry || 0, o.rz || 0], m: o.m, k: o.k, i: L.length });
  const CY = (x, y, z, rad, h, c, o = {}) => B(x, y, z, rad * 2, h, rad * 2, c, { ...o, R: rad });
  const BALL = (x, y, z, rad, c, o = {}) => B(x, y, z, rad * 2, rad * 2, rad * 2, c, { ...o, R: rad, r: rad });
  const plant = (x, z, s = 1, y = .06) => { CY(x, y, z, .15 * s, .26 * s, TC, { r: .03 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; B(x + Math.cos(a) * .15 * s, y + .24 * s, z + Math.sin(a) * .15 * s, .13 * s, .55 * s, .05 * s, i % 2 ? GR : GD, { R: .025, r: .025, rz: -Math.cos(a) * .5, rx: Math.sin(a) * .5 }); } };
  const shell = (c, r, floor, gap) => {
    B(1.7, -.14, 1.7, CELL, .14, CELL, '#ffffff', { R: .02 }); B(1.7, 0, 1.7, CELL - .02, .05, CELL - .02, floor, { R: .01, r: .01, g: .25 });
    const hx = c ? (c == 1 && !r ? 1.3 : 1) : 1.55, hz = r ? .95 : 1.55;
    if (gap.x !== 0) { if (gap.x) { B(.06, 0, 1.12, .12, hx, 2.24, W, { r: .015 }); B(.06, 0, 3.31, .12, hx, .18, W, { r: .015 }); } else B(.06, 0, 1.7, .12, hx, CELL, W, { r: .015 }); }
    if (gap.z !== 0) { if (gap.z) { B(1.15, 0, .06, 2.3, hz, .12, W, { r: .015 }); B(3.3, 0, .06, .2, hz, .12, W, { r: .015 }); } else B(1.7, 0, .06, CELL, hz, .12, W, { r: .015 }); }
  };
  const win = (x, w = 1.2) => { B(x, .62, .13, w, .72, .05, WH, { R: .02 }); B(x, .68, .155, w - .12, .6, .03, '#bfe7f6', { g: .9, e: .12, nd: 1, k: 'pane' }); B(x, .68, .175, .04, .6, .02, WH, { nd: 1 }); };
  const R = {
    kitchen(c, r) {
      shell(c, r, '#efe6d3', {});
      B(1.42, .05, .43, 2.5, .74, .6, NV, { g: .3 }); for (const x of [.5, 1.1, 1.72, 2.32]) B(x, .13, .74, .54, .58, .03, '#1f5a9e', { g: .3 }), B(x + .19, .58, .765, .04, .1, .02, SA, { nd: 1 });
      B(1.42, .79, .43, 2.56, .07, .68, WH, { g: .9 }); B(3.0, .05, .45, .66, 1.42, .62, '#dfeaf0', { g: .7, R: .06 }); B(2.78, .9, .77, .04, .34, .03, ST, { nd: 1 }); B(2.78, .35, .77, .04, .34, .03, ST, { nd: 1 }); B(3.0, .78, .765, .64, .015, .02, '#b8c7d0');
      B(.62, .86, .43, .62, .02, .5, DK, { g: .9 }); for (const [x, z] of [[.48, .32], [.76, .32], [.48, .54], [.76, .54]]) CY(x, .88, z, .085, .012, '#4a5a70', { r: .005 });
      CY(.48, .89, .32, .12, .15, TE, { g: .6, r: .03 }); CY(.48, 1.04, .32, .03, .04, DK, { r: .015 });
      B(1.62, .855, .45, .62, .02, .42, '#aebbc4', { g: .9 }); B(1.62, .862, .45, .5, .02, .3, '#8b9aa6', { g: .7 }); CY(1.62, .87, .2, .025, .3, ST, { g: 1, r: .01 }); B(1.62, 1.14, .29, .05, .04, .22, ST, { g: 1, R: .02 });
      const pl = [WH, SK, WH, SA]; pl.forEach((cc, i) => CY(2.3, .87 + i * .03, .42, .14, .026, cc, { g: .6, r: .01, m: [[-1.15, .12, .04, 0, .5, .2], [-.28, .02, .12, 0, -.3, .1], [-.62, .03, 1.75, 0, 0, 0], [.05, .0, 1.5, 0, .25, 0]][i] }));
      CY(2.02, .87, .27, .055, .13, TC, { g: .4, r: .02, m: [-.02, -.16, 2.25, 0, 1.5, 0] }); B(1.14, .87, .3, .3, .03, .22, WK, { m: [0, 0, .12, .6] });
      win(1.62, 1.3); B(2.35, 1.0, .16, 0.02, .02, .02, WH);
      CY(1.75, .05, 2.2, .07, .56, WK, { r: .02 }); CY(1.75, .05, 2.2, .26, .04, WK, { r: .02 }); CY(1.75, .6, 2.2, .58, .06, SA, { g: .3, r: .025 });
      for (const [x, z, m] of [[1.02, 2.5, [-.28, 0, .25, .5]], [2.5, 2.35, [.22, 0, .42, .4]], [1.75, 1.42, [-.2, 0, -.12, .3]]]) { CY(x, .4, z, .2, .06, TE, { r: .025, m }); CY(x, .05, z, .045, .36, WK, { r: .015, m }); }
      CY(1.75, .66, 2.2, .1, .1, WH, { g: .5, r: .03 }); BALL(1.71, .73, 2.2, .055, '#e6a23c'); BALL(1.8, .73, 2.23, .055, '#d9603f'); BALL(1.75, .78, 2.16, .05, '#e6a23c');
      B(2.95, .05, 1.5, .42, .5, .42, ST, { R: .1, g: .5 }); B(2.95, .55, 1.5, .44, .05, .44, DK, { R: .1 });
      for (const [x, z, a] of [[2.7, 1.95, .6], [3.05, 2.1, 2], [.8, 1.3, 1], [1.3, 3.0, .3]]) B(x, .05, z, .13, .03, .09, SA, { ry: a, m: [0, 0, 0, 0, 0, 0, 1], k: 'crumb' });
    },
    bath(c, r, base) {
      shell(c, r, '#cfe7f0', { x: 1 });
      for (let i = 1; i < 6; i++) B(i * .57, .046, 1.7, .02, .008, CELL - .1, '#b3d6e3', { R: .002, r: .002 }); for (let i = 1; i < 6; i++) B(1.7, .046, i * .57, CELL - .1, .008, .02, '#b3d6e3', { R: .002, r: .002 });
      B(1.28, .05, .58, 2.1, .52, .86, WH, { R: .28, r: .06, g: .9 }); B(1.28, .5, .58, 1.84, .075, .62, '#9fdcec', { R: .22, r: .02, g: 1 }); CY(.42, .56, .58, .03, .24, ST, { g: 1, r: .01 }); B(.52, .78, .58, .24, .04, .05, ST, { g: 1, R: .02 });
      for (const [x, z, rr] of [[1.5, .5, .1], [1.66, .62, .075], [1.4, .68, .06], [1.78, .46, .06]]) BALL(x, .53, z, rr, WH, { nd: 1, g: .6 });
      B(2.82, .05, .5, .36, .34, .5, WH, { R: .16, r: .05, g: .9 }); B(2.82, .37, .56, .42, .06, .56, WH, { R: .2, r: .025, g: .9 }); B(2.82, .3, .22, .5, .46, .2, WH, { R: .06, g: .9 }); CY(2.82, .76, .22, .04, .015, ST, { r: .005, g: 1 });
      CY(3.2, .45, .75, .07, .13, WH, { r: .02, m: [-.25, -.4, .45, 0, 1.5, .3] });
      B(.42, .05, 1.68, .58, .66, 1.25, SA, { g: .2 }); B(.72, .13, 1.38, .03, .5, .54, '#e3c891'); B(.72, .13, 1.98, .03, .5, .54, '#e3c891'); B(.42, .71, 1.68, .64, .06, 1.31, WH, { g: .9 }); B(.45, .77, 1.68, .4, .1, .6, WH, { R: .15, r: .03, g: .9 }); B(.45, .81, 1.68, .3, .065, .48, '#bfe3ee', { R: .12, g: .9 }); CY(.2, .77, 1.68, .022, .22, ST, { g: 1, r: .01 }); B(.28, .97, 1.68, .2, .035, .045, ST, { g: 1, R: .015 });
      CY(.4, .77, 1.2, .05, .16, TE, { g: .5, r: .02, m: [.1, .03, .05, 0, 1.45] }); CY(.3, .77, 2.16, .045, .12, NV, { g: .5, r: .02, m: [.5, -.72, .35, 0, 1.5] });
      B(.145, .84, 1.68, .04, .42, .95, WH, { R: .02 }); B(.172, .88, 1.68, .02, .34, .87, '#cdeefa', { g: 1, e: .1, R: .01 });
      B(1.75, .05, 1.5, 1.15, .035, .68, SA, { R: .12, r: .015, m: [.25, 0, .22, .5] }); B(2.1, .42, 1.03, .5, .28, .05, TE, { R: .025, m: [.25, -.36, 1.15, .7, 0, 1.45] }); B(1.5, .42, 1.03, .4, .24, .05, WH, { R: .025, m: [-.15, -.36, 1.55, -.5, 0, 1.5] });
      CY(2.9, .05, 2.8, .24, .42, WK, { r: .03 }); CY(2.9, .46, 2.8, .25, .05, SA, { r: .02 }); if (base) plant(2.95, 1.85, .8);
    },
    living(c, r) {
      shell(c, r, WD, { z: 0 });
      for (let i = 1; i < 9; i++) B(1.7, .046, i * .377, CELL - .06, .008, .016, '#cfa56f', { R: .002, r: .002 });
      B(1.85, .05, 1.75, 2.1, .025, 1.75, '#cdebea', { R: .25, r: .012 }); B(1.85, .058, 1.75, 1.8, .025, 1.45, '#e9f6f4', { R: .18, r: .012 });
      B(.62, .12, 1.75, .86, .28, 2.1, NV, { R: .1, r: .05 }); B(.3, .3, 1.75, .26, .55, 2.1, NV, { R: .1, r: .07 }); B(.62, .3, .8, .86, .32, .24, NV, { R: .1, r: .07 }); B(.62, .3, 2.7, .86, .32, .24, NV, { R: .1, r: .07 }); B(.7, .38, 1.32, .68, .16, .82, '#2460a6', { R: .08, r: .06 }); B(.7, .38, 2.18, .68, .16, .82, '#2460a6', { R: .08, r: .06 });
      B(.56, .56, 1.12, .16, .4, .42, SA, { R: .08, r: .07, rz: .25, m: [1.1, -.5, -.55, .9, 1.2] }); B(.56, .56, 2.36, .16, .4, .42, TE, { R: .08, r: .07, rz: .25, m: [1.5, -.5, .75, -.7, 1.25] }); B(.62, .55, 1.75, .62, .07, .5, WH, { R: .06, r: .03, m: [.55, -.18, .25, .7, .35] });
      B(1.9, .28, 1.75, .72, .06, 1.1, SA, { R: .16, r: .025, g: .3 }); for (const z of [1.4, 2.1]) CY(1.9, .05, z, .05, .24, WK, { r: .015 });
      [[TC, 0], [SK, .16], [WH, -.1]].forEach(([cc, a], i) => B(1.9, .34 + i * .045, 1.52, .3, .042, .22, cc, { R: .015, ry: a, m: [[.1, 0, .42, .8], [.75, -.36, .5, 1.4], [.55, -.4, -.6, -.6]][i] })); CY(1.95, .34, 2.06, .055, .1, WH, { g: .5, r: .02, m: [-.12, 0, -.1, 0, 1.5] });
      B(2.0, .05, .34, 1.5, .4, .34, WK, { R: .05 }); B(2.0, .46, .3, 1.0, .6, .05, DK, { R: .03, g: .9 }); plant(3.02, .42, 1.15);
      CY(.36, .05, 3.08, .16, .03, DK, { r: .01 }); CY(.36, .07, 3.08, .018, 1.15, DK, { r: .008 }); CY(.36, 1.12, 3.08, .2, .26, '#fff3d6', { r: .03, nd: 1, e: .15, k: 'lamp' });
      CY(3.0, .05, 1.6, .22, .3, WK, { r: .04 });[[TC, 1.5], [TE, -.3], ['#e6a23c', .5], [NV, 1]].forEach(([cc, a], i) => BALL(2.92 + (i % 2) * .16, .26, 1.52 + (i > 1 ? .16 : 0), .09, cc, { m: [[-.75, -.21, .85], [-.1, -.21, .75], [-1.35, -.21, 1.35], [-.6, -.21, -.5]][i] }));
      B(2.35, .05, 3.16, 1.0, .03, .36, '#8a9bb0', { R: .05, r: .012 }); for (const s of [0, 1]) B(2.2 + s * .16, .08, 3.14, .11, .07, .28, TE, { R: .05, r: .03, m: s ? [.5, 0, -.35, 1.4] : [-.35, 0, -.22, -.6] });
      B(2.75, .08, 2.75, .34, .5, .2, TE, { R: .05, r: .03, g: .5, k: 'bag' }); B(2.75, .58, 2.75, .16, .1, .03, DK, { k: 'bag' }); B(3.1, .08, 2.6, .28, .38, .18, TC, { R: .05, r: .03, g: .5, k: 'bag' }); B(3.1, .46, 2.6, .13, .09, .03, DK, { k: 'bag' });
    },
    bed(c, r, base, v = 0) {
      const A = [TE, SK, '#e8b48a', '#9fc7a8', NV][v % 5];
      shell(c, r, WD, { x: 1 }); for (let i = 1; i < 9; i++) B(1.7, .046, i * .377, CELL - .06, .008, .016, '#cfa56f', { R: .002, r: .002 });
      B(1.9, .05, 1.95, 2.5, .025, 1.6, '#f4ead4', { R: .2, r: .012 }); B(1.77, .1, 1.35, 1.74, .22, 2.2, WK, { R: .05 }); B(1.77, .1, .24, 1.82, .78, .12, WK, { R: .05, r: .04 }); B(1.77, .3, 1.36, 1.64, .22, 2.08, WH, { R: .1, r: .07 });
      B(1.77, .42, 1.72, 1.76, .15, 1.44, A, { R: .1, r: .07, m: [.3, .02, .3, .28, .05] }); B(1.77, .47, 1.05, 1.74, .12, .26, WH, { R: .06, r: .055, m: [.22, .04, .35, .4] });
      B(1.37, .51, .6, .66, .17, .42, WH, { R: .1, r: .08, m: [-.75, -.44, 1.75, .9, .1] }); B(2.17, .51, .6, .66, .17, .42, WH, { R: .1, r: .08, m: [.12, .05, .35, .7, .12] });
      B(2.99, .05, .42, .48, .46, .42, SA, { R: .05 }); B(2.99, .26, .64, .4, .16, .02, '#e3c891'); CY(2.99, .51, .42, .035, .18, DK, { r: .01 }); CY(2.99, .66, .42, .14, .18, '#fff3d6', { r: .03, nd: 1, e: .15, k: 'lamp' }); B(2.85, .51, .5, .16, .03, .12, TC, { R: .01, m: [.2, -.42, .9, .6] });
      B(.42, .05, 1.0, .56, 1.2, 1.1, WH, { R: .04, g: .3 }); B(.71, .12, 1.0, .012, 1.06, .02, '#d9cfba'); for (const z of [.91, 1.09]) B(.72, .6, z, .03, .16, .025, WK);
      CY(2.95, .05, 2.75, .22, .42, WK, { r: .03 });[[NV, -.85, .5], [TC, -.35, .12], [SK, -1.3, .1]].forEach(([cc, x, z], i) => B(2.95, .4, 2.75, .28, .1, .24, cc, { R: .06, r: .045, m: [x, -.34, z - .1, i + .4, .12, 0, 1.25] })); 
    }
  };
  // ---------- turning things ----------
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qr = (q, v) => { const c = cross(q, v), d = [c[0] + q[3] * v[0], c[1] + q[3] * v[1], c[2] + q[3] * v[2]], e = cross(q, d); return [v[0] + 2 * e[0], v[1] + 2 * e[1], v[2] + 2 * e[2]]; };
  const Q0 = [0, 0, 0, 1], mixn = (a, b, t) => a + (b - a) * t, turn = (a, b, t) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return a + d * t; };
  // ---------- rooms on the plan ----------
  const mods = []; const add = (type, c, r, base) => { L = []; R[type](c, r, base, mods.length); const m = { type, c, r, base, it: L, v: base ? 1 : 0, on: true, n: L.length }; mods.push(m); return m; };
  add('kitchen', 0, 0, 1); add('bath', 1, 0, 1); add('living', 0, 1, 1); add('bed', 1, 1, 1);
  const room = Array.from({ length: 16 }, () => ({ a: 1, k: 0, want: 0 })), id = (c, r) => r * 8 + c;
  const extra = []; const free = () => { for (let c = 2; c < 8; c++) for (const r of [1, 0]) if (!extra.some(m => m.on && m.c == c && m.r == r)) return [c, r]; };
  const setRooms = (beds, baths) => { for (const [t, n] of [['bed', beds - 1], ['bath', baths - 1]]) { let have = extra.filter(m => m.on && m.type == t); while (have.length > n) { const m = have.pop(); m.on = false; } while (have.length < n) { const [c, r] = free(); const m = add(t, c, r, 0); extra.push(m); have.push(m); Object.assign(room[id(c, r)], { a: 0, k: 1, want: 1 }); } } };
  // ---------- outside: what stands around the home, by kind, by season, and the lid that closes it ----------
  const O = { nd: 1 }, D2 = CELL * 2, WIN = s0.season == 'winter', SNOW = '#f1f7fc';
  const pine = (x, z, k = 1) => { CY(x, -.14, z, .1 * k, .5 * k, WK, O);[[.66, .3, .62], [.52, .78, .56], [.36, 1.22, .5], [.19, 1.62, .42]].forEach(([w, y, h], i) => { CY(x, y * k - .05, z, w * k, h * k * .82, i % 2 ? '#2f6f58' : '#37806a', { ...O, r: .16 * k }); if (WIN) CY(x, (y + h * .62) * k - .05, z, w * k * .74, .12 * k, SNOW, { ...O, r: .06 * k }); }); };
  const round = (x, z, k = 1) => { const c = s0.season == 'autumn' ? ['#d9803c', '#e6a23c', '#c9603a'] : s0.season == 'spring' ? ['#f2b8c6', '#f7d0d9', '#eda3b6'] : [GR, '#74b07a', GD]; CY(x, -.14, z, .1 * k, .95 * k, WK, O); BALL(x, .55 * k, z, .6 * k, c[0], O); BALL(x + .3 * k, 1 * k, z + .15, .46 * k, c[1], O); BALL(x - .28 * k, 1.05 * k, z - .1, .42 * k, c[2], O); };
  const tree = WIN ? pine : round;
  const yard = () => { L = []; const g = { winter: SNOW, spring: '#b4d9a0', summer: '#a3cd92', autumn: '#c8bf86' }[s0.season]; B(3.4, -.62, 4.1, 13.4, .48, 13.4, g, { ...O, R: 2.6, r: .2 });
    for (let i = 0; i < 4; i++) B(2.38 + Math.sin(i * 1.7) * .1, -.15, 7.45 + i * .72, .9, .05, .5, WIN ? '#c9d6e0' : '#e9e4d8', { ...O, R: .16 });
    tree(-1.6, -.9, 1.15); tree(-2.1, 4.6, .85); tree(8.7, -1.3, 1); tree(8.9, 8.9, .62); B(1.25, -.14, 8.9, .07, .72, .07, WK, O); B(1.25, .52, 8.9, .24, .22, .4, NV, { ...O, R: .1 });
    if (WIN) { for (const [x, z, a, b] of [[-.9, 8.4, 1.3, .42], [8.2, 6.6, 1.5, .4], [-2.1, 1.9, 1, .36], [4.0, 10.0, 1.2, .26]]) BALL(x, -.14 - 2 * a + b, z, a, SNOW, O);
      const x = 5.3, z = 8.35; BALL(x, -.2, z, .44, SNOW, O); BALL(x, .42, z, .33, SNOW, O); BALL(x, .9, z, .24, SNOW, O); B(x + .12, 1.1, z + .2, .07, .07, .26, '#e8843c', { ...O, R: .035, r: .03, ry: .5 }); for (const q of [-.09, .1]) BALL(x + q + .1, 1.18, z + .2 - q * .4, .028, DK, O); B(x, .9, z, .52, .1, .52, TE, { ...O, R: .26, r: .05 }); CY(x, 1.34, z, .19, .2, NV, { ...O, r: .03 }); CY(x, 1.32, z, .28, .035, NV, { ...O, r: .015 }); B(x + .42, .72, z, .5, .04, .04, WK, { ...O, rz: .5 }); B(x - .42, .72, z, .5, .04, .04, WK, { ...O, rz: -.5 }); }
    else for (let i = 0; i < 16; i++) { const x = -1.6 + (i * 2.39) % 10.4, z = i % 2 ? 8 + (i * .77) % 2 : -1.7 + (i * .31) % .9; BALL(x, -.1, z, .1, ['#f2b134', '#e2603f', '#ffffff', '#8fd0e6'][i % 4], O); }
    return L; };
  const lid = () => { L = []; const h = 1.55, C = '#f5edda', an = .52, rise = D2 / 2 * Math.tan(an), sl = D2 / 2 / Math.cos(an) + .5, fr = (x, y, z, w, hh, side) => { const o = side ? [.05, w] : [w, .05], i = side ? [.06, w - .13] : [w - .13, .06]; B(x, y, z, o[0], hh, o[1], WH, { ...O, k: 'wall' }); B(x + (side ? .015 : 0), y + .065, z + (side ? 0 : .015), i[0], hh - .13, i[1], '#bfe7f6', { ...O, g: .9, k: 'glow' }); if (side) B(x + .03, y, z, .06, hh, .05, WH, { ...O, k: 'wall' }); else B(x, y, z + .03, .05, hh, .06, WH, { ...O, k: 'wall' }); };
    B(D2 / 2, -.1, D2 - .02, D2 + .04, h + .1, .14, C, { ...O, k: 'wall' }); B(D2 - .02, -.1, D2 / 2, .14, h + .1, D2 + .04, C, { ...O, k: 'wall' }); fr(.95, .5, D2 + .06, 1.05, .75); fr(4.2, .5, D2 + .06, .95, .75); fr(5.75, .5, D2 + .06, .95, .75); fr(D2 + .06, .5, 1.6, 1.15, .75, 1); fr(D2 + .06, .5, 5.1, 1.15, .75, 1);
    B(2.38, -.08, D2 + .07, .92, 1.42, .05, WH, { ...O, k: 'wall' }); B(2.38, -.08, D2 + .09, .76, 1.34, .06, TE, { ...O, k: 'wall' }); BALL(2.64, .55, D2 + .14, .035, SA, { ...O, k: 'wall' }); B(2.38, -.14, D2 + .34, 1.1, .1, .5, WH, { ...O, k: 'wall' });
    for (const e of [.06, D2 - .06]) for (let j = 0; j < 18; j++) { const y = rise * j / 18, d = D2 - 2 * (rise * (j + 1) / 18) / Math.tan(an); if (d > .06) B(e, h + y, D2 / 2, .13, rise / 18 + .01, d, C, { ...O, R: .002, r: .002, k: 'roof' }); }
    CY(D2 + .0, h + rise * .42, D2 / 2, .001, .001, C, { ...O, k: 'roof' });
    for (const q of [-1, 1]) { B(D2 / 2, h + rise / 2 - .02, D2 / 2 + q * (D2 / 4 + .13), D2 + .5, .1, sl, NV, { ...O, rx: q * an, k: 'roof' }); if (WIN) B(D2 / 2, h + rise / 2 + .09, D2 / 2 + q * (D2 / 4 + .04), D2 + .36, .16, sl - .22, SNOW, { ...O, R: .1, r: .075, rx: q * an, k: 'roof' }); }
    B(1.7, h + .7, 2.0, .62, 1.75, .62, '#b5694a', { ...O, k: 'roof' }); B(1.7, h + 2.4, 2.0, .76, .12, .76, WIN ? SNOW : '#8a4b34', { ...O, k: 'roof', r: .05 });
    for (let i = 0; i < 17; i++) BALL(.1 + i * .412, h - .2 - .06 * Math.abs(Math.sin(i * 1.571)), D2 + .34, .055, ['#ffd27a', '#6fd0cd', '#ff9d7a', '#ffffff'][i % 4], { ...O, k: 'bulb' });
    return L; };
  const city = () => { L = []; const V2 = { nd: 2 }, at = (u, d) => [3.4 - .7071 * d + .7071 * u, 3.4 - .7071 * d - .7071 * u]; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const u = -17 + i * .76 + rnd() * .4, d = 17 + rnd() * 6, mid = Math.exp(-(((u + 1) / 6) ** 2)), h = 1.2 + rnd() * 2.2 + mid * (2.2 + rnd() * 3.4), w = .75 + rnd() * .7, [x, z] = at(u, d); B(x, -1, z, w, h + 1, w, ['#7fa9c4', '#8fb6cd', '#6f9bba', '#a3c4d6'][i % 4], { ...V2, ry: rnd() * .5 - .25 + .785 }); }
    const [x, z] = at(-5.2, 16.5); CY(x, -1, z, .42, 3.2, '#8fb0c6', V2); CY(x, 1.6, z, .3, 3.4, '#8fb0c6', V2); CY(x, 4.6, z, .22, 2.6, '#8fb0c6', V2); CY(x, 6.55, z, .72, .3, '#7398b3', { ...V2, r: .12 }); CY(x, 6.8, z, .52, .42, '#8fb0c6', { ...V2, r: .12 }); CY(x, 7.2, z, .15, 1.2, '#8fb0c6', V2); CY(x, 8.3, z, .06, 2.0, '#8fb0c6', V2); const [x2, z2] = at(-7.6, 16); BALL(x2, -1.5, z2, 1.5, '#9fbfd2', V2); return L; };
  const around = (k, w) => { L = []; const d = D2, o = O;
    if (k == 'condo') for (let i = 0; i < 4; i++) { const y = -.95 - i * .82; B(w / 2, y, d / 2, w - .12, .7, d - .12, '#9fd2e6', { ...o, g: 1 }); B(w / 2, y + .68, d / 2, w + .1, .14, d + .1, WH, o); for (let x = .85; x < w; x += 1.7) B(x, y, d - .03, .09, .7, .1, WH, o); for (let z = .85; z < d; z += 1.7) B(w - .03, y, z, .1, .7, .09, WH, o); }
    if (k == 'town') for (let i = 0; i < 2; i++) { const x = -1.95 - i * 3.86, c = [SA, '#cfe3ea'][i], tn = Math.tan(.6), hw = 1.8, e = 2.0; B(x, -.14, d / 2, hw * 2, e + .14, d - .3, c, o); for (let j = 0; j < 9; j++) { const y = j * hw * tn / 9, w2 = 2 * (hw - (y + hw * tn / 9) / tn) + .02; if (w2 > .1) B(x, e + y, d / 2, w2, hw * tn / 9 + .01, d - .3, c, { ...o, r: .002, R: .002 }); } for (const q of [-1, 1]) { B(x + q * (hw / 2 + .05), e + hw * tn / 2, d / 2, hw / Math.cos(.6) + .26, .1, d + .05, i ? NV : '#9c5b3c', { ...o, rz: -q * .6 }); if (WIN) B(x + q * (hw / 2 + .0), e + hw * tn / 2 + .1, d / 2, hw / Math.cos(.6) + .1, .13, d - .1, SNOW, { ...o, rz: -q * .6, R: .08, r: .06 }); } B(x - .75, .95, d - .13, .85, .85, .06, '#bfe7f6', { ...o, g: 1 }); B(x + .8, -.05, d - .13, .78, 1.55, .06, i ? TC : NV, o); B(x + .8, -.14, d + .1, 1, .12, .5, WH, o); }
    if (k == 'house') { B(w / 2, -.5, d / 2 + .5, w + 4.6, .36, d + 4.4, WIN ? SNOW : '#a9cf9b', { ...o, R: 1.4, r: .15 }); tree(-1.2, -.6, 1.1); tree(-1.3, 5.2, .8); tree(w + 1.3, -.5, .95); for (let i = 0; i < 4; i++) B(2.35, -.15, d + .45 + i * .56, .8, .05, .4, WIN ? '#c9d6e0' : '#e9e4d8', { ...o, R: .12 }); for (let i = 0; i < 7; i++) { B(-1.95, -.15, .4 + i * 1.05, .07, .55, .07, WH, o); if (i < 6) B(-1.95, .2, .92 + i * 1.05, .04, .07, 1.0, WH, o); } B(3.3, -.14, d + 2.2, .06, .62, .06, WK, o); B(3.3, .46, d + 2.2, .22, .2, .36, NV, { ...o, R: .08 }); }
    return L; };
  const grp = { condo: { v: 0 }, town: { v: 0 }, house: { v: 0 }, yard: { v: 0, it: yard() } }, LID = lid(), CITY = city();
  const wide = () => { let c = 1; for (const m of mods) if (m.on && m.c > c) c = m.c; return (c + 1) * CELL; };
  // ---------- people and the cat ----------
  const PAL = { mann: { s: '#b57d57', h: '#1d1715', t: '#24463f', p: '#2b3a52', f: TE, ap: 1 }, a: { s: '#8d5a3c', h: '#1d1715', t: '#e8a24a', p: '#f1e6d2', f: WH, long: 1 }, b: { s: '#e3b08c', h: '#6b4226', t: '#8fd0e6', p: '#3d5678', f: WH }, kid: { s: '#8d5a3c', h: '#1d1715', t: '#e2603f', p: TE, f: WH, long: 1 } }; for (const k in PAL) for (const q in PAL[k]) if (PAL[k][q][0] == '#') PAL[k][q] = hex(PAL[k][q]);
  const cNV = hex(NV), cTE = hex(TE), cWK = hex(WK), cWH = hex(WH), cDK = hex(DK), cSA = hex(SA), cGY = hex('#b9c4cc');
  // o: x,y,z,ry,rx, s size, pal, legs [[hip,knee],[hip,knee]], arms [[rx,rz],[rx,rz]], lean, nod, look, tool
  const person = o => {
    const C = PAL[o.pal], S = o.s ?? 1; if (S < .03) return; const root = qm(quat(0, o.ry, 0), quat(o.rx || 0, 0, 0)), hip = .42;
    const at = (p, w, h, d, c, q, R = .06, r = .05, e = 0) => { const v = qr(root, p); put([o.x + v[0] * S, o.y + v[1] * S, o.z + v[2] * S], [w / 2 * S, h / 2 * S, d / 2 * S], R * S, r * S, q ? qm(root, q) : root, c, .12, e, 1); };
    const ln = quat(o.lean || 0, 0, o.tilt || 0), U = p => { const v = qr(ln, [p[0], p[1] - hip, p[2]]); return [v[0], v[1] + hip, v[2]]; }, ad = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    for (const i of [0, 1]) { const sx = i ? 1 : -1, [a, b] = o.legs ? o.legs[i] : [0, 0], h0 = [sx * .09, hip, 0], q1 = quat(a, 0, 0), q2 = quat(a + b, 0, 0), kn = ad(h0, qr(q1, [0, -.2, 0])); at(ad(h0, qr(q1, [0, -.1, 0])), .17, .27, .17, C.p, q1, .085, .08); at(ad(kn, qr(q2, [0, -.09, 0])), .15, .24, .15, C.p, q2, .075, .07); at(ad(kn, qr(q2, [0, -.2, .045])), .15, .09, .25, C.f, q2, .07, .04); }
    at(U([0, .645, 0]), .37, .5, .26, C.t, ln, .12, .1); if (C.ap) { at(U([0, .6, .118]), .27, .36, .045, cNV, ln, .04, .015); at(U([0, .66, .145]), .09, .09, .01, cTE, ln, .045, .004); at(U([0, .5, 0]), .385, .04, .275, cNV, ln, .12, .015); }
    const hands = []; for (const i of [0, 1]) { const sx = i ? 1 : -1, [a, b] = o.arms ? o.arms[i] : [0, .12], q = qm(ln, quat(a, 0, sx * b)), sh = U([sx * .215, .82, 0]); at(ad(sh, qr(q, [0, -.14, 0])), .125, .33, .125, C.t, q, .062, .06); const hd = ad(sh, qr(q, [0, -.33, 0])); at(hd, .12, .12, .12, C.s, q, .06, .06); hands.push(hd); }
    const hq = qm(ln, quat(o.nod || 0, o.look || 0, 0)), hc = U([0, 1.08, 0]), H = (p, w, h, d, c, R, r, e) => at(ad(hc, qr(hq, p)), w, h, d, c, hq, R, r, e);
    H([0, 0, 0], .39, .4, .37, C.s, .18, .16); H([0, .1, -.035], .42, .28, .37, C.h, .18, .13); H([0, .19, .03], .4, .13, .38, C.h, .17, .06); if (C.long) H([0, -.06, -.12], .42, .4, .2, C.h, .1, .09); else H([.03, .2, .13], .3, .1, .13, C.h, .06, .045);
    for (const x of [-.078, .078]) { const bl = Math.sin(o.T * .9 + o.x) > .985 ? .12 : 1; H([x, .0, .18], .045, .06 * bl, .03, cDK, .02, .01); H([x, .062, .182], .075, .016, .02, C.h, .008, .006); } H([0, -.088, .172], .1, .026, .03, cWH, .012, .01); for (const x of [-.2, .2]) H([x, -.01, 0], .05, .08, .07, C.s, .025, .025);
    const g = (p, w, h, d, c, q, R, r, e) => at(p, w, h, d, c, q, R, r, e);
    if (o.tool == 'mop') { const sw = o.sw || 0, q = quat(-.5, 0, sw * .5), c = [sw * .1 + .02, .62, .33]; g(c, .035, 1.2, .035, cWK, q, .017, .01); const b = ad(c, qr(q, [0, -.6, 0])); g([b[0], .045, b[2]], .4, .07, .17, cWH, quat(0, sw * .6, 0), .06, .03); g([b[0], .09, b[2]], .3, .04, .1, cTE, quat(0, sw * .6, 0), .03, .015); }
    if (o.tool == 'cloth') g(ad(hands[1], [0, -.02, .06]), .2, .05, .17, cTE, null, .04, .02);
    if (o.tool == 'case') { const h = hands[1]; g([h[0] + .02, h[1] - .2, h[2]], .16, .26, .36, cNV, null, .05, .03); g([h[0] + .02, h[1] - .04, h[2]], .05, .05, .16, cSA, null, .02, .015); }
  };
  const CC = hex('#dd8d4f'), CB = hex('#f7e6cf');
  const cat = (x, y, z, ry, curl, T, S = 1) => { if (S < .03) return; const root = quat(0, ry, 0), at = (p, w, h, d, c, q, R = .05, r = .045) => { const v = qr(root, p); put([x + v[0] * S, y + v[1] * S, z + v[2] * S], [w / 2 * S, h / 2 * S, d / 2 * S], R * S, r * S, q ? qm(root, q) : root, c, .05, 0, 1); }, br = Math.sin(T * 1.7) * .006, hd = (p, n) => { const q = quat(n, curl ? .3 : Math.sin(T * .5) * .4, 0), A = (d, w, h, e, c, t, R, r) => { const v = qr(q, d); at([p[0] + v[0], p[1] + v[1], p[2] + v[2]], w, h, e, c, t ? qm(q, t) : q, R, r); }; A([0, 0, 0], .24, .2, .2, CC, null, .1, .09); for (const s of [-1, 1]) { A([s * .075, .105, -.01], .08, .09, .035, CC, quat(0, 0, -s * .25), .015, .012); if (!curl) A([s * .05, .015, .098], .026, .036, .01, cDK, null, .012, .004); else A([s * .05, .005, .1], .045, .01, .01, cDK, null, .004, .004); } A([0, -.04, .09], .1, .07, .05, CB, null, .03, .025); };
    if (curl) { at([0, .1 + br, 0], .5, .2 + br * 2, .4, CC, null, .19, .09); at([0, .11, .02], .3, .22, .22, CB, null, .1, .09); for (let i = 0; i < 9; i++) { const a = .1 + i * .24; at([Math.cos(a) * .25, .05, Math.sin(a) * .205], .1, .09, .1, i > 7 ? CB : CC, null, .05, .044); } hd([-.17, .14, .13], .25); return; }
    at([0, .17 + br, -.05], .24, .34, .26, CC, quat(.35, 0, 0), .11, .1); at([0, .1, -.12], .28, .2, .28, CC, null, .13, .09); at([0, .16, .075], .13, .22, .05, CB, quat(.2, 0, 0), .05, .024); for (const s of [-1, 1]) at([s * .06, .07, .1], .07, .15, .08, CC, null, .035, .03); const tw = Math.sin(T * 1.6) * .35; for (let i = 0; i < 4; i++) at([Math.sin(tw * i * .35) * .12 + .02 * i, .05 + i * i * .022, -.26 - i * .055], .07, .1, .09, i == 3 ? CB : CC, null, .035, .034); hd([0, .4 + br, .03], .05); };
  // ---------- Mann finds his way: rooms, doorways, and where he works in each ----------
  const K3 = CELL, WORK = { kitchen: [[.78, 1.2], [1.6, 1.12], [2.45, 1.2], [2.8, 2.75], [1.1, 3.05]], bath: [[1.1, 2.7], [1.12, 1.55], [2.2, 1.38], [2.3, 2.25], [1.4, 2.85]], living: [[1.38, .95], [2.7, 1.05], [2.62, 2.35], [1.4, 2.85], [2.05, 2.75]], bed: [[3.05, 1.35], [2.95, 2.2], [1.9, 2.85], [.95, 2.75], [1.6, 2.9]] }, ORG = { kitchen: [0, 0], bath: [K3, 0], living: [0, K3], bed: [K3, K3], out: [0, 0] }, UP = { bath: ['kitchen', [3.4, 2.72]], kitchen: ['living', [1.05, 3.45]], bed: ['living', [3.4, 6.12]], out: ['living', [2.38, 6.95]] }, LOOK = { kitchen: [1.5, .3], bath: [1.5, .3], living: [1.9, 1.7], bed: [1.77, 1.3] };
  const path = (a, b) => { const A = [a], Bb = [b]; while (UP[A.at(-1)]) A.push(UP[A.at(-1)][0]); while (UP[Bb.at(-1)]) Bb.push(UP[Bb.at(-1)][0]); const m = A.find(x => Bb.includes(x)), o = []; for (let x = a; x != m; x = UP[x][0]) o.push([UP[x][1], UP[x][0]]); const dn = []; for (let x = b; x != m; x = UP[x][0]) dn.unshift([UP[x][1], x]); return o.concat(dn); };
  const me = { x: 2.38, z: 10.4, ry: 3.14, room: 'out', to: 'out', way: [], ph: 0, sp: 0, v: 1, act: 0 };
  const walk = (dt, T) => { const g = s.mann, rm = g.room; if (me.to != rm) { me.to = rm; me.way = path(me.room, rm); }
    let tx, tz; if (rm == 'out') [tx, tz] = g.spot || [2.38, 9.1]; else { const w = WORK[rm], u = cl(g.p) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(u)), f = u - i; tx = ORG[rm][0] + mixn(w[i][0], w[i + 1][0], f); tz = ORG[rm][1] + mixn(w[i][1], w[i + 1][1], f); if (g.act == 'wave') [tx, tz] = [ORG.living[0] + 2.3, ORG.living[1] + 2.6]; }
    const goal = () => me.way.length ? me.way[0][0] : [tx, tz]; let left = 0, px = me.x, pz = me.z; for (const [p] of me.way) { left += Math.hypot(p[0] - px, p[1] - pz);[px, pz] = p; } left += Math.hypot(tx - px, tz - pz);
    let step = Math.min(left, Math.max(1.55, left * 1.7) * dt); const moved = step; while (step > 1e-5) { const t = goal(), d = Math.hypot(t[0] - me.x, t[1] - me.z); if (d <= step) { me.x = t[0]; me.z = t[1]; step -= d; if (me.way.length) me.room = me.way.shift()[1]; else break; } else { const a = Math.atan2(t[0] - me.x, t[1] - me.z); me.x += Math.sin(a) * step; me.z += Math.cos(a) * step; me.hd = a; step = 0; } }
    const v = moved / Math.max(dt, .001); me.sp += (Math.min(v, 3) - me.sp) * (1 - Math.exp(-dt * 12)); me.ph += moved * 7.2; const far = left > .45, busy = !far && g.act != 'wave' && rm != 'out' && g.p > .01 && g.p < .995; const lk = LOOK[rm]; const face = far || (me.sp > .9) ? me.hd ?? me.ry : busy ? Math.atan2(ORG[rm][0] + lk[0] - me.x, ORG[rm][1] + lk[1] - me.z) : s.yaw; me.ry = turn(me.ry, face, 1 - Math.exp(-dt * 9)); me.act += ((busy ? 1 : 0) - me.act) * (1 - Math.exp(-dt * 9));
    me.v += ((g.hide ? 0 : 1) - me.v) * (1 - Math.exp(-dt * 7)); const w = cl(me.sp / 1.3), sw = Math.sin(me.ph) * .62 * w, mop = g.tool == 'mop' || (!g.tool && g.p > .55), wv = !far && !busy && g.act == 'wave' ? 1 : 0, b = me.act, os = Math.sin(T * 7.5);
    person({ T, pal: 'mann', x: me.x, y: (me.room == 'out' ? -.12 : .05) + Math.abs(Math.sin(me.ph)) * .035 * w + (g.hop ? Math.abs(Math.sin(T * 6)) * .16 : 0), z: me.z, ry: me.ry, s: 1.02 * me.v, lean: .06 * w + .26 * b, nod: .22 * b, look: wv ? .1 * Math.sin(T * 2) : 0, legs: [[sw, Math.max(0, -sw) * .8 + .08 * w], [-sw, Math.max(0, sw) * .8 + .08 * w]], arms: b > .4 ? mop ? [[-1.0 + os * .1, -.25], [-1.25 + os * .12, -.2]] : [[-.35, .12], [-1.35 + os * .25, .1 + Math.cos(T * 7.5) * .3]] : [[-sw * .9, .14], wv ? [-.15, 2.55 + Math.sin(T * 9) * .28] : [sw * .9, .14]], tool: b > .4 ? (mop ? 'mop' : 'cloth') : g.tool == 'case' ? 'case' : null, sw: os }); };
  const CT = { x: .7, y: .6, z: 5.15, ry: 1.2, curl: 0, f: [0, 0, 0], t: 1, key: '', v: 1 };
  const kitty = (dt, T) => { const g = s.cat; if (g) { const k = g.join(); if (k != CT.key) { CT.f = [CT.x, CT.y, CT.z]; CT.t = CT.key ? 0 : 1; CT.key = k; CT.g = g; } } CT.v += ((g ? 1 : 0) - CT.v) * (1 - Math.exp(-dt * 8)); if (!CT.g) return; CT.t = cl(CT.t + dt / .75); const [x, y, z, ry, c] = CT.g, u = sm(0, 1, CT.t); CT.x = mixn(CT.f[0], x, u); CT.z = mixn(CT.f[2], z, u); CT.y = mixn(CT.f[1], y, u) + Math.sin(Math.PI * u) * .7 * (CT.t < 1 ? 1 : 0); CT.ry = turn(CT.ry, CT.t < 1 ? Math.atan2(x - CT.f[0], z - CT.f[2]) : ry, 1 - Math.exp(-dt * 10)); cat(CT.x, CT.y, CT.z, CT.ry, c && CT.t >= 1, T, CT.v * 1.15); };
  // ---------- what people do with their hours back ----------
  const acts = { movie: 0, nap: 0, brunch: 0, play: 0 };
  const bit = (x, y, z, w, h, d, c, R = .03, r = .02, e = 0, q = Q0) => put([x, y + h / 2, z], [w / 2, h / 2, d / 2], R, r, q, typeof c == 'string' ? hex(c) : c, .2, e, 1);
  const zz = (x, y, z, T, v) => { for (let i = 0; i < 3; i++) { const p = (T * .28 + i / 3) % 1, k = Math.sin(Math.PI * p) * v * (.55 + p * .6); if (k < .05) continue; const X = x + Math.sin(T + i * 2) * .05 + p * .25, Y = y + p * .95, q = quat(0, s.yaw, 0), P = (a, b, w, rz) => { const u = qr(q, [a * k, b * k, 0]); put([X + u[0], Y + u[1], z + u[2] - p * .1], [w * k / 2, .025 * k, .025 * k], .02, .015, qm(q, quat(0, 0, rz)), [1, 1, 1], 0, .9, 1); }; P(0, .13, .26, 0); P(0, -.13, .26, 0); P(0, 0, .36, .8); } };
  const SIT = [[-1.5, 1.45], [-1.5, 1.4]];
  const scenes = (dt, T) => { for (const k in acts) { acts[k] = cl(acts[k] + (s.scene == k ? dt / .5 : -dt / .3)); const v = back(acts[k]); if (v < .02) continue; const zl = 3.4;
      if (k == 'movie') { person({ T, pal: 'a', x: .74, y: .2, z: zl + 1.3, ry: 2.0, s: v, legs: SIT, arms: [[-.9, -.1], [-.9 - Math.max(0, Math.sin(T * 1.3)) * 1.1, -.25]], look: .25 }); person({ T: T + 2, pal: 'b', x: .74, y: .2, z: zl + 2.1, ry: 2.0, s: v, legs: SIT, arms: [[-.6, .1], [-.6, .05]], look: .3, tilt: .08 }); bit(1.9, .34, zl + 1.78, .34 * v, .16 * v, .34 * v, '#e2603f', .17, .03); for (let i = 0; i < 9; i++) put([1.9 + Math.cos(i * 2.4) * .1 * v, .51 + (i % 3) * .025, zl + 1.78 + Math.sin(i * 2.4) * .1 * v], [.045 * v, .045 * v, .045 * v], .045, .045, Q0, [1, .95, .78], 0, .1, 1); const h = T * .7, w = .5 + .5 * Math.sin(h * 1.7) * Math.cos(h * .6), c = [.42 + .5 * w, .62 + .12 * w, .8 - .34 * w]; bit(2.0, .5, zl + .332, .92 * v, .52 * v, .012, c, .02, .004, .55); }
      if (k == 'nap') { person({ T, pal: 'a', x: .74, y: .68, z: zl + 2.62, ry: 0, rx: -1.571, s: v, arms: [[-.3, -.1], [-.3, -.1]] }); bit(.74, .56, zl + 1.98, .62 * v, .3 * v + Math.sin(T * 1.6) * .012, 1.05 * v, TE, .18, .12); bit(.7, .55, zl + 1.22, .5 * v, .16 * v, .34 * v, WH, .1, .07); zz(.9, 1.0, zl + 1.2, T, v); }
      if (k == 'brunch') { person({ T, pal: 'b', x: 1.02, y: .05, z: 2.5, ry: 1.75, s: v, legs: SIT, arms: [[-1.1, -.1], [-1.2 - Math.max(0, Math.sin(T * 1.6)) * .8, -.2]] }); person({ T: T + 1, pal: 'a', x: 2.5, y: .05, z: 2.35, ry: -1.45, s: v, legs: SIT, arms: [[-1.2 - Math.max(0, Math.sin(T * 1.2 + 2)) * .9, -.2], [-1.0, -.1]] }); for (const [x, z] of [[1.42, 2.36], [2.1, 2.28]]) { bit(x, .66, z, .3 * v, .025, .3 * v, WH, .15, .01); for (let i = 0; i < 3; i++) bit(x, .685 + i * .035, z, .2 * v, .034, .2 * v, i == 2 ? '#e9b36a' : '#d99a4e', .1, .015); bit(x, .79, z, .05 * v, .03, .05 * v, '#fff3c4', .01, .008); } for (const [x, z] of [[1.5, 1.98], [2.05, 2.62]]) bit(x, .66, z, .09 * v, .17 * v, .09 * v, '#f2a93b', .045, .015, .1); }
      if (k == 'play') { const b = (T * .8) % 2, u = b < 1 ? b : 2 - b, bx = mixn(2.5, 3.0, u); person({ T, pal: 'kid', x: 1.35, y: .05 + Math.abs(Math.sin(T * 4.2)) * .13, z: zl + 2.95, ry: 1.5, s: .74 * v, arms: [[-.3, 2.2 + Math.sin(T * 8) * .3], [-.3, 2.2 - Math.sin(T * 8) * .3]] }); person({ T: T + 3, pal: 'b', x: 3.0, y: -.28 * v + .02, z: zl + 2.6, ry: -1.4, s: v, legs: [[-1.5, .1], [-1.4, .12]], arms: [[-1.0, -.1], [-1.1, -.1]], look: -.1 }); const n = 5; for (let i = 0; i < n; i++) { const t = cl(((T * .55) % 1.6) * 5 - i, 0, 1), f = cl(((T * .55) % 1.6 - 1.35) * 5); if (t > 0) put([2.16 + f * (i - 2) * .16, .14 + i * .17 * (1 - f) + (1 - t) * .5, zl + 2.95 + f * Math.sin(i * 2) * .25], [.085 * v, .085 * v, .085 * v], .02, .02, quat(0, i * .3 + f * i, f * i), [hex(TC), cTE, hex('#f2b134'), cNV, hex('#e2603f')][i], .2, 0, 1); } }
    } };
  // ---------- state the page drives ----------
  const s = { tgt: [3.4, .3, 3.4], yaw: .785, pitch: .62, W: 5.4, H: 4, off: [0, 0], night: 0, day: .2, bg: [.71, .89, .95], kind: null, bag: 0, w: D2, gy: -.6, lid: 1, yard: 1, city: 1, fall: 1, mann: { room: 'out', p: 0 }, cat: [.72, .62, 5.15, 1.1, 0], scene: null, sleep: 0, play: 0 };
  let n = 0; const put = (p, h, R, r, q, c, g, e, nd) => { if (n >= MAX) return; const mn = Math.min(h[0], h[2]); R = Math.max(.0015, Math.min(R, mn)); r = Math.max(.001, Math.min(r, R, h[1])); const o = n++ * F; inst[o] = p[0]; inst[o + 1] = p[1]; inst[o + 2] = p[2]; inst[o + 3] = R; inst[o + 4] = h[0]; inst[o + 5] = h[1]; inst[o + 6] = h[2]; inst[o + 7] = r; inst[o + 8] = q[0]; inst[o + 9] = q[1]; inst[o + 10] = q[2]; inst[o + 11] = q[3]; inst[o + 12] = c[0]; inst[o + 13] = c[1]; inst[o + 14] = c[2]; inst[o + 15] = g; inst[o + 16] = e; inst[o + 17] = nd; };
  const lamps = new Float32Array(16), rooms = new Float32Array(64), sample = (x, z) => { const i = cl(Math.floor(x / D2 * MK), 0, MK - 1), j = cl(Math.floor(z / D2 * MK), 0, MK - 1); return mask[j * MK + i] / 255; }; let cam = null;
  const draw = (dt, T) => { const skip = api.skip;
    n = 0; const w = wide(); s.w += (w - s.w) * (1 - Math.exp(-dt * 5)); let li = 0; lamps.fill(0);
    put([s.w / 2, s.gy, 3.4], [90, .01, 90], .01, .005, Q0, s.bg, 0, -1, 1);
    for (let i = mods.length - 1; i >= 0; i--) { const m = mods[i]; m.v = cl(m.v + (m.on ? dt / 1.1 : -dt / .45)); if (!m.on && m.v <= 0) { mods.splice(i, 1); const e = extra.indexOf(m); if (e >= 0) extra.splice(e, 1); } }
    for (let i = 0; i < 16; i++) { const q = room[i]; if (q.want <= .02) { if (q.k >= .98) { q.k = 0; q.a = 0; } else q.k += (0 - q.k) * (1 - Math.exp(-dt * 6)); if (q.k < .02) { q.k = 0; q.a += (1 - q.a) * (1 - Math.exp(-dt * 2.6)); } } else { const g = q.want - q.k; q.k = cl(q.k + Math.sign(g) * Math.min(Math.abs(g), dt * .85)); if (q.k > 0 && q.a > .3) q.a += (1 - q.a) * (1 - Math.exp(-dt * 4)); } rooms.set([q.a, q.k, 0, 0], i * 4); }
    for (const m of mods) { const q = room[id(m.c, m.r)], ox = m.c * CELL, oz = m.r * CELL;
      for (const t of m.it) {
        const st = t.i / m.n * .62, u = m.v >= 1 ? 1 : back(cl((m.v - st) / .38)); if (u <= .001) continue; let sc = u, x = t.p[0], y = t.p[1] + (1 - u) * 1.7, z = t.p[2], [rx, ry, rz] = t.q, e = t.e;
        if (t.m) { const f = (x + z) / (CELL * 2); let done = sm(f - .12, f + .1, q.k * 1.22 - .06); if (s.play) done = Math.max(done, sm(.2, .8, sample(ox + x + t.m[0] * .6, oz + z + t.m[2] * .6))); const k = q.a * (1 - done), hop = Math.sin(Math.PI * k) * .34, d = t.m; x += d[0] * k; y += (d[1] || 0) * k + hop; z += d[2] * k; ry += (d[3] || 0) * k; rz += (d[4] || 0) * k; rx += (d[5] || 0) * k; if (d[6]) sc *= t.k == 'crumb' ? k : 1 + (d[6] - 1) * k; if (sc < .01) continue; }
        if (t.k == 'bag') { if (s.bag < .01) continue; sc *= sm(0, .25, s.bag); z += (1 - s.bag) * 2.6; y += Math.abs(Math.sin(s.bag * 18)) * .03 * (1 - s.bag); }
        if (t.k == 'lamp') { e = .15 + s.night * 2.4; if (li < 4 && m.base) lamps.set([ox + x, y + .12, oz + z, s.night * 2.1 * u], li++ * 4); } if (t.k == 'pane') e = .12 * (1 - s.night);
        put([ox + x, y, oz + z], [t.h[0] * sc, t.h[1] * sc, t.h[2] * sc], t.R * sc, t.r * sc, rx || ry || rz ? quat(rx, ry, rz) : Q0, t.c, t.g, e, t.nd);
      } }
    if (s.night > .02 && li < 4) { lamps.set([1.75, 1.35, 2.2, s.night * 1.25], li++ * 4); if (li < 4) lamps.set([4.1, 1.3, 1.7, s.night * .9], li++ * 4); }
    for (const k in grp) { const d = grp[k], to = k == 'yard' ? s.yard : s.kind == k ? 1 : 0; d.v = cl(d.v + (to ? dt / .9 : -dt / .4)); if (d.v > 0) { if (k != 'yard' && (!d.it || d.w !== w)) { d.it = around(k, w); d.w = w; } const N = d.it.length; for (const t of d.it) { const u = d.v >= 1 ? 1 : back(cl((d.v - t.i / N * .5) / .5)); if (u > .01) put([t.p[0] + (k == 'yard' ? 0 : (s.w - w) * (t.p[0] > w * .5 ? 1 : 0)), t.p[1] - (1 - u) * 1.2, t.p[2]], [t.h[0] * u, t.h[1] * u, t.h[2] * u], t.R * u, t.r * u, quat(...t.q), t.c, t.g, 0, 1); } } }
    const gy = -.15 - 3.35 * sm(0, 1, grp.condo.v) - .36 * grp.house.v - .5 * grp.yard.v * (1 - grp.condo.v); s.gy += (gy - s.gy) * (1 - Math.exp(-dt * 8));
    // the lid: roof up and away, front walls down into the ground
    if (s.lid > .004) { const o = 1 - s.lid, up = o * o * 8.5; for (const t of LID) { const rf = t.k == 'roof'; if (!rf && o > .985) continue; const e = t.k == 'glow' ? s.night * 1.15 : t.k == 'bulb' ? (.25 + s.night * 1.3) * (.55 + .45 * Math.sin(T * 2.4 + t.i * 1.9)) : 0; put([t.p[0] + (rf ? o * o * 1.2 : 0), t.p[1] + (rf ? up : -o * 2.1), t.p[2]], t.h, t.R, t.r, rf && o > 0 ? qm(quat(0, o * .25, -o * .12), quat(...t.q)) : quat(...t.q), t.c, t.g, e, 1); } if (s.lid > .95) for (let i = 0; i < 6; i++) { const p = (T * .22 + i / 6) % 1, k = (.12 + p * .24) * Math.sin(Math.PI * Math.min(1, p * 1.15)); put([1.7 + Math.sin(T * .7 + i) * .1 + p * .7, 4.2 + p * 1.9, 2 - p * .3], [k, k, k], k, k, Q0, [.97, .98, 1], 0, .12, 1); } }
    if (s.city > .02) for (const t of CITY) put([t.p[0], t.p[1] - (1 - s.city) * 6, t.p[2]], t.h, t.R, t.r, quat(...t.q), t.c, 0, 0, 2);
    walk(dt, T); kitty(dt, T); scenes(dt, T);
    if (s.sleep > .02) { const g = back(cl(s.sleep)); person({ T: 99, pal: 'a', x: 3.4 + 1.37, y: .62, z: 3.4 + 1.98, ry: 0, rx: -1.571, s: g, arms: [[-.2, -.1], [-.2, -.1]] }); bit(3.4 + 1.4, .5, 3.4 + 1.62, .74 * g, .3 * g + Math.sin(T * 1.5) * .014, 1.2 * g, '#9fc7a8', .22, .13); zz(4.95, 1.05, 4.1, T, g); }
    const solid = n; // bubbles, confetti, snow and the moon cast no shadows
    // soap bubbles lift off the line where dusty turns to clean
    for (const m of mods) { const q = room[id(m.c, m.r)]; if (q.k > .04 && q.k < .97 && q.a > .2) for (let i = 0; i < 12; i++) { const ph = (T * .55 + i * .618) % 1, f = q.k * 1.1, a = ((i * .377) % 1 - .5) * 2 * Math.min(f, 2 - f) * 1.6; const x = f * CELL * .96 + a, z = f * CELL * .96 - a; if (x < .1 || z < .1 || x > 3.3 || z > 3.3) continue; bub(m.c * CELL + x + Math.sin(T * 2 + i) * .06, .3 + ph * 1.5, m.r * CELL + z, (.035 + (i % 4) * .017) * Math.sin(Math.PI * ph), i); } }
    if (s.play && hand.on > 0) { hand.on -= dt * 1.4; const k = cl(hand.on * 2); put([hand.x, .72 + Math.sin(T * 14) * .03, hand.z], [.34 * k, .06 * k, .26 * k], .1, .05, quat(0, T * 1.2, 0), cTE, .2, .05, 1); for (let i = 0; i < 10; i++) { const ph = (T * .9 + i * .618) % 1; bub(hand.x + Math.cos(i * 2.4) * .4, .5 + ph * 1.1, hand.z + Math.sin(i * 2.4) * .4, (.04 + (i % 4) * .016) * Math.sin(Math.PI * ph) * k, i); } }
    if (s.party > 0) { s.party -= dt; for (let i = 0; i < 70; i++) { const t = (2.6 - s.party) * (.7 + (i % 5) * .09), a = i * 2.399, v = 1.2 + (i % 7) * .34; const y = .6 + t * 5.2 - t * t * 2.5; if (y < .1) continue; put([3.4 + Math.cos(a) * v * t, y, 3.4 + Math.sin(a) * v * t], [.07, .012, .045], .02, .008, quat(T * 5 + i, i, T * 4), [cTE, cSA, [1, 1, 1], [.44, .76, .88], [.95, .69, .2]][i % 5], .2, .25, 1); } }
    if (s.night > .3) { const g = sm(.3, .9, s.night), r2 = .62 * g + s.city * (s.off[0] > .1 ? .12 : .5); put([-3.6 - s.city * 5, 4.9 + g * .6 + s.city * (s.off[0] > .1 ? 2.1 : 3.3), -3.4 - s.city * 14], [r2, r2, r2], r2, r2, Q0, [1, .95, .8], 0, 1.1, 1); }
    // snow in winter, petals in spring, leaves in autumn
    if (s.fall > .02 && s0.season != 'summer') { const N = Math.round((WIN ? 150 : 46) * s.fall), open = s.lid < .6, pc = { winter: [[1, 1, 1]], spring: [[.97, .78, .84], [1, .9, .93]], autumn: [[.87, .5, .23], [.93, .66, .25], [.76, .36, .2]] }[s0.season]; for (let i = 0; i < N; i++) { const p = (i * .6180339 + T * (.05 + (i % 7) * .006)) % 1, y = 7.2 - p * 7.6, x = -3.4 + ((i * 7.31) % 13.6) + Math.sin(T * .8 + i) * .35, z = -2.6 + ((i * 4.77) % 13.4) + Math.cos(T * .6 + i * 1.3) * .3; if (x > -.35 && x < 7.2 && z > -.35 && z < 7.2 && (open ? y < 6.5 : y < 1.6 + (3.4 - Math.abs(z - 3.4)) * .6)) continue; const k = (WIN ? .032 + (i % 3) * .013 : .08) * cl(s.W / 9, .34, 1.25); put([x, y, z], WIN ? [k, k, k] : [k, k * .16, k * .7], WIN ? k : .03, WIN ? k : .01, WIN ? Q0 : quat(T * 1.3 + i, T + i, i), pc[i % pc.length], 0, WIN ? .5 * (1 - s.night) + .12 : .1, 1); } }
    // light and camera
    const el = (.62 + .42 * Math.sin(Math.PI * cl(s.day))) * (1 - .1 * s.night), az = .05 + s.day * 2.05, sun = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], nt = s.night, mix = (a, b) => a.map((v, i) => v + (b[i] - v) * nt), warm = sm(.55, 1, s.day);
    const sunC = mix([1.2, 1.1 - warm * .14, .95 - warm * .32], [.06, .09, .19]), sky = mix([.62, .70, .80], [.07, .12, .26]), gnd = mix([.44, .41, .38], [.035, .05, .11]);
    const asp = canvas.width / canvas.height, ft = Math.tan(.17), dist = Math.max(s.H, s.W / (asp * (s.eff || 1))) / ft, cp = Math.cos(s.pitch), eye = [s.tgt[0] + Math.sin(s.yaw) * cp * dist, s.tgt[1] + Math.sin(s.pitch) * dist, s.tgt[2] + Math.cos(s.yaw) * cp * dist], VP = mul(persp(.34, asp, Math.max(1, dist - 40), dist + 120), look(eye, s.tgt));
    const span = cl(s.W * 1.28 + 1.4, 4.6, Math.max(10.5, s.w * .62 + 4.4)), lt = [s.tgt[0], 0, s.tgt[2]], LM = mul(ortho(span, 1, 70), look([lt[0] + sun[0] * 32, sun[1] * 32, lt[2] + sun[2] * 32], lt));
    { const f = nrm(sub(s.tgt, eye)), x = nrm(cross(f, [0, 1, 0])); cam = { eye, f, x, y: cross(x, f), ft, asp }; }
    if (skip) return; // tests step the clock without drawing
    if (maskNew) { maskNew = false; gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MK, MK, gl.RED, gl.UNSIGNED_BYTE, mask); gl.activeTexture(gl.TEXTURE0); }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * F);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(D); gl.uniformMatrix4fv(UD.uVP, false, LM); gl.uniform2f(UD.uOff, 0, 0); gl.drawElementsInstanced(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0, solid);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...s.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(P);
    const yv = grp.yard.v * (1 - grp.condo.v);
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniformMatrix4fv(U.uLM, false, LM); gl.uniform2f(U.uOff, ...s.off); gl.uniform3f(U.uSun, ...sun); gl.uniform3f(U.uSunC, ...sunC); gl.uniform3f(U.uSkyC, ...sky); gl.uniform3f(U.uGndC, ...gnd); gl.uniform3f(U.uCam, ...eye); gl.uniform3f(U.uBg, ...s.bg); gl.uniform1f(U.uNight, nt); gl.uniform1f(U.uTex, 1 / SM); gl.uniform4fv(U.uRoom, rooms); gl.uniform4fv(U.uLamp, lamps); gl.uniform4f(U.uRect, -3.1 * yv, -2.4 * yv, s.w + 3.1 * yv, D2 + 3.8 * yv); gl.uniform1i(U.uSh, 0); gl.uniform1i(U.uMask, 1); gl.uniform1f(U.uPlay, s.play); gl.uniform1f(U.uFog, .66);
    gl.drawElementsInstanced(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0, n);
  };
  const bub = (x, y, z, r, i) => { if (r > .004) put([x, y, z], [r, r, r], r, r, Q0, i % 3 ? [.93, .99, 1] : [.56, .86, .93], 1, .3, 1); };
  // ---------- clean it yourself ----------
  const hand = { x: 0, z: 0, on: 0, l: null };
  const play = on => { s.play = on ? 1 : 0; mask.fill(0); maskNew = true; hand.l = null; hand.on = 0; };
  const wipe = (nx, ny, first) => { if (!cam) return; const a = (nx - s.off[0]) * cam.ft * cam.asp, b = (ny - s.off[1]) * cam.ft, d = [0, 1, 2].map(i => cam.f[i] + cam.x[i] * a + cam.y[i] * b), t = (.4 - cam.eye[1]) / d[1], x = cam.eye[0] + d[0] * t, z = cam.eye[2] + d[2] * t; if (x < -.6 || z < -.6 || x > D2 + .6 || z > D2 + .6) { hand.l = null; return; } hand.x = x; hand.z = z; hand.on = 1; const f = first || !hand.l ? [x, z] : hand.l, N = Math.max(1, Math.ceil(Math.hypot(x - f[0], z - f[1]) / .25)), rr = .78; for (let i = 0; i <= N; i++) { const cx = mixn(f[0], x, i / N), cz = mixn(f[1], z, i / N); for (let q = Math.max(0, Math.floor((cz - rr) / D2 * MK)); q <= Math.min(MK - 1, (cz + rr) / D2 * MK); q++) for (let p = Math.max(0, Math.floor((cx - rr) / D2 * MK)); p <= Math.min(MK - 1, (cx + rr) / D2 * MK); p++) { const e = Math.hypot((p + .5) / MK * D2 - cx, (q + .5) / MK * D2 - cz), v = 255 * (1 - sm(rr * .55, rr, e)); if (v > mask[q * MK + p]) mask[q * MK + p] = v; } } hand.l = [x, z]; maskNew = true; };
  const pct = () => { let t = 0; for (const v of mask) t += v > 110 ? 1 : 0; return t / mask.length; };
  const api = { s, room, id, setRooms, draw, skip: false, mods, CELL, M: me, play, wipe, pct, lift() { hand.l = null; }, fillMask() { mask.fill(255); maskNew = true; }, put: M2 => Object.assign(me, M2), settle() { mods.forEach(m => m.v = m.on ? 1 : 0); room.forEach(r => { r.k = r.want; r.a = r.want ? 0 : 1; }); for (const k in grp) grp[k].v = k == 'yard' ? s.yard : s.kind == k ? 1 : 0; s.w = wide(); for (const k in acts) acts[k] = s.scene == k ? 1 : 0; }, get count() { return n; } };
  return api;
};
/* ---------- the page ---------- */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),sm=(a,b,v)=>{const t=cl((v-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;
$$('.tick li').forEach(l=>l.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13"/><path pathLength="1" d="M9 15.500l4.200 4.200L21 11.500"/></svg>'));
// ---- prices and time on site, from js/config.js: the same numbers and rounding as price() and hoursFor() in js/site.js
const C=window.NR_CONFIG,SV=C.services,HT=C.homeTypes,PET=C.addons.find(a=>a.id=='pets')||{price:0,hours:0},FO=C.offers.founding,OFF=FO&&FO.active?FO.percent:0,q={s:'regular',t:'condo',bd:1,ba:1};
const pets=()=>$('#pets').checked,price=()=>{const s=SV[q.s],bd=q.s=='detail'?1:q.bd;return Math.round((s.base+(bd-1)*s.perBed+(q.ba-1)*s.perBath)*HT[q.t].factor/5)*5+(pets()?PET.price:0)};
const hours=()=>{const s=SV[q.s],bd=q.s=='detail'?1:q.bd,h=s.hours*HT[q.t].factor+(bd-1)*.5+(q.ba-1)*(q.s=='detail'?.75:.5)+(pets()?PET.hours:0);return Math.max(1.5,Math.round(h/.5)*.5)};
let shown=0,goal=0;const upd=()=>{const p=price(),h=hours();goal=Math.round(p*(100-OFF)/100);if(!shown)shown=goal;$('#reg').textContent=!OFF?(q.s=='regular'?'one-time clean':'estimate'):(q.s=='regular'?'then $':'regular price $')+p;
 for(const[k,w,m]of[['bd','bed',8],['ba','bath',6]]){const off=k=='bd'&&q.s=='detail';$('#'+k).textContent=off?'Any beds':q[k]+' '+w+(q[k]>1?'s':'');$$(`[data-k=${k}]`).forEach(b=>b.disabled=off||(b.dataset.d<0?q[k]<=1:q[k]>=m))}
 $('#hb').textContent=(h%1?Math.floor(h)+'½':h)+' hours';$('#hy').textContent='That’s about how long your clean takes.'+(q.s=='regular'?` Every two weeks, it adds up to ${h*26} hours a year.`:' Here’s what to do with it.');
 const bk=$('#bk');if(bk)bk.href=bk.dataset.to+`?s=${q.s}&h=${q.t}&bd=${q.bd}&ba=${q.ba}`+(pets()?'&x=pets':'');
 if(calm||!H)$('#amt').textContent='$'+(shown=goal)};
// ---- the season outside is Toronto's, today
const mon=+new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',month:'numeric'}).format(new Date),season=mon==12||mon<4?'winter':mon<6?'spring':mon<9?'summer':'autumn';
let calm=matchMedia('(prefers-reduced-motion:reduce)').matches;const cv=$('#home'),stage=$('#stage'),chs=$$('.ch'),LAST=chs.length-1;let narrow=innerWidth<900,still=calm,H=null;
try{H=Home3D(cv,narrow,{season})}catch(e){console.warn(e)}
const hx=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
const DAY=['#b5e2f2','#c3e7f4','#d3edf5','#e3f1f0','#f5ebd2','#f2e0b8','#efd9ae','#071b3a'],BG=DAY.map(hx);
// The phone's browser bar follows the page from morning to night.
const tint=c=>{const m=$('meta[name=theme-color]');if(m&&m.content!=c)m.content=c};
//        target x,y,z       yaw  pitch  half-width, half-height, wide
const HOME=[3.4,.25,3.4,.785,.60,5.5,3.75,0],WIDE=()=>[3.4,narrow?2.9:2.7,3.4,.785,.2,narrow?9.4:12.5,7.2,1],LIV=[1.72,.48,5.15,.72,.52,2.75,1.95,0];
const K=[HOME,[1.6,.5,1.45,.50,.56,2.35,1.95,0],[5.0,.42,1.7,.74,.60,2.45,2.0,0],null,null,null,[3.4,.25,3.4,.60,.58,5.5,3.75,0],[4.35,.45,4.25,.88,.52,4.5,3.1,0]];
const bl=(a,b,t)=>a.map((v,n)=>mix(v,b[n],t));
let scene='movie',picked=0,st=0;
const keyOf=(i,ci,p)=>{if(i==0)return bl(HOME,WIDE(),wide0);if(i==3)return bl([5.15,.4,5.05,.8,.6,2.85,2.05,0],LIV,ci<3?0:ci>3?1:sm(.44,.56,p));if(i==5)return scene=='brunch'?[1.7,.5,2.0,.5,.5,2.45,1.95,0]:LIV;if(i==LAST)return bl(K[7],WIDE(),ci==LAST?sm(.44,.66,p):0);if(i!=4)return K[i];
 const w=H.s.w,y=.70,ph=.60,hw=(w*Math.cos(y)+6.8*Math.sin(y))/2,hh=(w*Math.sin(y)+6.8*Math.cos(y))*Math.sin(ph)/2,x=q.t=='town'?1.6:q.t=='house'?.9:.35;return[w/2-(q.t=='town'?.7:0),q.t=='condo'?-.5:.15,3.4+(q.t=='house'?.4:0),y,ph,hw+x,hh+(q.t=='condo'?1.75:q.t=='town'?1.7:1.15),0]};
let cur=null,drag=0,dv=0,T=0,last=0,on=true,kick=0,hero=calm?99:0,wide0=calm?0:1,mode='',nx=0,game=null;
// A slow device gets fewer pixels; one that still can't manage 15 frames a second rests on the still picture, and the button plays it again.
let slow=0,res=1,hard=0;
const pace=ms=>{slow=slow*.94+Math.min(ms,200)*.06;hard=Math.max(0,hard+(ms>67?1:-1));if((slow>42&&T>3||hard>3)&&res>.55){res*=.82;slow=16;size()}if(hard>9&&!asked&&!game)rest()};
let asked=false;const rest=()=>{calm=still=true;cur=null;hero=99;H.s.lid=0;H.settle();kick=2;hold()};
const hold=()=>{$('#hold').ariaPressed=String(still);$('#hold').ariaLabel=$('#hold').title=still?'Play motion':'Pause motion'};
const size=()=>{narrow=innerWidth<900;const d=Math.min(devicePixelRatio||1,narrow?1.75:1.6)*res,r=stage.getBoundingClientRect(),w=Math.round(r.width*d),h=Math.round(r.height*d);if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}kick=2};
const where=()=>{const ref=narrow?innerHeight*.74:innerHeight*.5;for(let i=0;i<chs.length;i++){const r=chs[i].getBoundingClientRect();if(ref<r.bottom||i==LAST)return[i,cl((ref-r.top)/r.height)]}};
const ORDER=['living','kitchen','bath','bed'],RID={kitchen:0,bath:1,living:8,bed:9};
const frame=dt=>{
  const[i,p]=where(),s=H.s,R=H.room;
  if(i==0)hero+=dt;else if(hero<4.2)hero=4.2;wide0=1-sm(1.3,4,hero);
  const j=p>.5?Math.min(i+1,LAST):Math.max(i-1,0),t=p>.5?sm(.78,1.22,p):sm(.78,1.22,p+1),a=p>.5?i:j,b=p>.5?j:i,ka=keyOf(a,i,p),kb=keyOf(b,i,p),k=bl(ka,kb,a==b?0:t);
  if(!cur||calm)cur=[...k];const e=1-Math.exp(-dt*(i==0&&hero<4.5?14:5.5));cur=cur.map((v,n)=>v+(k[n]-v)*e);
  dv*=Math.exp(-dt*4);if(!grab)drag*=Math.exp(-dt*.7);const wd=cur[7];
  s.tgt=[cur[0],cur[1],cur[2]];s.yaw=cur[3]+(game?0:drag)*(1-wd*.6)+(still||game?0:Math.sin(T*.32)*.07*(1-wd*.5));s.pitch=cur[4];s.W=cur[5];s.H=cur[6];s.eff=narrow?.96:mix(.6,1,wd);s.off=narrow?[0,mix(-.05,-.16,wd)]:[mix(.39,a==LAST?.44:.27,wd),mix(0,-.12,wd)];
  const bt=sm(.1,.9,a==b?0:t);s.bg=BG[a].map((v,n)=>mix(v,BG[b][n],bt));document.body.style.setProperty('--bg',`rgb(${s.bg.map(v=>Math.round(v*255)).join()})`);
  const vl=n=>n>0&&n<6?1:n==LAST?(narrow?0:.86):(n?.55:.3)*(1-wd);stage.style.setProperty('--veil',mix(vl(a),vl(b),a==b?0:t).toFixed(3));
  tint(DAY[a]);const night=a==LAST?1:b==LAST?t:0,dk=night>.5;if((mode=='d')!=dk||!mode){mode=dk?'d':'l';document.documentElement.classList.toggle('dark',dk);document.documentElement.style.setProperty('--ink',dk?'#fff':'#0a2d5c')}
  const cosy=i==5&&scene=='movie'&&p>.12&&p<.9?.6:0;nx+=(cosy-nx)*(1-Math.exp(-dt*5));s.night=Math.max(sm(.15,.9,night),nx);
  const w1=(n)=>calm?1:i>n?1:i<n?0:sm(.24,.72,p),man=s.mann={room:'living',p:1,act:'wave'};let pet=null;s.scene=null;s.lid=0;s.bag=0;s.sleep=0;s.fall=i==4?0:wd>.3?1:.6;s.yard=i==4?0:1;s.kind=i==4?q.t:null;
  H.setRooms(i==4?q.bd:1,i==4?q.ba:1);
  // first screen: the house opens, Mann walks in, cleans, waves; a while later life happens again
  if(i==0){s.lid=1-sm(2,3.6,hero);const c=(hero-4.2)%20;pet=[.72,.62,5.15,1.1,0];
    if(game){for(const n of[0,1,8,9])R[n].want=0;Object.assign(man,{room:'out',spot:[6.7,8.6],act:'wave',hop:game.done})}
    else if(calm){for(const n of[0,1,8,9])R[n].want=1}
    else{const n=Math.floor((c-.3)/2.7);ORDER.forEach((r,m)=>R[RID[r]].want=hero<4.2||c<.6||c>18?0:cl((c-.6-m*2.7)/2.3));if(hero<3)Object.assign(man,{room:'out',p:0});else if(hero<4.2||c<.3)Object.assign(man,{room:'living',p:0,act:''});else if(n<4)Object.assign(man,{room:ORDER[n],p:cl((c-.6-n*2.7)/2.3),act:''})}}
  if(i>=1&&i<=3){R[0].want=w1(1);R[1].want=w1(2);const v=i<3?0:p;R[9].want=calm?1:sm(.16,.46,v);R[8].want=calm?1:sm(.52,.8,v);
    Object.assign(man,i==1?{room:'kitchen',p:w1(1)}:i==2?{room:'bath',p:w1(2)}:p<.49?{room:'bed',p:sm(.16,.46,p)}:{room:'living',p:sm(.52,.8,p)},{act:''});if(i==3&&p>.86)man.act='wave';pet=i==1?[2.98,.05,2.5,-2,0]:i==2?[6.3,.51,2.8,-2.3,0]:[.72,.62,5.15,1.1,0]}
  if(i>=4)for(const m of H.mods)R[H.id(m.c,m.r)].want=i==4&&q.s=='detail'&&(m.type=='living'||m.type=='bed')?0:1;
  if(i==4&&pets())pet=[1.45,.07,6.15,.75,0];
  if(i==5){if(!still&&!picked&&(st+=dt)>5){st=0;const A=['movie','nap','brunch','play'];setScene(A[(A.indexOf(scene)+1)%4])}s.scene=scene;Object.assign(man,{room:scene=='brunch'?'living':'kitchen',p:.5+.47*Math.sin(T*.3),act:''});pet={movie:[2.62,.07,5.85,.6,1],nap:[1.9,.34,4.95,.6,1],brunch:[2.98,.05,2.6,-2,0],play:[2.75,.07,4.75,.3,0]}[scene]}
  const ho=i==6?cl((p-.2)/.56):i<6?0:1;
  if(i==6){const W=[['living',.1,.3],['bed',.31,.5],['bath',.52,.7],['kitchen',.72,.9]];for(const[r,x,y]of W)R[RID[r]].want=calm?1:sm(x,y,ho);const n=W.find(w=>ho<w[2]);if(ho<.05||ho>.93)Object.assign(man,{room:'out',spot:[2.38,10.2],p:1,act:'',hide:ho<.05,tool:'case'});else Object.assign(man,{room:(n||W[3])[0],p:n?cl((ho-n[1])/(n[2]-n[1])):1,act:''});s.bag=ho<.05?1-ho/.05:ho>.93?(ho-.93)/.07:0}
  if(i==LAST){s.sleep=sm(.1,.3,p)*(1-sm(.6,.72,p));s.lid=sm(.48,.68,p);Object.assign(man,{room:'out',spot:[6.7,8.6],act:'wave'});pet=[5.6,.57,5.7,.5,1]}
  s.cat=pet;s.city=Math.max(wd>.02?sm(.02,.6,wd):0,0);s.day=i<4?.12+(a+t)*.07:i==4?.4:i==5?.45:mix(.34,.98,ho);
  chs.forEach((x,n)=>{if(n>0&&n<4){const L=x.querySelectorAll('.tick li'),v=calm?1:n<i?1:n>i?0:n==3?(p<.5?sm(.16,.46,p)*.25:.25+sm(.52,.8,p)*.75):sm(.24,.72,p);L.forEach((l,m)=>l.classList.toggle('on',v>(m+.6)/L.length*.96))}});
  const mn=Math.round(ho*60)*5,hh=11+Math.floor(mn/60);$('#ck').textContent=((hh-1)%12+1)+':'+String(mn%60).padStart(2,'0');$('#ap').textContent=hh>11?'pm':'am';const si=mn>=300?3:mn>=30?2:mn>=15?1:0;$$('.tl li').forEach((l,n)=>l.classList.toggle('on',n==si));
  if(shown!=goal){const d=goal-shown;shown+=Math.abs(d)<2?d:d*(1-Math.exp(-dt*9));$('#amt').textContent='$'+Math.round(shown)}
  $('#game').classList.toggle('off',calm||i!=0||hero<4.4);if(game&&i!=0)stop();if(game&&!game.done)tick(dt);
  H.draw(dt,T);if(!cv.classList.contains('on'))cv.classList.add('on')};
// ---- clean it yourself
const show=(a,b,c)=>{$('#gs').hidden=!a;$('#hud').hidden=!b;$('#gr').hidden=!c};
const start=()=>{game={t:0,go:0,done:0};drag=0;H.play(true);stage.classList.add('playing');show(0,1,0);$('#gp').textContent='0%';$('#gi').style.width=0;$('#gt').textContent='0 s';if(narrow)scrollTo({top:0,behavior:'smooth'})};
const stop=()=>{if(!game)return;const d=game.done;game=null;H.play(false);stage.classList.remove('playing');show(1,0,0);if(d){for(const n of[0,1,8,9])Object.assign(H.room[n],{a:0,k:1,want:1});hero=4.2+11.6}else hero=4.2};
const tick=dt=>{if(game.go)game.t+=dt;const v=H.pct(),n=Math.min(100,Math.round(v*101));$('#gp').textContent=n+'%';$('#gi').style.width=n+'%';$('#gt').textContent=Math.round(game.t)+' s';if(v>.975){game.done=1;H.fillMask();H.s.party=2.6;$('#gh').textContent=`Spotless in ${Math.max(1,Math.round(game.t))} seconds`;show(0,0,1)}};
$('#gs').onclick=start;$('#ga').onclick=()=>{stop();start()};$('#gx').onclick=stop;$('#gr a').addEventListener('click',()=>setTimeout(stop,50));
const nd=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2]};
let grab=0,gx=0;cv.addEventListener('pointerdown',e=>{grab=1;gx=e.clientX;cv.setPointerCapture?.(e.pointerId);if(game&&!game.done){game.go=1;H.wipe(...nd(e),true)}});
cv.addEventListener('pointermove',e=>{if(game){if(!game.done&&(grab||e.pointerType=='mouse')){game.go=1;for(const x of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e])H.wipe(...nd(x))}kick=2;return}if(!grab)return;drag=cl(drag+(gx-e.clientX)*.0065,-1.1,1.1);gx=e.clientX;kick=2});
for(const n of['pointerup','pointercancel','pointerleave'])cv.addEventListener(n,()=>{grab=0;H?.lift()});
// ---- hours back
const setScene=a=>{scene=a;$$('#acts button').forEach(b=>b.ariaPressed=String(b.dataset.a==a));kick=3};$$('#acts button').forEach(b=>b.onclick=()=>{picked=1;setScene(b.dataset.a)});setScene('movie');
// ---- clock
const loop=now=>{requestAnimationFrame(loop);const raw=now-last,dt=Math.min(.05,raw/1000||.016);last=now;if(!on||document.hidden)return;if(still&&kick<=0)return;if(!still){T+=dt;if(raw<1500)pace(raw)}kick=calm?Math.min(kick,1.2)-.3:kick-dt;frame(calm?1:dt);if(calm)H.settle()};
if(H){size();addEventListener('resize',size);new IntersectionObserver(e=>{on=e[0].isIntersecting;kick=2;document.documentElement.classList.toggle('past',!on&&e[0].boundingClientRect.top<0)},{rootMargin:'80px'}).observe($('#story'));addEventListener('scroll',()=>kick=2,{passive:true});upd();if(calm){H.s.lid=0;H.settle();$('#hold').hidden=true}requestAnimationFrame(loop);window.__nr={H,frame,q,upd,start,stop,setScene(a){picked=1;setScene(a)},get T(){return T},set T(v){T=v},set hero(v){hero=v},get game(){return game}}}
else{$('#hold').hidden=true;$('#game').hidden=true;$('#game').style.display='none';document.documentElement.classList.add('flat');upd();$$('.tick li').forEach(l=>l.classList.add('on'));$('#amt').textContent='$'+goal}
$('#hold').onclick=()=>{still=!still;if(!still){calm=false;asked=true}hold()};
// ---- controls
// On a phone a chapter taller than the space under the picture sticks by its end, so its buttons are never out of reach (--h in css/home3d.css).
if(window.ResizeObserver){const ro=new ResizeObserver(E=>E.forEach(e=>e.target.style.setProperty('--h',Math.ceil(e.target.offsetHeight)+'px')));$$('.ch>div').forEach(d=>ro.observe(d))}
const ping=()=>{upd();kick=3};$('#pf').onsubmit=e=>e.preventDefault();$('#pf').addEventListener('change',e=>{const t=e.target;if(t.name)q[t.name]=t.value;ping()});$$('[data-k]').forEach(b=>b.onclick=()=>{q[b.dataset.k]+=+b.dataset.d;ping()});
}
})();
