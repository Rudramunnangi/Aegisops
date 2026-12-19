import fs from 'node:fs';
import path from 'node:path';
import { HindsightClient, type RecallResponse, type ReflectResponse, type RetainResponse } from '@vectorize-io/hindsight-client';

export type HindsightMode = 'live-cloud' | 'live-self-hosted' | 'local-json-fallback';

export interface MemoryItem {
  id: string;
  type: 'world' | 'experience' | 'observation';
  text: string;
  context?: string;
  createdAt?: string;
  verified?: boolean;
  verifiedBy?: string;
  source?: 'hindsight' | 'local-fallback';
  metadata?: Record<string, string>;
}

export interface RecalledMemory extends MemoryItem {
  score?: number | null;
  scores?: Record<string, unknown> | null;
  matchReason: string;
  raw?: unknown;
}

export interface HindsightState {
  mode: HindsightMode;
  configuredMode: 'live' | 'local-fallback';
  bankId: string;
  apiUrlHost: string | null;
  reachable: boolean;
  memoryCount: number;
  memories: MemoryItem[];
  lastRetainAt?: string;
  lastRecallAt?: string;
  lastReflectAt?: string;
  lastError?: string | null;
  bankProfile?: { name?: string; mission?: string } | null;
}

interface LocalStore {
  memories: MemoryItem[];
  lastRetainAt?: string;
  lastRecallAt?: string;
  lastReflectAt?: string;
}

const DEFAULT_CLOUD_URL = 'https://api.hindsight.ai';
const DEFAULT_BANK = 'finvault-sre-incidents';
const MEMORY_FILE = path.join(process.cwd(), 'data', 'memory-store.json');

function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

export function getHindsightConfig() {
  const apiUrl = env('HINDSIGHT_API_URL') || DEFAULT_CLOUD_URL;
  const apiKey = env('HINDSIGHT_API_KEY');
  const bankId = env('HINDSIGHT_BANK_ID') || DEFAULT_BANK;
  const urlExplicit = Boolean(env('HINDSIGHT_API_URL'));
  const liveConfigured = Boolean(apiKey) || urlExplicit;
  const host = (() => { try { return new URL(apiUrl).host; } catch { return apiUrl; } })();
  const mode: HindsightMode = !liveConfigured
    ? 'local-json-fallback'
    : (host.includes('localhost') || host.startsWith('127.0.0.1') || host.startsWith('0.0.0.0') ? 'live-self-hosted' : 'live-cloud');
  return { apiUrl, apiKey, bankId, liveConfigured, mode, host };
}

function getClient(): HindsightClient {
  const { apiUrl, apiKey } = getHindsightConfig();
  return new HindsightClient({ baseUrl: apiUrl, ...(apiKey ? { apiKey } : {}) });
}

function emptyStore(): LocalStore { return { memories: [] }; }
function readStore(): LocalStore {
  try {
    const raw = fs.readFileSync(MEMORY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return { memories: Array.isArray(parsed.memories) ? parsed.memories : [], lastRetainAt: parsed.lastRetainAt, lastRecallAt: parsed.lastRecallAt, lastReflectAt: parsed.lastReflectAt };
  } catch { return emptyStore(); }
}
function writeStore(store: LocalStore): void {
  fs.mkdirSync(path.dirname(MEMORY_FILE), { recursive: true });
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(store, null, 2), 'utf8');
}
function nowIso() { return new Date().toISOString(); }
function uid(prefix: string) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function formatError(err: unknown): string {
  if (err instanceof Error) {
    const anyErr = err as Error & { cause?: { code?: string; message?: string }; status?: number; response?: { status?: number } };
    const parts = [err.message || 'Unknown error'];
    const causeCode = anyErr.cause?.code;
    const causeMsg = anyErr.cause?.message;
    if (causeCode || causeMsg) parts.push(`cause=${[causeCode, causeMsg].filter(Boolean).join(' ')}`);
    const status = anyErr.status ?? anyErr.response?.status;
    if (status) parts.push(`status=${status}`);
    return parts.join(' | ');
  }
  return String(err);
}

