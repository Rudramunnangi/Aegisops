import OpenAI from 'openai';
import { z } from 'zod';
import type { TriageResult, Diagnosis, BlockedCommand, VerifiedRunbook, Alert } from '@/types';
import { allIncidents, verifiedRunbooks } from '@/data/seed';
import { hindsightRecall } from './hindsight';

const TriageResultSchema = z.object({
  diagnosis: z.object({
    rootCause: z.string(),
    affectedServices: z.array(z.string()),
    sharedDependencies: z.array(z.string()),
    severity: z.enum(['SEV-1', 'SEV-2', 'SEV-3']),
    category: z.string(),
  }),
  blockedCommands: z.array(
    z.object({
      command: z.string(),
      reason: z.string(),
      previousIncidentId: z.string(),
      severity: z.enum(['CRITICAL', 'WARNING']),
    })
  ),
  suggestedRunbook: z
    .object({
      id: z.string(),
      title: z.string(),
      steps: z.array(
        z.object({
          order: z.number(),
          command: z.string(),
          description: z.string(),
          expectedOutput: z.string(),
          isBlocking: z.boolean(),
        })
      ),
      incidentIds: z.array(z.string()),
      verifiedBy: z.string(),
      verifiedAt: z.string(),
    })
    .nullable(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});

function getNvidiaClient(): OpenAI | null {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({
    baseURL: 'https://integrate.api.nvidia.com/v1',
    apiKey,
  });
}

function extractEntities(text: string): string[] {
  const entities = [
    'checkoutservice', 'paymentworker', 'ledgersync',
    'redis-session-pool', 'redis', 'pg-primary-cluster', 'postgres',
    'connection pool', 'connection-pool', 'pool exhaustion',
    'econnreset', 'timeout', '504', 'latency', 'lock contention',
    'advisory lock', 'clock drift', 'ntp', 'chrony',
    'hmac', 'webhook', 'settlement', 'batch',
  ];
  const lower = text.toLowerCase();
  return entities.filter((e) => lower.includes(e));
}

function detectCategory(entities: string[], logs: string): string {
  if (entities.some((e) => ['redis', 'connection pool', 'pool exhaustion', 'econnreset'].includes(e))) return 'connection-pool-exhaustion';
  if (entities.some((e) => ['lock contention', 'advisory lock'].includes(e))) return 'lock-contention';
  if (entities.some((e) => ['clock drift', 'ntp', 'chrony', 'hmac'].includes(e))) return 'clock-drift';
  if (logs.includes('504') || logs.includes('timeout')) return 'timeout-cascade';
  return 'unknown';
}

function findMatchingIncidents(entities: string[], category: string): typeof allIncidents {
  return allIncidents.filter((inc) => {
    const incEntities = extractEntities(`${inc.logs || ''} ${inc.stackTrace || ''} ${inc.rootCause || ''}`);
    const sharedEntities = entities.filter((e) => incEntities.includes(e));
    const categoryMatch = inc.rootCause?.toLowerCase().includes(category) || false;
    return sharedEntities.length >= 2 || categoryMatch;
  });
}

function buildBlockedCommands(matchingIncidents: typeof allIncidents): BlockedCommand[] {
  const blocked: BlockedCommand[] = [];
  for (const inc of matchingIncidents) {
    for (const fa of inc.failedApproaches || []) {
      blocked.push({ command: fa.command, reason: fa.reason, previousIncidentId: inc.id, severity: 'CRITICAL' });
    }
  }
  return blocked;
}

function findVerifiedRunbook(category: string, entities: string[]): VerifiedRunbook | null {
  for (const rb of verifiedRunbooks) {
    const inc = allIncidents.find((i) => i.id === rb.incidentIds[0]);
    if (inc) {
      const incEntities = extractEntities(`${inc.logs || ''} ${inc.rootCause || ''}`);
      const shared = entities.filter((e) => incEntities.includes(e));
      if (shared.length >= 2 || inc.rootCause?.toLowerCase().includes(category)) return rb;
    }
  }
  return null;
}

function buildDiagnosis(alert: Alert, entities: string[], category: string, matchingIncidents: typeof allIncidents): Diagnosis {
  const affectedServices = [...new Set(matchingIncidents.map((i) => i.service))];
  if (!affectedServices.includes(alert.service)) affectedServices.push(alert.service);
  const sharedDependencies = [...new Set(matchingIncidents.flatMap((i) => i.rootCause?.includes('redis') ? ['redis-session-pool'] : i.rootCause?.includes('postgres') || i.rootCause?.includes('lock') ? ['pg-primary-cluster'] : []))];
  let rootCause = '';
  if (category === 'connection-pool-exhaustion') rootCause = 'Redis connection pool exhaustion due to unbounded connection acquisition under load. Missing connection timeouts and pool sizing caused cascade failure across services sharing redis-session-pool.';
  else if (category === 'lock-contention') rootCause = 'PostgreSQL advisory lock contention during concurrent batch processing. Missing composite index caused full table scans while holding locks.';
  else if (category === 'clock-drift') rootCause = 'NTP clock drift on worker nodes exceeding payment gateway timestamp validation window. Chrony not deployed on EKS fleet.';
  else rootCause = 'Unknown root cause. Requires manual investigation.';
  return { rootCause, affectedServices, sharedDependencies, severity: alert.severity, category };
}

export async function deterministicTriage(alert: Alert): Promise<TriageResult> {
  const entities = extractEntities(`${alert.logs || ''} ${alert.stackTrace || ''} ${alert.title} ${alert.message}`);
  const category = detectCategory(entities, alert.logs || '');
  const matchingIncidents = findMatchingIncidents(entities, category);
  const blockedCommands = buildBlockedCommands(matchingIncidents);
  const suggestedRunbook = findVerifiedRunbook(category, entities);
  const diagnosis = buildDiagnosis(alert, entities, category, matchingIncidents);

  // Use real Hindsight recall when available (live or local-fallback) for grounded context.
  let recalledSummary = '';
  let recallCount = 0;
  try {
    const recall = await hindsightRecall({ query: `${alert.title} ${alert.message} ${alert.logs || ''}`, limit: 5 });
    recallCount = recall.memories.length;
    if (recall.memories.length > 0) {
      recalledSummary = ` Hindsight recall (${recall.mode}, bank=${recall.bankId}) returned ${recall.memories.length} memory item(s): ${recall.memories.slice(0, 2).map((m) => m.text.slice(0, 90)).join(' | ')}.`;
    } else {
      recalledSummary = ` Hindsight recall (${recall.mode}) returned 0 matching memories.`;
    }
  } catch (e) {
    recalledSummary = ` Hindsight recall unavailable (${e instanceof Error ? e.message : 'error'}); using static seed fallback.`;
  }

  const hasPriorMemory = matchingIncidents.length > 0 || recallCount > 0;
  const confidence = hasPriorMemory ? 0.92 : 0.35;
  const reasoning = hasPriorMemory
    ? `Deterministic triage matched ${matchingIncidents.length} seed incident(s) for category ${category}. Entities: ${entities.join(', ')}.${recalledSummary}`
    : `COLD START: no matching seed incidents. Entities: ${entities.join(', ')}. Category inferred: ${category}.${recalledSummary}`;

  return { diagnosis, blockedCommands, suggestedRunbook, confidence, reasoning };
}

export async function llmTriage(alert: Alert): Promise<TriageResult> {
  const client = getNvidiaClient();
  if (!client) return deterministicTriage(alert);

  let context = 'No prior memories recalled.';
  try {
    const recall = await hindsightRecall({ query: `${alert.title} ${alert.message} ${alert.logs || ''} ${alert.stackTrace || ''}`, limit: 5 });
    if (recall.memories.length > 0) {
      context = recall.memories.map((m) => `- [${m.type}${m.score != null ? ` score=${m.score}` : ''}] ${m.text}`).join('\n');
    }
  } catch {
    // fall through with empty context
  }

  const prompt = `You are an SRE Incident Triage Engine for FinVault Payments. Analyze the incoming alert and provide a structured diagnosis.

ALERT:
- ID: ${alert.id}
- Service: ${alert.service}
- Severity: ${alert.severity}
- Title: ${alert.title}
- Message: ${alert.message}
- Logs: ${alert.logs || 'N/A'}
- Stack Trace: ${alert.stackTrace || 'N/A'}

HINDSIGHT CONTEXT (recalled memories):
${context}

OUTPUT FORMAT (strict JSON):
{
  "diagnosis": {"rootCause":"string","affectedServices":["string"],"sharedDependencies":["string"],"severity":"SEV-1|SEV-2|SEV-3","category":"string"},
  "blockedCommands":[{"command":"string","reason":"string","previousIncidentId":"string","severity":"CRITICAL|WARNING"}],
  "suggestedRunbook":{"id":"string","title":"string","steps":[{"order":1,"command":"string","description":"string","expectedOutput":"string","isBlocking":true}],"incidentIds":["string"],"verifiedBy":"string","verifiedAt":"string"} | null,
  "confidence":0.95,
  "reasoning":"string"
}`;

  try {
    const completion = await client.chat.completions.create({
      model: 'nvidia/nemotron-3-super-120b-a12b',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 1200,
      response_format: { type: 'json_object' },
    });
    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error('Empty response');
    const validated = TriageResultSchema.parse(JSON.parse(content));
    return validated as TriageResult;
  } catch (error) {
    console.warn('LLM triage failed, falling back to deterministic:', error);
    return deterministicTriage(alert);
  }
}

export async function triageAlert(alert: Alert): Promise<TriageResult> {
  const client = getNvidiaClient();
  if (client) return llmTriage(alert);
  return deterministicTriage(alert);
}
