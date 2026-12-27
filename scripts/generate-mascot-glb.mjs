/**
 * Generates a real binary GLTF 2.0 (.glb) cute-yet-sophisticated futuristic AI mascot robot
 * with named rig nodes for real-time mouse-tracking head rotation, eye sliding, blinking,
 * RGB neon halo illumination, breathing torso, articulated arms, and compact legs.
 * Output: public/models/sahayak-mascot.glb
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../public/models');
const outPath = path.join(outDir, 'sahayak-mascot.glb');

// Minimal FileReader polyfill for Three.js GLTFExporter in Node
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    onloadend = null;
    onload = null;
    onerror = null;
    result = null;
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer();
      if (this.onload) this.onload({ target: this });
      if (this.onloadend) this.onloadend({ target: this });
    }
    async readAsDataURL(blob) {
      const buf = Buffer.from(await blob.arrayBuffer());
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${buf.toString('base64')}`;
      if (this.onload) this.onload({ target: this });
      if (this.onloadend) this.onloadend({ target: this });
    }
  };
}

const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

function createMascotScene() {
  const root = new THREE.Group();
  root.name = 'SahayakMascot';

  // === MATERIALS ===
  const ceramicWhite = new THREE.MeshStandardMaterial({
    name: 'CeramicWhite',
    color: 0xf0f2f7,
    metalness: 0.14,
    roughness: 0.22,
  });
  const silverMetal = new THREE.MeshStandardMaterial({
    name: 'SilverMetal',
    color: 0x9aa3b2,
    metalness: 0.88,
    roughness: 0.24,
  });
  const darkJoint = new THREE.MeshStandardMaterial({
    name: 'DarkJoint',
    color: 0x1c1e26,
    metalness: 0.72,
    roughness: 0.36,
  });
  const displayFace = new THREE.MeshStandardMaterial({
    name: 'DisplayFace',
    color: 0x090b10,
    metalness: 0.45,
    roughness: 0.08,
  });
  const eyeGlow = new THREE.MeshStandardMaterial({
    name: 'EyeGlow',
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 3.0,
  });
  const rgbLeft = new THREE.MeshStandardMaterial({
    name: 'RgbLeft',
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.8,
  });
  const rgbRight = new THREE.MeshStandardMaterial({
    name: 'RgbRight',
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 2.8,
  });
  const rgbPink = new THREE.MeshStandardMaterial({
    name: 'RgbPink',
    color: 0xff4fd8,
    emissive: 0xff4fd8,
    emissiveIntensity: 2.4,
  });
  const rgbYellow = new THREE.MeshStandardMaterial({
    name: 'RgbYellow',
    color: 0xffe66d,
    emissive: 0xffe66d,
    emissiveIntensity: 2.2,
  });
  const rgbBlue = new THREE.MeshStandardMaterial({
    name: 'RgbBlue',
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 2.6,
  });

  // === HEAD RIG ===
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.92, 0);

  // Compact rounded-rectangular ceramic shell
  const headShell = new THREE.Mesh(new RoundedBoxGeometry(1.38, 1.02, 0.96, 6, 0.24), ceramicWhite);
  headShell.name = 'HeadShell';
  head.add(headShell);

  // Dark glossy recessed display visor
  const visorBezel = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.78, 0.14, 5, 0.18), darkJoint);
  visorBezel.position.set(0, -0.01, 0.43);
  head.add(visorBezel);

  const visorGlass = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.68, 0.08, 5, 0.15), displayFace);
  visorGlass.name = 'VisorGlass';
  visorGlass.position.set(0, -0.01, 0.47);
  head.add(visorGlass);

  // Top visor subtle RGB accent bar
  const topStrip = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.03, 0.04, 2, 0.01), rgbLeft);
  topStrip.name = 'TopRgbStrip';
  topStrip.position.set(0, 0.51, 0.12);
  head.add(topStrip);

  // Side RGB neon ear-pods / headphone cuffs
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.72, 0, 0);
    ear.rotation.z = Math.PI / 2;

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.14, 32), silverMetal);
    ear.add(cuff);
    const innerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.17, 28), darkJoint);
    ear.add(innerCap);
    const neonRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.022, 12, 36),
      side === -1 ? rgbLeft : rgbRight
    );
    neonRing.name = side === -1 ? 'EarNeonLeft' : 'EarNeonRight';
    neonRing.position.set(0, side * -0.085, 0);
    neonRing.rotation.x = Math.PI / 2;
    ear.add(neonRing);

    // Compact antenna mast with glowing tip
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.28, 12), silverMetal);
    stalk.position.set(0.26, 0, 0);
    stalk.rotation.z = -Math.PI / 2;
    ear.add(stalk);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 16, 16),
      side === -1 ? rgbPink : rgbYellow
    );
    tip.name = side === -1 ? 'AntennaLeft' : 'AntennaRight';
    tip.position.set(0.41, 0, 0);
    ear.add(tip);

    head.add(ear);
  }

  // EyeGroup slides left/right/up/down inside the glossy visor to track the user's cursor
  const eyeGroup = new THREE.Group();
  eyeGroup.name = 'EyeGroup';
  eyeGroup.position.set(0, 0.03, 0.515);

  const leftEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.09, 12, 24), eyeGlow);
  leftEye.name = 'LeftEye';
  leftEye.position.set(-0.23, 0, 0);
  eyeGroup.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.09, 12, 24), eyeGlow);
  rightEye.name = 'RightEye';
  rightEye.position.set(0.23, 0, 0);
  eyeGroup.add(rightEye);

  // Subtle cute expressive smile/status LED pill
  const mouth = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.032, 0.02, 2, 0.014), eyeGlow);
  mouth.name = 'MouthBar';
  mouth.position.set(0, -0.175, -0.005);
  eyeGroup.add(mouth);

  head.add(eyeGroup);
  root.add(head);

  // === NECK ===
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.34, 0);
  neck.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.22, 24), darkJoint));
  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 12, 28), silverMetal);
  neckRing.rotation.x = Math.PI / 2;
  neck.add(neckRing);
  root.add(neck);

  // === TORSO ===
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, -0.22, 0);

  const chestBody = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.88, 0.72, 6, 0.22), ceramicWhite);
  chestBody.name = 'ChestBody';
  torso.add(chestBody);

  // Recessed dark chest indicator panel
  const chestPanel = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.34, 0.08, 4, 0.08), darkJoint);
  chestPanel.position.set(0, 0.1, 0.34);
  torso.add(chestPanel);

  // 4 small glowing RGB indicator nodes on chest
  const ledSpecs = [
    { x: -0.2, mat: rgbLeft, name: 'LedCyan' },
    { x: -0.07, mat: rgbBlue, name: 'LedBlue' },
    { x: 0.07, mat: rgbRight, name: 'LedViolet' },
    { x: 0.2, mat: rgbPink, name: 'LedPink' },
  ];
  for (const led of ledSpecs) {
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 16), led.mat);
    node.name = led.name;
    node.position.set(led.x, 0.1, 0.382);
    torso.add(node);
  }

  // Chest lower trim
  const chestTrim = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.035, 0.04, 2, 0.012), rgbYellow);
  chestTrim.name = 'ChestBar';
  chestTrim.position.set(0, -0.16, 0.36);
  torso.add(chestTrim);

  // Hip joint block
  const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.22, 0.56, 4, 0.08), darkJoint);
  pelvis.position.set(0, -0.49, 0);
  torso.add(pelvis);

  // === ARTICULATED ARMS ===
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'LeftArm' : 'RightArm';
    arm.position.set(side * 0.68, 0.22, 0);

    // Shoulder joint
    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), silverMetal));
    // Upper arm
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.26, 10, 18), ceramicWhite);
    upper.position.set(side * 0.04, -0.22, 0);
    arm.add(upper);
    // Elbow ring
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), darkJoint);
    elbow.position.set(side * 0.05, -0.42, 0);
    arm.add(elbow);
    // Forearm
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 10, 18), ceramicWhite);
    forearm.position.set(side * 0.06, -0.62, 0.06);
    forearm.rotation.x = -0.35;
    arm.add(forearm);
    // Wrist LED cuff
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.015, 10, 24),
      side === -1 ? rgbLeft : rgbRight
    );
    cuff.position.set(side * 0.06, -0.74, 0.12);
    cuff.rotation.x = Math.PI / 2 - 0.35;
    arm.add(cuff);
    // Rounded mitten hand
    const hand = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.16, 0.15, 4, 0.06), silverMetal);
    hand.position.set(side * 0.06, -0.82, 0.16);
    arm.add(hand);

    torso.add(arm);
  }

  // === COMPACT MECHANICAL LEGS ===
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'LeftLeg' : 'RightLeg';
    leg.position.set(side * 0.25, -0.58, 0);

    // Thigh joint
    leg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 18), silverMetal));
    // Lower leg
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.24, 10, 20), ceramicWhite);
    shin.position.set(0, -0.26, 0);
    leg.add(shin);
    // Ankle ring
    const ankle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 10, 24), darkJoint);
    ankle.position.set(0, -0.44, 0);
    ankle.rotation.x = Math.PI / 2;
    leg.add(ankle);
    // Futuristic rounded boot foot
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.16, 0.42, 4, 0.07), ceramicWhite);
    foot.position.set(0, -0.54, 0.08);
    leg.add(foot);
    const soleGlow = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.025, 0.36, 2, 0.01),
      side === -1 ? rgbLeft : rgbRight
    );
    soleGlow.position.set(0, -0.615, 0.08);
    leg.add(soleGlow);

    torso.add(leg);
  }

  root.add(torso);
  return root;
}

fs.mkdirSync(outDir, { recursive: true });
const scene = new THREE.Scene();
scene.add(createMascotScene());

const exporter = new GLTFExporter();
exporter.parse(
  scene,
  (result) => {
    const buffer = Buffer.from(result);
    fs.writeFileSync(outPath, buffer);
    console.log(`Generated ${outPath} (${(buffer.length / 1024).toFixed(1)} KB, magic=${buffer.subarray(0, 4).toString('ascii')})`);
  },
  (err) => {
    console.error('GLTF export failed:', err);
    process.exit(1);
  },
  { binary: true }
);
