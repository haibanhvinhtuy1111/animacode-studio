import * as THREE from 'three';
import type { ActorPoseAtBeat, CharacterSpec, Prop3DId, VisemeId } from '../../core/types';
import { createAnimeMesh, createToonMaterial } from './toonMaterials';
import { AnimeFaceTexture } from './faceCanvas';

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
    // Blade faces inward (-X) toward the scene center so it reads clearly in two-shots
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

    // In hold-prop pose the forearm pitches forward ~-86deg (local +Z points world UP).
    // Rotating axe +PI/2 around X aligns handle upright in world space, tilted gently inward.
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
    const body = createAnimeMesh(new THREE.SphereGeometry(0.16, 16, 14), '#ef4444', {
      outlineScale: 1.07,
      emissive: '#f97316',
      emissiveIntensity: 0.6,
    });
    body.scale.set(0.88, 1.12, 0.88);
    body.position.set(0, -0.14, 0.06);
    g.add(body);
    const glow = new THREE.PointLight('#fb923c', 1.6, 4.5);
    glow.position.set(0, -0.14, 0.12);
    g.add(glow);
  } else if (propId === 'magic-orb') {
    // Soft glowing golden orb in Ông Bụt's raised palm (gentle warm light without washing out face!)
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

/**
 * 17-Joint Articulated 3D Anime Character Rig sculpted purely by Three.js code!
 * Proportions match classic cute-cinematic Vietnamese/Japanese anime (~3.2 heads tall,
 * expressive cel-shaded face, layered 3D sculpted hair locks, crisp ink outlines).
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
  private currentProp: Prop3DId = 'none';
  private propMesh: THREE.Group | null = null;

  constructor(spec: CharacterSpec) {
    this.spec = spec;
    this.face = new AnimeFaceTexture(spec.skinColor);
    const baseScale = spec.scaleHeight ?? 1.0;
    this.root.scale.setScalar(baseScale);

    // Ground soft contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ color: '#140c10', transparent: true, opacity: 0.3 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.01;
    this.root.add(shadowDisc);

    // Aura VFX ring (hidden unless float-aura / magic active)
    this.buildAuraAndCracks();
    this.root.add(this.auraGroup, this.crackGroup);

    // Hip/Body root at y=0.68
    this.bodyPivot.position.y = 0.68;
    this.root.add(this.bodyPivot);

    // 1) Torso & Outfit
    this.buildTorso();

    // 2) Legs & Sneakers
    this.buildLegs();

    // 3) Articulated Arms + Sleeves + Hands
    this.buildArms();

    // 4) Neck & Sculpted 3D Anime Head + Hair + Dynamic Face Plate
    this.headPivot.position.y = 0.62;
    this.bodyPivot.add(this.headPivot);
    this.buildHeadAndHair();
  }

  private buildAuraAndCracks() {
    this.auraGroup.visible = false;
    const ringGeo = new THREE.TorusGeometry(0.65, 0.025, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.72,
    });
    const r1 = new THREE.Mesh(ringGeo, ringMat);
    r1.rotation.x = Math.PI / 2;
    r1.position.y = 0.12;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.02, 8, 28), ringMat);
    r2.rotation.x = Math.PI / 2;
    r2.position.y = 1.05;
    this.auraGroup.add(r1, r2);

    // Sparkle orbs rising around aura
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      const ang = (i / 6) * Math.PI * 2;
      sp.position.set(Math.cos(ang) * 0.56, 0.35 + (i % 3) * 0.42, Math.sin(ang) * 0.56);
      this.auraGroup.add(sp);
    }

    // Ground crack spikes (for drop-crack impact!)
    this.crackGroup.visible = false;
    const crackMat = new THREE.MeshBasicMaterial({ color: '#1c1215' });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.55 + (i % 3) * 0.18), crackMat);
      bar.position.set(Math.cos(ang) * 0.32, 0.02, Math.sin(ang) * 0.32);
      bar.rotation.y = -ang + Math.PI / 2;
      this.crackGroup.add(bar);
    }
  }

  private buildTorso() {
    const isRobe = this.spec.outfit === 'sage-robe' || this.spec.outfit === 'noble-robe';
    const torsoH = isRobe ? 0.84 : 0.58;
    const topR = 0.21;
    const botR = isRobe ? 0.31 : 0.255;

    const torso = createAnimeMesh(
      new THREE.CylinderGeometry(topR, botR, torsoH, 16),
      this.spec.shirtColor,
      { outlineScale: 1.06 }
    );
    torso.scale.set(1.12, 1, 0.84);
    torso.position.y = isRobe ? 0.17 : 0.28;
    this.bodyPivot.add(torso);

    // Outfit details (like striped tee in phim_anime.jpg or robe sash!)
    if (this.spec.outfit === 'tshirt') {
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.245, 0.085, 16),
        createToonMaterial(this.spec.accentColor)
      );
      stripe.scale.set(1.14, 1, 0.86);
      stripe.position.y = 0.22;
      this.bodyPivot.add(stripe);

      const stripe2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.246, 0.25, 0.04, 16),
        createToonMaterial('#e53e3e')
      );
      stripe2.scale.set(1.14, 1, 0.86);
      stripe2.position.y = 0.15;
      this.bodyPivot.add(stripe2);
    } else if (this.spec.outfit === 'polo') {
      // Button placket + shirt collar
      const placket = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.44, 0.03),
        createToonMaterial(this.spec.accentColor)
      );
      placket.position.set(0, 0.31, 0.195);
      this.bodyPivot.add(placket);
    } else {
      // Traditional Vietnamese cross-collar lapel & waist sash
      const sash = createAnimeMesh(
        new THREE.CylinderGeometry(0.245, 0.255, 0.085, 16),
        this.spec.accentColor,
        { outlineScale: 1.05 }
      );
      sash.scale.set(1.13, 1, 0.86);
      sash.position.y = 0.14;
      this.bodyPivot.add(sash);
    }

    // Neck collar ring
    const collar = createAnimeMesh(
      new THREE.TorusGeometry(0.115, 0.028, 8, 16),
      this.spec.accentColor,
      { outlineScale: 1.08 }
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.56;
    this.bodyPivot.add(collar);

    // Neck cylinder
    const neck = createAnimeMesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.14, 12),
      this.spec.skinColor,
      { outlineScale: 1.07 }
    );
    neck.position.y = 0.6;
    this.bodyPivot.add(neck);
  }

  private buildLegs() {
    const buildSingleLeg = (pivot: THREE.Group, xPos: number) => {
      pivot.position.set(xPos, 0.02, 0);
      this.bodyPivot.add(pivot);

      const pant = createAnimeMesh(
        new THREE.CapsuleGeometry(0.098, 0.36, 8, 12),
        this.spec.pantsColor,
        { outlineScale: 1.07 }
      );
      pant.position.y = -0.26;
      pivot.add(pant);

      // Cute anime rounded sneaker / sandal
      const shoe = createAnimeMesh(new THREE.CapsuleGeometry(0.088, 0.12, 8, 12), this.spec.shoeColor, {
        outlineScale: 1.08,
      });
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -0.57, 0.055);
      pivot.add(shoe);

      const sole = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.04, 0.28),
        createToonMaterial('#f8fafc')
      );
      sole.position.set(0, -0.635, 0.05);
      pivot.add(sole);
    };

    buildSingleLeg(this.leftLegPivot, -0.13);
    buildSingleLeg(this.rightLegPivot, 0.13);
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
      shoulderPivot.position.set(side * 0.27, 0.49, 0);
      this.bodyPivot.add(shoulderPivot);

      // Upper sleeve
      const sleeve = createAnimeMesh(
        new THREE.CapsuleGeometry(0.088, 0.16, 8, 12),
        this.spec.shirtColor,
        { outlineScale: 1.07 }
      );
      sleeve.position.y = -0.11;
      shoulderPivot.add(sleeve);

      forearmPivot.position.set(0, -0.24, 0);
      shoulderPivot.add(forearmPivot);

      const forearm = createAnimeMesh(
        new THREE.CapsuleGeometry(longSleeve ? 0.082 : 0.062, 0.2, 8, 12),
        longSleeve ? this.spec.shirtColor : this.spec.skinColor,
        { outlineScale: 1.08 }
      );
      forearm.position.y = -0.13;
      forearmPivot.add(forearm);

      // Rounded anime hand
      const hand = createAnimeMesh(new THREE.SphereGeometry(0.072, 12, 10), this.spec.skinColor, {
        outlineScale: 1.09,
      });
      hand.position.y = -0.28;
      forearmPivot.add(hand);

      if (withHandMount) {
        this.rightHandMount.position.set(0, -0.3, 0.03);
        forearmPivot.add(this.rightHandMount);
      }
    };

    buildSingleArm(this.leftArmPivot, this.leftForearmPivot, -1, false);
    buildSingleArm(this.rightArmPivot, this.rightForearmPivot, 1, true);
  }

  private buildHeadAndHair() {
    // 1) Sculpted slightly-ovoid anime head (warm skin tone, crisp dark outline)
    const headGeo = new THREE.SphereGeometry(0.355, 28, 24);
    const head = createAnimeMesh(headGeo, this.spec.skinColor, { outlineScale: 1.045 });
    head.scale.set(1.02, 0.99, 0.96);
    head.position.y = 0.34;
    this.headPivot.add(head);

    // 2) Ears
    [-1, 1].forEach((s) => {
      const ear = createAnimeMesh(new THREE.SphereGeometry(0.072, 12, 10), this.spec.skinColor, {
        outlineScale: 1.1,
      });
      ear.scale.set(0.65, 1.05, 0.72);
      ear.position.set(s * 0.345, 0.32, 0.0);
      this.headPivot.add(ear);
    });

    // 3) Curved Front Face Decal Mesh facing DEAD CENTER +Z (phi = PI/2 in Three.js SphereGeometry!)
    const faceGeo = new THREE.SphereGeometry(
      0.365,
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
    faceMesh.scale.set(1.02, 0.99, 0.96);
    faceMesh.position.y = 0.34;
    // phi=PI/2 already faces +Z in Three.js — do NOT rotate -PI/2!
    faceMesh.rotation.y = 0;
    faceMesh.renderOrder = 3;
    this.headPivot.add(faceMesh);

    // 4) 3D Sculpted Anime Hairstyles + Cheek-Framing Bangs + Outlines
    const hc = this.spec.hairColor;
    const capGeo = new THREE.SphereGeometry(0.376, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const cap = createAnimeMesh(capGeo, hc, { outlineScale: 1.045 });
    cap.position.set(0, 0.385, -0.045);
    cap.rotation.x = -0.38;
    this.headPivot.add(cap);

    // Shared soft side-hair cheek locks so no hairstyle looks like a bare helmet
    const addSideLocks = (color: string, len = 0.24) => {
      [-1, 1].forEach((s) => {
        const lk = createAnimeMesh(new THREE.CapsuleGeometry(0.062, len, 6, 10), color, {
          outlineScale: 1.07,
        });
        lk.position.set(s * 0.33, 0.34, 0.08);
        lk.rotation.z = s * 0.14;
        this.headPivot.add(lk);
      });
    };

    const addSoftFrontBangs = (color: string) => {
      const locks = [
        [-0.2, 0.56, 0.26, 0.26, 0.22],
        [-0.08, 0.58, 0.31, 0.08, 0.23],
        [0.06, 0.58, 0.31, -0.1, 0.22],
        [0.19, 0.56, 0.26, -0.28, 0.21],
      ];
      locks.forEach(([x, y, z, rz, len]) => {
        const tuft = createAnimeMesh(new THREE.ConeGeometry(0.078, len, 8), color, {
          outlineScale: 1.07,
        });
        tuft.position.set(x, y, z);
        tuft.rotation.set(Math.PI + 0.16, 0, rz);
        this.headPivot.add(tuft);
      });
      // Classic studio anime glossy hair highlight band across dark/colored bangs
      const cLum = new THREE.Color(color);
      const lum = 0.299 * cLum.r + 0.587 * cLum.g + 0.114 * cLum.b;
      if (lum < 0.72) {
        const sheen = new THREE.Mesh(
          new THREE.TorusGeometry(0.255, 0.015, 6, 20, Math.PI * 0.56),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22 })
        );
        sheen.rotation.set(Math.PI / 2 - 0.58, 0, Math.PI * 0.22);
        sheen.position.set(0, 0.51, 0.1);
        this.headPivot.add(sheen);
      }
    };

    if (this.spec.hairStyle === 'spiky') {
      // Iconic spiky bangs & crown tufts (like Nam in phim_anime.jpg!)
      const frontBangs = [
        [-0.23, 0.55, 0.25, 0.24, 0.27],
        [-0.11, 0.57, 0.3, 0.08, 0.29],
        [0.01, 0.58, 0.31, -0.05, 0.3],
        [0.12, 0.57, 0.29, -0.18, 0.28],
        [0.23, 0.54, 0.24, -0.3, 0.26],
      ];
      frontBangs.forEach(([x, y, z, rz, len]) => {
        const lock = createAnimeMesh(new THREE.ConeGeometry(0.082, len, 8), hc, {
          outlineScale: 1.08,
        });
        lock.position.set(x, y, z);
        lock.rotation.set(Math.PI + 0.16, 0, rz);
        this.headPivot.add(lock);
      });
      const topSpikes = [
        [-0.18, 0.74, 0.02, 0.42],
        [0.02, 0.79, -0.02, -0.08],
        [0.2, 0.73, -0.03, -0.45],
        [-0.29, 0.62, -0.08, 0.78],
        [0.29, 0.62, -0.08, -0.78],
      ];
      topSpikes.forEach(([x, y, z, rz]) => {
        const sp = createAnimeMesh(new THREE.ConeGeometry(0.095, 0.26, 8), hc, {
          outlineScale: 1.07,
        });
        sp.position.set(x, y, z);
        sp.rotation.z = rz;
        this.headPivot.add(sp);
      });
      addSideLocks(hc, 0.18);
    } else if (this.spec.hairStyle === 'bun-folk') {
      // Traditional Vietnamese boy/scholar topknot + soft parted bangs (like Khoai!)
      addSoftFrontBangs(hc);
      addSideLocks(hc, 0.2);
      const bun = createAnimeMesh(new THREE.SphereGeometry(0.13, 16, 14), hc, {
        outlineScale: 1.07,
      });
      bun.position.set(0, 0.75, -0.08);
      this.headPivot.add(bun);
      const tie = createAnimeMesh(
        new THREE.TorusGeometry(0.105, 0.024, 8, 16),
        this.spec.accentColor,
        { outlineScale: 1.08 }
      );
      tie.rotation.x = Math.PI / 2;
      tie.position.set(0, 0.69, -0.08);
      this.headPivot.add(tie);
    } else if (this.spec.hairStyle === 'elder-bun') {
      // Traditional khăn vấn headscarf + parted bangs + back bun (like Mẹ / Bà lão!)
      addSoftFrontBangs(hc);
      addSideLocks(hc, 0.22);
      const scarf = createAnimeMesh(
        new THREE.TorusGeometry(0.352, 0.058, 10, 24),
        this.spec.accentColor,
        { outlineScale: 1.05 }
      );
      scarf.rotation.x = Math.PI / 2 + 0.34;
      scarf.position.set(0, 0.56, -0.03);
      this.headPivot.add(scarf);
      const backBun = createAnimeMesh(new THREE.SphereGeometry(0.14, 14, 12), hc, {
        outlineScale: 1.07,
      });
      backBun.position.set(0, 0.34, -0.37);
      this.headPivot.add(backBun);
    } else if (this.spec.hairStyle === 'sage-hat') {
      // Ông Bụt white sage hair + soft tufts + golden headband (like phim_anime.jpg!)
      addSoftFrontBangs('#f4f6f9');
      addSideLocks('#f4f6f9', 0.22);
      const topBun = createAnimeMesh(new THREE.SphereGeometry(0.125, 14, 12), '#f8fafc', {
        outlineScale: 1.07,
      });
      topBun.position.set(0, 0.76, -0.06);
      this.headPivot.add(topBun);
      const band = createAnimeMesh(new THREE.TorusGeometry(0.355, 0.034, 8, 24), '#d9a441', {
        outlineScale: 1.06,
      });
      band.rotation.x = Math.PI / 2 + 0.3;
      band.position.set(0, 0.58, -0.02);
      this.headPivot.add(band);
    } else if (this.spec.hairStyle === 'long-bob') {
      addSoftFrontBangs(hc);
      const backCurtain = createAnimeMesh(new THREE.CylinderGeometry(0.36, 0.39, 0.56, 18), hc, {
        outlineScale: 1.05,
      });
      backCurtain.position.set(0, 0.22, -0.15);
      this.headPivot.add(backCurtain);
      addSideLocks(hc, 0.38);
    } else if (this.spec.hairStyle === 'folk-cap') {
      addSideLocks(hc, 0.16);
      const hat = createAnimeMesh(new THREE.CylinderGeometry(0.27, 0.37, 0.22, 16), this.spec.accentColor, {
        outlineScale: 1.06,
      });
      hat.position.set(0, 0.67, -0.03);
      this.headPivot.add(hat);
    } else {
      addSoftFrontBangs(hc);
      addSideLocks(hc, 0.18);
      const sweep = createAnimeMesh(new THREE.CapsuleGeometry(0.11, 0.28, 8, 12), hc, {
        outlineScale: 1.06,
      });
      sweep.rotation.z = 1.25;
      sweep.position.set(0.06, 0.64, 0.2);
      this.headPivot.add(sweep);
    }

    // 5) Sculpted 3D white beard placed cleanly at chin below mouth for Ông Bụt!
    if (this.spec.hasBeard) {
      const beard = createAnimeMesh(new THREE.ConeGeometry(0.11, 0.36, 12), '#f8fafc', {
        outlineScale: 1.07,
      });
      beard.rotation.x = Math.PI;
      beard.position.set(0, -0.11, 0.29);
      this.headPivot.add(beard);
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
    localBeatTime: number
  ) {
    this.ensureProp(pose.prop);

    // Base world coordinates
    let dx = 0;
    let dy = 0;
    let extraRotY = 0;
    let showAura = pose.gesture === 'cast-magic' || pose.motionPreset === 'float-aura';
    let showCrack = false;

    // Built-in pure-code motions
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
      dx = -(1 - (1 - Math.pow(1 - p, 3))) * 1.3;
    } else if (pose.motionPreset === 'shake-shock') {
      const k = Math.max(0, 1 - localBeatTime / 1.0);
      dx = Math.sin(globalTime * 48) * 0.07 * k;
    }

    // Optional live JS custom motion code per actor!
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
        // Ignore syntax error while user edits live code
      }
    }

    const kneelDrop = pose.gesture === 'kneel' ? -0.24 : 0;
    const isWalk = pose.gesture === 'walk' || pose.motionPreset === 'walk-in';
    const walkBob = isWalk ? Math.abs(Math.sin(globalTime * 8)) * 0.06 : 0;
    const breath = Math.sin(globalTime * 2.8) * 0.015;

    this.root.position.set(pose.x + dx, dy + walkBob + kneelDrop, pose.z);
    this.root.rotation.y = pose.rotY + extraRotY;
    this.root.scale.setScalar((this.spec.scaleHeight ?? 1.0) * (pose.scale || 1));

    this.auraGroup.visible = showAura;
    if (showAura) this.auraGroup.rotation.y = globalTime * 1.4;
    this.crackGroup.visible = showCrack;

    // Reset bone angles cleanly before applying gesture
    this.bodyPivot.position.y = 0.68 + breath;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.headPivot.rotation.set(0, 0, 0);
    this.leftArmPivot.rotation.set(0, 0, 0.18);
    this.leftForearmPivot.rotation.set(-0.18, 0, 0);
    this.rightArmPivot.rotation.set(0, 0, -0.18);
    this.rightForearmPivot.rotation.set(-0.18, 0, 0);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);

    // Subtle speaking head bob
    if (lip.openness > 0.15) {
      this.headPivot.rotation.x = Math.sin(globalTime * 7.5) * 0.05;
      this.headPivot.rotation.z = Math.cos(globalTime * 4.2) * 0.035;
    }

    // Apply Expressive 17-Joint Gestures!
    const g = pose.gesture;
    if (g === 'wave') {
      this.rightArmPivot.rotation.set(-0.2, 0, -2.55 + Math.sin(globalTime * 10) * 0.28);
      this.rightForearmPivot.rotation.set(-0.35, 0, 0);
    } else if (g === 'point') {
      this.rightArmPivot.rotation.set(-1.35, -0.15, -0.2);
      this.rightForearmPivot.rotation.set(-0.12, 0, 0);
    } else if (g === 'head-hold') {
      this.leftArmPivot.rotation.set(-0.6, 0, 2.35);
      this.leftForearmPivot.rotation.set(-1.25, 0, -0.6);
      this.rightArmPivot.rotation.set(-0.6, 0, -2.35);
      this.rightForearmPivot.rotation.set(-1.25, 0, 0.6);
      this.headPivot.rotation.x = 0.14;
    } else if (g === 'kneel') {
      this.bodyPivot.rotation.x = 0.18;
      this.leftLegPivot.rotation.x = -0.95;
      this.rightLegPivot.rotation.x = -0.95;
      this.leftArmPivot.rotation.set(-0.55, 0, 0.25);
      this.rightArmPivot.rotation.set(-0.55, 0, -0.25);
      this.headPivot.rotation.x = 0.16;
    } else if (g === 'cast-magic') {
      // Exact Ông Bụt raised hand casting glowing magic light in phim_anime.jpg!
      this.rightArmPivot.rotation.set(-0.35, 0, -2.45);
      this.rightForearmPivot.rotation.set(-0.45, 0, 0.3);
      this.leftArmPivot.rotation.set(-0.55, 0, 0.45);
      this.leftForearmPivot.rotation.set(-0.65, 0, 0);
    } else if (g === 'think') {
      // Exact hand-on-chin thoughtful pose from BÁT MÌ CỦA MẸ!
      this.rightArmPivot.rotation.set(-1.15, 0.4, -0.32);
      this.rightForearmPivot.rotation.set(-1.35, 0.25, 0.45);
      this.leftArmPivot.rotation.set(-0.65, -0.25, 0.35);
      this.leftForearmPivot.rotation.set(-1.1, 0, -0.5);
      this.headPivot.rotation.z = -0.07;
    } else if (g === 'call-phone') {
      // Exact phone-by-ear pose from BA NĂM Ở ĐÀI!
      this.rightArmPivot.rotation.set(-0.55, 0.1, -2.3);
      this.rightForearmPivot.rotation.set(-1.25, 0, 0.55);
      this.headPivot.rotation.z = 0.08;
    } else if (g === 'hold-prop' || pose.prop !== 'none') {
      this.rightArmPivot.rotation.set(-1.08, -0.32, -0.14);
      this.rightForearmPivot.rotation.set(-0.44, 0, 0);
    } else if (isWalk) {
      const sw = Math.sin(globalTime * 8) * 0.52;
      this.leftLegPivot.rotation.x = sw;
      this.rightLegPivot.rotation.x = -sw;
      this.leftArmPivot.rotation.x = -sw * 0.7;
      this.rightArmPivot.rotation.x = sw * 0.7;
    }

    // Paint dynamic anime face texture (blinking every ~3.3s + emotion + Vietnamese viseme!)
    const isBlinking = globalTime % 3.35 > 3.2;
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