function ensureLocalSeed(store: LocalStore): LocalStore {
  if (store.memories.length > 0) return store;
  const seed: MemoryItem[] = [
    { id: uid('mem'), type: 'world', text: 'FinVault topology: CheckoutService, PaymentWorker, LedgerSync share redis-session-pool and pg-primary-cluster.', context: 'system-seed', createdAt: nowIso(), verified: true, verifiedBy: 'system', source: 'local-fallback' },
    { id: uid('mem'), type: 'experience', text: 'INC-2026-01 PaymentWorker: PostgreSQL advisory lock contention during UPI batch settlement. Fix: set lock_timeout + composite index. Failed: max_connections increase.', context: 'seed-incident', createdAt: '2026-01-15T03:42:00Z', verified: true, verifiedBy: 'sre-lead@finvault.in', source: 'local-fallback', metadata: { incidentId: 'INC-2026-01', category: 'lock-contention' } },
    { id: uid('mem'), type: 'experience', text: 'INC-2026-02 CheckoutService: webhook HMAC failures from NTP clock drift (347s). Fix: deploy chrony DaemonSet. Failed: disabling HMAC timestamp validation.', context: 'seed-incident', createdAt: '2026-02-28T14:15:00Z', verified: true, verifiedBy: 'platform-lead@finvault.in', source: 'local-fallback', metadata: { incidentId: 'INC-2026-02', category: 'clock-drift' } },
  ];
  const next = { ...store, memories: seed };
  writeStore(next);
  return next;
}

export function isLiveConfigured(): boolean { return getHindsightConfig().liveConfigured; }
export function isHindsightCloudMode(): boolean { return getHindsightConfig().mode === 'live-cloud'; }

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function ensureBank(client: HindsightClient, bankId: string) {
  try {
    await withTimeout(client.createBank(bankId, { name: 'FinVault SRE Incidents', mission: 'Store verified SRE incident resolutions, failed approaches, and dependency patterns for FinVault Payments.' }), 4000, 'Hindsight createBank');
  } catch {
    // bank may already exist or server unreachable; caller handles reachability
  }
}

export async function hindsightRetain(input: {
  content: string;
  context?: string;
  verifiedBy: string;
  metadata?: Record<string, string>;
  documentId?: string;
}): Promise<{ mode: HindsightMode; bankId: string; result?: RetainResponse; memory?: MemoryItem; error?: string }> {
  const cfg = getHindsightConfig();
  if (!cfg.liveConfigured) {
    const store = ensureLocalSeed(readStore());
    const memory: MemoryItem = { id: uid('mem'), type: 'experience', text: input.content, context: input.context, createdAt: nowIso(), verified: true, verifiedBy: input.verifiedBy, source: 'local-fallback', metadata: input.metadata };
    store.memories.push(memory);
    store.lastRetainAt = memory.createdAt;
    writeStore(store);
    return { mode: cfg.mode, bankId: cfg.bankId, memory };
  }

  const client = getClient();
  await ensureBank(client, cfg.bankId);
  const result = await withTimeout(client.retain(cfg.bankId, input.content, {
    context: input.context,
    metadata: { verifiedBy: input.verifiedBy, ...(input.metadata || {}) },
    documentId: input.documentId,
    async: false,
  }), 15000, 'Hindsight retain');
  return { mode: cfg.mode, bankId: cfg.bankId, result };
}

export async function hindsightRecall(input: {
  query: string;
  type?: 'world' | 'experience' | 'observation';
  limit?: number;
}): Promise<{ mode: HindsightMode; bankId: string; response?: RecallResponse; memories: RecalledMemory[]; error?: string }> {
  const cfg = getHindsightConfig();
  if (!cfg.liveConfigured) {
    const store = ensureLocalSeed(readStore());
    const q = input.query.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    let items = store.memories;
    if (input.type) items = items.filter((m) => m.type === input.type);
    const scored = items.map((m) => {
      const hay = `${m.text} ${m.context || ''} ${JSON.stringify(m.metadata || {})}`.toLowerCase();
      const hits = q.filter((w) => hay.includes(w)).length;
      const score = q.length ? hits / q.length : 0;
      return { ...m, score, matchReason: hits ? `Local fallback keyword overlap (${hits}/${Math.max(1, q.length)} terms)` : 'Local fallback (no keyword overlap)', raw: m } as RecalledMemory;
    }).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, input.limit || 10);
    store.lastRecallAt = nowIso();
    writeStore(store);
    return { mode: cfg.mode, bankId: cfg.bankId, memories: scored };
  }

  const client = getClient();
  await ensureBank(client, cfg.bankId);
  const response = await withTimeout(client.recall(cfg.bankId, input.query, {
    types: input.type ? [input.type] : undefined,
    maxTokens: 4096,
    budget: 'mid',
    trace: true,
  }), 15000, 'Hindsight recall');
  const memories: RecalledMemory[] = (response.results || []).slice(0, input.limit || 10).map((r) => {
    const scores = (r as unknown as { scores?: Record<string, unknown> }).scores;
    const finalScore = scores && typeof scores.final === 'number' ? scores.final : null;
    return {
      id: r.id,
      type: (r.type as MemoryItem['type']) || 'experience',
      text: r.text,
      context: r.context || undefined,
      createdAt: r.occurred_start || r.mentioned_at || undefined,
      verified: true,
      source: 'hindsight',
      metadata: r.metadata || undefined,
      score: finalScore,
      scores: scores ?? null,
      matchReason: 'Ranked by Hindsight recall (real API score)',
      raw: r,
    };
  });
  return { mode: cfg.mode, bankId: cfg.bankId, response, memories };
}

