import {
  MATERIAL_TYPES,
  MaterialType,
  PaletteSwatch,
  ParseDiagnostic,
  ParsedOpenUIScene,
  ParseStats,
  SceneMetadata,
  VoxelData,
} from '../types';

const MAX_VOXELS = 15000;
const MIN_XZ = -32;
const MAX_XZ = 32;
const MIN_Y = 0;
const MAX_Y = 64;

const VALID_MATERIALS = new Set<string>(MATERIAL_TYPES);

const NAMED_COLOR_FALLBACKS: Record<string, { hex: string; material: MaterialType }> = {
  red: { hex: '#EF4444', material: 'matte' },
  crimson: { hex: '#DC2626', material: 'matte' },
  orange: { hex: '#F97316', material: 'matte' },
  amber: { hex: '#F59E0B', material: 'matte' },
  yellow: { hex: '#EAB308', material: 'matte' },
  lime: { hex: '#84CC16', material: 'matte' },
  green: { hex: '#22C55E', material: 'matte' },
  emerald: { hex: '#10B981', material: 'matte' },
  teal: { hex: '#14B8A6', material: 'matte' },
  cyan: { hex: '#06B6D4', material: 'emissive' },
  sky: { hex: '#38BDF8', material: 'glass' },
  blue: { hex: '#3B82F6', material: 'matte' },
  indigo: { hex: '#6366F1', material: 'matte' },
  purple: { hex: '#A855F7', material: 'matte' },
  pink: { hex: '#EC4899', material: 'matte' },
  white: { hex: '#F4F4F6', material: 'matte' },
  silver: { hex: '#CBD5E1', material: 'metal' },
  gray: { hex: '#64748B', material: 'stone' },
  grey: { hex: '#64748B', material: 'stone' },
  black: { hex: '#18181B', material: 'matte' },
  brown: { hex: '#7C4A2D', material: 'wood' },
  wood: { hex: '#8C5230', material: 'wood' },
  stone: { hex: '#6B7280', material: 'stone' },
  gold: { hex: '#F59E0B', material: 'metal' },
  metal: { hex: '#94A3B8', material: 'metal' },
  glass: { hex: '#38BDF8', material: 'glass' },
  water: { hex: '#38BDF8', material: 'glass' },
  glow: { hex: '#FDE047', material: 'emissive' },
  neon: { hex: '#00F0FF', material: 'emissive' },
};

type MirrorAxis = 'none' | 'x' | 'z' | 'xz';

function normalizeHex(raw: string): string {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return '#CBD5E1';
}

function isHexLiteral(raw: string): boolean {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(cleaned);
}

function normalizeMaterial(raw: string): MaterialType {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
  if (VALID_MATERIALS.has(cleaned)) {
    return cleaned as MaterialType;
  }
  if (cleaned === 'glow' || cleaned === 'neon' || cleaned === 'light') return 'emissive';
  if (cleaned === 'water' || cleaned === 'crystal' || cleaned === 'ice') return 'glass';
  if (cleaned === 'steel' || cleaned === 'gold' || cleaned === 'chrome') return 'metal';
  if (cleaned === 'timber' || cleaned === 'plank' || cleaned === 'oak') return 'wood';
  if (cleaned === 'rock' || cleaned === 'brick' || cleaned === 'slate') return 'stone';
  return 'matte';
}

/**
 * Strips inline `#` or `//` comments outside quoted strings (so `"#FF3B30"` is preserved intact).
 */
