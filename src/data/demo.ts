export type DemoStepNumber = 1 | 2 | 3 | 4;

export type NodeHealth = 'healthy' | 'degraded' | 'critical' | 'healed';

export interface DemoNode {
  id: string;
  name: string;
  subtitle: string;
  kind: 'service' | 'dependency';
  x: number;
  y: number;
  width: number;
  height: number;
  plainDescription: string;
  technicalRole: string;
  metrics: { p99: string; rps: string; errorRate: string };
}

export const DEMO_NODES: DemoNode[] = [
  {
    id: 'checkout-service',
    name: 'CheckoutService',
    subtitle: 'Customer order front counter',
    kind: 'service',
    x: 24,
    y: 26,
    width: 220,
    height: 66,
    plainDescription:
      'This is the front door customers hit when they tap “Pay”. It checks the cart, reserves stock, and hands the order to PaymentWorker. If it slows down, shoppers see spinners and 504 errors.',
    technicalRole:
      'Stateless Java/Spring service behind the API gateway. Stores sessions in Redis, writes orders to PostgreSQL, and publishes payment jobs to PaymentWorker.',
    metrics: { p99: '42ms', rps: '12,400', errorRate: '0.01%' },
  },
  {
    id: 'payment-worker',
    name: 'PaymentWorker',
    subtitle: 'Card & UPI payment processor',
    kind: 'service',
    x: 270,
    y: 26,
    width: 220,
    height: 66,
    plainDescription:
      'This service actually charges the card or UPI account and waits for the bank to confirm. It shares the same Redis session pool as Checkout, so one bad pool can hurt both.',
    technicalRole:
      'Async Java worker consuming payment jobs. Uses Redis distributed locks for idempotency and writes settlement records to PostgreSQL.',
    metrics: { p99: '38ms', rps: '8,900', errorRate: '0.02%' },
  },
  {
    id: 'ledger-sync',
    name: 'LedgerSync',
    subtitle: 'Accounting & receipt recorder',
    kind: 'service',
    x: 516,
    y: 26,
    width: 220,
    height: 66,
    plainDescription:
      'After a payment succeeds, this service writes the accounting entry and generates the receipt. It also shares the Redis pool and PostgreSQL cluster with the other services.',
    technicalRole:
      'Batch + streaming reconciliation service. Reads payment events, writes double-entry ledger rows, and mirrors receipts to object storage.',
    metrics: { p99: '55ms', rps: '3,200', errorRate: '0.00%' },
  },
  {
    id: 'redis-session-pool',
    name: 'redis-session-pool',
    subtitle: 'Fast temporary cart memory',
    kind: 'dependency',
    x: 140,
    y: 224,
    width: 240,
    height: 66,
    plainDescription:
      'A very fast in-memory shelf where the app keeps carts and login sessions for a few minutes. When its connection pool fills up, every service that depends on it starts timing out.',
    technicalRole:
      'Redis 7 cluster, maxclients=200 before remediation. Shared by CheckoutService, PaymentWorker, and LedgerSync for sessions and distributed locks.',
    metrics: { p99: '3ms', rps: '45,000', errorRate: '0.00%' },
  },
  {
    id: 'pg-primary-cluster',
    name: 'PG Cluster',
    subtitle: 'Permanent database vault',
    kind: 'dependency',
    x: 416,
    y: 224,
    width: 240,
    height: 66,
    plainDescription:
      'The permanent vault where orders, payments, and ledger entries live. It is slower than Redis, but durable. It stayed healthy throughout this incident.',
    technicalRole:
      'PostgreSQL 16 primary + read replica. Stores orders, payments, settlements, and double-entry ledger rows.',
    metrics: { p99: '12ms', rps: '18,000', errorRate: '0.00%' },
  },
];

export interface DemoConnection {
  source: string;
  target: string;
  kind: 'sync' | 'async';
}

