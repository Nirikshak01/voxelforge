import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  FastForward,
  Flame,
  Layers,
  Magnet,
  RotateCcw,
} from 'lucide-react';
import { VoxelEngine } from '../engine/VoxelEngine';
import {
  MaterialType,
  PaletteSwatch,
  SculptTool,
  VisualSettings,
  VoxelData,
} from '../types';
import { PromptDock } from './PromptDock';
import { SculptBar } from './SculptBar';

export interface Viewport3DHandle {
  exportOBJ: (title: string) => string;
  captureSnapshotDataURL: () => string;
  resetCamera: () => void;
  setVoxels: (voxels: VoxelData[], mode: 'stream' | 'morph' | 'instant') => void;
}

interface Viewport3DProps {
  voxels: VoxelData[];
  updateMode: 'stream' | 'morph' | 'instant';
  maxY: number;
  visualSettings: VisualSettings;
  sculptTool: SculptTool;
  onSculptToolChange: (tool: SculptTool) => void;
  activeColor: string;
  onColorChange: (hex: string) => void;
  activeMaterial: MaterialType;
  onMaterialChange: (mat: MaterialType) => void;
  scenePalette: Record<string, PaletteSwatch>;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSculptCommit: (event: {
    type: 'add' | 'erase' | 'paint';
    x: number;
    y: number;
    z: number;
  }) => void;
  onFpsUpdate: (fps: number) => void;
  isPresetStreaming: boolean;
  onSkipPresetStream: () => void;
  prompt: string;
  onPromptChange: (val: string) => void;
  onGenerate: () => void;
  onMorph: () => void;
  onClear: () => void;
  onStopStream: () => void;
  isAiGenerating: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onOpenSettings: () => void;
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>(
  (
    {
      voxels,
      updateMode,
      maxY,
      visualSettings,
      sculptTool,
      onSculptToolChange,
      activeColor,
      onColorChange,
      activeMaterial,
      onMaterialChange,
      scenePalette,
      canUndo,
      canRedo,
      onUndo,
      onRedo,
      onSculptCommit,
      onFpsUpdate,
      isPresetStreaming,
      onSkipPresetStream,
      prompt,
      onPromptChange,
      onGenerate,
      onMorph,
      onClear,
      onStopStream,
      isAiGenerating,
      errorMessage,
      onDismissError,
      onOpenSettings,
    },
    ref,
  ) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<VoxelEngine | null>(null);
    const onSculptCommitRef = useRef(onSculptCommit);
    const onFpsUpdateRef = useRef(onFpsUpdate);

    const [shattered, setShattered] = useState(false);
    const [sliceY, setSliceY] = useState<number>(maxY);
    const [sliceLockedToMax, setSliceLockedToMax] = useState(true);
    const [contextLost, setContextLost] = useState(false);
    const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number; z: number } | null>(null);

    const effectiveSliceY = sliceLockedToMax ? maxY : Math.min(sliceY, maxY);

    onSculptCommitRef.current = onSculptCommit;
    onFpsUpdateRef.current = onFpsUpdate;

    // Mount WebGL engine once
    useEffect(() => {
      if (!mountRef.current) return;
      const engine = new VoxelEngine(mountRef.current, visualSettings, {
        onFpsUpdate: (fps) => onFpsUpdateRef.current(fps),
        onSculptCommit: (ev) => onSculptCommitRef.current(ev),
        onHoverCoord: (coord) => {
          setHoverCoord((prev) => {
            if (prev === null && coord === null) return prev;
            if (prev && coord && prev.x === coord.x && prev.y === coord.y && prev.z === coord.z) {
              return prev;
            }
            return coord;
          });
        },
        onContextLost: (lost) => setContextLost((prev) => (prev === lost ? prev : lost)),
      });
      engine.setBrushColor(activeColor);
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      engineRef.current?.applyVisualSettings(visualSettings);
    }, [visualSettings]);

    useEffect(() => {
      engineRef.current?.setSculptTool(sculptTool);
    }, [sculptTool]);

    useEffect(() => {
      engineRef.current?.setBrushColor(activeColor);
    }, [activeColor]);

    useEffect(() => {
      engineRef.current?.setVoxels(voxels, updateMode);
      setShattered((prev) => (prev ? false : prev));
    }, [voxels, updateMode]);

    useEffect(() => {
      engineRef.current?.setSliceY(effectiveSliceY, maxY);
    }, [effectiveSliceY, maxY]);

    useImperativeHandle(ref, () => ({
      exportOBJ: (title: string) => engineRef.current?.exportOBJ(title) || '',
      captureSnapshotDataURL: () => engineRef.current?.captureSnapshotDataURL() || '',
      resetCamera: () => engineRef.current?.resetCamera(),
      setVoxels: (nextVoxels, mode) => {
        engineRef.current?.setVoxels(nextVoxels, mode);
        setShattered((prev) => (prev ? false : prev));
      },
    }));

    const handleShatterToggle = () => {
      if (!engineRef.current) return;
      if (shattered) {
        engineRef.current.rebuild();
        setShattered(false);
      } else {
        engineRef.current.shatter();
        setShattered(true);
      }
    };

    const handleSliceChange = (val: number) => {
      setSliceY(val);
      setSliceLockedToMax(val >= maxY);
      engineRef.current?.setSliceY(val, maxY);
    };

