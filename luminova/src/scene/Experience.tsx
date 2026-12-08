import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, KernelSize, ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { useGame } from "../state/store";
import { quality } from "../platform/quality";
import { Sky } from "./Sky";
import { Landscape } from "./Landscape";
import { DistantWorlds } from "./Decor";
import { FirstLight } from "./FirstLight";
import { Planet } from "./Planet";
import { Birth } from "./Birth";
import { CameraRig } from "./CameraRig";
import { Portraits } from "./Portraits";
import { Meteors } from "./Meteors";

function Worlds() {
  const discovered = useGame((s) => s.discovered);
  return (
    <>
      {discovered.map((id) => (
        <Planet key={id} id={id} />
      ))}
    </>
  );
}

export function Experience({ onReady }: { onReady: () => void }) {
  return (
    <Canvas
      className="stage"
      dpr={quality.dpr}
      gl={{
        antialias: false,
        powerPreference: "high-performance",
        toneMapping: THREE.NoToneMapping,
        stencil: false,
      }}
      camera={{ fov: 48, near: 0.1, far: 3000, position: [0, 1.25, 15.5] }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(onReady))}
      onPointerMissed={() => useGame.getState().select(null)}
    >
      <Suspense fallback={null}>
        <Sky />
        <Landscape />
        <DistantWorlds />
        <Meteors />
        <FirstLight />
        <Worlds />
        <Birth />
        <CameraRig />
        <Portraits />
        <EffectComposer multisampling={quality.multisampling} enableNormalPass={false}>
          <Bloom
            mipmapBlur={quality.bloomMipmap}
            intensity={0.95}
            luminanceThreshold={0.78}
            luminanceSmoothing={0.35}
            radius={0.78}
            kernelSize={KernelSize.LARGE}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.22} darkness={0.72} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.1} />
        </EffectComposer>
      </Suspense>
    </Canvas>
  );
}
