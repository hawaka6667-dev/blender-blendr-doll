import * as THREE from 'three';
import {
  CharacterParams,
  createDefaultLimbAdjustments,
  LimbAdjustments,
  LimbId,
  MeshStats,
  PartVisibility,
  PosePreset,
  ShadingMode,
} from '../types/model';
import {
  createAsymmetricFootGeometry,
  createAsymmetricShoeShellGeometry,
  createBackHairCurtainGeometry,
  createEyeArcGeometry,
  createFivePointStarGeometry,
  createFoldedBowLoopGeometry,
  createHairScalpGeometry,
  createHairStrandGeometry,
  createLoftedGeometry,
  createRibbonTailGeometry,
  createRibbonWingGeometry,
  createRuffleSkirtGeometry,
  createSculptedEarGeometry,
  createSculptedHeadGeometry,
  createSculptedPalmGeometry,
  createUpperLashRibbonGeometry,
  subdivideLoftRings,
} from './geometryHelpers';
import { CharacterTextureSet } from './textures';

interface JointPose {
  pos?: [number, number, number];
  rot: [number, number, number];
}

interface LimbTwistSpec {
  rightArmUpper: number;
  rightArmLower: number;
  leftArmUpper: number;
  leftArmLower: number;
  rightLegUpper: number;
  rightLegLower: number;
  leftLegUpper: number;
  leftLegLower: number;
}

interface FullPoseSpec {
  pelvis: JointPose;
  torso: JointPose;
  neck: JointPose;
  head: JointPose;
  leftShoulder: JointPose;
  leftElbow: JointPose;
  leftWrist: JointPose;
  rightShoulder: JointPose;
  rightElbow: JointPose;
  rightWrist: JointPose;
  leftHip: JointPose;
  leftKnee: JointPose;
  leftAnkle: JointPose;
  rightHip: JointPose;
  rightKnee: JointPose;
  rightAnkle: JointPose;
  twists: LimbTwistSpec;
  rightShoeSlip: number; // 0 = snug, 1 = playful toe-hinged slipping heel on upper crossed RIGHT foot
  hairSway: [number, number, number];
}

/**
 * Anatomically calibrated pose library (right-handed Y-up: +X = Character Left, -X = Character Right, +Z = Front).
 * Tuned directly against the artist's illustration:
 * - Aloof slightly tilted-up chin gaze with open crimson eyes
 * - Right arm extending out-down then angling up-left holding compact pistol with helical striped sleeve twist
 * - Left arm tucked up behind raised right knee with delicate curled hand
 * - Right thigh crossed high OVER left thigh, right pump hinging playfully off the heel while toes stay cupped
 */
const POSE_LIBRARY: Record<PosePreset, FullPoseSpec> = {
  artwork: {
    pelvis: { pos: [-0.20, 0.56, 0.02], rot: [-0.14, 0.68, 0.34] },
    torso: { rot: [-0.04, -0.52, 0.06] },
    neck: { rot: [-0.04, -0.10, -0.10] },
    head: { rot: [-0.10, -0.12, -0.22] },
    rightShoulder: { rot: [0.06, -0.16, -0.44] },
    rightElbow: { rot: [-0.18, 0.0, -1.62] },
    rightWrist: { rot: [0.10, 0.0, 0.14] },
    leftShoulder: { rot: [-1.42, -0.16, 0.38] },
    leftElbow: { rot: [-0.76, 0.0, 0.42] },
    leftWrist: { rot: [0.42, 0.0, -0.22] },
    rightHip: { rot: [-2.22, 0.06, 0.24] },
    rightKnee: { rot: [0.94, 0, 0] },
    rightAnkle: { rot: [0.58, 0.0, -0.04] },
    leftHip: { rot: [-1.58, -0.06, -0.08] },
    leftKnee: { rot: [1.38, 0, 0] },
    leftAnkle: { rot: [0.52, 0.0, 0.04] },
    twists: {
      rightArmUpper: 0.30,
      rightArmLower: 1.05, // helical forearm pronation spiral matching illustration sleeve stripes
      leftArmUpper: -0.24,
      leftArmLower: -0.68,
      rightLegUpper: 0.46, // helical tights twist across upper crossed thigh
      rightLegLower: 0.34,
      leftLegUpper: -0.30,
      leftLegLower: -0.24,
    },
    rightShoeSlip: 1.0,
    hairSway: [0.10, 0.04, -0.22],
  },
  apose: {
    pelvis: { pos: [0, 0.875, 0], rot: [0, 0, 0] },
    torso: { rot: [0, 0, 0] },
    neck: { rot: [0, 0, 0] },
    head: { rot: [0.0, 0, 0] },
    rightShoulder: { rot: [0, 0, -0.58] },
    rightElbow: { rot: [-0.08, 0, 0] },
    rightWrist: { rot: [0, 0, 0] },
    leftShoulder: { rot: [0, 0, 0.58] },
    leftElbow: { rot: [-0.08, 0, 0] },
    leftWrist: { rot: [0, 0, 0] },
    rightHip: { rot: [0, 0, -0.045] },
    rightKnee: { rot: [0.02, 0, 0] },
    rightAnkle: { rot: [-0.02, 0, 0.045] },
    leftHip: { rot: [0, 0, 0.045] },
    leftKnee: { rot: [0.02, 0, 0] },
    leftAnkle: { rot: [-0.02, 0, -0.045] },
    twists: {
      rightArmUpper: 0,
      rightArmLower: 0,
      leftArmUpper: 0,
      leftArmLower: 0,
      rightLegUpper: 0,
      rightLegLower: 0,
      leftLegUpper: 0,
      leftLegLower: 0,
    },
    rightShoeSlip: 0.0,
    hairSway: [0.04, 0, 0],
  },
  showcase: {
    pelvis: { pos: [0, 0.865, 0], rot: [0.03, -0.22, -0.05] },
    torso: { rot: [-0.04, 0.16, 0.06] },
    neck: { rot: [0.02, 0.06, -0.04] },
    head: { rot: [-0.02, 0.08, -0.06] },
    rightShoulder: { rot: [-0.36, 0.12, -0.32] },
    rightElbow: { rot: [-0.88, 0.0, -0.22] },
    rightWrist: { rot: [0.08, 0.0, 0.08] },
    leftShoulder: { rot: [0.12, -0.08, 0.42] },
    leftElbow: { rot: [-0.68, 0.0, -0.34] },
    leftWrist: { rot: [0.12, 0.0, -0.22] },
    rightHip: { rot: [-0.08, -0.08, -0.04] },
    rightKnee: { rot: [0.06, 0, 0] },
    rightAnkle: { rot: [0.02, 0.0, 0.04] },
    leftHip: { rot: [0.06, 0.16, 0.08] },
    leftKnee: { rot: [0.14, 0, 0] },
    leftAnkle: { rot: [-0.12, 0.0, -0.06] },
    twists: {
      rightArmUpper: 0.18,
      rightArmLower: 0.46,
      leftArmUpper: -0.22,
      leftArmLower: -0.42,
      rightLegUpper: -0.1,
      rightLegLower: -0.08,
      leftLegUpper: 0.16,
      leftLegLower: 0.12,
    },
    rightShoeSlip: 0.0,
    hairSway: [0.08, 0.06, 0.04],
  },
};

export interface CharacterRigController {
  root: THREE.Group;
  stats: MeshStats;
  update: (
    delta: number,
    pose: PosePreset,
    params: CharacterParams,
    visibility: PartVisibility,
    limbAdjustments?: LimbAdjustments
  ) => boolean;
  setShadingMode: (mode: ShadingMode, wireframe: boolean) => void;
  dispose: () => void;
}

interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

interface TwistDeformer {
  apply: (angleRad: number) => void;
}

/**
 * Zero-GC real-time anatomical axial twist deformer (Blender B-Bone / Twist-Bone style).
 * Smoothly twists vertices & normals around the limb's longitudinal Y-axis from proximal (t=0, fixed)
 * to distal (t=1, full twist angle), causing striped textures to spiral helically with zero seam gaps.
 */
