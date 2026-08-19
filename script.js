import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const noise = document.querySelector('#noise');
const context = noise.getContext('2d', { alpha: true });
let viewportWidth = 0;
let viewportHeight = 0;

function resizeNoise() {
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  viewportWidth = innerWidth;
  viewportHeight = innerHeight;
  noise.width = viewportWidth * ratio;
  noise.height = viewportHeight * ratio;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawGlitchField() {
  context.clearRect(0, 0, viewportWidth, viewportHeight);
  const quietCenter = viewportWidth * .22;
  for (let i = 0; i < 170; i += 1) {
    const edge = Math.random() > .2;
    const onLeft = Math.random() > .5;
    const x = edge
      ? (onLeft ? Math.random() * quietCenter : viewportWidth - Math.random() * quietCenter)
      : Math.random() * viewportWidth;
    const y = Math.random() * viewportHeight;
    const lineWidth = edge ? 4 + Math.random() * viewportWidth * .2 : 8 + Math.random() * viewportWidth * .14;
    const bright = Math.random() > .42;
    context.fillStyle = bright
      ? `rgba(255, 96, 8, ${edge ? .075 + Math.random() * .26 : .025 + Math.random() * .1})`
      : `rgba(235, 228, 215, ${edge ? .03 + Math.random() * .1 : .012 + Math.random() * .04})`;
    context.fillRect(x, y, lineWidth, Math.random() > .68 ? 2 : 1);
    if (Math.random() > .54) {
      context.fillStyle = `rgba(255, 125, 21, ${.22 + Math.random() * .5})`;
      context.fillRect(x + Math.random() * lineWidth, y - 3, 2 + Math.random() * 9, 5 + Math.random() * 13);
    }
    if (Math.random() > .83) {
      context.fillStyle = `rgba(255, 207, 159, ${.14 + Math.random() * .28})`;
      context.fillRect(x + Math.random() * lineWidth, y, 1 + Math.random() * 22, 1);
    }
  }
}

resizeNoise();
drawGlitchField();
addEventListener('resize', () => { resizeNoise(); drawGlitchField(); });
setInterval(drawGlitchField, 4200);

const stage = document.querySelector('[data-webgl-object]');
const canvas = stage?.querySelector('canvas');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (stage && canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 40);
  camera.position.set(0, .05, 11.5);

  const rig = new THREE.Group();
  rig.rotation.set(-.08, -.28, -.035);
  scene.add(rig);

  const texture = new THREE.TextureLoader().load('./assets/incstick.png', () => {
    texture.colorSpace = THREE.SRGBColorSpace;
    stage.classList.add('object-stage--ready');
  });
  texture.anisotropy = 4;

  // The dark backing gives the printed paper a visible 0.20-unit physical edge when the camera moves.
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(8.12, 4.61, .21, 14, 8, 2),
    new THREE.MeshPhysicalMaterial({ color: 0x16120f, roughness: .37, metalness: .58, clearcoat: .18 })
  );
  backing.position.z = -.14;
  rig.add(backing);

  const paperGeometry = new THREE.PlaneGeometry(8.28, 4.66, 42, 24);
  const positions = paperGeometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const crease = Math.sin(x * 1.82 + y * .44) * .024 + Math.sin(y * 3.3) * .012;
    positions.setZ(i, crease + Math.max(0, -y - 1.22) * .009);
  }
  paperGeometry.computeVertexNormals();
  const paper = new THREE.Mesh(
    paperGeometry,
    new THREE.MeshPhysicalMaterial({
      map: texture,
      transparent: true,
      alphaTest: .04,
      side: THREE.DoubleSide,
      roughness: .62,
      metalness: .05,
      clearcoat: .08,
      clearcoatRoughness: .8,
    })
  );
  paper.position.z = .03;
  rig.add(paper);

  const edgeGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(8.56, 4.9),
    new THREE.MeshBasicMaterial({ color: 0xff5708, transparent: true, opacity: .12, side: THREE.BackSide })
  );
  edgeGlow.position.z = -.27;
  rig.add(edgeGlow);

  const topLight = new THREE.DirectionalLight(0xfff7e9, 2.6);
  topLight.position.set(-2.2, 5.5, 6.5);
  scene.add(topLight);
  const warmRim = new THREE.PointLight(0xff4b08, 34, 18, 1.8);
  warmRim.position.set(1.8, -3.2, -1.6);
  scene.add(warmRim);
  scene.add(new THREE.HemisphereLight(0xbec1c4, 0x160700, .78));

  const sparks = new THREE.Group();
  const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xff620b, transparent: true, opacity: .62 });
  for (let i = 0; i < 22; i += 1) {
    const spark = new THREE.Mesh(new THREE.PlaneGeometry(.018 + Math.random() * .036, .018 + Math.random() * .036), sparkMaterial);
    spark.position.set((Math.random() - .5) * 11, (Math.random() - .5) * 7, -1.3 - Math.random() * 1.7);
    spark.userData.phase = Math.random() * Math.PI * 2;
    sparks.add(spark);
  }
  scene.add(sparks);

  let targetX = -.28;
  let targetY = -.08;
  let rafId = 0;
  let isPageVisible = !document.hidden;
  stage.addEventListener('pointermove', (event) => {
    if (reduceMotion || !matchMedia('(pointer:fine)').matches) return;
    const rect = stage.getBoundingClientRect();
    targetY = ((event.clientX - rect.left) / rect.width - .5) * .52;
    targetX = -0.08 - ((event.clientY - rect.top) / rect.height - .5) * .3;
  });
  stage.addEventListener('pointerleave', () => { targetX = -.08; targetY = -.28; });

  function resizeObject() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function render(time = 0) {
    const t = time * .001;
    rig.rotation.x += (targetX - rig.rotation.x) * .045;
    rig.rotation.y += (targetY - rig.rotation.y) * .045;
    rig.rotation.z = -.035 + Math.sin(t * .48) * .021;
    rig.position.y = reduceMotion ? 0 : Math.sin(t * .7) * .09;
    sparks.children.forEach((spark) => { spark.position.y += Math.sin(t * .8 + spark.userData.phase) * .0009; });
    renderer.render(scene, camera);
    if (!reduceMotion && isPageVisible) rafId = requestAnimationFrame(render);
  }

  resizeObject();
  render();
  addEventListener('resize', resizeObject);
  document.addEventListener('visibilitychange', () => {
    isPageVisible = !document.hidden;
    cancelAnimationFrame(rafId);
    if (isPageVisible && !reduceMotion) rafId = requestAnimationFrame(render);
  });
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
}
