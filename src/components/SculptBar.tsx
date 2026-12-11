import React, { useState } from 'react';
import {
  Box,
  Eraser,
  MousePointer2,
  Paintbrush,
  Redo2,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { MATERIAL_TYPES, MaterialType, PaletteSwatch, SculptTool } from '../types';

interface SculptBarProps {
  tool: SculptTool;
  onToolChange: (tool: SculptTool) => void;
  activeColor: string;
  onColorChange: (hex: string) => void;
  activeMaterial: MaterialType;
  onMaterialChange: (mat: MaterialType) => void;
  scenePalette: Record<string, PaletteSwatch>;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const QUICK_COLORS = [
  '#FF3B30',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#06B6D4',
  '#3B82F6',
  '#A855F7',
  '#F472B6',
  '#F4F4F6',
  '#64748B',
  '#1E222B',
  '#8C4A2F',
];

const MATERIAL_LABELS: Record<MaterialType, string> = {
  matte: 'Matte',
  emissive: 'Emissive',
  glass: 'Glass',
  metal: 'Metal',
  wood: 'Wood',
  stone: 'Stone',
};

export const SculptBar: React.FC<SculptBarProps> = ({
  tool,
  onToolChange,
  activeColor,
  onColorChange,
  activeMaterial,
  onMaterialChange,
  scenePalette,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);

  const tools: Array<{ id: SculptTool; label: string; icon: React.ReactNode; shortcut: string }> = [
    { id: 'orbit', label: 'Orbit', icon: <MousePointer2 className="w-3.5 h-3.5" />, shortcut: '1' },
    { id: 'add', label: 'Add', icon: <Box className="w-3.5 h-3.5" />, shortcut: '2' },
    { id: 'erase', label: 'Erase', icon: <Eraser className="w-3.5 h-3.5" />, shortcut: '3' },
    { id: 'paint', label: 'Paint', icon: <Paintbrush className="w-3.5 h-3.5" />, shortcut: '4' },
  ];

  const paletteSwatches = Object.values(scenePalette).slice(0, 12);
  const showBrushConfig = (tool === 'add' || tool === 'paint') && pickerOpen;

  const handleSelectTool = (next: SculptTool) => {
    onToolChange(next);
    if (next === 'add' || next === 'paint') {
      setPickerOpen(true);
    } else {
      setPickerOpen(false);
    }
  };

  return (
    <div className="relative pointer-events-auto flex flex-col items-start gap-2">
      {/* Anchored Material & Color Swatch Popover */}
      {showBrushConfig && (
        <div
          className="w-72 rounded-xl border p-3 transition-opacity duration-150"
          style={{
            backgroundColor: 'var(--vf-surface-translucent)',
            borderColor: 'var(--vf-border-strong)',
            boxShadow: 'var(--vf-shadow)',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'var(--vf-text)' }}>
              Block Material & Color
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-xs px-1.5 py-0.5 rounded hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--vf-text-muted)' }}
            >
              Done
            </button>
          </div>

          {/* 6 Physical Material Buttons */}
          <div className="grid grid-cols-3 gap-1 mb-3">
            {MATERIAL_TYPES.map((mat) => {
              const active = activeMaterial === mat;
              return (
                <button
                  key={mat}
                  type="button"
                  onClick={() => onMaterialChange(mat)}
                  className="px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--vf-accent)' : 'var(--vf-surface-elevated)',
                    color: active ? 'var(--vf-accent-text)' : 'var(--vf-text-muted)',
                  }}
                >
                  {MATERIAL_LABELS[mat]}
                </button>
              );
            })}
          </div>

          {/* Scene Palette Swatches */}
          {paletteSwatches.length > 0 && (
            <div className="mb-2.5">
              <div className="text-[11px] mb-1.5" style={{ color: 'var(--vf-text-subtle)' }}>
                Scene Palette
              </div>
              <div className="flex flex-wrap gap-1.5">
                {paletteSwatches.map((sw) => {
                  const selected =
                    activeColor.toUpperCase() === sw.hex.toUpperCase() &&
                    activeMaterial === sw.material;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      title={`${sw.id} (${sw.material})`}
                      onClick={() => {
                        onColorChange(sw.hex);
                        onMaterialChange(sw.material);
                      }}
                      className="w-5 h-5 rounded border transition-transform hover:scale-110 cursor-pointer"
                      style={{
                        backgroundColor: sw.hex,
                        borderColor: selected ? 'var(--vf-text)' : 'var(--vf-border-strong)',
                        boxShadow: selected ? '0 0 0 2px var(--vf-accent)' : 'none',
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Studio Color Swatches + Custom Color Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px]" style={{ color: 'var(--vf-text-subtle)' }}>
                Color Swatch
              </span>
              <span className="text-[11px] font-mono-code" style={{ color: 'var(--vf-text-muted)' }}>
                {activeColor.toUpperCase()}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onColorChange(hex)}
                  className="w-5 h-5 rounded border transition-transform hover:scale-110 cursor-pointer"
                  style={{
                    backgroundColor: hex,
                    borderColor:
                      activeColor.toUpperCase() === hex
                        ? 'var(--vf-text)'
                        : 'var(--vf-border-strong)',
                  }}
                  aria-label={`Select color ${hex}`}
                />
              ))}
              <label
                className="w-5 h-5 rounded border flex items-center justify-center cursor-pointer overflow-hidden"
                style={{ borderColor: 'var(--vf-border-strong)' }}
                title="Custom Hex Color"
              >
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => onColorChange(e.target.value.toUpperCase())}
                  className="w-7 h-7 cursor-pointer border-0 p-0 bg-transparent"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Main Sculpt Toolbar Pill */}
      <div
        className="flex items-center gap-1 p-1.5 rounded-xl border"
        style={{
          backgroundColor: 'var(--vf-surface-translucent)',
          borderColor: 'var(--vf-border-strong)',
          boxShadow: 'var(--vf-shadow)',
        }}
      >
        {tools.map((t) => {
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTool(t.id)}
              title={`${t.label} (${t.shortcut})`}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--vf-accent)' : 'transparent',
                color: active ? 'var(--vf-accent-text)' : 'var(--vf-text-muted)',
              }}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}

        <div className="w-px h-5 mx-0.5" style={{ backgroundColor: 'var(--vf-border-strong)' }} />

        {/* Active Brush Swatch Button */}
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          title={`Active Brush: ${activeMaterial} ${activeColor}`}
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: pickerOpen ? 'var(--vf-surface-elevated)' : 'transparent',
            color: 'var(--vf-text)',
          }}
        >
          <span
            className="w-3.5 h-3.5 rounded-sm border"
            style={{
              backgroundColor: activeColor,
              borderColor: 'var(--vf-border-strong)',
            }}
          />
          <span className="hidden sm:inline text-[11px]" style={{ color: 'var(--vf-text-muted)' }}>
            {MATERIAL_LABELS[activeMaterial]}
          </span>
          <SlidersHorizontal className="w-3 h-3" style={{ color: 'var(--vf-text-subtle)' }} />
        </button>

        <div className="w-px h-5 mx-0.5" style={{ backgroundColor: 'var(--vf-border-strong)' }} />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-lg transition-opacity cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          style={{ color: 'var(--vf-text-muted)' }}
          aria-label="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-lg transition-opacity cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          style={{ color: 'var(--vf-text-muted)' }}
          aria-label="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
