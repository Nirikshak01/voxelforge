import { GoogleGenAI } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

const GEMINI_4_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
]);

const DEPRECATED_MODELS = new Map<string, string>([
  ['gemini-1.5-flash', DEFAULT_GEMINI_MODEL],
  ['gemini-1.5-pro', DEFAULT_GEMINI_MODEL],
  ['gemini-pro', DEFAULT_GEMINI_MODEL],
  ['gemini-2.0-flash', DEFAULT_GEMINI_MODEL],
  ['gemini-2.0-pro', DEFAULT_GEMINI_MODEL],
  ['gemini-2.0-flash-thinking', DEFAULT_GEMINI_MODEL],
]);

export function hasServerGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

export function normalizeGeminiModel(rawModel?: unknown): string {
  const cleaned =
    typeof rawModel === 'string'
      ? rawModel
          .trim()
          .replace(/^models\//, '')
          .replace(/^google\//, '')
      : '';
  if (!cleaned) return DEFAULT_GEMINI_MODEL;
  const replacement = DEPRECATED_MODELS.get(cleaned.toLowerCase());
  if (replacement) return replacement;
  // Validate safe model identifier characters
  if (!/^[a-zA-Z0-9._-]{2,80}$/.test(cleaned)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return cleaned;
}

export function createServerGeminiClient(apiKeyOverride?: string): GoogleGenAI {
  const explicitKey = typeof apiKeyOverride === 'string' ? apiKeyOverride.trim() : '';
  const apiKey = explicitKey || process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new Error(
      'Gemini API key is not configured. Set GEMINI_API_KEY in the server environment.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'voxelforge',
      },
    },
  });
}

export interface GeminiChatMessage {
  role: string;
  content: string;
}

export function extractSystemAndContents(messages: GeminiChatMessage[]): {
  systemInstruction?: string;
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
} {
  const systemParts: string[] = [];
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const msg of messages) {
    const text = typeof msg?.content === 'string' ? msg.content : String(msg?.content ?? '');
    if (!text) continue;
    if (msg.role === 'system') {
      systemParts.push(text);
    } else if (msg.role === 'assistant' || msg.role === 'model') {
      contents.push({ role: 'model', parts: [{ text }] });
    } else {
      contents.push({ role: 'user', parts: [{ text }] });
    }
  }

  return {
    systemInstruction: systemParts.length > 0 ? systemParts.join('\n\n') : undefined,
    contents:
      contents.length > 0
        ? contents
        : [{ role: 'user', parts: [{ text: 'Hello' }] }],
  };
}

export function buildGeminiConfig(
  model: string,
  systemInstruction?: string,
  temperature?: unknown,
): Record<string, unknown> | undefined {
  const config: Record<string, unknown> = {};
  if (systemInstruction) {
    config.systemInstruction = systemInstruction;
  }
  // Do not pass deprecated sampling parameters to Gemini 4 series models
  const isGemini4 = GEMINI_4_MODELS.has(model.toLowerCase()) || model.toLowerCase().startsWith('gemini-4');
  if (!isGemini4 && typeof temperature === 'number' && Number.isFinite(temperature)) {
    config.temperature = Math.min(2, Math.max(0, temperature));
  }
  return Object.keys(config).length > 0 ? config : undefined;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini API error');
  let cleanMessage = raw;
  let parsedCode: number | undefined;

  // Unwrap up to 2 layers of nested JSON strings embedded in SDK errors
  for (let depth = 0; depth < 2; depth++) {
    const jsonStart = cleanMessage.indexOf('{');
    if (jsonStart === -1) break;
    try {
      const parsed = JSON.parse(cleanMessage.slice(jsonStart));
      if (typeof parsed?.error?.code === 'number') {
        parsedCode = parsed.error.code;
      }
      const nested = parsed?.error?.message || parsed?.message;
      if (typeof nested === 'string' && nested.trim()) {
        cleanMessage = nested.trim();
        continue;
      }
      break;
    } catch {
      break;
    }
  }

  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const statusFromErr =
    parsedCode ??
    (typeof (err as { status?: unknown })?.status === 'number'
      ? Number((err as { status: number }).status)
      : statusMatch
        ? Number(statusMatch[1])
        : 500);

  const normalizedStatus = statusFromErr >= 400 && statusFromErr < 600 ? statusFromErr : 500;

  if (
    normalizedStatus === 401 ||
    normalizedStatus === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED/i.test(raw)
  ) {
    return {
      status: normalizedStatus === 400 ? 400 : normalizedStatus === 401 ? 401 : 403,
      message: `${cleanMessage.slice(0, 200)} Check your API key in the Settings > Secrets panel.`,
    };
  }
  if (normalizedStatus === 429 || /RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      status: 429,
      message: `${cleanMessage.slice(0, 200)} Quota limit reached — you can select a billing-enabled API key in the Settings > Secrets panel.`,
    };
  }
  return {
    status: normalizedStatus,
    message: cleanMessage.slice(0, 260),
  };
}
