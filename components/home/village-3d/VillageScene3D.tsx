"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

export interface ServiceNodeMeta {
  id: string;
  label: string;
  category: string;
  position: [number, number, number];
  kind: "service" | "provider" | "hub";
}

export const VILLAGE_NODES: ServiceNodeMeta[] = [
  { id: "hub", label: "GramaMesh Hub", category: "Coordination Core", position: [0, 0.9, 0], kind: "hub" },
  { id: "electrical", label: "Electrical", category: "Private • Power", position: [-2.6, 0.95, -1.8], kind: "service" },
  { id: "water", label: "Public Water", category: "Civic • Pipeline", position: [2.4, 1.35, -2.0], kind: "service" },
  { id: "home", label: "Home Repair", category: "Private • Mason/Plumber", position: [-2.3, 0.85, 1.9], kind: "service" },
  { id: "sanitation", label: "Sanitation", category: "Civic • Waste & Drain", position: [2.5, 0.8, 1.8], kind: "service" },
  { id: "worker-a", label: "Verified Worker A", category: "Online Technician", position: [0.4, 0.85, 2.7], kind: "provider" },
  { id: "worker-b", label: "Workshop & Tech B", category: "Online Technician", position: [0.2, 0.95, -2.7], kind: "provider" },
];

const CONNECTIONS: Array<[string, string]> = [
  ["electrical", "hub"],
  ["water", "hub"],
  ["home", "hub"],
  ["sanitation", "hub"],
  ["hub", "worker-a"],
  ["hub", "worker-b"],
];

function ArchitecturalHouse({
  position,
  rotationY = 0,
  scale = 1,
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Base body */}
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.56, 0.78]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.85} metalness={0.05} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 0.66, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.72, 0.34, 4]} />
        <meshStandardMaterial color="#334155" roughness={0.75} metalness={0.1} />
      </mesh>
      {/* Door accent */}
      <mesh position={[0, 0.18, 0.4]}>
        <boxGeometry args={[0.18, 0.34, 0.03]} />
        <meshStandardMaterial color="#0F172A" roughness={0.7} />
      </mesh>
    </group>
  );
}

function VillageEnvironment() {
  return (
    <group>
      {/* Base architectural plinth */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[8.4, 0.3, 7.6]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.9} metalness={0.02} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.2, 7.4]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.95} />
      </mesh>

      {/* Main & cross roads */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[8.2, 0.02, 0.72]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.021, 0]} receiveShadow>
        <boxGeometry args={[0.72, 0.02, 7.4]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>

      {/* Houses */}
      <ArchitecturalHouse position={[-2.3, 0, 1.8]} rotationY={0.1} />
      <ArchitecturalHouse position={[-1.2, 0, 2.2]} rotationY={-0.15} scale={0.88} />
      <ArchitecturalHouse position={[-1.4, 0, -1.6]} rotationY={0.2} scale={0.92} />
      <ArchitecturalHouse position={[1.4, 0, 1.5]} rotationY={-0.1} scale={0.9} />

      {/* Electrical substation & poles */}
      <group position={[-2.6, 0, -1.8]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.85, 0.44, 0.85]} />
          <meshStandardMaterial color="#475569" roughness={0.65} metalness={0.2} />
        </mesh>
        <mesh position={[-0.25, 0.65, -0.25]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 0.9, 8]} />
          <meshStandardMaterial color="#1E293B" metalness={0.3} roughness={0.6} />
        </mesh>
        <mesh position={[0.25, 0.65, 0.25]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 0.9, 8]} />
          <meshStandardMaterial color="#1E293B" metalness={0.3} roughness={0.6} />
        </mesh>
      </group>

      {/* Water tower & pipeline */}
      <group position={[2.4, 0, -2.0]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 0.9, 10]} />
          <meshStandardMaterial color="#64748B" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.45, 14]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.5} metalness={0.15} />
        </mesh>
        {/* Pipeline segment */}
        <mesh position={[-0.75, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 1.5, 8]} />
          <meshStandardMaterial color="#64748B" metalness={0.25} roughness={0.5} />
        </mesh>
      </group>

      {/* Workshop */}
      <group position={[0.2, 0, -2.7]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[1.1, 0.6, 0.72]} />
          <meshStandardMaterial color="#1E293B" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.64, 0]}>
          <boxGeometry args={[1.18, 0.08, 0.8]} />
          <meshStandardMaterial color="#64748B" roughness={0.6} />
        </mesh>
      </group>

      {/* Public sanitation area */}
      <group position={[2.5, 0, 1.8]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[0.95, 0.4, 0.75]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.44, 0]}>
          <boxGeometry args={[1.0, 0.08, 0.8]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>
      </group>

      {/* Central GramaMesh Hub */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.62, 0.72, 0.4, 8]} />
          <meshStandardMaterial color="#0F172A" roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.52, 24]} />
          <meshBasicMaterial color="#10B981" />
        </mesh>
      </group>
    </group>
  );
}