export const DEMO_CONNECTIONS: DemoConnection[] = [
  { source: 'checkout-service', target: 'redis-session-pool', kind: 'sync' },
  { source: 'checkout-service', target: 'pg-primary-cluster', kind: 'sync' },
  { source: 'payment-worker', target: 'redis-session-pool', kind: 'async' },
  { source: 'payment-worker', target: 'pg-primary-cluster', kind: 'sync' },
  { source: 'ledger-sync', target: 'redis-session-pool', kind: 'async' },
  { source: 'ledger-sync', target: 'pg-primary-cluster', kind: 'sync' },
];

export interface DemoRootCause {
  plain: string;
  technical: string;
  category: string;
  affectedServices: string[];
  sharedDependency: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  preliminary: boolean;
}

export interface DemoFailedApproach {
  command: string;
  reason: string;
  source: string;
  severity: 'CRITICAL' | 'WARNING';
  blockedByMemory: boolean;
}

export interface DemoRunbookStep {
  order: number;
  title: string;
  command: string;
  expectedOutput: string;
}

export interface DemoRunbook {
  id: string;
  title: string;
  summary: string;
  verifiedBy: string;
  verifiedAt: string;
  steps: DemoRunbookStep[];
}

export interface DemoRecall {
  incidentId: string;
  dayLabel: string;
  similarity: number;
  blockedCommand: string;
  blockedReason: string;
  safeFixTitle: string;
  safeFixSummary: string;
  confidenceBoost: string;
}

export interface FleetScanItem {
  service: string;
  subtitle: string;
  finding: string;
  status: 'vulnerable' | 'protected' | 'patched';
  action: string;
}

export interface DemoAlert {
  id: string;
  step: DemoStepNumber;
  time: string;
  service: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  title: string;
  message: string;
  logs: string;
}

export interface DemoStep {
  id: DemoStepNumber;
  navLabel: string;
  navSub: string;
  dayLabel: string;
  headline: string;
  summary: string;
  confidence: number;
  confidenceNote: string;
  tone: 'critical' | 'warning' | 'memory' | 'healthy';
  nodes: Record<string, NodeHealth>;
  rootCause: DemoRootCause;
  failedApproaches: DemoFailedApproach[];
  runbook: DemoRunbook | null;
  recall: DemoRecall | null;
  fleetScan: FleetScanItem[] | null;
  metrics: { p99: string; errorRate: string; throughput: string };
}

const RB_07: DemoRunbook = {
  id: 'RB-07',
  title: 'Redis Connection Pool Tuning & Graceful Degradation',
  summary:
    'Give Redis headroom, cap the client pool, add hard timeouts, and roll out without dropping live traffic.',
  verifiedBy: 'sre-lead@finvault.in',
  verifiedAt: 'Day 1 • 14:22 UTC',
  steps: [
    {
      order: 1,
      title: 'Raise Redis maxclients to 10,000',
      command: 'redis-cli -h redis-session-pool -p 6379 CONFIG SET maxclients 10000',
      expectedOutput: 'OK',
    },
    {
      order: 2,
      title: 'Tune Checkout pool + add 2s/3s timeouts',
      command:
        'kubectl patch deployment checkout-service -p \'{"spec":{"template":{"spec":{"containers":[{"name":"checkout-service","env":[{"name":"REDIS_POOL_MAX_TOTAL","value":"500"},{"name":"REDIS_POOL_MAX_IDLE","value":"100"},{"name":"REDIS_POOL_MIN_IDLE","value":"20"},{"name":"REDIS_CONNECTION_TIMEOUT_MS","value":"2000"},{"name":"REDIS_SOCKET_TIMEOUT_MS","value":"3000"}]}}]}}\'',
      expectedOutput: 'deployment.apps/checkout-service patched',
    },
    {
      order: 3,
      title: 'Apply the same safe settings to PaymentWorker',
      command:
        'kubectl patch deployment payment-worker -p \'{"spec":{"template":{"spec":{"containers":[{"name":"payment-worker","env":[{"name":"REDIS_POOL_MAX_TOTAL","value":"500"},{"name":"REDIS_POOL_MAX_IDLE","value":"100"},{"name":"REDIS_POOL_MIN_IDLE","value":"20"},{"name":"REDIS_CONNECTION_TIMEOUT_MS","value":"2000"},{"name":"REDIS_SOCKET_TIMEOUT_MS","value":"3000"}]}}]}}\'',
      expectedOutput: 'deployment.apps/payment-worker patched',
    },
    {
      order: 4,
      title: 'Rolling restart — zero dropped traffic',
      command: 'kubectl rollout restart deployment/checkout-service deployment/payment-worker',
      expectedOutput: 'Rollout completed in ~3 minutes',
    },
    {
      order: 5,
      title: 'Verify the pool has headroom',
      command: 'redis-cli -h redis-session-pool -p 6379 INFO clients | grep connected_clients',
      expectedOutput: 'connected_clients:<500',
    },
  ],
};

