// Vue 3D paramétrique du convoyeur à bande et de la station de pesage (Three.js).
// Géométrie générée par code à partir des paramètres (hypothèses) ; elle sera remplacée
// par des modèles GLB issus de Blender une fois les plans de TSP3 disponibles.
// Repère : x le long de la bande (queue → tête), y vertical, z transversal.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const H = 1.1;          // hauteur du brin porteur (m) - hypothèse visuelle
const R = 0.3;          // rayon des tambours (m) - hypothèse visuelle
const TROUGH = 25 * Math.PI / 180; // angle d'auge (hypothèse)
const MAT_SEG = 320;    // segments du tas de matière
const MAT_PTS = 11;     // points par section transversale

export { COMPONENTS } from './components.js';

export class Scene3D {
  constructor(container, onSelect) {
    this.container = container;
    this.onSelect = onSelect;
    const w = container.clientWidth, h = container.clientHeight;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio));
    r.setSize(w, h);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.setSize(w, h);
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    container.appendChild(this.labels.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe4e3dd);
    this.scene.fog = new THREE.Fog(0xe4e3dd, 40, 140);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 300);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.3));
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(sun, sun.target);

    this.mats = {
      steel: new THREE.MeshStandardMaterial({ color: 0x55606a, metalness: 0.5, roughness: 0.55 }),
      roller: new THREE.MeshStandardMaterial({ color: 0x8a949c, metalness: 0.7, roughness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x24282c, metalness: 0.3, roughness: 0.6 }),
      weigh: new THREE.MeshStandardMaterial({ color: 0xf26a1b, metalness: 0.3, roughness: 0.5 }),
      cell: new THREE.MeshStandardMaterial({ color: 0xf2b705, metalness: 0.4, roughness: 0.4 }),
      cell2: new THREE.MeshStandardMaterial({ color: 0xf2b705, metalness: 0.4, roughness: 0.4 }),
      sensor: new THREE.MeshStandardMaterial({ color: 0x1f6fd1, metalness: 0.3, roughness: 0.5 }),
      cabinet: new THREE.MeshStandardMaterial({ color: 0xd4d6d1, metalness: 0.2, roughness: 0.7 }),
      motor: new THREE.MeshStandardMaterial({ color: 0x2f6b4f, metalness: 0.3, roughness: 0.5 }),
      matter: new THREE.MeshStandardMaterial({ color: 0x9a9283, roughness: 0.95, flatShading: true, side: THREE.DoubleSide }),
      cable: new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.8 }),
    };
    this.beltTex = this.makeBeltTexture();
    this.mats.belt = new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.85, side: THREE.DoubleSide });
    this.mats.beltRet = new THREE.MeshStandardMaterial({ map: this.beltTex.clone(), roughness: 0.85, side: THREE.DoubleSide });
    this.mats.beltRet.map.needsUpdate = true;
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 256; this.screenCanvas.height = 160;
    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    this.scene.add(ground);
    const grid = new THREE.GridHelper(400, 200, 0xb3afa4, 0xbdb9ae);
    grid.position.y = 0.002;
    this.scene.add(grid);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let down = null;
    r.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const b = r.domElement.getBoundingClientRect();
      this.pointer.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.root.children, true)[0];
      let o = hit?.object;
      while (o && !o.userData.cid) o = o.parent;
      this.select(o ? o.userData.cid : null);
    });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.showLabels = true;
    this.selected = null;
    this.wheelAngle = 0; this.pulleyAngle = 0;
  }

  makeBeltTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * 256, Math.random() * 64, 2, 2); }
    g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 10, 64);          // repère transversal (visualise le défilement)
    g.fillStyle = '#4a4a4a'; for (let x = 64; x < 256; x += 64) g.fillRect(x, 0, 3, 64);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // profil transversal de l'auge : y relatif au fond, pour z dans [-B/2, B/2]
  troughY(z, B) {
    const c = 0.38 * B / 2;
    const a = Math.abs(z);
    return a <= c ? 0 : (a - c) * Math.tan(TROUGH);
  }

  part(cid, ...objs) {
    const g = new THREE.Group();
    g.userData.cid = cid;
    for (const o of objs) { o.castShadow = true; o.receiveShadow = true; g.add(o); }
    this.root.add(g);
    this.parts[cid] = g;
    return g;
  }
  box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
  cyl(r, len, mat, x, y, z, axis = 'z', seg = 20) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
    if (axis === 'z') m.rotation.x = Math.PI / 2; else if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z); return m;
  }
  label(text, cls, x, y, z, parent) {
    const d = document.createElement('div');
    d.className = 'lbl ' + (cls || '');
    d.textContent = text;
    const o = new CSS2DObject(d);
    o.position.set(x, y, z);
    (parent || this.root).add(o);
    return d;
  }

  build(p) {
    if (this.root) { this.scene.remove(this.root); this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.element) o.element.remove(); }); }
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.parts = {};
    this.p = { ...p };
    const L = p.convLength, B = p.beltWidth, M = this.mats;
    const zs = B / 2 + 0.18;           // position des longerons
    this.L = L; this.B = B;

    // châssis : longerons + pieds + traverses
    const frame = [];
    for (const s of [-1, 1]) frame.push(this.box(L, 0.16, 0.08, M.steel, L / 2, H - 0.32, s * zs));
    for (let x = 1; x < L; x += 3) for (const s of [-1, 1]) frame.push(this.box(0.08, H - 0.4, 0.08, M.steel, x, (H - 0.4) / 2, s * zs));
    for (let x = 1; x < L; x += 3) frame.push(this.box(0.06, 0.06, 2 * zs, M.steel, x, 0.25, 0));
    this.part('frame', ...frame);

    // tambours
    const head = this.cyl(R, B + 0.1, M.dark, L, H - R, 0);
    const motor = this.box(0.55, 0.45, 0.5, M.motor, L - 0.1, H - R - 0.05, -(zs + 0.5));
    const shaft = this.cyl(0.05, zs + 0.3, M.roller, L, H - R, -(zs + 0.15) / 2 - 0.1);
    this.part('head', head, motor, shaft);
    this.headPulley = head;
    const tail = this.cyl(R, B + 0.1, M.dark, 0, H - R, 0);
    this.part('tail', tail);
    this.tailPulley = tail;

    // bande : brin porteur en auge + brin de retour plat
    const nx = Math.max(2, Math.round(L / 0.5)), nzp = 9;
    const gb = new THREE.PlaneGeometry(L, B, nx, nzp - 1);
    const pos = gb.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + L / 2, z = pos.getY(i);
      pos.setXYZ(i, x, H + this.troughY(z, B), z);
    }
    gb.computeVertexNormals();
    this.beltTex.repeat.set(L / 4, 1);
    const beltTop = new THREE.Mesh(gb, M.belt);
    const gr = new THREE.PlaneGeometry(L, B);
    gr.rotateX(-Math.PI / 2); gr.translate(L / 2, H - 2 * R, 0);
    M.beltRet.map.repeat.set(L / 4, 1);
    const beltRet = new THREE.Mesh(gr, M.beltRet);
    // enroulements sur les tambours
    const wrap = (x, a0) => { const g = new THREE.CylinderGeometry(R + 0.012, R + 0.012, B, 24, 1, true, a0, Math.PI); const m = new THREE.Mesh(g, M.dark); m.rotation.x = Math.PI / 2; m.position.set(x, H - R, 0); return m; };
    this.part('belt', beltTop, beltRet, wrap(L, Math.PI / 2 + Math.PI), wrap(0, Math.PI / 2));

    // stations porteuses (auge 3 rouleaux), rouleaux de retour
    const a = p.idlerSpacing, n = p.nWeighIdlers;
    const xb = p.bridgePos;
    const half = (n - 1) * a / 2;
    const weighX = []; for (let k = 0; k < n; k++) weighX.push(xb - half + k * a);
    const idl = [], wid = [];
    const idlerSet = (x, mat, out) => {
      const c = 0.38 * B, wl = 0.33 * B, rr = 0.065;
      out.push(this.cyl(rr, c, mat, x, H - rr, 0));
      for (const s of [-1, 1]) {
        const m = this.cyl(rr, wl, mat, x, 0, 0);
        m.rotation.set(Math.PI / 2 + s * -TROUGH, 0, 0);
        const zc = s * (c / 2 + wl / 2 * Math.cos(TROUGH));
        m.position.set(x, H - rr + wl / 2 * Math.sin(TROUGH) + 0.01, zc);
        out.push(m);
      }
      out.push(this.box(0.06, 0.06, 2 * zs, mat === M.roller ? M.steel : M.weigh, x, H - 0.2, 0));
    };
    // stations fixes de part et d'autre du pont, régulièrement espacées
    const fixed = [];
    for (let x = xb - half - a; x > 0.6; x -= a) fixed.push(x);
    for (let x = xb + half + a; x < L - 0.6; x += a) fixed.push(x);
    for (const x of fixed) idlerSet(x, M.roller, idl);
    this.part('idlers', ...idl);
    const ret = [];
    for (let x = 1.5; x < L - 0.5; x += 3) ret.push(this.cyl(0.06, B + 0.1, M.roller, x, H - 2 * R - 0.065, 0));
    this.part('ret', ...ret);

    // pont peseur : rouleaux peseurs + cadre + cellules
    for (const x of weighX) idlerSet(x, M.weigh, wid);
    const bl = Math.max(0.5, (n - 1) * a + 0.5);
    for (const s of [-1, 1]) wid.push(this.box(bl, 0.1, 0.07, M.weigh, xb, H - 0.27, s * (zs - 0.1)));
    this.bridge = this.part('bridge', ...wid);
    this.bridge.userData.y0 = 0;
    const mkCell = (s, mat) => [
      this.cyl(0.07, 0.14, mat, xb, H - 0.39, s * (zs - 0.1), 'y'),
      this.box(0.3, 0.03, 0.2, M.steel, xb, H - 0.475, s * (zs - 0.1)),
    ];
    this.part('lc1', ...mkCell(-1, M.cell));
    this.part('lc2', ...mkCell(1, M.cell2));
    // cotation de la longueur effective (sol)
    const lwg = new THREE.Mesh(new THREE.PlaneGeometry(n * a, 2 * zs + 0.3), new THREE.MeshBasicMaterial({ color: 0xf26a1b, transparent: true, opacity: 0.22, depthWrite: false }));
    lwg.rotation.x = -Math.PI / 2; lwg.position.set(xb, 0.01, 0);
    this.root.add(lwg);

    // capteur de vitesse sur le brin de retour
    const xs = Math.min(L - 1, xb + half + 2.2);
    const wheel = this.cyl(p.wheelDiam / 2, 0.06, M.sensor, xs, H - 2 * R - p.wheelDiam / 2 - 0.006, 0.25);
    const arm = this.box(0.5, 0.05, 0.05, M.steel, xs - 0.25, H - 2 * R - p.wheelDiam / 2, 0.25);
    const enc = this.cyl(0.06, 0.12, M.sensor, xs, H - 2 * R - p.wheelDiam / 2, 0.36);
    const post = this.box(0.05, H - 2 * R - 0.1, 0.05, M.steel, xs - 0.5, (H - 2 * R) / 2 - 0.05, 0.25);
    this.part('speed', wheel, arm, enc, post);
    this.wheel = wheel; this.xs = xs;

    // armoire du contrôleur
    const zc = -(zs + 1.6);
    const cab = this.box(0.8, 1.9, 0.45, M.cabinet, xb, 0.95, zc);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.29), new THREE.MeshBasicMaterial({ map: this.screenTex }));
    screen.position.set(xb, 1.45, zc + 0.226);
    const plinth = this.box(0.85, 0.1, 0.5, M.dark, xb, 0.05, zc);
    const leds = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: 0x333333 })); m.position.set(xb - 0.12 + i * 0.12, 1.2, zc + 0.23); return m; });
    this.leds = leds;
    this.part('ctrl', cab, screen, plinth, ...leds);
    // câbles (cellules et capteur → armoire)
    const cable = (pts) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v))), 40, 0.015, 6), M.cable);
    this.root.add(
      cable([[xb, H - 0.45, -(zs - 0.1)], [xb, 0.4, -zs - 0.2], [xb, 0.05, zc + 0.6], [xb, 0.3, zc + 0.2]]),
      cable([[xb, H - 0.45, zs - 0.1], [xb + 0.15, 0.2, zs], [xb + 0.15, 0.04, 0], [xb + 0.1, 0.04, zc + 0.6], [xb + 0.1, 0.3, zc + 0.2]]),
      cable([[xs, H - 2 * R - 0.1, 0.42], [xs, 0.1, 0.5], [xs - 0.5, 0.03, zc + 0.3], [xb + 0.25, 0.04, zc + 0.5], [xb + 0.2, 0.3, zc + 0.2]]),
    );

    // trémie de chargement
    const xf = p.feedPos;
    const hop = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * B, 0.25 * B, 0.9, 4, 1, true), M.steel);
    hop.rotation.y = Math.PI / 4; hop.position.set(xf, H + 1.25, 0);
    hop.material = M.steel.clone(); hop.material.side = THREE.DoubleSide;
    const legs = [-1, 1].flatMap(s => [-1, 1].map(t => this.box(0.06, H + 1.0, 0.06, M.steel, xf + t * 0.5 * B, (H + 1.0) / 2, s * (zs + 0.12))));
    this.stream = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.25), M.matter);
    this.stream.position.set(xf, H + 0.45, 0);
    this.part('feed', hop, ...legs, this.stream);

    // matière : maillage déformable
    const mg = new THREE.BufferGeometry();
    const mpos = new Float32Array((MAT_SEG + 1) * MAT_PTS * 3);
    mg.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
    const idx = [];
    for (let i = 0; i < MAT_SEG; i++) for (let j = 0; j < MAT_PTS - 1; j++) {
      const a0 = i * MAT_PTS + j, b0 = a0 + MAT_PTS;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
    mg.setIndex(idx);
    const mm = new THREE.Mesh(mg, M.matter);
    mm.castShadow = true; mm.frustumCulled = false;
    this.part('material', mm);
    this.matMesh = mm;

    // étiquettes
    this.lbl = {
      lc1: this.label('LC1', 'cell', xb, H - 0.5, -(zs + 0.35)),
      lc2: this.label('LC2', 'cell', xb, H - 0.5, zs + 0.35),
      speed: this.label('Vitesse', 'spd', xs, H - 2 * R - 0.35, 0.6),
      ctrl: this.label('Tersus', 'ctl', xb, 2.15, zc),
      bridge: this.label('Pont peseur', 'brg', xb, H + 0.55, 0),
      feed: this.label('Chargement', '', xf, H + 1.95, 0),
      head: this.label('Tambour moteur', '', L, H + 0.25, 0),
    };
    for (const d of Object.values(this.lbl)) d.style.display = this.showLabels ? '' : 'none';

    // caméra et ombres
    const sun = this.sun;
    sun.position.set(xb - 8, 14, 10); sun.target.position.set(xb, 0, 0);
    const sc = sun.shadow.camera; sc.left = -L; sc.right = L; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 60; sc.updateProjectionMatrix();
    if (!this.camSet) this.view('station');
    this.camSet = true;
    if (this.selected) this.highlight(this.selected, true);
  }

  view(name) {
    const L = this.L, xb = this.p.bridgePos;
    const v = {
      station: [[xb + 4.2, 3.2, 5.2], [xb + 0.4, H - 0.1, -0.3]],
      global: [[L * 0.5 + 2, L * 0.38 + 3, L * 0.62 + 4], [L / 2, 0.6, 0]],
      side: [[xb, 1.2, 7.5], [xb, 0.9, 0]],
      top: [[L / 2, L * 0.9, 0.01], [L / 2, 0, 0]],
    }[name];
    if (!v) return;
    this.camera.position.set(...v[0]);
    this.controls.target.set(...v[1]);
    this.controls.update();
  }

  highlight(cid, on) {
    const g = this.parts?.[cid];
    if (!g) return;
    g.traverse(o => {
      if (!o.isMesh || !o.material.emissive) return;
      if (on) { if (!o.userData.mat0) { o.userData.mat0 = o.material; o.material = o.material.clone(); } o.material.emissive.setHex(0x2a6cff); o.material.emissiveIntensity = 0.45; }
      else if (o.userData.mat0) { o.material.dispose(); o.material = o.userData.mat0; delete o.userData.mat0; }
    });
  }

  select(cid) {
    if (this.selected) this.highlight(this.selected, false);
    this.selected = cid;
    if (cid) this.highlight(cid, true);
    this.onSelect?.(cid);
  }

  setLabels(on) {
    this.showLabels = on;
    for (const d of Object.values(this.lbl || {})) d.style.display = on ? '' : 'none';
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h); this.labels.setSize(w, h);
  }

  // mise à jour à partir de l'état du simulateur
  update(sim) {
    const s = sim.s, p = sim.p, u = sim.u;
    if (!this.root) return;
    // défilement de la bande : texture décalée du déplacement cumulé P
    const per = 4; // m par répétition de texture
    this.beltTex.offset.x = -(sim.P % per) / per;
    this.mats.beltRet.map.offset.x = (sim.P % per) / per;
    this.headPulley.rotation.y = this.tailPulley.rotation.y = -sim.P / R;
    this.wheel.rotation.y = sim.P * (1 - u.slip / 100) / (p.wheelDiam / 2);
    // décalage latéral (désalignement), exagéré x1
    const zoff = u.misalign;
    this.parts.belt.position.z = zoff;
    this.matMesh.position.z = zoff;

    // matière
    const prof = sim.profile(MAT_SEG + 1);
    const B = this.B, pos = this.matMesh.geometry.attributes.position.array;
    const rho = p.density * 1000;
    const w = 0.62 * B;
    let k = 0;
    for (let i = 0; i <= MAT_SEG; i++) {
      const x = i / MAT_SEG * this.L;
      const q = prof[Math.min(i, MAT_SEG)];
      const A = q / rho;                   // m² de section
      const h = q > 0.01 ? 1.5 * A / (w * 0.62) : 0; // hauteur (forme ~ parabolique)
      for (let j = 0; j < MAT_PTS; j++) {
        const zr = j / (MAT_PTS - 1) * 2 - 1;     // -1..1
        const z = zr * w / 2;
        const base = H + this.troughY(z, B) + 0.012;
        const y = base + h * Math.max(0, 1 - zr * zr) - (q > 0.01 ? 0 : 0.03);
        pos[k++] = x; pos[k++] = y; pos[k++] = z;
      }
    }
    this.matMesh.geometry.attributes.position.needsUpdate = true;
    this.matMesh.geometry.computeVertexNormals();
    // flux sous la trémie
    const qf = s.qFeed || 0;
    this.stream.visible = qf > 0.1 && s.V_real > 0.02;
    this.stream.scale.set(1, 1, Math.min(2.5, 0.3 + qf / 25));

    // pont peseur : déflexion exagérée proportionnelle à la charge matière
    this.bridge.position.y = -Math.min(0.05, s.Fm / 9.81 / 2000 * 0.05);
    // cellules : couleur selon le taux de charge
    const col = (frac, fault) => fault ? 0x7a1010 : new THREE.Color().setHSL(0.13 - 0.13 * Math.min(1, Math.max(0, frac)), 0.95, 0.5).getHex();
    this.mats.cell.color.setHex(col(s.mv1 / s.fs, false));
    this.mats.cell2.color.setHex(col(s.mv2 / s.fs, u.cell2Fault));
    // étiquettes dynamiques
    const L1 = this.lbl;
    L1.lc1.textContent = `LC1 ${s.mv1.toFixed(2)} mV · ${s.kg1.toFixed(1)} kg`;
    L1.lc2.textContent = `LC2 ${s.mv2.toFixed(2)} mV · ${s.kg2.toFixed(1)} kg`;
    L1.speed.textContent = `Capteur ${s.freq.toFixed(0)} Hz · ${s.V_measured.toFixed(2)} m/s`;
    L1.ctrl.textContent = `Tersus ${s.D_calculated.toFixed(1)} t/h`;
    L1.bridge.textContent = `Pont peseur · Q ${s.Q_calibrated.toFixed(1)} kg/m`;
    L1.lc2.classList.toggle('bad', !!u.cell2Fault);
    L1.speed.classList.toggle('bad', !!sim.alarms.SPEED_LOSS);
    // écran et voyants de l'armoire
    this.drawScreen(sim);
    const alarm = Object.values(sim.alarms).some(a => a.level === 'alarm');
    this.leds[0].material.color.setHex(s.V_measured > 0.05 ? 0x22c55e : 0x333333);
    this.leds[1].material.color.setHex(s.zeroing ? 0xf2b705 : 0x333333);
    this.leds[2].material.color.setHex(alarm ? (Math.floor(sim.t * 2) % 2 ? 0xef4444 : 0x551111) : 0x333333);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  drawScreen(sim) {
    const g = this.screenCanvas.getContext('2d'), s = sim.s;
    g.fillStyle = '#0e1a14'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#9ef0b8'; g.font = 'bold 20px sans-serif';
    g.fillText('DEBIT', 12, 28);
    g.font = 'bold 44px sans-serif';
    g.fillText(s.D_calculated.toFixed(1), 12, 76);
    g.font = '18px sans-serif';
    g.fillText('t/h', 190, 76);
    g.fillText('Σ ' + s.M_totalized.toFixed(3) + ' t', 12, 108);
    g.fillText('V ' + s.V_measured.toFixed(2) + ' m/s', 12, 134);
    g.fillStyle = '#f2b705'; g.font = '13px sans-serif';
    g.fillText('SIMULATION', 160, 150);
    this.screenTex.needsUpdate = true;
  }
}
