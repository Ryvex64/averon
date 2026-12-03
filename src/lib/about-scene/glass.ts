import * as THREE from 'three';

/**
 * The cube's glass: three's physical transmission (real refraction of what's inside and behind it,
 * with dispersion and a faint blue absorption) and reflections of the scene's environment map.
 *
 * Two adjustments for this scene's see-through canvas:
 *
 * 1. three clears its transmission buffer (the picture the glass refracts) to white at half alpha,
 *    premultiplied (0.5, 0.5, 0.5, 0.5), when the canvas is transparent, which would turn empty
 *    glass milky. Everything drawn into that buffer here is either opaque or blended "over" (see
 *    `behindGlass` in materials.ts), so a pixel there is `drawn + (1 - coverage) * 0.5` with alpha
 *    `(1 + coverage) / 2`. The sampler undoes that, recovering what was drawn and how much of the
 *    pixel it covers, and makes the scene's display-space colours linear for the lighting.
 * 2. Reflections count as coverage, so they still show where nothing is behind the glass, and the
 *    output stays valid premultiplied alpha.
 */

const SAMPLE = 'return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );';

const RECOVER = /* glsl */ `vec4 s = textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
		float cover = clamp( 2.0 * s.a - 1.0, 0.0, 1.0 );
		vec3 drawn = max( s.rgb - ( 1.0 - s.a ), vec3( 0.0 ) );
		vec3 straight = drawn / max( cover, 0.0001 );
		return vec4( sRGBTransferEOTF( vec4( straight, 1.0 ) ).rgb * cover, cover );`;

const COVERAGE = /* glsl */ `#include <dithering_fragment>
	gl_FragColor.a = max( gl_FragColor.a, min( max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) ), 1.0 ) );`;

/** The glass's tint once it's fully formed (it starts clear, for the entrance). */
export const GLASS_TINT = new THREE.Color('#f5f7ff');

export function createGlassMaterial(): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0,
    roughness: 0.035,
    transmission: 1,
    thickness: 0,
    ior: 1.45,
    dispersion: 0.45,
    attenuationColor: new THREE.Color('#c4d1ff'),
    attenuationDistance: 5,
    specularIntensity: 1,
    // a faint thin-film sheen at grazing angles, in the scene's cyans and violets
    iridescence: 0.35,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [250, 520],
    envMapIntensity: 0,
    // the refracted picture is already in display colours: tone mapping would shift them
    toneMapped: false,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    const chunk = THREE.ShaderChunk.transmission_pars_fragment;
    if (!chunk.includes(SAMPLE) || !shader.fragmentShader.includes('#include <transmission_pars_fragment>')) {
      console.warn('About scene: three’s transmission shader has changed; the glass may look milky');
      return;
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <transmission_pars_fragment>', chunk.replace(SAMPLE, RECOVER))
      .replace('#include <dithering_fragment>', COVERAGE);
  };
  material.customProgramCacheKey = () => 'about-scene-glass';
  return material;
}
