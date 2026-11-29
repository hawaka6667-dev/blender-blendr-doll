import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Download, X } from 'lucide-react';
import { BottomDock, DockTab } from './components/BottomDock';
import { ExportModal } from './components/ExportModal';
import { ViewportCanvas } from './components/ViewportCanvas';
import {
  CameraPreset,
  CharacterParams,
  createDefaultLimbAdjustments,
  DEFAULT_CHARACTER_PARAMS,
  DEFAULT_PART_VISIBILITY,
  LimbAdjustment,
  LimbAdjustments,
  LimbId,
  MeshStats,
  PartVisibility,
  PosePreset,
  ShadingMode,
} from './types/model';

const CAMERA_TABS: { id: CameraPreset; label: string }[] = [
  { id: 'artwork', label: '原画视角' },
  { id: 'front', label: '正面' },
  { id: 'side', label: '侧面' },
  { id: 'back', label: '背面' },
  { id: 'closeup', label: '面部特写' },
];

export default function App() {
  const [pose, setPose] = useState<PosePreset>('artwork');
  const [params, setParams] = useState<CharacterParams>(DEFAULT_CHARACTER_PARAMS);
  const [limbAdjustments, setLimbAdjustments] = useState<LimbAdjustments>(() =>
    createDefaultLimbAdjustments()
  );
  const [selectedLimb, setSelectedLimb] = useState<LimbId>('rightArm');
  const [dockTab, setDockTab] = useState<DockTab>('pose');
  const [shading, setShading] = useState<ShadingMode>('pbr');
  const [wireframe, setWireframe] = useState(false);
  const [visibility, setVisibility] = useState<PartVisibility>(DEFAULT_PART_VISIBILITY);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('artwork');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showReference, setShowReference] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [refImgError, setRefImgError] = useState(false);
  const [stats, setStats] = useState<MeshStats>({ vertices: 0, triangles: 0, parts: 0 });

  const exportTargetGetterRef = useRef<() => THREE.Object3D | null>(() => null);

  const handleRegisterExportTarget = useCallback((getter: () => THREE.Object3D | null) => {
    exportTargetGetterRef.current = getter;
  }, []);

  const handleStatsReady = useCallback((nextStats: MeshStats) => {
    setStats(nextStats);
  }, []);

  const handlePoseChange = useCallback((nextPose: PosePreset) => {
    setPose(nextPose);
    setLimbAdjustments(createDefaultLimbAdjustments());
  }, []);

  const handleLimbChange = useCallback(
    (limb: LimbId, field: keyof LimbAdjustment, value: number) => {
      setLimbAdjustments((prev) => ({
        ...prev,
        [limb]: { ...prev[limb], [field]: value },
      }));
    },
    []
  );

  const handleResetLimb = useCallback((limb: LimbId) => {
    setLimbAdjustments((prev) => ({
      ...prev,
      [limb]: { pitch: 0, roll: 0, bend: 0, upperTwist: 0, lowerTwist: 0 },
    }));
  }, []);

  const handleResetAllLimbs = useCallback(() => {
    setLimbAdjustments(createDefaultLimbAdjustments());
  }, []);

  const handleSelectLimbFromViewport = useCallback((limb: LimbId) => {
    setSelectedLimb(limb);
    setDockTab('limbs');
    setDockCollapsed(false);
  }, []);

  const handleParamChange = useCallback(
    <K extends keyof CharacterParams>(key: K, value: CharacterParams[K]) => {
      setParams((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleTogglePart = useCallback((key: keyof PartVisibility) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  }, []);

  const handleResetCamera = useCallback(() => {
    setCameraPreset(pose === 'artwork' ? 'artwork' : 'front');
    setCameraTrigger((n) => n + 1);
  }, [pose]);

  // Keyboard shortcut 'H' to toggle Zen/Cinema mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape' && exportOpen) {
        setExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#161a24] select-none">
      {/* Full-viewport unobstructed 3D studio canvas */}
      <ViewportCanvas
        pose={pose}
        params={params}
        limbAdjustments={limbAdjustments}
        shading={shading}
        wireframe={wireframe}
        visibility={visibility}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        autoRotate={autoRotate}
        onSelectLimb={handleSelectLimbFromViewport}
        onStatsReady={handleStatsReady}
        onRegisterExportTarget={handleRegisterExportTarget}
      />

      {/* Minimal 3-Zone Top Bar (strictly single-row, no badges/pills, no backdrop-blur) */}
      <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-8 px-6 py-3.5 bg-[#12151d]/92 border-b border-white/8">
        <span className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          人偶塑形工坊
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          {CAMERA_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectCamera(tab.id)}
              className={`pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cameraPreset === tab.id
                  ? 'text-cyan-300 border-b border-cyan-400'
                  : 'hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#061318] bg-[#14c2e0] hover:bg-[#22d3ee] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出至 Blender</span>
          </button>
        </div>
      </header>

      {/* Optional toggleable Reference Artwork Comparison Preview */}
      {showReference && (
        <aside className="fixed top-16 left-5 z-20 w-56 bg-[#161a24] border border-white/12 rounded-xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/8">
            <span className="text-xs font-medium text-slate-200">参考原画</span>
            <button
              type="button"
              onClick={() => setShowReference(false)}
              aria-label="关闭参考原画"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="p-2 bg-[#0f131b]">
            {!refImgError ? (
              <img
                src="/assets/aistudio/image_21fd6880.png"
                alt="用户上传的角色参考原画"
                referrerPolicy="no-referrer"
                onError={() => setRefImgError(true)}
                className="w-full h-auto rounded-lg object-contain"
              />
            ) : (
              <div className="h-36 flex items-center justify-center rounded-lg bg-[#181d29] text-xs text-slate-400">
                参考原图加载失败
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <BottomDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        activeTab={dockTab}
        onTabChange={setDockTab}
        pose={pose}
        onPoseChange={handlePoseChange}
        selectedLimb={selectedLimb}
        onSelectLimb={setSelectedLimb}
        limbAdjustments={limbAdjustments}
        onLimbChange={handleLimbChange}
        onResetLimb={handleResetLimb}
        onResetAllLimbs={handleResetAllLimbs}
        params={params}
        onParamChange={handleParamChange}
        onResetParams={() => setParams(DEFAULT_CHARACTER_PARAMS)}
        shading={shading}
        onShadingChange={setShading}
        wireframe={wireframe}
        onToggleWireframe={() => setWireframe((v) => !v)}
        visibility={visibility}
        onTogglePart={handleTogglePart}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((v) => !v)}
        showReference={showReference}
        onToggleReference={() => setShowReference((v) => !v)}
        onResetCamera={handleResetCamera}
      />

      {/* Blender Export Modal (GLB / OBJ / BPY Script) */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        getExportTarget={() => exportTargetGetterRef.current()}
        params={params}
        pose={pose}
        limbAdjustments={limbAdjustments}
        stats={stats}
      />
    </div>
  );
}
