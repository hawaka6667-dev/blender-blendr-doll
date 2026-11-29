import * as THREE from 'three';

export interface CharacterTextureSet {
  faceMap: THREE.CanvasTexture;
  irisMap: THREE.CanvasTexture;
  tightsUpperMap: THREE.CanvasTexture;
  tightsLowerMap: THREE.CanvasTexture;
  sleeveMap: THREE.CanvasTexture;
  bowMap: THREE.CanvasTexture;
  bowTailMap: THREE.CanvasTexture;
  hairMap: THREE.CanvasTexture;
  broochMap: THREE.CanvasTexture;
  turntableMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Warm porcelain anime face texture for the 3D sculpted head mesh (u = 0.5 at +Z front).
 * Eyes, winged lashes, eyebrows, nose, and lip contours are real 3D geometry;
 * this map provides rich warm peach-ivory skin, soft rosy cheek blush, subtle warm nose/eyelid
 * shading, and a delicate rose lip line matching the artist's illustration.
 */
function createFaceCanvas(): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm anime ivory-peach skin gradient
  const skinGrad = ctx.createLinearGradient(0, 0, 0, h);
  skinGrad.addColorStop(0, '#ffe9dc');
  skinGrad.addColorStop(0.45, '#ffe5d7');
  skinGrad.addColorStop(0.75, '#fbd7c7');
  skinGrad.addColorStop(1, '#f3c5b2');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeY = h * 0.51;
  const eyeOffsetX = 68;

  // Soft cool forehead hair-shadow under bangs
  const hairShadow = ctx.createRadialGradient(cx, h * 0.34, 18, cx, h * 0.34, 155);
  hairShadow.addColorStop(0, 'rgba(176, 188, 214, 0.24)');
  hairShadow.addColorStop(1, 'rgba(176, 188, 214, 0)');
  ctx.fillStyle = hairShadow;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm rose-peach eyeshadow tint around eye sockets
  [-1, 1].forEach((side) => {
    const ex = cx + side * eyeOffsetX;
    const socketTint = ctx.createRadialGradient(ex, eyeY, 10, ex, eyeY, 50);
    socketTint.addColorStop(0, 'rgba(224, 120, 122, 0.28)');
    socketTint.addColorStop(0.65, 'rgba(232, 142, 138, 0.14)');
    socketTint.addColorStop(1, 'rgba(232, 142, 138, 0)');
    ctx.fillStyle = socketTint;
    ctx.beginPath();
    ctx.arc(ex, eyeY, 50, 0, Math.PI * 2);
    ctx.fill();
  });

