import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import {
  CharacterParams,
  createDefaultLimbAdjustments,
  LimbAdjustments,
  PosePreset,
} from '../types/model';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports the live Three.js character hierarchy directly to binary .glb
 * ready for Blender: File -> Import -> glTF 2.0 (.glb/.gltf)
 */
export function exportCharacterToGLB(
  characterRoot: THREE.Object3D,
  filename = 'anime_character_sculpt.glb'
): Promise<void> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      characterRoot,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result, null, 2);
          const blob = new Blob([json], { type: 'application/json' });
          triggerDownload(blob, filename.replace(/\.glb$/, '.gltf'));
          resolve();
        }
      },
      (err) => reject(err),
      { binary: true, onlyVisible: true }
    );
  });
}

/**
 * Exports the current sculpted character geometry to Wavefront .obj
 */
export function exportCharacterToOBJ(
  characterRoot: THREE.Object3D,
  filename = 'anime_character_sculpt.obj'
): void {
  const exporter = new OBJExporter();
  const objText = exporter.parse(characterRoot);
  const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename);
}

/**
 * Generates a self-contained Blender 4.x Python (bpy) script recreating the
 * character's collections, procedural PBR shader nodes (striped tights, cross-striped
 * bow, ice-white hair, crimson eyes, metallic pistol), sculpted base hierarchy,
 * 3-point studio lighting, and camera.
 */