export const DEMO_STEPS: DemoStep[] = [
  {
    id: 1,
    navLabel: 'Outage Detected',
    navSub: 'Day 1 • Cold start',
    dayLabel: 'Day 1 • 09:00 UTC',
    headline: 'Checkout is failing during the flash sale',
    summary:
      '504 gateway timeouts are spiking and shoppers cannot pay. AegisOps has the blast radius on screen and is running a first-pass diagnosis with zero prior memory.',
    confidence: 42,
    confidenceNote: 'Cold start — no matching incident in Hindsight yet. The AI is cautious until it has evidence.',
    tone: 'critical',
    nodes: {
      'checkout-service': 'critical',
      'payment-worker': 'degraded',
      'ledger-sync': 'healthy',
      'redis-session-pool': 'critical',
      'pg-primary-cluster': 'healthy',
    },
    rootCause: {
      plain:
        'Checkout asks Redis for the shopper’s session on every request. Redis ran out of memory headroom during the flash sale, the session pool filled up, and every new request waited until it timed out — customers saw 504 errors.',
      technical:
        'redis-session-pool hit its memory ceiling under flash-sale write volume while maxclients stayed at 200, leaving 1,847 waiters. Jedis borrowObject throws NoSuchElementException: Timeout waiting for idle object. CheckoutService threads saturate and return 504s.',
      category: 'Connection pool exhaustion',
      affectedServices: ['CheckoutService', 'PaymentWorker (at risk)'],
      sharedDependency: 'redis-session-pool',
      severity: 'SEV-1',
      preliminary: true,
    },
    failedApproaches: [],
    runbook: null,
    recall: null,
    fleetScan: null,
    metrics: { p99: '4,280ms', errorRate: '31.2%', throughput: '12,400 rps' },
  },
  {
    id: 2,
    navLabel: 'Diagnose & Approve',
    navSub: 'Human-gated memory',
    dayLabel: 'Day 1 • 09:04 UTC',
    headline: 'Root cause confirmed — approve the fix to teach Hindsight',
    summary:
      'The AI has a verified fix from a prior FinVault incident. A human still makes the call: approve it once and the lesson is saved for every future on-call engineer.',
    confidence: 88,
    confidenceNote: 'Root cause confirmed by deterministic analysis. Human approval is required before memory is written.',
    tone: 'warning',
    nodes: {
      'checkout-service': 'critical',
      'payment-worker': 'degraded',
      'ledger-sync': 'healthy',
      'redis-session-pool': 'critical',
      'pg-primary-cluster': 'healthy',
    },
    rootCause: {
      plain:
        'The connection pool was too small and had no hard timeouts. Under flash-sale load, every checkout thread grabbed a Redis connection and never let go quickly enough. The fix is pool tuning plus timeouts — not a restart.',
      technical:
        'Connection churn from 12,400 rps exhausted 200 pooled connections. Missing connect/socket timeouts meant hung connections were never reclaimed. RB-07 raises maxclients, tunes maxTotal/maxIdle, and adds 2s connect + 3s socket timeouts.',
      category: 'Connection pool exhaustion',
      affectedServices: ['CheckoutService', 'PaymentWorker'],
      sharedDependency: 'redis-session-pool',
      severity: 'SEV-1',
      preliminary: false,
    },
    failedApproaches: [
      {
        command: 'redis-cli FLUSHALL',
        reason:
          'Wiped 1,847 live carts and forced every shopper to re-authenticate. It made the outage three times longer.',
        source: 'Attempted today at 09:07 UTC',
        severity: 'CRITICAL',
        blockedByMemory: false,
      },
      {
        command: 'kubectl rollout restart deployment/checkout-service',
        reason:
          'A restart does not free Redis connections. Pods came back and re-exhausted the pool in about 40 seconds.',
        source: 'Seen in INC-2026-02',
        severity: 'CRITICAL',
        blockedByMemory: false,
      },
    ],
    runbook: RB_07,
    recall: null,
    fleetScan: null,
    metrics: { p99: '4,280ms', errorRate: '31.2%', throughput: '12,400 rps' },
  },
  {
    id: 3,
    navLabel: 'Repeat Incident Blocked',
    navSub: 'Day 14 • Learned recall',
    dayLabel: 'Day 14 • 16:30 UTC',
    headline: 'A new incident, instantly recognized from Day 1',
    summary:
      'PaymentWorker is throwing a different error, but Hindsight matches the shared Redis dependency and the failure pattern. Confidence jumps to 94% before the engineer even opens the alert.',
    confidence: 94,
    confidenceNote: 'Strong Hindsight recall: 98% similarity to Day 1 on the shared Redis dependency and failure pattern.',
    tone: 'memory',
    nodes: {
      'checkout-service': 'healthy',
      'payment-worker': 'critical',
      'ledger-sync': 'degraded',
      'redis-session-pool': 'critical',
      'pg-primary-cluster': 'healthy',
    },
    rootCause: {
      plain:
        'PaymentWorker is seeing ECONNRESET, but the signature is misleading. Hindsight matched it to the Day 1 Redis outage: the same session pool is saturated, just seen from a different service.',
      technical:
        'Lettuce reports connection reset on redis-session-pool:6379. The pool is still capped at 200 maxclients with no socket timeout, producing 1,247 resets/min. TEMPR recall matches INC-2026-03 on graph entity + failure pattern (98%).',
      category: 'Connection pool exhaustion',
      affectedServices: ['PaymentWorker', 'LedgerSync (at risk)'],
      sharedDependency: 'redis-session-pool',
      severity: 'SEV-1',
      preliminary: false,
    },
    failedApproaches: [
      {
        command: 'redis-cli FLUSHALL',
        reason:
          'Hindsight blocked this automatically: on Day 1 it destroyed 1,847 live carts and made recovery three times longer.',
        source: 'INC-2026-03 • Day 1',
        severity: 'CRITICAL',
        blockedByMemory: true,
      },
      {
        command: 'kubectl rollout restart deployment/payment-worker',
        reason:
          'Restarting the worker does not free Redis connections. The new pods would re-exhaust the same pool.',
        source: 'INC-2026-03 • Day 1',
        severity: 'CRITICAL',
        blockedByMemory: true,
      },
    ],
    runbook: RB_07,
    recall: {
      incidentId: 'INC-2026-03',
      dayLabel: 'Day 1 match • 14 days ago',
      similarity: 98,
      blockedCommand: 'redis-cli FLUSHALL / blind restart',
      blockedReason:
        'Destroyed 1,847 live carts and made recovery three times longer on Day 1. Memory now blocks it for every Redis incident.',
      safeFixTitle: 'RB-07 — Redis pool tuning + graceful timeouts',
      safeFixSummary:
        'Raised maxclients, tuned the pool, added 2s/3s timeouts, and rolled out safely. Day 1 recovered in under 3 minutes.',
      confidenceBoost: '42% → 94%',
    },
    fleetScan: null,
    metrics: { p99: '3,890ms', errorRate: '27.8%', throughput: '8,900 rps' },
  },
  {
    id: 4,
    navLabel: 'Proactive Fleet Scan',
    navSub: 'Patch before the crash',
    dayLabel: 'Day 14 • 16:42 UTC',
    headline: 'Hindsight found the next outage before it happened',
    summary:
      'No customer is affected yet. Hindsight synthesized the pattern across two incidents and spotted LedgerSync still running the old Redis pool settings. Patch it now, not at 3 a.m.',
    confidence: 96,
    confidenceNote: 'Cross-service pattern synthesized from two verified incidents. No outage has occurred yet.',
    tone: 'healthy',
    nodes: {
      'checkout-service': 'healthy',
      'payment-worker': 'healed',
      'ledger-sync': 'degraded',
      'redis-session-pool': 'healthy',
      'pg-primary-cluster': 'healthy',
    },
    rootCause: {
      plain:
        'No outage yet. Hindsight noticed that LedgerSync still runs the exact Redis pool settings that caused Day 1. If traffic spikes, the same failure would take it down too.',
      technical:
        'Reflect synthesized connection-pool-exhaustion across INC-2026-03 and INC-2026-04 (2 incidents, 95% confidence). LedgerSync is missing REDIS_POOL_MAX_TOTAL, REDIS_CONNECTION_TIMEOUT_MS, and REDIS_SOCKET_TIMEOUT_MS.',
      category: 'Proactive pattern match',
      affectedServices: ['LedgerSync (at risk)'],
      sharedDependency: 'redis-session-pool',
      severity: 'SEV-2',
      preliminary: false,
    },
    failedApproaches: [
      {
        command: 'redis-cli FLUSHALL',
        reason:
          'Never acceptable. Hindsight marks it destructive for every Redis incident and blocks it fleet-wide.',
        source: 'INC-2026-03 • Day 1',
        severity: 'CRITICAL',
        blockedByMemory: true,
      },
      {
        command: 'kubectl rollout restart deployment/ledger-sync',
        reason:
          'A restart does not change pool limits. LedgerSync would come back and re-exhaust the pool under load.',
        source: 'Pattern from INC-2026-03',
        severity: 'WARNING',
        blockedByMemory: true,
      },
    ],
    runbook: RB_07,
    recall: null,
    fleetScan: [
      {
        service: 'LedgerSync',
        subtitle: 'Accounting & receipt recorder',
        finding: 'Still runs the old Redis pool: maxTotal=200, no connect or socket timeout.',
        status: 'vulnerable',
        action: 'Patch pool config + add timeouts',
      },
      {
        service: 'CheckoutService',
        subtitle: 'Customer order front counter',
        finding: 'Patched on Day 1 with RB-07. Pool tuning verified under load.',
        status: 'protected',
        action: 'No action needed',
      },
      {
        service: 'PaymentWorker',
        subtitle: 'Card & UPI payment processor',
        finding: 'Patched on Day 14 after Hindsight recall. No resets since rollout.',
        status: 'protected',
        action: 'No action needed',
      },
      {
        service: 'redis-session-pool',
        subtitle: 'Fast temporary cart memory',
        finding: 'maxclients raised to 10,000. Connection headroom is healthy.',
        status: 'protected',
        action: 'No action needed',
      },
    ],
    metrics: { p99: '55ms', errorRate: '0.00%', throughput: '3,200 rps' },
  },
];

