import * as THREE from 'three';

let sharedGradientMap: THREE.DataTexture | null = null;

/**
 * 4-band stepped cel-shading gradient map for authentic anime light/shadow separation.
 */
export function getAnimeGradientMap(): THREE.DataTexture {
  if (sharedGradientMap) return sharedGradientMap;
  const bands = new Uint8Array([
    134, 134, 134, 255, // Luminous warm anime shadow
    188, 188, 188, 255, // Soft mid-tone
    238, 238, 238, 255, // Crisp lit base
    255, 255, 255, 255, // Rim highlight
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

export function createToonMaterial(
  color: string | number,
  opts: { emissive?: string; emissiveIntensity?: number; transparent?: boolean; opacity?: number } = {}
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getAnimeGradientMap(),
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

/**
 * Creates a cel-shaded Three.js mesh paired with an inverted-hull anime ink outline!
 */
export function createAnimeMesh(
  geometry: THREE.BufferGeometry,
  color: string | number,
  opts: {
    outlineScale?: number;
    outlineColor?: string;
    emissive?: string;
    emissiveIntensity?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
  } = {}
): THREE.Group {
  const group = new THREE.Group();
  const main = new THREE.Mesh(
    geometry,
    createToonMaterial(color, {
      emissive: opts.emissive,
      emissiveIntensity: opts.emissiveIntensity,
    })
  );
  main.castShadow = opts.castShadow ?? true;
  main.receiveShadow = opts.receiveShadow ?? true;
  group.add(main);

  const oScale = opts.outlineScale ?? 1.055;
  if (oScale > 1.0) {
    const outline = new THREE.Mesh(geometry, getInkOutlineMaterial(opts.outlineColor || '#25171c'));
    outline.scale.setScalar(oScale);
    group.add(outline);
  }
  return group;
}