export async function hindsightReflect(input: {
  query: string;
  context?: string;
}): Promise<{ mode: HindsightMode; bankId: string; response?: ReflectResponse; text: string; error?: string }> {
  const cfg = getHindsightConfig();
  if (!cfg.liveConfigured) {
    const store = ensureLocalSeed(readStore());
    const experiences = store.memories.filter((m) => m.type === 'experience');
    const text = experiences.length >= 2
      ? `Local fallback reflection (not live Hindsight): ${experiences.length} verified experience memories found. Common pattern: recurring dependency incidents should be remediated by verified runbooks and blocked unsafe commands.`
      : 'Local fallback reflection: insufficient verified experiences for a strong pattern.';
    store.lastReflectAt = nowIso();
    writeStore(store);
    return { mode: cfg.mode, bankId: cfg.bankId, text };
  }

  const client = getClient();
  await ensureBank(client, cfg.bankId);
  const response = await withTimeout(client.reflect(cfg.bankId, input.query, {
    context: input.context,
    budget: 'mid',
  }), 20000, 'Hindsight reflect');
  return { mode: cfg.mode, bankId: cfg.bankId, response, text: response.text || '' };
}

export async function getHindsightState(): Promise<HindsightState> {
  const cfg = getHindsightConfig();
  if (!cfg.liveConfigured) {
    const store = ensureLocalSeed(readStore());
    return {
      mode: cfg.mode,
      configuredMode: 'local-fallback',
      bankId: cfg.bankId,
      apiUrlHost: cfg.host,
      reachable: true,
      memoryCount: store.memories.length,
      memories: store.memories.slice(-20).reverse(),
      lastRetainAt: store.lastRetainAt,
      lastRecallAt: store.lastRecallAt,
      lastReflectAt: store.lastReflectAt,
      lastError: null,
      bankProfile: { name: 'Local JSON fallback', mission: 'Local demo fallback (no live Hindsight configured)' },
    };
  }

  const client = getClient();
  try {
    await ensureBank(client, cfg.bankId);
    // Use listMemories as the real connectivity probe. If it fails, surface the error.
    const memoriesList = await withTimeout(client.listMemories(cfg.bankId, { limit: 20, offset: 0 }), 5000, 'Hindsight listMemories');
    const profile = await withTimeout(client.getBankProfile(cfg.bankId), 4000, 'Hindsight getBankProfile').catch(() => null);
    const listObj = memoriesList as unknown as { items?: Array<Record<string, unknown>>; total?: number } | null;
    const items = Array.isArray(listObj?.items) ? listObj.items : [];
    const memories: MemoryItem[] = items.map((m) => ({
      id: String(m.id || uid('mem')),
      type: ((m.type as MemoryItem['type']) || 'experience'),
      text: String(m.text || m.content || ''),
      context: typeof m.context === 'string' ? m.context : undefined,
      createdAt: typeof m.created_at === 'string' ? m.created_at : (typeof m.createdAt === 'string' ? m.createdAt : undefined),
      verified: true,
      source: 'hindsight',
      metadata: (m.metadata && typeof m.metadata === 'object') ? (m.metadata as Record<string, string>) : undefined,
    }));
    const count = typeof listObj?.total === 'number' ? listObj.total : memories.length;
    return {
      mode: cfg.mode,
      configuredMode: 'live',
      bankId: cfg.bankId,
      apiUrlHost: cfg.host,
      reachable: true,
      memoryCount: count,
      memories,
      lastError: null,
      bankProfile: profile ? { name: (profile as { name?: string }).name, mission: (profile as { mission?: string }).mission } : null,
    };
  } catch (error) {
    return {
      mode: cfg.mode,
      configuredMode: 'live',
      bankId: cfg.bankId,
      apiUrlHost: cfg.host,
      reachable: false,
      memoryCount: 0,
      memories: [],
      lastError: formatError(error),
      bankProfile: null,
    };
  }
}

export async function getMemoryStatus() {
  const state = await withTimeout(getHindsightState(), 8000, 'Hindsight state').catch((e) => {
    const cfg = getHindsightConfig();
    return {
      mode: cfg.mode,
      configuredMode: 'live' as const,
      bankId: cfg.bankId,
      apiUrlHost: cfg.host,
      reachable: false,
      memoryCount: 0,
      memories: [] as MemoryItem[],
      lastError: formatError(e),
      bankProfile: null,
    } satisfies HindsightState;
  });
  return { ok: state.configuredMode === 'local-fallback' ? true : state.reachable, ...state };
}