  // Prominent soft anime peach-pink cheek blush (distinctive in reference artwork!)
  const drawBlush = (bx: number, by: number) => {
    const grad = ctx.createRadialGradient(bx, by, 6, bx, by, 58);
    grad.addColorStop(0, 'rgba(248, 128, 128, 0.58)');
    grad.addColorStop(0.5, 'rgba(249, 150, 144, 0.32)');
    grad.addColorStop(1, 'rgba(249, 150, 144, 0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1.45, 0.78);
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBlush(cx - eyeOffsetX - 4, eyeY + 46);
  drawBlush(cx + eyeOffsetX + 4, eyeY + 46);

  // Tiny warm nose highlight shadow dot (anime nose read)
  ctx.fillStyle = 'rgba(216, 132, 122, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 48, 4.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Delicate small anime mouth line + soft lower-lip blush
  const lipY = eyeY + 90;
  const lipGlow = ctx.createRadialGradient(cx, lipY + 4, 2, cx, lipY + 4, 20);
  lipGlow.addColorStop(0, 'rgba(235, 132, 132, 0.45)');
  lipGlow.addColorStop(1, 'rgba(235, 132, 132, 0)');
  ctx.fillStyle = lipGlow;
  ctx.save();
  ctx.translate(cx, lipY + 4);
  ctx.scale(1.3, 0.55);
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(176, 94, 96, 0.85)';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 15, lipY);
  ctx.quadraticCurveTo(cx, lipY + 2.6, cx + 15, lipY - 0.5);
  ctx.stroke();

  return canvas;
}

/**
 * High-contrast 512x512 ruby-crimson anime iris texture for real 3D eyes.
 * Designed to read unmistakably crimson & luminous even at full-body camera distance.
 */
function createIrisCanvas(): HTMLCanvasElement {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const c = s / 2;

  // Deep crimson outer limbal ring -> bright ruby mid -> luminous vermilion lower crescent
  const baseGrad = ctx.createRadialGradient(c, c + 16, 18, c, c, c);
  baseGrad.addColorStop(0, '#4a040a');
  baseGrad.addColorStop(0.24, '#8f0a14');
  baseGrad.addColorStop(0.58, '#d91922');
  baseGrad.addColorStop(0.8, '#f53636');
  baseGrad.addColorStop(0.92, '#5c060c');
  baseGrad.addColorStop(1, '#240205');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, s, s);

  // Subtle radial iris filaments
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 130, 100, 0.22)' : 'rgba(35, 2, 5, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 76, Math.sin(ang) * 76);
    ctx.lineTo(Math.cos(ang) * 234, Math.sin(ang) * 234);
    ctx.stroke();
  }
  ctx.restore();

  // Bright luminous lower ruby-coral crescent (signature anime eye glow)
  const lowerGlow = ctx.createRadialGradient(c, c + 112, 16, c, c + 100, 152);
  lowerGlow.addColorStop(0, 'rgba(255, 165, 120, 0.96)');
  lowerGlow.addColorStop(0.55, 'rgba(255, 76, 60, 0.56)');
  lowerGlow.addColorStop(1, 'rgba(255, 50, 42, 0)');
  ctx.fillStyle = lowerGlow;
  ctx.beginPath();
  ctx.arc(c, c + 100, 152, 0, Math.PI * 2);
  ctx.fill();

  // Deep crisp pupil
  ctx.fillStyle = '#180205';
  ctx.beginPath();
  ctx.ellipse(c, c - 4, 86, 98, 0, 0, Math.PI * 2);
  ctx.fill();

  // Upper eyelid ambient cast shadow across top 40% of iris
  const topShadow = ctx.createLinearGradient(0, 0, 0, c + 24);
  topShadow.addColorStop(0, 'rgba(18, 2, 8, 0.88)');
  topShadow.addColorStop(0.55, 'rgba(24, 3, 10, 0.45)');
  topShadow.addColorStop(1, 'rgba(24, 3, 10, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, s, c + 24);

  // Crisp bright pure-white anime catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(c - 92, c - 78, 56, 44, -0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 246, 248, 0.94)';
  ctx.beginPath();
  ctx.arc(c + 96, c + 78, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(c - 38, c - 134, 18, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

/**
 * Deep charcoal-navy striped tights with razor-sharp thin vivid cyan vertical pinstripes.
 * When includeCyanFootGradient is true (calf), dark striped tights extend smoothly down 62%
 * of the shin before transitioning into rich saturated turquoise-cyan at the lower calf & ankle,
 * faithfully matching the reference illustration.
 */
function createStripedTightsCanvas(includeCyanFootGradient: boolean): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich deep charcoal-navy base (matches artwork's dark slate-navy tights)
  ctx.fillStyle = '#252c3e';
  ctx.fillRect(0, 0, w, h);

  // Ultra-subtle fine knit grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
  for (let x = 0; x < w; x += 6) {
    ctx.fillRect(x, 0, 2, h);
  }

  // 8 crisp, slender, vivid cyan vertical pinstripes
  const stripeCount = 8;
  const spacing = w / stripeCount;
  const stripeWidth = 13;

  for (let i = 0; i < stripeCount; i++) {
    const sx = i * spacing + spacing * 0.5 - stripeWidth * 0.5;
    // Crisp dark edge definition around stripe
    ctx.fillStyle = 'rgba(12, 16, 26, 0.45)';
    ctx.fillRect(sx - 2.5, 0, stripeWidth + 5, h);
    // Vivid turquoise-cyan pinstripe
    ctx.fillStyle = '#0dc7e6';
    ctx.fillRect(sx, 0, stripeWidth, h);
    // Bright inner filament
    ctx.fillStyle = 'rgba(135, 245, 255, 0.3)';
    ctx.fillRect(sx + stripeWidth * 0.35, 0, stripeWidth * 0.3, h);
  }

  if (includeCyanFootGradient) {
    // Canvas top (y=0) = knee (v=1), Canvas bottom (y=h) = ankle (v=0)
    // Keep crisp striped navy down past mid-shin, then blend cleanly into vivid turquoise-cyan!
    const gradStart = h * 0.56;
    const gradEnd = h * 0.80;
    const grad = ctx.createLinearGradient(0, gradStart, 0, gradEnd);
    grad.addColorStop(0, 'rgba(12, 194, 224, 0)');
    grad.addColorStop(0.55, 'rgba(12, 194, 224, 0.82)');
    grad.addColorStop(1, 'rgba(13, 196, 226, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, gradStart, w, h - gradStart);

    ctx.fillStyle = '#0dc4e2';
    ctx.fillRect(0, gradEnd, w, h - gradEnd);
  }

  return canvas;
}

/**
 * Detached arm sleeves: deep charcoal-navy with crisp longitudinal cyan stripes and wrist trim.
 */
function createSleeveCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#232a3c';
  ctx.fillRect(0, 0, w, h);

  const stripeCount = 6;
  const spacing = w / stripeCount;
  const stripeW = 10;
  for (let i = 0; i < stripeCount; i++) {
    const sx = i * spacing + spacing * 0.5 - stripeW * 0.5;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.4)';
    ctx.fillRect(sx - 2, 0, stripeW + 4, h);
    ctx.fillStyle = '#0dc7e6';
    ctx.fillRect(sx, 0, stripeW, h);
  }

  // Crisp cyan wrist cuff trim
  ctx.fillStyle = '#0fcbe8';
  ctx.fillRect(0, h - 18, w, 12);

  return canvas;
}

/**
 * Oversized upright folded head bow texture:
 * Deep charcoal-navy satin with bold, razor-crisp turquoise-cyan center stripe & transverse cross-band.
 */
function createBowCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep charcoal-navy satin base
  ctx.fillStyle = '#222839';
  ctx.fillRect(0, 0, w, h);

  // Subtle ribbon fold sheen
  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
  sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.09)');
  sheen.addColorStop(0.72, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Crisp vivid cyan longitudinal stripe up ribbon center
  const centerW = 54;
  ctx.fillStyle = '#0ac4e4';
  ctx.fillRect(w * 0.5 - centerW * 0.5, 0, centerW, h);
  ctx.fillStyle = 'rgba(155, 244, 255, 0.24)';
  ctx.fillRect(w * 0.5 - 9, 0, 18, h);

  // Bold transverse cyan cross-band across front face (v ≈ 0.31) & back face (v ≈ 0.69)
  const drawCrossBand = (centerY: number, tilt: number) => {
    ctx.save();
    ctx.translate(w * 0.5, centerY);
    ctx.rotate(tilt);
    ctx.fillStyle = '#0ac4e4';
    ctx.fillRect(-w * 0.75, -24, w * 1.5, 48);
    ctx.fillStyle = 'rgba(155, 244, 255, 0.22)';
    ctx.fillRect(-w * 0.75, -7, w * 1.5, 14);
    ctx.restore();
  };
  drawCrossBand(h * 0.31, -0.15);
  drawCrossBand(h * 0.69, 0.15);

  // Dark crisp ribbon edge border
  ctx.fillStyle = '#141926';
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);

  return canvas;
}