function stripInlineComment(line: string): string {
  let inQuote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      continue;
    }
    if (ch === '#') {
      // Allow unquoted hex colors like #FF0000 inside parentheses!
      const nextChunk = line.slice(i, i + 7);
      if (/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?(\b|[,)\s])/.test(nextChunk)) {
        continue;
      }
      return line.slice(0, i);
    }
    if (ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

function splitArgs(argsStr: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuote: string | null = null;

  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i];
    if (inQuote) {
      if (ch === inQuote) {
        inQuote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0 || result.length > 0) {
    result.push(current.trim());
  }
  return result.filter((s) => s.length > 0);
}

function toInt(val: string | undefined, fallback = 0): number {
  if (val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function toNum(val: string | undefined, fallback = 0): number {
  if (val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toBool(val: string | undefined, fallback = false): boolean {
  if (!val) return fallback;
  const lower = val.trim().toLowerCase();
  if (lower === 'true' || lower === '1' || lower === 'hollow' || lower === 'yes') return true;
  if (lower === 'false' || lower === '0' || lower === 'solid' || lower === 'no') return false;
  return fallback;
}

function clampCoord(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function voxelKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function parseOpenUILang(source: string): ParsedOpenUIScene {
  const metadata: SceneMetadata = {
    title: 'Untitled Forge',
    bgMood: 'studio',
    floorGrid: true,
  };

  const palette: Record<string, PaletteSwatch> = {};
  const voxelMap = new Map<string, VoxelData>();
  const diagnostics: ParseDiagnostic[] = [];

  let mirrorAxis: MirrorAxis = 'none';
  let offsetX = 0;
  let offsetY = 0;
  let offsetZ = 0;
  let commandCount = 0;
  let overwrittenCount = 0;

  const resolveSwatch = (
    swatchId: string,
    overrideMaterial?: string,
  ): PaletteSwatch => {
    const existing = palette[swatchId];
    if (existing) {
      return overrideMaterial
        ? { ...existing, material: normalizeMaterial(overrideMaterial) }
        : existing;
    }
    if (isHexLiteral(swatchId)) {
      return {
        id: swatchId,
        hex: normalizeHex(swatchId),
        material: overrideMaterial ? normalizeMaterial(overrideMaterial) : 'matte',
      };
    }
    const named = NAMED_COLOR_FALLBACKS[swatchId.toLowerCase()];
    if (named) {
      return {
        id: swatchId,
        hex: named.hex,
        material: overrideMaterial ? normalizeMaterial(overrideMaterial) : named.material,
      };
    }
    return {
      id: swatchId,
      hex: '#A1A1AA',
      material: overrideMaterial ? normalizeMaterial(overrideMaterial) : 'matte',
    };
  };

  const setSingle = (
    x: number,
    y: number,
    z: number,
    swatchId: string,
    overrideMaterial?: string,
  ) => {
    const rx = Math.round(x + offsetX);
    const ry = Math.round(y + offsetY);
    const rz = Math.round(z + offsetZ);
    if (rx < MIN_XZ || rx > MAX_XZ || ry < MIN_Y || ry > MAX_Y || rz < MIN_XZ || rz > MAX_XZ) {
      return;
    }
    const key = voxelKey(rx, ry, rz);
    const lowerSwatch = swatchId.toLowerCase();
    if (
      lowerSwatch === 'air' ||
      lowerSwatch === 'none' ||
      lowerSwatch === 'empty' ||
      lowerSwatch === 'erase'
    ) {
      voxelMap.delete(key);
      return;
    }
    const alreadyExists = voxelMap.has(key);
    if (!alreadyExists && voxelMap.size >= MAX_VOXELS) {
      return;
    }
    if (alreadyExists) {
      overwrittenCount++;
    }
    const swatch = resolveSwatch(swatchId, overrideMaterial);
    voxelMap.set(key, {
      x: rx,
      y: ry,
      z: rz,
      swatch: swatch.id,
      hex: swatch.hex,
      material: swatch.material,
    });
  };

  const placeVoxel = (
    x: number,
    y: number,
    z: number,
    swatchId: string,
    overrideMaterial?: string,
  ) => {
    setSingle(x, y, z, swatchId, overrideMaterial);
    if (mirrorAxis === 'x' && x !== 0) {
      setSingle(-x, y, z, swatchId, overrideMaterial);
    } else if (mirrorAxis === 'z' && z !== 0) {
      setSingle(x, y, -z, swatchId, overrideMaterial);
    } else if (mirrorAxis === 'xz') {
      if (x !== 0) setSingle(-x, y, z, swatchId, overrideMaterial);
      if (z !== 0) setSingle(x, y, -z, swatchId, overrideMaterial);
      if (x !== 0 && z !== 0) setSingle(-x, y, -z, swatchId, overrideMaterial);
    }
  };

  const rawLines = source.split(/\r?\n/);
  let nonEmptyLines = 0;

  // Match one OR MULTIPLE Command(args) calls on the same line (handles pasted/chained commands!)
  const cmdRegex = /([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/g;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const rawLine = rawLines[lineIdx];
    const trimmedRaw = rawLine.trim();
    if (!trimmedRaw) continue;
    if (
      trimmedRaw.startsWith('```') ||
      trimmedRaw.startsWith('#') ||
      trimmedRaw.startsWith('//') ||
      trimmedRaw.startsWith('/*') ||
      trimmedRaw.startsWith('*')
    ) {
      continue;
    }

    const uncommented = stripInlineComment(rawLine).trim();
    if (!uncommented) continue;

    const matches = Array.from(uncommented.matchAll(cmdRegex));
    if (matches.length === 0) {
      // Ignore incomplete streaming line cleanly; only flag obvious completed junk if it has ')'
      if (uncommented.includes(')') && diagnostics.length < 5) {
        diagnostics.push({
          line: lineIdx + 1,
          message: `Unrecognized syntax: "${uncommented.slice(0, 40)}"`,
        });
      }
      continue;
    }

    nonEmptyLines++;

    for (const match of matches) {
      const cmd = match[1].toLowerCase();
      const args = splitArgs(match[2]);

      switch (cmd) {
        case 'scene': {
          commandCount++;
          if (args[0]) metadata.title = args[0];
          if (args[1]) metadata.bgMood = args[1];
          if (args[2] !== undefined) metadata.floorGrid = toBool(args[2], true);
          break;
        }

        case 'palette': {
          if (args.length >= 2) {
            commandCount++;
            const id = args[0];
            const hex = normalizeHex(args[1]);
            const material = args[2] ? normalizeMaterial(args[2]) : 'matte';
            palette[id] = { id, hex, material };
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Palette requires (id, "#HEX", material)',
            });
          }
          break;
        }

        case 'mirror': {
          commandCount++;
          const axisRaw = (args[0] || 'none').toLowerCase();
          if (axisRaw === 'x' || axisRaw === 'z' || axisRaw === 'xz') {
            mirrorAxis = axisRaw;
          } else {
            mirrorAxis = 'none';
          }
          break;
        }

        case 'offset': {
          commandCount++;
          if (args.length === 0 || (args[0] || '').toLowerCase() === 'none') {
            offsetX = 0;
            offsetY = 0;
            offsetZ = 0;
          } else {
            offsetX = toInt(args[0], 0);
            offsetY = toInt(args[1], 0);
            offsetZ = toInt(args[2], 0);
          }
          break;
        }

        case 'voxel': {
          if (args.length >= 4) {
            commandCount++;
            const x = toInt(args[0]);
            const y = toInt(args[1]);
            const z = toInt(args[2]);
            const swatch = args[3];
            const matOverride = args[4];
            placeVoxel(x, y, z, swatch, matOverride);
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Voxel requires (x, y, z, swatch)',
            });
          }
          break;
        }

        case 'box': {
          if (args.length >= 7) {
            commandCount++;
            const x1 = clampCoord(Math.min(toInt(args[0]), toInt(args[3])), MIN_XZ, MAX_XZ);
            const y1 = clampCoord(Math.min(toInt(args[1]), toInt(args[4])), MIN_Y, MAX_Y);
            const z1 = clampCoord(Math.min(toInt(args[2]), toInt(args[5])), MIN_XZ, MAX_XZ);
            const x2 = clampCoord(Math.max(toInt(args[0]), toInt(args[3])), MIN_XZ, MAX_XZ);
            const y2 = clampCoord(Math.max(toInt(args[1]), toInt(args[4])), MIN_Y, MAX_Y);
            const z2 = clampCoord(Math.max(toInt(args[2]), toInt(args[5])), MIN_XZ, MAX_XZ);
            const swatch = args[6];
            const hollow = toBool(args[7], false);

            for (let x = x1; x <= x2; x++) {
              for (let y = y1; y <= y2; y++) {
                for (let z = z1; z <= z2; z++) {
                  if (
                    hollow &&
                    x > x1 &&
                    x < x2 &&
                    y > y1 &&
                    y < y2 &&
                    z > z1 &&
                    z < z2
                  ) {
                    continue;
                  }
                  placeVoxel(x, y, z, swatch);
                }
              }
            }
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Box requires (x1, y1, z1, x2, y2, z2, swatch, hollow?)',
            });
          }
          break;
        }

        case 'cylinder': {
          if (args.length >= 6) {
            commandCount++;
            const cx = toNum(args[0]);
            const y1 = clampCoord(toInt(args[1]), MIN_Y, MAX_Y);
            const cz = toNum(args[2]);
            const radius = Math.max(0.5, Math.min(20, toNum(args[3], 1)));
            const height = Math.max(1, Math.min(50, toInt(args[4], 1)));
            const swatch = args[5];
            const hollow = toBool(args[6], false);

            const rCeil = Math.ceil(radius);
            const rOuterSq = (radius + 0.15) * (radius + 0.15);
            const rInnerSq = Math.max(0, radius - 1.05) * Math.max(0, radius - 1.05);

            for (let dy = 0; dy < height; dy++) {
              const y = y1 + dy;
              if (y < MIN_Y || y > MAX_Y) continue;
              for (let dx = -rCeil; dx <= rCeil; dx++) {
                for (let dz = -rCeil; dz <= rCeil; dz++) {
                  const distSq = dx * dx + dz * dz;
                  if (distSq <= rOuterSq) {
                    if (hollow && distSq < rInnerSq) continue;
                    placeVoxel(Math.round(cx + dx), y, Math.round(cz + dz), swatch);
                  }
                }
              }
            }
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Cylinder requires (cx, y1, cz, radius, height, swatch)',
            });
          }
          break;
        }

        case 'sphere': {
          if (args.length >= 5) {
            commandCount++;
            const cx = toNum(args[0]);
            const cy = toNum(args[1]);
            const cz = toNum(args[2]);
            const radius = Math.max(0.5, Math.min(16, toNum(args[3], 1)));
            const swatch = args[4];
            const hollow = toBool(args[5], false);

            const rCeil = Math.ceil(radius);
            const rOuterSq = (radius + 0.25) * (radius + 0.25);
            const rInnerSq = Math.max(0, radius - 1.1) * Math.max(0, radius - 1.1);

            for (let dx = -rCeil; dx <= rCeil; dx++) {
              for (let dy = -rCeil; dy <= rCeil; dy++) {
                for (let dz = -rCeil; dz <= rCeil; dz++) {
                  const distSq = dx * dx + dy * dy + dz * dz;
                  if (distSq <= rOuterSq) {
                    if (hollow && distSq < rInnerSq) continue;
                    placeVoxel(
                      Math.round(cx + dx),
                      Math.round(cy + dy),
                      Math.round(cz + dz),
                      swatch,
                    );
                  }
                }
              }
            }
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Sphere requires (cx, cy, cz, radius, swatch)',
            });
          }
          break;
        }

        case 'arch': {
          if (args.length >= 7) {
            commandCount++;
            const cx = toInt(args[0]);
            const baseY = toInt(args[1]);
            const cz = toInt(args[2]);
            const width = Math.max(3, Math.min(32, toInt(args[3], 6)));
            const height = Math.max(3, Math.min(36, toInt(args[4], 6)));
            const axis = (args[5] || 'x').toLowerCase() === 'z' ? 'z' : 'x';
            const swatch = args[6];

            const halfW = Math.floor(width / 2);
            const archRadius = Math.max(1, halfW);
            const pillarH = Math.max(1, height - archRadius);

            for (let py = 0; py < pillarH; py++) {
              if (axis === 'x') {
                placeVoxel(cx - halfW, baseY + py, cz, swatch);
                placeVoxel(cx + halfW, baseY + py, cz, swatch);
              } else {
                placeVoxel(cx, baseY + py, cz - halfW, swatch);
                placeVoxel(cx, baseY + py, cz + halfW, swatch);
              }
            }

            const steps = Math.max(24, width * 6);
            for (let s = 0; s <= steps; s++) {
              const theta = (s / steps) * Math.PI;
              const offset = Math.round(Math.cos(theta) * halfW);
              const ay = baseY + pillarH + Math.round(Math.sin(theta) * archRadius);
              if (axis === 'x') {
                placeVoxel(cx + offset, ay, cz, swatch);
              } else {
                placeVoxel(cx, ay, cz + offset, swatch);
              }
            }
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Arch requires (cx, y, cz, width, height, axis, swatch)',
            });
          }
          break;
        }

        case 'line': {
          if (args.length >= 7) {
            commandCount++;
            let x1 = toInt(args[0]);
            let y1 = toInt(args[1]);
            let z1 = toInt(args[2]);
            const x2 = toInt(args[3]);
            const y2 = toInt(args[4]);
            const z2 = toInt(args[5]);
            const swatch = args[6];

            const dx = Math.abs(x2 - x1);
            const dy = Math.abs(y2 - y1);
            const dz = Math.abs(z2 - z1);
            const xs = x2 > x1 ? 1 : -1;
            const ys = y2 > y1 ? 1 : -1;
            const zs = z2 > z1 ? 1 : -1;

            placeVoxel(x1, y1, z1, swatch);

            if (dx >= dy && dx >= dz) {
              let p1 = 2 * dy - dx;
              let p2 = 2 * dz - dx;
              while (x1 !== x2) {
                x1 += xs;
                if (p1 >= 0) {
                  y1 += ys;
                  p1 -= 2 * dx;
                }
                if (p2 >= 0) {
                  z1 += zs;
                  p2 -= 2 * dx;
                }
                p1 += 2 * dy;
                p2 += 2 * dz;
                placeVoxel(x1, y1, z1, swatch);
              }
            } else if (dy >= dx && dy >= dz) {
              let p1 = 2 * dx - dy;
              let p2 = 2 * dz - dy;
              while (y1 !== y2) {
                y1 += ys;
                if (p1 >= 0) {
                  x1 += xs;
                  p1 -= 2 * dy;
                }
                if (p2 >= 0) {
                  z1 += zs;
                  p2 -= 2 * dy;
                }
                p1 += 2 * dx;
                p2 += 2 * dz;
                placeVoxel(x1, y1, z1, swatch);
              }
            } else {
              let p1 = 2 * dy - dz;
              let p2 = 2 * dx - dz;
              while (z1 !== z2) {
                z1 += zs;
                if (p1 >= 0) {
                  y1 += ys;
                  p1 -= 2 * dz;
                }
                if (p2 >= 0) {
                  x1 += xs;
                  p2 -= 2 * dz;
                }
                p1 += 2 * dy;
                p2 += 2 * dx;
                placeVoxel(x1, y1, z1, swatch);
              }
            }
          } else if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: 'Line requires (x1, y1, z1, x2, y2, z2, swatch)',
            });
          }
          break;
        }

        default: {
          if (diagnostics.length < 5) {
            diagnostics.push({
              line: lineIdx + 1,
              message: `Unknown command "${match[1]}()"`,
            });
          }
          break;
        }
      }
    }
  }

  const voxels = Array.from(voxelMap.values());
  const materialBreakdown: Record<MaterialType, number> = {
    matte: 0,
    emissive: 0,
    glass: 0,
    metal: 0,
    wood: 0,
    stone: 0,
  };

  let maxY = 0;
  for (const v of voxels) {
    materialBreakdown[v.material]++;
    if (v.y > maxY) maxY = v.y;
  }

  const dslChars = Math.max(1, source.trim().length);
  const dslTokens = Math.ceil(dslChars / 4);
  const jsonChars = voxels.length * 56 + 48;
  const jsonTokens = Math.max(dslTokens, Math.ceil(jsonChars / 4));
  const rawSavings = voxels.length > 0 ? ((jsonTokens - dslTokens) / jsonTokens) * 100 : 0;
  const tokenSavingsPct = Math.max(0, Math.min(99, Math.round(rawSavings)));

  const stats: ParseStats = {
    lineCount: nonEmptyLines,
    commandCount,
    voxelCount: voxels.length,
    materialBreakdown,
    dslTokens,
    jsonTokens,
    tokenSavingsPct,
    maxY: Math.max(1, maxY),
    overwrittenCount,
  };

  return {
    metadata,
    palette,
    voxels,
    voxelMap,
    stats,
    diagnostics,
  };
}

