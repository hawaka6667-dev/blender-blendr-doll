import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  offsetX?: number;
  offsetZ?: number;
  bustBoost?: number;
  hipBackBoost?: number;
}

/**
 * Smoothly subdivides cross-section loft rings along the longitudinal axis
 * so helical anatomical twist deformations (forearm pronation, thigh/calf torsion)
 * spiral striped textures smoothly with zero polygonal faceting.
 */
export function subdivideLoftRings(rings: LoftRing[], subdivisionsPerSpan = 4): LoftRing[] {
  if (rings.length < 2 || subdivisionsPerSpan <= 1) return rings;
  const result: LoftRing[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    for (let s = 0; s < subdivisionsPerSpan; s++) {
      const t = s / subdivisionsPerSpan;
      const smooth = t * t * (3 - 2 * t);
      result.push({
        y: THREE.MathUtils.lerp(a.y, b.y, t),
        rx: THREE.MathUtils.lerp(a.rx, b.rx, smooth),
        rz: THREE.MathUtils.lerp(a.rz, b.rz, smooth),
        offsetX: THREE.MathUtils.lerp(a.offsetX ?? 0, b.offsetX ?? 0, smooth),
        offsetZ: THREE.MathUtils.lerp(a.offsetZ ?? 0, b.offsetZ ?? 0, smooth),
        bustBoost: THREE.MathUtils.lerp(a.bustBoost ?? 0, b.bustBoost ?? 0, smooth),
        hipBackBoost: THREE.MathUtils.lerp(a.hipBackBoost ?? 0, b.hipBackBoost ?? 0, smooth),
      });
    }
  }
  result.push(rings[rings.length - 1]);
  return result;
}

/**
 * Generates an organic lofted BufferGeometry from cross-section rings.
 * v = 0 at the first ring, v = 1 at the last ring.
 */