function DataPulse({
  from,
  to,
  speed,
  offset,
  color,
  paused,
}: {
  from: [number, number, number];
  to: [number, number, number];
  speed: number;
  offset: number;
  color: string;
  paused: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const start = useMemo(() => new THREE.Vector3(...from), [from]);
  const end = useMemo(() => new THREE.Vector3(...to), [to]);
  const progressRef = useRef(offset);

  useFrame((_, delta) => {
    if (paused || !ref.current) return;
    progressRef.current = (progressRef.current + delta * speed) % 1;
    const t = progressRef.current;
    ref.current.position.lerpVectors(start, end, t);
    // Slight arc lift
    ref.current.position.y += Math.sin(t * Math.PI) * 0.35;
  });

  return (
    <mesh ref={ref} position={from}>
      <sphereGeometry args={[0.075, 10, 10]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

function NetworkOverlay({
  paused,
  selectedId,
  activePhase,
  onSelect,
}: {
  paused: boolean;
  selectedId: string;
  activePhase: "request" | "dispatch" | "resolved";
  onSelect: (id: string) => void;
}) {
  const nodeMap = useMemo(
    () => new Map(VILLAGE_NODES.map((n) => [n.id, n])),
    []
  );

  const pulseColor =
    activePhase === "request"
      ? "#F59E0B"
      : activePhase === "dispatch"
        ? "#059669"
        : "#10B981";

  return (
    <group>
      {/* Connection lines */}
      {CONNECTIONS.map(([aId, bId], i) => {
        const a = nodeMap.get(aId)!;
        const b = nodeMap.get(bId)!;
        const mid: [number, number, number] = [
          (a.position[0] + b.position[0]) / 2,
          Math.max(a.position[1], b.position[1]) + 0.35,
          (a.position[2] + b.position[2]) / 2,
        ];
        return (
          <group key={`${aId}-${bId}`}>
            <Line
              points={[a.position, mid, b.position]}
              color={aId === selectedId || bId === selectedId ? "#059669" : "#94A3B8"}
              lineWidth={aId === selectedId || bId === selectedId ? 2 : 1.2}
              transparent
              opacity={0.75}
            />
            <DataPulse
              from={a.position}
              to={b.position}
              speed={0.35}
              offset={i * 0.17}
              color={pulseColor}
              paused={paused}
            />
          </group>
        );
      })}

      {/* Interactive Node Markers */}
      {VILLAGE_NODES.map((node) => {
        const isSelected = node.id === selectedId;
        const color =
          node.kind === "hub"
            ? "#059669"
            : node.kind === "provider"
              ? "#0F172A"
              : isSelected
                ? "#059669"
                : "#475569";

        return (
          <group key={node.id} position={node.position}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelect(node.id);
              }}
            >
              <sphereGeometry args={[node.kind === "hub" ? 0.16 : 0.12, 12, 12]} />
              <meshStandardMaterial color={color} roughness={0.4} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function SubtleCameraRig({ paused }: { paused: boolean }) {
  useFrame((state) => {
    if (paused) return;
    const t = state.clock.getElapsedTime();
    state.camera.position.x = 7.6 + Math.sin(t * 0.18) * 0.35;
    state.camera.position.z = 7.6 + Math.cos(t * 0.18) * 0.35;
    state.camera.lookAt(0, 0.3, 0);
  });
  return null;
}

export function VillageScene3D({
  paused,
  selectedId,
  activePhase,
  onSelect,
}: {
  paused: boolean;
  selectedId: string;
  activePhase: "request" | "dispatch" | "resolved";
  onSelect: (id: string) => void;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [7.6, 6.2, 7.6], fov: 34 }}
      frameloop="always"
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[6, 10, 5]}
        intensity={0.9}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <VillageEnvironment />
      <NetworkOverlay
        paused={paused}
        selectedId={selectedId}
        activePhase={activePhase}
        onSelect={onSelect}
      />
      <SubtleCameraRig paused={paused} />
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        maxPolarAngle={Math.PI / 2.3}
        minPolarAngle={Math.PI / 4.2}
      />
    </Canvas>
  );
}