/**
 * Formats OpenUI Lang source so pasted multi-command lines split cleanly onto individual lines.
 */
export function formatOpenUICode(source: string): string {
  const lines = source.split(/\r?\n/);
  const out: string[] = [];
  const cmdRegex = /([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/g;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) {
      out.push(trimmed);
      continue;
    }
    const matches = Array.from(trimmed.matchAll(cmdRegex));
    if (matches.length <= 1) {
      out.push(trimmed);
    } else {
      for (const m of matches) {
        out.push(`${m[1]}(${m[2].trim()})`);
      }
    }
  }
  return out.join('\n');
}

/**
 * Cleanly appends a manual sculpt operation (add, paint, erase) into OpenUI Lang source.
 */
export function applySculptToOpenUICode(
  source: string,
  action: {
    type: 'add' | 'erase' | 'paint';
    x: number;
    y: number;
    z: number;
    hex?: string;
    material?: MaterialType;
  },
  existingPalette: Record<string, PaletteSwatch>,
): string {
  const trimmed = source.trimEnd();
  const lines = trimmed ? trimmed.split(/\r?\n/) : ['Scene("Custom Forge", "studio", true)'];

  let activeMirror = 'none';
  let hasOffset = false;
  for (const line of lines) {
    const mirrorMatches = line.matchAll(/Mirror\s*\(([^)]*)\)/gi);
    for (const m of mirrorMatches) {
      activeMirror = m[1].trim().replace(/^["']|["']$/g, '').toLowerCase();
    }
    const offsetMatches = line.matchAll(/Offset\s*\(([^)]*)\)/gi);
    for (const m of offsetMatches) {
      const inner = m[1].trim().toLowerCase();
      hasOffset = inner !== '' && inner !== 'none' && inner !== '0, 0, 0' && inner !== '0,0,0';
    }
  }

  const additions: string[] = [];
  if (activeMirror !== 'none') {
    additions.push('Mirror(none)');
  }
  if (hasOffset) {
    additions.push('Offset(0, 0, 0)');
  }

  if (action.type === 'erase') {
    additions.push(`Voxel(${action.x}, ${action.y}, ${action.z}, air)`);
  } else {
    const targetHex = normalizeHex(action.hex || '#FF3B30');
    const targetMat = action.material || 'matte';

    let swatchId: string | null = null;
    for (const sw of Object.values(existingPalette)) {
      if (sw.hex.toUpperCase() === targetHex && sw.material === targetMat) {
        swatchId = sw.id;
        break;
      }
    }

    if (!swatchId) {
      const hexTag = targetHex.slice(1, 5).toLowerCase();
      swatchId = `s_${targetMat.slice(0, 3)}_${hexTag}`;
      if (existingPalette[swatchId]) {
        swatchId = `${swatchId}_${targetHex.slice(5).toLowerCase()}`;
      }
      additions.push(`Palette(${swatchId}, "${targetHex}", ${targetMat})`);
    }

    additions.push(`Voxel(${action.x}, ${action.y}, ${action.z}, ${swatchId})`);
  }

  return [...lines, ...additions].join('\n');
}

