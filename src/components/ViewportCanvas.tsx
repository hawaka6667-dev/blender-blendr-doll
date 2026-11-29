import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildAnimeCharacter, CharacterRigController } from '../three/characterBuilder';
import { createCharacterTextures } from '../three/textures';
import {
  CameraPreset,
  CharacterParams,
  LimbAdjustments,
  LimbId,
  MeshStats,
  PartVisibility,
  PosePreset,
  ShadingMode,
} from '../types/model';

interface ViewportCanvasProps {
  pose: PosePreset;
  params: CharacterParams;
  limbAdjustments: LimbAdjustments;
  shading: ShadingMode;
  wireframe: boolean;
  visibility: PartVisibility;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  autoRotate: boolean;
  onSelectLimb?: (limb: LimbId) => void;
  onStatsReady: (stats: MeshStats) => void;
  onRegisterExportTarget: (getter: () => THREE.Object3D | null) => void;
}

interface CameraTargetSpec {
  pos: [number, number, number];
  target: [number, number, number];
}

function getCameraSpec(preset: CameraPreset, pose: PosePreset): CameraTargetSpec {
  const isArtwork = pose === 'artwork';
  const centerY = isArtwork ? 0.66 : 0.92;
  const headY = isArtwork ? 1.06 : 1.44;

  switch (preset) {
    case 'artwork':
      return isArtwork
        ? { pos: [0.14, 0.88, 2.38], target: [-0.02, 0.72, 0.04] }
        : { pos: [0.55, 1.05, 2.55], target: [0, 0.92, 0] };
    case 'front':
      return { pos: [0, centerY + 0.08, 2.45], target: [0, centerY, 0] };
    case 'side':
      return { pos: [2.4, centerY + 0.08, 0.12], target: [0, centerY, 0] };
    case 'back':
      return { pos: [0, centerY + 0.08, -2.45], target: [0, centerY, 0] };
    case 'closeup':
      return isArtwork
        ? { pos: [-0.40, headY + 0.04, 0.96], target: [-0.40, headY, 0.05] }
        : { pos: [0.0, headY + 0.04, 0.92], target: [0, headY - 0.02, 0] };
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

// Reusable scratch vectors & raycaster outside loops/handlers to prevent GC pressure
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

export function ViewportCanvas({
  pose,
  params,
  limbAdjustments,
  shading,
  wireframe,
  visibility,
  cameraPreset,
  cameraTrigger,
  autoRotate,
  onSelectLimb,
  onStatsReady,
  onRegisterExportTarget,
}: ViewportCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest props in refs so WebGL lifecycle never tears down on UI updates
  const stateRef = useRef({
    pose,
    params,
    limbAdjustments,
    shading,
    wireframe,
    visibility,
    autoRotate,
    onSelectLimb,
  });
  stateRef.current = {
    pose,
    params,
    limbAdjustments,
    shading,
    wireframe,
    visibility,
    autoRotate,
    onSelectLimb,
  };

  const requestRenderRef = useRef<(() => void) | null>(null);
  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(0.35, 0.88, 2.35),
    target: new THREE.Vector3(0.06, 0.68, 0),
  });
  const rigRef = useRef<CharacterRigController | null>(null);
  const gridMeshRef = useRef<THREE.Mesh | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);

  // Initialize Three.js WebGL scene once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    isSoftwareGlRef.current = isSoftwareGl;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161a24);
    scene.fog = new THREE.FogExp2(0x161a24, 0.085);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 40);
    const initialCam = getCameraSpec('artwork', stateRef.current.pose);
    camera.position.set(...initialCam.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Balanced studio environment map (0.42 intensity prevents blowing out whites & washing out dark navy)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    // Crisp 3-Point Anime Figurine Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdcebff, 0x202638, 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 1.72);
    keyLight.position.set(2.2, 3.4, 2.9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 2.0;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc2dcff, 0.48);
    fillLight.position.set(-2.5, 1.6, 1.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x6ae0ff, 1.05);
    rimLight.position.set(-0.6, 2.4, -2.8);
    scene.add(rimLight);

    // Procedural textures & character assembly
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createCharacterTextures(maxAnisotropy);
    const rig = buildAnimeCharacter(textures);
    rigRef.current = rig;
    scene.add(rig.root);

    onStatsReady(rig.stats);
    onRegisterExportTarget(() => rig.root);

    // Studio floor turntable & soft radial contact shadow grounding
    const floorGeo = new THREE.CircleGeometry(3.2, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f2c,
      roughness: 0.88,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.025;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridGeo = new THREE.PlaneGeometry(3.4, 3.4);
    gridGeo.rotateX(-Math.PI / 2);
    const gridMat = new THREE.MeshBasicMaterial({
      map: textures.turntableMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const gridMesh = new THREE.Mesh(gridGeo, gridMat);
    gridMesh.position.y = -0.004;
    gridMeshRef.current = gridMesh;
    scene.add(gridMesh);

    const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = -0.001;
    scene.add(shadowPlane);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.55;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.35;
    controls.update();
    controlsRef.current = controls;

    // Cancel scripted camera transition immediately when user grabs the viewport
    const onControlStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Pre-warm shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand renderer with software-WebGL fence pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min((now - lastTime) / 1000, 0.08);
        lastTime = now;

        const st = stateRef.current;
        const rigAnimating = rig.update(
          delta,
          st.pose,
          st.params,
          st.visibility,
          st.limbAdjustments
        );
        gridMesh.visible = st.visibility.grid;

        let cameraAnimating = false;
        const goal = cameraGoalRef.current;
        if (goal.active) {
          const lambda = 8.5;
          _desiredPos.copy(goal.pos);
          _desiredTarget.copy(goal.target);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, lambda, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, lambda, delta);

          const distPos = camera.position.distanceTo(_desiredPos);
          const distTgt = controls.target.distanceTo(_desiredTarget);
          if (distPos < 0.005 && distTgt < 0.005) {
            camera.position.copy(_desiredPos);
            controls.target.copy(_desiredTarget);
            goal.active = false;
          } else {
            cameraAnimating = true;
          }
        }

        const autoRotating = !isSoftwareGl && st.autoRotate;
        controls.autoRotate = autoRotating;
        const controlsMoved = controls.update();

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || rigAnimating || cameraAnimating || autoRotating || controlsMoved) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    // Click-only raycasting on character limbs (ignores OrbitControls drags > 5px)
    let downX = 0;
    let downY = 0;
    let trackingClick = false;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      downX = e.clientX;
      downY = e.clientY;
      trackingClick = true;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!trackingClick || e.button !== 0) return;
      trackingClick = false;
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (dx * dx + dy * dy > 25) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObject(rig.root, true);
      for (let i = 0; i < hits.length; i++) {
        let cur: THREE.Object3D | null = hits[i].object;
        let visible = true;
        let foundLimb: LimbId | undefined;
        while (cur) {
          if (!cur.visible) {
            visible = false;
            break;
          }
          if (!foundLimb && typeof cur.userData?.limbId === 'string') {
            foundLimb = cur.userData.limbId as LimbId;
          }
          cur = cur.parent;
        }
        if (!visible) continue;
        if (foundLimb) {
          stateRef.current.onSelectLimb?.(foundLimb);
          break;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      rig.dispose();
      textures.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      gridGeo.dispose();
      gridMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      onRegisterExportTarget(() => null);
    };
  }, [onRegisterExportTarget, onStatsReady]);

  // React to shading / wireframe mode changes
  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.setShadingMode(shading, wireframe);
      requestRenderRef.current?.();
    }
  }, [shading, wireframe]);

  // React to pose, proportion params, limb rotations, visibility, or autoRotate changes
  useEffect(() => {
    if (gridMeshRef.current) {
      gridMeshRef.current.visible = visibility.grid;
    }
    if (controlsRef.current && !isSoftwareGlRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
    requestRenderRef.current?.();
  }, [pose, params, limbAdjustments, visibility, autoRotate]);

  // Trigger smooth damped camera transition on preset click or pose change
  useEffect(() => {
    const spec = getCameraSpec(cameraPreset, pose);
    cameraGoalRef.current.pos.set(...spec.pos);
    cameraGoalRef.current.target.set(...spec.target);
    cameraGoalRef.current.active = true;
    requestRenderRef.current?.();
  }, [cameraPreset, cameraTrigger, pose]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#161a24]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#161a24]/95 text-center p-6">
          <div className="max-w-sm space-y-2">
            <p className="text-base font-semibold text-slate-100">3D 渲染上下文已暂停</p>
            <p className="text-sm text-slate-400">正在等待图形设备恢复，或请刷新页面继续查看模型。</p>
          </div>
        </div>
      )}
    </div>
  );
}
