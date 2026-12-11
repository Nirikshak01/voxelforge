import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  FileBox,
  Pencil,
  Play,
  Wand2,
} from 'lucide-react';
import {
  findSmartPasteOffset,
  formatOpenUICode,
  parseOpenUILang,
} from '../lang/openuiParser';
import { MATERIAL_TYPES, MaterialType, ParseDiagnostic, ParseStats } from '../types';

interface CodePanelProps {
  title: string;
  code: string;
  stats: ParseStats;
  diagnostics: ParseDiagnostic[];
  isStreaming: boolean;
  onCodeEdit: (nextCode: string) => void;
  onExportOBJ: () => void;
  onSnapshotPNG: () => void;
}

const MAT_COLORS: Record<MaterialType, string> = {
  matte: '#94A3B8',
  emissive: '#FACC15',
  glass: '#38BDF8',
  metal: '#CBD5E1',
  wood: '#B45309',
  stone: '#64748B',
};

function renderArgs(argsBody: string): React.ReactNode {
  const parts = argsBody.split(/(\s*,\s*)/);
  return parts.map((token, idx) => {
    if (/^\s*,\s*$/.test(token)) {
      return (
        <span key={idx} style={{ color: 'var(--vf-text-subtle)' }}>
          {token}
        </span>
      );
    }
    const t = token.trim();
    const hexMatch = t.match(/^["']?(#[0-9a-fA-F]{3,6})["']?$/);
    if (hexMatch) {
      return (
        <span key={idx} className="inline-flex items-center gap-1">
          <span
            className="inline-block w-2.5 h-2.5 rounded-[2px] border align-middle"
            style={{
              backgroundColor: hexMatch[1],
              borderColor: 'var(--vf-border-strong)',
            }}
          />
          <span style={{ color: 'var(--vf-code-str)' }}>{token}</span>
        </span>
      );
    }
    if (/^["'].*["']$/.test(t)) {
      return (
        <span key={idx} style={{ color: 'var(--vf-code-str)' }}>
          {token}
        </span>
      );
    }
    if (/^-?\d+(\.\d+)?$/.test(t)) {
      return (
        <span key={idx} style={{ color: 'var(--vf-code-num)' }}>
          {token}
        </span>
      );
    }
    if (
      /^(matte|emissive|glass|metal|wood|stone|hollow|true|false|none|x|z|xz|air)$/i.test(t)
    ) {
      return (
        <span key={idx} style={{ color: 'var(--vf-code-mat)' }}>
          {token}
        </span>
      );
    }
    return (
      <span key={idx} style={{ color: 'var(--vf-text)' }}>
        {token}
      </span>
    );
  });
}

function renderHighlightedLine(line: string): React.ReactNode {
  const trimmed = line.trim();
  if (!trimmed) return '\u00A0';

  if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
    return <span style={{ color: 'var(--vf-code-comment)' }}>{line}</span>;
  }

  const regex = /([A-Za-z_][A-Za-z0-9_]*)(\s*\()([^)]*)(\))/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <span key={`t-${keyIdx++}`} style={{ color: 'var(--vf-text-muted)' }}>
          {line.slice(lastIndex, match.index)}
        </span>,
      );
    }
    nodes.push(
      <React.Fragment key={`c-${keyIdx++}`}>
        <span className="font-semibold" style={{ color: 'var(--vf-code-cmd)' }}>
          {match[1]}
        </span>
        <span style={{ color: 'var(--vf-text-subtle)' }}>{match[2]}</span>
        {renderArgs(match[3])}
        <span style={{ color: 'var(--vf-text-subtle)' }}>{match[4]}</span>
      </React.Fragment>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (nodes.length === 0) {
    return <span style={{ color: 'var(--vf-text-muted)' }}>{line}</span>;
  }

  if (lastIndex < line.length) {
    nodes.push(
      <span key={`end-${keyIdx}`} style={{ color: 'var(--vf-code-comment)' }}>
        {line.slice(lastIndex)}
      </span>,
    );
  }

  return <>{nodes}</>;
}

