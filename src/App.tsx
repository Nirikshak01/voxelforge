import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Settings,
} from 'lucide-react';
import { CodePanel } from './components/CodePanel';
import { SettingsModal } from './components/SettingsModal';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { applySculptToOpenUICode, parseOpenUILang } from './lang/openuiParser';
import { PRESETS } from './lang/presets';
import {
  DEFAULT_API_SETTINGS,
  PROVIDER_PRESETS,
  isGeminiProvider,
  streamVoxelGeneration,
} from './services/llmClient';
import { STUDIO_THEMES, THEME_ORDER } from './themes';
import {
  ApiSettings,
  MaterialType,
  PresetDefinition,
  SculptTool,
  VisualSettings,
} from './types';

const LS_API_KEY = 'voxelforge_api_settings_v1';
const LS_VISUAL_KEY = 'voxelforge_visual_settings_v1';

const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  theme: 'obsidian',
  showGrid: true,
  autoRotate: false,
  bevelGap: true,
  wireframe: false,
  streamSpeed: 'cinematic',
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const viewportRef = useRef<Viewport3DHandle>(null);

  const [apiSettings, setApiSettings] = useState<ApiSettings>(() => {
    const loaded = loadJsonStorage(LS_API_KEY, DEFAULT_API_SETTINGS);
    // Migrate previously saved default empty openui-gateway or direct Google URL to server-side Gemini
    if (
      isGeminiProvider(loaded) ||
      (loaded.providerId === 'openui-gateway' && !loaded.apiKey.trim())
    ) {
      return {
        ...loaded,
        providerId: 'google-ai-studio',
        baseUrl: '/api/gemini',
        apiKey: '',
        model:
          loaded.providerId === 'google-ai-studio' && loaded.model.trim()
            ? loaded.model
            : DEFAULT_API_SETTINGS.model,
      };
    }
    // OpenUI Gateway model ids are always "provider/model". A leftover plain id
    // (e.g. "gemini-4-hydrogen" from another provider) would 400 on every call.
    if (loaded.providerId === 'openui-gateway' && !loaded.model.includes('/')) {
      const gateway = PROVIDER_PRESETS.find((p) => p.id === 'openui-gateway');
      return { ...loaded, model: gateway?.defaultModel || 'google/gemini-3.6-flash-free' };
    }
    return loaded;
  });
  const [visualSettings, setVisualSettings] = useState<VisualSettings>(() =>
    loadJsonStorage(LS_VISUAL_KEY, DEFAULT_VISUAL_SETTINGS),
  );

  const [activePresetId, setActivePresetId] = useState<string>(PRESETS[0].id);
  const [openuiCode, setOpenuiCode] = useState<string>('');
  const [updateMode, setUpdateMode] = useState<'stream' | 'morph' | 'instant'>('stream');

  const [codePanelOpen, setCodePanelOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [fps, setFps] = useState(60);
  const [sculptTool, setSculptTool] = useState<SculptTool>('orbit');
  const [activeColor, setActiveColor] = useState('#FF3B30');
  const [activeMaterial, setActiveMaterial] = useState<MaterialType>('matte');

  const [prompt, setPrompt] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [isPresetStreaming, setIsPresetStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Undo / Redo stacks
  const [historyPast, setHistoryPast] = useState<string[]>([]);
  const [historyFuture, setHistoryFuture] = useState<string[]>([]);

  const presetTimerRef = useRef<number | null>(null);
  const fullPresetCodeRef = useRef<string>(PRESETS[0].code);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Persist settings to localStorage & apply theme attribute
  useEffect(() => {
    try {
      localStorage.setItem(LS_API_KEY, JSON.stringify(apiSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [apiSettings]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', visualSettings.theme);
    try {
      localStorage.setItem(LS_VISUAL_KEY, JSON.stringify(visualSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [visualSettings]);

  // Parse OpenUI Lang live
  const parsedScene = useMemo(() => parseOpenUILang(openuiCode), [openuiCode]);

  const stopPresetStream = useCallback(() => {
    if (presetTimerRef.current !== null) {
      window.clearInterval(presetTimerRef.current);
      presetTimerRef.current = null;
    }
    setIsPresetStreaming(false);
  }, []);

  const streamPreset = useCallback(
    (preset: PresetDefinition, speedOverride?: VisualSettings['streamSpeed']) => {
      // Abort any ongoing AI generation
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
        setIsAiGenerating(false);
      }
      stopPresetStream();
      setErrorMessage(null);
      setActivePresetId(preset.id);
      fullPresetCodeRef.current = preset.code;

      const speed = speedOverride ?? visualSettings.streamSpeed;
      if (speed === 'instant') {
        setUpdateMode('morph');
        setOpenuiCode(preset.code);
        return;
      }

      const allLines = preset.code.split('\n');
      const intervalMs = speed === 'fast' ? 10 : 25;
      let cursor = 0;

      setUpdateMode('stream');
      setOpenuiCode('');
      setIsPresetStreaming(true);

      presetTimerRef.current = window.setInterval(() => {
        cursor++;
        if (cursor >= allLines.length) {
          setOpenuiCode(preset.code);
          stopPresetStream();
        } else {
          setOpenuiCode(allLines.slice(0, cursor).join('\n'));
        }
      }, intervalMs);
    },
    [stopPresetStream, visualSettings.streamSpeed],
  );

  // Stream default preset (Neo-Kyoto Shrine) immediately on mount
  useEffect(() => {
    streamPreset(PRESETS[0]);
    return () => {
      stopPresetStream();
      abortControllerRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSkipPresetStream = useCallback(() => {
    stopPresetStream();
    setUpdateMode('morph');
    setOpenuiCode(fullPresetCodeRef.current);
  }, [stopPresetStream]);

  const pushHistory = useCallback((previousCode: string) => {
    setHistoryPast((prev) => [...prev.slice(-39), previousCode]);
    setHistoryFuture([]);
  }, []);

  const handleSelectPreset = (preset: PresetDefinition) => {
    if (openuiCode.trim()) {
      pushHistory(openuiCode);
    }
    streamPreset(preset);
  };

  const handleCodeEdit = useCallback(
    (nextCode: string) => {
      if (nextCode === openuiCode) return;
      pushHistory(openuiCode);
      setActivePresetId('');
      setUpdateMode('stream');
      setOpenuiCode(nextCode);
    },
    [openuiCode, pushHistory],
  );

  const handleSculptCommit = useCallback(
    (event: { type: 'add' | 'erase' | 'paint'; x: number; y: number; z: number }) => {
      stopPresetStream();
      pushHistory(openuiCode);
      setActivePresetId('');
      setUpdateMode('stream');
      const nextCode = applySculptToOpenUICode(
        openuiCode,
        {
          type: event.type,
          x: event.x,
          y: event.y,
          z: event.z,
          hex: activeColor,
          material: activeMaterial,
        },
        parsedScene.palette,
      );
      setOpenuiCode(nextCode);
    },
    [activeColor, activeMaterial, openuiCode, parsedScene.palette, pushHistory, stopPresetStream],
  );

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    stopPresetStream();
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [openuiCode, ...f.slice(0, 39)]);
    setUpdateMode('stream');
    setOpenuiCode(previous);
  }, [historyPast, openuiCode, stopPresetStream]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    stopPresetStream();
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-39), openuiCode]);
    setUpdateMode('stream');
    setOpenuiCode(next);
  }, [historyFuture, openuiCode, stopPresetStream]);

  // Keyboard shortcuts (1-4 sculpt tools, Ctrl/Cmd+Z undo, Ctrl/Cmd+Y redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && !inEditable) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (inEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') setSculptTool('orbit');
      else if (e.key === '2') setSculptTool('add');
      else if (e.key === '3') setSculptTool('erase');
      else if (e.key === '4') setSculptTool('paint');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const runAiStream = async (mode: 'generate' | 'morph') => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) return;

    const isLocal = /localhost|127\.0\.0\.1/.test(apiSettings.baseUrl);
    const isGemini = isGeminiProvider(apiSettings);
    if (!apiSettings.apiKey.trim() && !isLocal && !isGemini) {
      setErrorMessage(
        'Configure an API Key (or switch to Google AI Studio / Local Ollama) in Settings to stream live AI generations.',
      );
      return;
    }

    stopPresetStream();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (openuiCode.trim()) {
      pushHistory(openuiCode);
    }

    setErrorMessage(null);
    setActivePresetId('');
    setIsAiGenerating(true);
    setUpdateMode(mode === 'morph' ? 'morph' : 'stream');

    if (mode === 'generate') {
      setOpenuiCode(`# Forging "${trimmedPrompt}" via ${apiSettings.model}...\n`);
    }

    try {
      await streamVoxelGeneration({
        prompt: trimmedPrompt,
        currentCode: mode === 'morph' ? openuiCode : undefined,
        mode,
        settings: apiSettings,
        signal: controller.signal,
        onChunk: (fullText) => {
          setUpdateMode('stream');
          setOpenuiCode(fullText);
        },
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : 'Failed to stream from AI endpoint.';
        setErrorMessage(msg);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAiGenerating(false);
    }
  };

  const handleStopAiStream = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAiGenerating(false);
  };

  const handleClear = () => {
    stopPresetStream();
    if (openuiCode.trim()) {
      pushHistory(openuiCode);
    }
    setActivePresetId('');
    setUpdateMode('instant');
    setOpenuiCode('Scene("Empty Canvas", "studio", true)\n');
  };

  const handleCycleTheme = () => {
    const idx = THEME_ORDER.indexOf(visualSettings.theme);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    setVisualSettings((prev) => ({ ...prev, theme: next }));
  };

  const handleExportOBJ = () => {
    const title = parsedScene.metadata.title || 'voxelforge_sculpture';
    const objContent = viewportRef.current?.exportOBJ(title);
    if (!objContent) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([objContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.obj`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSnapshotPNG = () => {
    const dataUrl = viewportRef.current?.captureSnapshotDataURL();
    if (!dataUrl) return;
    const slug = (parsedScene.metadata.title || 'voxelforge')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${slug}.png`;
    a.click();
  };

  const currentThemeMeta = STUDIO_THEMES[visualSettings.theme];

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--vf-bg)', color: 'var(--vf-text)' }}
    >
      {/* Top Minimal Studio Bar */}
      <header
        className="h-13 shrink-0 flex items-center justify-between gap-4 px-4 border-b"
        style={{
          backgroundColor: 'var(--vf-surface)',
          borderColor: 'var(--vf-border)',
        }}
      >
        {/* Brand Lockup */}
        <div className="flex items-center gap-2.5 shrink-0">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M12 2L21 7V17L12 22L3 17V7L12 2Z"
              stroke="var(--vf-accent)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M12 22V12M12 12L21 7M12 12L3 7"
              stroke="var(--vf-accent)"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display font-bold text-[15px] tracking-tight whitespace-nowrap">
            VOXELFORGE
          </span>
          <span
            className="hidden sm:inline text-xs font-mono-code whitespace-nowrap"
            style={{ color: 'var(--vf-text-subtle)' }}
          >
            OpenUI Lang
          </span>
        </div>

        {/* 4 Preset Quick-Selector Tabs */}
        <nav
          aria-label="Voxel Presets"
          className="hidden md:flex items-center gap-1 p-1 rounded-lg border overflow-x-auto"
          style={{
            backgroundColor: 'var(--vf-code-bg)',
            borderColor: 'var(--vf-border)',
          }}
        >
          {PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--vf-accent)' : 'transparent',
                  color: active ? 'var(--vf-accent-text)' : 'var(--vf-text-muted)',
                }}
              >
                {preset.name}
              </button>
            );
          })}
        </nav>

        {/* Right Zone: Live Telemetry + Studio Actions */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Clean Unboxed Tabular Telemetry */}
          <div
            className="hidden xl:flex items-center gap-2 text-xs font-mono-code tabular-nums whitespace-nowrap"
            style={{ color: 'var(--vf-text-muted)' }}
          >
            <span>
              <strong style={{ color: 'var(--vf-text)' }}>
                {parsedScene.stats.voxelCount.toLocaleString()}
              </strong>{' '}
              voxels
            </span>
            <span aria-hidden="true" style={{ color: 'var(--vf-text-subtle)' }}>
              ·
            </span>
            <span>
              <strong style={{ color: 'var(--vf-accent)' }}>
                ~{parsedScene.stats.tokenSavingsPct}%
              </strong>{' '}
              tokens saved
            </span>
            <span aria-hidden="true" style={{ color: 'var(--vf-text-subtle)' }}>
              ·
            </span>
            <span>{fps} FPS</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCycleTheme}
              title={`Switch Theme (Current: ${currentThemeMeta.name})`}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--vf-surface-elevated)',
                borderColor: 'var(--vf-border)',
                color: 'var(--vf-text)',
              }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: 'var(--vf-accent)' }} />
              <span className="hidden lg:inline">{currentThemeMeta.name.split(' ')[0]}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="API & 3D Studio Settings"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--vf-surface-elevated)',
                borderColor: 'var(--vf-border)',
                color: 'var(--vf-text)',
              }}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setCodePanelOpen((v) => !v)}
              title={codePanelOpen ? 'Hide OpenUI Lang Panel' : 'Show OpenUI Lang Panel'}
              className="p-1.5 rounded-lg border transition-colors cursor-pointer"
              style={{
                backgroundColor: codePanelOpen
                  ? 'var(--vf-accent-soft)'
                  : 'var(--vf-surface-elevated)',
                borderColor: codePanelOpen ? 'var(--vf-accent)' : 'var(--vf-border)',
                color: 'var(--vf-text)',
              }}
              aria-label="Toggle Code Panel"
            >
              {codePanelOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Preset Selector Strip */}
      <div
        className="flex md:hidden items-center gap-1.5 px-3 py-2 border-b overflow-x-auto shrink-0"
        style={{
          backgroundColor: 'var(--vf-surface)',
          borderColor: 'var(--vf-border)',
        }}
      >
        {PRESETS.map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className="px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--vf-accent)' : 'var(--vf-surface-elevated)',
                color: active ? 'var(--vf-accent-text)' : 'var(--vf-text-muted)',
              }}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* Main Split-Screen Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <Viewport3D
          ref={viewportRef}
          voxels={parsedScene.voxels}
          updateMode={updateMode}
          maxY={parsedScene.stats.maxY}
          visualSettings={visualSettings}
          sculptTool={sculptTool}
          onSculptToolChange={setSculptTool}
          activeColor={activeColor}
          onColorChange={setActiveColor}
          activeMaterial={activeMaterial}
          onMaterialChange={setActiveMaterial}
          scenePalette={parsedScene.palette}
          canUndo={historyPast.length > 0}
          canRedo={historyFuture.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSculptCommit={handleSculptCommit}
          onFpsUpdate={setFps}
          isPresetStreaming={isPresetStreaming}
          onSkipPresetStream={handleSkipPresetStream}
          prompt={prompt}
          onPromptChange={setPrompt}
          onGenerate={() => runAiStream('generate')}
          onMorph={() => runAiStream('morph')}
          onClear={handleClear}
          onStopStream={handleStopAiStream}
          isAiGenerating={isAiGenerating}
          errorMessage={errorMessage}
          onDismissError={() => setErrorMessage(null)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {codePanelOpen && (
          <CodePanel
            title={parsedScene.metadata.title}
            code={openuiCode}
            stats={parsedScene.stats}
            diagnostics={parsedScene.diagnostics}
            isStreaming={isPresetStreaming || isAiGenerating}
            onCodeEdit={handleCodeEdit}
            onExportOBJ={handleExportOBJ}
            onSnapshotPNG={handleSnapshotPNG}
          />
        )}
      </main>

      {/* Universal BYOK API & Studio Themes Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiSettings={apiSettings}
        onApiSettingsChange={setApiSettings}
        visualSettings={visualSettings}
        onVisualSettingsChange={setVisualSettings}
      />
    </div>
  );
}
