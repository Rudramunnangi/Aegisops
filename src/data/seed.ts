import type {
  Service,
  ServiceConnection,
  Incident,
  VerifiedRunbook,
  Alert,
} from '@/types';

export const services: Service[] = [
  {
    id: 'checkout-service',
    name: 'CheckoutService',
    type: 'service',
    status: 'healthy',
    position: { x: 180, y: 140 },
    metrics: { p99Latency: 42, rps: 12400, errorRate: 0.01 },
    dependencies: ['redis-session-pool', 'pg-primary-cluster'],
  },
  {
    id: 'payment-worker',
    name: 'PaymentWorker',
    type: 'service',
    status: 'healthy',
    position: { x: 180, y: 340 },
    metrics: { p99Latency: 38, rps: 8900, errorRate: 0.02 },
    dependencies: ['redis-session-pool', 'pg-primary-cluster'],
  },
  {
    id: 'ledger-sync',
    name: 'LedgerSync',
    type: 'service',
    status: 'healthy',
    position: { x: 180, y: 540 },
    metrics: { p99Latency: 55, rps: 3200, errorRate: 0.00 },
    dependencies: ['redis-session-pool', 'pg-primary-cluster'],
  },
  {
    id: 'redis-session-pool',
    name: 'redis-session-pool',
    type: 'dependency',
    status: 'healthy',
    position: { x: 520, y: 240 },
    metrics: { p99Latency: 3, rps: 45000, errorRate: 0.00 },
    dependencies: [],
  },
  {
    id: 'pg-primary-cluster',
    name: 'pg-primary-cluster',
    type: 'dependency',
    status: 'healthy',
    position: { x: 520, y: 440 },
    metrics: { p99Latency: 12, rps: 18000, errorRate: 0.00 },
    dependencies: [],
  },
];

export const connections: ServiceConnection[] = [
  { source: 'checkout-service', target: 'redis-session-pool', type: 'sync', status: 'healthy' },
  { source: 'checkout-service', target: 'pg-primary-cluster', type: 'sync', status: 'healthy' },
  { source: 'payment-worker', target: 'redis-session-pool', type: 'async', status: 'healthy' },
  { source: 'payment-worker', target: 'pg-primary-cluster', type: 'sync', status: 'healthy' },
  { source: 'ledger-sync', target: 'redis-session-pool', type: 'async', status: 'healthy' },
  { source: 'ledger-sync', target: 'pg-primary-cluster', type: 'sync', status: 'healthy' },
];

