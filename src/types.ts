export type MaterialType = 'matte' | 'emissive' | 'glass' | 'metal' | 'wood' | 'stone';

export const MATERIAL_TYPES: readonly MaterialType[] = [
  'matte',
  'emissive',
  'glass',
  'metal',
  'wood',
  'stone',
] as const;

export interface PaletteSwatch {
  id: string;
  hex: string;
  material: MaterialType;
}

export interface VoxelData {
  x: number;
  y: number;
  z: number;
  swatch: string;
  hex: string;
  material: MaterialType;
}

export interface SceneMetadata {
  title: string;
  bgMood: string;
  floorGrid: boolean;
}

export interface ParseStats {
  lineCount: number;
  commandCount: number;
  voxelCount: number;
  materialBreakdown: Record<MaterialType, number>;
  dslTokens: number;
  jsonTokens: number;
  tokenSavingsPct: number;
  maxY: number;
  overwrittenCount: number;
}

export interface ParseDiagnostic {
  line: number;
  message: string;
}

export interface ParsedOpenUIScene {
  metadata: SceneMetadata;
  palette: Record<string, PaletteSwatch>;
  voxels: VoxelData[];
  voxelMap: Map<string, VoxelData>;
  stats: ParseStats;
  diagnostics: ParseDiagnostic[];
}

export type ThemeId = 'obsidian' | 'daylight' | 'blueprint' | 'sunset';

export type StreamSpeed = 'cinematic' | 'fast' | 'instant';

export type SculptTool = 'orbit' | 'add' | 'erase' | 'paint';

export interface VisualSettings {
  theme: ThemeId;
  showGrid: boolean;
  autoRotate: boolean;
  bevelGap: boolean;
  wireframe: boolean;
  streamSpeed: StreamSpeed;
}

export interface ApiSettings {
  providerId: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface PresetDefinition {
  id: string;
  name: string;
  tagline: string;
  code: string;
}

export interface SculptAction {
  type: 'add' | 'erase' | 'paint';
  x: number;
  y: number;
  z: number;
  hex?: string;
  material?: MaterialType;
  swatchId?: string;
}
