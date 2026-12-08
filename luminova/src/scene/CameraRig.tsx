import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FUSION, now, useGame } from "../state/store";
import { clamp01, ease } from "./layout";
import { CENTER_Y, PLANE_Z } from "./world";
import { debugCamera } from "../debug";

const INTRO_POS = new THREE.Vector3(0.6, 1.25, 15.5);
const INTRO_LOOK = new THREE.Vector3(-1.5, 7.5, -60);
const PLAY_POS = new THREE.Vector3(0, 4.3, 8.5);
const PLAY_LOOK = new THREE.Vector3(0, CENTER_Y + 0.2, PLANE_Z);

/** Cinematic camera: intro glide over the river, ascent, then gentle parallax. */
export function CameraRig() {
  const { camera, size } = useThree();
  const pointer = useRef(new THREE.Vector2());
  const smooth = useRef(new THREE.Vector2());
  const look = useRef(new THREE.Vector3());
  const reduced = useRef(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

  useEffect(() => {
    debugCamera.current = camera;
    const onMove = (e: PointerEvent) => {
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      pointer.current.set(THREE.MathUtils.clamp(e.gamma / 30, -1, 1), THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("deviceorientation", onTilt);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);

  useFrame(({ clock }) => {
    const g = useGame.getState();
    const t = clock.elapsedTime;
    const cam = camera as THREE.PerspectiveCamera;
    const portrait = size.width / size.height < 0.9;
    const fov = portrait ? 62 : 48;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const motion = reduced.current ? 0.2 : 1;
    smooth.current.lerp(pointer.current, 0.03);

    // Intro: slow drift forward over the river
    const drift = Math.min(t / 40, 1);
    const introPos = INTRO_POS.clone().add(new THREE.Vector3(Math.sin(t * 0.1) * 0.4 * motion, Math.sin(t * 0.23) * 0.08 * motion, -drift * 3 * motion));
    const playPos = PLAY_POS.clone();
    if (portrait) playPos.set(0, 4.6, 9.2);

    let k = 0;
    if (g.phase === "ascend") k = ease.inOutCubic(clamp01((now() - g.phaseStart) / 2.6));
    else if (g.phase === "play") k = 1;

    const pos = introPos.lerp(playPos, k);
    const target = INTRO_LOOK.clone().lerp(PLAY_LOOK, k);

    // Parallax
    pos.x += smooth.current.x * (0.25 + k * 0.45) * motion;
    pos.y += -smooth.current.y * (0.12 + k * 0.25) * motion;

    // Breathing push-in during births
    if (g.fusion && g.fusion.isNew) {
      const ft = now() - g.fusion.start;
      const push = Math.sin(clamp01(ft / (FUSION.settle + 1.5)) * Math.PI);
      const mid = new THREE.Vector3(...g.fusion.mid);
      pos.lerp(mid, push * 0.14);
      target.lerp(mid, push * 0.4);
    }

    camera.position.lerp(pos, g.phase === "intro" ? 1 : 0.08);
    look.current.lerp(target, g.phase === "intro" ? 1 : 0.08);
    camera.lookAt(look.current);
  });
  return null;
}
