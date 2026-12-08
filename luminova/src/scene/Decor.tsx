import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldDef } from "../game/worlds";
import { makeAtmosphereMaterial, makePlanetMaterial, makeRingGeometry, makeRingMaterial } from "./shaders/planet";
import { GALAXY_DIR } from "./world";

/** Distant worlds hanging in the sky — the universe beyond the player's reach. */
const DISTANT: (Omit<WorldDef, "id" | "tier" | "note"> & { pos: [number, number, number] })[] = [
  {
    kind: 1,
    palette: ["#1b0a10", "#6b2a1a", "#c56a3a", "#ffc79a"],
    atmosphere: "#ff8a5c",
    nightGlow: "#ff5a3a",
    radius: 9,
    seed: 91,
    pos: [62, 20, -120],
  },
  {
    kind: 0,
    palette: ["#0d0a2a", "#3a2a7a", "#9d7bd8", "#f1d9ff"],
    atmosphere: "#a58aff",
    nightGlow: "#6a5cff",
    ring: { inner: "#e6d4ff", outer: "#7a5cff", tilt: 0.35 },
    radius: 14,
    seed: 120,
    pos: [-95, 48, -170],
  },
  {
    kind: 2,
    palette: ["#071a2a", "#145a7a", "#62d2ff", "#e6fbff"],
    atmosphere: "#7fe2ff",
    nightGlow: "#3fb0ff",
    radius: 3.2,
    seed: 140,
    pos: [-30, 36, -110],
  },
  {
    kind: 1,
    palette: ["#140612", "#5a1a4a", "#d0558f", "#ffd0e6"],
    atmosphere: "#ff7ac0",
    nightGlow: "#ff3fa0",
    radius: 2.4,
    seed: 160,
    pos: [28, 44, -130],
  },
  {
    kind: 0,
    palette: ["#1a0f06", "#6a3a14", "#c98a4a", "#ffe0b0"],
    atmosphere: "#ffb070",
    nightGlow: "#ff7a3d",
    radius: 1.6,
    seed: 180,
    pos: [12, 30, -95],
  },
  {
    kind: 1,
    palette: ["#12060a", "#5a2410", "#b8642c", "#ffcf9a"],
    atmosphere: "#ff9a5c",
    nightGlow: "#ff6a2a",
    radius: 6.5,
    seed: 200,
    pos: [34, 11, -58],
  },
  {
    kind: 0,
    palette: ["#0a0a2a", "#2a3a9a", "#7aa0ff", "#e6f0ff"],
    atmosphere: "#7aa8ff",
    nightGlow: "#5a7aff",
    radius: 2.2,
    seed: 220,
    pos: [-46, 30, -90],
  },
  { kind: 1, palette: ["#14060a", "#6a2a2a", "#c47a5a", "#ffd0b0"], atmosphere: "#ff8a7a", nightGlow: "#ff5a5a", radius: 1.1, seed: 240, pos: [-14, 40, -100] },
  { kind: 2, palette: ["#0a0620", "#4a2a9a", "#b08aff", "#ffffff"], atmosphere: "#c0a0ff", nightGlow: "#ff7ad8", radius: 0.9, seed: 260, pos: [40, 52, -110] },
  { kind: 0, palette: ["#160a06", "#7a3a1a", "#d08a4a", "#ffe6c0"], atmosphere: "#ffb070", nightGlow: "#ff7a3d", radius: 1.3, seed: 280, pos: [-62, 20, -105] },
  { kind: 1, palette: ["#04101a", "#0a4a6a", "#3ac0e0", "#e0fbff"], atmosphere: "#5ad8ff", nightGlow: "#3affd8", radius: 0.8, seed: 300, pos: [52, 34, -95] },
];

const sphere = new THREE.SphereGeometry(1, 64, 48);
const atmo = new THREE.SphereGeometry(1.12, 48, 32);

export function DistantWorlds() {
  const items = useMemo(
    () =>
      DISTANT.map((d, i) => {
        const def = { ...d, id: "aurelia", tier: "origin", note: 0 } as WorldDef;
        const surface = makePlanetMaterial(def);
        surface.uniforms.uSpin!.value = 0.01;
        surface.uniforms.uRimColor!.value = new THREE.Color("#ff5ab0");
        const a = makeAtmosphereMaterial(def);
        a.uniforms.uStrength!.value = 1.2;
        const light = GALAXY_DIR.clone().multiplyScalar(2000);
        light.x += i % 2 ? 900 : -700;
        light.y -= 300;
        surface.uniforms.uLightPos!.value.copy(light);
        a.uniforms.uLightPos!.value.copy(light);
        const ring = def.ring ? makeRingMaterial(def) : null;
        if (ring) {
          ring.uniforms.uLightPos!.value.copy(light);
          ring.uniforms.uCenter!.value.set(...d.pos);
          ring.uniforms.uPlanetR!.value = d.radius;
        }
        return { d, surface, a, ring, ringGeo: def.ring ? makeRingGeometry(1.4, 2.4) : null };
      }),
    [],
  );
  useFrame(({ clock }) => {
    for (const it of items) it.surface.uniforms.uTime!.value = clock.elapsedTime;
  });
  return (
    <group>
      {items.map(({ d, surface, a, ring, ringGeo }, i) => (
        <group key={i} position={d.pos} scale={d.radius}>
          <mesh geometry={sphere} material={surface} />
          <mesh geometry={atmo} material={a} />
          {ring && ringGeo && (
            <mesh geometry={ringGeo} material={ring} rotation={[Math.PI / 2 - d.ring!.tilt, 0.3, 0]} />
          )}
        </group>
      ))}
    </group>
  );
}