export interface SmartPasteResult {
  shouldShift: boolean;
  dx: number;
  dy: number;
  dz: number;
  newVoxelCount: number;
}

/**
 * Checks whether a pasted OpenUI Lang snippet overlaps existing voxels in the scene.
 * When a user copy-pastes an existing block/tree/pavilion with identical coordinates,
 * computes the nearest clean open Offset(dx, dy, dz) so the duplicate immediately
 * appears in 3D space instead of invisibly overwriting the exact same cells.
 */
export function findSmartPasteOffset(
  existingSourceWithoutSelection: string,
  pastedSnippet: string,
): SmartPasteResult {
  const noShift: SmartPasteResult = {
    shouldShift: false,
    dx: 0,
    dy: 0,
    dz: 0,
    newVoxelCount: 0,
  };

  if (!pastedSnippet.trim() || !existingSourceWithoutSelection.trim()) {
    return noShift;
  }

  // Respect explicit Offset() if the pasted snippet already defines one
  if (/\bOffset\s*\(/i.test(pastedSnippet)) {
    return noShift;
  }

  // Must contain at least one geometry primitive
  if (!/\b(Box|Cylinder|Sphere|Arch|Line|Voxel)\s*\(/i.test(pastedSnippet)) {
    return noShift;
  }

  const baseScene = parseOpenUILang(existingSourceWithoutSelection);
  if (baseScene.voxelMap.size === 0) {
    return noShift;
  }

  // Inherit scene palette so swatch references resolve cleanly
  const paletteLines = Object.values(baseScene.palette).map(
    (sw) => `Palette(${sw.id}, "${sw.hex}", ${sw.material})`,
  );
  const snippetScene = parseOpenUILang([...paletteLines, pastedSnippet].join('\n'));
  const snippetVoxels = snippetScene.voxels;
  if (snippetVoxels.length === 0) {
    return noShift;
  }

  // Count how many pasted voxels already collide at (0, 0, 0)
  let overlappingAtZero = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const v of snippetVoxels) {
    if (baseScene.voxelMap.has(voxelKey(v.x, v.y, v.z))) {
      overlappingAtZero++;
    }
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z;
    if (v.z > maxZ) maxZ = v.z;
  }

  // If the pasted code already places >= 15% fresh voxels, keep coordinates untouched
  const overlapRatio = overlappingAtZero / snippetVoxels.length;
  if (overlapRatio < 0.85) {
    return noShift;
  }

  const spanX = Math.max(2, maxX - minX + 1);
  const spanY = Math.max(2, maxY - minY + 1);
  const spanZ = Math.max(2, maxZ - minZ + 1);

  const stepX = Math.max(4, Math.min(18, spanX + 2));
  const stepZ = Math.max(4, Math.min(18, spanZ + 2));
  const stepY = Math.max(3, Math.min(16, spanY + 1));

  // Candidate offsets ordered from closest natural placement outward
  const candidates: Array<[number, number, number]> = [
    [stepX, 0, 0],
    [-stepX, 0, 0],
    [0, 0, stepZ],
    [0, 0, -stepZ],
    [stepX + 5, 0, 0],
    [-(stepX + 5), 0, 0],
    [0, 0, stepZ + 5],
    [0, 0, -(stepZ + 5)],
    [stepX, 0, stepZ],
    [-stepX, 0, stepZ],
    [stepX, 0, -stepZ],
    [-stepX, 0, -stepZ],
    [16, 0, 0],
    [-16, 0, 0],
    [0, 0, 16],
    [0, 0, -16],
    [0, stepY, 0],
  ];

  let best: SmartPasteResult = noShift;
  let bestScore = -Infinity;

  for (const [dx, dy, dz] of candidates) {
    let added = 0;
    let collided = 0;
    let inBounds = 0;

    for (const v of snippetVoxels) {
      const nx = v.x + dx;
      const ny = v.y + dy;
      const nz = v.z + dz;
      if (nx < MIN_XZ || nx > MAX_XZ || ny < MIN_Y || ny > MAX_Y || nz < MIN_XZ || nz > MAX_XZ) {
        continue;
      }
      inBounds++;
      if (baseScene.voxelMap.has(voxelKey(nx, ny, nz))) {
        collided++;
      } else {
        added++;
      }
    }

    if (added === 0 || inBounds < snippetVoxels.length * 0.5) continue;

    // Reward newly visible voxels, penalize collisions & excessive distance
    const distPenalty = (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * 1.5) * 0.25;
    const score = added * 2 - collided * 3 - distPenalty;

    if (score > bestScore) {
      bestScore = score;
      best = {
        shouldShift: true,
        dx,
        dy,
        dz,
        newVoxelCount: added,
      };
    }
  }

  return best;
}

