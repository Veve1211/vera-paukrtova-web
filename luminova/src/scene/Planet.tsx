import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { WORLDS, type WorldId } from "../game/worlds";
import { AWAKEN, FUSION, now, useGame } from "../state/store";
import { audio } from "../audio/engine";
import { haptics } from "../platform/haptics";
import { quality } from "../platform/quality";
import { makeAtmosphereMaterial, makePlanetMaterial, makeRingGeometry, makeRingMaterial } from "./shaders/planet";
import { bodies, clamp01, ease, frameAt, orbitPosition, worldScale } from "./layout";
import { LIGHT_POS, PLANE_Z } from "./world";

const sphere = new THREE.SphereGeometry(1, quality.planetSegments[0], quality.planetSegments[1]);
const atmoSphere = new THREE.SphereGeometry(1.16, 96, 64);
const hitSphere = new THREE.SphereGeometry(1.9, 16, 12);
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -PLANE_Z);
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export function Planet({ id }: { id: WorldId }) {
  const def = WORLDS[id];
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const mats = useMemo(
    () => ({
      surface: makePlanetMaterial(def),
      atmo: makeAtmosphereMaterial(def),
      ring: def.ring ? makeRingMaterial(def) : null,
    }),
    [def],
  );
  const ringGeo = useMemo(() => (def.ring ? makeRingGeometry(1.45, 2.5) : null), [def]);
  const state = useRef({
    drag: false,
    dragPos: new THREE.Vector3(),
    downAt: 0,
    downPos: new THREE.Vector2(),
    moved: false,
    released: -10, // time the drag ended, for a soft return to orbit
    releasedFrom: new THREE.Vector3(),
    fusionFrom: null as THREE.Vector3 | null,
    fusionKey: 0,
    pos: new THREE.Vector3(),
    glow: 0,
    hover: false,
  });

  useEffect(() => {
    bodies.set(id, { pos: new THREE.Vector3(), radius: def.radius, visible: false });
    return () => void bodies.delete(id);
  }, [id, def.radius]);

  useFrame(({ clock }) => {
    const g = group.current;
    const b = body.current;
    if (!g || !b) return;
    const s = state.current;
    const game = useGame.getState();
    const t = now();
    const elapsed = clock.elapsedTime;
    const frame = frameAt(camera as THREE.PerspectiveCamera, size.width / size.height);
    const base = def.radius * worldScale(frame);

    const slot = orbitPosition(id, elapsed, frame, tmp);
    let scale = 1;
    let glow = s.hover ? 0.35 : 0;
    if (game.selected === id) glow = 0.6 + Math.sin(elapsed * 4) * 0.15;
    const pos = s.pos;

    if (s.drag) {
      pos.lerp(s.dragPos, 0.35);
      glow = 0.7;
    } else {
      const back = clamp01((t - s.released) / 1.3);
      if (back < 1) pos.lerpVectors(s.releasedFrom, slot, ease.outCubic(back));
      else pos.copy(slot);
    }

    // Awakening: released by the First Light
    const aw = game.awaken;
    if (aw && aw.id === id) {
      const k = (t - aw.start) / AWAKEN.travel;
      if (k < 1) scale = 0;
      else {
        const g2 = clamp01((k - 1) / 0.9);
        scale = ease.outBack(g2);
        glow = Math.max(glow, 1.5 * (1 - g2));
      }
    }

    // Fusion choreography
    const fu = game.fusion;
    if (fu) {
      const ft = t - fu.start;
      const mid = tmp2.set(fu.mid[0], fu.mid[1], fu.mid[2]);
      if (fu.a === id || fu.b === id) {
        if (s.fusionKey !== fu.start) {
          s.fusionKey = fu.start;
          s.fusionFrom = pos.clone();
          s.drag = false;
        }
        if (ft < FUSION.converge) {
          const k = ease.inOutCubic(ft / FUSION.converge);
          const off = s.fusionFrom!.clone().sub(mid);
          off.applyAxisAngle(new THREE.Vector3(0, 0, 1), k * Math.PI * 2.2 * (fu.a === id ? 1 : 1));
          off.multiplyScalar(1 - k);
          pos.copy(mid).add(off);
          scale = 1 - 0.55 * k;
          glow = 0.5 + 2.0 * k;
        } else if (ft < FUSION.parentsReturn) {
          scale = 0;
        } else {
          const k = clamp01((ft - FUSION.parentsReturn) / 1.4);
          scale = ease.outBack(k);
          glow = 1.2 * (1 - k);
        }
      } else if (fu.result === id) {
        if (fu.isNew) {
          if (ft < FUSION.converge) scale = 0;
          else {
            const k = clamp01((ft - FUSION.converge) / 1.8);
            scale = ease.outElastic(k);
            glow = 2.5 * (1 - k) + 0.3;
            if (ft < FUSION.settle) pos.copy(mid);
            else {
              const m = ease.inOutCubic(clamp01((ft - FUSION.settle) / 2.0));
              pos.lerpVectors(mid, slot, m);
            }
          }
        } else if (ft > FUSION.converge) {
          glow = Math.max(glow, 1.6 * Math.exp(-(ft - FUSION.converge) * 1.2));
        }
      }
    }

    s.glow = THREE.MathUtils.lerp(s.glow, glow, 0.12);
    g.position.copy(pos);
    const finalScale = base * Math.max(scale, 0.0001);
    b.scale.setScalar(finalScale);
    g.visible = scale > 0.001;
    b.rotation.z = 0.25;

    mats.surface.uniforms.uTime!.value = elapsed;
    mats.surface.uniforms.uGlow!.value = s.glow;
    mats.surface.uniforms.uLightPos!.value.copy(def.kind === 3 ? camera.position : LIGHT_POS);
    mats.atmo.uniforms.uLightPos!.value.copy(def.kind === 3 ? camera.position : LIGHT_POS);
    if (mats.ring) {
      mats.ring.uniforms.uLightPos!.value.copy(LIGHT_POS);
      mats.ring.uniforms.uCenter!.value.copy(pos);
      mats.ring.uniforms.uPlanetR!.value = finalScale;
    }

    const reg = bodies.get(id);
    if (reg) {
      reg.pos.copy(pos);
      reg.radius = finalScale;
      reg.visible = g.visible && !s.drag;
    }
  });

  const interactive = () => {
    const g = useGame.getState();
    return g.phase === "play" && !g.fusion && !(g.awaken && g.awaken.id === id) && !g.codexOpen;
  };

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive()) return;
    e.stopPropagation();
    (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
    const s = state.current;
    s.drag = true;
    s.moved = false;
    s.downAt = now();
    s.downPos.set(e.clientX, e.clientY);
    e.ray.intersectPlane(plane, s.dragPos);
    document.body.style.cursor = "grabbing";
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const s = state.current;
    if (!s.drag) return;
    e.stopPropagation();
    e.ray.intersectPlane(plane, s.dragPos);
    if (s.downPos.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 8) s.moved = true;
  };
  const onUp = (e: ThreeEvent<PointerEvent>) => {
    const s = state.current;
    if (!s.drag) return;
    e.stopPropagation();
    (e.target as unknown as Element).releasePointerCapture?.(e.pointerId);
    s.drag = false;
    document.body.style.cursor = s.hover ? "grab" : "";
    const game = useGame.getState();
    const pan = THREE.MathUtils.clamp(s.pos.x / 5, -1, 1);
    if (!s.moved) {
      audio.tone(def.note, pan);
      haptics.soft();
      const sel = game.selected;
      if (sel && sel !== id && bodies.get(sel)?.visible) {
        const other = bodies.get(sel)!;
        const mid = other.pos.clone().lerp(s.pos, 0.5);
        startFusion(sel, id, mid);
      } else {
        game.select(sel === id ? null : id);
      }
      return;
    }
    // Dropped near another world?
    let best: WorldId | null = null;
    let bestD = Infinity;
    for (const [other, info] of bodies) {
      if (other === id || !info.visible) continue;
      const d = info.pos.distanceTo(s.pos);
      const reach = (info.radius + def.radius) * 1.6 + 0.25;
      if (d < reach && d < bestD) {
        best = other;
        bestD = d;
      }
    }
    if (best) {
      const mid = bodies.get(best)!.pos.clone().lerp(s.pos, 0.5);
      startFusion(id, best, mid);
    } else {
      s.released = now();
      s.releasedFrom.copy(s.pos);
      audio.tone(def.note * 0.5, pan);
    }
  };

  return (
    <group ref={group}>
      <group ref={body}>
        <mesh geometry={sphere} material={mats.surface} />
        <mesh geometry={atmoSphere} material={mats.atmo} />
        {mats.ring && ringGeo && (
          <mesh geometry={ringGeo} material={mats.ring} rotation={[Math.PI / 2 - def.ring!.tilt, def.ring!.tilt * 0.6, 0]} />
        )}
        <mesh
          geometry={hitSphere}
          visible={false}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerOver={() => {
            state.current.hover = true;
            if (interactive()) document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            state.current.hover = false;
            if (!state.current.drag) document.body.style.cursor = "";
          }}
        />
      </group>
    </group>
  );
}

function startFusion(a: WorldId, b: WorldId, mid: THREE.Vector3) {
  const ev = useGame.getState().requestFusion(a, b, [mid.x, mid.y, mid.z]);
  if (!ev) {
    audio.tone(WORLDS[a].note, -0.3);
    audio.tone(WORLDS[b].note, 0.3);
    return;
  }
  if (ev.result) {
    const r = WORLDS[ev.result];
    window.setTimeout(() => haptics.bloom(), FUSION.converge * 1000);
    if (ev.isNew) audio.birth([WORLDS[a].note, WORLDS[b].note, r.note, r.note * 2], r.tier === "radiant");
    else {
      audio.tone(WORLDS[a].note, -0.4);
      window.setTimeout(() => audio.tone(r.note, 0), FUSION.converge * 1000);
    }
  }
}
