import * as THREE from 'three';

let sharedGradientMap: THREE.DataTexture | null = null;

/**
 * 4-band stepped cel-shading gradient map for luminous anime light/shadow separation.
 */
export function getAnimeGradientMap(): THREE.DataTexture {
  if (sharedGradientMap) return sharedGradientMap;
  const bands = new Uint8Array([
    138, 138, 138, 255, // Luminous warm anime shadow
    192, 192, 192, 255, // Soft mid-tone
    240, 240, 240, 255, // Crisp lit base
    255, 255, 255, 255, // Specular rim band
  ]);
  const tex = new THREE.DataTexture(bands, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedGradientMap = tex;
  return tex;
}

const outlineMatCache = new Map<string, THREE.MeshBasicMaterial>();

export function getInkOutlineMaterial(color = '#24171c'): THREE.MeshBasicMaterial {
  const hit = outlineMatCache.get(color);
  if (hit) return hit;
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  outlineMatCache.set(color, mat);
  return mat;
}

/**
 * Creates a cel-shaded Three.js MeshToonMaterial enhanced with GPU Fresnel Anime Rim-Light!
 * Gives characters and props that signature backlit anime cinema edge glow.
 */
export function createToonMaterial(
  color: string | number,
  opts: {
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    rimColor?: string;
    rimIntensity?: number;
    side?: THREE.Side;
  } = {}
): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getAnimeGradientMap(),
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });

  const rimIntensity = opts.rimIntensity ?? 0.34;
  if (rimIntensity > 0.01) {
    const rimCol = new THREE.Color(opts.rimColor || '#ffe8cf');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimCol };
      shader.uniforms.uRimPower = { value: 2.8 };
      shader.uniforms.uRimIntensity = { value: rimIntensity };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uRimColor;
          uniform float uRimPower;
          uniform float uRimIntensity;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float rimDot = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0);
          float rimBand = smoothstep(0.45, 0.92, pow(rimDot, uRimPower));
          gl_FragColor.rgb += uRimColor * rimBand * uRimIntensity;
          #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => `anime-rim-${rimIntensity.toFixed(2)}`;
  }

  return mat;
}

/**
 * Creates a cel-shaded Three.js mesh paired with a crisp inverted-hull anime ink outline!
 */
export function createAnimeMesh(
  geometry: THREE.BufferGeometry,
  color: string | number,
  opts: {
    outlineScale?: number;
    outlineColor?: string;
    emissive?: string;
    emissiveIntensity?: number;
    rimColor?: string;
    rimIntensity?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    side?: THREE.Side;
  } = {}
): THREE.Group {
  const group = new THREE.Group();
  const main = new THREE.Mesh(
    geometry,
    createToonMaterial(color, {
      emissive: opts.emissive,
      emissiveIntensity: opts.emissiveIntensity,
      rimColor: opts.rimColor,
      rimIntensity: opts.rimIntensity,
      side: opts.side,
    })
  );
  main.castShadow = opts.castShadow ?? true;
  main.receiveShadow = opts.receiveShadow ?? true;
  group.add(main);

  const oScale = opts.outlineScale ?? 1.05;
  if (oScale > 1.0) {
    const outline = new THREE.Mesh(geometry, getInkOutlineMaterial(opts.outlineColor || '#25171c'));
    outline.scale.setScalar(oScale);
    group.add(outline);
  }
  return group;
}

/**
 * Helper for sculpted smooth anime silhouettes (tapered waists, flowing robes, sleeves, hats).
 */
export function createSculptedLathe(
  profile: Array<[number, number]>,
  segments = 20
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Helper for smooth curved anime hair strands, scarves, ribbons, and tails via CatmullRom spline tubes.
 */
export function createCurvedStrand(
  points: Array<[number, number, number]>,
  radius = 0.045,
  tubularSegments = 16
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 8, false);
}
