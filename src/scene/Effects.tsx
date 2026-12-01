import { EffectComposer, Bloom, Vignette, Noise, ToneMapping } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";

/**
 * Post-processing (spec §9): bloom only on things brighter than white, which in this scene means
 * the emissive bits (RGB strips, the lamp bulb, the fairy lights), plus a vignette and faint grain.
 * Turned off on phones and when the GPU is struggling (see Experience).
 *
 * Rendering into the composer skips three's own tone mapping (it only applies on the screen
 * framebuffer), so ACES runs here, after bloom and before the grain, which can't take HDR input.
 */
export function Effects() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1.3} luminanceSmoothing={0.3} intensity={0.85} radius={0.65} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.32} darkness={0.5} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.25} />
    </EffectComposer>
  );
}
