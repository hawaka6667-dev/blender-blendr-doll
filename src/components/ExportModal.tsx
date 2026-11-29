import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Check, Code2, Copy, Download, FileBox, X } from 'lucide-react';
import {
  downloadBlenderScript,
  exportCharacterToGLB,
  exportCharacterToOBJ,
  generateBlenderPythonScript,
} from '../three/blenderExporter';
import {
  CharacterParams,
  LimbAdjustments,
  MeshStats,
  PosePreset,
} from '../types/model';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  getExportTarget: () => THREE.Object3D | null;
  params: CharacterParams;
  pose: PosePreset;
  limbAdjustments: LimbAdjustments;
  stats: MeshStats;
}

export function ExportModal({
  open,
  onClose,
  getExportTarget,
  params,
  pose,
  limbAdjustments,
  stats,
}: ExportModalProps) {
  const [exporting, setExporting] = useState<'glb' | 'obj' | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const pythonScript = useMemo(
    () => generateBlenderPythonScript(params, pose, limbAdjustments),
    [params, pose, limbAdjustments]
  );

  if (!open) return null;

  const handleExportGLB = async () => {
    const target = getExportTarget();
    if (!target) return;
    setExporting('glb');
    setFeedback(null);
    try {
      await exportCharacterToGLB(target, `anime_character_${pose}.glb`);
      setFeedback('已导出 GLB 文件，可在 Blender 中通过「文件 → 导入 → glTF 2.0」打开。');
    } catch {
      setFeedback('导出 GLB 失败，请重试。');
    } finally {
      setExporting(null);
    }
  };

  const handleExportOBJ = () => {
    const target = getExportTarget();
    if (!target) return;
    setExporting('obj');
    setFeedback(null);
    try {
      exportCharacterToOBJ(target, `anime_character_${pose}.obj`);
      setFeedback('已导出 OBJ 网格文件。');
    } catch {
      setFeedback('导出 OBJ 失败，请重试。');
    } finally {
      setExporting(null);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(pythonScript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFeedback('剪贴板受限，请直接点击「下载 .py 脚本」。');
    }
  };

  const handleDownloadScript = () => {
    downloadBlenderScript(params, pose, limbAdjustments, `anime_character_${pose}.py`);
    setFeedback('已下载 Blender Python 脚本，可在 Blender Scripting 工作区直接运行。');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#161a24] border border-white/12 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div>
            <h2 className="text-base font-semibold text-white">导出模型至 Blender</h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono-nums">
              {stats.vertices.toLocaleString()} 顶点 · {stats.triangles.toLocaleString()} 三角面 · {stats.parts} 个独立部件
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导出窗口"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/6 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Mesh Export Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleExportGLB}
              disabled={exporting !== null}
              className="flex items-start gap-3 p-4 text-left bg-[#14c2e0] hover:bg-[#19d2f2] disabled:opacity-60 text-[#071319] rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold">
                  {exporting === 'glb' ? '正在打包 GLB...' : '下载 .glb 模型（推荐）'}
                </div>
                <div className="text-xs text-[#0a2a36] mt-0.5">
                  保留完整部件层级、肢体螺旋扭转网格、贴图与 PBR 材质
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleExportOBJ}
              disabled={exporting !== null}
              className="flex items-start gap-3 p-4 text-left bg-[#1e2432] hover:bg-[#262d3f] disabled:opacity-60 text-slate-100 border border-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <FileBox className="w-5 h-5 shrink-0 mt-0.5 text-cyan-300" />
              <div>
                <div className="text-sm font-semibold">下载 .obj 网格</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  通用纯几何网格，适合导入 ZBrush / Blender 雕刻细化
                </div>
              </div>
            </button>
          </div>

          {feedback && (
            <p className="text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 rounded-lg px-3.5 py-2.5">
              {feedback}
            </p>
          )}

          {/* Blender Python bpy script block */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <Code2 className="w-4 h-4 text-cyan-400" />
                <span>Blender Python (bpy) 程序化建模脚本</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#1e2432] hover:bg-[#272f42] border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-cyan-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '已复制' : '复制脚本'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#1e2432] hover:bg-[#272f42] border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>下载 .py</span>
                </button>
              </div>
            </div>

            <pre className="h-52 overflow-auto studio-scroll bg-[#0d1017] border border-white/8 rounded-lg p-3.5 text-[11px] leading-relaxed font-mono-nums text-slate-300">
              <code>{pythonScript}</code>
            </pre>
            <p className="text-xs text-slate-400">
              提示：若需在 Blender 中快速绑骨（Rigify），建议先将姿势切换为「绑骨 A-Pose」再导出 .glb。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