export const CodePanel: React.FC<CodePanelProps> = ({
  title,
  code,
  stats,
  diagnostics,
  isStreaming,
  onCodeEdit,
  onExportOBJ,
  onSnapshotPNG,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState(code);
  const [copied, setCopied] = useState(false);
  const [runNotice, setRunNotice] = useState<string | null>(null);
  const [rawUnshiftedUndo, setRawUnshiftedUndo] = useState<string | null>(null);

  const codeScrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const debounceRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const lastEmittedRef = useRef<string>(code);
  const prevStatsRef = useRef<{
    voxelCount: number;
    commandCount: number;
    overwrittenCount: number;
  }>({
    voxelCount: stats.voxelCount,
    commandCount: stats.commandCount,
    overwrittenCount: stats.overwrittenCount,
  });
  const onCodeEditRef = useRef(onCodeEdit);
  onCodeEditRef.current = onCodeEdit;

  const isEditing = editMode && !isStreaming;

  // Only sync draft when actively editing and code changed externally (e.g. Undo/Redo or Sculpt)
  useEffect(() => {
    if (isEditing && code !== lastEmittedRef.current) {
      setDraft(code);
      lastEmittedRef.current = code;
    }
  }, [code, isEditing]);

  useEffect(() => {
    if (isStreaming && codeScrollRef.current) {
      codeScrollRef.current.scrollTop = codeScrollRef.current.scrollHeight;
    }
  }, [code, isStreaming]);

  useEffect(() => {
    prevStatsRef.current = {
      voxelCount: stats.voxelCount,
      commandCount: stats.commandCount,
      overwrittenCount: stats.overwrittenCount,
    };
  }, [stats.voxelCount, stats.commandCount, stats.overwrittenCount]);

  const showNotice = (msg: string, durationMs = 6000) => {
    setRunNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setRunNotice(null);
      setRawUnshiftedUndo(null);
    }, durationMs);
  };

  const commitDraft = (nextVal: string, explicitRun = false, customNotice?: string) => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    const prev = prevStatsRef.current;
    lastEmittedRef.current = nextVal;
    onCodeEditRef.current(nextVal);

    if (explicitRun) {
      const parsed = parseOpenUILang(nextVal);
      const nextStats = parsed.stats;
      const voxelDiff = nextStats.voxelCount - prev.voxelCount;
      const cmdDiff = nextStats.commandCount - prev.commandCount;
      const overlapDiff = nextStats.overwrittenCount - prev.overwrittenCount;

      prevStatsRef.current = {
        voxelCount: nextStats.voxelCount,
        commandCount: nextStats.commandCount,
        overwrittenCount: nextStats.overwrittenCount,
      };

      if (customNotice) {
        showNotice(customNotice, 8000);
      } else if (parsed.diagnostics.length > 0) {
        setRunNotice(null);
      } else if (voxelDiff > 0) {
        showNotice(`Applied (+${voxelDiff} voxels · ${nextStats.voxelCount.toLocaleString()} total)`);
      } else if (voxelDiff < 0) {
        showNotice(`Applied (${voxelDiff} voxels · ${nextStats.voxelCount.toLocaleString()} total)`);
      } else if (overlapDiff > 0 || (cmdDiff > 0 && nextStats.overwrittenCount > 0)) {
        showNotice('Same coordinates overlapped — edit x/y/z or add Offset(12,0,0)');
      } else {
        showNotice(`Synced (${nextStats.voxelCount.toLocaleString()} voxels)`);
      }
    }
  };

  const handleTextareaChange = (val: string) => {
    setDraft(val);
    setRawUnshiftedUndo(null);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      commitDraft(val, false);
    }, 120);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = e.clipboardData?.getData('text');
    const ta = textareaRef.current;
    if (!pastedText || !ta) return;

    const selStart = ta.selectionStart ?? draft.length;
    const selEnd = ta.selectionEnd ?? draft.length;
    const before = draft.slice(0, selStart);
    const after = draft.slice(selEnd);
    const withoutSelection = `${before}${after}`;

    const smart = findSmartPasteOffset(withoutSelection, pastedText);
    if (smart.shouldShift) {
      e.preventDefault();
      const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
      const needsTrailingNewline = after.length > 0 && !after.startsWith('\n');
      const cleanSnippet = pastedText.trim();
      const wrapped = `${needsLeadingNewline ? '\n' : ''}\n# Duplicated copy shifted cleanly via Offset\nOffset(${smart.dx}, ${smart.dy}, ${smart.dz})\n${cleanSnippet}\nOffset(0, 0, 0)${needsTrailingNewline ? '\n' : ''}`;
      const nextCode = `${before}${wrapped}${after}`;
      const rawUnshiftedCode = `${before}${pastedText}${after}`;

      setRawUnshiftedUndo(rawUnshiftedCode);
      setDraft(nextCode);
      commitDraft(
        nextCode,
        true,
        `Shifted duplicate by Offset(${smart.dx},${smart.dy},${smart.dz}) (+${smart.newVoxelCount} voxels)`,
      );

      const nextCursor = before.length + wrapped.length;
      window.setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = nextCursor;
          textareaRef.current.selectionEnd = nextCursor;
          textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
        }
      }, 10);
      return;
    }

    // Normal paste (brand new coordinates / fresh code): commit immediately on next tick
    setRawUnshiftedUndo(null);
    window.setTimeout(() => {
      if (textareaRef.current) {
        const pastedVal = textareaRef.current.value;
        setDraft(pastedVal);
        commitDraft(pastedVal, true);
      }
    }, 0);
  };

  const handleFormatDraft = () => {
    const formatted = formatOpenUICode(draft);
    setDraft(formatted);
    commitDraft(formatted, false);
    showNotice('Formatted commands onto separate lines');
  };

  const handleInsertSnippet = (snippet: string, label: string) => {
    const base = draft.trimEnd();
    const next = base ? `${base}\n${snippet}` : snippet;
    setDraft(next);
    commitDraft(next, false);
    showNotice(`Inserted ${label}`);
    window.setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
        textareaRef.current.focus();
      }
    }, 20);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(isEditing ? draft : code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = isEditing ? draft : code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadOpenUI = () => {
    const slug = (title || 'voxelforge').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([isEditing ? draft : code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.openui`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const lines = code.split(/\r?\n/);
  const totalVoxels = Math.max(1, stats.voxelCount);
  const hasUnsynced = isEditing && draft !== lastEmittedRef.current;

  return (
    <aside
      className="h-full w-full lg:w-[400px] xl:w-[430px] shrink-0 flex flex-col border-l"
      style={{
        backgroundColor: 'var(--vf-surface)',
        borderColor: 'var(--vf-border)',
      }}
    >
      {/* Panel Header */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-3 border-b"
        style={{ borderColor: 'var(--vf-border)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 shrink-0" style={{ color: 'var(--vf-accent)' }} />
            <h2
              className="text-sm font-semibold truncate font-display"
              style={{ color: 'var(--vf-text)' }}
            >
              {title}
            </h2>
          </div>
          <div
            className="text-[11px] font-mono-code tabular-nums mt-0.5 flex items-center gap-1.5"
            style={{ color: 'var(--vf-text-muted)' }}
          >
            <span>{stats.commandCount} cmds</span>
            <span aria-hidden="true">·</span>
            <span>{stats.dslTokens} tok</span>
            <span aria-hidden="true">vs</span>
            <span>{stats.jsonTokens.toLocaleString()} JSON</span>
          </div>
        </div>

        {/* Stream / Edit Toggle */}
        <div
          className="flex items-center p-0.5 rounded-lg border shrink-0"
          style={{
            backgroundColor: 'var(--vf-code-bg)',
            borderColor: 'var(--vf-border)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              if (isEditing && draft !== lastEmittedRef.current) {
                commitDraft(draft);
              }
              setEditMode(false);
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: !isEditing ? 'var(--vf-surface-elevated)' : 'transparent',
              color: !isEditing ? 'var(--vf-text)' : 'var(--vf-text-muted)',
            }}
          >
            <Eye className="w-3 h-3" />
            <span>Stream</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(code);
              lastEmittedRef.current = code;
              setEditMode(true);
            }}
            disabled={isStreaming}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
            style={{
              backgroundColor: isEditing ? 'var(--vf-surface-elevated)' : 'transparent',
              color: isEditing ? 'var(--vf-text)' : 'var(--vf-text-muted)',
            }}
          >
            <Pencil className="w-3 h-3" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {/* Export & Utility Mini Toolbar */}
      <div
        className="flex items-center gap-1.5 px-3 py-2 border-b overflow-x-auto"
        style={{
          borderColor: 'var(--vf-border)',
          backgroundColor: 'var(--vf-surface)',
        }}
      >
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--vf-surface-elevated)',
            borderColor: 'var(--vf-border)',
            color: 'var(--vf-text)',
          }}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5" style={{ color: 'var(--vf-accent)' }} />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadOpenUI}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--vf-surface-elevated)',
            borderColor: 'var(--vf-border)',
            color: 'var(--vf-text)',
          }}
        >
          <Download className="w-3.5 h-3.5" />
          <span>.openui</span>
        </button>

        <button
          type="button"
          onClick={onExportOBJ}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--vf-surface-elevated)',
            borderColor: 'var(--vf-border)',
            color: 'var(--vf-text)',
          }}
        >
          <FileBox className="w-3.5 h-3.5" />
          <span>Export .obj</span>
        </button>

        <button
          type="button"
          onClick={onSnapshotPNG}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--vf-surface-elevated)',
            borderColor: 'var(--vf-border)',
            color: 'var(--vf-text)',
          }}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>.png</span>
        </button>
      </div>

      {/* Live Syntax-Highlighted Stream OR Editable Hot-Reload Editor */}
      <div
        ref={codeScrollRef}
        className="flex-1 min-h-0 overflow-auto font-mono-code text-[12px] leading-[1.65]"
        style={{ backgroundColor: 'var(--vf-code-bg)' }}
      >
        {isEditing ? (
          <div className="h-full flex flex-col">
            <div
              className="px-3 py-1.5 text-[11px] border-b flex items-center justify-between gap-2 shrink-0"
              style={{
                borderColor: 'var(--vf-border)',
                color: 'var(--vf-text-muted)',
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                {diagnostics.length > 0 ? (
                  <>
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: 'var(--vf-accent)' }}
                    />
                    <span className="truncate" style={{ color: 'var(--vf-text)' }}>
                      L{diagnostics[0].line}: {diagnostics[0].message}
                    </span>
                  </>
                ) : runNotice ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span className="truncate" style={{ color: 'var(--vf-text)' }} title={runNotice}>
                      {runNotice}
                    </span>
                    {rawUnshiftedUndo && (
                      <button
                        type="button"
                        onClick={() => {
                          const raw = rawUnshiftedUndo;
                          setRawUnshiftedUndo(null);
                          setDraft(raw);
                          commitDraft(raw, true, 'Kept exact original coordinates');
                        }}
                        className="underline shrink-0 cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--vf-accent)' }}
                      >
                        Undo shift
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>Live hot-reload active</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleFormatDraft}
                  title="Split multiple commands onto separate clean lines"
                  className="flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--vf-surface-elevated)',
                    borderColor: 'var(--vf-border)',
                    color: 'var(--vf-text)',
                  }}
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Format</span>
                </button>
                <button
                  type="button"
                  onClick={() => commitDraft(draft, true)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer"
                  style={{
                    backgroundColor: hasUnsynced
                      ? 'var(--vf-accent)'
                      : 'var(--vf-surface-elevated)',
                    color: hasUnsynced ? 'var(--vf-accent-text)' : 'var(--vf-text)',
                  }}
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  <span>Run</span>
                </button>
              </div>
            </div>

            {/* Quick Insert Snippet Bar for Instant Code Editing */}
            <div
              className="px-3 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto shrink-0"
              style={{ borderColor: 'var(--vf-border)' }}
            >
              <span className="text-[10px] shrink-0" style={{ color: 'var(--vf-text-subtle)' }}>
                Insert:
              </span>
              {[
                {
                  label: '+ Offset(12,0,0)',
                  code: '\n# Shift pasted blocks to X + 12\nOffset(12, 0, 0)',
                },
                {
                  label: '+ Neon Pillar',
                  code: '\nCylinder(12, 0, 0, 1.2, 10, "#00F0FF", false)',
                },
                {
                  label: '+ Glass Cube',
                  code: '\nPalette(crystal, "#38BDF8", glass)\nBox(10, 0, 4, 13, 3, 7, crystal)',
                },
                {
                  label: '+ Gold Sphere',
                  code: '\nPalette(goldOrb, "#F59E0B", metal)\nSphere(0, 18, 0, 2.4, goldOrb)',
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleInsertSnippet(item.code, item.label)}
                  className="px-2 py-0.5 rounded border text-[10px] font-mono-code whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--vf-surface-elevated)',
                    borderColor: 'var(--vf-border)',
                    color: 'var(--vf-text-muted)',
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(e) => handleTextareaChange(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  commitDraft(draft, true);
                }
              }}
              spellCheck={false}
              className="flex-1 w-full resize-none bg-transparent p-3.5 focus:outline-none font-mono-code text-[12px] leading-[1.65]"
              style={{ color: 'var(--vf-text)' }}
              aria-label="Edit OpenUI Lang code"
            />
          </div>
        ) : (
          <div className="py-3">
            {lines.map((line, i) => (
              <div
                key={i}
                className="flex px-3 hover:bg-white/[0.03] transition-colors"
              >
                <span
                  className="w-8 shrink-0 select-none text-right pr-3 tabular-nums"
                  style={{ color: 'var(--vf-text-subtle)' }}
                >
                  {i + 1}
                </span>
                <span className="whitespace-pre">{renderHighlightedLine(line)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Material Breakdown Footer */}
      <div
        className="px-4 py-2.5 border-t"
        style={{
          borderColor: 'var(--vf-border)',
          backgroundColor: 'var(--vf-surface)',
        }}
      >
        <div className="flex h-1.5 w-full rounded-full overflow-hidden mb-2 bg-black/20">
          {MATERIAL_TYPES.map((m) => {
            const count = stats.materialBreakdown[m] || 0;
            if (count === 0) return null;
            return (
              <div
                key={m}
                style={{
                  width: `${(count / totalVoxels) * 100}%`,
                  backgroundColor: MAT_COLORS[m],
                }}
                title={`${m}: ${count} voxels`}
              />
            );
          })}
        </div>
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-code tabular-nums"
          style={{ color: 'var(--vf-text-muted)' }}
        >
          {MATERIAL_TYPES.map((m) => {
            const count = stats.materialBreakdown[m] || 0;
            return (
              <span key={m} className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-[2px]"
                  style={{ backgroundColor: MAT_COLORS[m], opacity: count > 0 ? 1 : 0.25 }}
                />
                <span className="capitalize">{m}</span>
                <span style={{ color: 'var(--vf-text-subtle)' }}>{count}</span>
              </span>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
