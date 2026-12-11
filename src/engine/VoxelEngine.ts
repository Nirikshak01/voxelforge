import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STUDIO_THEMES } from '../themes';
import {
  MATERIAL_TYPES,
  MaterialType,
  SculptTool,
  ThemeId,
  VisualSettings,
  VoxelData,
} from '../types';

interface VoxelParticle {
  key: string;
  gx: number;
  gy: number;
  gz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  vScale: number;
  hex: string;
  color: THREE.Color;
  material: MaterialType;
  swatch: string;
  delay: number;
}

export interface EngineCallbacks {
  onFpsUpdate?: (fps: number) => void;
  onSculptCommit?: (event: {
    type: 'add' | 'erase' | 'paint';
    x: number;
    y: number;
    z: number;
  }) => void;
  onHoverCoord?: (coord: { x: number; y: number; z: number } | null) => void;
  onContextLost?: (lost: boolean) => void;
}

const MAX_INSTANCES_PER_MAT = 10000;
const GRID_MIN_XZ = -32;
const GRID_MAX_XZ = 32;
const GRID_MIN_Y = 0;
const GRID_MAX_Y = 64;

// Reusable math objects outside animation loop (zero GC)
const _dummy = new THREE.Object3D();
const _hitPoint = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _gridBox = new THREE.Box3(
  new THREE.Vector3(GRID_MIN_XZ - 0.5, GRID_MIN_Y, GRID_MIN_XZ - 0.5),
  new THREE.Vector3(GRID_MAX_XZ + 0.5, GRID_MAX_Y + 1, GRID_MAX_XZ + 0.5),
);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createProceduralTexture(
  kind: 'wood' | 'stone',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'wood') {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const shade = 112 + Math.floor(Math.sin(y * 0.25) * 18 + (Math.random() - 0.5) * 20);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 2);
    }
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const w = 16 + Math.random() * 44;
      ctx.fillStyle = 'rgba(60,60,60,0.22)';
      ctx.fillRect(x, y, w, 1.5);
    }
  } else {
    ctx.fillStyle = '#828282';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const s = 1 + Math.random() * 2.5;
      const v = 90 + Math.floor(Math.random() * 75);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, s, s);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class VoxelEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private gridHelper: THREE.GridHelper | null = null;
  private contactShadowMesh: THREE.Mesh;
  private slicePlaneMesh: THREE.Mesh;
  private hoverCursorMesh: THREE.LineSegments;
  private hoverGhostMesh: THREE.Mesh;

  private voxelGeo: THREE.BoxGeometry;
  private materials: Record<MaterialType, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
  private meshes: Record<MaterialType, THREE.InstancedMesh>;
  private proceduralTextures: THREE.Texture[] = [];
  private envTexture: THREE.Texture | null = null;

  private particles: VoxelParticle[] = [];
  private particleMap = new Map<string, VoxelParticle>();
  private shattered = false;

  private sliceY = 999;
  private maxSceneY = 24;
  private sculptTool: SculptTool = 'orbit';
  private brushColor = new THREE.Color('#FF3B30');
  private settings: VisualSettings;

  private raycaster = new THREE.Raycaster();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycast = 0;

  private rafId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private fpsFrames = 0;
  private fpsLastSample = performance.now();
  private resizeObserver: ResizeObserver;

  private cameraResetAnim: {
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  } = {
    active: false,
    targetPos: new THREE.Vector3(24, 20, 26),
    targetLook: new THREE.Vector3(0, 7, 0),
  };

  constructor(
    container: HTMLElement,
    initialSettings: VisualSettings,
    callbacks: EngineCallbacks = {},
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 280);
    this.camera.position.set(24, 19, 26);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 110;
    this.controls.target.set(0, 7, 0);
    this.controls.autoRotate = !this.isSoftwareGl && initialSettings.autoRotate;
    this.controls.autoRotateSpeed = 0.9;
    this.controls.addEventListener('start', () => {
      this.cameraResetAnim.active = false;
    });

    // 3-Point Studio Lighting
    this.hemiLight = new THREE.HemisphereLight(0x8fb4e8, 0x1e1a24, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e6, 2.35);
    this.keyLight.position.set(22, 34, 20);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 110;
    const d = 30;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7cb8ff, 1.15);
    this.rimLight.position.set(-22, 16, -24);
    this.scene.add(this.rimLight);

    // Contact Shadow Grounding Plane
    const shadowTex = createContactShadowTexture();
    this.proceduralTextures.push(shadowTex);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.contactShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), shadowMat);
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.y = -0.02;
    this.scene.add(this.contactShadowMesh);

    // Y-Axis Layer Slicer Visual Plane
    const sliceMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slicePlaneMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), sliceMat);
    this.slicePlaneMesh.rotation.x = -Math.PI / 2;
    this.slicePlaneMesh.visible = false;
    this.scene.add(this.slicePlaneMesh);

    // Sculpt Hover Ghost Preview Cube + Crisp Wireframe Outline
    const ghostGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.hoverGhostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    this.hoverGhostMesh.renderOrder = 4;
    this.hoverGhostMesh.visible = false;
    this.scene.add(this.hoverGhostMesh);

    const cursorEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03));
    this.hoverCursorMesh = new THREE.LineSegments(
      cursorEdges,
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        depthTest: true,
      }),
    );
    this.hoverCursorMesh.renderOrder = 5;
    this.hoverCursorMesh.visible = false;
    this.scene.add(this.hoverCursorMesh);

    // Voxel Geometry & 6 PBR Materials -> 6 InstancedMeshes (< 8 draw calls)
    this.voxelGeo = new THREE.BoxGeometry(1, 1, 1);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const woodBump = createProceduralTexture('wood', maxAniso);
    const stoneBump = createProceduralTexture('stone', maxAniso);
    this.proceduralTextures.push(woodBump, stoneBump);

    const emissiveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveIntensity: 1.35,
      toneMapped: false,
    });
    emissiveMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #if defined( USE_INSTANCING_COLOR )
          totalEmissiveRadiance *= vColor.rgb;
        #endif`,
      );
    };

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.04,
      transparent: true,
      opacity: 0.58,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      ior: 1.48,
      envMapIntensity: 1.35,
      depthWrite: false,
    });

    this.materials = {
      matte: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.82,
        metalness: 0.02,
      }),
      emissive: emissiveMat,
      glass: glassMat,
      metal: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.22,
        metalness: 0.92,
        envMapIntensity: 1.45,
      }),
      wood: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.04,
        bumpMap: woodBump,
        bumpScale: 0.035,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.02,
        bumpMap: stoneBump,
        bumpScale: 0.045,
      }),
    };

    this.meshes = {} as Record<MaterialType, THREE.InstancedMesh>;

    for (const matType of MATERIAL_TYPES) {
      const mesh = new THREE.InstancedMesh(
        this.voxelGeo,
        this.materials[matType],
        MAX_INSTANCES_PER_MAT,
      );
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = !this.isSoftwareGl && matType !== 'glass' && matType !== 'emissive';
      mesh.receiveShadow = !this.isSoftwareGl && matType !== 'emissive';
      if (matType === 'glass') {
        mesh.renderOrder = 2;
      }
      mesh.instanceColor = new THREE.InstancedBufferAttribute(
        new Float32Array(MAX_INSTANCES_PER_MAT * 3),
        3,
      );
      this.meshes[matType] = mesh;
      this.scene.add(mesh);
    }

    this.applyTheme(initialSettings.theme);
    this.applyVisualSettings(initialSettings);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointerleave', this.handlePointerLeave);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false,
    );

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTime = performance.now();
    this.startLoop();
  }

  public applyTheme(themeId: ThemeId) {
    const t = STUDIO_THEMES[themeId] || STUDIO_THEMES.obsidian;
    this.scene.background = new THREE.Color(t.sceneBg);
    this.scene.fog = new THREE.FogExp2(t.fogColor, t.fogDensity);
    this.renderer.toneMappingExposure = t.exposure;

    this.keyLight.color.setHex(t.keyLightColor);
    this.keyLight.intensity = t.keyLightIntensity;
    this.hemiLight.color.setHex(t.hemiSkyColor);
    this.hemiLight.groundColor.setHex(t.hemiGroundColor);
    this.hemiLight.intensity = t.hemiIntensity;
    this.rimLight.color.setHex(t.rimLightColor);
    this.rimLight.intensity = t.rimLightIntensity;

    (this.contactShadowMesh.material as THREE.MeshBasicMaterial).opacity = t.shadowOpacity;

    const accentColor =
      themeId === 'blueprint' ? 0x00d2ff : themeId === 'sunset' ? 0xf97316 : 0xff3b30;
    (this.slicePlaneMesh.material as THREE.MeshBasicMaterial).color.setHex(accentColor);

    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
      this.gridHelper.geometry.dispose();
      const gm = this.gridHelper.material;
      if (Array.isArray(gm)) gm.forEach((m) => m.dispose());
      else gm.dispose();
    }

    this.gridHelper = new THREE.GridHelper(64, 64, t.gridPrimary, t.gridSecondary);
    this.gridHelper.position.y = -0.005;
    this.gridHelper.visible = this.settings.showGrid;
    this.scene.add(this.gridHelper);
  }

  public applyVisualSettings(next: VisualSettings) {
    const themeChanged = next.theme !== this.settings.theme;
    this.settings = { ...next };

    if (themeChanged) {
      this.applyTheme(next.theme);
    }

    if (this.gridHelper) {
      this.gridHelper.visible = next.showGrid;
    }

    this.controls.autoRotate = !this.isSoftwareGl && next.autoRotate;

    for (const matType of MATERIAL_TYPES) {
      const mat = this.materials[matType];
      mat.wireframe = next.wireframe;
      if (matType !== 'glass') {
        mat.transparent = next.wireframe;
        mat.opacity = next.wireframe ? 0.65 : 1.0;
      }
      mat.needsUpdate = true;
    }
  }

  public setSculptTool(tool: SculptTool) {
    this.sculptTool = tool;
    this.hoverCursorMesh.visible = false;
    this.hoverGhostMesh.visible = false;
    this.callbacks.onHoverCoord?.(null);
    this.renderer.domElement.style.cursor = tool === 'orbit' ? 'grab' : 'crosshair';
  }

  public setBrushColor(hex: string) {
    this.brushColor.set(hex);
    (this.hoverGhostMesh.material as THREE.MeshBasicMaterial).color.copy(this.brushColor);
  }

  public setSliceY(layerY: number, maxY: number) {
    this.sliceY = layerY;
    this.maxSceneY = Math.max(1, maxY);
    if (layerY < maxY) {
      this.slicePlaneMesh.visible = true;
      this.slicePlaneMesh.position.y = layerY + 0.52;
    } else {
      this.slicePlaneMesh.visible = false;
    }
  }

  public isShattered(): boolean {
    return this.shattered;
  }

  public setVoxels(voxels: VoxelData[], mode: 'stream' | 'morph' | 'instant' = 'stream') {
    this.shattered = false;

    let maxY = 1;
    for (const v of voxels) {
      if (v.y > maxY) maxY = v.y;
    }
    this.maxSceneY = maxY;

    if (mode === 'instant') {
      this.particles = voxels.map((v) => ({
        key: `${v.x},${v.y},${v.z}`,
        gx: v.x,
        gy: v.y,
        gz: v.z,
        targetX: v.x,
        targetY: v.y + 0.5,
        targetZ: v.z,
        x: v.x,
        y: v.y + 0.5,
        z: v.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
        vScale: 0,
        hex: v.hex,
        color: new THREE.Color(v.hex),
        material: v.material,
        swatch: v.swatch,
        delay: 0,
      }));
      this.rebuildParticleMap();
      return;
    }

    if (mode === 'morph' && this.particles.length > 0) {
      const oldPool = [...this.particles];
      const nextParticles: VoxelParticle[] = [];

      for (let i = 0; i < voxels.length; i++) {
        const v = voxels[i];
        const key = `${v.x},${v.y},${v.z}`;
        if (i < oldPool.length) {
          const p = oldPool[i];
          p.key = key;
          p.gx = v.x;
          p.gy = v.y;
          p.gz = v.z;
          p.targetX = v.x;
          p.targetY = v.y + 0.5;
          p.targetZ = v.z;
          p.hex = v.hex;
          p.color.set(v.hex);
          p.material = v.material;
          p.swatch = v.swatch;
          p.delay = (i % 18) * 0.008;
          p.vy += 3 + Math.random() * 4;
          nextParticles.push(p);
        } else {
          nextParticles.push({
            key,
            gx: v.x,
            gy: v.y,
            gz: v.z,
            targetX: v.x,
            targetY: v.y + 0.5,
            targetZ: v.z,
            x: v.x + (Math.random() - 0.5) * 4,
            y: v.y + 4.5 + Math.random() * 3,
            z: v.z + (Math.random() - 0.5) * 4,
            vx: 0,
            vy: 0,
            vz: 0,
            rotX: (Math.random() - 0.5) * 1.4,
            rotY: (Math.random() - 0.5) * 1.4,
            rotZ: 0,
            vrx: 0,
            vry: 0,
            vrz: 0,
            scale: 0.02,
            vScale: 0,
            hex: v.hex,
            color: new THREE.Color(v.hex),
            material: v.material,
            swatch: v.swatch,
            delay: (i % 14) * 0.008,
          });
        }
      }

      this.particles = nextParticles;
      this.rebuildParticleMap();
      return;
    }

    // Stream mode: preserve existing keyed particles, spring-in newly added voxels
    const nextParticles: VoxelParticle[] = [];
    let newlyAddedIdx = 0;

    for (const v of voxels) {
      const key = `${v.x},${v.y},${v.z}`;
      const existing = this.particleMap.get(key);
      if (existing) {
        if (existing.hex !== v.hex || existing.material !== v.material) {
          existing.hex = v.hex;
          existing.color.set(v.hex);
          existing.material = v.material;
          existing.swatch = v.swatch;
          existing.scale = 1.2;
        }
        nextParticles.push(existing);
      } else {
        const p: VoxelParticle = {
          key,
          gx: v.x,
          gy: v.y,
          gz: v.z,
          targetX: v.x,
          targetY: v.y + 0.5,
          targetZ: v.z,
          x: v.x,
          y: v.y + 2.4,
          z: v.z,
          vx: 0,
          vy: 0,
          vz: 0,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          vrx: 0,
          vry: 0,
          vrz: 0,
          scale: 0.01,
          vScale: 0,
          hex: v.hex,
          color: new THREE.Color(v.hex),
          material: v.material,
          swatch: v.swatch,
          delay: Math.min(0.12, newlyAddedIdx * 0.001),
        };
        newlyAddedIdx++;
        nextParticles.push(p);
      }
    }

    this.particles = nextParticles;
    this.rebuildParticleMap();
  }

  private rebuildParticleMap() {
    this.particleMap.clear();
    for (const p of this.particles) {
      this.particleMap.set(p.key, p);
    }
  }

  public shatter() {
    if (this.particles.length === 0) return;
    this.shattered = true;
    this.hoverCursorMesh.visible = false;
    this.hoverGhostMesh.visible = false;

    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of this.particles) {
      cx += p.x;
      cy += p.y;
      cz += p.z;
    }
    const inv = 1 / this.particles.length;
    cx *= inv;
    cy *= inv * 0.6;
    cz *= inv;

    for (const p of this.particles) {
      const dx = p.x - cx + (Math.random() - 0.5) * 2.5;
      const dy = p.y - cy + 2.0;
      const dz = p.z - cz + (Math.random() - 0.5) * 2.5;
      const len = Math.max(0.5, Math.hypot(dx, dy, dz));
      const speed = 10 + Math.random() * 14;
      p.vx = (dx / len) * speed + (Math.random() - 0.5) * 4;
      p.vy = (dy / len) * speed * 0.9 + 5 + Math.random() * 7;
      p.vz = (dz / len) * speed + (Math.random() - 0.5) * 4;
      p.vrx = (Math.random() - 0.5) * 9;
      p.vry = (Math.random() - 0.5) * 9;
      p.vrz = (Math.random() - 0.5) * 9;
      p.scale = 1;
      p.delay = 0;
    }
  }

  public rebuild() {
    this.shattered = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.delay = (i % 16) * 0.006;
    }
  }

  public resetCamera() {
    this.cameraResetAnim = {
      active: true,
      targetPos: new THREE.Vector3(24, 19, 26),
      targetLook: new THREE.Vector3(0, Math.min(12, Math.max(5, this.maxSceneY * 0.4)), 0),
    };
  }

  public exportOBJ(title = 'voxelforge_model'): string {
    const visibleSet = new Set<string>();
    const visibleParticles: VoxelParticle[] = [];

    for (const p of this.particles) {
      if (p.gy > this.sliceY) continue;
      visibleSet.add(p.key);
      visibleParticles.push(p);
    }

    const lines: string[] = [
      `# VOXELFORGE — OpenUI Lang 3D Voxel Export`,
      `# Model: ${title}`,
      `# Voxels: ${visibleParticles.length}`,
      `o ${title.replace(/[^A-Za-z0-9_-]/g, '_')}`,
      'vn 1 0 0',
      'vn -1 0 0',
      'vn 0 1 0',
      'vn 0 -1 0',
      'vn 0 0 1',
      'vn 0 0 -1',
    ];

    const faces: Array<{
      dir: [number, number, number];
      normalIdx: number;
      corners: Array<[number, number, number]>;
    }> = [
      {
        dir: [1, 0, 0],
        normalIdx: 1,
        corners: [
          [0.5, -0.5, 0.5],
          [0.5, -0.5, -0.5],
          [0.5, 0.5, -0.5],
          [0.5, 0.5, 0.5],
        ],
      },
      {
        dir: [-1, 0, 0],
        normalIdx: 2,
        corners: [
          [-0.5, -0.5, -0.5],
          [-0.5, -0.5, 0.5],
          [-0.5, 0.5, 0.5],
          [-0.5, 0.5, -0.5],
        ],
      },
      {
        dir: [0, 1, 0],
        normalIdx: 3,
        corners: [
          [-0.5, 0.5, 0.5],
          [0.5, 0.5, 0.5],
          [0.5, 0.5, -0.5],
          [-0.5, 0.5, -0.5],
        ],
      },
      {
        dir: [0, -1, 0],
        normalIdx: 4,
        corners: [
          [-0.5, -0.5, -0.5],
          [0.5, -0.5, -0.5],
          [0.5, -0.5, 0.5],
          [-0.5, -0.5, 0.5],
        ],
      },
      {
        dir: [0, 0, 1],
        normalIdx: 5,
        corners: [
          [-0.5, -0.5, 0.5],
          [0.5, -0.5, 0.5],
          [0.5, 0.5, 0.5],
          [-0.5, 0.5, 0.5],
        ],
      },
      {
        dir: [0, 0, -1],
        normalIdx: 6,
        corners: [
          [0.5, -0.5, -0.5],
          [-0.5, -0.5, -0.5],
          [-0.5, 0.5, -0.5],
          [0.5, 0.5, -0.5],
        ],
      },
    ];

    let vertexIndex = 1;
    for (const p of visibleParticles) {
      for (const face of faces) {
        const nx = p.gx + face.dir[0];
        const ny = p.gy + face.dir[1];
        const nz = p.gz + face.dir[2];
        if (visibleSet.has(`${nx},${ny},${nz}`)) continue;

        for (const [cx, cy, cz] of face.corners) {
          lines.push(
            `v ${(p.gx + cx).toFixed(2)} ${(p.gy + 0.5 + cy).toFixed(2)} ${(p.gz + cz).toFixed(2)}`,
          );
        }
        const n = face.normalIdx;
        lines.push(
          `f ${vertexIndex}//${n} ${vertexIndex + 1}//${n} ${vertexIndex + 2}//${n} ${vertexIndex + 3}//${n}`,
        );
        vertexIndex += 4;
      }
    }

    return lines.join('\n');
  }

  public captureSnapshotDataURL(): string {
    const prevCursor = this.hoverCursorMesh.visible;
    const prevGhost = this.hoverGhostMesh.visible;
    this.hoverCursorMesh.visible = false;
    this.hoverGhostMesh.visible = false;
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.hoverCursorMesh.visible = prevCursor;
    this.hoverGhostMesh.visible = prevGhost;
    return dataUrl;
  }

  /**
   * Mathematically exact 3D Amanatides & Woo Grid DDA Voxel Raycaster.
   * Each voxel (gx, gy, gz) occupies [gx - 0.5, gx + 0.5] x [gy, gy + 1] x [gz - 0.5, gz + 0.5].
   * Guarantees surgical face detection on top (+Y), sides (±X/±Z), and bottom (-Y) at ANY height,
   * with zero stale bounding-sphere issues or micro-bevel gap misses.
   */
  private getRaycastHit(
    clientX: number,
    clientY: number,
  ): {
    hitVoxel: VoxelParticle | null;
    adjacentPos: { x: number; y: number; z: number } | null;
  } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);

    const ray = this.raycaster.ray;
    const dir = ray.direction;
    const orig = ray.origin;

    // Intersect ray with buildable grid volume [_gridBox]
    let tStart = 0;
    if (!_gridBox.containsPoint(orig)) {
      const entry = ray.intersectBox(_gridBox, _hitPoint);
      if (!entry) {
        return this.groundPlaneFallback(ray);
      }
      tStart = orig.distanceTo(entry) + 1e-4;
    }

    // Shift into integer grid coordinates where cell (gx, gy, gz) is [gx, gx+1) x [gy, gy+1) x [gz, gz+1)
    const sx = orig.x + dir.x * tStart + 0.5;
    const sy = orig.y + dir.y * tStart;
    const sz = orig.z + dir.z * tStart + 0.5;

    let gx = Math.floor(sx);
    let gy = Math.floor(sy);
    let gz = Math.floor(sz);

    const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
    const stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
    const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;

    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;

    let tMaxX =
      stepX > 0
        ? (gx + 1 - sx) * tDeltaX
        : stepX < 0
          ? (sx - gx) * tDeltaX
          : Infinity;
    let tMaxY =
      stepY > 0
        ? (gy + 1 - sy) * tDeltaY
        : stepY < 0
          ? (sy - gy) * tDeltaY
          : Infinity;
    let tMaxZ =
      stepZ > 0
        ? (gz + 1 - sz) * tDeltaZ
        : stepZ < 0
          ? (sz - gz) * tDeltaZ
          : Infinity;

    // Determine initial entry face normal in case the very first cell is occupied
    let nx = 0;
    let ny = 1;
    let nz = 0;

    const maxSteps = 220;
    for (let step = 0; step < maxSteps; step++) {
      if (
        gx >= GRID_MIN_XZ &&
        gx <= GRID_MAX_XZ &&
        gy >= GRID_MIN_Y &&
        gy <= GRID_MAX_Y &&
        gz >= GRID_MIN_XZ &&
        gz <= GRID_MAX_XZ
      ) {
        if (gy <= this.sliceY) {
          const hit = this.particleMap.get(`${gx},${gy},${gz}`);
          if (hit) {
            const adjX = gx + nx;
            const adjY = gy + ny;
            const adjZ = gz + nz;
            const adjValid =
              adjX >= GRID_MIN_XZ &&
              adjX <= GRID_MAX_XZ &&
              adjY >= GRID_MIN_Y &&
              adjY <= GRID_MAX_Y &&
              adjZ >= GRID_MIN_XZ &&
              adjZ <= GRID_MAX_XZ;
            return {
              hitVoxel: hit,
              adjacentPos: adjValid ? { x: adjX, y: adjY, z: adjZ } : null,
            };
          }
        }
      }

      // Advance to the next grid cell along the closest axis boundary
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          gx += stepX;
          tMaxX += tDeltaX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          gz += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else if (tMaxY < tMaxZ) {
        gy += stepY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        gz += stepZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }

      // Stop if ray exits the grid bounds heading outward
      if (
        (gx < GRID_MIN_XZ && stepX < 0) ||
        (gx > GRID_MAX_XZ && stepX > 0) ||
        (gy < GRID_MIN_Y && stepY < 0) ||
        (gy > GRID_MAX_Y && stepY > 0) ||
        (gz < GRID_MIN_XZ && stepZ < 0) ||
        (gz > GRID_MAX_XZ && stepZ > 0)
      ) {
        break;
      }
    }

    return this.groundPlaneFallback(ray);
  }

  private groundPlaneFallback(ray: THREE.Ray): {
    hitVoxel: VoxelParticle | null;
    adjacentPos: { x: number; y: number; z: number } | null;
  } {
    if (this.sculptTool === 'add') {
      if (ray.intersectPlane(_groundPlane, _hitPoint)) {
        const gx = Math.round(_hitPoint.x);
        const gz = Math.round(_hitPoint.z);
        if (
          gx >= GRID_MIN_XZ &&
          gx <= GRID_MAX_XZ &&
          gz >= GRID_MIN_XZ &&
          gz <= GRID_MAX_XZ
        ) {
          return { hitVoxel: null, adjacentPos: { x: gx, y: 0, z: gz } };
        }
      }
    }
    return { hitVoxel: null, adjacentPos: null };
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.sculptTool === 'orbit' || this.shattered) {
      this.hoverCursorMesh.visible = false;
      this.hoverGhostMesh.visible = false;
      return;
    }
    const now = performance.now();
    if (now - this.lastHoverRaycast < 16) return;
    this.lastHoverRaycast = now;

    const { hitVoxel, adjacentPos } = this.getRaycastHit(e.clientX, e.clientY);
    const cursorMat = this.hoverCursorMesh.material as THREE.LineBasicMaterial;
    const ghostMat = this.hoverGhostMesh.material as THREE.MeshBasicMaterial;

    if (this.sculptTool === 'add' && adjacentPos) {
      this.hoverGhostMesh.position.set(adjacentPos.x, adjacentPos.y + 0.5, adjacentPos.z);
      this.hoverCursorMesh.position.set(adjacentPos.x, adjacentPos.y + 0.5, adjacentPos.z);
      ghostMat.color.copy(this.brushColor);
      cursorMat.color.setHex(0xffffff);
      this.hoverGhostMesh.visible = true;
      this.hoverCursorMesh.visible = true;
      this.callbacks.onHoverCoord?.(adjacentPos);
    } else if (this.sculptTool === 'erase' && hitVoxel) {
      this.hoverGhostMesh.visible = false;
      this.hoverCursorMesh.position.set(hitVoxel.gx, hitVoxel.gy + 0.5, hitVoxel.gz);
      cursorMat.color.setHex(0xff3b30);
      this.hoverCursorMesh.visible = true;
      this.callbacks.onHoverCoord?.({ x: hitVoxel.gx, y: hitVoxel.gy, z: hitVoxel.gz });
    } else if (this.sculptTool === 'paint' && hitVoxel) {
      this.hoverGhostMesh.position.set(hitVoxel.gx, hitVoxel.gy + 0.5, hitVoxel.gz);
      this.hoverCursorMesh.position.set(hitVoxel.gx, hitVoxel.gy + 0.5, hitVoxel.gz);
      ghostMat.color.copy(this.brushColor);
      cursorMat.color.copy(this.brushColor);
      this.hoverGhostMesh.visible = true;
      this.hoverCursorMesh.visible = true;
      this.callbacks.onHoverCoord?.({ x: hitVoxel.gx, y: hitVoxel.gy, z: hitVoxel.gz });
    } else {
      this.hoverCursorMesh.visible = false;
      this.hoverGhostMesh.visible = false;
      this.callbacks.onHoverCoord?.(null);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.sculptTool === 'orbit' || this.shattered || e.button !== 0) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    if (dist > 6) return;

    const { hitVoxel, adjacentPos } = this.getRaycastHit(e.clientX, e.clientY);

    if (this.sculptTool === 'add' && adjacentPos) {
      this.callbacks.onSculptCommit?.({
        type: 'add',
        x: adjacentPos.x,
        y: adjacentPos.y,
        z: adjacentPos.z,
      });
    } else if (this.sculptTool === 'erase' && hitVoxel) {
      this.callbacks.onSculptCommit?.({
        type: 'erase',
        x: hitVoxel.gx,
        y: hitVoxel.gy,
        z: hitVoxel.gz,
      });
    } else if (this.sculptTool === 'paint' && hitVoxel) {
      this.callbacks.onSculptCommit?.({
        type: 'paint',
        x: hitVoxel.gx,
        y: hitVoxel.gy,
        z: hitVoxel.gz,
      });
    }
  };

  private handlePointerLeave = () => {
    this.hoverCursorMesh.visible = false;
    this.hoverGhostMesh.visible = false;
    this.callbacks.onHoverCoord?.(null);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private stepSimulation(dt: number) {
    const gapScale = this.settings.bevelGap ? 0.935 : 1.0;

    if (this.cameraResetAnim.active) {
      const k = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.cameraResetAnim.targetPos, k);
      this.controls.target.lerp(this.cameraResetAnim.targetLook, k);
      if (
        this.camera.position.distanceTo(this.cameraResetAnim.targetPos) < 0.08 &&
        this.controls.target.distanceTo(this.cameraResetAnim.targetLook) < 0.08
      ) {
        this.cameraResetAnim.active = false;
      }
    }

    const counts: Record<MaterialType, number> = {
      matte: 0,
      emissive: 0,
      glass: 0,
      metal: 0,
      wood: 0,
      stone: 0,
    };

    const posDamp = 1 - Math.exp(-11.5 * dt);
    const rotDamp = 1 - Math.exp(-10.0 * dt);
    const stiffness = 170;
    const damping = 15;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.gy > this.sliceY) continue;

      if (this.shattered) {
        p.vy -= 34 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rotX += p.vrx * dt;
        p.rotY += p.vry * dt;
        p.rotZ += p.vrz * dt;

        if (p.y < 0.5) {
          p.y = 0.5;
          p.vy = -p.vy * 0.42;
          if (Math.abs(p.vy) < 0.9) p.vy = 0;
          p.vx *= 0.82;
          p.vz *= 0.82;
          p.vrx *= 0.78;
          p.vry *= 0.78;
          p.vrz *= 0.78;
        }
      } else {
        if (p.delay > 0) {
          p.delay = Math.max(0, p.delay - dt);
        } else {
          const scaleForce = (1 - p.scale) * stiffness - p.vScale * damping;
          p.vScale += scaleForce * dt;
          p.scale += p.vScale * dt;
          if (Math.abs(1 - p.scale) < 0.002 && Math.abs(p.vScale) < 0.01) {
            p.scale = 1;
            p.vScale = 0;
          }

          p.x += (p.targetX - p.x) * posDamp;
          p.y += (p.targetY - p.y) * posDamp;
          p.z += (p.targetZ - p.z) * posDamp;
          p.rotX += (0 - p.rotX) * rotDamp;
          p.rotY += (0 - p.rotY) * rotDamp;
          p.rotZ += (0 - p.rotZ) * rotDamp;

          if (Math.abs(p.vy) > 0.02) {
            p.y += p.vy * dt;
            p.vy *= Math.exp(-9 * dt);
          }
        }
      }

      const idx = counts[p.material];
      if (idx >= MAX_INSTANCES_PER_MAT) continue;

      const s = Math.max(0.001, p.scale) * gapScale;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();

      const mesh = this.meshes[p.material];
      mesh.setMatrixAt(idx, _dummy.matrix);
      mesh.setColorAt(idx, p.color);
      counts[p.material] = idx + 1;
    }

    for (const m of MATERIAL_TYPES) {
      const mesh = this.meshes[m];
      mesh.count = counts[m];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.rafId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.rafId = window.setTimeout(cb, 80);
        }
      };
      this.rafId = window.setTimeout(poll, 5);
    } else {
      this.rafId = window.setTimeout(cb, 80);
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.controls.update();
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      this.fpsFrames++;
      if (now - this.fpsLastSample >= 500) {
        const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastSample));
        this.callbacks.onFpsUpdate?.(fps);
        this.fpsFrames = 0;
        this.fpsLastSample = now;
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.rafId = window.setTimeout(tick, 16);
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    this.voxelGeo.dispose();
    for (const m of MATERIAL_TYPES) {
      this.materials[m].dispose();
      this.meshes[m].dispose();
    }
    this.proceduralTextures.forEach((t) => t.dispose());
    this.envTexture?.dispose();
    this.contactShadowMesh.geometry.dispose();
    (this.contactShadowMesh.material as THREE.Material).dispose();
    this.slicePlaneMesh.geometry.dispose();
    (this.slicePlaneMesh.material as THREE.Material).dispose();
    this.hoverCursorMesh.geometry.dispose();
    (this.hoverCursorMesh.material as THREE.Material).dispose();
    this.hoverGhostMesh.geometry.dispose();
    (this.hoverGhostMesh.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
