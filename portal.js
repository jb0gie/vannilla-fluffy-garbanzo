// portal.js — techshaman's interdimensional portal, rendered into an
// Intelligent UI panel. A small, self-contained three.js scene: the shaman,
// six works in orbit, a moon, jeff, asteroids, meteors and a starfield.
//
// The scene is deliberately defensive: creation never throws past this module
// (a device without WebGL gets a plain message instead of a blank screen),
// every asset load is tracked so the page can report progress, and pointers
// are distinguished from orbit drags so a drag never counts as a click.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';

const ASSETS = {
  space: './images/space.jpg',
  moon: './images/moon.jpg',
  jeff: './images/jeff.png',
  model: './models/techshaman.glb',
  font: 'https://cdn.jsdelivr.net/npm/three@0.180.0/examples/fonts/helvetiker_regular.typeface.json',
};

// One orbit per work. Order matches the works list in app.js.
const ORBITS = [
  { radius: 35, speed: 0.0002, y: 15, size: 2.0 },
  { radius: 40, speed: 0.0003, y: 9, size: 1.6 },
  { radius: 45, speed: 0.0004, y: 3, size: 1.8 },
  { radius: 50, speed: 0.0005, y: -3, size: 1.5 },
  { radius: 55, speed: 0.0006, y: -9, size: 1.5 },
  { radius: 60, speed: 0.0007, y: -15, size: 1.5 },
  { radius: 42, speed: 0.00035, y: 21, size: 1.4 },
  { radius: 58, speed: 0.00065, y: -21, size: 1.4 },
];

const HOME = { x: 0, y: 0, z: 50, tx: 0, ty: 0, tz: 0 };