function createLimbTwistDeformer(
  geometry: THREE.BufferGeometry,
  yProximal: number,
  yDistal: number
): TwistDeformer {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const restPos = new Float32Array(posAttr.array as Float32Array);
  const restNorm = new Float32Array(normAttr.array as Float32Array);
  const count = posAttr.count;
  const weights = new Float32Array(count);
  const span = Math.max(0.0001, yProximal - yDistal);

  for (let i = 0; i < count; i++) {
    const y0 = restPos[i * 3 + 1];
    const t = THREE.MathUtils.clamp((yProximal - y0) / span, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    weights[i] = 0.38 * t + 0.62 * smooth;
  }

  let lastApplied = Number.NaN;

  return {
    apply(angleRad: number) {
      if (Math.abs(angleRad - lastApplied) < 0.0005) return;
      lastApplied = angleRad;

      const posArr = posAttr.array as Float32Array;
      const normArr = normAttr.array as Float32Array;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const a = angleRad * weights[i];
        const c = Math.cos(a);
        const s = Math.sin(a);

        // Right-handed Y-axis rotation matching Three.js Object3D.rotation.y
        const x0 = restPos[idx];
        const z0 = restPos[idx + 2];
        posArr[idx] = x0 * c + z0 * s;
        posArr[idx + 2] = -x0 * s + z0 * c;

        const nx0 = restNorm[idx];
        const nz0 = restNorm[idx + 2];
        normArr[idx] = nx0 * c + nz0 * s;
        normArr[idx + 2] = -nx0 * s + nz0 * c;
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    },
  };
}

export function buildAnimeCharacter(textures: CharacterTextureSet): CharacterRigController {
  const root = new THREE.Group();
  root.name = 'AnimeCharacter_Root';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const meshMaterialPairs: { mesh: THREE.Mesh; pbrMaterial: THREE.Material }[] = [];
  const explodableParts: ExplodablePart[] = [];
  const rigGuideObjects: THREE.Object3D[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- Studio Physically-Based Anime Figurine Materials (rich contrast, never washed out) ---
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffdfd0,
      roughness: 0.58,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xffc6b8),
    })
  );

  const faceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.faceMap,
      roughness: 0.48,
      metalness: 0.0,
      sheen: 0.16,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(0xffccc2),
    })
  );

  const lashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x24161e,
      roughness: 0.48,
      metalness: 0.0,
    })
  );

  const eyelidCreaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xac6e6c,
      roughness: 0.65,
      metalness: 0.0,
    })
  );

  const eyebrowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a9ab2,
      roughness: 0.55,
      metalness: 0.0,
    })
  );

  const scleraMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfffafb,
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    })
  );

  const irisMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.irisMap,
      roughness: 0.1,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissive: new THREE.Color(0x45060b),
      emissiveIntensity: 0.42,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.hairMap,
      roughness: 0.42,
      metalness: 0.04,
      sheen: 0.55,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0xc8e4ff),
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
      side: THREE.DoubleSide,
    })
  );

  const hairInnerMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc9dcf2,
      map: textures.hairMap,
      roughness: 0.52,
      metalness: 0.02,
      sheen: 0.4,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xa6c4ec),
      side: THREE.DoubleSide,
    })
  );

  const bowMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.bowMap,
      roughness: 0.52,
      metalness: 0.04,
      sheen: 0.35,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color(0x30bdd6),
      side: THREE.DoubleSide,
    })
  );

  const bowTailMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.bowTailMap,
      roughness: 0.54,
      metalness: 0.04,
      sheen: 0.3,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0x30bdd6),
      side: THREE.DoubleSide,
    })
  );

  const blouseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f6fb,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.35,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xd2dff4),
    })
  );

  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbdb5cc,
      roughness: 0.74,
      metalness: 0.0,
    })
  );

  const azureBowMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e7ae6,
      roughness: 0.46,
      metalness: 0.04,
      sheen: 0.45,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0x4ebcff),
    })
  );

  const broochEnamelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x101520,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    })
  );

  const silverMetalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbcc7d6,
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.25,
    })
  );

  const cyanAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ec4e4,
      roughness: 0.34,
      metalness: 0.08,
      emissive: new THREE.Color(0x064c5c),
      emissiveIntensity: 0.45,
    })
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a3142,
      roughness: 0.66,
      metalness: 0.08,
    })
  );

  const ruffleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x343b4d,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const tightsUpperMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.tightsUpperMap,
      roughness: 0.56,
      metalness: 0.02,
      sheen: 0.26,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color(0x38b4cc),
    })
  );

  const tightsLowerMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.tightsLowerMap,
      roughness: 0.52,
      metalness: 0.02,
      sheen: 0.3,
      sheenRoughness: 0.54,
      sheenColor: new THREE.Color(0x4acbe2),
    })
  );

  const cyanFootMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ec0de,
      roughness: 0.5,
      metalness: 0.02,
      sheen: 0.32,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0x6de4f8),
    })
  );

  const sleeveMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.sleeveMap,
      roughness: 0.54,
      metalness: 0.02,
      sheen: 0.26,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0x38b4cc),
    })
  );

  const shoeLeatherMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b2030,
      roughness: 0.26,
      metalness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    })
  );

  const gunmetalSlideMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x353c4a,
      roughness: 0.3,
      metalness: 0.82,
      anisotropy: 0.45,
    })
  );

  const gunGripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d222c,
      roughness: 0.68,
      metalness: 0.2,
    })
  );

  const rigLeftMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      depthTest: false,
      transparent: true,
      opacity: 0.85,
    })
  );
  const rigRightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      wireframe: true,
      depthTest: false,
      transparent: true,
      opacity: 0.85,
    })
  );

  const clayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb9b4ae,
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );

  const normalMat = trackMat(
    new THREE.MeshNormalMaterial({
      side: THREE.DoubleSide,
    })
  );

  const registerMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    castShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    meshMaterialPairs.push({ mesh, pbrMaterial: mat });
    return mesh;
  };

  const registerExplodable = (obj: THREE.Object3D, offset: [number, number, number]) => {
    explodableParts.push({
      object: obj,
      basePos: obj.position.clone(),
      explodeOffset: new THREE.Vector3(offset[0], offset[1], offset[2]),
    });
  };

  const boneJointGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
  const addBoneGuide = (parent: THREE.Object3D, side: 'left' | 'right', lengthY: number) => {
    const mat = side === 'left' ? rigLeftMat : rigRightMat;
    const boneGroup = new THREE.Group();
    boneGroup.visible = false;
    boneGroup.renderOrder = 20;

    const jointBall = new THREE.Mesh(boneJointGeo, mat);
    jointBall.renderOrder = 20;
    boneGroup.add(jointBall);

    if (Math.abs(lengthY) > 0.01) {
      const coneGeo = trackGeo(new THREE.ConeGeometry(0.024, Math.abs(lengthY), 4));
      if (lengthY < 0) coneGeo.rotateX(Math.PI);
      coneGeo.translate(0, lengthY * 0.5, 0);
      const cone = new THREE.Mesh(coneGeo, mat);
      cone.renderOrder = 20;
      boneGroup.add(cone);
    }

    parent.add(boneGroup);
    rigGuideObjects.push(boneGroup);
  };

  // =========================================================================
  // 1. PELVIS & LOWER HIPS (Plump Striped Navy Tights)
  // =========================================================================
  const pelvisPivot = new THREE.Group();
  pelvisPivot.name = 'Rig_Pelvis';
  root.add(pelvisPivot);

  const pelvisGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: -0.115, rx: 0.122, rz: 0.094, hipBackBoost: 0.026 },
        { y: -0.058, rx: 0.152, rz: 0.112, hipBackBoost: 0.042 },
        { y: 0.0, rx: 0.146, rz: 0.106, hipBackBoost: 0.026 },
        { y: 0.055, rx: 0.12, rz: 0.088, hipBackBoost: 0.008 },
      ],
      36
    )
  );
  const pelvisMesh = registerMesh(pelvisGeo, tightsUpperMat, 'Mesh_Pelvis_Tights');
  pelvisPivot.add(pelvisMesh);

  // =========================================================================
  // 2. TORSO / WHITE BLOUSE / RUFFLED PEPLUM / COLLAR / AZURE BOW & 3D STAR BROOCH
  // =========================================================================
  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'Rig_Torso';
  torsoPivot.position.set(0, 0.036, 0);
  pelvisPivot.add(torsoPivot);

  const blouseGroup = new THREE.Group();
  blouseGroup.name = 'Part_WhiteBlouse';
  torsoPivot.add(blouseGroup);

  const torsoGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: -0.02, rx: 0.116, rz: 0.086 },
        { y: 0.06, rx: 0.094, rz: 0.072 }, // slender anime waist
        { y: 0.14, rx: 0.108, rz: 0.082 },
        { y: 0.22, rx: 0.125, rz: 0.09, bustBoost: 0.044 },
        { y: 0.29, rx: 0.129, rz: 0.082, bustBoost: 0.024 },
        { y: 0.34, rx: 0.132, rz: 0.072 },
        { y: 0.37, rx: 0.066, rz: 0.056 },
      ],
      36
    )
  );
  const torsoMesh = registerMesh(torsoGeo, blouseMat, 'Mesh_Torso_Blouse');
  blouseGroup.add(torsoMesh);

  // Three-tier dark charcoal ruffled waist peplum mounted cleanly on torso hem (zero thigh clipping!)
  const rufflesGroup = new THREE.Group();
  rufflesGroup.name = 'Part_WaistRuffles';
  rufflesGroup.position.set(0, 0.024, 0);
  torsoPivot.add(rufflesGroup);

  const outerRuffleGeo = trackGeo(
    createRuffleSkirtGeometry(0.112, 0.084, 0.172, 0.138, 0.074, 20, 0.02, 104, 6)
  );
  const midRuffleGeo = trackGeo(
    createRuffleSkirtGeometry(0.114, 0.086, 0.162, 0.130, 0.094, 24, 0.017, 104, 6)
  );
  const laceEdgeGeo = trackGeo(
    createRuffleSkirtGeometry(0.118, 0.09, 0.154, 0.122, 0.110, 28, 0.014, 104, 5)
  );
  const outerRuffle = registerMesh(outerRuffleGeo, ruffleMat, 'Mesh_Ruffle_Outer');
  const midRuffle = registerMesh(midRuffleGeo, darkTrimMat, 'Mesh_Ruffle_Mid');
  midRuffle.rotation.y = Math.PI / 24;
  const laceEdge = registerMesh(laceEdgeGeo, ruffleMat, 'Mesh_Ruffle_Lace');
  laceEdge.rotation.y = Math.PI / 14;
  rufflesGroup.add(outerRuffle, midRuffle, laceEdge);
  registerExplodable(rufflesGroup, [0, -0.06, 0.12]);

  // Two crisp dark-rimmed vivid cyan oval front buttons seated cleanly ON the blouse front
  const buttonRingGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 22));
  const buttonCoreGeo = trackGeo(new THREE.CylinderGeometry(0.010, 0.010, 0.0088, 22));
  [
    { y: 0.195, z: 0.114, tiltX: -0.22 },
    { y: 0.132, z: 0.092, tiltX: -0.10 },
  ].forEach((bSpec, idx) => {
    const btnGroup = new THREE.Group();
    btnGroup.name = `Mesh_BlouseButton_${idx + 1}`;
    btnGroup.position.set(0, bSpec.y, bSpec.z);
    btnGroup.rotation.x = Math.PI / 2 + bSpec.tiltX;
    btnGroup.scale.set(1.28, 1, 0.78);
    const ring = registerMesh(buttonRingGeo, darkTrimMat, `Mesh_ButtonRim_${idx + 1}`);
    const core = registerMesh(buttonCoreGeo, cyanAccentMat, `Mesh_ButtonCore_${idx + 1}`);
    btnGroup.add(ring, core);
    blouseGroup.add(btnGroup);
  });

  // High lavender-grey mock collar
  const collarGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: 0.355, rx: 0.065, rz: 0.056 },
        { y: 0.382, rx: 0.056, rz: 0.052 },
        { y: 0.405, rx: 0.054, rz: 0.051 },
      ],
      28,
      false,
      false
    )
  );
  const collarMesh = registerMesh(collarGeo, collarMat, 'Mesh_HighCollar');
  const collarRimGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.0032, 10, 28));
  const collarRim = registerMesh(collarRimGeo, blouseMat, 'Mesh_CollarTopTrim');
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.y = 0.404;
  blouseGroup.add(collarMesh, collarRim);

  // Vivid royal-azure bow tie + real 3D glossy black enamel & glowing cyan 5-pointed star brooch
  const collarBowGroup = new THREE.Group();
  collarBowGroup.name = 'Part_CollarBowBrooch';
  collarBowGroup.position.set(0, 0.342, 0.076);
  torsoPivot.add(collarBowGroup);

  const smallBowWingGeo = trackGeo(createRibbonWingGeometry(0.084, 0.056, 0.016, 16, 4));
  const cBowRight = registerMesh(smallBowWingGeo, azureBowMat, 'Mesh_CollarBow_Right');
  cBowRight.position.set(0.01, 0.004, 0);
  cBowRight.rotation.set(0.12, -0.22, 0.08);

  const cBowLeft = registerMesh(smallBowWingGeo, azureBowMat, 'Mesh_CollarBow_Left');
  cBowLeft.position.set(-0.01, 0.004, 0);
  cBowLeft.scale.x = -1;
  cBowLeft.rotation.set(0.12, 0.22, -0.08);

  const smallTailGeo = trackGeo(createRibbonWingGeometry(0.062, 0.036, 0.01, 12, 2));
  const cTailR = registerMesh(smallTailGeo, azureBowMat, 'Mesh_CollarTail_Right');
  cTailR.position.set(0.008, -0.012, -0.004);
  cTailR.rotation.set(0.2, -0.15, -0.95);

  const cTailL = registerMesh(smallTailGeo, azureBowMat, 'Mesh_CollarTail_Left');
  cTailL.position.set(-0.008, -0.012, -0.004);
  cTailL.scale.x = -1;
  cTailL.rotation.set(0.2, 0.15, 0.95);

  // Real 3D metallic silver bezel + glossy dark enamel cabochon + 3D glowing cyan 5-pointed star
  const bezelGeo = trackGeo(new THREE.TorusGeometry(0.027, 0.005, 14, 34));
  const broochBezel = registerMesh(bezelGeo, silverMetalMat, 'Mesh_StarBrooch_Bezel');
  broochBezel.position.set(0, 0.005, 0.015);

  const enamelDomeGeo = trackGeo(new THREE.SphereGeometry(0.0255, 24, 18));
  enamelDomeGeo.scale(1.0, 1.0, 0.36);
  const enamelDome = registerMesh(enamelDomeGeo, broochEnamelMat, 'Mesh_StarBrooch_Enamel');
  enamelDome.position.set(0, 0.005, 0.012);

  const starGeo = trackGeo(createFivePointStarGeometry(0.015, 0.0064, 0.0038));
  const starMesh = registerMesh(starGeo, cyanAccentMat, 'Mesh_StarBrooch_CyanStar');
  starMesh.position.set(0, 0.004, 0.0185);

  collarBowGroup.add(cBowRight, cBowLeft, cTailR, cTailL, broochBezel, enamelDome, starMesh);
  registerExplodable(collarBowGroup, [0, 0.04, 0.16]);

  // =========================================================================
  // 3. DELICATE NECK, SCULPTED ANIME HEAD + VIVID 3D RUBY EYES, SLEEK HAIR & KITE BOW
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.name = 'Rig_Neck';
  neckPivot.position.set(0, 0.39, 0.002);
  torsoPivot.add(neckPivot);

  const neckGeo = trackGeo(
    createLoftedGeometry(
      [
        { y: -0.012, rx: 0.044, rz: 0.043 },
        { y: 0.026, rx: 0.039, rz: 0.04 },
        { y: 0.064, rx: 0.041, rz: 0.043 },
      ],
      24
    )
  );
  const neckMesh = registerMesh(neckGeo, skinMat, 'Mesh_Neck');
  neckPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.name = 'Rig_Head';
  headPivot.position.set(0, 0.056, 0.006);
  neckPivot.add(headPivot);

  const headScaleGroup = new THREE.Group();
  headScaleGroup.name = 'Part_HeadAssembly';
  headPivot.add(headScaleGroup);

  // Cute lush anime sculpted 3D head (smooth cheeks, soft chin, sculpted eye sockets & nose)
  const headGeo = trackGeo(createSculptedHeadGeometry(0.136, 64, 48));
  const headMesh = registerMesh(headGeo, faceMat, 'Mesh_AnimeHead');
  headMesh.position.set(0, 0.128, 0);
  headScaleGroup.add(headMesh);

  // Large, expressive, 100% unobstructed 3D Crimson-Ruby Anime Eyes!
  const scleraGeo = trackGeo(
    new THREE.SphereGeometry(0.0285, 24, 18, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.44)
  );
  scleraGeo.rotateY(Math.PI / 2);
  scleraGeo.scale(1.14, 0.74, 0.50);

  const irisGeo = trackGeo(
    new THREE.SphereGeometry(0.0195, 28, 20, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.22, Math.PI * 0.56)
  );
  irisGeo.rotateY(Math.PI / 2);
  {
    const iPos = irisGeo.attributes.position;
    const iUv = irisGeo.attributes.uv;
    for (let i = 0; i < iPos.count; i++) {
      const ix = iPos.getX(i);
      const iy = iPos.getY(i);
      iUv.setXY(i, 0.5 + ix / 0.034, 0.5 + iy / 0.034);
    }
    iUv.needsUpdate = true;
  }
  irisGeo.scale(1.0, 0.88, 0.42);

  const buildAnimeEye = (side: 'left' | 'right') => {
    const sign: 1 | -1 = side === 'left' ? 1 : -1;
    const label = side === 'left' ? 'Left' : 'Right';

    const eyeGroup = new THREE.Group();
    eyeGroup.name = `Part_AnimeEye_${label}`;
    eyeGroup.position.set(sign * 0.050, 0.122, 0.109);
    eyeGroup.rotation.set(0.02, sign * 0.28, -sign * 0.04);
    headScaleGroup.add(eyeGroup);

    const sclera = registerMesh(scleraGeo, scleraMat, `Mesh_EyeSclera_${label}`, false);
    eyeGroup.add(sclera);

    const iris = registerMesh(irisGeo, irisMat, `Mesh_EyeIris_${label}`, false);
    iris.position.set(-sign * 0.001, -0.001, 0.0086);
    eyeGroup.add(iris);

    const upperLashGeo = trackGeo(createUpperLashRibbonGeometry(sign));
    const upperLash = registerMesh(upperLashGeo, lashMat, `Mesh_UpperLash_${label}`, false);
    eyeGroup.add(upperLash);

    const lowerLashGeo = trackGeo(createEyeArcGeometry(sign, -0.011, -0.0028, 0.0013, 0.022));
    const lowerLash = registerMesh(lowerLashGeo, lashMat, `Mesh_LowerLash_${label}`, false);
    eyeGroup.add(lowerLash);

    const creaseGeo = trackGeo(createEyeArcGeometry(sign, 0.017, 0.0046, 0.00095, 0.022));
    const crease = registerMesh(creaseGeo, eyelidCreaseMat, `Mesh_EyelidCrease_${label}`, false);
    eyeGroup.add(crease);

    const browGeo = trackGeo(createEyeArcGeometry(sign, 0.029, 0.0048, 0.0018, 0.024));
    const brow = registerMesh(browGeo, eyebrowMat, `Mesh_Eyebrow_${label}`, false);
    brow.position.z = 0.003;
    eyeGroup.add(brow);
  };

  buildAnimeEye('left');
  buildAnimeEye('right');

  // Sculpted 3D anime ears
  const leftEarGeo = trackGeo(createSculptedEarGeometry(1));
  const rightEarGeo = trackGeo(createSculptedEarGeometry(-1));
  const leftEar = registerMesh(leftEarGeo, skinMat, 'Mesh_Ear_Left');
  leftEar.position.set(0.129, 0.108, -0.012);
  leftEar.rotation.set(0.05, 0.22, -0.06);
  const rightEar = registerMesh(rightEarGeo, skinMat, 'Mesh_Ear_Right');
  rightEar.position.set(-0.129, 0.108, -0.012);
  rightEar.rotation.set(0.05, -0.22, 0.06);
  headScaleGroup.add(leftEar, rightEar);

  // --- Open-Forehead Hair Scalp Cap & Airy Parted Anime Bangs (Eyes 100% Open & Clear!) ---
  const hairVolumeGroup = new THREE.Group();
  hairVolumeGroup.name = 'Part_FrontHair';
  headScaleGroup.add(hairVolumeGroup);

  const scalpCapGeo = trackGeo(createHairScalpGeometry(0.147, 48, 28));
  const scalpCap = registerMesh(scalpCapGeo, hairMat, 'Mesh_Hair_ScalpCap');
  scalpCap.position.set(0, 0.132, 0);
  hairVolumeGroup.add(scalpCap);

  // Delicate, parted pointed anime bangs curving BETWEEN and AROUND the two crimson eyes!
  const bangSpecs: { pts: [number, number, number][]; w: number; th: number; twist?: number }[] = [
    // Slender center V-bang tapering cleanly between the two eyes (never blocking either iris!)
    {
      pts: [
        [0.0, 0.278, 0.048],
        [0.004, 0.228, 0.136],
        [0.002, 0.168, 0.147],
        [-0.002, 0.124, 0.141],
      ],
      w: 0.017,
      th: 0.0085,
    },
    // Delicate upper-brow wisps parting left & right ABOVE the eyes
    {
      pts: [
        [0.012, 0.276, 0.052],
        [0.030, 0.224, 0.136],
        [0.025, 0.175, 0.144],
        [0.016, 0.148, 0.138],
      ],
      w: 0.014,
      th: 0.007,
    },
    {
      pts: [
        [-0.012, 0.276, 0.052],
        [-0.032, 0.224, 0.136],
        [-0.026, 0.174, 0.144],
        [-0.016, 0.146, 0.138],
      ],
      w: 0.014,
      th: 0.007,
    },
    // Parted forehead arches framing the outer brow corners (wide window over both crimson eyes!)
    {
      pts: [
        [0.032, 0.268, 0.044],
        [0.088, 0.214, 0.116],
        [0.106, 0.152, 0.114],
        [0.098, 0.088, 0.102],
      ],
      w: 0.026,
      th: 0.010,
    },
    {
      pts: [
        [-0.032, 0.268, 0.044],
        [-0.088, 0.214, 0.116],
        [-0.106, 0.152, 0.114],
        [-0.098, 0.088, 0.102],
      ],
      w: 0.026,
      th: 0.010,
    },
    // Long sleek cheek-framing side locks cascading smoothly past cheeks & collarbones
    {
      pts: [
        [0.062, 0.256, 0.022],
        [0.134, 0.184, 0.075],
        [0.146, 0.086, 0.080],
        [0.124, -0.026, 0.072],
        [0.102, -0.135, 0.056],
      ],
      w: 0.032,
      th: 0.013,
      twist: 0.22,
    },
    {
      pts: [
        [-0.062, 0.256, 0.022],
        [-0.134, 0.184, 0.075],
        [-0.146, 0.086, 0.080],
        [-0.124, -0.026, 0.072],
        [-0.102, -0.135, 0.056],
      ],
      w: 0.032,
      th: 0.013,
      twist: -0.22,
    },
    // Twin delicate cheek-hugging inner wisps curving softly beneath outer jaw
    {
      pts: [
        [0.078, 0.232, -0.004],
        [0.140, 0.132, 0.032],
        [0.128, 0.032, 0.050],
        [0.084, -0.038, 0.060],
      ],
      w: 0.019,
      th: 0.0085,
    },
    {
      pts: [
        [-0.078, 0.232, -0.004],
        [-0.140, 0.132, 0.032],
        [-0.128, 0.032, 0.050],
        [-0.084, -0.038, 0.060],
      ],
      w: 0.019,
      th: 0.0085,
    },
    // Subtle soft crown flyaway hair strand
    {
      pts: [
        [0.006, 0.278, 0.01],
        [0.022, 0.298, 0.025],
        [0.050, 0.285, 0.036],
      ],
      w: 0.0085,
      th: 0.004,
    },
  ];

  bangSpecs.forEach((spec, idx) => {
    const strandGeo = trackGeo(
      createHairStrandGeometry(
        spec.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        spec.w,
        spec.th,
        18,
        spec.twist ?? 0
      )
    );
    const strand = registerMesh(strandGeo, hairMat, `Mesh_Bang_${idx + 1}`);
    hairVolumeGroup.add(strand);
  });

  // Interlocking side temple braid along her right temple (signature detail from artwork!)
  const braidBeadGeo = trackGeo(new THREE.SphereGeometry(0.014, 14, 12));
  braidBeadGeo.scale(0.82, 1.15, 0.72);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const isLeftPlait = i % 2 === 0;
    const bead = registerMesh(braidBeadGeo, hairMat, `Mesh_TempleBraid_${i + 1}`);
    bead.position.set(
      -0.138 - Math.sin(t * Math.PI) * 0.008,
      0.188 - t * 0.108,
      0.018 - t * 0.034 + (isLeftPlait ? 0.005 : -0.005)
    );
    bead.rotation.set(0.15, 0.2, (isLeftPlait ? 1 : -1) * 0.42);
    hairVolumeGroup.add(bead);
  }
  registerExplodable(hairVolumeGroup, [0, 0.08, 0.06]);

  // --- Sleek Layered Silky Long Straight Back Hair Curtain (NO spiky broom cones!) ---
  const backHairPivot = new THREE.Group();
  backHairPivot.name = 'Part_BackHair';
  backHairPivot.position.set(0, 0.235, -0.048);
  headScaleGroup.add(backHairPivot);

  const outerHairCurtainGeo = trackGeo(
    createBackHairCurtainGeometry(0.92, 0.136, 0.255, 0.094, 48, 28, 0)
  );
  const outerHairCurtain = registerMesh(outerHairCurtainGeo, hairMat, 'Mesh_BackHair_OuterCurtain');
  backHairPivot.add(outerHairCurtain);

  const innerHairCurtainGeo = trackGeo(
    createBackHairCurtainGeometry(0.86, 0.124, 0.218, 0.072, 36, 22, -0.022)
  );
  const innerHairCurtain = registerMesh(innerHairCurtainGeo, hairInnerMat, 'Mesh_BackHair_InnerLayer');
  backHairPivot.add(innerHairCurtain);

  // 4 soft overlapping silhouette locks smoothly draping down left/right edges
  [-1, -0.45, 0.45, 1].forEach((sideFrac, idx) => {
    const xTop = sideFrac * 0.118;
    const xBot = sideFrac * 0.235;
    const zBase = -0.055 - (1 - Math.abs(sideFrac)) * 0.04;
    const len = 0.88 - Math.abs(sideFrac) * 0.08;
    const pts = [
      new THREE.Vector3(xTop * 0.85, -0.01, zBase + 0.02),
      new THREE.Vector3(xTop * 1.12, -len * 0.28, zBase - 0.025),
      new THREE.Vector3(THREE.MathUtils.lerp(xTop, xBot, 0.65), -len * 0.68, zBase - 0.05),
      new THREE.Vector3(xBot, -len, zBase - 0.062),
    ];
    const lockGeo = trackGeo(createHairStrandGeometry(pts, 0.044, 0.015, 20, sideFrac * 0.12));
    const lockMesh = registerMesh(lockGeo, hairMat, `Mesh_BackHair_AccentLock_${idx + 1}`);
    backHairPivot.add(lockMesh);
  });
  registerExplodable(backHairPivot, [0, 0.05, -0.2]);

  // --- Iconic Giant Upright Kite-Folded Cross-Striped Head Ornament (头饰) ---
  const headBowGroup = new THREE.Group();
  headBowGroup.name = 'Part_HeadBow';
  headBowGroup.position.set(0, 0.238, -0.048);
  headScaleGroup.add(headBowGroup);

  const foldedLoopGeo = trackGeo(createFoldedBowLoopGeometry(0.305, 0.178, 0.042, 44, 10));

  const hBowLeft = registerMesh(foldedLoopGeo, bowMat, 'Mesh_HeadBow_LoopLeft');
  hBowLeft.position.set(0.032, 0.0, 0.0);
  hBowLeft.rotation.set(-0.10, -0.18, -0.42);

  const hBowRight = registerMesh(foldedLoopGeo, bowMat, 'Mesh_HeadBow_LoopRight');
  hBowRight.position.set(-0.032, 0.0, 0.0);
  hBowRight.scale.x = -1;
  hBowRight.rotation.set(-0.10, 0.18, 0.48);

  const bowKnotGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.046, 20));
  bowKnotGeo.rotateZ(Math.PI / 2);
  bowKnotGeo.scale(1.05, 0.92, 0.72);
  const bowKnot = registerMesh(bowKnotGeo, darkTrimMat, 'Mesh_HeadBow_Knot');
  bowKnot.position.set(0, 0.008, 0.004);

  const knotBandGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.005, 10, 24));
  knotBandGeo.rotateY(Math.PI / 2);
  knotBandGeo.scale(1.0, 0.95, 0.75);
  const knotBand = registerMesh(knotBandGeo, cyanAccentMat, 'Mesh_HeadBow_KnotCyanStripe');
  knotBand.position.set(0, 0.008, 0.004);

  // Crisp hanging dark-navy ribbon tails with bright horizontal cyan bands peeking behind cheek hair
  const tailGeo = trackGeo(createRibbonTailGeometry(0.32, 0.046, 0.072, 22, 6));
  const hTailLeft = registerMesh(tailGeo, bowTailMat, 'Mesh_HeadBow_TailLeft');
  hTailLeft.position.set(0.078, -0.015, -0.016);
  hTailLeft.rotation.set(0.12, -0.18, 0.24);

  const hTailRight = registerMesh(tailGeo, bowTailMat, 'Mesh_HeadBow_TailRight');
  hTailRight.position.set(-0.082, -0.015, -0.016);
  hTailRight.scale.x = -1;
  hTailRight.rotation.set(0.12, 0.18, -0.28);

  headBowGroup.add(hBowLeft, hBowRight, bowKnot, knotBand, hTailLeft, hTailRight);
  registerExplodable(headBowGroup, [0, 0.2, -0.08]);

  // =========================================================================
  // 4. ARMS (Puff Sleeves + Helical Striped Sleeves + Graceful Hands + Hollow Glove Guard + Pistol)
  // =========================================================================
  const buildArm = (side: 'left' | 'right') => {
    const sign: 1 | -1 = side === 'left' ? 1 : -1;
    const label = side === 'left' ? 'Left' : 'Right';

    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = `Rig_Shoulder_${label}`;
    shoulderPivot.position.set(sign * 0.145, 0.322, -0.006);
    torsoPivot.add(shoulderPivot);
    addBoneGuide(shoulderPivot, side, -0.265);

    const puffGeo = trackGeo(
      createLoftedGeometry(
        [
          { y: -0.125, rx: 0.044, rz: 0.044 },
          { y: -0.085, rx: 0.07, rz: 0.066 },
          { y: -0.03, rx: 0.066, rz: 0.062 },
          { y: 0.022, rx: 0.042, rz: 0.042 },
        ],
        28
      )
    );
    const puffMesh = registerMesh(puffGeo, blouseMat, `Mesh_PuffSleeve_${label}`);
    shoulderPivot.add(puffMesh);

    const cuffGeo = trackGeo(new THREE.TorusGeometry(0.043, 0.0072, 12, 28));
    const cuffMesh = registerMesh(cuffGeo, darkTrimMat, `Mesh_SleeveCuff_${label}`);
    cuffMesh.rotation.x = Math.PI / 2;
    cuffMesh.position.y = -0.124;
    shoulderPivot.add(cuffMesh);

    const upperArmGeo = trackGeo(
      createLoftedGeometry(
        subdivideLoftRings(
          [
            { y: -0.265, rx: 0.032, rz: 0.032 },
            { y: -0.18, rx: 0.036, rz: 0.035 },
            { y: -0.11, rx: 0.038, rz: 0.037 },
          ],
          6
        ),
        28,
        false,
        true
      )
    );
    const upperTwistDeformer = createLimbTwistDeformer(upperArmGeo, -0.11, -0.265);
    const upperArmMesh = registerMesh(upperArmGeo, sleeveMat, `Mesh_UpperArmSleeve_${label}`);
    shoulderPivot.add(upperArmMesh);

    const elbowCapGeo = trackGeo(new THREE.SphereGeometry(0.0315, 18, 14));
    const elbowCap = registerMesh(elbowCapGeo, sleeveMat, `Mesh_ElbowJoint_${label}`);
    elbowCap.position.y = -0.265;
    shoulderPivot.add(elbowCap);

    const elbowPivot = new THREE.Group();
    elbowPivot.name = `Rig_Elbow_${label}`;
    elbowPivot.position.set(0, -0.265, 0);
    shoulderPivot.add(elbowPivot);
    addBoneGuide(elbowPivot, side, -0.232);

    const forearmGeo = trackGeo(
      createLoftedGeometry(
        subdivideLoftRings(
          [
            { y: -0.232, rx: 0.023, rz: 0.021 },
            { y: -0.14, rx: 0.028, rz: 0.027 },
            { y: -0.04, rx: 0.032, rz: 0.031 },
            { y: 0.006, rx: 0.0315, rz: 0.031 },
          ],
          6
        ),
        28,
        true,
        false
      )
    );
    const lowerTwistDeformer = createLimbTwistDeformer(forearmGeo, 0.006, -0.232);
    const forearmMesh = registerMesh(forearmGeo, sleeveMat, `Mesh_ForearmSleeve_${label}`);
    elbowPivot.add(forearmMesh);

    const wristPivot = new THREE.Group();
    wristPivot.name = `Rig_Wrist_${label}`;
    wristPivot.position.set(0, -0.232, 0);
    elbowPivot.add(wristPivot);

    const palmGeo = trackGeo(createSculptedPalmGeometry(sign));
    const palmMesh = registerMesh(palmGeo, skinMat, `Mesh_Palm_${label}`);
    wristPivot.add(palmMesh);

    // Hollow cyan-bordered geometric fingerless hand-guard frame
    const guardOuter = new THREE.Shape();
    guardOuter.moveTo(-0.028, -0.022);
    guardOuter.lineTo(0.028, -0.022);
    guardOuter.lineTo(0.031, 0.022);
    guardOuter.lineTo(-0.031, 0.022);
    guardOuter.closePath();

    const guardHole = new THREE.Path();
    guardHole.moveTo(-0.021, -0.015);
    guardHole.lineTo(0.021, -0.015);
    guardHole.lineTo(0.023, 0.015);
    guardHole.lineTo(-0.023, 0.015);
    guardHole.closePath();
    guardOuter.holes.push(guardHole);

    const gloveFrameGeo = trackGeo(
      new THREE.ExtrudeGeometry(guardOuter, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.0018,
        bevelSegments: 2,
      })
    );
    gloveFrameGeo.translate(0, -0.03, -0.008);
    const gloveFrameCyan = registerMesh(gloveFrameGeo, cyanAccentMat, `Mesh_GloveCyanFrame_${label}`);
    wristPivot.add(gloveFrameCyan);

    const strapGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.022, 0.024));
    const strapMesh = registerMesh(strapGeo, darkTrimMat, `Mesh_GloveStrap_${label}`);
    strapMesh.position.set(0, -0.012, 0);
    wristPivot.add(strapMesh);

    // Gracefully curled anime fingers (natural pistol grip on right, delicate relaxed curl on left!)
    const phalanx1Geo = trackGeo(new THREE.CapsuleGeometry(0.0044, 0.019, 6, 10));
    const phalanx2Geo = trackGeo(new THREE.CapsuleGeometry(0.0036, 0.015, 6, 10));
    const fingerLengths = [0.95, 1.05, 0.98, 0.84];
    for (let f = 0; f < 4; f++) {
      const fx = (-0.014 + f * 0.0095) * sign;
      const fBase = new THREE.Group();
      fBase.position.set(fx, -0.053, 0.002);
      const isTriggerIndex = side === 'right' && f === 0;
      fBase.rotation.x = isTriggerIndex ? 0.34 : side === 'left' ? 0.72 + f * 0.10 : 0.78 + f * 0.08;
      fBase.scale.setScalar(fingerLengths[f]);

      const seg1 = registerMesh(phalanx1Geo, skinMat, `Mesh_Finger_${label}_${f + 1}_A`);
      seg1.position.y = -0.012;
      const seg2 = registerMesh(phalanx2Geo, skinMat, `Mesh_Finger_${label}_${f + 1}_B`);
      seg2.position.set(0, -0.028, 0.009);
      seg2.rotation.x = isTriggerIndex ? 0.35 : 0.86;

      fBase.add(seg1, seg2);
      wristPivot.add(fBase);
    }

    const thumb1 = registerMesh(phalanx1Geo, skinMat, `Mesh_Thumb_${label}_A`);
    thumb1.position.set(-sign * 0.022, -0.035, 0.012);
    thumb1.rotation.set(0.55, 0, sign * 0.56);
    const thumb2 = registerMesh(phalanx2Geo, skinMat, `Mesh_Thumb_${label}_B`);
    thumb2.position.set(-sign * 0.027, -0.050, 0.022);
    thumb2.rotation.set(0.72, 0, sign * 0.24);
    wristPivot.add(thumb1, thumb2);

    const limbId: LimbId = side === 'left' ? 'leftArm' : 'rightArm';
    shoulderPivot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.limbId = limbId;
      }
    });

    registerExplodable(shoulderPivot, [sign * 0.14, 0.02, 0]);

    return { shoulderPivot, elbowPivot, wristPivot, elbowCap, upperTwistDeformer, lowerTwistDeformer };
  };

  const leftArm = buildArm('left');
  const rightArm = buildArm('right');

  // --- Detailed Compact Matte Gunmetal Pistol (Pointing cleanly outward UP-LEFT from Right Hand) ---
  const pistolGroup = new THREE.Group();
  pistolGroup.name = 'Part_CompactPistol';
  pistolGroup.position.set(-0.004, -0.068, 0.028);
  pistolGroup.rotation.set(Math.PI * 0.44, 0.16, -0.24);
  rightArm.wristPivot.add(pistolGroup);

  const slideShape = new THREE.Shape();
  slideShape.moveTo(-0.0145, 0);
  slideShape.lineTo(0.0145, 0);
  slideShape.lineTo(0.0145, 0.029);
  slideShape.lineTo(0.0095, 0.035);
  slideShape.lineTo(-0.0095, 0.035);
  slideShape.lineTo(-0.0145, 0.029);
  slideShape.closePath();

  const slideGeo = trackGeo(
    new THREE.ExtrudeGeometry(slideShape, {
      depth: 0.185,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0025,
      bevelSegments: 2,
    })
  );
  slideGeo.translate(0, 0.012, -0.048);
  const slideMesh = registerMesh(slideGeo, gunmetalSlideMat, 'Mesh_Pistol_Slide');

  const serrationGeo = trackGeo(new THREE.BoxGeometry(0.031, 0.02, 0.0032));
  for (let i = 0; i < 5; i++) {
    const groove = registerMesh(serrationGeo, gunGripMat, `Mesh_Pistol_Serration_${i + 1}`);
    groove.position.set(0, 0.026, -0.035 + i * 0.0075);
    pistolGroup.add(groove);
  }

  const ejectGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.012, 0.034));
  const ejectMesh = registerMesh(ejectGeo, silverMetalMat, 'Mesh_Pistol_EjectionPort');
  ejectMesh.position.set(0.004, 0.034, 0.038);

  const frameGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.017, 0.162));
  const frameMesh = registerMesh(frameGeo, gunGripMat, 'Mesh_Pistol_Frame');
  frameMesh.position.set(0, 0.005, 0.034);

  const gripGeo = trackGeo(new THREE.BoxGeometry(0.023, 0.092, 0.039));
  const gripMesh = registerMesh(gripGeo, gunGripMat, 'Mesh_Pistol_Grip');
  gripMesh.position.set(0, -0.04, -0.013);
  gripMesh.rotation.x = -0.22;

  const magPlateGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.009, 0.043));
  const magPlate = registerMesh(magPlateGeo, gunmetalSlideMat, 'Mesh_Pistol_MagPlate');
  magPlate.position.set(0, -0.086, -0.023);
  magPlate.rotation.x = -0.22;

  const guardGeo = trackGeo(new THREE.TorusGeometry(0.0165, 0.0032, 8, 18, Math.PI * 1.15));
  const guardMesh = registerMesh(guardGeo, gunGripMat, 'Mesh_Pistol_TriggerGuard');
  guardMesh.rotation.y = Math.PI / 2;
  guardMesh.rotation.z = Math.PI * 0.95;
  guardMesh.position.set(0, -0.012, 0.029);

  const triggerGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.015, 0.005));
  const triggerMesh = registerMesh(triggerGeo, silverMetalMat, 'Mesh_Pistol_Trigger');
  triggerMesh.position.set(0, -0.01, 0.026);
  triggerMesh.rotation.x = 0.35;

  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.026, 16));
  barrelGeo.rotateX(Math.PI / 2);
  const barrelMesh = registerMesh(barrelGeo, silverMetalMat, 'Mesh_Pistol_Barrel');
  barrelMesh.position.set(0, 0.03, 0.136);

  const sightGeo = trackGeo(new THREE.BoxGeometry(0.006, 0.006, 0.008));
  const sightMesh = registerMesh(sightGeo, cyanAccentMat, 'Mesh_Pistol_FrontSight');
  sightMesh.position.set(0, 0.049, 0.128);

  const rearSightGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.006, 0.007));
  const rearSight = registerMesh(rearSightGeo, gunmetalSlideMat, 'Mesh_Pistol_RearSight');
  rearSight.position.set(0, 0.049, -0.042);

  pistolGroup.add(
    slideMesh,
    ejectMesh,
    frameMesh,
    gripMesh,
    magPlate,
    guardMesh,
    triggerMesh,
    barrelMesh,
    sightMesh,
    rearSight
  );
  registerExplodable(pistolGroup, [-0.18, 0.04, 0.12]);

  // =========================================================================
  // 5. LEGS (Seamless Striped Tights + Helical Twist + Toe-Hinged Slipping Heel Pump)
  // =========================================================================
  const buildLeg = (side: 'left' | 'right') => {
    const sign: 1 | -1 = side === 'left' ? 1 : -1;
    const label = side === 'left' ? 'Left' : 'Right';

    const hipPivot = new THREE.Group();
    hipPivot.name = `Rig_Hip_${label}`;
    hipPivot.position.set(sign * 0.08, -0.055, 0.0);
    pelvisPivot.add(hipPivot);
    addBoneGuide(hipPivot, side, -0.415);

    // Smooth plump anime thigh (open bottom cap at knee so knee blend has ZERO hard crease!)
    const thighGeo = trackGeo(
      createLoftedGeometry(
        subdivideLoftRings(
          [
            { y: -0.420, rx: 0.0465, rz: 0.0475 },
            { y: -0.32, rx: 0.059, rz: 0.062, offsetZ: 0.004 },
            { y: -0.20, rx: 0.075, rz: 0.079, offsetZ: 0.005 },
            { y: -0.08, rx: 0.086, rz: 0.090, offsetZ: -0.002 },
            { y: 0.025, rx: 0.088, rz: 0.088 },
          ],
          5
        ),
        32,
        false,
        true
      )
    );
    const upperTwistDeformer = createLimbTwistDeformer(thighGeo, 0.025, -0.420);
    const thighMesh = registerMesh(thighGeo, tightsUpperMat, `Mesh_Thigh_${label}`);
    hipPivot.add(thighMesh);

    // Seamless knee cap bridging thigh & calf with aligned stripe UV phase
    const kneeCapGeo = trackGeo(new THREE.SphereGeometry(0.0465, 24, 18));
    kneeCapGeo.rotateY(-Math.PI / 2); // Align sphere U seam with lofted leg U seam
    const kneeCap = registerMesh(kneeCapGeo, tightsUpperMat, `Mesh_KneeCap_${label}`);
    kneeCap.position.set(0, -0.415, 0.002);
    hipPivot.add(kneeCap);

    const kneePivot = new THREE.Group();
    kneePivot.name = `Rig_Knee_${label}`;
    kneePivot.position.set(0, -0.415, 0);
    hipPivot.add(kneePivot);
    addBoneGuide(kneePivot, side, -0.395);

    // Sculpted calf: striped navy down past mid-shin, blending cleanly into vibrant cyan ankle/foot
    const calfGeo = trackGeo(
      createLoftedGeometry(
        subdivideLoftRings(
          [
            { y: -0.395, rx: 0.027, rz: 0.029 },
            { y: -0.28, rx: 0.036, rz: 0.041, offsetZ: -0.004 },
            { y: -0.15, rx: 0.050, rz: 0.057, offsetZ: -0.009 },
            { y: -0.06, rx: 0.047, rz: 0.049, offsetZ: -0.002 },
            { y: 0.008, rx: 0.046, rz: 0.047 },
          ],
          5
        ),
        32,
        true,
        false
      )
    );
    const lowerTwistDeformer = createLimbTwistDeformer(calfGeo, 0.008, -0.395);
    const calfMesh = registerMesh(calfGeo, tightsLowerMat, `Mesh_Calf_${label}`);
    kneePivot.add(calfMesh);

    const anklePivot = new THREE.Group();
    anklePivot.name = `Rig_Ankle_${label}`;
    anklePivot.position.set(0, -0.395, 0);
    kneePivot.add(anklePivot);
    addBoneGuide(anklePivot, side, 0);

    const footGeo = trackGeo(createAsymmetricFootGeometry(sign));
    const footMesh = registerMesh(footGeo, cyanFootMat, `Mesh_Foot_${label}`);
    anklePivot.add(footMesh);

    // Toe-hinged pivot at (0, -0.016, 0.112) so when right pump slips off the heel,
    // the toe box stays 100% anchored around her toes while the heel cup drops playfully downward!
    const shoeSlipPivot = new THREE.Group();
    shoeSlipPivot.name = `Rig_ShoeToeHinge_${label}`;
    shoeSlipPivot.position.set(0, -0.016, 0.112);
    anklePivot.add(shoeSlipPivot);

    const shoeGroup = new THREE.Group();
    shoeGroup.name = `Part_HeelShoe_${label}`;
    shoeGroup.position.set(0, 0.016, -0.112);
    shoeSlipPivot.add(shoeGroup);

    const shoeShellGeo = trackGeo(createAsymmetricShoeShellGeometry(sign));
    const shoeShell = registerMesh(shoeShellGeo, shoeLeatherMat, `Mesh_ShoeShell_${label}`);
    shoeGroup.add(shoeShell);

    const soleShape = new THREE.Shape();
    soleShape.moveTo(-0.023, -0.04);
    soleShape.quadraticCurveTo(0.0, -0.046, 0.023, -0.04);
    soleShape.quadraticCurveTo(sign * 0.025, 0.02, 0.028, 0.088);
    soleShape.quadraticCurveTo(-sign * 0.006, 0.140, -0.028, 0.088);
    soleShape.quadraticCurveTo(-sign * 0.019, 0.02, -0.023, -0.04);

    const soleGeo = trackGeo(
      new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.0085,
        bevelEnabled: true,
        bevelThickness: 0.0015,
        bevelSize: 0.0015,
        bevelSegments: 2,
      })
    );
    soleGeo.rotateX(Math.PI / 2);
    soleGeo.translate(0, -0.036, 0);
    const soleMesh = registerMesh(soleGeo, cyanAccentMat, `Mesh_ShoeCyanSole_${label}`);
    shoeGroup.add(soleMesh);

    const heelGeo = trackGeo(new THREE.CylinderGeometry(0.020, 0.016, 0.034, 4));
    heelGeo.rotateY(Math.PI / 4);
    heelGeo.scale(1.18, 1.0, 1.05);
    const heelMesh = registerMesh(heelGeo, cyanAccentMat, `Mesh_ShoeCyanHeel_${label}`);
    heelMesh.position.set(0, -0.056, -0.016);
    shoeGroup.add(heelMesh);

    const miniBowGeo = trackGeo(createRibbonWingGeometry(0.027, 0.017, 0.006, 10, 2));
    const mBowL = registerMesh(miniBowGeo, shoeLeatherMat, `Mesh_ShoeBowL_${label}`);
    mBowL.position.set(-sign * 0.003 + 0.003, -0.001, 0.098);
    mBowL.rotation.set(0.35, 0.1, 0.12);
    const mBowR = registerMesh(miniBowGeo, shoeLeatherMat, `Mesh_ShoeBowR_${label}`);
    mBowR.position.set(-sign * 0.003 - 0.003, -0.001, 0.098);
    mBowR.scale.x = -1;
    mBowR.rotation.set(0.35, -0.1, -0.12);
    const mKnotGeo = trackGeo(new THREE.SphereGeometry(0.006, 10, 8));
    const mKnot = registerMesh(mKnotGeo, shoeLeatherMat, `Mesh_ShoeBowKnot_${label}`);
    mKnot.position.set(-sign * 0.003, 0.001, 0.101);
    shoeGroup.add(mBowL, mBowR, mKnot);

    const limbId: LimbId = side === 'left' ? 'leftLeg' : 'rightLeg';
    hipPivot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.limbId = limbId;
      }
    });

    registerExplodable(shoeGroup, [sign * 0.08, -0.16, 0.1]);

    return {
      hipPivot,
      kneePivot,
      anklePivot,
      shoeSlipPivot,
      shoeGroup,
      kneeCap,
      upperTwistDeformer,
      lowerTwistDeformer,
    };
  };

  const leftLeg = buildLeg('left');
  const rightLeg = buildLeg('right');

  // Compute exact mesh statistics
  let totalVertices = 0;
  let totalTriangles = 0;
  for (const { mesh } of meshMaterialPairs) {
    const posAttr = mesh.geometry.getAttribute('position');
    if (posAttr) totalVertices += posAttr.count;
    const indexAttr = mesh.geometry.getIndex();
    if (indexAttr) totalTriangles += Math.floor(indexAttr.count / 3);
    else if (posAttr) totalTriangles += Math.floor(posAttr.count / 3);
  }

  const stats: MeshStats = {
    vertices: totalVertices,
    triangles: totalTriangles,
    parts: meshMaterialPairs.length,
  };

  // --- Smooth Damped Rig & Helical Twist Controller ---
  const damp = THREE.MathUtils.damp;
  const deg2rad = THREE.MathUtils.degToRad;
  let currentShoeSlip = POSE_LIBRARY.artwork.rightShoeSlip;
  let currentExplode = 0;
  const currentTwists: LimbTwistSpec = { ...POSE_LIBRARY.artwork.twists };

  const applyJointImmediate = (obj: THREE.Object3D, spec: JointPose, extraY = 0) => {
    if (spec.pos) obj.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    obj.rotation.set(spec.rot[0], spec.rot[1] + extraY, spec.rot[2]);
  };

  const initPose = POSE_LIBRARY.artwork;
  applyJointImmediate(pelvisPivot, initPose.pelvis);
  applyJointImmediate(torsoPivot, initPose.torso);
  applyJointImmediate(neckPivot, initPose.neck);
  applyJointImmediate(headPivot, initPose.head);
  applyJointImmediate(leftArm.shoulderPivot, initPose.leftShoulder);
  applyJointImmediate(leftArm.elbowPivot, initPose.leftElbow, initPose.twists.leftArmUpper);
  applyJointImmediate(leftArm.wristPivot, initPose.leftWrist, initPose.twists.leftArmLower);
  applyJointImmediate(rightArm.shoulderPivot, initPose.rightShoulder);
  applyJointImmediate(rightArm.elbowPivot, initPose.rightElbow, initPose.twists.rightArmUpper);
  applyJointImmediate(rightArm.wristPivot, initPose.rightWrist, initPose.twists.rightArmLower);
  applyJointImmediate(leftLeg.hipPivot, initPose.leftHip);
  applyJointImmediate(leftLeg.kneePivot, initPose.leftKnee, initPose.twists.leftLegUpper);
  applyJointImmediate(leftLeg.anklePivot, initPose.leftAnkle, initPose.twists.leftLegLower);
  applyJointImmediate(rightLeg.hipPivot, initPose.rightHip);
  applyJointImmediate(rightLeg.kneePivot, initPose.rightKnee, initPose.twists.rightLegUpper);
  applyJointImmediate(rightLeg.anklePivot, initPose.rightAnkle, initPose.twists.rightLegLower);
  backHairPivot.rotation.set(initPose.hairSway[0], initPose.hairSway[1], initPose.hairSway[2]);
  rightLeg.shoeSlipPivot.rotation.set(-0.54, 0.04, 0.03);

  rightArm.upperTwistDeformer.apply(currentTwists.rightArmUpper);
  rightArm.lowerTwistDeformer.apply(currentTwists.rightArmLower);
  rightArm.elbowCap.rotation.y = currentTwists.rightArmUpper;
  leftArm.upperTwistDeformer.apply(currentTwists.leftArmUpper);
  leftArm.lowerTwistDeformer.apply(currentTwists.leftArmLower);
  leftArm.elbowCap.rotation.y = currentTwists.leftArmUpper;
  rightLeg.upperTwistDeformer.apply(currentTwists.rightLegUpper);
  rightLeg.lowerTwistDeformer.apply(currentTwists.rightLegLower);
  rightLeg.kneeCap.rotation.y = currentTwists.rightLegUpper;
  leftLeg.upperTwistDeformer.apply(currentTwists.leftLegUpper);
  leftLeg.lowerTwistDeformer.apply(currentTwists.leftLegLower);
  leftLeg.kneeCap.rotation.y = currentTwists.leftLegUpper;

  const dampJoint = (
    obj: THREE.Object3D,
    spec: JointPose,
    lambda: number,
    dt: number,
    posYScale = 1,
    offsetX = 0,
    offsetY = 0,
    offsetZ = 0
  ): number => {
    let maxDiff = 0;
    if (spec.pos) {
      const tx = spec.pos[0];
      const ty = spec.pos[1] * posYScale;
      const tz = spec.pos[2];
      maxDiff = Math.max(
        maxDiff,
        Math.abs(obj.position.x - tx),
        Math.abs(obj.position.y - ty),
        Math.abs(obj.position.z - tz)
      );
      obj.position.x = damp(obj.position.x, tx, lambda, dt);
      obj.position.y = damp(obj.position.y, ty, lambda, dt);
      obj.position.z = damp(obj.position.z, tz, lambda, dt);
    }
    const rx = spec.rot[0] + offsetX;
    const ry = spec.rot[1] + offsetY;
    const rz = spec.rot[2] + offsetZ;
    maxDiff = Math.max(
      maxDiff,
      Math.abs(obj.rotation.x - rx),
      Math.abs(obj.rotation.y - ry),
      Math.abs(obj.rotation.z - rz)
    );
    obj.rotation.x = damp(obj.rotation.x, rx, lambda, dt);
    obj.rotation.y = damp(obj.rotation.y, ry, lambda, dt);
    obj.rotation.z = damp(obj.rotation.z, rz, lambda, dt);
    return maxDiff;
  };

  const defaultAdjustments = createDefaultLimbAdjustments();

  const update = (
    delta: number,
    pose: PosePreset,
    params: CharacterParams,
    visibility: PartVisibility,
    limbAdjustments: LimbAdjustments = defaultAdjustments
  ): boolean => {
    const dt = Math.min(delta, 0.08);
    const lambda = 9.5;
    const target = POSE_LIBRARY[pose];
    const standingHeightScale = pose === 'artwork' ? 1.0 : params.legLength;

    const rA = limbAdjustments.rightArm;
    const lA = limbAdjustments.leftArm;
    const rL = limbAdjustments.rightLeg;
    const lL = limbAdjustments.leftLeg;

    const targetTwists: LimbTwistSpec = {
      rightArmUpper: target.twists.rightArmUpper + deg2rad(rA.upperTwist),
      rightArmLower: target.twists.rightArmLower + deg2rad(rA.lowerTwist),
      leftArmUpper: target.twists.leftArmUpper + deg2rad(lA.upperTwist),
      leftArmLower: target.twists.leftArmLower + deg2rad(lA.lowerTwist),
      rightLegUpper: target.twists.rightLegUpper + deg2rad(rL.upperTwist),
      rightLegLower: target.twists.rightLegLower + deg2rad(rL.lowerTwist),
      leftLegUpper: target.twists.leftLegUpper + deg2rad(lL.upperTwist),
      leftLegLower: target.twists.leftLegLower + deg2rad(lL.lowerTwist),
    };

    let maxDiff = 0;
    (Object.keys(currentTwists) as (keyof LimbTwistSpec)[]).forEach((k) => {
      maxDiff = Math.max(maxDiff, Math.abs(currentTwists[k] - targetTwists[k]));
      currentTwists[k] = damp(currentTwists[k], targetTwists[k], lambda, dt);
    });

    rightArm.upperTwistDeformer.apply(currentTwists.rightArmUpper);
    rightArm.lowerTwistDeformer.apply(currentTwists.rightArmLower);
    rightArm.elbowCap.rotation.y = currentTwists.rightArmUpper;

    leftArm.upperTwistDeformer.apply(currentTwists.leftArmUpper);
    leftArm.lowerTwistDeformer.apply(currentTwists.leftArmLower);
    leftArm.elbowCap.rotation.y = currentTwists.leftArmUpper;

    rightLeg.upperTwistDeformer.apply(currentTwists.rightLegUpper);
    rightLeg.lowerTwistDeformer.apply(currentTwists.rightLegLower);
    rightLeg.kneeCap.rotation.y = currentTwists.rightLegUpper;

    leftLeg.upperTwistDeformer.apply(currentTwists.leftLegUpper);
    leftLeg.lowerTwistDeformer.apply(currentTwists.leftLegLower);
    leftLeg.kneeCap.rotation.y = currentTwists.leftLegUpper;

    maxDiff = Math.max(maxDiff, dampJoint(pelvisPivot, target.pelvis, lambda, dt, standingHeightScale));
    maxDiff = Math.max(maxDiff, dampJoint(torsoPivot, target.torso, lambda, dt));
    maxDiff = Math.max(maxDiff, dampJoint(neckPivot, target.neck, lambda, dt));
    maxDiff = Math.max(maxDiff, dampJoint(headPivot, target.head, lambda, dt));

    maxDiff = Math.max(
      maxDiff,
      dampJoint(leftArm.shoulderPivot, target.leftShoulder, lambda, dt, 1, deg2rad(lA.pitch), 0, deg2rad(lA.roll))
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(leftArm.elbowPivot, target.leftElbow, lambda, dt, 1, deg2rad(lA.bend), currentTwists.leftArmUpper, 0)
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(leftArm.wristPivot, target.leftWrist, lambda, dt, 1, 0, currentTwists.leftArmLower, 0)
    );

    maxDiff = Math.max(
      maxDiff,
      dampJoint(rightArm.shoulderPivot, target.rightShoulder, lambda, dt, 1, deg2rad(rA.pitch), 0, deg2rad(rA.roll))
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(rightArm.elbowPivot, target.rightElbow, lambda, dt, 1, deg2rad(rA.bend), currentTwists.rightArmUpper, 0)
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(rightArm.wristPivot, target.rightWrist, lambda, dt, 1, 0, currentTwists.rightArmLower, 0)
    );

    maxDiff = Math.max(
      maxDiff,
      dampJoint(leftLeg.hipPivot, target.leftHip, lambda, dt, 1, deg2rad(lL.pitch), 0, deg2rad(lL.roll))
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(leftLeg.kneePivot, target.leftKnee, lambda, dt, 1, deg2rad(lL.bend), currentTwists.leftLegUpper, 0)
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(leftLeg.anklePivot, target.leftAnkle, lambda, dt, 1, 0, currentTwists.leftLegLower, 0)
    );

    maxDiff = Math.max(
      maxDiff,
      dampJoint(rightLeg.hipPivot, target.rightHip, lambda, dt, 1, deg2rad(rL.pitch), 0, deg2rad(rL.roll))
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(rightLeg.kneePivot, target.rightKnee, lambda, dt, 1, deg2rad(rL.bend), currentTwists.rightLegUpper, 0)
    );
    maxDiff = Math.max(
      maxDiff,
      dampJoint(rightLeg.anklePivot, target.rightAnkle, lambda, dt, 1, 0, currentTwists.rightLegLower, 0)
    );

    maxDiff = Math.max(
      maxDiff,
      Math.abs(backHairPivot.rotation.x - target.hairSway[0]),
      Math.abs(backHairPivot.rotation.y - target.hairSway[1]),
      Math.abs(backHairPivot.rotation.z - target.hairSway[2])
    );
    backHairPivot.rotation.x = damp(backHairPivot.rotation.x, target.hairSway[0], lambda, dt);
    backHairPivot.rotation.y = damp(backHairPivot.rotation.y, target.hairSway[1], lambda, dt);
    backHairPivot.rotation.z = damp(backHairPivot.rotation.z, target.hairSway[2], lambda, dt);

    maxDiff = Math.max(
      maxDiff,
      Math.abs(headScaleGroup.scale.x - params.headScale),
      Math.abs(headBowGroup.scale.x - params.bowScale),
      Math.abs(backHairPivot.scale.y - params.hairLength),
      Math.abs(leftLeg.hipPivot.scale.y - params.legLength),
      Math.abs(blouseGroup.scale.x - params.waistSlim),
      Math.abs(currentExplode - params.explodeFactor),
      Math.abs(currentShoeSlip - target.rightShoeSlip)
    );

    const hs = damp(headScaleGroup.scale.x, params.headScale, lambda, dt);
    headScaleGroup.scale.setScalar(hs);

    const bs = damp(headBowGroup.scale.x, params.bowScale, lambda, dt);
    headBowGroup.scale.setScalar(bs);

    const hl = damp(backHairPivot.scale.y, params.hairLength, lambda, dt);
    backHairPivot.scale.set(1, hl, 1);

    const ll = damp(leftLeg.hipPivot.scale.y, params.legLength, lambda, dt);
    leftLeg.hipPivot.scale.set(1, ll, 1);
    rightLeg.hipPivot.scale.set(1, ll, 1);

    const ws = damp(blouseGroup.scale.x, params.waistSlim, lambda, dt);
    blouseGroup.scale.set(ws, 1, ws);

    currentExplode = damp(currentExplode, params.explodeFactor, lambda, dt);
    currentShoeSlip = damp(currentShoeSlip, target.rightShoeSlip, lambda, dt);

    for (const part of explodableParts) {
      part.object.position
        .copy(part.basePos)
        .addScaledVector(part.explodeOffset, currentExplode);
    }

    // Physically exact toe-hinged slipping heel strictly on the upper crossed RIGHT foot
    rightLeg.shoeSlipPivot.rotation.set(
      -0.54 * currentShoeSlip,
      0.04 * currentShoeSlip,
      0.03 * currentShoeSlip
    );

    pistolGroup.visible = visibility.pistol;
    headBowGroup.visible = visibility.headBow;
    backHairPivot.visible = visibility.backHair;
    rufflesGroup.visible = visibility.ruffles;
    for (const guide of rigGuideObjects) {
      guide.visible = visibility.rigGuides;
    }

    return maxDiff > 0.0012;
  };

  const setShadingMode = (mode: ShadingMode, wireframe: boolean) => {
    for (const { mesh, pbrMaterial } of meshMaterialPairs) {
      let targetMat: THREE.Material = pbrMaterial;
      if (mode === 'clay') targetMat = clayMat;
      else if (mode === 'normal') targetMat = normalMat;

      mesh.material = targetMat;
      if ('wireframe' in targetMat) {
        (targetMat as THREE.MeshStandardMaterial).wireframe = wireframe;
      }
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    stats,
    update,
    setShadingMode,
    dispose,
  };
}
