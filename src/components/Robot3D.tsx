import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import RobotMascot from '@/components/RobotMascot';

export type RobotState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'responding' | 'success' | 'error';

const MASCOT_GLB_URL = '/models/sahayak-mascot.glb';

interface Robot3DProps {
  state?: RobotState;
  className?: string;
  height?: number | string;
  interactive?: boolean;
  showHalo?: boolean;
  scale?: number;
}

const STATE_EYE_COLORS: Record<RobotState, { eye: string; rimL: string; rimR: string; intensity: number }> = {
  idle: { eye: '#00E5FF', rimL: '#00E5FF', rimR: '#A855F7', intensity: 2.8 },
  listening: { eye: '#3B82F6', rimL: '#00E5FF', rimR: '#3B82F6', intensity: 3.4 },
  thinking: { eye: '#A855F7', rimL: '#A855F7', rimR: '#FF4FD8', intensity: 3.8 },
  speaking: { eye: '#00E5FF', rimL: '#00E5FF', rimR: '#3B82F6', intensity: 3.6 },
  responding: { eye: '#FFE66D', rimL: '#00E5FF', rimR: '#FF4FD8', intensity: 3.8 },
  success: { eye: '#22C55E', rimL: '#00E5FF', rimR: '#22C55E', intensity: 3.2 },
  error: { eye: '#FF4FD8', rimL: '#FFE66D', rimR: '#FF4FD8', intensity: 3.0 },
};

function canUseWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function RiggedMascot({
  state,
  interactive,
  scale,
  globalPointer,
}: {
  state: RobotState;
  interactive: boolean;
  scale: number;
  globalPointer: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const { scene } = useGLTF(MASCOT_GLB_URL);
  const pointerSmooth = useRef(new THREE.Vector2(0, 0));
  const blinkTimer = useRef(0);
  const nextBlink = useRef(2.8);
  const platformRingRef = useRef<THREE.Mesh>(null);

  const eyeTarget = useMemo(() => new THREE.Color(STATE_EYE_COLORS[state].eye), [state]);
  const rimLTarget = useMemo(() => new THREE.Color(STATE_EYE_COLORS[state].rimL), [state]);
  const rimRTarget = useMemo(() => new THREE.Color(STATE_EYE_COLORS[state].rimR), [state]);
  const rgbCycleColors = useMemo(
    () => [
      new THREE.Color('#00E5FF'),
      new THREE.Color('#3B82F6'),
      new THREE.Color('#A855F7'),
      new THREE.Color('#FF4FD8'),
      new THREE.Color('#FFE66D'),
    ],
    []
  );

  const { cloned, nodes, eyeMats, rgbLeftMats, rgbRightMats, ledMats } = useMemo(() => {
    const clone = scene.clone(true);
    const eMats: THREE.MeshStandardMaterial[] = [];
    const lMats: THREE.MeshStandardMaterial[] = [];
    const rMats: THREE.MeshStandardMaterial[] = [];
    const leds: THREE.MeshStandardMaterial[] = [];

    clone.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const src = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (!src) return;

      if (src.name === 'CeramicWhite') {
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: '#F2F4F8',
          metalness: 0.14,
          roughness: 0.18,
          clearcoat: 0.92,
          clearcoatRoughness: 0.1,
          reflectivity: 0.95,
        });
      } else if (src.name === 'DisplayFace') {
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: '#07090F',
          metalness: 0.35,
          roughness: 0.04,
          clearcoat: 1,
          clearcoatRoughness: 0.03,
          reflectivity: 1,
        });
      } else if (src.name === 'EyeGlow') {
        const m = src.clone();
        m.toneMapped = false;
        mesh.material = m;
        eMats.push(m);
      } else if (src.name === 'RgbLeft') {
        const m = src.clone();
        m.toneMapped = false;
        mesh.material = m;
        lMats.push(m);
        if (mesh.name.startsWith('Led')) leds.push(m);
      } else if (src.name === 'RgbRight') {
        const m = src.clone();
        m.toneMapped = false;
        mesh.material = m;
        rMats.push(m);
        if (mesh.name.startsWith('Led')) leds.push(m);
      } else if (src.name.startsWith('Rgb')) {
        const m = src.clone();
        m.toneMapped = false;
        mesh.material = m;
        if (mesh.name.startsWith('Led')) leds.push(m);
      } else {
        mesh.material = src.clone();
      }
    });

    return {
      cloned: clone,
      nodes: {
        head: clone.getObjectByName('Head'),
        eyeGroup: clone.getObjectByName('EyeGroup'),
        leftEye: clone.getObjectByName('LeftEye'),
        rightEye: clone.getObjectByName('RightEye'),
        mouth: clone.getObjectByName('MouthBar'),
        torso: clone.getObjectByName('Torso'),
        leftArm: clone.getObjectByName('LeftArm'),
        rightArm: clone.getObjectByName('RightArm'),
        leftLeg: clone.getObjectByName('LeftLeg'),
        rightLeg: clone.getObjectByName('RightLeg'),
      },
      eyeMats: eMats,
      rgbLeftMats: lMats,
      rgbRightMats: rMats,
      ledMats: leds,
    };
  }, [scene]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    const tx = interactive ? globalPointer.current.x : 0;
    const ty = interactive ? globalPointer.current.y : 0;
    pointerSmooth.current.x = THREE.MathUtils.lerp(pointerSmooth.current.x, tx, dt * 6);
    pointerSmooth.current.y = THREE.MathUtils.lerp(pointerSmooth.current.y, ty, dt * 6);

    // REAL 3D head tracking toward cursor
    if (nodes.head) {
      const thinkTilt = state === 'thinking' ? 0.14 : state === 'speaking' ? Math.sin(t * 2.4) * 0.055 : Math.sin(t * 0.7) * 0.04;
      const respondNod = state === 'speaking' ? Math.sin(t * 4.6) * 0.065 : state === 'responding' ? Math.sin(t * 5.2) * 0.05 : 0;
      nodes.head.rotation.y = pointerSmooth.current.x * 0.48 + Math.sin(t * 0.55) * 0.06;
      nodes.head.rotation.x = -pointerSmooth.current.y * 0.28 + respondNod;
      nodes.head.rotation.z = THREE.MathUtils.lerp(nodes.head.rotation.z, thinkTilt, dt * 4);
      nodes.head.position.y = 0.92 + Math.sin(t * 2.0) * 0.015;
    }

    // REAL 3D eye tracking sliding smoothly across the glossy visor!
    if (nodes.eyeGroup) {
      nodes.eyeGroup.position.x = THREE.MathUtils.lerp(nodes.eyeGroup.position.x, pointerSmooth.current.x * 0.085, dt * 10);
      nodes.eyeGroup.position.y = THREE.MathUtils.lerp(nodes.eyeGroup.position.y, 0.03 + pointerSmooth.current.y * 0.06, dt * 10);
    }

    // Natural eye blinking
    blinkTimer.current += dt;
    let eyeScaleY = state === 'thinking' ? 0.65 : state === 'listening' ? 1.15 : 1;
    if (blinkTimer.current >= nextBlink.current) {
      const p = blinkTimer.current - nextBlink.current;
      if (p < 0.15) eyeScaleY = 0.08;
      else {
        blinkTimer.current = 0;
        nextBlink.current = 2.6 + Math.random() * 2.6;
      }
    }
    if (nodes.leftEye) nodes.leftEye.scale.y = THREE.MathUtils.lerp(nodes.leftEye.scale.y, eyeScaleY, dt * 24);
    if (nodes.rightEye) nodes.rightEye.scale.y = THREE.MathUtils.lerp(nodes.rightEye.scale.y, eyeScaleY, dt * 24);

    if (nodes.mouth) {
      if (state === 'speaking') {
        const wave = Math.abs(Math.sin(t * 14.5)) * 0.8 + Math.abs(Math.sin(t * 9.3 + 1.1)) * 0.5;
        nodes.mouth.scale.set(0.95 + wave * 0.28, 1.15 + wave * 1.65, 1);
      } else if (state === 'responding') {
        const mY = 1.45 + Math.sin(t * 14) * 0.45;
        nodes.mouth.scale.set(1, mY, 1);
      } else {
        nodes.mouth.scale.x = THREE.MathUtils.lerp(nodes.mouth.scale.x, state === 'listening' ? 0.72 : 1, dt * 12);
        nodes.mouth.scale.y = THREE.MathUtils.lerp(nodes.mouth.scale.y, 1, dt * 12);
      }
    }

    // Subtle body follow + breathing
    if (nodes.torso) {
      nodes.torso.rotation.y = pointerSmooth.current.x * 0.16 + Math.sin(t * 0.45) * 0.03;
      const b = 1 + Math.sin(t * 2.0) * 0.015;
      nodes.torso.scale.set(b, 1 + Math.sin(t * 2.0) * 0.01, b);
    }

    // Gentle mechanical arm & leg sway
    if (nodes.leftArm) nodes.leftArm.rotation.z = 0.1 + Math.sin(t * 1.6) * 0.05;
    if (nodes.rightArm) nodes.rightArm.rotation.z = -0.1 - Math.sin(t * 1.6) * 0.05;
    if (nodes.leftLeg) nodes.leftLeg.rotation.x = Math.sin(t * 1.6) * 0.05;
    if (nodes.rightLeg) nodes.rightLeg.rotation.x = -Math.sin(t * 1.6) * 0.05;

    // Animated RGB neon illumination
    const baseInt = STATE_EYE_COLORS[state].intensity;
    for (const m of eyeMats) {
      m.color.lerp(eyeTarget, dt * 6);
      m.emissive.lerp(eyeTarget, dt * 6);
      m.emissiveIntensity = baseInt + Math.sin(t * 3.0) * 0.45;
    }

    const cycleIdx = (t * 0.35) % rgbCycleColors.length;
    const cA = rgbCycleColors[Math.floor(cycleIdx)];
    const cB = rgbCycleColors[(Math.floor(cycleIdx) + 1) % rgbCycleColors.length];
    const frac = cycleIdx - Math.floor(cycleIdx);

    for (const m of rgbLeftMats) {
      const target = state === 'idle' ? cA.clone().lerp(cB, frac) : rimLTarget;
      m.color.lerp(target, dt * 4);
      m.emissive.lerp(target, dt * 4);
      m.emissiveIntensity = 2.6 + Math.sin(t * 2.6) * 0.4;
    }
    for (const m of rgbRightMats) {
      const target = state === 'idle' ? cB.clone().lerp(cA, frac * 0.6) : rimRTarget;
      m.color.lerp(target, dt * 4);
      m.emissive.lerp(target, dt * 4);
      m.emissiveIntensity = 2.6 + Math.cos(t * 2.6) * 0.4;
    }
    ledMats.forEach((m, idx) => {
      m.emissiveIntensity = 1.6 + Math.max(0, Math.sin(t * 4 + idx * 1.1)) * 2.0;
    });

    if (platformRingRef.current) {
      platformRingRef.current.rotation.z = t * (state === 'thinking' ? 1.5 : 0.3);
    }
  });

  return (
    <group scale={scale} position={[0, 0.02, 0]}>
      <primitive object={cloned} />

      {/* Thin minimalist RGB ring underneath floating feet */}
      <mesh ref={platformRingRef} position={[0, -1.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.92, 0.01, 12, 72]} />
        <meshStandardMaterial
          color={STATE_EYE_COLORS[state].rimL}
          emissive={STATE_EYE_COLORS[state].rimL}
          emissiveIntensity={2.0}
          transparent
          opacity={0.55}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

useGLTF.preload(MASCOT_GLB_URL);

export default function Robot3D({
  state = 'idle',
  className = '',
  height = 480,
  interactive = true,
  showHalo = true,
  scale = 0.94,
}: Robot3DProps) {
  const [webglReady, setWebglReady] = useState(true);
  const globalPointer = useRef({ x: 0, y: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWebglReady(canUseWebGL());
  }, []);

  // Track mouse anywhere in the window so eyes & head naturally follow the user
  useEffect(() => {
    if (!interactive) return;
    const onMove = (e: PointerEvent) => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      globalPointer.current.x = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth * 0.45)));
      globalPointer.current.y = Math.max(-1, Math.min(1, -(e.clientY - cy) / (window.innerHeight * 0.45)));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [interactive]);

  const fallback = (
    <div className="flex h-full w-full items-center justify-center">
      <RobotMascot
        size={typeof height === 'number' ? Math.min(height * 0.8, 300) : 260}
        expression={state === 'thinking' ? 'thinking' : state === 'responding' ? 'responding' : 'idle'}
      />
    </div>
  );

  if (!webglReady) {
    return (
      <div className={`relative ${className}`} style={{ height }}>
        {fallback}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`} style={{ height }}>
      {/* Restrained RGB ambient rim glow behind the mascot */}
      {showHalo && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-10 rounded-full opacity-35 blur-[90px]"
          style={{
            background:
              'radial-gradient(circle at 35% 40%, rgba(0,229,255,0.45), transparent 55%), radial-gradient(circle at 68% 45%, rgba(168,85,247,0.42), transparent 55%), radial-gradient(circle at 50% 70%, rgba(255,79,216,0.22), transparent 55%)',
          }}
        />
      )}

      <WebGLErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <Canvas
            dpr={[1, 1.85]}
            camera={{ position: [0, 0.2, 4.9], fov: 36 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            role="img"
            aria-label="Sahayak AI interactive rigged 3D robot mascot"
          >
            <ambientLight intensity={0.45} color="#E2E8F0" />
            <directionalLight position={[4, 6, 5]} intensity={1.9} color="#FFFFFF" />
            <directionalLight position={[-5, 2, -1]} intensity={1.4} color="#00E5FF" />
            <directionalLight position={[5, 1.5, -1]} intensity={1.35} color="#A855F7" />
            <directionalLight position={[0, -2, -3]} intensity={0.75} color="#FF4FD8" />

            <Environment resolution={128} frames={1}>
              <Lightformer intensity={2.4} position={[0, 5, 3]} scale={[10, 4, 1]} color="#FFFFFF" />
              <Lightformer intensity={2.2} position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 6, 1]} color="#00E5FF" />
              <Lightformer intensity={2.0} position={[6, 1.5, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 6, 1]} color="#A855F7" />
              <Lightformer intensity={1.2} position={[0, 0, -5]} scale={[10, 4, 1]} color="#FF4FD8" />
            </Environment>

            <Float speed={1.8} rotationIntensity={0.05} floatIntensity={0.28}>
              <RiggedMascot state={state} interactive={interactive} scale={scale} globalPointer={globalPointer} />
            </Float>

            <ContactShadows position={[0, -1.5, 0]} opacity={0.4} scale={5} blur={2.4} far={3} color="#00E5FF" />
          </Canvas>
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}