export const historicalIncidents: Incident[] = [
  {
    id: 'INC-2026-01',
    timestamp: '2026-01-15T03:42:00Z',
    service: 'PaymentWorker',
    severity: 'SEV-1',
    title: 'PostgreSQL Advisory Lock Contention During UPI Batch Settlement',
    description:
      'PaymentWorker processes stalled during peak UPI batch settlement window. Advisory locks on settlement_id rows caused cascade of blocked transactions. P99 latency spiked from 38ms to 12,400ms. Error rate climbed to 18.7%.',
    rootCause:
      'Advisory lock contention on settlement_id during concurrent batch processing. Missing composite index on (settlement_batch_id, status) caused full table scans while holding locks.',
    failedApproaches: [
      {
        id: 'FA-01',
        description: 'Raised max_connections from 200 to 500',
        command: 'ALTER SYSTEM SET max_connections = 500; SELECT pg_reload_conf();',
        reason: 'Increased connection pressure without addressing lock contention root cause. Worsened CPU contention.',
        incidentId: 'INC-2026-01',
      },
    ],
    verifiedRunbook: {
      id: 'RB-02',
      title: 'Advisory Lock Timeout + Composite Index Remediation',
      steps: [
        {
          order: 1,
          command: 'SET lock_timeout = 5000;',
          description: 'Set 5-second advisory lock timeout to prevent indefinite blocking',
          expectedOutput: 'SET',
          isBlocking: true,
        },
        {
          order: 2,
          command: 'CREATE INDEX CONCURRENTLY idx_settlement_batch_status ON settlements (settlement_batch_id, status) WHERE status IN (\'pending\', \'processing\');',
          description: 'Add partial composite index for batch settlement queries',
          expectedOutput: 'CREATE INDEX',
          isBlocking: true,
        },
        {
          order: 3,
          command: 'SELECT pg_sleep(2); SELECT * FROM pg_stat_progress_create_index WHERE relid = \'settlements\'::regclass;',
          description: 'Verify index build progress without blocking',
          expectedOutput: 'Index build phases',
          isBlocking: false,
        },
      ],
      incidentIds: ['INC-2026-01'],
      verifiedBy: 'sre-lead@finvault.in',
      verifiedAt: '2026-01-16T11:30:00Z',
    },
    status: 'resolved',
    mttrMinutes: 47,
    logs: `[2026-01-15 03:42:11] ERROR PaymentWorker[pid=2847] Settlement batch SB-20260115-003 blocked on advisory lock
[2026-01-15 03:42:15] ERROR PaymentWorker[pid=2851] Lock wait timeout exceeded for settlement_id=784921
[2026-01-15 03:42:18] ERROR PaymentWorker[pid=2855] Transaction rollback: could not obtain lock in 5000ms
[2026-01-15 03:42:22] WARN  PaymentWorker[pid=2847] Queue depth: 1,247 pending settlements
[2026-01-15 03:42:30] CRITICAL PaymentWorker P99 latency: 12,400ms | Error rate: 18.7%`,
    stackTrace: `java.lang.RuntimeException: Lock wait timeout exceeded
    at com.finvault.payment.SettlementProcessor.acquireAdvisoryLock(SettlementProcessor.java:142)
    at com.finvault.payment.SettlementProcessor.processBatch(SettlementProcessor.java:89)
    at com.finvault.payment.PaymentWorker.run(PaymentWorker.java:67)
    at java.base/java.lang.Thread.run(Thread.java:833)`,
  },
  {
    id: 'INC-2026-02',
    timestamp: '2026-02-28T14:15:00Z',
    service: 'CheckoutService',
    severity: 'SEV-2',
    title: 'Webhook HMAC Verification Failure Due to NTP Clock Drift',
    description:
      'Incoming payment gateway webhooks failing HMAC verification. Timestamp validation rejecting requests with "timestamp skew > 300s". Root cause: NTP drift on checkout pods exceeded 5 minutes.',
    rootCause:
      'Chrony not configured on EKS worker nodes. Container clocks drifted 347s from UTC. Payment gateway enforces strict timestamp window (±300s).',
    failedApproaches: [
      {
        id: 'FA-02',
        description: 'Disabled HMAC timestamp validation',
        command: 'kubectl set env deployment/checkout-service SKIP_HMAC_TIMESTAMP=true',
        reason: 'Security regression - opened replay attack vector. Reverted within 3 minutes.',
        incidentId: 'INC-2026-02',
      },
    ],
    verifiedRunbook: {
      id: 'RB-05',
      title: 'Chrony NTP Sync Remediation for EKS Workloads',
      steps: [
        {
          order: 1,
          command: 'kubectl apply -f https://raw.githubusercontent.com/finvault/infra/main/daemonsets/chrony-daemonset.yaml',
          description: 'Deploy chrony DaemonSet to all worker nodes',
          expectedOutput: 'daemonset.apps/chrony created',
          isBlocking: true,
        },
        {
          order: 2,
          command: 'kubectl rollout restart daemonset/chrony -n kube-system',
          description: 'Restart chrony to pick up new config',
          expectedOutput: 'daemonset.apps/chrony restarted',
          isBlocking: true,
        },
        {
          order: 3,
          command: 'kubectl exec -n kube-system $(kubectl get pods -n kube-system -l app=chrony -o jsonpath="{.items[0].metadata.name}") -- chronyc tracking',
          description: 'Verify NTP sync status across nodes',
          expectedOutput: 'Leap status: Normal | Stratum: 2 | Offset: <10ms',
          isBlocking: true,
        },
      ],
      incidentIds: ['INC-2026-02'],
      verifiedBy: 'platform-lead@finvault.in',
      verifiedAt: '2026-03-01T09:45:00Z',
    },
    status: 'resolved',
    mttrMinutes: 23,
    logs: `[2026-02-28 14:15:22] ERROR CheckoutService[pid=1923] Webhook HMAC verification failed: timestamp skew 347s
[2026-02-28 14:15:25] ERROR CheckoutService[pid=1927] Rejected webhook from gateway=phonepe | order_id=ORD-88291
[2026-02-28 14:15:28] ERROR CheckoutService[pid=1931] Rejected webhook from gateway=razorpay | order_id=ORD-88292
[2026-02-28 14:15:35] WARN  CheckoutService Queue depth: 892 pending webhooks
[2026-02-28 14:16:10] CRITICAL CheckoutService Webhook rejection rate: 94.2%`,
    stackTrace: `com.finvault.checkout.security.HmacVerificationException: Timestamp skew 347s exceeds maximum 300s
    at com.finvault.checkout.security.HmacValidator.validateTimestamp(HmacValidator.java:67)
    at com.finvault.checkout.webhook.WebhookController.handle(WebhookController.java:45)
    at org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerAdapter.handleInternal(RequestMappingHandlerAdapter.java:798)`,
  },
];