    return (
      <div className="relative flex-1 min-w-0 h-full overflow-hidden select-none">
        {/* Isolated WebGL Canvas Container */}
        <div ref={mountRef} className="w-full h-full" />

        {contextLost && (
          <div
            className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center"
            style={{ backgroundColor: 'var(--vf-bg)', color: 'var(--vf-text)' }}
          >
            <p className="text-sm font-medium mb-1">WebGL rendering context interrupted</p>
            <p className="text-xs" style={{ color: 'var(--vf-text-muted)' }}>
              Restoring 3D studio viewport automatically...
            </p>
          </div>
        )}

        {/* Top-Left Compact Physics & Camera Controls */}
        <div className="absolute top-3.5 left-3.5 z-10 flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={handleShatterToggle}
            disabled={voxels.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: shattered
                ? 'var(--vf-accent)'
                : 'var(--vf-surface-translucent)',
              borderColor: shattered ? 'var(--vf-accent)' : 'var(--vf-border-strong)',
              color: shattered ? 'var(--vf-accent-text)' : 'var(--vf-text)',
              boxShadow: 'var(--vf-shadow)',
            }}
          >
            {shattered ? (
              <>
                <Magnet className="w-3.5 h-3.5" />
                <span>Magnetic Rebuild</span>
              </>
            ) : (
              <>
                <Flame className="w-3.5 h-3.5" />
                <span>Shatter</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.resetCamera()}
            title="Reset Camera View"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--vf-surface-translucent)',
              borderColor: 'var(--vf-border-strong)',
              color: 'var(--vf-text-muted)',
              boxShadow: 'var(--vf-shadow)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset View</span>
          </button>

          {isPresetStreaming && (
            <button
              type="button"
              onClick={onSkipPresetStream}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--vf-accent)',
                borderColor: 'var(--vf-accent)',
                color: 'var(--vf-accent-text)',
                boxShadow: 'var(--vf-shadow)',
              }}
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Instant</span>
            </button>
          )}

          {/* Live Sculpt Target Coordinate Readout */}
          {sculptTool !== 'orbit' && hoverCoord && (
            <div
              className="px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-code tabular-nums whitespace-nowrap"
              style={{
                backgroundColor: 'var(--vf-surface-translucent)',
                borderColor: 'var(--vf-border-strong)',
                color: 'var(--vf-text)',
                boxShadow: 'var(--vf-shadow)',
              }}
            >
              <span className="capitalize" style={{ color: 'var(--vf-accent)' }}>
                {sculptTool}
              </span>{' '}
              ({hoverCoord.x}, {hoverCoord.y}, {hoverCoord.z})
            </div>
          )}
        </div>

        {/* Sleek 40px Right-Edge Y-Axis Layer Slicer Rail */}
        <div
          className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 flex flex-col items-center gap-2 py-2.5 rounded-xl border pointer-events-auto"
          style={{
            backgroundColor: 'var(--vf-surface-translucent)',
            borderColor: 'var(--vf-border-strong)',
            boxShadow: 'var(--vf-shadow)',
          }}
          title="Y-Axis Layer Slicer (CAD Cutaway)"
        >
          <button
            type="button"
            onClick={() => handleSliceChange(maxY)}
            className="p-1 rounded hover:opacity-80 cursor-pointer"
            style={{
              color: sliceLockedToMax ? 'var(--vf-text-muted)' : 'var(--vf-accent)',
            }}
            title="Show all layers"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <div className="relative w-6 h-32 flex items-center justify-center">
            <input
              type="range"
              min={0}
              max={Math.max(1, maxY)}
              step={1}
              value={Math.min(effectiveSliceY, Math.max(1, maxY))}
              onChange={(e) => handleSliceChange(parseInt(e.target.value, 10))}
              className="vf-slider absolute w-28 h-1.5 -rotate-90"
              aria-label="Y-Axis Layer Slicer"
            />
          </div>

          <div
            className="text-[10px] font-mono-code tabular-nums text-center leading-tight"
            style={{ color: 'var(--vf-text-muted)' }}
          >
            <div>{Math.min(effectiveSliceY, maxY)}</div>
            <div style={{ color: 'var(--vf-text-subtle)' }}>/{maxY}</div>
          </div>
        </div>

        {/* Unified Bottom Overlay Row */}
        <div className="absolute inset-x-3.5 bottom-3.5 z-10 flex flex-wrap items-end justify-between gap-2.5 pointer-events-none">
          <SculptBar
            tool={sculptTool}
            onToolChange={onSculptToolChange}
            activeColor={activeColor}
            onColorChange={onColorChange}
            activeMaterial={activeMaterial}
            onMaterialChange={onMaterialChange}
            scenePalette={scenePalette}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={onUndo}
            onRedo={onRedo}
          />

          <PromptDock
            prompt={prompt}
            onPromptChange={onPromptChange}
            onGenerate={onGenerate}
            onMorph={onMorph}
            onClear={onClear}
            onStopStream={onStopStream}
            isGenerating={isAiGenerating}
            hasVoxels={voxels.length > 0}
            errorMessage={errorMessage}
            onDismissError={onDismissError}
            onOpenSettings={onOpenSettings}
          />
        </div>
      </div>
    );
  },
);

Viewport3D.displayName = 'Viewport3D';
