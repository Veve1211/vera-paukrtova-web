import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { makePlanetMaterial } from "./shaders/planet";
import { makeCoronaMaterial } from "./shaders/glow";
import { WORLDS } from "../game/worlds";
import { AWAKEN, now, useGame } from "../state/store";
import { audio } from "../audio/engine";
import { haptics } from "../platform/haptics";
import { LIGHT_POS } from "./world";
import { bodies, clamp01, ease } from "./layout";

const plane = new THREE.PlaneGeometry(1, 1);

/** The single source of light the player begins with. */
export function FirstLight() {
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const corona = useRef<THREE.Mesh>(null);
  const outer = useRef<THREE.Mesh>(null);
  const spark = useRef<THREE.Mesh>(null);
  const hover = useRef(false);

  const mats = useMemo(() => {
    const coreMat = makePlanetMaterial({
      ...WORLDS.luminova,
      palette: ["#ffb35a", "#ffe2a8", "#fff6e6", "#ffffff"],
    });
    coreMat.uniforms.uSpin!.value = 0.12;
    return {
      core: coreMat,
      corona: makeCoronaMaterial("#ffc978", "#fff8ec", 1.0, 1.8),
      outer: makeCoronaMaterial("#8a5cff", "#ff9ad8", 0.45, 0.6),
      spark: makeCoronaMaterial("#ffe7b8", "#ffffff", 1.4, 2.4),
    };
  }, []);

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    const g = useGame.getState();
    const pulse = Math.exp(-(now() - g.lightPulse) * 2.2);
    const breathe = 1 + Math.sin(t * 0.9) * 0.04;
    const invite = g.phase === "play" && g.discovered.length < 3 && !g.awaken ? 0.08 + Math.sin(t * 2.2) * 0.05 : 0;
    const hoverBoost = hover.current ? 0.1 : 0;

    if (group.current) group.current.position.copy(LIGHT_POS);
    if (core.current) core.current.scale.setScalar(0.34 * (breathe + pulse * 0.35 + hoverBoost));
    for (const m of [corona.current, outer.current, spark.current]) m?.quaternion.copy(camera.quaternion);
    if (corona.current) corona.current.scale.setScalar(5.4 * (breathe + pulse * 0.6 + invite + hoverBoost));
    if (outer.current) outer.current.scale.setScalar(13 * (1 + Math.sin(t * 0.37) * 0.05 + pulse * 0.25));
    mats.core.uniforms.uTime!.value = t;
    mats.core.uniforms.uLightPos!.value.copy(camera.position);
    mats.corona.uniforms.uTime!.value = t;
    mats.corona.uniforms.uIntensity!.value = 1.0 + pulse * 1.5 + invite * 2;
    mats.outer.uniforms.uTime!.value = t * 0.5;

    // Spark travelling to a newly awakened world
    const s = spark.current;
    if (s) {
      const aw = g.awaken;
      const target = aw ? bodies.get(aw.id) : undefined;
      if (aw && target) {
        const k = clamp01((now() - aw.start) / AWAKEN.travel);
        const e = ease.inOutCubic(k);
        const from = new THREE.Vector3(0, 0, 0);
        const to = target.pos.clone().sub(LIGHT_POS);
        const p = from.lerp(to, e);
        p.y += Math.sin(e * Math.PI) * 1.2;
        s.position.copy(p);
        s.visible = k < 1;
        s.scale.setScalar(1.6 + Math.sin(k * Math.PI) * 1.4);
        mats.spark.uniforms.uTime!.value = t;
      } else s.visible = false;
    }
  });

  const onTap = (e: ThreeEvent<PointerEvent>) => {
    const g = useGame.getState();
    if (g.phase !== "play" || g.codexOpen) return;
    e.stopPropagation();
    const id = g.touchLight();
    audio.light();
    haptics.soft();
    if (id) window.setTimeout(() => audio.tone(WORLDS[id].note, 0), AWAKEN.travel * 1000);
  };

  return (
    <group ref={group}>
      <mesh ref={outer} geometry={plane} material={mats.outer} renderOrder={3} />
      <mesh ref={corona} geometry={plane} material={mats.corona} renderOrder={4} />
      <mesh ref={core} material={mats.core}>
        <sphereGeometry args={[1, 64, 48]} />
      </mesh>
      <mesh ref={spark} geometry={plane} material={mats.spark} renderOrder={5} visible={false} />
      <mesh
        visible={false}
        onPointerDown={onTap}
        onPointerOver={() => {
          hover.current = true;
          if (useGame.getState().phase === "play") document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          hover.current = false;
          document.body.style.cursor = "";
        }}
      >
        <sphereGeometry args={[1.1, 16, 12]} />
      </mesh>
    </group>
  );
}