export function createLoftedGeometry(
  rings: LoftRing[],
  radialSegments = 28,
  capBottom = true,
  capTop = true
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringCount = rings.length;
  const stride = radialSegments + 1;

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, ringCount - 1);
    const ox = ring.offsetX ?? 0;
    const oz = ring.offsetZ ?? 0;
    const bustBoost = ring.bustBoost ?? 0;
    const hipBackBoost = ring.hipBackBoost ?? 0;

    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const x = ring.rx * sinT + ox;
      let z = ring.rz * cosT + oz;

      // Subtle double-peak anime bust contour on +Z front
      if (bustBoost > 0 && cosT > 0.15) {
        const dualPeak = Math.exp(-Math.pow((Math.abs(sinT) - 0.44) / 0.32, 2));
        const frontMask = Math.pow(cosT, 1.5);
        z += bustBoost * (0.45 + 0.55 * dualPeak) * frontMask;
      }

      // Subtle glute/hip fullness on -Z back
      if (hipBackBoost > 0 && cosT < -0.1) {
        const backMask = Math.pow(-cosT, 1.4);
        const dualGlute = 0.72 + 0.28 * Math.exp(-Math.pow((Math.abs(sinT) - 0.38) / 0.34, 2));
        z -= hipBackBoost * backMask * dualGlute;
      }

      positions.push(x, ring.y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (capBottom && rings.length > 0) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(first.offsetX ?? 0, first.y, first.offsetZ ?? 0);
    uvs.push(0.5, 0);
    for (let s = 0; s < radialSegments; s++) {
      indices.push(centerIdx, s + 1, s);
    }
  }

  if (capTop && rings.length > 0) {
    const last = rings[ringCount - 1];
    const baseStart = (ringCount - 1) * stride;
    const centerIdx = positions.length / 3;
    positions.push(last.offsetX ?? 0, last.y, last.offsetZ ?? 0);
    uvs.push(0.5, 1);
    for (let s = 0; s < radialSegments; s++) {
      indices.push(centerIdx, baseStart + s, baseStart + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Soft, cute, anatomically sculpted 3D anime head (头模) with front-centered UVs (u = 0.5 at +Z).
 * Rounded youthful anime cheeks, smooth gentle V-chin (no sharp beak!), subtle eye sockets,
 * dainty upturned nose tip, and delicate lip contour.
 */
export function createSculptedHeadGeometry(
  radius = 0.136,
  widthSegs = 64,
  heightSegs = 48
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = widthSegs + 1;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = 1 - iy / heightSegs; // 1 = top, 0 = bottom
    const theta = (iy / heightSegs) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let ix = 0; ix <= widthSegs; ix++) {
      const u = ix / widthSegs;
      const phi = (u - 0.5) * Math.PI * 2; // 0 = +Z front center
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);

      let x = radius * sinTheta * sinPhi;
      let y = radius * cosTheta * 1.04;
      let z = radius * sinTheta * cosPhi;

      const frontMask = Math.max(0, cosPhi);
      const lowerMask = Math.max(0, -cosTheta);
      const absPhi = Math.abs(phi);

      // 1. Soft rounded anime cranium back fullness
      if (cosTheta > 0.08) {
        const crownBoost = Math.pow(cosTheta, 0.72) * 0.05;
        z -= radius * crownBoost * Math.max(0, -cosPhi);
      }

      // 2. Soft youthful anime cheek fullness + smooth gentle oval-V chin (no pinched spike!)
      if (lowerMask > 0) {
        const jawCurve = Math.pow(lowerMask, 1.38);
        const jawTaper = 1 - 0.28 * jawCurve * (0.35 + 0.65 * frontMask);
        x *= jawTaper;

        // Soft cute anime cheek cushion below outer eyes
        const cheekFullness =
          Math.exp(-Math.pow((absPhi - 0.58) / 0.28, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.32) / 0.24, 2)) *
          frontMask;
        x += Math.sign(sinPhi) * radius * 0.055 * cheekFullness;
        z += radius * 0.032 * cheekFullness;

        // Gentle smooth chin curve (subtle & rounded, never beak-like!)
        const chinSpot =
          Math.exp(-Math.pow(absPhi / 0.48, 2)) *
          Math.pow(lowerMask, 1.8) *
          Math.pow(frontMask, 1.35);
        y -= radius * 0.052 * chinSpot;
        z += radius * 0.042 * chinSpot;

        // Taper back underside cleanly into neck
        const backUnderside = Math.max(0, -cosPhi) * lowerMask;
        z += radius * 0.16 * backUnderside;
      }

      // 3. Gentle anime face plane + subtle eye sockets + dainty nose + delicate mouth
      if (frontMask > 0.22) {
        const faceFlat = Math.exp(-Math.pow((cosTheta + 0.06) / 0.5, 2));
        z -= radius * 0.058 * Math.pow(frontMask, 2.0) * faceFlat;

        // Twin smooth eye-socket recesses for recessed 3D anime eyeballs
        const eyeSocket =
          Math.exp(-Math.pow((absPhi - 0.39) / 0.2, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.03) / 0.14, 2)) *
          Math.pow(frontMask, 1.4);
        z -= radius * 0.065 * eyeSocket;

        // Dainty anime nose bridge & tiny upturned nose tip
        const noseBridge =
          Math.exp(-Math.pow(absPhi / 0.08, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.16) / 0.12, 2)) *
          frontMask;
        const noseTip =
          Math.exp(-Math.pow(absPhi / 0.068, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.25) / 0.058, 2)) *
          frontMask;
        z += radius * (0.036 * noseBridge + 0.068 * noseTip);
        y += radius * 0.01 * noseTip;

        // Subtle anime lip relief
        const upperLip =
          Math.exp(-Math.pow(absPhi / 0.14, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.45) / 0.04, 2)) *
          frontMask;
        const mouthGroove =
          Math.exp(-Math.pow(absPhi / 0.13, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.495) / 0.025, 2)) *
          frontMask;
        const lowerLip =
          Math.exp(-Math.pow(absPhi / 0.12, 2)) *
          Math.exp(-Math.pow((cosTheta + 0.545) / 0.042, 2)) *
          frontMask;

        z += radius * (0.022 * upperLip - 0.015 * mouthGroove + 0.02 * lowerLip);
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < widthSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      if (iy !== 0) indices.push(a, c, b);
      if (iy !== heightSegs - 1) indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted hair scalp dome with a cleanly carved forehead hairline opening
 * on the +Z front so the face, eyebrows, and crimson eyes are NEVER occluded by the scalp cap,
 * while still hugging the crown, temples, and full back of the skull smoothly.
 */