/**
 * Hanging ribbon tail texture: deep charcoal-navy with sharp horizontal cyan accent bars.
 */
function createBowTailCanvas(): HTMLCanvasElement {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#202637';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0ac4e4';
  ctx.fillRect(0, h * 0.64, w, 48);
  ctx.fillRect(0, h * 0.82, w, 26);

  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.22)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  return canvas;
}

/**
 * Icy silver-white anime hair texture with crisp vertical strand shading & soft blue-lavender roots/tips.
 */
function createHairCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#dae8f6');
  grad.addColorStop(0.24, '#f0f6fc');
  grad.addColorStop(0.45, '#e2edf9');
  grad.addColorStop(0.78, '#c8daf0');
  grad.addColorStop(1, '#b5cbe6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine silky anime hair strand lines so hair reads sculpted and layered rather than flat white
  for (let i = 0; i < 120; i++) {
    const x = (i / 120) * w;
    if (i % 5 === 0) {
      ctx.fillStyle = 'rgba(118, 146, 186, 0.34)';
      ctx.fillRect(x, 0, 2.5, h);
    } else if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(148, 174, 210, 0.22)';
      ctx.fillRect(x, 0, 1.8, h);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.fillRect(x, 0, 1.6, h);
    }
  }

  // Subtle anime angel-ring specular band
  const halo = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.33);
  halo.addColorStop(0, 'rgba(255,255,255,0)');
  halo.addColorStop(0.5, 'rgba(255,255,255,0.48)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, h * 0.2, w, h * 0.13);

  return canvas;
}