export const demoIncidents: Incident[] = [
  {
    id: 'INC-2026-03',
    timestamp: '2026-03-10T09:00:00Z',
    service: 'CheckoutService',
    severity: 'SEV-1',
    title: 'CheckoutService 504 Gateway Timeouts - Redis Connection Pool Exhaustion',
    description:
      'CheckoutService returning 504s during flash sale. Redis connection pool exhausted at 100% utilization. New connections queued indefinitely. P99 latency: 4,280ms. Error rate: 31.2%.',
    rootCause: '',
    failedApproaches: [],
    status: 'active',
    logs: `[2026-03-10 09:00:12] ERROR CheckoutService[pid=3421] Redis connection pool exhausted: 0/200 available
[2026-03-10 09:00:15] ERROR CheckoutService[pid=3425] JedisConnectionException: Could not get resource from pool
[2026-03-10 09:00:18] ERROR CheckoutService[pid=3429] Request timeout: GET /api/v1/checkout/session/SESSION-77291
[2026-03-10 09:00:22] WARN  CheckoutService Active connections: 200 | Idle: 0 | Waiting: 1,847
[2026-03-10 09:00:30] CRITICAL CheckoutService P99 latency: 4,280ms | Error rate: 31.2% | 504 rate: 28.7%`,
    stackTrace: `redis.clients.jedis.exceptions.JedisConnectionException: Could not get a resource from the pool
    at redis.clients.jedis.util.Pool.getResource(Pool.java:53)
    at com.finvault.checkout.session.RedisSessionStore.getSession(RedisSessionStore.java:89)
    at com.finvault.checkout.controller.CheckoutController.initiateCheckout(CheckoutController.java:134)
    at org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerAdapter.handleInternal(RequestMappingHandlerAdapter.java:798)
Caused by: java.util.NoSuchElementException: Timeout waiting for idle object
    at org.apache.commons.pool2.impl.GenericObjectPool.borrowObject(GenericObjectPool.java:459)`,
  },
  {
    id: 'INC-2026-04',
    timestamp: '2026-03-24T16:30:00Z',
    service: 'PaymentWorker',
    severity: 'SEV-1',
    title: 'PaymentWorker ECONNRESET Cascade - Redis Session Pool Saturation',
    description:
      'PaymentWorker throwing ECONNRESET errors under peak load. Redis-session-pool rejecting connections. Different error signature than INC-2026-03 but same underlying dependency. P99 latency: 3,890ms. Error rate: 27.8%.',
    rootCause: '',
    failedApproaches: [],
    status: 'active',
    logs: `[2026-03-24 16:30:11] ERROR PaymentWorker[pid=4102] ECONNRESET: Connection reset by peer (redis-session-pool:6379)
[2026-03-24 16:30:14] ERROR PaymentWorker[pid=4106] Failed to acquire Redis lock for payment_id=PAY-992831
[2026-03-24 16:30:17] ERROR PaymentWorker[pid=4110] LettuceConnectionException: Connection reset
[2026-03-24 16:30:21] WARN  PaymentWorker Redis connection errors/minute: 1,247
[2026-03-24 16:30:28] CRITICAL PaymentWorker P99 latency: 3,890ms | Error rate: 27.8%`,
    stackTrace: `io.lettuce.core.RedisConnectionException: Connection reset
    at io.lettuce.core.AbstractRedisClient$ConnectionFutureListener.operationComplete(AbstractRedisClient.java:412)
    at com.finvault.payment.lock.RedisDistributedLock.acquire(RedisDistributedLock.java:78)
    at com.finvault.payment.processor.PaymentProcessor.execute(PaymentProcessor.java:156)
    at com.finvault.payment.worker.PaymentWorker.process(PaymentWorker.java:92)
Caused by: java.io.IOException: Connection reset by peer
    at java.base/sun.nio.ch.SocketChannelImpl.read(SocketChannelImpl.java:512)`,
  },
];

