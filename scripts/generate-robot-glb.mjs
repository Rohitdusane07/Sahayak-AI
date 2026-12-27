/**
 * Generates a real binary GLTF 2.0 (.glb) humanoid AI robot model saved to public/models/sahayak-robot.glb.
 * Run: node scripts/generate-robot-glb.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../public/models');
const outPath = path.join(outDir, 'sahayak-robot.glb');

// Minimal FileReader polyfill for Three.js GLTFExporter running in Node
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

function buildRobotScene() {
  const root = new THREE.Group();
  root.name = 'SahayakRobot';

  const ceramicWhite = new THREE.MeshStandardMaterial({
    name: 'CeramicWhite',
    color: 0xeef3fa,
    metalness: 0.18,
    roughness: 0.2,
  });
  const silverJoint = new THREE.MeshStandardMaterial({
    name: 'SilverJoint',
    color: 0x9fb0c7,
    metalness: 0.88,
    roughness: 0.22,
  });
  const darkTitanium = new THREE.MeshStandardMaterial({
    name: 'DarkTitanium',
    color: 0x1e2a3f,
    metalness: 0.78,
    roughness: 0.32,
  });
  const obsidianVisor = new THREE.MeshStandardMaterial({
    name: 'ObsidianVisor',
    color: 0x060c18,
    metalness: 0.4,
    roughness: 0.06,
  });
  const eyeGlow = new THREE.MeshStandardMaterial({
    name: 'EyeGlow',
    color: 0x38bdf8,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.4,
  });
  const coreGlow = new THREE.MeshStandardMaterial({
    name: 'CoreGlow',
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.6,
  });

  // Head group
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.88, 0);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 28), ceramicWhite);
  cranium.name = 'Cranium';
  cranium.scale.set(1.08, 0.94, 0.95);
  head.add(cranium);

  const crownSeam = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.014, 12, 36, Math.PI), silverJoint);
  crownSeam.position.set(0, 0.44, -0.02);
  crownSeam.rotation.x = Math.PI / 2;
  head.add(crownSeam);

  const antennaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.07, 20), darkTitanium);
  antennaBase.position.set(0, 0.59, 0);
  head.add(antennaBase);

  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), coreGlow);
  antennaTip.name = 'AntennaTip';
  antennaTip.position.set(0, 0.65, 0);
  head.add(antennaTip);

  const visorFrame = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 24), silverJoint);
  visorFrame.position.set(0, 0.02, 0.31);
  visorFrame.scale.set(1.18, 0.72, 0.48);
  head.add(visorFrame);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.445, 32, 24), obsidianVisor);
  visor.name = 'Visor';
  visor.position.set(0, 0.02, 0.34);
  visor.scale.set(1.13, 0.67, 0.47);
  head.add(visor);

  const leftEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.08, 10, 18), eyeGlow);
  leftEye.name = 'LeftEye';
  leftEye.position.set(-0.21, 0.05, 0.545);
  leftEye.rotation.y = -0.22;
  head.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.08, 10, 18), eyeGlow);
  rightEye.name = 'RightEye';
  rightEye.position.set(0.21, 0.05, 0.545);
  rightEye.rotation.y = 0.22;
  head.add(rightEye);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.02), coreGlow);
  mouth.name = 'MouthBar';
  mouth.position.set(0, -0.13, 0.525);
  head.add(mouth);

  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.65, 0.02, -0.02);
    ear.rotation.z = Math.PI / 2;
    ear.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 24), silverJoint));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), darkTitanium);
    cap.position.set(0, side * -0.05, 0);
    ear.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 10, 24), coreGlow);
    ring.position.set(0, side * -0.075, 0);
    ring.rotation.x = Math.PI / 2;
    ear.add(ring);
    head.add(ear);
  }

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), ceramicWhite);
  chin.position.set(0, -0.34, 0.25);
  chin.scale.set(0.72, 0.28, 0.52);
  head.add(chin);

  root.add(head);

  // Neck
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.25, -0.02);
  neck.add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.36, 24), darkTitanium));
  for (const y of [-0.08, 0.02, 0.11]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.016, 10, 24), silverJoint);
    r.position.set(0, y, 0);
    r.rotation.x = Math.PI / 2;
    neck.add(r);
  }
  for (const side of [-1, 1]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 12), silverJoint);
    piston.position.set(side * 0.22, -0.04, 0.06);
    piston.rotation.z = side * -0.28;
    neck.add(piston);
  }
  root.add(neck);

  // Torso
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, -0.42, 0);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 28), ceramicWhite);
  chest.name = 'ChestArmor';
  chest.position.set(0, 0.14, 0);
  chest.scale.set(1.25, 0.88, 0.72);
  torso.add(chest);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.56, 28), darkTitanium);
  waist.position.set(0, -0.42, -0.02);
  torso.add(waist);

  const abRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.022, 10, 32), silverJoint);
  abRing1.position.set(0, -0.28, 0.02);
  abRing1.rotation.x = Math.PI / 2;
  torso.add(abRing1);

  const abRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.022, 10, 32), silverJoint);
  abRing2.position.set(0, -0.44, 0.02);
  abRing2.rotation.x = Math.PI / 2;
  torso.add(abRing2);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.026, 12, 36), silverJoint);
  collar.position.set(0, 0.55, 0.02);
  collar.rotation.x = Math.PI / 2 + 0.18;
  torso.add(collar);

  // Chest core assembly
  const coreHousing = new THREE.Group();
  coreHousing.name = 'ChestCoreGroup';
  coreHousing.position.set(0, 0.18, 0.43);
  const housingCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.08, 28), darkTitanium);
  housingCyl.rotation.x = Math.PI / 2;
  coreHousing.add(housingCyl);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.018, 10, 32), silverJoint);
  outerRing.name = 'CoreOuterRing';
  coreHousing.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 10, 28), coreGlow);
  innerRing.name = 'CoreInnerRing';
  coreHousing.add(innerRing);

  const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 24), coreGlow);
  coreSphere.name = 'CoreSphere';
  coreSphere.position.set(0, 0, 0.02);
  coreHousing.add(coreSphere);
  torso.add(coreHousing);

  // Arms
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'LeftArm' : 'RightArm';
    arm.position.set(side * 0.82, 0.26, -0.02);

    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 24), darkTitanium));

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), ceramicWhite);
    pauldron.position.set(side * 0.06, 0.08, 0);
    pauldron.rotation.z = side * -0.4;
    pauldron.scale.set(1, 0.72, 0.92);
    arm.add(pauldron);

    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.015), eyeGlow);
    accent.position.set(side * 0.02, 0.04, 0.19);
    arm.add(accent);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.48, 10, 18), ceramicWhite);
    upperArm.position.set(side * 0.06, -0.42, 0);
    arm.add(upperArm);

    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.18, 20), silverJoint);
    elbow.position.set(side * 0.06, -0.78, 0);
    elbow.rotation.z = Math.PI / 2;
    arm.add(elbow);

    torso.add(arm);
  }

  root.add(torso);
  return root;
}

fs.mkdirSync(outDir, { recursive: true });
const scene = new THREE.Scene();
scene.add(buildRobotScene());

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
