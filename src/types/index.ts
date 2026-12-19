export interface Service {
  id: string;
  name: string;
  type: 'service' | 'dependency';
  status: 'healthy' | 'degraded' | 'critical' | 'unknown';
  position: { x: number; y: number };
  metrics?: {
    p99Latency: number;
    rps: number;
    errorRate: number;
  };
  dependencies: string[];
}

export interface ServiceConnection {
  source: string;
  target: string;
  type: 'sync' | 'async';
  status: 'healthy' | 'degraded' | 'critical';
}

export interface Incident {
  id: string;
  timestamp: string;
  service: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  title: string;
  description: string;
  rootCause?: string;
  failedApproaches?: FailedApproach[];
  verifiedRunbook?: VerifiedRunbook;
  status: 'active' | 'investigating' | 'resolved' | 'postmortem';
  mttrMinutes?: number;
  logs?: string;
  stackTrace?: string;
}

export interface FailedApproach {
  id: string;
  description: string;
  command: string;
  reason: string;
  incidentId: string;
}

export interface VerifiedRunbook {
  id: string;
  title: string;
  steps: RunbookStep[];
  incidentIds: string[];
  verifiedBy: string;
  verifiedAt: string;
}

export interface RunbookStep {
  order: number;
  command: string;
  description: string;
  expectedOutput: string;
  isBlocking: boolean;
}

export interface TriageResult {
  diagnosis: Diagnosis;
  blockedCommands: BlockedCommand[];
  suggestedRunbook: VerifiedRunbook | null;
  confidence: number;
  reasoning: string;
}

export interface Diagnosis {
  rootCause: string;
  affectedServices: string[];
  sharedDependencies: string[];
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  category: string;
}

export interface BlockedCommand {
  command: string;
  reason: string;
  previousIncidentId: string;
  severity: 'CRITICAL' | 'WARNING';
}

export interface Memory {
  id: string;
  type: 'world' | 'experience' | 'observation';
  world?: WorldMemory;
  experience?: ExperienceMemory;
  observation?: ObservationMemory;
  createdAt: string;
  updatedAt: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface WorldMemory {
  serviceTopology: Service[];
  connections: ServiceConnection[];
  sloThresholds: Record<string, number>;
}

export interface ExperienceMemory {
  incidentId: string;
  diagnosis: Diagnosis;
  failedApproaches: FailedApproach[];
  verifiedRunbook: VerifiedRunbook | null;
  tags: string[];
}

export interface ObservationMemory {
  pattern: string;
  evidenceCount: number;
  incidents: string[];
  synthesizedRule: string;
  confidence: number;
}

export interface TEMPRScores {
  semantic: number;
  keyword: number;
  graph: number;
  temporal: number;
  composite: number;
}

export interface RecalledMemory extends Memory {
  temprScores: TEMPRScores;
  matchReason: string;
}

export interface HindsightState {
  memories: Memory[];
  lastRetainAt?: string;
  lastRecallAt?: string;
  lastReflectAt?: string;
  operationLatency: {
    retain: number;
    recall: number;
    reflect: number;
  };
}

export interface BandAgent {
  id: string;
  name: string;
  role: 'TriageLead' | 'MemoryArchivist' | 'RunbookGuard';
  status: 'idle' | 'active' | 'processing';
  lastAction?: string;
}

export interface BandHookPayload {
  agentId: string;
  action: 'alert' | 'retain' | 'recall' | 'reflect' | 'execute_runbook';
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface RunbookExecution {
  runbookId: string;
  step: number;
  command: string;
  output: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  timestamp: string;
  latencyBefore?: number;
  latencyAfter?: number;
}

export interface Alert {
  id: string;
  timestamp: string;
  service: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  title: string;
  message: string;
  logs?: string;
  stackTrace?: string;
  source: 'demo' | 'custom' | 'band';
}