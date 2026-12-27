import * as THREE from 'three';

const quad = new THREE.PlaneGeometry(2, 2);
/** How the scene is set up for one exposure and put back afterwards, and a pause for the page in between */
export interface Studio {
  expose: (shoot: () => void) => void;
  pause: () => Promise<boolean>;
}
const [COLS, ROWS] = [4, 3];
/** Takes a fully lit, extra sharp photograph of a scene, developed and ready to show. It is taken tile by tile:
 *  in one go it would keep the graphics chip busy for so long that the whole browser waits. */
async function photograph(r: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Camera, w: number, h: number, { expose, pause }: Studio) {
  const raw = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  const print = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  raw.scissorTest = true;
  for (let i = 0; i < COLS * ROWS; i++) {
    const [x, y] = [Math.floor(((i % COLS) * w) / COLS), Math.floor((Math.floor(i / COLS) * h) / ROWS)];
    raw.scissor.set(x, y, Math.ceil(w / COLS) + 1, Math.ceil(h / ROWS) + 1);
    expose(() => {
      r.setRenderTarget(raw);
      r.clear();
      r.render(scene, eye);
      r.setRenderTarget(null);
    });
    r.getContext().flush();
    if (!(await pause())) {
      raw.dispose();
      print.dispose();
      return null;
    }
  }
  // How far away everything is goes along with the picture, so a part is never printed onto what stands behind it
  const depth = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType });
  const measure = new THREE.ShaderMaterial({ vertexShader: 'varying float d; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); d = gl_Position.w; }', fragmentShader: 'varying float d; void main(){ gl_FragColor = vec4(d, 0.0, 0.0, 1.0); }', toneMapped: false });
  expose(() => {
    const clear: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o instanceof THREE.Mesh && o.visible && !Array.isArray(o.material) && (o.material as THREE.Material).transparent) clear.push(o); });
    clear.forEach((o) => (o.visible = false));
    scene.overrideMaterial = measure;
    r.setRenderTarget(depth);
    r.clear();
    r.render(scene, eye);
    scene.overrideMaterial = null;
    clear.forEach((o) => (o.visible = true));
  });
  const develop = new THREE.ShaderMaterial({
    uniforms: { map: { value: raw.texture }, depth: { value: depth.texture }, toneMappingExposure: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: '#include <common>\n#include <tonemapping_pars_fragment>\nvarying vec2 v; uniform sampler2D map, depth; void main(){ vec3 c = saturate(ACESFilmicToneMapping(texture2D(map, v).rgb)); gl_FragColor = vec4(mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))), clamp(texture2D(depth, v).r / 300.0, 0.0, 1.0)); }',
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
  const paper = new THREE.Scene().add(new THREE.Mesh(quad, develop));
  r.setRenderTarget(print);
  r.render(paper, eye);
  r.setRenderTarget(null);
  develop.dispose();
  raw.dispose();
  depth.dispose();
  measure.dispose();
  return print;
}
export interface Baked {
  mesh: THREE.Mesh;
  light: Record<'near' | 'front' | 'power' | 'boot' | 'torch' | 'sweep', { value: number }> & { torchAt: { value: THREE.Vector3 } };
  dispose: () => void;
}
/** Replaces everything still in `root` by a single mesh that wears photographs of itself, taken from where the
 *  camera starts and from where it ends up. The shape stays real, so it shifts correctly as the camera moves,
 *  but its light no longer has to be worked out for every pixel of every frame. */
export async function bake(r: THREE.WebGLRenderer, scene: THREE.Scene, root: THREE.Object3D, far: THREE.PerspectiveCamera, near: THREE.PerspectiveCamera | null, centre: THREE.Vector3, spill: THREE.Vector3, studio: Studio): Promise<Baked | null> {
  const px = Math.min(r.domElement.width * 1.5, 2700);
  const height = Math.min(Math.round(px / far.aspect), 2700);
  const wide = await photograph(r, scene, far, Math.round(height * far.aspect), height, studio);
  const close = wide && near ? await photograph(r, scene, near, Math.round(height * 0.6 * near.aspect), Math.round(height * 0.6), studio) : null;
  if (!wide || (near && !close)) {
    wide?.dispose();
    return null;
  }
  const shots = close ? [wide, close] : [wide];

  root.updateMatrixWorld(true);
  const points: number[] = [];
  const v = new THREE.Vector3();
  // Whatever glows or moves is left out here too: it stays itself
  studio.expose(() => {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible || Array.isArray(o.material) || (o.material as THREE.Material).transparent) return;
      const p = o.geometry.attributes.position;
      const index = o.geometry.index;
      for (let i = 0; i < (index ?? p).count; i++) points.push(...v.fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld).toArray());
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));

  const light = {
    near: { value: 0 }, front: { value: 0 }, power: { value: 0 }, boot: { value: 0 }, torch: { value: 0 }, sweep: { value: 0 }, torchAt: { value: new THREE.Vector3() },
  };
  const see = (c: THREE.PerspectiveCamera) => new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...light, farMap: { value: shots[0].texture }, nearMap: { value: (shots[1] ?? shots[0]).texture }, farEye: { value: see(far) }, nearEye: { value: see(near ?? far) }, centre: { value: centre.clone() }, spill: { value: spill.clone() } },
    vertexShader: `uniform mat4 farEye, nearEye; varying vec4 a, b; varying vec3 w;
      void main(){ w = position; a = farEye * vec4(position, 1.0); b = nearEye * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D farMap, nearMap; uniform float near, front, power, boot, torch, sweep; uniform vec3 torchAt, centre, spill; varying vec4 a, b; varying vec3 w;
      void main(){
        vec4 p = texture2D(farMap, a.xy / a.w * 0.5 + 0.5);
        // Hidden in one photograph: take it from the other, or else the plain blue of the board
        float hid = smoothstep(1.1, 2.2, a.w - p.a * 300.0);
        vec3 c = mix(p.rgb, vec3(0.06, 0.16, 0.5), hid);
        if (near > 0.0) {
          vec2 n = b.xy / b.w; vec2 e = smoothstep(1.0, 0.86, abs(n));
          vec4 q = texture2D(nearMap, n * 0.5 + 0.5);
          c = mix(c, q.rgb, max(smoothstep(0.1, 0.75, near), hid) * e.x * e.y * (1.0 - smoothstep(1.1, 2.2, b.w - q.a * 300.0)));
        }
        c *= c;
        float metal = smoothstep(0.06, 0.3, c.r - c.b);
        // Power spreads outwards from the chip, brightest at its edge
        float d = front - distance(w.xz, centre.xz);
        c *= power * mix(0.035, 1.0, smoothstep(0.0, 46.0, d));
        c += vec3(1.0, 0.62, 0.22) * metal * 0.5 * smoothstep(-6.0, 4.0, d) * smoothstep(34.0, 4.0, d);
        // Light from the display, light that follows the pointer, and a gleam that wanders over the gold
        vec3 s = w - spill; c += (c * 1.2 + vec3(0.004, 0.012, 0.03)) * vec3(0.35, 0.62, 1.3) * boot * exp(-dot(s, s) / 700.0);
        vec3 t = w - torchAt; c += c * vec3(1.25, 1.05, 0.75) * torch * exp(-dot(t.xz, t.xz) / 750.0);
        float g = abs(w.x * 0.8 - w.z * 0.6 - sweep); c += c * metal * 0.75 * smoothstep(15.0, 0.0, g);
        gl_FragColor = vec4(sqrt(c), 1.0);
      }`,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, light, dispose: () => { g.dispose(); m.dispose(); shots.forEach((s) => s.dispose()); } };
}
/** Prepares the materials for being photographed, without holding the page up */
export async function rehearse(r: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Camera) {
  const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  r.setRenderTarget(t);
  const done = r.compileAsync(scene, eye);
  r.setRenderTarget(null);
  await done.catch(() => undefined);
  t.dispose();
}
