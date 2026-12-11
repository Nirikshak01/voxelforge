import { ApiSettings } from '../types';

export interface ProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  keyHint: string;
  requiresKey: boolean;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'openui-gateway',
    name: 'OpenUI Gateway',
    baseUrl: 'https://api.thesys.dev/v1',
    defaultModel: 'google/gemini-3.6-flash-free',
    suggestedModels: [
      'google/gemini-3.6-flash-free',
      'google/gemini-3.5-flash-free',
      'google/gemini-3.1-flash-lite-free',
      'google/gemini-3.1-pro-free',
      'openai/gpt-5',
      'anthropic/claude-sonnet-5',
    ],
    keyHint: 'Thesys / OpenUI Gateway API Key',
    requiresKey: true,
  },
  {
    id: 'google-ai-studio',
    name: 'Google AI Studio (Gemini)',
    baseUrl: '/api/gemini',
    defaultModel: 'gemini-4-hydrogen',
    suggestedModels: [
      'gemini-4-hydrogen',
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
    ],
    keyHint: 'Managed automatically on server',
    requiresKey: false,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'anthropic/claude-3.5-sonnet',
    suggestedModels: [
      'anthropic/claude-3.5-sonnet',
      'openai/gpt-4o-mini',
      'google/gemini-2.5-flash',
      'deepseek/deepseek-chat-v3-0324',
    ],
    keyHint: 'OpenRouter API Key (sk-or-...)',
    requiresKey: true,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    keyHint: 'OpenAI API Key (sk-...)',
    requiresKey: true,
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen-qwq-32b'],
    keyHint: 'Groq API Key (gsk_...)',
    requiresKey: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    keyHint: 'DeepSeek API Key (sk-...)',
    requiresKey: true,
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-sonnet-latest',
    suggestedModels: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest'],
    keyHint: 'Anthropic API Key (sk-ant-...)',
    requiresKey: true,
  },
  {
    id: 'together',
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    suggestedModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-Coder-32B-Instruct'],
    keyHint: 'Together API Key',
    requiresKey: true,
  },
  {
    id: 'mistral',
    name: 'Mistral',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'mistral-large-latest', 'codestral-latest'],
    keyHint: 'Mistral API Key',
    requiresKey: true,
  },
  {
    id: 'ollama',
    name: 'Local Ollama / Custom',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.1',
    suggestedModels: ['llama3.1', 'qwen2.5-coder:7b', 'mistral'],
    keyHint: 'Optional for local Ollama',
    requiresKey: false,
  },
];

// OpenUI Gateway free models. Its /v1/models endpoint only lists paid C1
// variants, so merge these into the picker when the user fetches models.
const THESYS_FREE_MODELS = [
  'google/gemini-3.6-flash-free',
  'google/gemini-3.5-flash-free',
  'google/gemini-3.1-flash-lite-free',
  'google/gemini-3.1-pro-free',
];

export const DEFAULT_API_SETTINGS: ApiSettings = {
  providerId: 'google-ai-studio',
  baseUrl: '/api/gemini',
  apiKey: '',
  model: 'gemini-4-hydrogen',
  temperature: 0.4,
};

export function isGeminiProvider(settings: ApiSettings): boolean {
  return (
    settings.providerId === 'google-ai-studio' ||
    settings.baseUrl.trim() === '/api/gemini' ||
    settings.baseUrl.toLowerCase().includes('generativelanguage.googleapis.com')
  );
}

