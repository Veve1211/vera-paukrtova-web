import { useMemo } from "react";
import { quality } from "../platform/quality";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { NOISE } from "./shaders/noise";
import { GALAXY_DIR, RIVER_FAR, RIVER_NEAR, RIVER_X_GLSL, riverW, riverX } from "./world";

// ---------- CPU noise for terrain heights (deterministic) ----------
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
function ridged(x: number, y: number) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < 6; i++) {
    const n = 1 - Math.abs(vnoise(x * f, y * f));
    s += a * n * n;
    f *= 2.05;
    a *= 0.5;
  }
  return s;
}

export function terrainHeight(x: number, z: number) {
  const dist = Math.abs(x - riverX(z));
  const w = riverW(z);
  const valley = THREE.MathUtils.smoothstep(dist, w * 0.55, w * 0.55 + 7 + Math.max(0, -z) * 0.06);
  const depth = Math.max(0, -z);
  const amp = 2.5 + Math.min(depth * 0.22, 34);
  const r = ridged(x * 0.028 + 3.1, z * 0.03);
  const peaks = Math.pow(r, 1.7) * amp * 1.6;
  const bank = vnoise(x * 0.3, z * 0.3) * 0.25;
  // Keep the sky above the river open towards the galaxy
  const corridor = 1 - 0.75 * Math.exp(-Math.pow(x - riverX(z), 2) / (90 + depth * 3));
  return -0.9 + bank * (0.3 + valley) + valley * (0.9 + peaks * corridor);
}

