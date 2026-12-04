import * as THREE from 'three';

let sharedToonGradient: THREE.DataTexture | null = null;

/**
 * Shared 3-band crisp Cel-Shading gradient map for MeshToonMaterial.
 * Gives authentic Japanese anime 3-step lighting (shadow / midtone / highlight).
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (sharedToonGradient) return sharedToonGradient;
  const data = new Uint8Array([
    118, 118, 118, 255, // Crisp anime shadow band
    202, 202, 202, 255, // Clean midtone band
    255, 255, 255, 255, // Luminous highlight band
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGradient = tex;
  return tex;
}

/**
 * Attaches a subtle Fresnel rim highlight via onBeforeCompile.
 * Separates dark hair, black gothic dresses, Batman's cowl & shadow coats from dark scenes.
 */
export function applyFresnelRim<T extends THREE.MeshToonMaterial | THREE.MeshStandardMaterial>(
  material: T,
  rimColorHex: string,
  rimStrength = 0.24,
  rimPower = 2.6
): T {
  const rimCol = new THREE.Color(rimColorHex);
  const key = `fresnel_rim_${rimColorHex}_${rimStrength.toFixed(2)}_${rimPower.toFixed(1)}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uRimPower = { value: rimPower };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 rimN = normalize(normal);
        vec3 rimV = normalize(vViewPosition);
        float rimAmt = pow(clamp(1.0 - max(dot(rimN, rimV), 0.0), 0.0, 1.0), uRimPower);
        gl_FragColor.rgb += uRimColor * rimAmt * uRimStrength;
        #include <dithering_fragment>
        `
      );
  };
  return material;
}

export interface AnimeToonMatOpts {
  color?: string;
  map?: THREE.Texture | null;
  emissive?: string;
  emissiveIntensity?: number;
  side?: THREE.Side;
  rimColor?: string;
  rimStrength?: number;
  transparent?: boolean;
  opacity?: number;
}

export function createAnimeToonMat(opts: AnimeToonMatOpts): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color: opts.color ?? '#ffffff',
    map: opts.map ?? undefined,
    gradientMap: getToonGradientMap(),
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  return applyFresnelRim(mat, opts.rimColor ?? '#fff1f2', opts.rimStrength ?? 0.22, 2.5);
}

export interface HeroicPbrMatOpts {
  color?: string;
  map?: THREE.Texture | null;
  roughness?: number;
  metalness?: number;
  flatShading?: boolean;
  emissive?: string;
  emissiveIntensity?: number;
  side?: THREE.Side;
  rimColor?: string;
  rimStrength?: number;
}

export function createHeroicPbrMat(opts: HeroicPbrMatOpts): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color ?? '#ffffff',
    map: opts.map ?? undefined,
    roughness: opts.roughness ?? 0.56,
    metalness: opts.metalness ?? 0.14,
    flatShading: opts.flatShading ?? false,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
  });
  return applyFresnelRim(mat, opts.rimColor ?? '#bae6fd', opts.rimStrength ?? 0.3, 2.7);
}

export function createInkOutlineMat(color = '#140c18'): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
}
