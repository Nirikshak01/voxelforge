import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  RefreshCw,
  Sliders,
  X,
  XCircle,
} from 'lucide-react';
import {
  ConnectionTestResult,
  PROVIDER_PRESETS,
  fetchAvailableModels,
  isGeminiProvider,
  normalizeBaseUrl,
  testApiConnection,
} from '../services/llmClient';
import { STUDIO_THEMES, THEME_ORDER } from '../themes';
import { ApiSettings, StreamSpeed, VisualSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiSettings: ApiSettings;
  onApiSettingsChange: (next: ApiSettings) => void;
  visualSettings: VisualSettings;
  onVisualSettingsChange: (next: VisualSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  apiSettings,
  onApiSettingsChange,
  visualSettings,
  onVisualSettingsChange,
}) => {
  const [activeTab, setActiveTab] = useState<'api' | 'visuals'>('api');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  const [loadingModels, setLoadingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelsError, setModelsError] = useState<string | null>(null);

  const resultRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const activePreset = PROVIDER_PRESETS.find((p) => p.id === apiSettings.providerId);
  const usingServerGemini = isGeminiProvider(apiSettings);

  const handleSelectProvider = (presetId: string) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTestResult(null);
    setFetchedModels([]);
    setModelsError(null);
    onApiSettingsChange({
      ...apiSettings,
      providerId: preset.id,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel,
      ...(preset.id === 'google-ai-studio' ? { apiKey: '' } : {}),
    });
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const normalized = {
      ...apiSettings,
      baseUrl: normalizeBaseUrl(apiSettings.baseUrl),
    };
    onApiSettingsChange(normalized);
    const res = await testApiConnection(normalized);
    setTestResult(res);
    setTesting(false);
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  };

  const handleFetchModels = async () => {
    setLoadingModels(true);
    setModelsError(null);
    const normalized = {
      ...apiSettings,
      baseUrl: normalizeBaseUrl(apiSettings.baseUrl),
    };
    onApiSettingsChange(normalized);
    const res = await fetchAvailableModels(normalized);
    if (res.ok && res.models.length > 0) {
      setFetchedModels(res.models);
    } else if (res.ok) {
      setModelsError('No models returned by this endpoint.');
    } else {
      setModelsError(res.error || 'Could not fetch models.');
    }
    setLoadingModels(false);
  };

  const speeds: Array<{ id: StreamSpeed; label: string; hint: string }> = [
    { id: 'cinematic', label: 'Cinematic', hint: '25ms/line' },
    { id: 'fast', label: 'Fast', hint: '10ms/line' },
    { id: 'instant', label: 'Instant', hint: 'No delay' },
  ];

  const modelChoices =
    fetchedModels.length > 0 ? fetchedModels : activePreset?.suggestedModels || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--vf-surface)',
          borderColor: 'var(--vf-border-strong)',
          boxShadow: 'var(--vf-shadow)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--vf-border)' }}
        >
          <div>
            <h2
              className="text-base font-semibold font-display"
              style={{ color: 'var(--vf-text)' }}
            >
              Studio Settings
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vf-text-muted)' }}>
              Connect any OpenAI-compatible AI provider (CORS-free relay), switch themes & 3D visuals
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--vf-text-muted)' }}
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex items-center gap-1 px-5 pt-3 pb-2 border-b"
          style={{ borderColor: 'var(--vf-border)' }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('api')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor:
                activeTab === 'api' ? 'var(--vf-accent)' : 'var(--vf-surface-elevated)',
              color: activeTab === 'api' ? 'var(--vf-accent-text)' : 'var(--vf-text-muted)',
            }}
          >
            <Plug className="w-3.5 h-3.5" />
            <span>AI Provider (BYOK)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('visuals')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor:
                activeTab === 'visuals' ? 'var(--vf-accent)' : 'var(--vf-surface-elevated)',
              color: activeTab === 'visuals' ? 'var(--vf-accent-text)' : 'var(--vf-text-muted)',
            }}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Themes & 3D Engine</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'api' ? (
            <>
              {/* 1-Click Provider Presets */}
              <div>
                <label
                  className="block text-xs font-medium mb-2"
                  style={{ color: 'var(--vf-text)' }}
                >
                  1-Click Provider Presets
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PROVIDER_PRESETS.map((preset) => {
                    const selected = apiSettings.providerId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectProvider(preset.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundColor: selected
                            ? 'var(--vf-accent-soft)'
                            : 'var(--vf-surface-elevated)',
                          borderColor: selected ? 'var(--vf-accent)' : 'var(--vf-border)',
                          color: selected ? 'var(--vf-text)' : 'var(--vf-text-muted)',
                        }}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* API Base URL & Key (Managed server-side for Gemini; BYOK for other providers) */}
              {usingServerGemini ? (
                <div
                  className="p-3.5 rounded-xl border text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--vf-code-bg)',
                    borderColor: 'var(--vf-border-strong)',
                    color: 'var(--vf-text-muted)',
                  }}
                >
                  <div className="font-medium mb-1" style={{ color: 'var(--vf-text)' }}>
                    Server-Managed Gemini Connection
                  </div>
                  Gemini requests stream directly through VOXELFORGE&apos;s server using the
                  attached key in <strong style={{ color: 'var(--vf-text)' }}>Settings &gt; Secrets</strong> —
                  ready out of the box for everyone with zero setup.
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="vf-base-url"
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--vf-text)' }}
                    >
                      API Base URL
                    </label>
                    <input
                      id="vf-base-url"
                      type="url"
                      value={apiSettings.baseUrl}
                      onChange={(e) =>
                        onApiSettingsChange({ ...apiSettings, baseUrl: e.target.value })
                      }
                      onBlur={() =>
                        onApiSettingsChange({
                          ...apiSettings,
                          baseUrl: normalizeBaseUrl(apiSettings.baseUrl),
                        })
                      }
                      placeholder="https://api.thesys.dev/v1"
                      className="w-full px-3 py-2 rounded-lg border text-xs font-mono-code focus:outline-none"
                      style={{
                        backgroundColor: 'var(--vf-code-bg)',
                        borderColor: 'var(--vf-border-strong)',
                        color: 'var(--vf-text)',
                      }}
                    />
                    <p className="text-[11px] mt-1" style={{ color: 'var(--vf-text-subtle)' }}>
                      HTTPS endpoints stream through the built-in CORS-free relay. Local Ollama
                      connects directly from your browser. Keys are stored only in localStorage.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="vf-api-key"
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--vf-text)' }}
                    >
                      API Key
                    </label>
                    <div className="relative">
                      <input
                        id="vf-api-key"
                        type={showKey ? 'text' : 'password'}
                        value={apiSettings.apiKey}
                        onChange={(e) =>
                          onApiSettingsChange({ ...apiSettings, apiKey: e.target.value })
                        }
                        placeholder={activePreset?.keyHint || 'Enter API key'}
                        className="w-full px-3 py-2 pr-10 rounded-lg border text-xs font-mono-code focus:outline-none"
                        style={{
                          backgroundColor: 'var(--vf-code-bg)',
                          borderColor: 'var(--vf-border-strong)',
                          color: 'var(--vf-text)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                        style={{ color: 'var(--vf-text-muted)' }}
                        aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      >
                        {showKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Model Name + Fetch Models + Temperature */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="vf-model-name"
                      className="text-xs font-medium"
                      style={{ color: 'var(--vf-text)' }}
                    >
                      Model Name
                    </label>
                    <button
                      type="button"
                      onClick={handleFetchModels}
                      disabled={loadingModels}
                      className="flex items-center gap-1 text-[11px] font-medium cursor-pointer hover:opacity-80 disabled:opacity-40"
                      style={{ color: 'var(--vf-accent)' }}
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${loadingModels ? 'animate-spin' : ''}`}
                      />
                      <span>{loadingModels ? 'Loading...' : 'Fetch Models'}</span>
                    </button>
                  </div>
                  <input
                    id="vf-model-name"
                    type="text"
                    value={apiSettings.model}
                    onChange={(e) =>
                      onApiSettingsChange({ ...apiSettings, model: e.target.value })
                    }
                    placeholder="gemini-4-hydrogen"
                    className="w-full px-3 py-2 rounded-lg border text-xs font-mono-code focus:outline-none"
                    style={{
                      backgroundColor: 'var(--vf-code-bg)',
                      borderColor: 'var(--vf-border-strong)',
                      color: 'var(--vf-text)',
                    }}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="vf-temp"
                      className="text-xs font-medium"
                      style={{ color: 'var(--vf-text)' }}
                    >
                      Temperature
                    </label>
                    <span
                      className="text-xs font-mono-code tabular-nums"
                      style={{ color: 'var(--vf-text-muted)' }}
                    >
                      {apiSettings.temperature.toFixed(2)}
                    </span>
                  </div>
                  <div className="pt-2">
                    <input
                      id="vf-temp"
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      value={apiSettings.temperature}
                      onChange={(e) =>
                        onApiSettingsChange({
                          ...apiSettings,
                          temperature: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-1.5 vf-slider"
                    />
                  </div>
                  <p className="text-[11px] mt-1.5" style={{ color: 'var(--vf-text-subtle)' }}>
                    0.3 – 0.5 recommended for crisp geometric alignment
                  </p>
                </div>
              </div>

              {/* Quick / Fetched Model Selector */}
              {modelChoices.length > 0 && (
                <div>
                  <div className="text-[11px] mb-1.5" style={{ color: 'var(--vf-text-subtle)' }}>
                    {fetchedModels.length > 0
                      ? `Available Models (${fetchedModels.length})`
                      : 'Suggested Models'}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {modelChoices.map((m) => {
                      const active = apiSettings.model === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onApiSettingsChange({ ...apiSettings, model: m })}
                          className="px-2 py-1 rounded-md border text-[11px] font-mono-code cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'var(--vf-accent-soft)'
                              : 'var(--vf-code-bg)',
                            borderColor: active ? 'var(--vf-accent)' : 'var(--vf-border)',
                            color: active ? 'var(--vf-text)' : 'var(--vf-text-muted)',
                          }}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {modelsError && (
                <p className="text-[11px]" style={{ color: 'var(--vf-accent)' }}>
                  {modelsError}
                </p>
              )}

              {/* Test Connection */}
              <div ref={resultRef} className="pt-1 flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleTest}
                    disabled={testing}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--vf-accent)',
                      color: 'var(--vf-accent-text)',
                    }}
                  >
                    {testing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plug className="w-3.5 h-3.5" />
                    )}
                    <span>{testing ? 'Testing Connection...' : 'Test Connection'}</span>
                  </button>
                </div>

                {testResult && (
                  <div
                    className="flex items-start gap-2.5 p-3 rounded-lg border text-xs"
                    style={{
                      backgroundColor: 'var(--vf-code-bg)',
                      borderColor: testResult.ok ? '#22C55E' : 'var(--vf-accent)',
                      color: 'var(--vf-text)',
                    }}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500 mt-0.5" />
                    ) : (
                      <XCircle
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: 'var(--vf-accent)' }}
                      />
                    )}
                    <span className="leading-relaxed break-words">{testResult.message}</span>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Visual Themes */}
              <div>
                <div className="text-xs font-medium mb-2.5" style={{ color: 'var(--vf-text)' }}>
                  Studio Visual Theme
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {THEME_ORDER.map((id) => {
                    const theme = STUDIO_THEMES[id];
                    const selected = visualSettings.theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          onVisualSettingsChange({ ...visualSettings, theme: id })
                        }
                        className="text-left p-3 rounded-xl border transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected
                            ? 'var(--vf-accent-soft)'
                            : 'var(--vf-surface-elevated)',
                          borderColor: selected ? 'var(--vf-accent)' : 'var(--vf-border)',
                        }}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: 'var(--vf-text)' }}
                          >
                            {theme.name}
                          </span>
                          <div className="flex items-center gap-1">
                            {theme.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="w-3.5 h-3.5 rounded-full border"
                                style={{
                                  backgroundColor: hex,
                                  borderColor: 'var(--vf-border-strong)',
                                }}
                              />
                            ))}
                          </div>
                        </div>
                        <p
                          className="text-[11px] leading-snug"
                          style={{ color: 'var(--vf-text-muted)' }}
                        >
                          {theme.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stream Animation Speed */}
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: 'var(--vf-text)' }}>
                  Preset Stream Animation Speed
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {speeds.map((sp) => {
                    const active = visualSettings.streamSpeed === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() =>
                          onVisualSettingsChange({
                            ...visualSettings,
                            streamSpeed: sp.id,
                          })
                        }
                        className="px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--vf-accent-soft)'
                            : 'var(--vf-surface-elevated)',
                          borderColor: active ? 'var(--vf-accent)' : 'var(--vf-border)',
                        }}
                      >
                        <div
                          className="text-xs font-medium"
                          style={{ color: 'var(--vf-text)' }}
                        >
                          {sp.label}
                        </div>
                        <div
                          className="text-[11px] font-mono-code"
                          style={{ color: 'var(--vf-text-muted)' }}
                        >
                          {sp.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3D Viewport Toggles */}
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: 'var(--vf-text)' }}>
                  3D Viewport Controls
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'showGrid', label: 'Studio Ground Grid' },
                      { key: 'autoRotate', label: 'Turntable Auto-Rotate' },
                      { key: 'bevelGap', label: 'Block Edge Gap / Micro-Bevel' },
                      { key: 'wireframe', label: 'Wireframe / X-Ray CAD View' },
                    ] as const
                  ).map((item) => {
                    const checked = visualSettings[item.key];
                    return (
                      <label
                        key={item.key}
                        className="flex items-center justify-between px-3 py-2.5 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--vf-surface-elevated)',
                          borderColor: 'var(--vf-border)',
                        }}
                      >
                        <span className="text-xs" style={{ color: 'var(--vf-text)' }}>
                          {item.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            onVisualSettingsChange({
                              ...visualSettings,
                              [item.key]: e.target.checked,
                            })
                          }
                          className="w-4 h-4 accent-[var(--vf-accent)] cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end px-5 py-3 border-t"
          style={{ borderColor: 'var(--vf-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: 'var(--vf-surface-elevated)',
              borderColor: 'var(--vf-border-strong)',
              color: 'var(--vf-text)',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
