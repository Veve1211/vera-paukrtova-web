import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { NOISE } from "./shaders/noise";
import { GALAXY_DIR } from "./world";
import { quality } from "../platform/quality";

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragment = /* glsl */ `
uniform vec3 uGalaxy;
varying vec3 vDir;
${NOISE}

vec3 starLayer(vec3 d, float scale, float threshold, float sharp) {
  vec3 p = d * scale;
  vec3 id = floor(p);
  vec3 f = fract(p);
  vec3 h = hash33(id);
  vec3 c = h * 0.8 + 0.1;
  float dist = length(f - c);
  float on = step(threshold, hash13(id + 7.7));
  float glow = exp(-dist * dist * sharp) ;
  float temp = hash13(id + 3.1);
  vec3 col = mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.86, 0.66), temp);
  col = mix(col, vec3(1.0, 0.7, 0.95), step(0.9, temp));
  return col * glow * on * (0.6 + 1.6 * h.z);
}

void main() {
  vec3 d = normalize(vDir);

  // ---- base gradient: deep navy zenith, violet towards the horizon
  float elev = d.y;
  vec3 col = mix(vec3(0.012, 0.022, 0.13), vec3(0.004, 0.006, 0.04), smoothstep(0.05, 0.85, elev));
  float toward = smoothstep(-0.2, 1.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uGalaxy.x, 0.0, uGalaxy.z))));
  col += vec3(0.06, 0.02, 0.16) * exp(-abs(elev) * 4.0) * (0.35 + 0.65 * toward);
  col += vec3(0.35, 0.06, 0.24) * exp(-abs(elev - 0.02) * 16.0) * toward * 0.3;

  // ---- nebulae: domain-warped clouds in magenta, violet and turquoise
  vec3 q = d * 2.3;
  vec3 w = vec3(fbm3(q + 1.7), fbm3(q + 9.2), fbm3(q + 4.4));
  float n = fbm3(q * 1.4 + w * 1.6);
  float n2 = fbm3(q * 3.1 - w * 1.2 + 5.0);
  float band = exp(-pow(dot(d, normalize(vec3(-0.75, 0.42, -0.5))) * 2.1, 2.0));
  float nearGal = exp(-pow(acos(clamp(dot(d, uGalaxy), -1.0, 1.0)) * 1.25, 2.0));
  float mask = clamp(band * 0.8 + nearGal * 1.1, 0.0, 1.4) * smoothstep(-0.05, 0.12, elev);
  float dens = smoothstep(-0.15, 0.55, n) * mask;
  vec3 magenta = vec3(1.0, 0.08, 0.5);
  vec3 violet = vec3(0.3, 0.1, 1.0);
  vec3 cyan = vec3(0.05, 0.6, 1.0);
  vec3 neb = mix(violet, magenta, smoothstep(-0.2, 0.5, w.x));
  neb = mix(neb, cyan, smoothstep(0.15, 0.6, w.y) * 0.75);
  col += neb * dens * dens * 0.4;
  col += neb * pow(max(n2, 0.0), 2.0) * mask * 0.8;
  col += vec3(0.04, 0.06, 0.35) * smoothstep(-0.3, 0.4, n) * 0.25 * smoothstep(-0.05, 0.2, elev);
  // dark dust lanes
  col *= 1.0 - smoothstep(0.1, 0.6, fbm3(q * 2.2 + 30.0)) * 0.55 * mask;

  // ---- spiral galaxy
  vec3 G = normalize(uGalaxy);
  vec3 R = normalize(cross(G, vec3(0.0, 1.0, 0.0)));
  vec3 U = cross(R, G);
  float facing = dot(d, G);
  if (facing > 0.0) {
    vec2 uv = vec2(dot(d, R), dot(d, U)) / facing;
    float ang = -0.42;
    uv = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * uv;
    uv.y /= 0.46;
    float r = length(uv) + 1e-4;
    float th = atan(uv.y, uv.x);
    float spiral = th + log(r) * 2.6;
    float arms = pow(0.5 + 0.5 * cos(2.0 * spiral), 2.2);
    float turb = fbm3(vec3(uv * 7.0, 1.3));
    float arms2 = pow(0.5 + 0.5 * cos(2.0 * spiral + 1.2 + turb * 1.5), 6.0);
    float disk = exp(-r * 4.5);
    float bulge = exp(-r * r * 110.0);
    float core = exp(-r * r * 900.0);
    vec3 inner = vec3(0.45, 0.95, 1.0);
    vec3 mid = mix(vec3(1.0, 0.25, 0.65), vec3(1.0, 0.5, 0.25), 0.5 + 0.5 * sin(th * 2.0 + r * 9.0));
    vec3 outer = vec3(0.25, 0.3, 1.0);
    vec3 gcol = mix(inner, mid, smoothstep(0.03, 0.16, r));
    gcol = mix(gcol, outer, smoothstep(0.22, 0.55, r));
    float structure = (arms * 0.85 + arms2 * 0.6) * (0.55 + 0.6 * turb);
    col += gcol * structure * structure * disk * 1.5;
    col += vec3(0.5, 0.85, 1.0) * bulge * 0.55;
    col += vec3(0.85, 1.0, 1.0) * core * 4.0;
    // star clusters strewn along the arms
    vec2 cid = floor(uv * 90.0);
    float cl = step(0.93, hash12(cid)) * arms * disk;
    vec2 cf = fract(uv * 90.0) - 0.5;
    col += mix(vec3(0.6, 0.85, 1.0), vec3(1.0, 0.8, 0.9), hash12(cid + 3.0)) * exp(-dot(cf, cf) * 40.0) * cl * 3.0;
    // dust lane across the disk
    col *= 1.0 - 0.45 * smoothstep(0.0, 0.6, arms2) * smoothstep(0.03, 0.15, r) * disk * smoothstep(0.2, 0.6, turb + 0.4);
  }

  // ---- stars
  float skyMask = smoothstep(-0.04, 0.06, elev);
  col += starLayer(d, 160.0, 0.86, 120.0) * 0.9 * skyMask;
  col += starLayer(d, 420.0, 0.7, 260.0) * 0.55 * skyMask;
  col += starLayer(d, 60.0, 0.975, 70.0) * 2.4 * skyMask;
  // denser stars inside nebulae
  col += starLayer(d, 700.0, 0.55, 400.0) * 0.6 * mask * skyMask;

  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * The sky is expensive (domain-warped noise per pixel), so it is rendered once
 * into an HDR cubemap and used as the scene background.
 */
export function Sky() {
  const { gl, scene } = useThree();
  const size = useMemo(() => Math.min(gl.capabilities.maxCubemapSize, quality.skySize), [gl]);

  useEffect(() => {
    const target = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const skyScene = new THREE.Scene();
    const mat = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uGalaxy: { value: GALAXY_DIR.clone() } },
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat);
    skyScene.add(mesh);
    const cam = new THREE.CubeCamera(0.1, 100, target);
    cam.update(gl, skyScene);
    const previous = scene.background;
    scene.background = target.texture;
    scene.backgroundIntensity = 1;
    mesh.geometry.dispose();
    mat.dispose();
    return () => {
      scene.background = previous;
      target.dispose();
    };
  }, [gl, scene, size]);

  return null;
}
