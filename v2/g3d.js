// Shared 3D clay renderer: one WebGL context, many 2D card canvases.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const MAX = 1024;
const R = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true, alpha: false});
R.setPixelRatio(1);
R.setSize(MAX, MAX, false);
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.0;
R.outputColorSpace = THREE.SRGBColorSpace;
R.setScissorTest(true);

const pmrem = new THREE.PMREMGenerator(R);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const base = new URL('.', import.meta.url).href;
const gltf = await new GLTFLoader().loadAsync(base + 'assets/LeePerrySmith.gltf.json');
let headGeo = null;
gltf.scene.traverse(o => { if (o.isMesh && !headGeo) headGeo = o.geometry.clone(); });
headGeo.computeBoundingBox();
{
  const b = headGeo.boundingBox, c = new THREE.Vector3(), s = new THREE.Vector3();
  b.getCenter(c); b.getSize(s);
  const k = 2 / s.y;                       // normalise: head is 2 units tall
  headGeo.translate(-c.x, -c.y, -c.z);
  headGeo.scale(k, k, k);
  headGeo.computeVertexNormals();
  headGeo.computeBoundingBox();
}

const clay = (color = 0xd8c6b4, rough = 0.62) =>
  new THREE.MeshStandardMaterial({color, roughness: rough, metalness: 0});

// A ready-made portrait set: clay bust, backdrop, key light with shadow, soft fill.
function headScene({bg = 0x1a1a1c, color = 0xd8c6b4, fill = 0.06, backdrop = true} = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  const mesh = new THREE.Mesh(headGeo, clay(color));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  if (backdrop) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({color: bg, roughness: 1}));
    wall.position.z = -2.2; wall.receiveShadow = true; scene.add(wall);
  }
  const key = new THREE.DirectionalLight(0xfff1e0, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera; sc.left = sc.bottom = -2.2; sc.right = sc.top = 2.2; sc.near = 0.5; sc.far = 20;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 2;
  scene.add(key, key.target);
  const amb = new THREE.HemisphereLight(0xdfe8ff, 0x3a3027, fill);
  scene.add(amb);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
  cam.position.set(0, 0.5, 4.6); cam.lookAt(0, 0.42, 0);
  // place key light by azimuth (deg, 0 = camera side, + = subject's left/viewer right) and elevation
  const aim = (az, el, dist = 6) => {
    const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
    key.position.set(Math.sin(a) * Math.cos(e) * dist, 0.45 + Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist); key.target.position.set(0, 0.45, 0);
  };
  return {scene, mesh, key, amb, cam, aim};
}

// Render a scene into the shared GL canvas and copy it onto a 2D card canvas.
function draw(x, scene, cam, w, h) {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  let W = Math.round(w * d), H = Math.round(h * d);
  const f = Math.min(1, MAX / Math.max(W, H)); W = Math.round(W * f); H = Math.round(H * f);
  cam.aspect = w / h; cam.updateProjectionMatrix();
  R.setViewport(0, 0, W, H); R.setScissor(0, 0, W, H);
  R.render(scene, cam);
  x.drawImage(R.domElement, 0, MAX - H, W, H, 0, 0, w, h);
}

window.G3 = {THREE, R, envTex, headGeo, clay, headScene, draw};
window.dispatchEvent(new Event('g3-ready'));