export const VOXELFORGE_SYSTEM_PROMPT = `You are VOXELFORGE, an expert 3D Voxel Architect outputting EXCLUSIVELY valid OpenUI Lang 3D commands.
NEVER output prose, explanations, greetings, or markdown fences. Output ONLY raw OpenUI Lang lines (one command per line).

### EXACT OPENUI LANG 3D GRAMMAR
1. Scene("Title", "mood", true) — first line, sets scene title and floor grid.
2. Palette(id, "#RRGGBB", material) — define named swatches BEFORE using them.
   Valid materials (use at least 3-4 distinct materials per sculpture for rich visual contrast):
   - matte    : architectural clay, foliage, painted hulls, ceramics
   - emissive : self-lit glowing neon signs, headlights, windows, visors, lanterns, thrusters, cores
   - glass    : translucent crystal, windshields, water, ponds, canopies, windows
   - metal    : brushed steel, titanium, gold, chrome, rims, exhausts
   - wood     : warm timber, lacquer, bark, planks
   - stone    : slate, basalt, brick, rock, concrete, asphalt
3. Mirror(axis) — optional symmetry toggle: x, z, xz, or none. Use Mirror(x) for symmetric cars, mechs, ships, buildings, creatures, and switch to Mirror(none) for asymmetric details.
4. Geometry Primitives (all integer coordinates except radii):
   - Box(x1, y1, z1, x2, y2, z2, swatch) or Box(x1, y1, z1, x2, y2, z2, swatch, hollow)
   - Cylinder(cx, y1, cz, radius, height, swatch) or Cylinder(cx, y1, cz, radius, height, swatch, hollow)
   - Sphere(cx, cy, cz, radius, swatch)
   - Arch(cx, y, cz, width, height, axis, swatch)   [axis is x or z]
   - Line(x1, y1, z1, x2, y2, z2, swatch)           [3D Bresenham voxel line]
   - Voxel(x, y, z, swatch)                         [single block; use swatch "air" to carve]

### STRICT SPATIAL & QUALITY RULES
- Bounds: x in [-16, 16], y in [0, 28], z in [-16, 16].
- Grounding: ALWAYS build from y = 0 upward so wheels/base/feet/foundation rest solidly on the floor (y = 0) with nothing floating unintentionally.
- Richness: Write 35 to 65 compact OpenUI Lang lines that expand into 800-2,500+ detailed voxels.
- Layering: Build bottom-to-top (wheels/foundation -> primary chassis/mass -> cabin/secondary structures -> glowing emissive accents & glass details).
- Use # comments sparingly to organize sections if helpful, never prose outside # comments.`;

export function normalizeBaseUrl(url: string): string {
  let cleaned = url.trim().replace(/\/+$/, '');
  if (/^https:\/\/generativelanguage\.googleapis\.com\/v1(beta)?$/i.test(cleaned)) {
    cleaned = `${cleaned}/openai`;
  }
  return cleaned;
}

function isLocalHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'http:' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function buildDirectEndpoint(baseUrl: string, suffix: string): string {
  const clean = normalizeBaseUrl(baseUrl);
  if (clean.endsWith(suffix)) return clean;
  return `${clean}${suffix}`;
}

