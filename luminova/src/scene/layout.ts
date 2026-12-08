import * as THREE from "three";
import { WORLDS, type WorldId } from "../game/worlds";
import { CENTER_Y, PLANE_Z } from "./world";

/** Live positions of bodies, shared between planets for drop detection. */
export const bodies = new Map<WorldId, { pos: THREE.Vector3; radius: number; visible: boolean }>();

const SLOT_ANGLE: Record<WorldId, number> = {
  aurelia: 200,
  thalassa: 320,
  nyxara: 80,
  solmaris: 260,
  glacielle: 20,
  veloria: 140,
  luminova: 90,
};

export interface Frame {
  halfW: number;
  halfH: number;
  portrait: boolean;
}

/** Fit the orbit system to the visible frame on the interaction plane. */
export function frameAt(camera: THREE.PerspectiveCamera, aspect: number): Frame {
  const dist = camera.position.distanceTo(new THREE.Vector3(0, CENTER_Y, PLANE_Z));
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
  return { halfW: halfH * aspect, halfH, portrait: aspect < 0.9 };
}

export function worldScale(f: Frame) {
  return THREE.MathUtils.clamp(f.halfW / 4.3, 0.68, 1.18);
}

export function orbitPosition(id: WorldId, time: number, f: Frame, out: THREE.Vector3) {
  const def = WORLDS[id];
  const inner = def.tier === "origin";
  const radiant = def.tier === "radiant";
  const rxIn = Math.min(3.5, f.halfW * 0.5);
  const ryIn = f.portrait ? Math.min(rxIn * 1.35, f.halfH * 0.3) : rxIn * 0.48;
  const k = inner ? 1 : radiant ? 0 : 1.62;
  const speed = inner ? 0.028 : 0.017;
  const a = THREE.MathUtils.degToRad(SLOT_ANGLE[id]) + time * speed;
  if (radiant) {
    // The newborn light sits above the First Light — a second heart
    const lift = f.portrait ? f.halfH * 0.52 : f.halfH * 0.5;
    out.set(Math.sin(time * 0.15) * 0.25, CENTER_Y + lift + Math.sin(time * 0.4) * 0.1, PLANE_Z - 2.5);
    return out;
  }
  out.set(
    Math.cos(a) * rxIn * k,
    CENTER_Y - 0.2 + Math.sin(a) * ryIn * k + Math.sin(time * 0.5 + a * 3.0) * 0.06,
    PLANE_Z + Math.sin(a) * -1.4 * k,
  );
  return out;
}

export const ease = {
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  outBack: (t: number) => {
    const c1 = 1.4, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t: number) =>
    t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -9 * t) * Math.sin((t * 8 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
