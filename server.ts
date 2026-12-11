import 'dotenv/config';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { GeminiChatMessage } from './src/server/geminiService.ts';
import {
  DEFAULT_GEMINI_MODEL,
  buildGeminiConfig,
  createServerGeminiClient,
  extractSystemAndContents,
  formatGeminiError,
  hasServerGeminiKey,
  normalizeGeminiModel,
} from './src/server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::' || lower === '0:0:0:0:0:0:0:1') return true;
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIPv4(mapped);
  }
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
  if (
    lower.startsWith('fe8') ||
    lower.startsWith('fe9') ||
    lower.startsWith('fea') ||
    lower.startsWith('feb')
  ) {
    return true;
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateOrReservedIPv4(ip);
  if (kind === 6) return isPrivateOrReservedIPv6(ip);
  return true;
}

function normalizeProviderBaseUrl(rawBaseUrl: string): string {
  let cleaned = rawBaseUrl.trim().replace(/\/+$/, '');
  // Auto-normalize Google Gemini native base URL to its OpenAI-compatible path
  if (/^https:\/\/generativelanguage\.googleapis\.com\/v1(beta)?$/i.test(cleaned)) {
    cleaned = `${cleaned}/openai`;
  }
  return cleaned;
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid API Base URL format.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(
      'Server relay only permits HTTPS endpoints. Local HTTP endpoints connect directly from your browser.',
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Internal or local hosts are blocked on the server relay.');
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('Private or loopback IP addresses are not permitted.');
    }
  } else {
    let records: Array<{ address: string }>;
    try {
      records = await dns.lookup(host, { all: true });
    } catch {
      throw new Error(`Unable to resolve host "${host}". Check your API Base URL.`);
    }
    if (!records.length || records.some((r) => isBlockedIp(r.address))) {
      throw new Error('Target host resolves to a restricted network address.');
    }
  }

  return parsed.toString();
}

async function resolveEndpointUrl(rawBaseUrl: string, suffix: string): Promise<string> {
  if (typeof rawBaseUrl !== 'string' || !rawBaseUrl.trim()) {
    throw new Error('Missing API Base URL.');
  }
  let cleaned = normalizeProviderBaseUrl(rawBaseUrl);
  if (suffix === '/models' && cleaned.endsWith('/chat/completions')) {
    cleaned = cleaned.slice(0, -'/chat/completions'.length);
  }
  const full = cleaned.endsWith(suffix) ? cleaned : `${cleaned}${suffix}`;
  return assertSafePublicHttpsUrl(full);
}

/**
 * Fetches an HTTPS URL with up to 2 validated redirects (SSRF-checked on every hop).
 */
async function safeFetch(
  initialUrl: string,
  init: RequestInit,
  maxRedirects = 2,
): Promise<Response> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl, { ...init, redirect: 'manual' });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return res;
      const nextUrl = new URL(loc, currentUrl).toString();
      currentUrl = await assertSafePublicHttpsUrl(nextUrl);
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects from API endpoint.');
}

function isAnthropicHost(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname.toLowerCase().endsWith('anthropic.com');
  } catch {
    return false;
  }
}

function isGeminiHost(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname.toLowerCase() === 'generativelanguage.googleapis.com';
  } catch {
    return false;
  }
}

async function handleGeminiGenerate(
  res: express.Response,
  payload: Record<string, unknown>,
  apiKeyOverride?: string,
) {
  const model = normalizeGeminiModel(payload.model);
  const rawMessages = Array.isArray(payload.messages)
    ? (payload.messages as GeminiChatMessage[])
    : [];
  const wantsStream = Boolean(payload.stream);

  const ai = createServerGeminiClient(apiKeyOverride);
  const { systemInstruction, contents } = extractSystemAndContents(rawMessages);
  const config = buildGeminiConfig(model, systemInstruction, payload.temperature);

  if (!wantsStream) {
    const response = await ai.models.generateContent({
      model,
      contents,
      ...(config ? { config } : {}),
    });
    const text = response.text ?? '';
    res.json({
      model,
      choices: [{ message: { role: 'assistant', content: text } }],
    });
    return;
  }

  let closed = false;
  res.on('close', () => {
    closed = true;
  });

  const stream = await ai.models.generateContentStream({
    model,
    contents,
    ...(config ? { config } : {}),
  });

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  for await (const chunk of stream) {
    if (closed || res.writableEnded) break;
    const deltaText = chunk.text ?? '';
    if (deltaText) {
      const ssePayload = JSON.stringify({
        choices: [{ delta: { content: deltaText } }],
      });
      res.write(`data: ${ssePayload}\n\n`);
    }
  }

  if (!res.writableEnded) {
    res.write('data: [DONE]\n\n');
    res.end();
  }
}