export function generateBlenderPythonScript(
  params: CharacterParams,
  pose: PosePreset,
  limbAdjustments: LimbAdjustments = createDefaultLimbAdjustments()
): string {
  const headScale = params.headScale.toFixed(3);
  const bowScale = params.bowScale.toFixed(3);
  const hairLen = params.hairLength.toFixed(3);
  const legLen = params.legLength.toFixed(3);
  const waist = params.waistSlim.toFixed(3);

  // Baseline anatomical twist (deg) per pose + live user twist overrides
  const baseR_Arm = pose === 'artwork' ? 58 : pose === 'showcase' ? 14 : 0;
  const baseL_Arm = pose === 'artwork' ? -45 : pose === 'showcase' ? -16 : 0;
  const baseR_Thigh = pose === 'artwork' ? 28 : pose === 'showcase' ? 8 : 0;
  const baseR_Calf = pose === 'artwork' ? 22 : pose === 'showcase' ? 6 : 0;
  const baseL_Thigh = pose === 'artwork' ? -20 : pose === 'showcase' ? -7 : 0;
  const baseL_Calf = pose === 'artwork' ? -16 : pose === 'showcase' ? -5 : 0;

  const rArmTwist = Math.round(
    baseR_Arm + limbAdjustments.rightArm.upperTwist + limbAdjustments.rightArm.lowerTwist
  );
  const lArmTwist = Math.round(
    baseL_Arm + limbAdjustments.leftArm.upperTwist + limbAdjustments.leftArm.lowerTwist
  );
  const rThighTwist = Math.round(baseR_Thigh + limbAdjustments.rightLeg.upperTwist);
  const rCalfTwist = Math.round(baseR_Calf + limbAdjustments.rightLeg.lowerTwist);
  const lThighTwist = Math.round(baseL_Thigh + limbAdjustments.leftLeg.upperTwist);
  const lCalfTwist = Math.round(baseL_Calf + limbAdjustments.leftLeg.lowerTwist);

  return `# -*- coding: utf-8 -*-
"""
人偶塑形工坊 — Blender 4.x 自动化建模脚本 (bpy)
使用方法：
  1. 打开 Blender (3.6+ / 4.x)，切换到顶部 Scripting 工作区
  2. 点击 New 新建脚本，粘贴本文件并点击 Run Script (Alt+P)
  3. 脚本将自动构建角色集合、程序化着色器节点（青条纹黑丝/交叉蝴蝶结/银白发/星徽胸针/手枪）、
     肢体轴向扭转修改器 (Simple Deform TWIST 带动条纹贴图螺旋) 与三点布光
当前参数快照: Pose=${pose}, HeadScale=${headScale}, BowScale=${bowScale}, HairLength=${hairLen}, LegLength=${legLen}
当前轴向扭转快照(度): R_Arm=${rArmTwist}°, L_Arm=${lArmTwist}°, R_Leg=(${rThighTwist}°/${rCalfTwist}°), L_Leg=(${lThighTwist}°/${lCalfTwist}°)
"""

import bpy
import math
from mathutils import Vector, Euler

def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

def ensure_collection(name, parent=None):
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col

def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def make_pbr_mat(name, base_color, roughness=0.5, metallic=0.0, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    return mat

def make_striped_tights_mat(name="Mat_StripedTights"):
    """程序化黑蓝底+亮青竖条纹丝袜着色器节点"""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.52

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (12.0, 1.0, 1.0)

    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 2.0
    wave.inputs["Distortion"].default_value = 0.0

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.045, 0.058, 0.105, 1.0)  # 深蓝灰底
    ramp.color_ramp.elements[1].position = 0.84
    ramp.color_ramp.elements[1].color = (0.015, 0.58, 0.78, 1.0)    # 亮青条纹

    links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return mat

def add_smooth_mesh(prim_fn, name, loc, scale, rot, mat, col, subdiv=2):
    prim_fn(location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.shade_smooth()
    if subdiv > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subdiv
        mod.render_levels = subdiv
    obj.data.materials.append(mat)
    link_obj(obj, col)
    return obj

def add_twist_modifier(obj, angle_deg, axis='Z'):
    """添加解剖级轴向渐进扭转修改器，使条纹贴图随肢体旋转自然螺旋"""
    if abs(angle_deg) < 0.5:
        return
    mod = obj.modifiers.new("Anatomical_Twist", 'SIMPLE_DEFORM')
    mod.deform_method = 'TWIST'
    mod.deform_axis = axis
    mod.angle = math.radians(angle_deg)

def build_character():
    clear_scene()
    root_col = ensure_collection("AnimeCharacter_Asset")
    body_col = ensure_collection("01_Body_Head", root_col)
    hair_col = ensure_collection("02_Hair_HeadBow", root_col)
    outfit_col = ensure_collection("03_Outfit_Props", root_col)
    studio_col = ensure_collection("04_Studio_Lighting", root_col)

    # 材质库
    m_skin = make_pbr_mat("Mat_AnimeSkin", (0.98, 0.84, 0.77), roughness=0.52)
    m_hair = make_pbr_mat("Mat_IceSilverHair", (0.86, 0.92, 0.98), roughness=0.35, coat=0.25)
    m_blouse = make_pbr_mat("Mat_WhiteBlouse", (0.95, 0.96, 0.99), roughness=0.76)
    m_azure = make_pbr_mat("Mat_AzureNeckBow", (0.04, 0.34, 0.85), roughness=0.45)
    m_tights = make_striped_tights_mat("Mat_StripedTights")
    m_cyan = make_pbr_mat("Mat_CyanAccent", (0.02, 0.56, 0.76), roughness=0.32)
    m_shoe = make_pbr_mat("Mat_NavyLeatherShoe", (0.04, 0.05, 0.09), roughness=0.22, coat=0.7)
    m_gun = make_pbr_mat("Mat_Gunmetal", (0.12, 0.14, 0.18), roughness=0.28, metallic=0.85)
    m_eye = make_pbr_mat("Mat_CrimsonEye", (0.68, 0.03, 0.05), roughness=0.12, coat=1.0)

    hs = ${headScale}
    bs = ${bowScale}
    hl = ${hairLen}
    ll = ${legLen}
    ws = ${waist}

    # 1. 头部与五官基底
    head_z = 1.46 * (0.5 + 0.5 * ll)
    add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Head_Base",
                    (0, 0, head_z), (0.122 * hs, 0.118 * hs, 0.132 * hs), (0, 0, 0), m_skin, body_col)
    for side, tag in [(-1, "R"), (1, "L")]:
        add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Eye_Crimson_{tag}",
                        (side * 0.042 * hs, -0.105 * hs, head_z - 0.006 * hs),
                        (0.022 * hs, 0.008 * hs, 0.015 * hs), (0, 0, 0), m_eye, body_col, subdiv=1)

    # 2. 银白长发与超大交叉条纹头饰蝴蝶结
    add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Hair_Scalp",
                    (0, 0.012, head_z + 0.012), (0.135 * hs, 0.135 * hs, 0.142 * hs), (0, 0, 0), m_hair, hair_col)
    for i in range(-3, 4):
        frac = i / 3.0
        add_smooth_mesh(bpy.ops.mesh.primitive_cone_add, f"Hair_BackLock_{i+4}",
                        (frac * 0.11, 0.105, head_z - 0.34 * hl),
                        (0.045, 0.022, 0.42 * hl), (math.radians(172), 0, frac * 0.18), m_hair, hair_col, subdiv=1)

    for side, tag in [(-1, "R"), (1, "L")]:
        add_smooth_mesh(bpy.ops.mesh.primitive_cube_add, f"HeadBow_Wing_{tag}",
                        (side * 0.135 * bs, 0.048, head_z + 0.175 * bs),
                        (0.115 * bs, 0.022 * bs, 0.072 * bs),
                        (math.radians(-12), math.radians(side * -38), math.radians(side * 16)),
                        m_tights, hair_col, subdiv=2)

    # 3. 躯干白衬衫、领结星徽与荷叶边
    add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "Torso_Blouse",
                    (0, 0, 1.09 * (0.5 + 0.5 * ll)), (0.112 * ws, 0.082 * ws, 0.18), (0, 0, 0), m_blouse, outfit_col)
    add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "NeckBow_Brooch",
                    (0, -0.095, 1.24 * (0.5 + 0.5 * ll)), (0.026, 0.012, 0.026), (0, 0, 0), m_cyan, outfit_col, subdiv=1)
    for side, tag in [(-1, "R"), (1, "L")]:
        add_smooth_mesh(bpy.ops.mesh.primitive_cube_add, f"NeckBow_Loop_{tag}",
                        (side * 0.048, -0.09, 1.24 * (0.5 + 0.5 * ll)),
                        (0.042, 0.012, 0.026), (0, math.radians(side * 12), 0), m_azure, outfit_col, subdiv=2)

    # 4. 泡泡袖、青条纹袖套（含轴向螺旋扭转修改器）、手枪道具
    arm_twists = {"R": ${rArmTwist}, "L": ${lArmTwist}}
    for side, tag in [(-1, "R"), (1, "L")]:
        add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"PuffSleeve_{tag}",
                        (side * 0.165, 0, 1.21 * (0.5 + 0.5 * ll)), (0.062, 0.058, 0.072), (0, 0, 0), m_blouse, outfit_col)
        arm_obj = add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"ArmSleeve_{tag}",
                        (side * 0.255, 0, 0.99 * (0.5 + 0.5 * ll)), (0.032, 0.032, 0.22),
                        (0, math.radians(side * -24), 0), m_tights, outfit_col, subdiv=3)
        add_twist_modifier(arm_obj, arm_twists[tag], 'Z')

    # 右手紧凑金属手枪
    add_smooth_mesh(bpy.ops.mesh.primitive_cube_add, "Prop_PistolSlide",
                    (-0.37, -0.06, 0.80), (0.015, 0.09, 0.022), (0, 0, math.radians(20)), m_gun, outfit_col, subdiv=1)
    add_smooth_mesh(bpy.ops.mesh.primitive_cube_add, "Prop_PistolGrip",
                    (-0.35, -0.02, 0.74), (0.014, 0.022, 0.052), (math.radians(-16), 0, math.radians(20)), m_gun, outfit_col, subdiv=1)

    # 5. 双腿条纹丝袜（含大腿/小腿轴向螺旋扭转修改器）与青底高跟鞋
    thigh_twists = {"R": ${rThighTwist}, "L": ${lThighTwist}}
    calf_twists = {"R": ${rCalfTwist}, "L": ${lCalfTwist}}
    for side, tag in [(-1, "R"), (1, "L")]:
        thigh_obj = add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Thigh_Striped_{tag}",
                        (side * 0.082, 0, 0.66 * ll), (0.068, 0.072, 0.21 * ll), (0, 0, 0), m_tights, outfit_col, subdiv=3)
        add_twist_modifier(thigh_obj, thigh_twists[tag], 'Z')
        calf_obj = add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Calf_Cyan_{tag}",
                        (side * 0.088, 0, 0.26 * ll), (0.044, 0.048, 0.20 * ll), (0, 0, 0), m_cyan, outfit_col, subdiv=3)
        add_twist_modifier(calf_obj, calf_twists[tag], 'Z')
        add_smooth_mesh(bpy.ops.mesh.primitive_cube_add, f"Shoe_Heel_{tag}",
                        (side * 0.088, -0.045, 0.036), (0.036, 0.088, 0.028), (0, 0, 0), m_shoe, outfit_col, subdiv=2)
        add_smooth_mesh(bpy.ops.mesh.primitive_cube_add, f"Shoe_CyanSole_{tag}",
                        (side * 0.088, -0.045, 0.008), (0.037, 0.09, 0.008), (0, 0, 0), m_cyan, outfit_col, subdiv=0)

    # 6. 三点影棚布光与摄像机
    lights = [
        ("Key_Light", 'AREA', (2.2, -2.6, 2.8), (math.radians(52), 0, math.radians(38)), 160, (1.0, 0.96, 0.92)),
        ("Fill_Light", 'AREA', (-2.4, -1.8, 1.8), (math.radians(68), 0, math.radians(-52)), 75, (0.76, 0.88, 1.0)),
        ("Rim_Light", 'AREA', (0.4, 2.6, 2.3), (math.radians(-55), 0, math.radians(172)), 135, (0.55, 0.92, 1.0)),
    ]
    for lname, ltype, loc, rot, energy, color in lights:
        ldata = bpy.data.lights.new(name=lname, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == 'AREA':
            ldata.size = 1.6
        lobj = bpy.data.objects.new(name=lname, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        link_obj(lobj, studio_col)

    cam_data = bpy.data.cameras.new("Studio_Camera")
    cam_data.lens = 50
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    cam_obj.location = (0.0, -2.75, 1.05)
    cam_obj.rotation_euler = (math.radians(84), 0, 0)
    link_obj(cam_obj, studio_col)
    bpy.context.scene.camera = cam_obj

    print("人偶塑形工坊: Blender 角色基底与程序化材质构建完成！")

if __name__ == "__main__":
    build_character()
`;
}

export function downloadBlenderScript(
  params: CharacterParams,
  pose: PosePreset,
  limbAdjustments: LimbAdjustments = createDefaultLimbAdjustments(),
  filename = 'anime_character_blender.py'
): void {
  const code = generateBlenderPythonScript(params, pose, limbAdjustments);
  const blob = new Blob([code], { type: 'text/x-python;charset=utf-8' });
  triggerDownload(blob, filename);
}
