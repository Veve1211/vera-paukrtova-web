import * as THREE from "three";
import { NOISE } from "./noise";
import type { WorldDef } from "../../game/worlds";

const vertex = /* glsl */ `
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vObj = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform float uKind;
uniform float uSeed;
uniform vec3 uC0, uC1, uC2, uC3;
uniform vec3 uAtmo;
uniform vec3 uNight;
uniform vec3 uLightPos;
uniform vec3 uRimColor;
uniform float uGlow;    // extra emissive (selection / birth)
uniform float uSpin;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;

${NOISE}

vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0);
  if (t < 0.33) return mix(uC0, uC1, t / 0.33);
  if (t < 0.66) return mix(uC1, uC2, (t - 0.33) / 0.33);
  return mix(uC2, uC3, (t - 0.66) / 0.34);
}

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }

void main() {
  vec3 p = rotY(uTime * uSpin) * vObj;
  vec3 sp = p * 2.2 + uSeed;
  vec3 albedo; float spec = 0.0; float emissive = 0.0; vec3 emissiveCol = uNight;
  float clouds = 0.0;

  if (uKind < 0.5) {
    // Banded gas giant with turbulent storms
    float warp = fbm3(sp * 1.3 + vec3(0.0, 0.0, uTime * 0.02));
    float lat = p.y * 5.5 + warp * 1.6 + fbm3lo(vec3(p.y * 12.0, sp.x, sp.z) ) * 0.25;
    float bands = 0.5 + 0.5 * sin(lat * 2.4) * 0.7 + 0.3 * sin(lat * 6.3 + 1.3);
    float storm = smoothstep(0.32, 0.0, length(p - normalize(vec3(0.6, -0.25, 0.75))) ) ;
    float swirl = fbm3(sp * 3.0 + storm * 4.0);
    albedo = ramp(bands * 0.8 + swirl * 0.25 + 0.1);
    albedo = mix(albedo, uC3 * 1.1, storm * 0.6 * (0.6 + 0.4 * swirl));
    emissive = 0.08 * smoothstep(0.55, 1.0, bands);
  } else if (uKind < 1.5) {
    // Ocean world: luminous coasts, continents, clouds
    float h = fbm3(sp * 1.1) + 0.35 * ridged3(sp * 2.4) - 0.2;
    float land = smoothstep(0.02, 0.06, h);
    float depth = clamp(-h * 2.2, 0.0, 1.0);
    vec3 ocean = mix(uC2 * 0.75, uC0, pow(depth, 0.6));
    vec3 ground = mix(uC1, uC3 * 0.85, smoothstep(0.1, 0.45, h));
    albedo = mix(ocean, ground, land);
    spec = (1.0 - land) * 0.9;
    float coast = smoothstep(0.06, 0.0, abs(h - 0.035));
    emissive = coast * 0.9;
    emissiveCol = uNight;
    clouds = smoothstep(0.08, 0.55, fbm3(p * 3.4 + vec3(uTime * 0.015, 0.0, uSeed)) + 0.1);
  } else if (uKind < 2.5) {
    // Crystal world: faceted surface, veins of living light
    vec2 c = cells3(sp * 2.6);
    float edge = c.y - c.x;
    float facet = hash13(floor(sp * 2.6 + 0.5));
    float macro = fbm3(sp * 0.9);
    albedo = ramp(0.25 + facet * 0.45 + macro * 0.35);
    spec = 0.8;
    float vein = smoothstep(0.09, 0.0, edge);
    float pulse = 0.65 + 0.35 * sin(uTime * 0.9 + macro * 8.0);
    emissive = vein * pulse * 1.6;
    emissiveCol = mix(uNight, uC3, 0.35);
  } else {
    // Newborn star: granulated plasma
    float g = fbm3(sp * 2.2 + vec3(uTime * 0.12, -uTime * 0.08, 0.0));
    float cellsP = cells3(sp * 5.0 + uTime * 0.05).x;
    float heat = 0.55 + g * 0.6 - cellsP * 0.25;
    albedo = ramp(heat);
    emissive = 1.0;
    emissiveCol = ramp(heat + 0.25) * 3.2;
  }

  vec3 N = normalize(vNormalW);
  vec3 L = normalize(uLightPos - vPosW);
  vec3 V = normalize(cameraPosition - vPosW);
  float ndl = dot(N, L);
  float diff = smoothstep(-0.15, 1.0, ndl);
  float wrap = smoothstep(-0.35, 0.25, ndl);
  vec3 H = normalize(L + V);
  float sp1 = pow(max(dot(N, H), 0.0), 60.0) * spec;

  // Clouds: lit white veil, soft shadows on surface
  albedo = mix(albedo, albedo * 0.7, clouds * 0.4);
  vec3 lit = albedo * (diff * vec3(1.15, 1.05, 0.95) + 0.035) + sp1 * vec3(1.0, 0.92, 0.8) * 1.4;
  lit = mix(lit, vec3(1.0, 0.98, 0.95) * (diff * 1.05 + 0.02), clouds * 0.75);

  // Terminator: warm scattering band
  float term = smoothstep(0.25, 0.0, abs(ndl - 0.02));
  lit += uAtmo * term * 0.18;

  // Night-side glow (bioluminescence / veins)
  float night = 1.0 - wrap;
  if (uKind > 2.5) {
    lit = emissiveCol;
  } else {
    lit += emissiveCol * emissive * (0.25 + night * 0.95);
  }

  // Atmospheric rim (lit side) + cosmic backlight from the galaxy
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  lit += uAtmo * fres * (0.25 + wrap * 1.4);
  lit += uRimColor * pow(1.0 - max(dot(N, V), 0.0), 5.0) * 0.6;

  lit += uAtmo * uGlow * (0.35 + fres);
  gl_FragColor = vec4(lit, 1.0);
}
`;

const atmoVertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const atmoFragment = /* glsl */ `
uniform vec3 uAtmo;
uniform vec3 uLightPos;
uniform float uStrength;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  // Rendered on the back faces of a slightly larger shell: brightest just
  // outside the planet's limb, fading to nothing at the shell's edge.
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  vec3 L = normalize(uLightPos - vPosW);
  float x = clamp(-dot(N, V), 0.0, 1.0);
  float glow = pow(smoothstep(0.0, 0.56, x), 2.2);
  float side = 0.22 + 0.78 * smoothstep(-0.55, 0.65, dot(N, L));
  gl_FragColor = vec4(uAtmo * glow * side * uStrength, 1.0);
}
`;

const ringVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vPosW;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const ringFragment = /* glsl */ `
uniform vec3 uInner;
uniform vec3 uOuter;
uniform vec3 uLightPos;
uniform vec3 uCenter;
uniform float uPlanetR;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vPosW;
${NOISE}
void main() {
  // vUv.x runs 0 (inner) → 1 (outer) because of the custom ring UVs
  float r = vUv.x;
  float bands = 0.55 + 0.45 * sin(r * 70.0 + uSeed) * sin(r * 23.0 + uSeed * 2.0);
  float fine = noise3(vec3(r * 240.0, uSeed, 0.0)) * 0.5 + 0.5;
  float gaps = smoothstep(0.0, 0.03, abs(r - 0.62)) * smoothstep(0.0, 0.015, abs(r - 0.33));
  float fade = smoothstep(0.0, 0.12, r) * smoothstep(1.0, 0.75, r);
  float a = bands * (0.55 + 0.45 * fine) * gaps * fade;
  vec3 col = mix(uInner, uOuter, smoothstep(0.1, 1.0, r));
  // Planet shadow on the ring
  vec3 L = normalize(uLightPos - uCenter);
  vec3 toP = vPosW - uCenter;
  float along = dot(toP, -L);
  float perp = length(toP + L * along);
  float shadow = along > 0.0 ? smoothstep(uPlanetR * 0.92, uPlanetR * 1.05, perp) : 1.0;
  col *= 0.35 + 0.95 * shadow;
  gl_FragColor = vec4(col * 1.25, a * 0.85);
}
`;

const c = (hex: string) => new THREE.Color(hex);

export function makePlanetMaterial(def: WorldDef) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uKind: { value: def.kind },
      uSeed: { value: def.seed },
      uC0: { value: c(def.palette[0]) },
      uC1: { value: c(def.palette[1]) },
      uC2: { value: c(def.palette[2]) },
      uC3: { value: c(def.palette[3]) },
      uAtmo: { value: c(def.atmosphere) },
      uNight: { value: c(def.nightGlow) },
      uLightPos: { value: new THREE.Vector3() },
      uRimColor: { value: c("#6b5cff") },
      uGlow: { value: 0 },
      uSpin: { value: def.kind === 3 ? 0.08 : 0.05 },
    },
  });
}

export function makeAtmosphereMaterial(def: WorldDef) {
  return new THREE.ShaderMaterial({
    vertexShader: atmoVertex,
    fragmentShader: atmoFragment,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uAtmo: { value: c(def.atmosphere) },
      uLightPos: { value: new THREE.Vector3() },
      uStrength: { value: def.kind === 3 ? 3.2 : 1.6 },
    },
  });
}

export function makeRingMaterial(def: WorldDef) {
  return new THREE.ShaderMaterial({
    vertexShader: ringVertex,
    fragmentShader: ringFragment,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uInner: { value: c(def.ring?.inner ?? "#ffffff") },
      uOuter: { value: c(def.ring?.outer ?? "#ffffff") },
      uLightPos: { value: new THREE.Vector3() },
      uCenter: { value: new THREE.Vector3() },
      uPlanetR: { value: def.radius },
      uSeed: { value: def.seed },
    },
  });
}

/** Ring geometry whose uv.x encodes radial distance (0 inner → 1 outer). */
export function makeRingGeometry(inner: number, outer: number) {
  const g = new THREE.RingGeometry(inner, outer, 160, 1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0);
  }
  return g;
}