function buildUpstreamHeaders(
  apiKey?: string,
  baseUrl?: string,
  origin?: string,
  isStream?: boolean,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: isStream ? 'text/event-stream' : 'application/json',
  };

  const trimmedKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (typeof baseUrl === 'string' && isAnthropicHost(baseUrl)) {
    if (trimmedKey) headers['x-api-key'] = trimmedKey;
    headers['anthropic-version'] = '2023-06-01';
    return headers;
  }

  if (trimmedKey) {
    headers['Authorization'] = `Bearer ${trimmedKey}`;
  }
  if (typeof baseUrl === 'string' && baseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = origin || 'https://voxelforge.app';
    headers['X-Title'] = 'VOXELFORGE';
  }
  return headers;
}

/**
 * Converts an OpenAI-style chat payload to Anthropic /v1/messages format
 * and streams Anthropic SSE events back as OpenAI-compatible SSE chunks.
 */
async function handleAnthropicProxy(
  req: express.Request,
  res: express.Response,
  baseUrl: string,
  apiKey: string,
  payload: Record<string, unknown>,
  signal: AbortSignal,
) {
  const targetUrl = await resolveEndpointUrl(baseUrl, '/messages');
  const rawMessages = Array.isArray(payload.messages)
    ? (payload.messages as Array<{ role: string; content: string }>)
    : [];

  const systemParts: string[] = [];
  const anthropicMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const m of rawMessages) {
    if (m.role === 'system') {
      systemParts.push(String(m.content || ''));
    } else if (m.role === 'user' || m.role === 'assistant') {
      anthropicMessages.push({ role: m.role, content: String(m.content || '') });
    }
  }

  const wantsStream = Boolean(payload.stream);
  const anthropicBody: Record<string, unknown> = {
    model: String(payload.model || 'claude-3-5-sonnet-latest'),
    max_tokens: Number(payload.max_tokens || 4096),
    stream: wantsStream,
    messages: anthropicMessages.length
      ? anthropicMessages
      : [{ role: 'user', content: 'Hello' }],
  };
  if (systemParts.length > 0) {
    anthropicBody.system = systemParts.join('\n\n');
  }
  if (typeof payload.temperature === 'number') {
    anthropicBody.temperature = Math.min(1, Math.max(0, payload.temperature));
  }

  const upstream = await safeFetch(targetUrl, {
    method: 'POST',
    headers: buildUpstreamHeaders(apiKey, baseUrl, req.header('origin'), wantsStream),
    body: JSON.stringify(anthropicBody),
    signal,
  });

  if (!upstream.ok) {
    const errText = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', 'application/json');
    res.send(errText);
    return;
  }

  if (!wantsStream) {
    const data = (await upstream.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const text = (data.content || [])
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('');
    res.json({
      choices: [{ message: { role: 'assistant', content: text } }],
    });
    return;
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  if (!upstream.body) {
    res.write('data: [DONE]\n\n');
    res.end();
    return;
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const ev = JSON.parse(jsonStr);
          if (ev?.type === 'content_block_delta' && typeof ev?.delta?.text === 'string') {
            const openAiChunk = JSON.stringify({
              choices: [{ delta: { content: ev.delta.text } }],
            });
            res.write(`data: ${openAiChunk}\n\n`);
          }
        } catch {
          // ignore keepalive / non-json events
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  res.write('data: [DONE]\n\n');
  res.end();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/proxy/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: hasServerGeminiKey(),
      defaultGeminiModel: DEFAULT_GEMINI_MODEL,
    });
  });

  // Server-side Gemini status (never exposes key)
  app.get('/api/gemini/status', (_req, res) => {
    res.json({
      configured: hasServerGeminiKey(),
      defaultModel: DEFAULT_GEMINI_MODEL,
    });
  });

  // Dedicated server-side Gemini generation & SSE streaming endpoint (@google/genai)
  app.post('/api/gemini/generate', async (req, res) => {
    if (req.header('x-voxelforge-client') !== '1') {
      res.status(403).json({ error: { message: 'Missing required client header.' } });
      return;
    }

    const { payload, apiKey } = req.body || {};
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: { message: 'Missing generation payload.' } });
      return;
    }

    try {
      await handleGeminiGenerate(
        res,
        payload as Record<string, unknown>,
        typeof apiKey === 'string' ? apiKey : undefined,
      );
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: { message } });
      } else if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: { message } })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      }
    }
  });

  // Dedicated server-side Gemini connection test endpoint
  app.post('/api/gemini/test', async (req, res) => {
    if (req.header('x-voxelforge-client') !== '1') {
      res.status(403).json({ error: { message: 'Missing required client header.' } });
      return;
    }

    const { model, apiKey } = req.body || {};
    const targetModel = normalizeGeminiModel(model);
    try {
      const ai = createServerGeminiClient(typeof apiKey === 'string' ? apiKey : undefined);
      const response = await ai.models.generateContent({
        model: targetModel,
        contents: 'Reply with a single word: OK',
      });
      res.json({
        ok: true,
        model: targetModel,
        reply: (response.text || 'OK').trim().slice(0, 32),
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: { message } });
    }
  });

  // Dedicated server-side Gemini models list endpoint
  app.post('/api/gemini/models', async (req, res) => {
    if (req.header('x-voxelforge-client') !== '1') {
      res.status(403).json({ error: { message: 'Missing required client header.' } });
      return;
    }
    res.json({
      data: [
        { id: 'gemini-4-hydrogen' },
        { id: 'gemini-3.5-flash-lite' },
        { id: 'gemini-2.5-flash' },
        { id: 'gemini-2.5-pro' },
      ],
    });
  });

  // CORS-free streaming Chat Completions relay (OpenAI-compatible + Anthropic native + Server Gemini SDK)
  app.post('/api/proxy/chat', async (req, res) => {
    if (req.header('x-voxelforge-client') !== '1') {
      res.status(403).json({ error: { message: 'Missing required client header.' } });
      return;
    }

    const { baseUrl, apiKey, payload } = req.body || {};
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: { message: 'Missing chat completions payload.' } });
      return;
    }

    const controller = new AbortController();
    // IMPORTANT: listen to `res.on('close')` (NOT `req.on('close')`, which fires as soon as POST body finishes reading in Node 22!)
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    try {
      // Route all Gemini requests through the server-side @google/genai SDK
      if (typeof baseUrl === 'string' && isGeminiHost(baseUrl)) {
        try {
          await handleGeminiGenerate(
            res,
            payload as Record<string, unknown>,
            typeof apiKey === 'string' ? apiKey : undefined,
          );
        } catch (err) {
          const { status, message } = formatGeminiError(err);
          if (!res.headersSent) {
            res.status(status).json({ error: { message } });
          } else if (!res.writableEnded) {
            res.end();
          }
        }
        return;
      }

      const isAnthropic = typeof baseUrl === 'string' && isAnthropicHost(baseUrl);
      let targetUrl: string;
      try {
        targetUrl = await resolveEndpointUrl(
          baseUrl,
          isAnthropic ? '/messages' : '/chat/completions',
        );
      } catch (err) {
        res.status(400).json({
          error: { message: err instanceof Error ? err.message : 'Invalid Base URL.' },
        });
        return;
      }

      if (isAnthropic) {
        await handleAnthropicProxy(
          req,
          res,
          baseUrl,
          typeof apiKey === 'string' ? apiKey : '',
          payload as Record<string, unknown>,
          controller.signal,
        );
        return;
      }

      const wantsStream = Boolean((payload as Record<string, unknown>).stream);

      const upstream = await safeFetch(targetUrl, {
        method: 'POST',
        headers: buildUpstreamHeaders(apiKey, baseUrl, req.header('origin'), wantsStream),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const contentType = upstream.headers.get('content-type') || 'application/json';
      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');

      if (!upstream.body) {
        const text = await upstream.text();
        res.send(text);
        return;
      }

      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }

      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            res.write(Buffer.from(value));
          }
        }
      } finally {
        reader.releaseLock();
      }
      if (!res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        if (!res.writableEnded) res.end();
        return;
      }
      const message = err instanceof Error ? err.message : 'Upstream API connection failed.';
      if (!res.headersSent) {
        res.status(502).json({ error: { message: `Relay error: ${message}` } });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // CORS-free Models list relay (GET /models)
  app.post('/api/proxy/models', async (req, res) => {
    if (req.header('x-voxelforge-client') !== '1') {
      res.status(403).json({ error: { message: 'Missing required client header.' } });
      return;
    }

    const { baseUrl, apiKey } = req.body || {};
    if (typeof baseUrl === 'string' && isGeminiHost(baseUrl)) {
      res.json({
        data: [
          { id: 'gemini-4-hydrogen' },
          { id: 'gemini-3.5-flash-lite' },
          { id: 'gemini-2.5-flash' },
          { id: 'gemini-2.5-pro' },
        ],
      });
      return;
    }

    let targetUrl: string;
    try {
      targetUrl = await resolveEndpointUrl(baseUrl, '/models');
    } catch (err) {
      res.status(400).json({
        error: { message: err instanceof Error ? err.message : 'Invalid Base URL.' },
      });
      return;
    }

    try {
      const upstream = await safeFetch(targetUrl, {
        method: 'GET',
        headers: buildUpstreamHeaders(apiKey, baseUrl, req.header('origin'), false),
      });
      const text = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
      res.send(text);
    } catch (err) {
      res.status(502).json({
        error: { message: err instanceof Error ? err.message : 'Failed to fetch models.' },
      });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VOXELFORGE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VOXELFORGE server:', err);
  process.exit(1);
});