/**
 * Round glossy black enamel brooch with glowing cyan 5-pointed star.
 */
function createBroochCanvas(): HTMLCanvasElement {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const c = s / 2;

  const bg = ctx.createRadialGradient(c - 40, c - 40, 16, c, c, c);
  bg.addColorStop(0, '#1f283b');
  bg.addColorStop(0.55, '#0e121c');
  bg.addColorStop(1, '#07090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  const glow = ctx.createRadialGradient(c, c, 12, c, c, 145);
  glow.addColorStop(0, 'rgba(26, 218, 248, 0.55)');
  glow.addColorStop(1, 'rgba(26, 218, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c, c, 145, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(c, c + 6);
  ctx.beginPath();
  const outerR = 112;
  const innerR = 48;
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#1ce0fa';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(c - 75, c - 80, 40, 20, -0.65, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function createTurntableCanvas(): HTMLCanvasElement {
  const s = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const c = s / 2;

  ctx.clearRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= s; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }

  const radii = [120, 240, 360, 470];
  radii.forEach((r, idx) => {
    ctx.strokeStyle = idx === 1 ? 'rgba(20, 194, 224, 0.28)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = idx === 1 ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(239, 100, 108, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(40, c);
  ctx.lineTo(s - 40, c);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(20, 194, 224, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(c, 40);
  ctx.lineTo(c, s - 40);
  ctx.stroke();

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(c, c, s * 0.16, c, c, s * 0.49);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.75, 'rgba(0,0,0,0.7)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, s, s);
  ctx.globalCompositeOperation = 'source-over';

  return canvas;
}

function createContactShadowCanvas(): HTMLCanvasElement {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const c = s / 2;

  const grad = ctx.createRadialGradient(c, c, 12, c, c, c * 0.92);
  grad.addColorStop(0, 'rgba(4, 7, 14, 0.62)');
  grad.addColorStop(0.45, 'rgba(6, 10, 18, 0.32)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  return canvas;
}

export function createCharacterTextures(maxAnisotropy: number): CharacterTextureSet {
  const faceMap = configureColorTexture(
    createFaceCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const irisMap = configureColorTexture(
    createIrisCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const tightsUpperMap = configureColorTexture(
    createStripedTightsCanvas(false),
    maxAnisotropy,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping
  );
  const tightsLowerMap = configureColorTexture(
    createStripedTightsCanvas(true),
    maxAnisotropy,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping
  );
  const sleeveMap = configureColorTexture(
    createSleeveCanvas(),
    maxAnisotropy,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping
  );
  const bowMap = configureColorTexture(
    createBowCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const bowTailMap = configureColorTexture(
    createBowTailCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const hairMap = configureColorTexture(
    createHairCanvas(),
    maxAnisotropy,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping
  );
  const broochMap = configureColorTexture(
    createBroochCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const turntableMap = configureColorTexture(
    createTurntableCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const contactShadowMap = configureColorTexture(
    createContactShadowCanvas(),
    maxAnisotropy,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );

  return {
    faceMap,
    irisMap,
    tightsUpperMap,
    tightsLowerMap,
    sleeveMap,
    bowMap,
    bowTailMap,
    hairMap,
    broochMap,
    turntableMap,
    contactShadowMap,
    dispose: () => {
      faceMap.dispose();
      irisMap.dispose();
      tightsUpperMap.dispose();
      tightsLowerMap.dispose();
      sleeveMap.dispose();
      bowMap.dispose();
      bowTailMap.dispose();
      hairMap.dispose();
      broochMap.dispose();
      turntableMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
