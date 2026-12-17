"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer, Sparkles } from "@react-three/drei";
import type { ReactNode, RefObject } from "react";
import Mascot, { type Pointer } from "./Mascot";

function Stage({ children }: { children: ReactNode }) {
  const { viewport } = useThree();
  const wide = viewport.aspect > 1.05;
  const s = wide ? Math.min(1, viewport.height / 5.4, viewport.width / 9) : Math.min(0.85, viewport.width / 4.4);
  const x = wide ? Math.min(viewport.width * 0.29, 3.6) : 0;
  const y = wide ? -0.05 : -viewport.height / 2 + 0.35 + 2.13 * s;
  return (
    <group position={[x, y, 0]} scale={s}>
      {children}
    </group>
  );
}

function GlassBits() {
  const glass = (color: string) => (
    <meshPhysicalMaterial
      color={color}
      transparent
      opacity={0.45}
      roughness={0.12}
      metalness={0.15}
      clearcoat={1}
      iridescence={0.35}
      iridescenceIOR={1.35}
      envMapIntensity={2.2}
    />
  );
  const { viewport } = useThree();
  const wide = viewport.aspect > 1.05;
  return (
    <group>
      <Float speed={1.3} rotationIntensity={1.4} floatIntensity={1.6}>
        <mesh position={wide ? [-6.0, -2.3, -3.5] : [-1.8, 2.2, -3]} scale={wide ? 1 : 0.7}>
          <torusKnotGeometry args={[0.42, 0.15, 160, 24]} />
          {glass("#9ee9ea")}
        </mesh>
      </Float>
      <Float speed={1.7} rotationIntensity={2} floatIntensity={1.2}>
        <mesh position={wide ? [-0.4, -2.2, -2.5] : [1.9, 1.2, -3]} scale={wide ? 1 : 0.7}>
          <icosahedronGeometry args={[0.5, 0]} />
          {glass("#7fb6cc")}
        </mesh>
      </Float>
      <Float speed={1.1} rotationIntensity={1} floatIntensity={2}>
        <mesh position={wide ? [6.4, 2.4, -4] : [2.0, -0.4, -4]} rotation={[0.6, 0.2, 0]}>
          <torusGeometry args={[0.55, 0.17, 32, 80]} />
          {glass("#cfe7ee")}
        </mesh>
      </Float>
      <Float speed={2} rotationIntensity={1.6} floatIntensity={1}>
        <mesh position={wide ? [1.6, 2.2, -5] : [-1.6, -0.2, -5]}>
          <octahedronGeometry args={[0.38]} />
          {glass("#b3a4db")}
        </mesh>
      </Float>
    </group>
  );
}

export default function HeroScene({
  pointer,
  onPoke,
}: {
  pointer: RefObject<Pointer>;
  onPoke: () => void;
}) {
  return (
    <Canvas
      className="!absolute inset-0"
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.15, 8], fov: 36 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 6]} intensity={2.2} />
      <pointLight position={[-4, 1.5, 3]} color="#3b7be3" intensity={28} distance={14} />
      <pointLight position={[5, -1, 2]} color="#2b54b8" intensity={40} distance={14} />
      <pointLight position={[0, 4, -3]} color="#ffffff" intensity={12} distance={12} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 5]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#3b7be3" position={[-6, 1, 1]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#1e3a8a" position={[6, 0, 1]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
        <Lightformer form="ring" intensity={2} color="#3b7be3" position={[0, -3, -4]} scale={3} />
      </Environment>

      <GlassBits />

      <Stage>
        <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.35} floatingRange={[-0.05, 0.05]}>
          <Mascot pointer={pointer} onPoke={onPoke} />
        </Float>
        <ContactShadows position={[0, -2.16, 0]} opacity={0.55} scale={5} blur={2.6} far={3} color="#000000" />
        <Sparkles count={40} scale={[4, 4, 2]} size={2.5} speed={0.35} color="#3b7be3" opacity={0.55} />
      </Stage>
      <Sparkles count={60} scale={[16, 8, 6]} position={[0, 0, -3]} size={1.6} speed={0.2} color="#b4c4e4" opacity={0.35} />
    </Canvas>
  );
}
