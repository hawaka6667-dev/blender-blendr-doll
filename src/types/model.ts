export type PosePreset = 'artwork' | 'apose' | 'showcase';

export type ShadingMode = 'pbr' | 'clay' | 'normal';

export type CameraPreset = 'artwork' | 'front' | 'side' | 'back' | 'closeup';

export interface CharacterParams {
  headScale: number;      // 0.85 - 1.2
  bowScale: number;       // 0.7 - 1.35
  hairLength: number;     // 0.75 - 1.25
  legLength: number;      // 0.88 - 1.15
  waistSlim: number;      // 0.85 - 1.15
  explodeFactor: number;  // 0.0 - 1.0
}

export interface PartVisibility {
  pistol: boolean;
  headBow: boolean;
  backHair: boolean;
  ruffles: boolean;
  grid: boolean;
  rigGuides: boolean;
}

export type LimbId = 'rightArm' | 'leftArm' | 'rightLeg' | 'leftLeg';

export interface LimbAdjustment {
  pitch: number;      // degrees offset for upper joint X
  roll: number;       // degrees offset for upper joint Z
  bend: number;       // degrees offset for elbow/knee X
  upperTwist: number; // degrees axial helical twist for humerus/femur
  lowerTwist: number; // degrees axial helical twist for forearm/calf
}

export type LimbAdjustments = Record<LimbId, LimbAdjustment>;

export interface MeshStats {
  vertices: number;
  triangles: number;
  parts: number;
}

export const DEFAULT_CHARACTER_PARAMS: CharacterParams = {
  headScale: 1.0,
  bowScale: 1.0,
  hairLength: 1.0,
  legLength: 1.0,
  waistSlim: 1.0,
  explodeFactor: 0,
};

export const DEFAULT_PART_VISIBILITY: PartVisibility = {
  pistol: true,
  headBow: true,
  backHair: true,
  ruffles: true,
  grid: true,
  rigGuides: false,
};

export function createDefaultLimbAdjustments(): LimbAdjustments {
  return {
    rightArm: { pitch: 0, roll: 0, bend: 0, upperTwist: 0, lowerTwist: 0 },
    leftArm: { pitch: 0, roll: 0, bend: 0, upperTwist: 0, lowerTwist: 0 },
    rightLeg: { pitch: 0, roll: 0, bend: 0, upperTwist: 0, lowerTwist: 0 },
    leftLeg: { pitch: 0, roll: 0, bend: 0, upperTwist: 0, lowerTwist: 0 },
  };
}
