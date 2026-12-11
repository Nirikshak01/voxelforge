import React from 'react';
import {
  AlertCircle,
  Loader2,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';

interface PromptDockProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  onGenerate: () => void;
  onMorph: () => void;
  onClear: () => void;
  onStopStream: () => void;
  isGenerating: boolean;
  hasVoxels: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onOpenSettings: () => void;
}

export const PromptDock: React.FC<PromptDockProps> = ({
  prompt,
  onPromptChange,
  onGenerate,
  onMorph,
  onClear,
  onStopStream,
  isGenerating,
  hasVoxels,
  errorMessage,
  onDismissError,
  onOpenSettings,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !isGenerating && prompt.trim()) {
      e.preventDefault();
      onGenerate();
    }
  };

  return (
    <div className="pointer-events-auto flex-1 min-w-[280px] max-w-2xl flex flex-col gap-2">
      {/* Actionable Error Banner (e.g., Missing API Key or Provider Error) */}
      {errorMessage && (
        <div
          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--vf-surface-translucent)',
            borderColor: 'var(--vf-accent)',
            color: 'var(--vf-text)',
            boxShadow: 'var(--vf-shadow)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--vf-accent)' }}
            />
            <span className="truncate">{errorMessage}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--vf-accent)',
                color: 'var(--vf-accent-text)',
              }}
            >
              <Settings className="w-3 h-3" />
              <span>API Settings</span>
            </button>
            <button
              type="button"
              onClick={onDismissError}
              className="px-1.5 py-1 text-xs cursor-pointer hover:opacity-80"
              style={{ color: 'var(--vf-text-muted)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Command Input Dock */}
      <div
        className="flex items-center gap-2 p-1.5 pl-3.5 rounded-xl border"
        style={{
          backgroundColor: 'var(--vf-surface-translucent)',
          borderColor: 'var(--vf-border-strong)',
          boxShadow: 'var(--vf-shadow)',
        }}
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isGenerating}
          placeholder="Describe anything to forge in 3D voxels (e.g., 'a glowing cyberpunk ramen shop with neon signs')..."
          className="flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] focus:outline-none placeholder:opacity-55"
          style={{ color: 'var(--vf-text)' }}
        />

        <div className="flex items-center gap-1.5 shrink-0">
          {isGenerating ? (
            <button
              type="button"
              onClick={onStopStream}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--vf-accent)',
                color: 'var(--vf-accent-text)',
              }}
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onGenerate}
                disabled={!prompt.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--vf-accent)',
                  color: 'var(--vf-accent-text)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>

              <button
                type="button"
                onClick={onMorph}
                disabled={!prompt.trim() || !hasVoxels}
                title="Morph the current 3D sculpture using your prompt"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: 'var(--vf-surface-elevated)',
                  borderColor: 'var(--vf-border)',
                  color: 'var(--vf-text)',
                }}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Morph Current</span>
              </button>

              <button
                type="button"
                onClick={onClear}
                disabled={!hasVoxels}
                title="Clear viewport"
                className="p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{ color: 'var(--vf-text-muted)' }}
                aria-label="Clear scene"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
