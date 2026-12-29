import * as THREE from 'three';
import type { SceneEnvId, TimeOfDay } from '../../core/types';
import { createAnimeMesh, createToonMaterial } from './toonMaterials';

export interface BuiltEnvironment3D {
  group: THREE.Group;
  skyTexture: THREE.CanvasTexture;
  ambientLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  animatedParts: Array<(t: number) => void>;
}

/**
 * Generates rich Makoto-Shinkai-inspired painted anime sky & horizon backdrop textures
 * (towering sunset pink-gold cumulus clouds, night city skyline bokeh, warm countryside morning!)
 */
function createAnimeSkyTexture(envId: SceneEnvId, tod: TimeOfDay): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  if (envId === 'phong-tro' && tod === 'dem') {
    // Cozy twilight-night sky with warm bokeh city skyline
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#131832');
    g.addColorStop(0.55, '#222b4f');
    g.addColorStop(1, '#313659');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
    // Distant skyscrapers & glowing golden bokeh windows
    for (let i = 0; i < 18; i++) {
      const bx = i * 60;
      const bh = 240 + ((i * 73) % 280);
      ctx.fillStyle = '#19203c';
      ctx.fillRect(bx, 1024 - bh, 52, bh);
      for (let wy = 1024 - bh + 20; wy < 990; wy += 26) {
        for (let wx = bx + 8; wx < bx + 42; wx += 14) {
          if ((wx * 13 + wy * 7) % 5 === 0) {
            ctx.fillStyle = (wx + wy) % 2 === 0 ? '#fde68a' : '#93c5fd';
            ctx.fillRect(wx, wy, 7, 11);
          }
        }
      }
    }
    // Soft glowing bokeh circles
    const bokehColors = ['rgba(251,191,36,0.32)', 'rgba(244,114,182,0.24)', 'rgba(96,165,250,0.28)'];
    for (let k = 0; k < 24; k++) {
      ctx.fillStyle = bokehColors[k % bokehColors.length];
      ctx.beginPath();
      ctx.arc((k * 137) % 1024, 380 + ((k * 91) % 440), 16 + (k % 4) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tod === 'chieu' || envId === 'ben-song') {
    // Signature pink-purple-gold anime sunset with towering fluffy cumulus clouds (like CHÀNG TIỀU PHU!)
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#3e4c8a');
    g.addColorStop(0.32, '#8b68a8');
    g.addColorStop(0.62, '#e28f98');
    g.addColorStop(0.84, '#f8be8b');
    g.addColorStop(1, '#fce2b0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle stars at top zenith
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let s = 0; s < 32; s++) {
      ctx.beginPath();
      ctx.arc((s * 173) % 1024, (s * 43) % 260, 1.5 + (s % 2), 0, Math.PI * 2);
      ctx.fill();
    }

    // Towering anime painted cumulus clouds (shadow base + bright peach-gold sunlit tops!)
    const cloudPuffs = [
      [280, 620, 145], [420, 560, 175], [560, 480, 165], [680, 390, 145],
      [790, 510, 160], [510, 340, 125], [470, 225, 95], [340, 460, 120],
      [150, 540, 125], [880, 610, 135], [630, 640, 160], [450, 680, 175],
    ];
    // Violet-rose shaded cloud undersides
    ctx.fillStyle = 'rgba(130, 88, 134, 0.48)';
    cloudPuffs.forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x - 10, y + 18, r, 0, Math.PI * 2);
      ctx.fill();
    });
    // Warm sunlit peach-coral cloud body
    cloudPuffs.forEach(([x, y, r]) => {
      const cg = ctx.createRadialGradient(x + r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
      cg.addColorStop(0, 'rgba(255, 240, 218, 0.94)');
      cg.addColorStop(0.55, 'rgba(247, 182, 164, 0.88)');
      cg.addColorStop(1, 'rgba(196, 122, 148, 0.15)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Distant misty blue mountain range silhouette
    ctx.fillStyle = 'rgba(110, 128, 172, 0.52)';
    ctx.beginPath();
    ctx.moveTo(0, 860);
    ctx.quadraticCurveTo(180, 640, 380, 790);
    ctx.quadraticCurveTo(600, 620, 820, 770);
    ctx.quadraticCurveTo(940, 710, 1024, 780);
    ctx.lineTo(1024, 1024);
    ctx.lineTo(0, 1024);
    ctx.closePath();
    ctx.fill();
  } else if (tod === 'dem' || envId === 'ket-phim') {
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#0f162b');
    g.addColorStop(0.6, '#1f2947');
    g.addColorStop(1, '#302b4b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.fillStyle = 'rgba(255,250,230,0.7)';
    for (let s = 0; s < 55; s++) {
      ctx.beginPath();
      ctx.arc((s * 197) % 1024, (s * 89) % 720, 1.5 + (s % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Crisp bright daytime anime sky
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#5bb5ea');
    g.addColorStop(0.55, '#a7def8');
    g.addColorStop(1, '#eef9fd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);

    // Bright fluffy white daytime clouds
    const puffs = [
      [220, 420, 110], [320, 390, 130], [430, 430, 100],
      [720, 340, 120], [820, 310, 135], [910, 360, 105],
    ];
    puffs.forEach(([x, y, r]) => {
      const cg = ctx.createRadialGradient(x, y - r * 0.25, r * 0.1, x, y, r);
      cg.addColorStop(0, 'rgba(255,255,255,0.96)');
      cg.addColorStop(0.7, 'rgba(232,245,255,0.85)');
      cg.addColorStop(1, 'rgba(186,226,248,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds rich, atmospheric 3D anime environments tailored to each Vietnamese scene setting!
 */
export function buildEnvironment3D(envId: SceneEnvId, tod: TimeOfDay): BuiltEnvironment3D {
  const group = new THREE.Group();
  const animatedParts: Array<(t: number) => void> = [];
  const skyTexture = createAnimeSkyTexture(envId, tod);

  // Cinematic 3-point lighting tailored to time of day
  const isNight = tod === 'dem' || envId === 'ket-phim';
  const isSunset = tod === 'chieu' || envId === 'ben-song';

  const ambientLight = new THREE.HemisphereLight(
    isNight ? '#6d7fb8' : isSunset ? '#ffd0a6' : '#d8f1ff',
    isNight ? '#2a1f2d' : isSunset ? '#754b58' : '#7ea86e',
    isNight ? 0.72 : 1.05
  );

  const keyLight = new THREE.DirectionalLight(
    isNight ? '#ffcb8a' : isSunset ? '#ffae6e' : '#fff8e8',
    isNight ? 1.15 : isSunset ? 1.55 : 1.35
  );
  keyLight.position.set(3.6, 5.2, 4.2);

  // Signature anime warm/cool rim light for glowing cheek & hair edges!
  const rimLight = new THREE.DirectionalLight(
    isNight ? '#60a5fa' : isSunset ? '#fbcfe8' : '#ffffff',
    isNight ? 0.85 : 0.7
  );
  rimLight.position.set(-3.8, 3.2, -3.5);

  group.add(ambientLight, keyLight, rimLight);

  if (envId === 'ben-song') {
    // River path foreground + shimmering twilight river + moored boat + overhanging foliage
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      createToonMaterial('#7c6753')
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0, 0.8);
    group.add(path);

    // Grassy bank edging
    [-1, 1].forEach((side) => {
      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.14, 5.2),
        createToonMaterial('#55804a')
      );
      grass.position.set(side * 3.9, 0.02, 0.5);
      group.add(grass);
    });

    // Shimmering animated twilight river behind bank
    const waterMat = createToonMaterial(isSunset ? '#8eb0c8' : '#5bb2d6');
    const water = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.08, -7.8);
    group.add(water);

    // Floating golden shimmer bars on river
    const shimmers: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.9 + (i % 3) * 0.4, 0.02, 0.1),
        new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.45 })
      );
      bar.position.set(-3 + i * 0.85, -0.05, -3.2 - (i % 4) * 1.1);
      group.add(bar);
      shimmers.push(bar);
    }

    // Moored wooden sampan boat in mid-ground
    const boat = createAnimeMesh(new THREE.BoxGeometry(2.3, 0.42, 0.9), '#8f5f39', {
      outlineScale: 1.04,
    });
    boat.position.set(1.25, 0.08, -2.5);
    boat.rotation.y = 0.15;
    group.add(boat);

    // Overhanging lush stylized tree foliage framing top left & right
    const foliagePos = [
      [-2.8, 3.1, -1.8, 1.3],
      [-1.7, 3.3, -2.1, 1.0],
      [2.9, 3.0, -1.9, 1.35],
      [1.8, 3.4, -2.3, 0.95],
    ];
    foliagePos.forEach(([x, y, z, r]) => {
      const leaf = createAnimeMesh(new THREE.DodecahedronGeometry(r, 1), '#4c7a48', {
        outlineScale: 1.04,
      });
      leaf.position.set(x, y, z);
      group.add(leaf);
    });

    // Floating sakura/magic petals drifting in sunset breeze
    const petals: THREE.Mesh[] = [];
    for (let p = 0; p < 14; p++) {
      const pt = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 6),
        new THREE.MeshBasicMaterial({
          color: p % 2 === 0 ? '#fecdd3' : '#fef08a',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      pt.position.set(-2.4 + (p * 0.39) % 4.8, 0.4 + (p * 0.47) % 2.8, -0.5 + (p % 3) * 0.4);
      group.add(pt);
      petals.push(pt);
    }

    animatedParts.push((t) => {
      boat.position.y = 0.08 + Math.sin(t * 1.8) * 0.035;
      boat.rotation.z = Math.sin(t * 1.5) * 0.02;
      shimmers.forEach((b, idx) => {
        b.position.x = -3 + idx * 0.85 + Math.sin(t * 1.4 + idx) * 0.18;
      });
      petals.forEach((pt, idx) => {
        pt.position.x += Math.sin(t * 1.2 + idx) * 0.002;
        pt.position.y = 0.3 + ((2.9 - ((t * 0.25 + idx * 0.37) % 2.9)) + 2.9) % 2.9;
        pt.rotation.z = t * 1.8 + idx;
      });
    });
  } else if (envId === 'phong-tro') {
    // Cozy warm night bedroom matching BA NĂM Ở ĐÀI & BÁT MÌ CỦA MẸ!
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), createToonMaterial('#6b5344'));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    // Back wall with cutout window framing the night skyline backdrop!
    const wallMat = createToonMaterial(isNight ? '#5c4d5e' : '#e8dccb');
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.6, 0.2), wallMat);
    leftWall.position.set(-2.6, 2.3, -2.2);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.6, 0.2), wallMat);
    rightWall.position.set(2.6, 2.3, -2.2);
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.35, 0.2), wallMat);
    topWall.position.set(0, 3.92, -2.2);
    const botWall = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4, 0.2), wallMat);
    botWall.position.set(0, 0.7, -2.2);
    group.add(leftWall, rightWall, topWall, botWall);

    // Window frame & striped curtains
    const winFrame = createAnimeMesh(new THREE.BoxGeometry(2.1, 0.09, 0.26), '#43332d', {
      outlineScale: 1.03,
    });
    winFrame.position.set(0, 1.42, -2.18);
    group.add(winFrame);

    [-1, 1].forEach((side) => {
      const curtain = createAnimeMesh(new THREE.BoxGeometry(0.46, 1.95, 0.12), '#527782', {
        outlineScale: 1.04,
      });
      curtain.position.set(side * 0.96, 2.32, -2.06);
      group.add(curtain);
    });

    // AC Unit above window (authentic Vietnamese/Taiwanese dorm detail!)
    const ac = createAnimeMesh(new THREE.BoxGeometry(1.15, 0.32, 0.26), '#d4dae4', {
      outlineScale: 1.05,
    });
    ac.position.set(-1.35, 3.35, -2.0);
    group.add(ac);

    // Red wall calendar ('12')
    const cal = createAnimeMesh(new THREE.BoxGeometry(0.42, 0.56, 0.03), '#f8fafc', {
      outlineScale: 1.06,
    });
    cal.position.set(-1.45, 2.45, -2.08);
    const calTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.04),
      createToonMaterial('#dc2626')
    );
    calTop.position.set(-1.45, 2.66, -2.07);
    group.add(cal, calTop);

    // Cozy bed with warm plaid-toned blanket on right + glowing bedside lamp on left
    const bed = createAnimeMesh(new THREE.BoxGeometry(2.1, 0.58, 1.35), '#8c5a3c', {
      outlineScale: 1.03,
    });
    bed.position.set(1.1, 0.29, -1.4);
    const blanket = createAnimeMesh(new THREE.BoxGeometry(2.02, 0.28, 1.28), '#c86058', {
      outlineScale: 1.03,
    });
    blanket.position.set(1.1, 0.62, -1.4);
    group.add(bed, blanket);

    const lampShade = createAnimeMesh(new THREE.CylinderGeometry(0.16, 0.26, 0.32, 14), '#f59e0b', {
      outlineScale: 1.06,
      emissive: '#fb923c',
      emissiveIntensity: 0.75,
    });
    lampShade.position.set(-1.32, 1.12, -1.45);
    const desk = createAnimeMesh(new THREE.BoxGeometry(0.95, 0.82, 0.72), '#7c5539', {
      outlineScale: 1.03,
    });
    desk.position.set(-1.35, 0.41, -1.45);
    const warmLamp = new THREE.PointLight('#ffb566', 2.4, 6.8);
    warmLamp.position.set(-1.1, 1.35, -0.9);
    group.add(lampShade, desk, warmLamp);
  } else if (envId === 'nha-tranh') {
    // Traditional sunlit Vietnamese countryside cottage courtyard
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), createToonMaterial('#c8a77b'));
    ground.rotation.x = -Math.PI / 2;
    group.add(ground);

    const grassPatch = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), createToonMaterial('#73ad5b'));
    grassPatch.rotation.x = -Math.PI / 2;
    grassPatch.position.set(0, 0.01, -5.5);
    group.add(grassPatch);

    // 3D Thatched Cottage (Nhà tranh vách đất)
    const houseBody = createAnimeMesh(new THREE.BoxGeometry(3.8, 2.0, 2.2), '#e3cfa9', {
      outlineScale: 1.03,
    });
    houseBody.position.set(-0.2, 1.0, -3.2);
    const roof = createAnimeMesh(new THREE.ConeGeometry(3.1, 1.55, 4), '#bd8739', {
      outlineScale: 1.03,
    });
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-0.2, 2.7, -3.2);
    const door = createAnimeMesh(new THREE.BoxGeometry(0.76, 1.35, 0.12), '#6b4226', {
      outlineScale: 1.05,
    });
    door.position.set(-0.2, 0.68, -2.08);
    group.add(houseBody, roof, door);

    // Bamboo fence posts
    for (let i = -4; i <= 4; i++) {
      const post = createAnimeMesh(new THREE.CylinderGeometry(0.055, 0.06, 0.95, 8), '#8c6939', {
        outlineScale: 1.07,
      });
      post.position.set(i * 0.65, 0.47, -1.9);
      if (Math.abs(i) > 1) group.add(post);
    }

    // Lush trees behind cottage
    [
      [-2.8, 2.2, -3.5, 1.15],
      [2.6, 2.1, -3.2, 1.25],
    ].forEach(([x, y, z, r]) => {
      const canopy = createAnimeMesh(new THREE.DodecahedronGeometry(r, 1), '#56984d', {
        outlineScale: 1.04,
      });
      canopy.position.set(x, y, z);
      group.add(canopy);
    });
  } else if (envId === 'tau-dien') {
    // Modern metro train interior (matching NÓI XẤU BẰNG TIẾNG VIỆT!)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), createToonMaterial('#d4d8e0'));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    const yellowLine = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.02, 0.22),
      createToonMaterial('#facc15')
    );
    yellowLine.position.set(0, 0.015, -1.4);
    group.add(yellowLine);

    // Back metro wall + sliding doors + windows
    const cabinBack = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 4.2, 0.18),
      createToonMaterial('#eef2f7')
    );
    cabinBack.position.set(0, 2.1, -2.0);
    const blueStripe = new THREE.Mesh(
      new THREE.BoxGeometry(9.5, 0.24, 0.2),
      createToonMaterial('#2563eb')
    );
    blueStripe.position.set(0, 3.45, -1.96);
    const doorFrame = createAnimeMesh(new THREE.BoxGeometry(1.7, 2.8, 0.22), '#cbd5e1', {
      outlineScale: 1.02,
    });
    doorFrame.position.set(0, 1.45, -1.96);
    group.add(cabinBack, blueStripe, doorFrame);

    // Overhead handrail & hanging rings
    const rail = createAnimeMesh(new THREE.CylinderGeometry(0.03, 0.03, 7, 10), '#94a3b8', {
      outlineScale: 1.08,
    });
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 2.95, -0.6);
    group.add(rail);
  } else if (envId === 'thuyen-ham') {
    // 3D Wooden riverboat deck with curved bamboo canopy (EverMind iconic boat scene!)
    const water = new THREE.Mesh(new THREE.PlaneGeometry(28, 20), createToonMaterial('#5ab5d6'));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.25, -4);
    group.add(water);

    const deck = createAnimeMesh(new THREE.BoxGeometry(6.2, 0.28, 3.6), '#b8834d', {
      outlineScale: 1.02,
    });
    deck.position.set(0, -0.14, 0.1);
    const rail = createAnimeMesh(new THREE.BoxGeometry(6.2, 0.55, 0.14), '#8a5933', {
      outlineScale: 1.03,
    });
    rail.position.set(0, 0.35, -1.6);
    // Bamboo woven curved canopy arch on left side
    const canopy = createAnimeMesh(
      new THREE.CylinderGeometry(1.55, 1.65, 2.2, 16, 1, true, 0, Math.PI),
      '#d19645',
      { outlineScale: 1.03 }
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(-2.1, 1.0, -0.2);
    group.add(deck, rail, canopy);

    animatedParts.push((t) => {
      deck.position.y = -0.14 + Math.sin(t * 1.6) * 0.025;
      rail.position.y = 0.35 + Math.sin(t * 1.6) * 0.025;
    });
  } else if (envId === 'cho-que') {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), createToonMaterial('#d1bfa1'));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);
    [-2.2, 2.2].forEach((x, idx) => {
      const awning = createAnimeMesh(
        new THREE.BoxGeometry(2.4, 0.25, 1.8),
        idx === 0 ? '#c54332' : '#2e7d5b',
        { outlineScale: 1.04 }
      );
      awning.position.set(x, 2.25, -2.2);
      awning.rotation.x = 0.22;
      group.add(awning);
    });
    for (let l = -2; l <= 2; l++) {
      const lantern = createAnimeMesh(new THREE.SphereGeometry(0.18, 12, 10), '#ef4444', {
        outlineScale: 1.07,
        emissive: '#f97316',
        emissiveIntensity: 0.7,
      });
      lantern.position.set(l * 1.05, 2.7, -1.5);
      group.add(lantern);
    }
  } else {
    // ket-phim cinematic minimal floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), createToonMaterial('#1c1e2e'));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);
  }

  return { group, skyTexture, ambientLight, keyLight, rimLight, animatedParts };
}