const terrainVertex = /* glsl */ `
varying vec3 vPosW;
varying vec3 vNormalW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const terrainFragment = /* glsl */ `
uniform vec3 uGalaxy;
uniform float uTime;
varying vec3 vPosW;
varying vec3 vNormalW;
${NOISE}
${RIVER_X_GLSL}
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  float dist = length(cameraPosition - vPosW);
  // rocky micro-relief: perturb the normal with layered noise
  vec3 bp = vPosW * 0.9;
  float detail = smoothstep(140.0, 10.0, dist);
  vec3 bump = vec3(fbm3lo(bp), fbm3lo(bp + 13.7), fbm3lo(bp + 29.1)) * 0.9 + vec3(noise3(bp * 4.0), noise3(bp * 4.0 + 7.0), noise3(bp * 4.0 + 3.0)) * 0.25;
  N = normalize(N + bump * detail * (1.0 - N.y * 0.6));
  // crystalline rock: faceted cells + strata
  vec2 cells = cells3(vPosW * vec3(0.35, 0.6, 0.35));
  float facet = hash13(floor(vPosW * vec3(0.35, 0.6, 0.35) + 0.5));
  float strata = fbm3lo(vec3(vPosW.x * 0.08, vPosW.y * 1.4, vPosW.z * 0.08));
  vec3 rock = mix(vec3(0.004, 0.004, 0.02), vec3(0.014, 0.012, 0.06), facet * 0.7 + strata * 0.3);

  // Back light from the galaxy & nebulae: rim highlights on ridges
  vec3 G = normalize(vec3(uGalaxy.x, uGalaxy.y * 0.4, uGalaxy.z));
  float back = max(dot(N, G), 0.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
  vec3 rimCol = mix(vec3(1.0, 0.25, 0.75), vec3(0.25, 0.5, 1.0), 0.5 + 0.5 * sin(vPosW.x * 0.05 + vPosW.z * 0.03));
  vec3 col = rock;
  col += rimCol * rim * back * 0.55 * smoothstep(0.98, 0.6, N.y);
  col += rimCol * pow(back, 8.0) * 0.12;
  // cool sky fill from above
  col += vec3(0.01, 0.012, 0.04) * max(N.y, 0.0);

  // glow of the river washing over the banks
  float rx = riverX(vPosW.z);
  float rd = abs(vPosW.x - rx) - riverW(vPosW.z) * 0.5;
  float riverGlow = exp(-max(rd, 0.0) * 0.8) * smoothstep(3.0, 0.0, vPosW.y) * smoothstep(-3.0, 0.5, rd);
  vec3 riverCol = mix(vec3(0.3, 0.75, 1.0), vec3(0.85, 0.35, 1.0), 0.5 + 0.5 * sin(vPosW.z * 0.07));
  col += riverCol * riverGlow * (0.35 + 0.65 * max(N.y, 0.0)) * 0.12;

  // crystal glints catching starlight
  vec3 gp = vPosW * 2.0;
  vec3 gf = fract(gp) - 0.5;
  float glint = step(0.993, hash13(floor(gp))) * exp(-dot(gf, gf) * 60.0) * (1.0 - N.y * 0.5);
  float tw = 0.5 + 0.5 * sin(uTime * 2.0 + hash13(floor(vPosW * 3.0)) * 40.0);
  col += vec3(0.8, 0.9, 1.0) * glint * tw * 1.6 * smoothstep(8.0, 22.0, dist) * smoothstep(110.0, 40.0, dist);

  // atmospheric perspective: fade into violet haze toward the horizon
  vec3 viewDir = -V;
  float toward = smoothstep(-0.2, 1.0, dot(normalize(vec3(viewDir.x, 0.0, viewDir.z)), normalize(vec3(uGalaxy.x, 0.0, uGalaxy.z))));
  vec3 haze = mix(vec3(0.006, 0.01, 0.05), vec3(0.06, 0.025, 0.16), toward);
  haze += vec3(0.16, 0.04, 0.2) * exp(-abs(viewDir.y) * 22.0) * toward;
  float fogAmt = 1.0 - exp(-dist * 0.008);
  fogAmt *= 0.85;
  col = mix(col, haze, fogAmt);
  gl_FragColor = vec4(col, 1.0);
}
`;

function Terrain() {
  const geometry = useMemo(() => {
    const W = 260;
    const D = RIVER_NEAR - RIVER_FAR + 30;
    const [segX, segZ] = quality.terrainSegments;
    const g = new THREE.PlaneGeometry(W, D, segX, segZ);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, (RIVER_NEAR + 14 + RIVER_FAR - 16) / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: terrainVertex,
        fragmentShader: terrainFragment,
        uniforms: { uGalaxy: { value: GALAXY_DIR.clone() }, uTime: { value: 0 } },
      }),
    [],
  );
  useFrame(({ clock }) => {
    material.uniforms.uTime!.value = clock.elapsedTime;
  });
  return <mesh geometry={geometry} material={material} />;
}

// ---------- The river of light ----------
const riverVertex = /* glsl */ `
attribute float aAlong;
attribute float aAcross;
varying float vAlong;
varying float vAcross;
varying vec3 vPosW;
void main() {
  vAlong = aAlong;
  vAcross = aAcross;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const riverFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uGalaxy;
varying float vAlong;
varying float vAcross;
varying vec3 vPosW;
${NOISE}
void main() {
  float z = vPosW.z;
  float across = vAcross; // -1..1
  float flow = uTime * 0.9;
  // currents streaming from the galaxy toward the viewer
  float c1 = fbm3(vec3(across * 3.0, (z - flow * 6.0) * 0.08, uTime * 0.05));
  float c2 = fbm3lo(vec3(across * 9.0 + 4.0, (z - flow * 9.0) * 0.25, 1.7));
  float streaks = smoothstep(-0.3, 0.55, c1 * 0.75 + c2 * 0.55);
  float filaments = pow(smoothstep(0.35, 0.0, abs(c2 - 0.1)), 3.0);
  float centre = exp(-across * across * 2.2);
  float edges = smoothstep(0.55, 1.0, abs(across));
  vec3 deep = vec3(0.008, 0.012, 0.07);
  vec3 cyan = vec3(0.25, 0.85, 1.0);
  vec3 white = vec3(0.92, 0.95, 1.0);
  vec3 pink = vec3(1.0, 0.3, 0.8);
  vec3 gold = vec3(1.0, 0.7, 0.35);
  vec3 col = deep;
  // body of the river: luminous blue water, brighter mid-stream
  col += vec3(0.04, 0.08, 0.32) * (0.35 + 0.65 * centre);
  // currents of light
  vec3 current = mix(vec3(0.35, 0.2, 1.0), mix(cyan, white, centre * centre), centre);
  col += current * pow(streaks, 3.0) * (0.2 + 0.8 * centre);
  col += mix(vec3(0.45, 0.3, 1.0), cyan, centre) * filaments * 0.3;
  // magenta and violet shimmer along the banks
  col += mix(pink, vec3(0.55, 0.2, 1.0), 0.5 + 0.5 * sin(z * 0.05 + across * 2.0)) * smoothstep(0.3, 0.95, abs(across)) * (0.12 + 0.5 * streaks * streaks);
  // reflection of the galaxy core: a glowing column down the river
  float far = smoothstep(10.0, -200.0, z);
  col += vec3(0.9, 0.7, 1.0) * centre * far * 0.35;
  // glitter: sparkles drifting with the current
  vec2 g = vec2(across * 60.0, (z - flow * 7.0) * 5.0);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash12(id);
  float sp = step(0.86, h) * exp(-dot(f, f) * 26.0) * (0.5 + 0.5 * sin(uTime * 3.0 + h * 50.0));
  vec3 spc = hash12(id + 2.0) < 0.5 ? gold : hash12(id + 5.0) < 0.5 ? white : pink;
  col += spc * sp * 3.0;
  // brighter toward the horizon (fresnel on the water)
  vec3 V = normalize(cameraPosition - vPosW);
  float fres = pow(1.0 - max(V.y, 0.0), 4.0);
  col *= 0.7 + fres * 0.6;
  float alpha = smoothstep(1.0, 0.82, abs(across));
  gl_FragColor = vec4(col, alpha);
}
`;

function River() {
  const geometry = useMemo(() => {
    const segZ = 520, segX = 24;
    const positions: number[] = [], along: number[] = [], across: number[] = [], index: number[] = [];
    for (let j = 0; j <= segZ; j++) {
      const t = j / segZ;
      // denser sampling near the camera
      const z = THREE.MathUtils.lerp(RIVER_NEAR, RIVER_FAR, Math.pow(t, 1.6));
      const cx = riverX(z), w = riverW(z);
      for (let i = 0; i <= segX; i++) {
        const a = (i / segX) * 2 - 1;
        positions.push(cx + a * w * 0.5, 0.02, z);
        along.push(t);
        across.push(a);
      }
    }
    for (let j = 0; j < segZ; j++)
      for (let i = 0; i < segX; i++) {
        const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1));
    g.setAttribute("aAcross", new THREE.Float32BufferAttribute(across, 1));
    g.setIndex(index);
    return g;
  }, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: riverVertex,
        fragmentShader: riverFragment,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uGalaxy: { value: GALAXY_DIR.clone() } },
      }),
    [],
  );
  useFrame(({ clock }) => {
    material.uniforms.uTime!.value = clock.elapsedTime;
  });
  return <mesh geometry={geometry} material={material} renderOrder={1} />;
}

// ---------- Particles: river motes, valley lights, floating dust ----------
const motesVertex = /* glsl */ `
uniform float uTime;
uniform float uPixel;
attribute vec4 aData; // t, across, speed, seed
varying vec3 vColor;
varying float vAlpha;
${RIVER_X_GLSL}
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float t = fract(aData.x + uTime * aData.z * 0.004);
  float z = mix(${RIVER_FAR.toFixed(1)}, ${RIVER_NEAR.toFixed(1)}, pow(t, 0.6));
  float x = riverX(z) + aData.y * riverW(z) * 0.5;
  float y = 0.05 + h1(aData.w) * 0.35 + sin(uTime * 0.8 + aData.w * 10.0) * 0.05;
  vec4 mv = viewMatrix * vec4(x, y, z, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = (0.6 + h1(aData.w + 1.0) * 1.8) * (1.0 - abs(aData.y) * 0.3);
  gl_PointSize = min(size * uPixel / -mv.z * 6.0, 7.0 * uPixel / 50.0);
  float k = h1(aData.w + 2.0);
  vColor = k < 0.45 ? vec3(0.6, 0.95, 1.0) : k < 0.75 ? vec3(1.0, 0.75, 0.4) : k < 0.92 ? vec3(1.0, 0.45, 0.85) : vec3(1.0);
  vColor *= 1.6;
  vAlpha = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.82, t) * smoothstep(-1.5, -12.0, mv.z) * (0.55 + 0.45 * sin(uTime * 2.5 + aData.w * 30.0));
}
`;
const softPointFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  float a = exp(-d * 4.0) + exp(-d * 18.0) * 0.8;
  gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
}
`;

