import * as THREE from 'three';
import type { ActorPoseAtBeat, CharacterSpec, GestureId, Prop3DId, VisemeId } from '../../core/types';
import {
  createAnimeMesh,
  createCurvedStrand,
  createSculptedLathe,
  createToonMaterial,
} from './toonMaterials';
import { AnimeFaceTexture } from './faceCanvas';

interface SwayNode {
  obj: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  amp: number;
  phase: number;
  speed: number;
}

interface BonePoseState {
  bodyRotX: number;
  bodyRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  lArm: [number, number, number];
  lForearm: [number, number, number];
  rArm: [number, number, number];
  rForearm: [number, number, number];
  lLegX: number;
  rLegX: number;
  kneelDrop: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function createProp3DMesh(propId: Prop3DId): THREE.Group {
  const g = new THREE.Group();
  if (propId === 'none') return g;

  if (propId === 'golden-axe' || propId === 'iron-axe') {
    const axe = new THREE.Group();
    const handle = createAnimeMesh(new THREE.CylinderGeometry(0.025, 0.029, 0.68, 10), '#7c4e2a', {
      outlineScale: 1.09,
    });
    handle.position.y = 0.24;
    axe.add(handle);

    const bladeColor = propId === 'golden-axe' ? '#fbbf24' : '#94a3b8';
    const blade = createAnimeMesh(new THREE.BoxGeometry(0.3, 0.22, 0.055), bladeColor, {
      outlineScale: 1.08,
      emissive: propId === 'golden-axe' ? '#f59e0b' : undefined,
      emissiveIntensity: propId === 'golden-axe' ? 0.35 : 0,
    });
    blade.position.set(-0.12, 0.5, 0);
    axe.add(blade);

    if (propId === 'golden-axe') {
      const glint = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.05, 0),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      glint.position.set(-0.22, 0.56, 0.04);
      axe.add(glint);
    }

    axe.rotation.set(Math.PI / 2 - 0.14, 0, 0.24);
    axe.position.set(-0.04, 0.02, 0.04);
    g.add(axe);
  } else if (propId === 'phone') {
    const body = createAnimeMesh(new THREE.BoxGeometry(0.11, 0.21, 0.024), '#1e293b', {
      outlineScale: 1.1,
    });
    body.position.set(0, 0.08, 0.04);
    g.add(body);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, 0.17),
      createToonMaterial('#60a5fa', { emissive: '#38bdf8', emissiveIntensity: 0.45 })
    );
    screen.position.set(0, 0.08, 0.055);
    g.add(screen);
  } else if (propId === 'rice-bowl') {
    const holder = new THREE.Group();
    const bowl = createAnimeMesh(
      new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      '#e2e8f0',
      { outlineScale: 1.07 }
    );
    bowl.position.set(0, 0.08, 0);
    holder.add(bowl);
    const rice = createAnimeMesh(new THREE.SphereGeometry(0.145, 16, 10), '#ffffff', {
      outlineScale: 1.04,
    });
    rice.scale.set(1, 0.55, 1);
    rice.position.set(0, 0.11, 0);
    holder.add(rice);
    holder.rotation.x = Math.PI / 2 - 0.12;
    holder.position.set(-0.04, -0.02, 0.05);
    g.add(holder);
  } else if (propId === 'scroll') {
    const paper = createAnimeMesh(new THREE.CylinderGeometry(0.042, 0.042, 0.42, 12), '#fef3c7', {
      outlineScale: 1.09,
    });
    paper.rotation.set(Math.PI / 2, 0, Math.PI / 3);
    paper.position.set(-0.04, 0.04, 0.06);
    g.add(paper);
  } else if (propId === 'silver-ingot') {
    const ingot = createAnimeMesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), '#e2e8f0', {
      outlineScale: 1.08,
      emissive: '#cbd5e1',
      emissiveIntensity: 0.25,
    });
    ingot.rotation.x = Math.PI / 2 - 0.1;
    ingot.position.set(-0.02, 0.02, 0.06);
    g.add(ingot);
  } else if (propId === 'lantern') {
    const holder = new THREE.Group();
    const body = createAnimeMesh(new THREE.SphereGeometry(0.16, 16, 14), '#ef4444', {
      outlineScale: 1.07,
      emissive: '#f97316',
      emissiveIntensity: 0.65,
    });
    body.scale.set(0.88, 1.12, 0.88);
    body.position.set(0, -0.12, 0);
    holder.add(body);
    const glow = new THREE.PointLight('#fb923c', 1.4, 4.2);
    glow.position.set(0, -0.12, 0.08);
    holder.add(glow);
    holder.rotation.x = Math.PI / 2 - 0.12;
    holder.position.set(-0.03, 0, 0.06);
    g.add(holder);
  } else if (propId === 'magic-orb') {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 14),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 14),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.34 })
    );
    const light = new THREE.PointLight('#ffd166', 0.95, 2.8);
    g.add(core, halo, light);
    g.position.set(0.06, 0.16, 0.08);
  }

  return g;
}