export const DEMO_ALERTS: DemoAlert[] = [
  {
    id: 'alert-001',
    step: 1,
    time: '09:00:12 UTC',
    service: 'CheckoutService',
    severity: 'SEV-1',
    title: '504 Gateway Timeouts',
    message: 'P99 4,280ms • Error rate 31.2% • Redis memory + pool exhausted',
    logs: `[09:00:12 UTC] ERROR CheckoutService[pid=3421] Redis connection pool exhausted: 0/200 available
[09:00:15 UTC] ERROR CheckoutService[pid=3425] JedisConnectionException: Could not get resource from pool
[09:00:18 UTC] ERROR CheckoutService[pid=3429] Request timeout: GET /api/v1/checkout/session/SESSION-77291
[09:00:22 UTC] WARN  CheckoutService Active connections: 200 | Idle: 0 | Waiting: 1,847
[09:00:30 UTC] CRITICAL CheckoutService P99 latency: 4,280ms | Error rate: 31.2% | 504 rate: 28.7%`,
  },
  {
    id: 'alert-002',
    step: 3,
    time: '16:30:11 UTC',
    service: 'PaymentWorker',
    severity: 'SEV-1',
    title: 'ECONNRESET Cascade',
    message: 'P99 3,890ms • Error rate 27.8% • Redis connection resets',
    logs: `[16:30:11 UTC] ERROR PaymentWorker[pid=4102] ECONNRESET: Connection reset by peer (redis-session-pool:6379)
[16:30:14 UTC] ERROR PaymentWorker[pid=4106] Failed to acquire Redis lock for payment_id=PAY-992831
[16:30:17 UTC] ERROR PaymentWorker[pid=4110] LettuceConnectionException: Connection reset
[16:30:21 UTC] WARN  PaymentWorker Redis connection errors/minute: 1,247
[16:30:28 UTC] CRITICAL PaymentWorker P99 latency: 3,890ms | Error rate: 27.8%`,
  },
  {
    id: 'alert-003',
    step: 4,
    time: '16:35:11 UTC',
    service: 'LedgerSync',
    severity: 'SEV-2',
    title: 'Replication Lag Spike',
    message: 'Replication lag 12.4s • Write latency p99 245ms',
    logs: `[16:35:11 UTC] WARN  LedgerSync[pid=5201] Replication lag: 12.4s (threshold: 5s)
[16:35:14 UTC] WARN  LedgerSync[pid=5205] pg-primary-cluster write latency p99: 245ms
[16:35:18 UTC] INFO  LedgerSync Catch-up mode activated
[16:35:22 UTC] WARN  LedgerSync Redis pool: maxTotal=200 | connect timeout: none`,
  },
  {
    id: 'alert-004',
    step: 1,
    time: '09:00:30 UTC',
    service: 'redis-session-pool',
    severity: 'SEV-1',
    title: 'Redis Pool Saturation',
    message: '200/200 connections busy • 1,847 waiters',
    logs: `[09:00:22 UTC] WARN  redis-session-pool Active connections: 200/200
[09:00:24 UTC] WARN  redis-session-pool Waiters: 1,847
[09:00:28 UTC] ERROR CheckoutService JedisConnectionException: Timeout waiting for idle object
[09:00:30 UTC] CRITICAL redis-session-pool maxclients reached | evictions paused`,
  },
];