function RiverMotes({ count }: { count: number }) {
  const { geometry, material } = useMemo(() => {
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4] = Math.random();
      const a = (Math.random() * 2 - 1);
      data[i * 4 + 1] = Math.sign(a) * Math.pow(Math.abs(a), 0.8);
      data[i * 4 + 2] = 0.6 + Math.random() * 1.2;
      data[i * 4 + 3] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("aData", new THREE.BufferAttribute(data, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -100), 400);
    const m = new THREE.ShaderMaterial({
      vertexShader: motesVertex,
      fragmentShader: softPointFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 } },
    });
    return { geometry: g, material: m };
  }, [count]);
  useFrame(({ clock, size, viewport }) => {
    material.uniforms.uTime!.value = clock.elapsedTime;
    material.uniforms.uPixel!.value = size.height * viewport.dpr * 0.06;
  });
  return <points geometry={geometry} material={material} renderOrder={2} />;
}

const staticPointVertex = /* glsl */ `
uniform float uTime;
uniform float uPixel;
attribute vec3 aColor;
attribute vec2 aSizeSeed;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.3 + aSizeSeed.y) * 0.15 * step(1.0, p.y);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSizeSeed.x * uPixel / -mv.z * 6.0, 9.0 * uPixel / 50.0);
  vColor = aColor;
  vAlpha = (0.55 + 0.45 * sin(uTime * (0.8 + fract(aSizeSeed.y) * 1.5) + aSizeSeed.y * 7.0)) * smoothstep(-2.0, -10.0, mv.z);
}
`;