function buildDirectHeaders(settings: ApiSettings): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${settings.apiKey.trim()}`;
  }
  if (settings.baseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'VOXELFORGE';
  }
  return headers;
}

/**
 * Sends a chat/completions request:
 * - All Gemini calls run exclusively on the server via `/api/gemini/generate` (@google/genai).
 * - External HTTPS providers stream through the same-origin `/api/proxy/chat` relay.
 * - Local Ollama HTTP endpoints connect directly from the browser.
 */
async function sendChatRequest(
  settings: ApiSettings,
  payload: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<Response> {
  if (isGeminiProvider(settings)) {
    return fetch('/api/gemini/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-voxelforge-client': '1',
      },
      signal,
      body: JSON.stringify({
        payload,
      }),
    });
  }

  const cleanBase = normalizeBaseUrl(settings.baseUrl);
  const useRelay = !isLocalHttpUrl(cleanBase);

  if (useRelay) {
    try {
      const relayRes = await fetch('/api/proxy/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-voxelforge-client': '1',
        },
        signal,
        body: JSON.stringify({
          baseUrl: cleanBase,
          apiKey: settings.apiKey.trim(),
          payload,
        }),
      });
      // If relay route exists (anything other than 404 from a static host), return it directly
      if (relayRes.status !== 404) {
        return relayRes;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      // Fall through to direct browser fetch if relay server is unavailable
    }
  }

  return fetch(buildDirectEndpoint(cleanBase, '/chat/completions'), {
    method: 'POST',
    headers: buildDirectHeaders(settings),
    signal,
    body: JSON.stringify(payload),
  });
}

function extractReadableError(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed);
    // Google OpenAI-compat sometimes returns [{ error: { message } }]
    const obj = Array.isArray(parsed) ? parsed[0] : parsed;
    const msg =
      obj?.error?.message ||
      obj?.message ||
      obj?.detail ||
      (typeof obj?.error === 'string' ? obj.error : '');
    if (msg) return String(msg).slice(0, 260);
  } catch {
    // Plain text error body
  }
  return trimmed.slice(0, 220).replace(/\s+/g, ' ');
}

function formatHttpError(status: number, body: string, baseUrl: string, model: string): string {
  const detail = extractReadableError(body);
  if (status === 401 || status === 403) {
    return `Authentication failed (${status}). Verify your API Key and permissions.${detail ? ` — ${detail}` : ''}`;
  }
  if (status === 404) {
    return `Endpoint or Model "${model}" not found (404) at ${baseUrl}.${detail ? ` — ${detail}` : ''}`;
  }
  // Thesys / OpenUI Gateway returns 429 for both rate limits and billing states.
  if (/insufficient_balance|needs credits|own provider key|byok/i.test(detail)) {
    return `No credits for "${model}". ${detail} Tip: pick a free model like google/gemini-3.6-flash-free.`;
  }
  if (status === 429) {
    return `Rate limit / quota exceeded (429).${detail ? ` — ${detail}` : ' Wait a moment or try another model.'}`;
  }
  if (status === 400) {
    if (/not supported|invalid model/i.test(detail)) {
      return `Model "${model}" is not supported by this provider. Pick another model.${detail ? ` — ${detail}` : ''}`;
    }
    return `Bad request (400) for model "${model}".${detail ? ` — ${detail}` : ''}`;
  }
  return `API error (${status}): ${detail || 'Unexpected server response.'}`;
}

function cleanGeneratedOpenUI(text: string): string {
  // Remove <think>...</think> reasoning blocks emitted by reasoning models
  let out = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  // If still inside an unclosed <think> block during streaming, hide reasoning text
  const openThink = out.search(/<think>/i);
  if (openThink !== -1) {
    out = out.slice(0, openThink);
  }
  // Remove markdown code fences
  out = out
    .replace(/^```[a-zA-Z0-9_-]*\r?\n/gm, '')
    .replace(/^```\s*$/gm, '');
  return out;
}

export interface StreamOptions {
  prompt: string;
  currentCode?: string;
  mode: 'generate' | 'morph';
  settings: ApiSettings;
  signal?: AbortSignal;
  onChunk: (fullTextSoFar: string) => void;
}

export async function streamVoxelGeneration(options: StreamOptions): Promise<string> {
  const { prompt, currentCode, mode, settings, signal, onChunk } = options;

  if (!isGeminiProvider(settings) && !settings.baseUrl.trim()) {
    throw new Error('API Base URL is empty. Configure your provider in Settings.');
  }
  if (!settings.model.trim()) {
    throw new Error('Model Name is empty. Enter a model ID in Settings.');
  }

  const userMessage =
    mode === 'morph' && currentCode?.trim()
      ? `Transform and evolve this existing OpenUI Lang 3D voxel sculpture according to the instruction below. Keep coordinates within x:[-16,16], y:[0,28], z:[-16,16] grounded at y=0, and output ONLY valid OpenUI Lang commands.\n\nInstruction: ${prompt}\n\nCurrent OpenUI Lang:\n${currentCode}`
      : `Forge a detailed, multi-material 3D voxel sculpture of: ${prompt}\nRemember: output ONLY valid OpenUI Lang commands, resting cleanly at y = 0, combining at least 3-4 material types (matte, metal, glass, emissive, wood, stone).`;

  const basePayload: Record<string, unknown> = {
    model: settings.model.trim(),
    stream: true,
    messages: [
      { role: 'system', content: VOXELFORGE_SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ],
  };

  // Some reasoning models (o1/o3/gpt-5) reject custom temperature; include temperature unless omitted on retry
  const payloadWithTemp = { ...basePayload, temperature: settings.temperature };
  let response = await sendChatRequest(settings, payloadWithTemp, signal);

  // Smart compatibility retry if provider rejects temperature or streaming
  if (response.status === 400) {
    const firstErr = await response.text().catch(() => '');
    if (/temperature/i.test(firstErr)) {
      response = await sendChatRequest(settings, basePayload, signal);
    } else if (/stream/i.test(firstErr)) {
      response = await sendChatRequest(settings, { ...basePayload, stream: false }, signal);
    } else {
      throw new Error(formatHttpError(400, firstErr, settings.baseUrl, settings.model));
    }
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(formatHttpError(response.status, errText, settings.baseUrl, settings.model));
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  // Handle non-streaming JSON responses gracefully
  if (contentType.includes('application/json')) {
    const data = await response.json();
    const content =
      data?.choices?.[0]?.message?.content ??
      data?.choices?.[0]?.text ??
      '';
    const cleaned = cleanGeneratedOpenUI(String(content)).trim();
    if (!cleaned) {
      throw new Error('Provider returned an empty response. Try another model or prompt.');
    }
    onChunk(cleaned);
    return cleaned;
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable from this endpoint.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let sseBuffer = '';
  let rawFallback = '';
  let accumulated = '';
  let lastEmittedLineCount = 0;
  let lastEmitTime = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const decoded = decoder.decode(value, { stream: true });
    rawFallback += decoded;
    sseBuffer += decoded;

    const events = sseBuffer.split(/\r?\n/);
    sseBuffer = events.pop() ?? '';

    let chunkAddedText = false;
    for (const rawLine of events) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const payloadStr = line.slice(5).trim();
      if (payloadStr === '[DONE]') continue;

      try {
        const parsed = JSON.parse(payloadStr);
        if (parsed?.error?.message) {
          throw new Error(String(parsed.error.message));
        }
        const delta =
          parsed?.choices?.[0]?.delta?.content ??
          parsed?.choices?.[0]?.message?.content ??
          parsed?.choices?.[0]?.text ??
          '';
        if (typeof delta === 'string' && delta.length > 0) {
          accumulated += delta;
          chunkAddedText = true;
        }
      } catch (err) {
        if (err instanceof Error && !(err instanceof SyntaxError)) {
          throw err;
        }
        // Ignore partial or keepalive chunks
      }
    }

    if (chunkAddedText) {
      const now = performance.now();
      const lineCount = accumulated.split('\n').length;
      if (lineCount > lastEmittedLineCount && now - lastEmitTime >= 32) {
        lastEmittedLineCount = lineCount;
        lastEmitTime = now;
        const cleaned = cleanGeneratedOpenUI(accumulated);
        if (cleaned.trim()) {
          onChunk(cleaned);
        }
      }
    }
  }

  // Fallback if provider sent raw JSON without application/json content-type
  if (!accumulated.trim() && rawFallback.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawFallback.trim());
      const content = parsed?.choices?.[0]?.message?.content || '';
      if (content) accumulated = String(content);
    } catch {
      // ignore
    }
  }

  const finalCode = cleanGeneratedOpenUI(accumulated).trim();
  if (!finalCode) {
    throw new Error(
      'Model stream completed with no OpenUI Lang output. Check your model name or try another prompt.',
    );
  }
  onChunk(finalCode);
  return finalCode;
}

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  latencyMs?: number;
}

export async function testApiConnection(settings: ApiSettings): Promise<ConnectionTestResult> {
  if (!isGeminiProvider(settings) && !settings.baseUrl.trim()) {
    return { ok: false, message: 'Please enter an API Base URL first.' };
  }
  if (!settings.model.trim()) {
    return { ok: false, message: 'Please enter a Model Name first.' };
  }

  const start = performance.now();

  try {
    if (isGeminiProvider(settings)) {
      const res = await fetch('/api/gemini/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-voxelforge-client': '1',
        },
        body: JSON.stringify({
          model: settings.model.trim(),
        }),
      });
      const latencyMs = Math.round(performance.now() - start);
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          latencyMs,
          message: formatHttpError(res.status, errText, '/api/gemini', settings.model),
        };
      }
      const data = await res.json().catch(() => ({}));
      const reply = String(data?.reply || 'OK').slice(0, 32);
      const activeModel = String(data?.model || settings.model);
      return {
        ok: true,
        latencyMs,
        message: `Connected to ${activeModel} on server in ${latencyMs}ms ("${reply}")`,
      };
    }

    // Do NOT cap max_tokens too low (thinking models consume reasoning tokens!)
    let res = await sendChatRequest(settings, {
      model: settings.model.trim(),
      stream: false,
      messages: [{ role: 'user', content: 'Reply with a single word: OK' }],
    });

    // Some providers require explicit max_tokens; retry with generous 128 if needed
    if (res.status === 400) {
      const firstBody = await res.text().catch(() => '');
      if (/max_tokens/i.test(firstBody)) {
        res = await sendChatRequest(settings, {
          model: settings.model.trim(),
          max_tokens: 128,
          stream: false,
          messages: [{ role: 'user', content: 'Reply with a single word: OK' }],
        });
      } else {
        const latencyMs = Math.round(performance.now() - start);
        return {
          ok: false,
          latencyMs,
          message: formatHttpError(400, firstBody, settings.baseUrl, settings.model),
        };
      }
    }

    const latencyMs = Math.round(performance.now() - start);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        latencyMs,
        message: formatHttpError(res.status, errText, settings.baseUrl, settings.model),
      };
    }

    const data = await res.json().catch(() => null);
    const reply =
      data?.choices?.[0]?.message?.content?.trim() ||
      data?.choices?.[0]?.text?.trim() ||
      'OK';

    return {
      ok: true,
      latencyMs,
      message: `Connected to ${settings.model} in ${latencyMs}ms ("${reply.slice(0, 32)}")`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/failed to fetch|networkerror|load failed/i.test(msg)) {
      return {
        ok: false,
        message: isLocalHttpUrl(settings.baseUrl)
          ? 'Could not reach local endpoint. Ensure Ollama/LM Studio is running and started with OLLAMA_ORIGINS="*".'
          : 'Network error reaching endpoint. Verify your API Base URL and internet connectivity.',
      };
    }
    return { ok: false, message: `Connection failed: ${msg}` };
  }
}

export async function fetchAvailableModels(
  settings: ApiSettings,
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  if (isGeminiProvider(settings)) {
    try {
      const res = await fetch('/api/gemini/models', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-voxelforge-client': '1',
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          models: [],
          error: formatHttpError(res.status, txt, '/api/gemini', settings.model),
        };
      }
      const json = await res.json();
      const rawList: Array<{ id?: string }> = Array.isArray(json?.data) ? json.data : [];
      return {
        ok: true,
        models: rawList.map((item) => String(item.id || '')).filter(Boolean),
      };
    } catch (err) {
      return {
        ok: false,
        models: [],
        error: err instanceof Error ? err.message : 'Failed to load Gemini models list.',
      };
    }
  }

  const cleanBase = normalizeBaseUrl(settings.baseUrl);
  if (!cleanBase) {
    return { ok: false, models: [], error: 'Enter an API Base URL first.' };
  }

  try {
    let res: Response;
    if (!isLocalHttpUrl(cleanBase)) {
      res = await fetch('/api/proxy/models', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-voxelforge-client': '1',
        },
        body: JSON.stringify({
          baseUrl: cleanBase,
          apiKey: settings.apiKey.trim(),
        }),
      });
      if (res.status === 404) {
        res = await fetch(buildDirectEndpoint(cleanBase, '/models'), {
          method: 'GET',
          headers: buildDirectHeaders(settings),
        });
      }
    } else {
      res = await fetch(buildDirectEndpoint(cleanBase, '/models'), {
        method: 'GET',
        headers: buildDirectHeaders(settings),
      });
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        ok: false,
        models: [],
        error: formatHttpError(res.status, txt, cleanBase, settings.model),
      };
    }

    const json = await res.json();
    const rawList: Array<{ id?: string; name?: string }> = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.models)
        ? json.models
        : [];
    const ids = rawList
      .map((item) => String(item.id || item.name || '').replace(/^models\//, ''))
      .filter(Boolean)
      .slice(0, 60);

    const models = cleanBase.includes('api.thesys.dev')
      ? [...THESYS_FREE_MODELS.filter((m) => !ids.includes(m)), ...ids]
      : ids;

    return { ok: true, models };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error: err instanceof Error ? err.message : 'Failed to load models list.',
    };
  }
}
