import * as THREE from "three";
import { useGame } from "./state/store";
import { bodies } from "./scene/layout";
import { LIGHT_POS } from "./scene/world";
import type { WorldId } from "./game/worlds";

/** Test hook, only with ?debug: lets automated tests find bodies on screen. */
export const debugCamera: { current: THREE.Camera | null } = { current: null };

export function installDebug() {
  if (!new URLSearchParams(window.location.search).has("debug")) return;
  const toScreen = (p: THREE.Vector3) => {
    const cam = debugCamera.current;
    if (!cam) return null;
    const v = p.clone().project(cam);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  };
  (window as unknown as { __lum: unknown }).__lum = {
    game: useGame,
    light: () => toScreen(LIGHT_POS),
    world: (id: WorldId) => {
      const b = bodies.get(id);
      return b ? toScreen(b.pos) : null;
    },
  };
}