export function createHairScalpGeometry(
  radius = 0.147,
  widthSegs = 48,
  heightSegs = 28
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = widthSegs + 1;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0 = crown apex, 1 = hairline edge
    for (let ix = 0; ix <= widthSegs; ix++) {
      const u = ix / widthSegs;
      const phi = (u - 0.5) * Math.PI * 2; // 0 = +Z front forehead, ±PI = -Z back of head
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);

      // Front forehead stops high at theta = 0.34*PI (~61°, high above eyebrows/eyes!)
      // Sides sweep gently down around ears (~0.56*PI), back wraps smoothly to nape (~0.72*PI)
      const frontBlend = Math.pow(Math.max(0, cosPhi), 1.4);
      const backBlend = Math.pow(Math.max(0, -cosPhi), 1.1);
      const maxTheta = 0.56 * Math.PI - 0.22 * Math.PI * frontBlend + 0.18 * Math.PI * backBlend;
      const theta = v * maxTheta;

      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);

      // Subtle crown hair volume + gentle strand undulation
      const strandWave = 1 + 0.012 * Math.sin(phi * 16) * Math.sin(v * Math.PI);
      const rX = radius * 1.03 * strandWave;
      const rY = radius * 1.07;
      const rZ = radius * 1.05 * strandWave;

      const x = rX * sinTheta * sinPhi;
      const y = rY * cosTheta;
      const z = rZ * sinTheta * cosPhi - 0.008;

      positions.push(x, y, z);
      uvs.push(u * 2, v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < widthSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      if (iy !== 0) indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sleek, silky, continuous curved anime long-hair back curtain sheet
 * with subtle sculpted strand flutes and softly scalloped tapered tips (eliminating spiky broom cones!).
 */
export function createBackHairCurtainGeometry(
  length = 0.86,
  topHalfWidth = 0.132,
  bottomHalfWidth = 0.26,
  arcRadius = 0.095,
  widthSegs = 44,
  lengthSegs = 28,
  depthOffset = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = widthSegs + 1;

  for (let iy = 0; iy <= lengthSegs; iy++) {
    const v = iy / lengthSegs; // 0 = crown back root -> 1 = flowing hem
    for (let ix = 0; ix <= widthSegs; ix++) {
      const u = ix / widthSegs;
      const s = u * 2 - 1; // -1 (right) .. +1 (left)
      const absS = Math.abs(s);

      // Gentle graceful silhouette: longer in center, softly curved shorter on outer edges,
      // plus subtle natural layered lock scallops near the very hem (v > 0.78)
      const edgeCurve = 1.0 - 0.16 * absS * absS;
      const hemScallop =
        v > 0.72
          ? -0.048 * Math.pow((v - 0.72) / 0.28, 1.5) * Math.abs(Math.sin(s * Math.PI * 3.5))
          : 0;
      const localLen = length * (edgeCurve + hemScallop);

      const y = -v * localLen;

      // Smooth parabolic flare outward as the straight hair cascades down
      const halfW = THREE.MathUtils.lerp(topHalfWidth, bottomHalfWidth, Math.pow(v, 0.88));
      const x = s * halfW;

      // Curved wrap around the back of the head & shoulders + delicate longitudinal hair flutes
      const wrapArc = Math.cos(s * Math.PI * 0.48) * arcRadius * (1.0 - 0.28 * v);
      const backSwoop = -Math.sin(v * Math.PI * 0.65) * 0.065 - v * 0.045;
      const flute = Math.sin(s * Math.PI * 9) * 0.0065 * Math.sin(v * Math.PI * 0.9);
      const z = -wrapArc + backSwoop + flute + depthOffset;

      positions.push(x, y, z);
      uvs.push(u * 2.2, v);
    }
  }

  for (let iy = 0; iy < lengthSegs; iy++) {
    for (let ix = 0; ix < widthSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lofts a sculpted anime hair lock along a 3D Catmull-Rom curve.
 * Uses a diamond/lenticular 6-point cross-section that tapers to a crisp anime point.
 */
export function createHairStrandGeometry(
  controlPoints: THREE.Vector3[],
  maxWidth: number,
  maxThickness: number,
  segments = 18,
  twistAngle = 0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(controlPoints);
  const frames = curve.computeFrenetFrames(segments, false);

  const profile: [number, number][] = [
    [-1.0, 0.0],
    [-0.45, 0.88],
    [0.45, 0.88],
    [1.0, 0.0],
    [0.42, -0.58],
    [-0.42, -0.58],
  ];
  const pCount = profile.length;
  const stride = pCount + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const normalVec = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    const tangent = frames.tangents[i];

    const ref = Math.abs(tangent.dot(upRef)) > 0.92 ? altRef : upRef;
    sideVec.crossVectors(tangent, ref).normalize();
    normalVec.crossVectors(sideVec, tangent).normalize();

    if (twistAngle !== 0) {
      const ang = twistAngle * t;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const sx = sideVec.x * cosA + normalVec.x * sinA;
      const sy = sideVec.y * cosA + normalVec.y * sinA;
      const sz = sideVec.z * cosA + normalVec.z * sinA;
      const nx = -sideVec.x * sinA + normalVec.x * cosA;
      const ny = -sideVec.y * sinA + normalVec.y * cosA;
      const nz = -sideVec.z * sinA + normalVec.z * cosA;
      sideVec.set(sx, sy, sz);
      normalVec.set(nx, ny, nz);
    }

    const rootEase = Math.min(1, 0.65 + t * 2.5);
    const tipEase = Math.pow(Math.max(0.015, 1 - t), 0.78);
    const w = maxWidth * rootEase * tipEase;
    const th = maxThickness * rootEase * Math.pow(Math.max(0.02, 1 - t), 0.85);

    for (let j = 0; j <= pCount; j++) {
      const [px, py] = profile[j % pCount];
      const vx = pt.x + sideVec.x * px * w + normalVec.x * py * th;
      const vy = pt.y + sideVec.y * px * w + normalVec.y * py * th;
      const vz = pt.z + sideVec.z * px * w + normalVec.z * py * th;
      positions.push(vx, vy, vz);
      uvs.push(j / pCount, t);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < pCount; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted 3D ribbon bow wing (pinched at origin, flared and arched outward).
 */
export function createRibbonWingGeometry(
  length = 0.24,
  maxHeight = 0.14,
  thickness = 0.024,
  segsU = 18,
  segsV = 10
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.018);
  shape.bezierCurveTo(length * 0.25, -maxHeight * 0.35, length * 0.72, -maxHeight * 0.65, length, -maxHeight * 0.42);
  shape.bezierCurveTo(length * 1.08, -maxHeight * 0.1, length * 1.06, maxHeight * 0.25, length * 0.94, maxHeight * 0.56);
  shape.bezierCurveTo(length * 0.64, maxHeight * 0.72, length * 0.24, maxHeight * 0.38, 0, 0.018);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.35,
    bevelSize: thickness * 0.3,
    bevelSegments: 3,
    curveSegments: segsU,
    steps: segsV > 1 ? 2 : 1,
  });

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sizeX = Math.max(0.001, bb.max.x - bb.min.x);
  const sizeY = Math.max(0.001, bb.max.y - bb.min.y);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i) - thickness * 0.5;
    const nx = (x - bb.min.x) / sizeX;
    const ny = (y - bb.min.y) / sizeY;

    const archZ = -Math.sin(nx * Math.PI * 0.75) * length * 0.18;
    const inflate = 1 + 0.55 * Math.sin(nx * Math.PI) * (1 - Math.abs(ny - 0.5) * 1.4);
    pos.setXYZ(i, x, y, z * inflate + archZ);
    uv.setXY(i, nx, ny);
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a wavy ruffled lace peplum trim around the blouse waist edge.
 * Includes optional front-arch clearance so seated thighs never clip through the ruffles.
 */
export function createRuffleSkirtGeometry(
  topRadiusX = 0.118,
  topRadiusZ = 0.09,
  bottomRadiusX = 0.178,
  bottomRadiusZ = 0.145,
  height = 0.088,
  waves = 20,
  waveAmp = 0.02,
  radialSegments = 104,
  heightSegments = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = radialSegments + 1;

  for (let iy = 0; iy <= heightSegments; iy++) {
    const v = iy / heightSegments; // 0 = top waist, 1 = ruffled bottom edge
    const rx = THREE.MathUtils.lerp(topRadiusX, bottomRadiusX, Math.pow(v, 0.82));
    const rz = THREE.MathUtils.lerp(topRadiusZ, bottomRadiusZ, Math.pow(v, 0.82));
    const amp = waveAmp * Math.pow(v, 1.3);

    for (let ix = 0; ix <= radialSegments; ix++) {
      const u = ix / radialSegments;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Gentle upward arch & outward bell clearance on +Z front so raised thighs stay crisp & unclipped
      const frontFactor = Math.max(0, cosT);
      const frontLift = frontFactor * frontFactor * 0.032 * v;
      const frontFlare = frontFactor * 0.018 * v;

      const ripple = Math.sin(theta * waves) * amp + Math.cos(theta * waves * 2) * amp * 0.24;
      const verticalRipple = Math.cos(theta * waves) * amp * 0.38;

      const x = (rx + ripple + frontFlare * 0.4) * sinT;
      const z = (rz + ripple + frontFlare) * cosT;
      const y = -v * height + frontLift + verticalRipple;
      positions.push(x, y, z);
      uvs.push(u * 4, v);
    }
  }

  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ix = 0; ix < radialSegments; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates an anatomically asymmetric anime foot (sign = +1 Left, -1 Right).
 */
export function createAsymmetricFootGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const slices = [
    { z: -0.032, wIn: 0.014, wOut: 0.015, yTop: 0.010, yBot: -0.022 },
    { z: -0.014, wIn: 0.021, wOut: 0.023, yTop: 0.024, yBot: -0.030 },
    { z: 0.015, wIn: 0.016, wOut: 0.022, yTop: 0.019, yBot: -0.022 },
    { z: 0.052, wIn: 0.020, wOut: 0.025, yTop: 0.006, yBot: -0.028 },
    { z: 0.088, wIn: 0.024, wOut: 0.026, yTop: -0.005, yBot: -0.030 },
    { z: 0.114, wIn: 0.021, wOut: 0.013, yTop: -0.012, yBot: -0.028 },
    { z: 0.128, wIn: 0.008, wOut: 0.004, yTop: -0.017, yBot: -0.024 },
  ];

  const radialSegs = 22;
  const stride = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    const v = i / (slices.length - 1);
    const yMid = (s.yTop + s.yBot) * 0.5;
    const ry = (s.yTop - s.yBot) * 0.5;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const isLateral = sinT * sign >= 0;
      const rx = isLateral ? s.wOut : s.wIn;
      const x = sinT * rx + (i >= 5 ? -sign * 0.0055 : 0);
      const yFactor = cosT < 0 ? -Math.pow(-cosT, 0.72) : cosT;
      const y = yMid + yFactor * ry;

      positions.push(x, y, s.z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < slices.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const heelCenter = positions.length / 3;
  positions.push(0, -0.007, -0.034);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(heelCenter, j, j + 1);
  }

  const lastStart = (slices.length - 1) * stride;
  const toeCenter = positions.length / 3;
  positions.push(-sign * 0.006, -0.02, 0.131);
  uvs.push(0.5, 1);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(toeCenter, lastStart + j + 1, lastStart + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sleek hollowed-collar asymmetric low-cut heel pump shell (sign = +1 Left, -1 Right).
 */
export function createAsymmetricShoeShellGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const rings = [
    { yOff: -0.036, scale: 1.0 },
    { yOff: -0.024, scale: 1.05 },
    { yOff: -0.008, scale: 1.01 },
  ];
  const segs = 40;
  const stride = segs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = u * Math.PI * 2; // 0 = toe (+Z), PI = heel (-Z)
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const isFront = cosT > 0;
      const zLen = isFront ? 0.134 : 0.042;
      const z = cosT * zLen;

      const isLateral = sinT * sign >= 0;
      const baseW = isFront ? (isLateral ? 0.030 : 0.026) : 0.023;
      const waistPinch = 1 - 0.18 * Math.exp(-Math.pow((z - 0.02) / 0.035, 2));
      const toeBiasX = isFront ? -sign * 0.006 * Math.pow(cosT, 2) : 0;
      const x = (sinT * baseW * waistPinch + toeBiasX) * ring.scale;

      let y = ring.yOff;
      if (r === 2) {
        const toeCapBoost = Math.pow(Math.max(0, cosT), 2.3) * 0.016;
        const heelCounterBoost = Math.pow(Math.max(0, -cosT), 2.0) * 0.034;
        const sideDip = Math.pow(Math.abs(sinT), 1.55) * -0.016;
        y += toeCapBoost + heelCounterBoost + sideDip;
      }

      positions.push(x, y, z);
      uvs.push(u, r / (rings.length - 1));
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Toe vamp roof cap
  const vampCenterIdx = positions.length / 3;
  positions.push(-sign * 0.004, -0.002, 0.104);
  uvs.push(0.5, 0.5);
  const topRingStart = (rings.length - 1) * stride;
  for (let s = 0; s < segs; s++) {
    const thetaA = (s / segs) * Math.PI * 2;
    const thetaB = ((s + 1) / segs) * Math.PI * 2;
    if (Math.cos(thetaA) > 0.36 && Math.cos(thetaB) > 0.36) {
      indices.push(vampCenterIdx, topRingStart + s, topRingStart + s + 1);
    }
  }

  // Bottom sole floor cap
  const soleCenterIdx = positions.length / 3;
  positions.push(0, -0.037, 0.044);
  uvs.push(0.5, 0.5);
  for (let s = 0; s < segs; s++) {
    indices.push(soleCenterIdx, s + 1, s);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth organic anime palm (sign = +1 Left, -1 Right).
 */
export function createSculptedPalmGeometry(sign: 1 | -1): THREE.BufferGeometry {
  return createLoftedGeometry(
    [
      { y: -0.054, rx: 0.022, rz: 0.009, offsetX: sign * 0.001 },
      { y: -0.034, rx: 0.024, rz: 0.011, offsetX: -sign * 0.002 },
      { y: -0.015, rx: 0.021, rz: 0.011 },
      { y: 0.0, rx: 0.018, rz: 0.012 },
    ],
    20
  );
}

/**
 * Creates a sculpted 3D anime ear with helix rim and recessed inner concha (sign = +1 Left, -1 Right).
 */
export function createSculptedEarGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.022, 20, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.36;
    y *= 1.16;
    z *= 0.72;
    z -= y * 0.22;

    const isFront = z > -0.002;
    const isOuter = x * sign > 0;
    if (isFront && isOuter) {
      const distCenter = Math.hypot(y / 0.017, (z - 0.002) / 0.011);
      const hollow = Math.exp(-Math.pow(distCenter / 0.75, 2));
      x -= sign * 0.0052 * hollow;
    }

    if (y < 0) {
      const lobeFactor = Math.min(1, -y / 0.024);
      z *= 1 - 0.28 * lobeFactor;
      x *= 1 - 0.2 * lobeFactor;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a bold tapered sculpted 3D upper eyelash ribbon in local eye space (origin = eye center).
 */
export function createUpperLashRibbonGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(-sign * 0.026, -0.002, 0.009),
    new THREE.Vector3(-sign * 0.012, 0.011, 0.017),
    new THREE.Vector3(sign * 0.008, 0.013, 0.017),
    new THREE.Vector3(sign * 0.025, 0.005, 0.010),
    new THREE.Vector3(sign * 0.032, 0.009, 0.006), // bold winged outer lash flick
  ];
  return createHairStrandGeometry(pts, 0.0056, 0.0032, 16, 0);
}

/**
 * Creates a delicate 3D lower lash rim, double-eyelid crease, or eyebrow in local eye space.
 */
export function createEyeArcGeometry(
  sign: 1 | -1,
  yOffset: number,
  archHeight: number,
  radius = 0.0012,
  span = 0.023
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-sign * span, yOffset, 0.009),
    new THREE.Vector3(0, yOffset + archHeight, 0.0175),
    new THREE.Vector3(sign * span * 1.05, yOffset + archHeight * 0.15, 0.009),
  ]);
  return new THREE.TubeGeometry(curve, 14, radius, 6, false);
}

/**
 * Creates a crisp, wide, kite-profile folded cloth ribbon bow loop (matching the artist's
 * iconic tall flat-folded dark-navy/cyan bunny-ear bow instead of puffy tubes!).
 */
export function createFoldedBowLoopGeometry(
  height = 0.30,
  maxWidth = 0.175,
  loopDepth = 0.044,
  lengthSegs = 42,
  widthSegs = 10
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = widthSegs + 1;

  for (let i = 0; i <= lengthSegs; i++) {
    const v = i / lengthSegs; // 0 = front base -> 0.5 = crisp apex -> 1 = back base
    const angle = v * Math.PI * 2;
    const sinHalf = Math.sin(v * Math.PI);

    const y = Math.pow(sinHalf, 0.78) * height;
    const zBase = Math.sin(angle) * (loopDepth * 0.5) * Math.pow(sinHalf, 0.7);
    const tipArchZ = -Math.pow(sinHalf, 2.0) * 0.018;

    // Wide crisp kite/leaf silhouette: pinched at knot, wide across upper-mid, sharp sleek tip
    const apexTaper = 1 - 0.58 * Math.pow(Math.max(0, 1 - Math.abs(v - 0.5) * 4.2), 1.6);
    const basePinch = 0.20 + 0.80 * Math.pow(sinHalf, 0.48);
    const halfW = maxWidth * 0.5 * basePinch * apexTaper;

    const pleatStrength = (1 - sinHalf) * 0.006;

    for (let j = 0; j <= widthSegs; j++) {
      const u = j / widthSegs;
      const nx = u * 2 - 1;
      const x = nx * halfW;

      const camberZ = (1 - nx * nx) * 0.005 * Math.cos(angle);
      const pleatZ = Math.sin(nx * Math.PI * 3) * pleatStrength;

      positions.push(x, y, zBase + tipArchZ + camberZ + pleatZ);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a crisp 3D 5-pointed star extruded mesh for the chest star brooch.
 */
export function createFivePointStarGeometry(
  outerRadius = 0.0145,
  innerRadius = 0.0062,
  depth = 0.004
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.001,
    bevelSize: 0.0008,
    bevelSegments: 2,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a gently fluttering straight-cut cloth ribbon tail hanging downward (-Y).
 */
export function createRibbonTailGeometry(
  length = 0.30,
  topWidth = 0.044,
  bottomWidth = 0.068,
  lengthSegs = 20,
  widthSegs = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = widthSegs + 1;

  for (let i = 0; i <= lengthSegs; i++) {
    const v = i / lengthSegs;
    const y = -v * length;
    const w = THREE.MathUtils.lerp(topWidth, bottomWidth, Math.pow(v, 0.85));
    const waveZ = Math.sin(v * Math.PI * 1.35) * 0.016 - v * 0.014;
    const waveX = Math.sin(v * Math.PI * 0.8) * 0.014;

    for (let j = 0; j <= widthSegs; j++) {
      const u = j / widthSegs;
      const nx = u * 2 - 1;
      const cutY = v > 0.92 ? -Math.abs(nx) * 0.01 * ((v - 0.92) / 0.08) : 0;
      positions.push(waveX + nx * w * 0.5, y + cutY, waveZ + (1 - nx * nx) * 0.004);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