function evaluateGestureBones(
  gesture: GestureId,
  prop: Prop3DId,
  motionPreset: ActorPoseAtBeat['motionPreset'],
  t: number
): BonePoseState {
  const isWalk = gesture === 'walk' || motionPreset === 'walk-in';
  const idleSway = Math.sin(t * 2.1) * 0.04;
  const pose: BonePoseState = {
    bodyRotX: 0,
    bodyRotZ: Math.sin(t * 1.6) * 0.018,
    headRotX: Math.sin(t * 2.4) * 0.025,
    headRotY: Math.sin(t * 1.15) * 0.045,
    headRotZ: Math.cos(t * 1.4) * 0.022,
    lArm: [0, 0, 0.18 + idleSway],
    lForearm: [-0.2, 0, 0],
    rArm: [0, 0, -0.18 - idleSway],
    rForearm: [-0.2, 0, 0],
    lLegX: 0,
    rLegX: 0,
    kneelDrop: 0,
  };

  if (gesture === 'wave') {
    pose.rArm = [-0.2, 0, -2.55 + Math.sin(t * 9.5) * 0.28];
    pose.rForearm = [-0.35, 0, 0];
    pose.headRotZ = -0.07;
  } else if (gesture === 'point') {
    pose.rArm = [-1.35, -0.15, -0.2];
    pose.rForearm = [-0.12, 0, 0];
    pose.bodyRotX = 0.06;
  } else if (gesture === 'head-hold') {
    pose.lArm = [-0.6, 0, 2.35];
    pose.lForearm = [-1.25, 0, -0.6];
    pose.rArm = [-0.6, 0, -2.35];
    pose.rForearm = [-1.25, 0, 0.6];
    pose.headRotX = 0.14;
  } else if (gesture === 'kneel') {
    pose.bodyRotX = 0.18;
    pose.lLegX = -0.95;
    pose.rLegX = -0.95;
    pose.lArm = [-0.55, 0, 0.25];
    pose.rArm = [-0.55, 0, -0.25];
    pose.headRotX = 0.16;
    pose.kneelDrop = -0.24;
  } else if (gesture === 'cast-magic') {
    pose.rArm = [-0.35, 0, -2.45 + Math.sin(t * 3.5) * 0.08];
    pose.rForearm = [-0.45, 0, 0.3];
    pose.lArm = [-0.55, 0, 0.45];
    pose.lForearm = [-0.65, 0, 0];
  } else if (gesture === 'think') {
    pose.rArm = [-1.15, 0.4, -0.32];
    pose.rForearm = [-1.35, 0.25, 0.45];
    pose.lArm = [-0.65, -0.25, 0.35];
    pose.lForearm = [-1.1, 0, -0.5];
    pose.headRotZ = -0.07;
  } else if (gesture === 'call-phone') {
    pose.rArm = [-0.55, 0.1, -2.3];
    pose.rForearm = [-1.25, 0, 0.55];
    pose.headRotZ = 0.08;
  } else if (gesture === 'hold-prop' || prop !== 'none') {
    pose.rArm = [-1.08, -0.32, -0.14];
    pose.rForearm = [-0.44, 0, 0];
  } else if (isWalk) {
    const sw = Math.sin(t * 7.6) * 0.52;
    pose.lLegX = sw;
    pose.rLegX = -sw;
    pose.lArm = [-sw * 0.72, 0, 0.16];
    pose.rArm = [sw * 0.72, 0, -0.16];
    pose.bodyRotX = 0.06;
  }

  return pose;
}

/**
 * V2 Cinematic 17-Joint Articulated 3D Anime Character Rig:
 * - Sculpted curved LatheGeometry torso & flowing robe skirt
 * - GPU Fresnel Rim-Light cel-shading + crisp dark ink outlines
 * - Spring-swaying hair ribbons & coat hems (secondary motion physics!)
 * - Smooth cross-shot pose interpolation (no snapping between cuts!)
 * - Sandboxed AI Procedural Character Code execution (`spec.customCode`)
 */
export class AnimeCharacterRig {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly headPivot = new THREE.Group();
  readonly leftArmPivot = new THREE.Group();
  readonly leftForearmPivot = new THREE.Group();
  readonly rightArmPivot = new THREE.Group();
  readonly rightForearmPivot = new THREE.Group();
  readonly rightHandMount = new THREE.Group();
  readonly leftLegPivot = new THREE.Group();
  readonly rightLegPivot = new THREE.Group();
  readonly auraGroup = new THREE.Group();
  readonly crackGroup = new THREE.Group();

  readonly spec: CharacterSpec;
  readonly face: AnimeFaceTexture;
  readonly customCodeError: string | null = null;
  private swayNodes: SwayNode[] = [];
  private currentProp: Prop3DId = 'none';
  private propMesh: THREE.Group | null = null;

