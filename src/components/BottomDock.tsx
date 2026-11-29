import {
  ChevronDown,
  ChevronUp,
  Eye,
  Image as ImageIcon,
  Layers,
  Move3d,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CharacterParams,
  LimbAdjustment,
  LimbAdjustments,
  LimbId,
  PartVisibility,
  PosePreset,
  ShadingMode,
} from '../types/model';

export type DockTab = 'pose' | 'limbs' | 'sculpt' | 'shading';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeTab: DockTab;
  onTabChange: (tab: DockTab) => void;
  pose: PosePreset;
  onPoseChange: (pose: PosePreset) => void;
  selectedLimb: LimbId;
  onSelectLimb: (limb: LimbId) => void;
  limbAdjustments: LimbAdjustments;
  onLimbChange: (limb: LimbId, field: keyof LimbAdjustment, value: number) => void;
  onResetLimb: (limb: LimbId) => void;
  onResetAllLimbs: () => void;
  params: CharacterParams;
  onParamChange: <K extends keyof CharacterParams>(key: K, value: CharacterParams[K]) => void;
  onResetParams: () => void;
  shading: ShadingMode;
  onShadingChange: (mode: ShadingMode) => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
  visibility: PartVisibility;
  onTogglePart: (key: keyof PartVisibility) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  showReference: boolean;
  onToggleReference: () => void;
  onResetCamera: () => void;
}

