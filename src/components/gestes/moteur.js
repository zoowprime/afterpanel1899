// Moteur commun des gestes 3D.
// Le décor est une photo calculée d'avance (public/mine/, voir public/mine/LISEZMOI.md) ; seuls les outils,
// les mains et la matière sont en vraie 3D par-dessus. C'est ce qui reste fluide sur un téléphone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const GAMMA = 2.6; // les décors sont enregistrés en lumière linéaire : (x / 8) ^ (1 / 2.6)
const PLAGE = 8;

// Même rendu des couleurs pour le décor et les objets : AgX, un peu plus contrasté.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = AgXToneMapping( color );
    c = pow( max( c, 0.0 ), vec3( 1.22 ) ) * 1.08;
    float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    return clamp( l + ( c - l ) * 1.18, 0.0, 1.0 );
  }`,
);

/** Coordonnées des décors (Blender, Z vers le haut) vers three.js (Y vers le haut). */
export const V = (x, y, z) => new THREE.Vector3(x, z, -y);
export const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const doux = (t) => t * t * (3 - 2 * t);
export const vers = (a, b, vitesse, dt) => a + (b - a) * (1 - Math.exp(-vitesse * dt));

const chargerImage = (src) => new Promise((ok, non) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => non(new Error(`Image introuvable : ${src}`));
  img.src = src;
});

/** Petit panorama du lieu : il éclaire les outils comme le décor. */
function lumiereAmbiante(renderer, images) {
  const w = 256; const h = 128;
  const data = new Float32Array(w * h * 4);
  for (const { img, force } of images) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, w, h);
    const px = cx.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const from = (y * w + ((x + w / 4) % w)) * 4; // le nord du panorama n'est pas le même que dans three.js
        const to = ((h - 1 - y) * w + x) * 4;
        for (let k = 0; k < 3; k += 1) data[to + k] += (px[from + k] / 255) ** GAMMA * PLAGE * force;
        data[to + 3] = 1;
      }
    }
  }
  // Demi-précision : les iPhone ne savent pas adoucir une texture en pleine précision.
  const tex = new THREE.DataTexture(Uint16Array.from(data, (v) => THREE.DataUtils.toHalfFloat(v)), w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose(); tex.dispose();
  return rt;
}

export class Moteur {
  /** decor : { nom, feu, position, cible, cibleP, champ, champP } · modele : nom du fichier .glb */
  constructor(canvas, { decor, modele, base = '/mine/' }) {
    this.canvas = canvas; this.decor = decor; this.modele = modele; this.base = base;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.05, 30);
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.temps = 0; this.secousse = 0; this.feu = 1; this.lampe = 1;
    this.mesures = []; this.images = 0; this.duree = 0;
    this.detruits = [];
    this.boucle = this.boucle.bind(this);
  }

  async charger() {
    const { nom, feu } = this.decor;
    const src = (n) => `${this.base}${n}.webp`;
    const noms = [`${nom}-l`, `${nom}-p`, `${nom}-env`, ...(feu ? [`${nom}-feu-l`, `${nom}-feu-p`, `${nom}-feu-env`] : [])];
    const [glb, ...imgs] = await Promise.all([new GLTFLoader().loadAsync(`${this.base}${this.modele}.glb`), ...noms.map((n) => chargerImage(src(n)))]);
    if (this.fini) return;
    const tex = (img) => {
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
      this.detruits.push(t);
      return t;
    };
    const [l, p, env, fl, fp, fenv] = imgs;
    this.plaques = { l: { base: tex(l), feu: fl && tex(fl), format: l.width / l.height }, p: { base: tex(p), feu: fp && tex(fp), format: p.width / p.height } };
    const rt = lumiereAmbiante(this.renderer, [{ img: env, force: 1 }, ...(fenv ? [{ img: fenv, force: this.decor.forceFeu ?? 0.6 }] : [])]);
    this.detruits.push(rt);
    this.scene.environment = rt.texture;
    this.pieces = {};
    glb.scene.traverse((o) => {
      if (!o.isMesh) return;
      this.pieces[o.name] = o;
      o.castShadow = true; o.frustumCulled = false;
      this.detruits.push(o.geometry, o.material, ...['map', 'normalMap', 'roughnessMap', 'metalnessMap'].map((k) => o.material[k]).filter(Boolean));
      for (const k of ['map', 'normalMap']) if (o.material[k]) o.material[k].anisotropy = 4;
    });
    this.fond();
    this.taille();
  }

  fond() {
    this.uniformes = {
      base: { value: null }, chaud: { value: null }, zoom: { value: new THREE.Vector2(1, 1) }, feu: { value: 0 }, lampe: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniformes, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; uniform vec2 zoom; void main() { vUv = ( uv - 0.5 ) * zoom + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D base; uniform sampler2D chaud; uniform float feu; uniform float lampe;
        void main() {
          vec3 c = pow( texture2D( base, vUv ).rgb, vec3( ${GAMMA} ) ) * ${PLAGE.toFixed(1)} * lampe;
          if ( feu > 0.0 ) c += pow( texture2D( chaud, vUv ).rgb, vec3( ${GAMMA} ) ) * ${PLAGE.toFixed(1)} * feu;
          gl_FragColor = vec4( c, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false; quad.renderOrder = -10;
    this.scene.add(quad);
    this.detruits.push(quad.geometry, mat);
  }

  taille() {
    if (!this.plaques) return;
    const w = this.canvas.clientWidth || 1; const h = this.canvas.clientHeight || 1;
    const format = w / h;
    this.portrait = format < 1;
    const plaque = this.portrait ? this.plaques.p : this.plaques.l;
    const d = this.decor;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    // L'image couvre l'écran : on rogne la hauteur ou la largeur, et la caméra suit.
    const zx = Math.min(1, format / plaque.format); const zy = Math.min(1, plaque.format / format);
    this.uniformes.zoom.value.set(zx, zy);
    this.uniformes.base.value = plaque.base;
    this.uniformes.chaud.value = plaque.feu ?? plaque.base;
    const champ = this.portrait ? d.champP : d.champ;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(champ / 2)) * zy));
    this.camera.aspect = format;
    this.camera.position.copy(V(...d.position));
    this.camera.lookAt(V(...((this.portrait && d.cibleP) || d.cible)));
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Lampe qui projette les ombres des outils sur le décor. */
  ombre({ depuis, sur, force = 3, couleur = 0xffb070, plans = [], opacite = 0.55, portee = 1.2 }) {
    const l = new THREE.DirectionalLight(couleur, force);
    l.position.copy(V(...depuis)); l.target.position.copy(V(...sur));
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.01; l.shadow.radius = 5;
    Object.assign(l.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 0.1, far: 8 });
    this.scene.add(l, l.target);
    const mat = new THREE.ShadowMaterial({ opacity: opacite, depthWrite: false });
    this.detruits.push(mat, l);
    for (const { taille, position, rotation = [0, 0, 0] } of plans) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(...taille), mat);
      p.position.copy(V(...position)); p.rotation.set(...rotation); p.receiveShadow = true; p.renderOrder = -5;
      this.scene.add(p); this.detruits.push(p.geometry);
    }
    return l;
  }

  /** Position écran (0 à 1) vers un rayon dans la scène. */
  rayon(x, y) {
    const r = new THREE.Raycaster();
    r.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    return r.ray;
  }
  ecran(p) { const q = p.clone().project(this.camera); return { x: (q.x + 1) / 2, y: (1 - q.y) / 2 }; }

  lancer(pas) { this.pas = pas; this.avant = 0; if (!this.arret) this.id = requestAnimationFrame(this.boucle); }

  boucle(t) {
    if (this.fini) return;
    this.id = requestAnimationFrame(this.boucle);
    const ms = this.avant ? t - this.avant : 16;
    this.avant = t;
    if (ms < 400) { this.mesures.push(ms); this.images += 1; this.duree += ms; }
    if (this.mesures.length >= 45) this.adapter();
    this.avancer(Math.min(ms / 1000, 0.05));
  }

  avancer(dt) {
    this.temps += dt;
    this.pas?.(dt, this.temps);
    const t = this.temps;
    const vacille = 1 + 0.045 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + 0.03 * Math.sin(t * 23);
    this.uniformes.lampe.value = this.lampe * vacille;
    this.uniformes.feu.value = this.decor.feu ? Math.max(0, this.feu) * (1 + 0.09 * Math.sin(t * 13) * Math.sin(t * 5.3)) : 0;
    this.secousse = Math.max(0, this.secousse - dt * 3.2);
    const s = this.secousse ** 2 * 14;
    this.canvas.style.transform = s > 0.05 ? `translate(${Math.sin(t * 71) * s}px, ${Math.cos(t * 57) * s}px) scale(${1 + s / 260})` : '';
    this.renderer.render(this.scene, this.camera);
  }

  /** Si le téléphone peine, on baisse la finesse de l'image plutôt que la fluidité. */
  adapter() {
    const tri = [...this.mesures].sort((a, b) => a - b);
    const milieu = tri[Math.floor(tri.length / 2)];
    this.mesures = [];
    if (milieu > 24 && this.ratio > 0.75) { this.ratio = Math.max(0.75, this.ratio * 0.8); this.taille(); }
  }
  get fluidite() { return this.duree ? Math.round((this.images * 1000) / this.duree) : 0; }

  detruire() {
    this.fini = true;
    cancelAnimationFrame(this.id);
    for (const d of this.detruits) d.dispose?.();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
