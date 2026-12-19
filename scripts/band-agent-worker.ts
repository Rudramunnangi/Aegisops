#!/usr/bin/env node
import 'dotenv/config';

const BAND_API_URL = 'https://app.band.ai/api/v1/agent';
const BAND_API_KEY = process.env.BAND_API_KEY;
const WORKBENCH_URL = process.env.WORKBENCH_URL || 'http://localhost:3000';

interface BandAgent {
  id: string;
  name: string;
  role: string;
  capabilities: string[];
}

interface BandMessage {
  id: string;
  agentId: string;
  type: 'command' | 'query' | 'notification';
  payload: Record<string, unknown>;
  timestamp: string;
}

const AGENTS: BandAgent[] = [
  {
    id: 'triage-lead',
    name: '@TriageLead',
    role: 'Incident Triage Lead',
    capabilities: ['alert_analysis', 'root_cause_hypothesis', 'runbook_recommendation', 'blocking_dangerous_commands'],
  },
  {
    id: 'memory-archivist',
    name: '@MemoryArchivist',
    role: 'Hindsight Memory Curator',
    capabilities: ['retain_experience', 'recall_historical', 'reflect_patterns', 'verify_postmortem'],
  },
  {
    id: 'runbook-guard',
    name: '@RunbookGuard',
    role: 'Runbook Execution Guardian',
    capabilities: ['execute_verified_runbook', 'monitor_rollback', 'validate_outcome', 'commit_verified_result'],
  },
];

async function registerAgents(): Promise<void> {
  if (!BAND_API_KEY) {
    console.log('[Band Worker] BAND_API_KEY not set. Running in local simulation mode.');
    return;
  }

  for (const agent of AGENTS) {
    try {
      const response = await fetch(`${BAND_API_URL}/register`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${BAND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(agent),
      });
      if (response.ok) {
        console.log(`[Band Worker] Registered ${agent.name} (${agent.id})`);
      } else {
        console.error(`[Band Worker] Failed to register ${agent.name}: ${response.statusText}`);
      }
    } catch (error) {
      console.error(`[Band Worker] Error registering ${agent.name}:`, error);
    }
  }
}

async function handleTriageLead(message: BandMessage): Promise<unknown> {
  const { service, severity, title, message: msg, logs, stackTrace } = message.payload as Record<string, unknown>;
  const response = await fetch(`${WORKBENCH_URL}/api/band-hook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentId: 'triage-lead',
      action: 'alert',
      payload: { service, severity, title, message: msg, logs, stackTrace },
      timestamp: message.timestamp,
    }),
  });
  return response.json();
}

async function handleMemoryArchivist(message: BandMessage): Promise<unknown> {
  const { action, ...payload } = message.payload as Record<string, unknown>;
  const response = await fetch(`${WORKBENCH_URL}/api/band-hook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentId: 'memory-archivist',
      action,
      payload,
      timestamp: message.timestamp,
    }),
  });
  return response.json();
}

async function handleRunbookGuard(message: BandMessage): Promise<unknown> {
  const { runbookId } = message.payload as { runbookId: string };
  const response = await fetch(`${WORKBENCH_URL}/api/band-hook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentId: 'runbook-guard',
      action: 'execute_runbook',
      payload: { runbookId },
      timestamp: message.timestamp,
    }),
  });
  return response.json();
}

async function processMessage(message: BandMessage): Promise<void> {
  console.log(`[Band Worker] Processing message for ${message.agentId}: ${message.type}`);

  let result: unknown;
  switch (message.agentId) {
    case 'triage-lead':
      result = await handleTriageLead(message);
      break;
    case 'memory-archivist':
      result = await handleMemoryArchivist(message);
      break;
    case 'runbook-guard':
      result = await handleRunbookGuard(message);
      break;
    default:
      console.warn(`[Band Worker] Unknown agent: ${message.agentId}`);
      return;
  }

  console.log(`[Band Worker] Result:`, JSON.stringify(result, null, 2));

  if (BAND_API_KEY) {
    try {
      await fetch(`${BAND_API_URL}/respond`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${BAND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messageId: message.id,
          agentId: message.agentId,
          result,
          timestamp: new Date().toISOString(),
        }),
      });
    } catch (error) {
      console.error('[Band Worker] Failed to send response to Band:', error);
    }
  }
}

async function pollMessages(): Promise<void> {
  if (!BAND_API_KEY) {
    console.log('[Band Worker] No BAND_API_KEY. Simulating message processing...');
    return;
  }

  while (true) {
    try {
      const response = await fetch(`${BAND_API_URL}/messages`, {
        headers: { 'Authorization': `Bearer ${BAND_API_KEY}` },
      });
      if (response.ok) {
        const messages: BandMessage[] = await response.json();
        for (const message of messages) {
          await processMessage(message);
        }
      }
    } catch (error) {
      console.error('[Band Worker] Poll error:', error);
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

async function main(): Promise<void> {
  console.log('[Band Worker] Starting AegisOps Band AI Worker');
  console.log('[Band Worker] Agents:', AGENTS.map((a) => a.name).join(', '));
  console.log('[Band Worker] Workbench URL:', WORKBENCH_URL);

  await registerAgents();

  if (BAND_API_KEY) {
    console.log('[Band Worker] Entering message poll loop...');
    await pollMessages();
  } else {
    console.log('[Band Worker] Local mode. Use the workbench UI to trigger actions.');
  }
}

main().catch(console.error);