  constructor(spec: CharacterSpec) {
    this.spec = spec;
    this.face = new AnimeFaceTexture(spec.skinColor, spec.eyeColor || '#2b1b17');
    const baseScale = spec.scaleHeight ?? 1.0;
    this.root.scale.setScalar(baseScale);

    // Soft contact ground shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 24),
      new THREE.MeshBasicMaterial({ color: '#140c10', transparent: true, opacity: 0.26 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.01;
    this.root.add(shadowDisc);

    this.buildAuraAndCracks();
    this.root.add(this.auraGroup, this.crackGroup);

    // Slightly taller graceful anime proportions (hips at y=0.72)
    this.bodyPivot.position.y = 0.72;
    this.root.add(this.bodyPivot);

    this.buildTorso();
    this.buildLegs();
    this.buildArms();

    this.headPivot.position.y = 0.65;
    this.bodyPivot.add(this.headPivot);
    this.buildHeadAndHair();

    if (spec.customCode && spec.customCode.trim()) {
      this.customCodeError = this.runCustomCharacterCode(spec.customCode);
    }
  }

  private registerSway(obj: THREE.Object3D, amp = 0.09, speed = 2.6, phase = 0) {
    this.swayNodes.push({
      obj,
      baseRotX: obj.rotation.x,
      baseRotZ: obj.rotation.z,
      amp,
      speed,
      phase,
    });
  }

  private buildAuraAndCracks() {
    this.auraGroup.visible = false;
    const ringGeo = new THREE.TorusGeometry(0.66, 0.024, 8, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.68,
    });
    const r1 = new THREE.Mesh(ringGeo, ringMat);
    r1.rotation.x = Math.PI / 2;
    r1.position.y = 0.12;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.018, 8, 30), ringMat);
    r2.rotation.x = Math.PI / 2;
    r2.position.y = 1.08;
    this.auraGroup.add(r1, r2);

    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036, 0),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      const ang = (i / 8) * Math.PI * 2;
      sp.position.set(Math.cos(ang) * 0.58, 0.35 + (i % 4) * 0.36, Math.sin(ang) * 0.58);
      this.auraGroup.add(sp);
    }

    this.crackGroup.visible = false;
    const crackMat = new THREE.MeshBasicMaterial({ color: '#1c1215' });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.58 + (i % 3) * 0.18), crackMat);
      bar.position.set(Math.cos(ang) * 0.32, 0.02, Math.sin(ang) * 0.32);
      bar.rotation.y = -ang + Math.PI / 2;
      this.crackGroup.add(bar);
    }
  }

  private buildTorso() {
    const isRobe = this.spec.outfit === 'sage-robe' || this.spec.outfit === 'noble-robe';

    // Sculpted curved anime torso via LatheGeometry (soft shoulders -> slim waist -> flared hem!)
    const upperProfile: Array<[number, number]> = [
      [0.24, 0.0],
      [0.21, 0.15],
      [0.195, 0.3],
      [0.235, 0.46],
      [0.205, 0.56],
      [0.105, 0.6],
    ];
    const torso = createAnimeMesh(createSculptedLathe(upperProfile, 20), this.spec.shirtColor, {
      outlineScale: 1.055,
    });
    torso.scale.set(1.12, 1, 0.82);
    this.bodyPivot.add(torso);

    // Flowing robe lower skirt with secondary breeze sway!
    if (isRobe) {
      const hemPivot = new THREE.Group();
      hemPivot.position.y = 0.08;
      const skirtProfile: Array<[number, number]> = [
        [0.34, -0.44],
        [0.29, -0.22],
        [0.235, 0.0],
      ];
      const skirt = createAnimeMesh(createSculptedLathe(skirtProfile, 20), this.spec.shirtColor, {
        outlineScale: 1.055,
        side: THREE.DoubleSide,
      });
      skirt.scale.set(1.1, 1, 0.85);
      hemPivot.add(skirt);
      this.bodyPivot.add(hemPivot);
      this.registerSway(hemPivot, 0.045, 2.2, 0.6);
    }

    if (this.spec.outfit === 'tshirt') {
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.215, 0.222, 0.08, 18),
        createToonMaterial(this.spec.accentColor)
      );
      stripe.scale.set(1.14, 1, 0.84);
      stripe.position.y = 0.24;
      this.bodyPivot.add(stripe);

      const stripe2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.224, 0.23, 0.036, 18),
        createToonMaterial('#e53e3e')
      );
      stripe2.scale.set(1.14, 1, 0.84);
      stripe2.position.y = 0.17;
      this.bodyPivot.add(stripe2);
    } else if (this.spec.outfit === 'polo') {
      const placket = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.44, 0.03),
        createToonMaterial(this.spec.accentColor)
      );
      placket.position.set(0, 0.33, 0.185);
      this.bodyPivot.add(placket);
    } else {
      // Sculpted waist sash + gently swaying tie ribbons!
      const sash = createAnimeMesh(
        new THREE.CylinderGeometry(0.215, 0.235, 0.085, 18),
        this.spec.accentColor,
        { outlineScale: 1.05 }
      );
      sash.scale.set(1.13, 1, 0.85);
      sash.position.y = 0.14;
      this.bodyPivot.add(sash);

      const ribbon = createAnimeMesh(
        createCurvedStrand(
          [
            [0.08, 0.13, 0.2],
            [0.11, -0.02, 0.24],
            [0.14, -0.18, 0.22],
          ],
          0.026
        ),
        this.spec.accentColor,
        { outlineScale: 1.08 }
      );
      this.bodyPivot.add(ribbon);
      this.registerSway(ribbon, 0.08, 2.8, 1.1);
    }

    const collar = createAnimeMesh(
      new THREE.TorusGeometry(0.112, 0.026, 8, 18),
      this.spec.accentColor,
      { outlineScale: 1.08 }
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.58;
    this.bodyPivot.add(collar);

    const neck = createAnimeMesh(
      new THREE.CylinderGeometry(0.075, 0.088, 0.15, 14),
      this.spec.skinColor,
      { outlineScale: 1.07 }
    );
    neck.position.y = 0.63;
    this.bodyPivot.add(neck);
  }

  private buildLegs() {
    const buildSingleLeg = (pivot: THREE.Group, xPos: number) => {
      pivot.position.set(xPos, 0.02, 0);
      this.bodyPivot.add(pivot);

      const pant = createAnimeMesh(
        new THREE.CapsuleGeometry(0.092, 0.4, 8, 14),
        this.spec.pantsColor,
        { outlineScale: 1.07 }
      );
      pant.position.y = -0.28;
      pivot.add(pant);

      const shoe = createAnimeMesh(new THREE.CapsuleGeometry(0.084, 0.12, 8, 12), this.spec.shoeColor, {
        outlineScale: 1.08,
      });
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -0.61, 0.055);
      pivot.add(shoe);

      const sole = new THREE.Mesh(
        new THREE.BoxGeometry(0.175, 0.038, 0.27),
        createToonMaterial('#f8fafc')
      );
      sole.position.set(0, -0.67, 0.05);
      pivot.add(sole);
    };

    buildSingleLeg(this.leftLegPivot, -0.125);
    buildSingleLeg(this.rightLegPivot, 0.125);
  }

  private buildArms() {
    const longSleeve =
      this.spec.outfit === 'sage-robe' ||
      this.spec.outfit === 'noble-robe' ||
      this.spec.outfit === 'folk-robe';

    const buildSingleArm = (
      shoulderPivot: THREE.Group,
      forearmPivot: THREE.Group,
      side: -1 | 1,
      withHandMount: boolean
    ) => {
      shoulderPivot.position.set(side * 0.275, 0.51, 0);
      this.bodyPivot.add(shoulderPivot);

      const sleeve = createAnimeMesh(
        new THREE.CapsuleGeometry(0.084, 0.17, 8, 12),
        this.spec.shirtColor,
        { outlineScale: 1.07 }
      );
      sleeve.position.y = -0.11;
      shoulderPivot.add(sleeve);

      forearmPivot.position.set(0, -0.25, 0);
      shoulderPivot.add(forearmPivot);

      const forearm = createAnimeMesh(
        new THREE.CapsuleGeometry(longSleeve ? 0.078 : 0.058, 0.21, 8, 12),
        longSleeve ? this.spec.shirtColor : this.spec.skinColor,
        { outlineScale: 1.08 }
      );
      forearm.position.y = -0.13;
      forearmPivot.add(forearm);

      const hand = createAnimeMesh(new THREE.SphereGeometry(0.068, 12, 10), this.spec.skinColor, {
        outlineScale: 1.09,
      });
      hand.position.y = -0.29;
      forearmPivot.add(hand);

      if (withHandMount) {
        this.rightHandMount.position.set(0, -0.31, 0.03);
        forearmPivot.add(this.rightHandMount);
      }
    };

    buildSingleArm(this.leftArmPivot, this.leftForearmPivot, -1, false);
    buildSingleArm(this.rightArmPivot, this.rightForearmPivot, 1, true);
  }

  private buildHeadAndHair() {
    // 1) Sculpted anime head with subtle soft tapered jaw silhouette
    const headGeo = new THREE.SphereGeometry(0.35, 30, 26);
    const head = createAnimeMesh(headGeo, this.spec.skinColor, {
      outlineScale: 1.045,
      rimColor: '#fff1db',
      rimIntensity: 0.32,
    });
    head.scale.set(1.01, 0.99, 0.95);
    head.position.y = 0.34;
    this.headPivot.add(head);

    // 2) Ears
    [-1, 1].forEach((s) => {
      const ear = createAnimeMesh(new THREE.SphereGeometry(0.068, 12, 10), this.spec.skinColor, {
        outlineScale: 1.1,
      });
      ear.scale.set(0.62, 1.04, 0.7);
      ear.position.set(s * 0.34, 0.32, 0.0);
      this.headPivot.add(ear);
    });

    // 3) Curved Front Face Decal Mesh facing +Z (phi = PI/2 in Three.js SphereGeometry!)
    const faceGeo = new THREE.SphereGeometry(
      0.36,
      28,
      22,
      Math.PI * 0.2,
      Math.PI * 0.6,
      Math.PI * 0.22,
      Math.PI * 0.58
    );
    const faceMat = new THREE.MeshBasicMaterial({
      map: this.face.texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.scale.set(1.01, 0.99, 0.95);
    faceMesh.position.y = 0.34;
    faceMesh.rotation.y = 0;
    faceMesh.renderOrder = 3;
    this.headPivot.add(faceMesh);

    // 4) 3D Sculpted Anime Hairstyles + Flowing Swaying Hair Strands!
    const hc = this.spec.hairColor;
    const capGeo = new THREE.SphereGeometry(0.372, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const cap = createAnimeMesh(capGeo, hc, { outlineScale: 1.045 });
    cap.position.set(0, 0.382, -0.045);
    cap.rotation.x = -0.38;
    this.headPivot.add(cap);

    const addSideLocks = (color: string, len = 0.26) => {
      [-1, 1].forEach((s) => {
        const strandPivot = new THREE.Group();
        strandPivot.position.set(s * 0.32, 0.45, 0.08);
        const strand = createAnimeMesh(
          createCurvedStrand(
            [
              [0, 0, 0],
              [s * 0.03, -len * 0.52, 0.03],
              [s * 0.01, -len, 0.05],
            ],
            0.056
          ),
          color,
          { outlineScale: 1.07 }
        );
        strandPivot.add(strand);
        this.headPivot.add(strandPivot);
        this.registerSway(strandPivot, len > 0.32 ? 0.12 : 0.055, 2.7, s * 0.9);
      });
    };

    const addSoftFrontBangs = (color: string) => {
      const locks = [
        [-0.2, 0.555, 0.255, 0.26, 0.22],
        [-0.08, 0.575, 0.305, 0.08, 0.23],
        [0.06, 0.575, 0.305, -0.1, 0.22],
        [0.19, 0.555, 0.255, -0.28, 0.21],
      ];
      locks.forEach(([x, y, z, rz, len]) => {
        const tuft = createAnimeMesh(new THREE.ConeGeometry(0.076, len, 8), color, {
          outlineScale: 1.07,
        });
        tuft.position.set(x, y, z);
        tuft.rotation.set(Math.PI + 0.16, 0, rz);
        this.headPivot.add(tuft);
      });

      // Studio anime glossy hair highlight tucked cleanly inside dark/colored bangs
      const cLum = new THREE.Color(color);
      const lum = 0.299 * cLum.r + 0.587 * cLum.g + 0.114 * cLum.b;
      if (lum < 0.72) {
        const sheen = new THREE.Mesh(
          new THREE.TorusGeometry(0.252, 0.014, 6, 20, Math.PI * 0.56),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22 })
        );
        sheen.rotation.set(Math.PI / 2 - 0.58, 0, Math.PI * 0.22);
        sheen.position.set(0, 0.51, 0.1);
        this.headPivot.add(sheen);
      }
    };

    if (this.spec.hairStyle === 'spiky') {
      const frontBangs = [
        [-0.23, 0.55, 0.25, 0.24, 0.27],
        [-0.11, 0.57, 0.3, 0.08, 0.29],
        [0.01, 0.58, 0.31, -0.05, 0.3],
        [0.12, 0.57, 0.29, -0.18, 0.28],
        [0.23, 0.54, 0.24, -0.3, 0.26],
      ];
      frontBangs.forEach(([x, y, z, rz, len]) => {
        const lock = createAnimeMesh(new THREE.ConeGeometry(0.08, len, 8), hc, {
          outlineScale: 1.08,
        });
        lock.position.set(x, y, z);
        lock.rotation.set(Math.PI + 0.16, 0, rz);
        this.headPivot.add(lock);
      });
      const topSpikes = [
        [-0.18, 0.73, 0.02, 0.42],
        [0.02, 0.78, -0.02, -0.08],
        [0.2, 0.72, -0.03, -0.45],
        [-0.28, 0.62, -0.08, 0.78],
        [0.28, 0.62, -0.08, -0.78],
      ];
      topSpikes.forEach(([x, y, z, rz]) => {
        const sp = createAnimeMesh(new THREE.ConeGeometry(0.092, 0.25, 8), hc, {
          outlineScale: 1.07,
        });
        sp.position.set(x, y, z);
        sp.rotation.z = rz;
        this.headPivot.add(sp);
      });
      addSideLocks(hc, 0.22);
    } else if (this.spec.hairStyle === 'bun-folk') {
      addSoftFrontBangs(hc);
      addSideLocks(hc, 0.24);
      const bun = createAnimeMesh(new THREE.SphereGeometry(0.128, 16, 14), hc, {
        outlineScale: 1.07,
      });
      bun.position.set(0, 0.74, -0.08);
      this.headPivot.add(bun);
      const tie = createAnimeMesh(
        new THREE.TorusGeometry(0.104, 0.023, 8, 16),
        this.spec.accentColor,
        { outlineScale: 1.08 }
      );
      tie.rotation.x = Math.PI / 2;
      tie.position.set(0, 0.68, -0.08);
      this.headPivot.add(tie);
    } else if (this.spec.hairStyle === 'elder-bun') {
      addSoftFrontBangs(hc);
      addSideLocks(hc, 0.25);
      const scarf = createAnimeMesh(
        new THREE.TorusGeometry(0.348, 0.056, 10, 24),
        this.spec.accentColor,
        { outlineScale: 1.05 }
      );
      scarf.rotation.x = Math.PI / 2 + 0.34;
      scarf.position.set(0, 0.555, -0.03);
      this.headPivot.add(scarf);
      const backBun = createAnimeMesh(new THREE.SphereGeometry(0.138, 14, 12), hc, {
        outlineScale: 1.07,
      });
      backBun.position.set(0, 0.34, -0.365);
      this.headPivot.add(backBun);
    } else if (this.spec.hairStyle === 'sage-hat') {
      addSoftFrontBangs('#f4f6f9');
      addSideLocks('#f4f6f9', 0.26);
      const topBun = createAnimeMesh(new THREE.SphereGeometry(0.124, 14, 12), '#f8fafc', {
        outlineScale: 1.07,
      });
      topBun.position.set(0, 0.75, -0.06);
      this.headPivot.add(topBun);
      const band = createAnimeMesh(new THREE.TorusGeometry(0.352, 0.033, 8, 24), '#d9a441', {
        outlineScale: 1.06,
      });
      band.rotation.x = Math.PI / 2 + 0.3;
      band.position.set(0, 0.575, -0.02);
      this.headPivot.add(band);
    } else if (this.spec.hairStyle === 'long-bob') {
      addSoftFrontBangs(hc);
      const backHairPivot = new THREE.Group();
      backHairPivot.position.set(0, 0.48, -0.14);
      const backCurtain = createAnimeMesh(
        createSculptedLathe(
          [
            [0.39, -0.56],
            [0.37, -0.28],
            [0.34, 0.0],
          ],
          18
        ),
        hc,
        { outlineScale: 1.05, side: THREE.DoubleSide }
      );
      backHairPivot.add(backCurtain);
      this.headPivot.add(backHairPivot);
      this.registerSway(backHairPivot, 0.09, 2.3, 0.4);
      addSideLocks(hc, 0.42);
    } else if (this.spec.hairStyle === 'folk-cap') {
      addSideLocks(hc, 0.18);
      const hat = createAnimeMesh(new THREE.CylinderGeometry(0.265, 0.365, 0.21, 16), this.spec.accentColor, {
        outlineScale: 1.06,
      });
      hat.position.set(0, 0.665, -0.03);
      this.headPivot.add(hat);
    } else {
      addSoftFrontBangs(hc);
      addSideLocks(hc, 0.22);
      const sweep = createAnimeMesh(new THREE.CapsuleGeometry(0.105, 0.27, 8, 12), hc, {
        outlineScale: 1.06,
      });
      sweep.rotation.z = 1.25;
      sweep.position.set(0.06, 0.635, 0.2);
      this.headPivot.add(sweep);
    }

    if (this.spec.hasConicalHat) {
      const nonLa = createAnimeMesh(new THREE.ConeGeometry(0.62, 0.26, 24), '#e5c48a', {
        outlineScale: 1.045,
        side: THREE.DoubleSide,
      });
      nonLa.position.set(0, 0.72, -0.02);
      this.headPivot.add(nonLa);
    }

    if (this.spec.hasBeard) {
      const beardPivot = new THREE.Group();
      beardPivot.position.set(0, 0.05, 0.28);
      const beard = createAnimeMesh(new THREE.ConeGeometry(0.108, 0.35, 12), '#f8fafc', {
        outlineScale: 1.07,
      });
      beard.rotation.x = Math.PI;
      beard.position.y = -0.16;
      beardPivot.add(beard);
      this.headPivot.add(beardPivot);
      this.registerSway(beardPivot, 0.045, 2.1, 1.5);
    }
  }

  /**
   * Executes AI-generated pure Three.js procedural character builder code safely!
   * Gives AI clean high-level helpers to sculpt custom capes, wings, scarves, armor,
   * glowing weapons, hats, glasses, twin-tails, or magical accessories with spring sway!
   */
  private runCustomCharacterCode(code: string): string | null {
    const parentMap: Record<string, THREE.Group> = {
      root: this.root,
      body: this.bodyPivot,
      head: this.headPivot,
      leftArm: this.leftArmPivot,
      rightArm: this.rightArmPivot,
      hand: this.rightHandMount,
    };

    const resolveGeo = (g: unknown): THREE.BufferGeometry => {
      if (g instanceof THREE.BufferGeometry) return g;
      const name = String(g || '').toLowerCase();
      if (name.includes('sphere')) return new THREE.SphereGeometry(0.14, 14, 12);
      if (name.includes('cone')) return new THREE.ConeGeometry(0.12, 0.28, 10);
      if (name.includes('cyl')) return new THREE.CylinderGeometry(0.05, 0.05, 0.45, 10);
      if (name.includes('torus')) return new THREE.TorusGeometry(0.18, 0.025, 8, 20);
      return new THREE.BoxGeometry(0.18, 0.18, 0.18);
    };

    const api = {
      addMesh: (
        geometry: THREE.BufferGeometry | string,
        colorOrOpts: string | Record<string, unknown> = '#f8fafc',
        opts: {
          parent?: keyof typeof parentMap;
          pos?: [number, number, number];
          rot?: [number, number, number];
          scale?: [number, number, number];
          outline?: number;
          emissive?: string;
          emissiveIntensity?: number;
          sway?: number;
        } = {}
      ) => {
        const resolvedColor =
          typeof colorOrOpts === 'string'
            ? colorOrOpts
            : String((colorOrOpts as Record<string, unknown>)?.color || '#f8fafc');
        const resolvedOpts =
          typeof colorOrOpts === 'object' && colorOrOpts !== null
            ? { ...(colorOrOpts as typeof opts), ...opts }
            : opts;
        const mesh = createAnimeMesh(resolveGeo(geometry), resolvedColor, {
          outlineScale: resolvedOpts.outline ?? 1.06,
          emissive: resolvedOpts.emissive,
          emissiveIntensity: resolvedOpts.emissiveIntensity,
        });
        if (Array.isArray(resolvedOpts.pos) && resolvedOpts.pos.length === 3) {
          mesh.position.set(resolvedOpts.pos[0], resolvedOpts.pos[1], resolvedOpts.pos[2]);
        }
        if (Array.isArray(resolvedOpts.rot) && resolvedOpts.rot.length === 3) {
          mesh.rotation.set(resolvedOpts.rot[0], resolvedOpts.rot[1], resolvedOpts.rot[2]);
        }
        if (Array.isArray(resolvedOpts.scale) && resolvedOpts.scale.length === 3) {
          mesh.scale.set(resolvedOpts.scale[0], resolvedOpts.scale[1], resolvedOpts.scale[2]);
        }
        const parent = parentMap[resolvedOpts.parent || 'body'] || this.bodyPivot;
        parent.add(mesh);
        if (resolvedOpts.sway && resolvedOpts.sway > 0) {
          this.registerSway(mesh, Math.min(0.3, resolvedOpts.sway), 2.6, Math.random() * 3);
        }
        return mesh;
      },
      addStrand: (
        points: Array<[number, number, number]>,
        radius = 0.045,
        color = this.spec.hairColor,
        opts: { parent?: keyof typeof parentMap; sway?: number; emissive?: string } = {}
      ) => {
        if (!Array.isArray(points) || points.length < 2) return new THREE.Group();
        const pivot = new THREE.Group();
        const mesh = createAnimeMesh(createCurvedStrand(points, Number(radius) || 0.045), color, {
          outlineScale: 1.07,
          emissive: opts.emissive,
          emissiveIntensity: opts.emissive ? 0.35 : 0,
        });
        pivot.add(mesh);
        const parent = parentMap[opts.parent || 'head'] || this.headPivot;
        parent.add(pivot);
        if (opts.sway !== 0) {
          this.registerSway(pivot, opts.sway ?? 0.09, 2.5, points[0]?.[0] ?? 0);
        }
        return pivot;
      },
      addCape: (colorOrObj: string | { color?: string; length?: number } = this.spec.accentColor, length = 0.92) => {
        const col = typeof colorOrObj === 'string' ? colorOrObj : colorOrObj?.color || this.spec.accentColor;
        const len = typeof colorOrObj === 'object' && colorOrObj?.length ? Number(colorOrObj.length) : Number(length) || 0.92;
        const capePivot = new THREE.Group();
        capePivot.position.set(0, 0.54, -0.19);
        const capeGeo = new THREE.CylinderGeometry(0.24, 0.44, len, 14, 1, true, Math.PI * 0.62, Math.PI * 0.76);
        const cape = createAnimeMesh(capeGeo, col, { outlineScale: 1.04, side: THREE.DoubleSide });
        cape.position.y = -len / 2;
        capePivot.add(cape);
        this.bodyPivot.add(capePivot);
        this.registerSway(capePivot, 0.14, 2.5, 0.8);
        return capePivot;
      },
      addHalo: (colorOrObj: string | { color?: string; y?: number } = '#fde047', y = 0.92) => {
        const col = typeof colorOrObj === 'string' ? colorOrObj : colorOrObj?.color || '#fde047';
        const yy = typeof colorOrObj === 'object' && colorOrObj?.y ? Number(colorOrObj.y) : Number(y) || 0.92;
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.26, 0.022, 8, 28),
          new THREE.MeshBasicMaterial({ color: col })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.set(0, yy, -0.02);
        this.headPivot.add(halo);
        this.registerSway(halo, 0.05, 1.8, 0.3);
        return halo;
      },
      addGlasses: (colorOrObj: string | { color?: string } = '#1e293b') => {
        const col = typeof colorOrObj === 'string' ? colorOrObj : colorOrObj?.color || '#1e293b';
        [-1, 1].forEach((s) => {
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.082, 0.012, 8, 20),
            new THREE.MeshBasicMaterial({ color: col })
          );
          rim.position.set(s * 0.11, 0.36, 0.35);
          this.headPivot.add(rim);
        });
        const bridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.015, 0.015),
          new THREE.MeshBasicMaterial({ color: col })
        );
        bridge.position.set(0, 0.36, 0.355);
        this.headPivot.add(bridge);
      },
      addCatEars: (colorOrObj: string | { color?: string; innerColor?: string } = this.spec.hairColor, innerColor = '#fda4af') => {
        const col = typeof colorOrObj === 'string' ? colorOrObj : colorOrObj?.color || this.spec.hairColor;
        const inner = typeof colorOrObj === 'object' && colorOrObj?.innerColor ? colorOrObj.innerColor : innerColor;
        [-1, 1].forEach((s) => {
          const ear = createAnimeMesh(new THREE.ConeGeometry(0.1, 0.22, 6), col, { outlineScale: 1.08 });
          ear.position.set(s * 0.22, 0.7, 0.02);
          ear.rotation.z = -s * 0.32;
          this.headPivot.add(ear);
          const inEar = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.14, 6), createToonMaterial(inner));
          inEar.position.set(s * 0.22, 0.69, 0.055);
          inEar.rotation.z = -s * 0.32;
          this.headPivot.add(inEar);
        });
      },
      addWings: (colorOrObj: string | { color?: string; span?: number } = '#fef9c3', span = 0.78) => {
        const col = typeof colorOrObj === 'string' ? colorOrObj : colorOrObj?.color || '#fef9c3';
        const sp = typeof colorOrObj === 'object' && colorOrObj?.span ? Number(colorOrObj.span) : Number(span) || 0.78;
        [-1, 1].forEach((s) => {
          const wingPivot = new THREE.Group();
          wingPivot.position.set(s * 0.16, 0.44, -0.22);
          const w1 = createAnimeMesh(new THREE.BoxGeometry(sp, 0.36, 0.045), col, {
            outlineScale: 1.05,
            emissive: col,
            emissiveIntensity: 0.22,
          });
          w1.position.set(s * (sp * 0.46), 0.12, -0.04);
          w1.rotation.z = s * 0.28;
          wingPivot.add(w1);
          this.bodyPivot.add(wingPivot);
          this.registerSway(wingPivot, 0.16, 3.2, s * 1.4);
        });
      },
    };

    try {
      const fn = new Function('THREE', 'api', 'spec', `"use strict";\n${code}`);
      fn(THREE, api, this.spec);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
  }

  private ensureProp(propId: Prop3DId) {
    if (propId === this.currentProp) return;
    if (this.propMesh) {
      this.rightHandMount.remove(this.propMesh);
      this.propMesh = null;
    }
    this.currentProp = propId;
    if (propId !== 'none') {
      this.propMesh = createProp3DMesh(propId);
      this.rightHandMount.add(this.propMesh);
    }
  }

  updatePose(
    pose: ActorPoseAtBeat,
    lip: { viseme: VisemeId; openness: number },
    globalTime: number,
    localBeatTime: number,
    prevPose?: ActorPoseAtBeat | null
  ) {
    this.ensureProp(pose.prop);

    // Smooth cross-shot pose & position glide over first 0.42s!
    const blend = prevPose ? easeOutCubic(localBeatTime / 0.42) : 1;

    let dx = 0;
    let dy = 0;
    let extraRotY = 0;
    let showAura = pose.gesture === 'cast-magic' || pose.motionPreset === 'float-aura';
    let showCrack = false;

    if (pose.motionPreset === 'drop-crack') {
      const fall = Math.min(1, localBeatTime / 0.5);
      const bounce = fall < 0.72 ? (fall / 0.72) ** 2 : 1 - Math.abs(Math.sin((fall - 0.72) * 10)) * 0.08;
      dy = (1 - bounce) * 2.8;
      if (localBeatTime >= 0.38) showCrack = true;
    } else if (pose.motionPreset === 'float-aura') {
      dy = 0.14 + Math.sin(globalTime * 2.8) * 0.08;
      showAura = true;
    } else if (pose.motionPreset === 'walk-in') {
      const p = Math.min(1, localBeatTime / 1.1);
      dx = -(1 - easeOutCubic(p)) * 1.3;
    } else if (pose.motionPreset === 'shake-shock') {
      const k = Math.max(0, 1 - localBeatTime / 1.0);
      dx = Math.sin(globalTime * 48) * 0.07 * k;
    }

    if (pose.motionCode && pose.motionCode.trim()) {
      try {
        const state = { dx, dy, rotY: extraRotY, showAura, showCrack };
        const fn = new Function('t', 'gt', 'state', `"use strict";\n${pose.motionCode}\nreturn state;`);
        const out = fn(localBeatTime, globalTime, state);
        if (out && typeof out === 'object') {
          dx = Number(out.dx) || 0;
          dy = Number(out.dy) || 0;
          extraRotY = Number(out.rotY) || 0;
          showAura = Boolean(out.showAura);
          showCrack = Boolean(out.showCrack);
        }
      } catch {
        // Safe ignore while user edits live code
      }
    }

    const targetBones = evaluateGestureBones(pose.gesture, pose.prop, pose.motionPreset, globalTime);
    const prevBones = prevPose
      ? evaluateGestureBones(prevPose.gesture, prevPose.prop, prevPose.motionPreset, globalTime)
      : targetBones;

    const bx = lerp(prevPose ? prevPose.x : pose.x, pose.x, blend);
    const bz = lerp(prevPose ? prevPose.z : pose.z, pose.z, blend);
    const bRotY = lerp(prevPose ? prevPose.rotY : pose.rotY, pose.rotY, blend);
    const bScale = lerp(prevPose ? prevPose.scale || 1 : pose.scale || 1, pose.scale || 1, blend);
    const kneelDrop = lerp(prevBones.kneelDrop, targetBones.kneelDrop, blend);

    const isWalk = pose.gesture === 'walk' || pose.motionPreset === 'walk-in';
    const walkBob = isWalk ? Math.abs(Math.sin(globalTime * 7.6)) * 0.065 : 0;
    const breath = Math.sin(globalTime * 2.6) * 0.016;

    this.root.position.set(bx + dx, dy + walkBob + kneelDrop, bz);
    this.root.rotation.y = bRotY + extraRotY;
    this.root.scale.setScalar((this.spec.scaleHeight ?? 1.0) * bScale);

    this.auraGroup.visible = showAura;
    if (showAura) this.auraGroup.rotation.y = globalTime * 1.4;
    this.crackGroup.visible = showCrack;

    // Smoothly interpolated bone rotations + organic speaking micro-motion
    this.bodyPivot.position.y = 0.72 + breath;
    this.bodyPivot.rotation.set(
      lerp(prevBones.bodyRotX, targetBones.bodyRotX, blend),
      0,
      lerp(prevBones.bodyRotZ, targetBones.bodyRotZ, blend)
    );

    const speakNod = lip.openness > 0.14 ? Math.sin(globalTime * 7.2) * 0.048 * lip.openness : 0;
    const speakTilt = lip.openness > 0.14 ? Math.cos(globalTime * 4.1) * 0.035 * lip.openness : 0;

    this.headPivot.rotation.set(
      lerp(prevBones.headRotX, targetBones.headRotX, blend) + speakNod,
      lerp(prevBones.headRotY, targetBones.headRotY, blend),
      lerp(prevBones.headRotZ, targetBones.headRotZ, blend) + speakTilt
    );

    this.leftArmPivot.rotation.set(
      lerp(prevBones.lArm[0], targetBones.lArm[0], blend),
      lerp(prevBones.lArm[1], targetBones.lArm[1], blend),
      lerp(prevBones.lArm[2], targetBones.lArm[2], blend)
    );
    this.leftForearmPivot.rotation.set(
      lerp(prevBones.lForearm[0], targetBones.lForearm[0], blend),
      lerp(prevBones.lForearm[1], targetBones.lForearm[1], blend),
      lerp(prevBones.lForearm[2], targetBones.lForearm[2], blend)
    );
    this.rightArmPivot.rotation.set(
      lerp(prevBones.rArm[0], targetBones.rArm[0], blend),
      lerp(prevBones.rArm[1], targetBones.rArm[1], blend),
      lerp(prevBones.rArm[2], targetBones.rArm[2], blend)
    );
    this.rightForearmPivot.rotation.set(
      lerp(prevBones.rForearm[0], targetBones.rForearm[0], blend),
      lerp(prevBones.rForearm[1], targetBones.rForearm[1], blend),
      lerp(prevBones.rForearm[2], targetBones.rForearm[2], blend)
    );
    this.leftLegPivot.rotation.set(lerp(prevBones.lLegX, targetBones.lLegX, blend), 0, 0);
    this.rightLegPivot.rotation.set(lerp(prevBones.rLegX, targetBones.rLegX, blend), 0, 0);

    // Secondary Spring Physics: wind & motion lag on hair ribbons, capes, skirts, beard!
    const motionBoost = isWalk ? 1.8 : pose.motionPreset === 'float-aura' ? 1.6 : 1.0;
    for (const node of this.swayNodes) {
      const wave = Math.sin(globalTime * node.speed + node.phase) * node.amp * motionBoost;
      const gust = Math.cos(globalTime * node.speed * 0.55 + node.phase * 1.3) * node.amp * 0.45;
      node.obj.rotation.x = node.baseRotX + gust;
      node.obj.rotation.z = node.baseRotZ + wave;
    }

    const isBlinking = globalTime % 3.45 > 3.31;
    this.face.paint({
      emotion: pose.emotion,
      viseme: lip.viseme,
      openness: lip.openness,
      isBlinking,
      t: globalTime,
    });
  }

  dispose() {
    this.face.dispose();
  }
}