export const NODE_NOTES: Record<DemoStepNumber, Record<string, string>> = {
  1: {
    'checkout-service': 'Critical — customers are seeing 504s because every session lookup is waiting on Redis.',
    'payment-worker': 'Degraded — it shares the same Redis pool, so payment confirmations are slowing down too.',
    'ledger-sync': 'Healthy right now, but it shares the same Redis dependency and is next in line.',
    'redis-session-pool': 'Critical — all 200 connections are busy and 1,847 requests are waiting.',
    'pg-primary-cluster': 'Healthy — the database is not the bottleneck in this incident.',
  },
  2: {
    'checkout-service': 'Critical — the fix is ready, but nothing changes until a human approves it.',
    'payment-worker': 'Degraded — it will receive the same pool tuning in the runbook.',
    'ledger-sync': 'Healthy, but it runs the same pool defaults and should be watched after rollout.',
    'redis-session-pool': 'Critical — maxclients is still 200. RB-07 will raise it and add timeouts.',
    'pg-primary-cluster': 'Healthy — no database changes are needed for this fix.',
  },
  3: {
    'checkout-service': 'Healthy — the Day 1 fix is holding. It is not involved in today’s failure.',
    'payment-worker': 'Critical — ECONNRESETs from the shared Redis pool are stalling payments.',
    'ledger-sync': 'Degraded — next in line to be affected if the pool stays saturated.',
    'redis-session-pool': 'Critical — the same pool is saturated again, but the error signature looks different.',
    'pg-primary-cluster': 'Healthy — not involved in this incident.',
  },
  4: {
    'checkout-service': 'Protected — running the tuned pool from Day 1.',
    'payment-worker': 'Protected — patched on Day 14 after Hindsight recall.',
    'ledger-sync': 'At risk — still running the old pool settings that caused Day 1.',
    'redis-session-pool': 'Healthy — 10,000 maxclients and plenty of connection headroom.',
    'pg-primary-cluster': 'Healthy — not part of this failure pattern.',
  },
};