function ValleyLights() {
  const { geometry, material } = useMemo(() => {
    const n = 1100;
    const pos: number[] = [], col: number[] = [], ss: number[] = [];
    const palette = [
      [2.6, 1.3, 0.5],
      [0.6, 1.8, 2.6],
      [2.4, 0.7, 1.9],
      [2.4, 2.2, 1.9],
    ];
    for (let i = 0; i < n; i++) {
      const z = THREE.MathUtils.lerp(14, -180, Math.pow(Math.random(), 1.3));
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = riverW(z) * 0.5 + 0.3 + Math.pow(Math.random(), 2) * 18;
      const x = riverX(z) + side * off;
      const y = terrainHeight(x, z) + 0.12;
      pos.push(x, y, z);
      const c = palette[Math.random() < 0.45 ? 0 : Math.floor(Math.random() * 4)]!;
      col.push(c[0]!, c[1]!, c[2]!);
      ss.push(0.4 + Math.random() * 1.4, Math.random() * 100);
    }
    // a few lights floating in the air like fireflies of light
    for (let i = 0; i < 90; i++) {
      const z = THREE.MathUtils.lerp(12, -40, Math.random());
      const x = riverX(z) + (Math.random() * 2 - 1) * 16;
      pos.push(x, 1.2 + Math.random() * 9, z);
      const c = palette[Math.floor(Math.random() * 4)]!;
      col.push(c[0]! * 0.8, c[1]! * 0.8, c[2]! * 0.8);
      ss.push(0.25 + Math.random() * 0.6, Math.random() * 100);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("aSizeSeed", new THREE.Float32BufferAttribute(ss, 2));
    const m = new THREE.ShaderMaterial({
      vertexShader: staticPointVertex,
      fragmentShader: softPointFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 } },
    });
    return { geometry: g, material: m };
  }, []);
  useFrame(({ clock, size, viewport }) => {
    material.uniforms.uTime!.value = clock.elapsedTime;
    material.uniforms.uPixel!.value = size.height * viewport.dpr * 0.06;
  });
  return <points geometry={geometry} material={material} renderOrder={2} />;
}

export function Landscape() {
  return (
    <group>
      <Terrain />
      <River />
      <RiverMotes count={quality.riverMotes} />
      <ValleyLights />
    </group>
  );
}