export function createPortal({ works = [], onPick, onSound, onStatus } = {}) {
  const small = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches;
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'ts-portal-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'interactive 3d portal — the techshaman in a starfield');

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('portal: webgl unavailable', err);
    onStatus?.('portal unavailable — this browser has no webgl');
    return {
      attach(stage) {
        if (!stage) return;
        stage.dataset.fallback = '1';
        stage.textContent = 'the portal needs webgl — open this on a browser with hardware acceleration.';
      },
      setSelected() {},
      reset() {},
      dispose() {},
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.setClearColor(0x04050a, 1);
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 10, 0.1, 1000);
  camera.position.set(HOME.x, HOME.y, HOME.z);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.5;
  controls.enablePan = false;
  controls.minDistance = small ? 25 : 30;
  controls.maxDistance = small ? 60 : 100;
  controls.maxPolarAngle = Math.PI * 0.8;
  controls.minPolarAngle = Math.PI * 0.2;
  controls.target.set(0, 0, 0);
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY };

  // --- aspect fit ----------------------------------------------------------
  // The scene is composed for a 16:10 window. A portrait phone sees a narrow
  // slice of it, so the lens opens up, the camera starts further back and the
  // orbit ring is squeezed sideways (ringX) until the works still fit.
  const BASE_ASPECT = 1.6;
  let fit = 1;        // 1 at 16:10, 3.46 at 9:19.5
  let homeZ = HOME.z;
  let ringX = 1;

  function applyAspect(aspect) {
    const prevHome = homeZ;
    if (aspect < 1) {
      fit = BASE_ASPECT / aspect;
      camera.fov = 70;
      homeZ = Math.round(HOME.z * Math.sqrt(fit) * 1.05);
      ringX = 1 / Math.pow(fit, 0.62);
    } else {
      fit = 1;
      camera.fov = 60;
      homeZ = HOME.z;
      ringX = 1;
    }
    controls.minDistance = Math.round(homeZ * 0.4);
    controls.maxDistance = Math.round(homeZ * 2.2);
    camera.updateProjectionMatrix();
    if (prevHome !== homeZ) {
      // same relative framing when the aspect flips (phone rotation)
      const k = homeZ / prevHome;
      const off = camera.position.clone().sub(controls.target).multiplyScalar(k);
      camera.position.copy(controls.target).add(off);
      controls.update();
    }
  }

  // Lights — same rig as the original portal (three point lights + tinted
  // ambients + one sun) so the model keeps its look.
  const pointLight = new THREE.PointLight(0xffffff, 0.8);
  const pointLight2 = new THREE.PointLight(0xffffff, 0.6);
  const pointLight3 = new THREE.PointLight(0xffffff, 0.4);
  pointLight.position.set(5, 5, 5);
  pointLight2.position.set(-5, 5, 5);
  pointLight3.position.set(0, -5, 5);
  const ambientLight1 = new THREE.AmbientLight(0x247420, 0.3);
  const ambientLight2 = new THREE.AmbientLight(0x420247, 0.3);
  const sunLight = new THREE.DirectionalLight(0xffffff, 1);
  sunLight.position.set(50, 50, 50);
  scene.add(pointLight, pointLight2, pointLight3, ambientLight1, ambientLight2, sunLight);

  // Loading manager: reports progress to the status line and tells the page
  // when the portal is actually live.
  const manager = new THREE.LoadingManager();
  let live = false;
  manager.onProgress = (url, loaded, total) => {
    if (loaded < total) onStatus?.(`summoning the portal… ${Math.round((loaded / total) * 100)}%`);
  };
  manager.onLoad = () => {
    live = true;
    onStatus?.('portal live — drag to orbit, scroll or pinch to zoom, pick a work');
  };
  manager.onError = (url) => console.warn('portal: asset failed to load', url);

  const textureLoader = new THREE.TextureLoader(manager);
  const gltfLoader = new GLTFLoader(manager);
  const fontLoader = new FontLoader(manager);

  // --- backdrop -----------------------------------------------------------
  // A 2D scene.background is stretched to the viewport — fine at 16:10, an
  // ugly squash in portrait. Keep the texture's own aspect and crop (cover).
  let bgTexture = null;

  function coverBackground() {
    if (!bgTexture) return;
    const img = bgTexture.image || {};
    const imgAspect = (img.width || 2500) / (img.height || 1600);
    const a = camera.aspect;
    if (a < imgAspect) {
      const r = a / imgAspect;           // fill height, crop the sides
      bgTexture.repeat.set(r, 1);
      bgTexture.offset.set((1 - r) / 2, 0);
    } else {
      const r = imgAspect / a;           // fill width, crop top/bottom
      bgTexture.repeat.set(1, r);
      bgTexture.offset.set(0, (1 - r) / 2);
    }
  }

  textureLoader.load(ASSETS.space, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    scene.background = texture;
    bgTexture = texture;
    coverBackground();
  });

  let moon = null;
  textureLoader.load(ASSETS.moon, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    moon = new THREE.Mesh(
      new THREE.SphereGeometry(3, 32, 32),
      new THREE.MeshStandardMaterial({ map: texture })
    );
    moon.position.set(-10, 0, 30);
    scene.add(moon);
  });

  let jeff = null;
  textureLoader.load(ASSETS.jeff, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    jeff = new THREE.Mesh(
      new THREE.BoxGeometry(3, 3, 3),
      new THREE.MeshBasicMaterial({ map: texture })
    );
    jeff.position.set(8, 0, 15);
    scene.add(jeff);
  });

  // --- the shaman ---------------------------------------------------------
  let model = null;
  let mixer = null;
  gltfLoader.load(ASSETS.model, (gltf) => {
    model = gltf.scene;
    model.position.set(0, 0, 0);
    model.scale.set(3, 3, 3);
    scene.add(model);

    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat);
      action.play();
    });
  }, undefined, (err) => console.warn('portal: model failed to load', err));

  // --- orbiting works -----------------------------------------------------
  const workGroups = [];
  const workMaterials = [];

  fontLoader.load(ASSETS.font, (font) => {
    works.forEach((label, i) => {
      const orbit = ORBITS[i % ORBITS.length];
      const geometry = new TextGeometry(String(label).toUpperCase(), {
        font,
        size: orbit.size,
        depth: 0.3,
        curveSegments: 8,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.01,
        bevelOffset: 0,
        bevelSegments: 2,
      });
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      geometry.translate(-(box.max.x + box.min.x) / 2, -(box.max.y + box.min.y) / 2, 0);

      const material = new THREE.MeshPhongMaterial({
        color: 0xe9e9ee,
        emissive: 0xe9e9ee,
        emissiveIntensity: 0.22,
        shininess: 40,
        transparent: true,
        opacity: 0.88,
      });
      const mesh = new THREE.Mesh(geometry, material);
      const group = new THREE.Group();
      group.add(mesh);

      const angle = (i / works.length) * Math.PI * 2;
      group.position.set(
        Math.cos(angle) * orbit.radius * ringX,
        orbit.y,
        Math.sin(angle) * orbit.radius
      );
      group.rotation.set(0, -angle - Math.PI / 2, 0);
      group.userData = {
        workIndex: i,
        angle,
        speed: orbit.speed,
        radius: orbit.radius,
        y: orbit.y,
      };

      workGroups.push(group);
      workMaterials.push(material);
      scene.add(group);
    });
  });

  // --- particles ----------------------------------------------------------
  const particleCount = small ? 140 : 300;
  const particleGeometry = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);
  const particleColors = new Float32Array(particleCount * 3);
  const particleVelocities = [];
  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 200;
    particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 120;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 200;
    particleColors[i * 3] = Math.random() * 0.5 + 0.5;
    particleColors[i * 3 + 1] = Math.random() * 0.5 + 0.5;
    particleColors[i * 3 + 2] = Math.random() * 0.8 + 0.2;
    particleVelocities.push(new THREE.Vector3(
      (Math.random() - 0.5) * 0.001,
      (Math.random() - 0.5) * 0.001,
      (Math.random() - 0.5) * 0.001
    ));
  }
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: small ? 0.9 : 0.8,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  function animateParticles(time) {
    const pos = particleGeometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      pos[i * 3] += particleVelocities[i].x;
      pos[i * 3 + 1] += particleVelocities[i].y;
      pos[i * 3 + 2] += particleVelocities[i].z;
      pos[i * 3] += Math.sin(time * 0.0003 + i * 0.1) * 0.005;
      pos[i * 3 + 1] += Math.cos(time * 0.0005 + i * 0.2) * 0.008;
      pos[i * 3 + 2] += Math.sin(time * 0.0004 + i * 0.15) * 0.006;
      if (Math.abs(pos[i * 3]) > 100) pos[i * 3] = -Math.sign(pos[i * 3]) * 100;
      if (Math.abs(pos[i * 3 + 1]) > 60) pos[i * 3 + 1] = -Math.sign(pos[i * 3 + 1]) * 60;
      if (Math.abs(pos[i * 3 + 2]) > 100) pos[i * 3 + 2] = -Math.sign(pos[i * 3 + 2]) * 100;
    }
    particleGeometry.attributes.position.needsUpdate = true;
  }

  // --- asteroids ----------------------------------------------------------
  const asteroids = [];
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(Math.random() * 2 + 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x8a8a92, flatShading: true })
    );
    mesh.position.set(
      (Math.random() - 0.5) * 120,
      (Math.random() - 0.5) * 80,
      (Math.random() - 0.5) * 120
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    mesh.userData = {
      rotSpeed: (Math.random() - 0.5) * 0.01,
      drift: new THREE.Vector3(
        (Math.random() - 0.5) * 0.01,
        (Math.random() - 0.5) * 0.01,
        (Math.random() - 0.5) * 0.01
      ),
    };
    asteroids.push(mesh);
    scene.add(mesh);
  }

  function animateAsteroids() {
    for (const mesh of asteroids) {
      mesh.rotation.x += mesh.userData.rotSpeed;
      mesh.rotation.y += mesh.userData.rotSpeed;
      mesh.position.add(mesh.userData.drift);
      if (mesh.position.length() > 100) {
        mesh.position.set(
          (Math.random() - 0.5) * 120,
          (Math.random() - 0.5) * 80,
          (Math.random() - 0.5) * 120
        );
      }
    }
  }

  // --- meteors ------------------------------------------------------------
  const meteorCount = 18;
  const meteorGeometry = new THREE.BufferGeometry();
  const meteorPositions = new Float32Array(meteorCount * 6);
  const meteorSpeeds = [];
  for (let i = 0; i < meteorCount; i++) {
    const x = (Math.random() - 0.5) * 200;
    const y = (Math.random() - 0.5) * 120;
    const z = (Math.random() - 0.5) * 200;
    meteorPositions.set([x, y, z, x + Math.random() * 2, y + Math.random() * 2, z + Math.random() * 2], i * 6);
    meteorSpeeds.push(new THREE.Vector3(
      (Math.random() - 0.5) * 0.6 + 0.3,
      (Math.random() - 0.5) * 0.6 + 0.3,
      (Math.random() - 0.5) * 0.6 + 0.3
    ));
  }
  meteorGeometry.setAttribute('position', new THREE.BufferAttribute(meteorPositions, 3));
  const meteors = new THREE.LineSegments(
    meteorGeometry,
    new THREE.LineBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.6 })
  );
  scene.add(meteors);

  function animateMeteors() {
    const pos = meteorGeometry.attributes.position.array;
    for (let i = 0; i < meteorCount; i++) {
      for (let j = 0; j < 2; j++) {
        pos[i * 6 + j * 3 + 0] += meteorSpeeds[i].x;
        pos[i * 6 + j * 3 + 1] += meteorSpeeds[i].y;
        pos[i * 6 + j * 3 + 2] += meteorSpeeds[i].z;
      }
      if (Math.abs(pos[i * 6]) > 120 || Math.abs(pos[i * 6 + 1]) > 80 || Math.abs(pos[i * 6 + 2]) > 120) {
        const x = (Math.random() - 0.5) * 200;
        const y = (Math.random() - 0.5) * 120;
        const z = (Math.random() - 0.5) * 200;
        pos.set([x, y, z, x + Math.random() * 2, y + Math.random() * 2, z + Math.random() * 2], i * 6);
      }
    }
    meteorGeometry.attributes.position.needsUpdate = true;
  }

  // --- post-processing (desktop only — the afterimage pass is what makes
  //     mobile GPUs crawl, so small screens render straight) ----------------
  let composer = null;
  if (!small && !reduced) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new AfterimagePass(0.8));
  }

  // --- tiny tween helper --------------------------------------------------
  const tweens = new Set();
  function tweenVec(vec, to, ms = 850) {
    for (const t of tweens) if (t.vec === vec) tweens.delete(t);
    tweens.add({ vec, from: vec.clone(), to: to.clone(), start: performance.now(), ms });
  }
  function tickTweens(now) {
    for (const t of tweens) {
      const k = Math.min(1, (now - t.start) / Math.max(1, t.ms));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      t.vec.lerpVectors(t.from, t.to, e);
      if (k >= 1) tweens.delete(t);
    }
  }

  // --- selection ----------------------------------------------------------
  let selected = -1;
  let orbitPaused = false;

  function reset() {
    tweenVec(camera.position, new THREE.Vector3(HOME.x, HOME.y, homeZ), 750);
    tweenVec(controls.target, new THREE.Vector3(HOME.tx, HOME.ty, HOME.tz), 750);
  }

  function setSelected(index) {
    selected = index;
    orbitPaused = index >= 0;
    workMaterials.forEach((material, i) => {
      const on = i === index;
      material.opacity = index < 0 ? 0.88 : (on ? 1 : 0.25);
      material.emissiveIntensity = on ? 0.7 : 0.22;
    });
    if (index >= 0 && workGroups[index]) {
      const target = new THREE.Vector3();
      workGroups[index].getWorldPosition(target);
      // Frame the work: sit a comfortable 16 units off the text on the side
      // facing the shaman, so the word fills the portal and the shaman is
      // still visible behind it.
      const modelPos = new THREE.Vector3(0, 2, 0);
      const dir = modelPos.clone().sub(target).normalize();
      const camGoal = target.clone().add(dir.multiplyScalar(16 * fit));
      camGoal.y += 2.5 * fit;
      tweenVec(camera.position, camGoal, 900);
      tweenVec(controls.target, target, 900);
    } else {
      reset();
    }
  }

  // --- pointer input ------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;
  let hoverIndex = -1;

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }

  function pick(event, includeActors) {
    if (!workGroups.length) return null;
    setPointer(event);
    const targets = includeActors ? [...workGroups] : workGroups.slice();
    if (includeActors) {
      if (model) targets.push(model);
      if (jeff) targets.push(jeff);
    }
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;
    const hit = hits[0].object;
    for (let node = hit; node; node = node.parent) {
      if (node.userData && node.userData.workIndex != null && workGroups[node.userData.workIndex] === node) {
        return { kind: 'work', index: node.userData.workIndex };
      }
      if (includeActors && node === jeff) return { kind: 'link', href: 'https://github.com/jb0gie' };
      if (includeActors && node === model) return { kind: 'home' };
    }
    return null;
  }

  function onPointerMove(event) {
    if (downAt) return;
    const hit = pick(event, false);
    const idx = hit ? hit.index : -1;
    if (idx !== hoverIndex) {
      hoverIndex = idx;
      canvas.style.cursor = idx >= 0 ? 'pointer' : 'grab';
    }
  }

  function onPointerDown(event) {
    downAt = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!downAt) return;
    const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
    downAt = null;
    if (moved > 8) return; // a drag orbits the camera, it is not a click
    const hit = pick(event, true);
    if (!hit) return;
    if (hit.kind === 'work') {
      onSound?.('click');
      onPick?.(hit.index);
    } else if (hit.kind === 'link') {
      onSound?.('click');
      window.open(hit.href, '_blank', 'noopener');
    } else if (hit.kind === 'home') {
      onSound?.('toggle');
      reset();
      onPick?.(-1);
    }
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  // --- orbit animation ----------------------------------------------------
  function animateWorks() {
    if (orbitPaused || reduced) return;
    for (const group of workGroups) {
      const u = group.userData;
      u.angle += u.speed;
      const a = u.angle;
      group.position.x = Math.cos(a) * u.radius * ringX;
      group.position.z = Math.sin(a) * u.radius;
      group.position.y = u.y + Math.sin(a * 2) * 3;
    }
  }

  // Labels face the camera so a work never reads mirrored from behind.
  // (OrbitControls may move the camera after animateWorks — call this last.)
  function faceWorksToCamera() {
    for (const group of workGroups) {
      const p = group.position;
      group.rotation.set(0, Math.atan2(camera.position.x - p.x, camera.position.z - p.z), 0);
    }
  }

  // --- sizing + attach ----------------------------------------------------
  let stage = null;
  let observer = null;

  function sizeToStage() {
    if (!stage) return;
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight || Math.round(w * 0.62));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    applyAspect(camera.aspect);
    coverBackground();
    if (composer) composer.setSize(w, h);
  }

  // --- frame loop ---------------------------------------------------------
  let raf = 0;
  let started = false;
  const clock = new THREE.Clock();

  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.1, clock.getDelta());

    if (mixer) mixer.update(dt);
    if (moon) moon.rotation.y += 0.002;
    if (jeff) {
      const pulse = 1 + Math.sin(now * 0.003) * 0.06;
      jeff.scale.setScalar(pulse);
      jeff.rotation.y = Math.sin(now * 0.0006) * 0.35;
    }
    animateWorks();
    animateParticles(now);
    animateAsteroids();
    animateMeteors();
    tickTweens(now);
    controls.update();
    faceWorksToCamera();

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  function attach(el) {
    if (!el) return;
    if (el.dataset && el.dataset.fallback) { /* webgl-less page: nothing to attach */ }
    stage = el;
    if (canvas.parentElement !== stage) stage.appendChild(canvas);
    sizeToStage();
    if (typeof ResizeObserver !== 'undefined') {
      if (observer) observer.disconnect();
      observer = new ResizeObserver(() => sizeToStage());
      observer.observe(stage);
    }
    if (!started) {
      started = true;
      frame();
    }
  }

  // Debug handle — the original portal exposed window.scene/camera too.
  if (typeof window !== 'undefined') {
    window.techshaman = { THREE, scene, camera, controls, renderer, workGroups, get selected() { return selected; } };
  }

  function dispose() {
    cancelAnimationFrame(raf);
    if (observer) observer.disconnect();
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    controls.dispose?.();
    renderer.dispose();
  }

  return {
    attach,
    setSelected,
    reset,
    dispose,
    get isLive() { return live; },
  };
}