const SLIDER_CONFIGS: {
  key: keyof CharacterParams;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}[] = [
  { key: 'headScale', label: '头部比例', min: 0.85, max: 1.2, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'bowScale', label: '头饰发结', min: 0.7, max: 1.35, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'hairLength', label: '后发长度', min: 0.75, max: 1.25, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'legLength', label: '腿部修长', min: 0.88, max: 1.15, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'waistSlim', label: '上身轮廓', min: 0.85, max: 1.15, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'explodeFactor', label: '部件拆解', min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
];

const LIMB_OPTIONS: { id: LimbId; label: string; isArm: boolean }[] = [
  { id: 'rightArm', label: '右臂 · 持枪', isArm: true },
  { id: 'leftArm', label: '左臂', isArm: true },
  { id: 'rightLeg', label: '右腿 · 上叠', isArm: false },
  { id: 'leftLeg', label: '左腿 · 下承', isArm: false },
];

function formatDeg(val: number): string {
  const rounded = Math.round(val);
  return rounded > 0 ? `+${rounded}°` : `${rounded}°`;
}

export function BottomDock({
  collapsed,
  onToggleCollapse,
  activeTab,
  onTabChange,
  pose,
  onPoseChange,
  selectedLimb,
  onSelectLimb,
  limbAdjustments,
  onLimbChange,
  onResetLimb,
  onResetAllLimbs,
  params,
  onParamChange,
  onResetParams,
  shading,
  onShadingChange,
  wireframe,
  onToggleWireframe,
  visibility,
  onTogglePart,
  autoRotate,
  onToggleAutoRotate,
  showReference,
  onToggleReference,
  onResetCamera,
}: BottomDockProps) {
  const isSelectedArm = selectedLimb === 'rightArm' || selectedLimb === 'leftArm';
  const currentLimbAdj = limbAdjustments[selectedLimb];

  const limbSliders: {
    field: keyof LimbAdjustment;
    label: string;
    min: number;
    max: number;
  }[] = [
    { field: 'pitch', label: isSelectedArm ? '肩部俯仰' : '髋部俯仰', min: -70, max: 70 },
    { field: 'roll', label: isSelectedArm ? '肩部外展' : '髋部外展', min: -65, max: 65 },
    { field: 'bend', label: isSelectedArm ? '肘部弯曲' : '膝部弯曲', min: -65, max: 65 },
    {
      field: 'upperTwist',
      label: isSelectedArm ? '上臂轴向扭转（贴图）' : '大腿轴向扭转（贴图）',
      min: -110,
      max: 110,
    },
    {
      field: 'lowerTwist',
      label: isSelectedArm ? '前臂旋前旋后（贴图）' : '小腿轴向扭转（贴图）',
      min: -135,
      max: 135,
    },
  ];

  return (
    <div
      className="fixed bottom-5 left-1/2 z-20 w-[min(920px,94vw)] pointer-events-none"
      style={{
        transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
        transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Collapse / Expand Zen Mode handle */}
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-300 bg-[#171c26] hover:bg-[#1e2432] hover:text-white border border-white/10 rounded-lg shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? '展开塑形面板 (H)' : '收起面板 (H)'}</span>
        </button>
      </div>

      {/* Main unified bottom dock (no backdrop-blur over WebGL) */}
      <div className="pointer-events-auto bg-[#161a24] border border-white/10 rounded-xl shadow-2xl p-4">
        {/* Top row inside dock: Tab switcher + Quick utility actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-white/8">
          <div className="flex items-center gap-1 p-1 bg-[#0f131b] rounded-lg border border-white/6">
            <button
              type="button"
              onClick={() => onTabChange('pose')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'pose'
                  ? 'bg-[#14c2e0] text-[#081318]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>姿势与视角</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('limbs')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'limbs'
                  ? 'bg-[#14c2e0] text-[#081318]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Move3d className="w-3.5 h-3.5" />
              <span>肢体旋转</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('sculpt')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'sculpt'
                  ? 'bg-[#14c2e0] text-[#081318]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>形体微调</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('shading')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'shading'
                  ? 'bg-[#14c2e0] text-[#081318]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>着色与部件</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleReference}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showReference
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/40'
                  : 'bg-[#1d2331] text-slate-300 border-white/8 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>原画对比</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutoRotate}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoRotate
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/40'
                  : 'bg-[#1d2331] text-slate-300 border-white/8 hover:text-white'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>自动旋转</span>
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#1d2331] hover:text-white border border-white/8 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置视角</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Pose Presets */}
        {activeTab === 'pose' && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'artwork', label: '原画姿势', desc: '参考图同款屈膝悬空姿态' },
                  { id: 'apose', label: '绑骨 A-Pose', desc: '标准对称站姿，适合 Blender 绑骨' },
                  { id: 'showcase', label: '展示站姿', desc: '手办展示站姿' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPoseChange(item.id)}
                  className={`px-3.5 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                    pose === item.id
                      ? 'bg-cyan-500/12 border-cyan-400/50 text-white'
                      : 'bg-[#11151e] border-white/8 text-slate-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold whitespace-nowrap">{item.label}</div>
                  <div className="text-[11px] text-slate-400 whitespace-nowrap mt-0.5">{item.desc}</div>
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-400">
              <span>点击肢体可选中旋转</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span>左键环绕</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span>滚轮缩放</span>
            </div>
          </div>
        )}

        {/* Tab 2: Interactive Limb Rotation & Anatomical Helical Texture Twist */}
        {activeTab === 'limbs' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {LIMB_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectLimb(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedLimb === item.id
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                        : 'bg-[#11151e] border-white/8 text-slate-300 hover:text-white hover:border-white/20'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => onResetLimb(selectedLimb)}
                  className="text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  重置当前肢体
                </button>
                <span className="text-slate-700">|</span>
                <button
                  type="button"
                  onClick={onResetAllLimbs}
                  className="text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  重置全部肢体
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
              {limbSliders.map((cfg) => (
                <label key={cfg.field} className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-slate-300 font-medium truncate">{cfg.label}</span>
                    <span className="font-mono-nums text-cyan-300 text-[11px] shrink-0">
                      {formatDeg(currentLimbAdj[cfg.field])}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={cfg.min}
                    max={cfg.max}
                    step={1}
                    value={currentLimbAdj[cfg.field]}
                    onChange={(e) =>
                      onLimbChange(selectedLimb, cfg.field, parseFloat(e.target.value))
                    }
                    className="studio-slider"
                  />
                </label>
              ))}
              <div className="flex items-center text-[11px] leading-relaxed text-slate-400 bg-[#10141d] border border-white/6 rounded-lg px-3 py-2">
                可直接点击 3D 模型手臂或双腿切换；轴向扭转采用解剖渐进扭曲，实时带动条纹贴图与手脚同步旋拧。
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Proportion / Sculpt Sliders */}
        {activeTab === 'sculpt' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
              {SLIDER_CONFIGS.map((cfg) => (
                <label key={cfg.key} className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">{cfg.label}</span>
                    <span className="font-mono-nums text-cyan-300 text-[11px]">
                      {cfg.format(params[cfg.key])}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={cfg.min}
                    max={cfg.max}
                    step={cfg.step}
                    value={params[cfg.key]}
                    onChange={(e) => onParamChange(cfg.key, parseFloat(e.target.value))}
                    className="studio-slider"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onResetParams}
                className="text-xs text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                恢复默认比例
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Shading Modes & Part Visibility */}
        {activeTab === 'shading' && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 whitespace-nowrap">视口着色</span>
              <div className="flex items-center gap-1 p-1 bg-[#0f131b] rounded-lg border border-white/6">
                {(
                  [
                    { id: 'pbr', label: '成品材质' },
                    { id: 'clay', label: '白模粘土' },
                    { id: 'normal', label: '法线检查' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onShadingChange(mode.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      shading === mode.id
                        ? 'bg-slate-200 text-slate-900'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onToggleWireframe}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  wireframe
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/50'
                    : 'bg-[#11151e] text-slate-300 border-white/8 hover:text-white'
                }`}
              >
                线框叠加
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'pistol', label: '手枪' },
                  { key: 'headBow', label: '发结' },
                  { key: 'backHair', label: '长后发' },
                  { key: 'ruffles', label: '荷叶边' },
                  { key: 'grid', label: '网格' },
                  { key: 'rigGuides', label: '左右骨骼' },
                ] as const
              ).map((part) => (
                <button
                  key={part.key}
                  type="button"
                  onClick={() => onTogglePart(part.key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    visibility[part.key]
                      ? 'bg-[#1e2535] text-slate-100 border-white/15'
                      : 'bg-[#11151e] text-slate-500 border-white/6 hover:text-slate-300'
                  }`}
                >
                  {part.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