export const verifiedRunbooks: VerifiedRunbook[] = [
  {
    id: 'RB-07',
    title: 'Redis Connection Pool Throttling & Graceful Degradation',
    steps: [
      {
        order: 1,
        command: 'redis-cli -h redis-session-pool -p 6379 CONFIG SET maxclients 10000',
        description: 'Increase Redis maxclients to handle connection burst',
        expectedOutput: 'OK',
        isBlocking: true,
      },
      {
        order: 2,
        command: 'kubectl patch deployment checkout-service -p \'{"spec":{"template":{"spec":{"containers":[{"name":"checkout-service","env":[{"name":"REDIS_POOL_MAX_TOTAL","value":"500"},{"name":"REDIS_POOL_MAX_IDLE","value":"100"},{"name":"REDIS_POOL_MIN_IDLE","value":"20"},{"name":"REDIS_CONNECTION_TIMEOUT_MS","value":"2000"},{"name":"REDIS_SOCKET_TIMEOUT_MS","value":"3000"}]}}]}}\'',
        description: 'Tune Jedis pool: increase maxTotal, add connection/socket timeouts',
        expectedOutput: 'deployment.apps/checkout-service patched',
        isBlocking: true,
      },
      {
        order: 3,
        command: 'kubectl patch deployment payment-worker -p \'{"spec":{"template":{"spec":{"containers":[{"name":"payment-worker","env":[{"name":"REDIS_POOL_MAX_TOTAL","value":"500"},{"name":"REDIS_POOL_MAX_IDLE","value":"100"},{"name":"REDIS_POOL_MIN_IDLE","value":"20"},{"name":"REDIS_CONNECTION_TIMEOUT_MS","value":"2000"},{"name":"REDIS_SOCKET_TIMEOUT_MS","value":"3000"}]}}]}}\'',
        description: 'Apply same pool tuning to PaymentWorker',
        expectedOutput: 'deployment.apps/payment-worker patched',
        isBlocking: true,
      },
      {
        order: 4,
        command: 'kubectl rollout restart deployment/checkout-service deployment/payment-worker',
        description: 'Rolling restart to apply new pool configuration',
        expectedOutput: 'Rollout completed in ~3 minutes',
        isBlocking: true,
      },
      {
        order: 5,
        command: 'redis-cli -h redis-session-pool -p 6379 INFO clients | grep connected_clients',
        description: 'Verify connected client count stabilized',
        expectedOutput: 'connected_clients:<500',
        isBlocking: false,
      },
    ],
    incidentIds: ['INC-2026-03'],
    verifiedBy: 'sre-lead@finvault.in',
    verifiedAt: '2026-03-10T14:22:00Z',
  },
];

export const demoAlerts: Alert[] = [
  {
    id: 'alert-001',
    timestamp: '2026-03-10T09:00:12Z',
    service: 'CheckoutService',
    severity: 'SEV-1',
    title: 'CheckoutService 504 Gateway Timeouts',
    message: 'P99 latency 4,280ms | Error rate 31.2% | Redis pool exhausted',
    source: 'demo',
    logs: demoIncidents[0].logs,
    stackTrace: demoIncidents[0].stackTrace,
  },
  {
    id: 'alert-002',
    timestamp: '2026-03-10T09:00:12Z',
    service: 'PaymentWorker',
    severity: 'SEV-1',
    title: 'PaymentWorker ECONNRESET Cascade',
    message: 'P99 latency 3,890ms | Error rate 27.8% | Redis connection resets',
    source: 'demo',
    logs: demoIncidents[1].logs,
    stackTrace: demoIncidents[1].stackTrace,
  },
  {
    id: 'alert-003',
    timestamp: '2026-03-10T09:00:12Z',
    service: 'LedgerSync',
    severity: 'SEV-2',
    title: 'LedgerSync Replication Lag Spike',
    message: 'Replication lag 12.4s | pg-primary-cluster write throughput degraded',
    source: 'demo',
    logs: `[2026-03-24 16:35:11] WARN LedgerSync[pid=5201] Replication lag: 12.4s (threshold: 5s)
[2026-03-24 16:35:14] WARN LedgerSync[pid=5205] pg-primary-cluster write latency p99: 245ms
[2026-03-24 16:35:18] INFO LedgerSync Catch-up mode activated`,
    stackTrace: `org.postgresql.util.PSQLException: Replication slot lag exceeds threshold
    at com.finvault.ledger.replication.ReplicationMonitor.checkLag(ReplicationMonitor.java:89)
    at com.finvault.ledger.sync.LedgerSyncService.sync(LedgerSyncService.java:145)`,
  },
  {
    id: 'alert-004',
    timestamp: '2026-03-10T09:00:12Z',
    service: 'redis-session-pool',
    severity: 'SEV-1',
    title: 'Redis Memory Fragmentation Alert',
    message: 'Memory fragmentation ratio: 1.84 | Used memory: 8.2GB/10GB | Eviction rate: 2,400 keys/sec',
    source: 'demo',
    logs: `[2026-03-24 16:40:01] WARN redis-session-pool Memory fragmentation: 1.84
[2026-03-24 16:40:05] WARN redis-session-pool Evicted keys/sec: 2,400
[2026-03-24 16:40:10] INFO redis-session-pool Active defrag running: yes`,
    stackTrace: `# Redis INFO memory
used_memory:8802345984
used_memory_rss:16198258688
mem_fragmentation_ratio:1.84
evicted_keys_per_sec:2400`,
  },
];

export const allIncidents = [...historicalIncidents, ...demoIncidents];