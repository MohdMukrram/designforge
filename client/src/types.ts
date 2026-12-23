export type RoleName = 'USER' | 'MODERATOR' | 'ADMIN';
export type ProblemCategory = 'LLD' | 'HLD';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type DiagramType = 'CLASS' | 'OBJECT' | 'SEQUENCE' | 'ACTIVITY' | 'STATE' | 'ARCHITECTURE';
export type CodeLanguage = 'typescript' | 'python' | 'java' | 'cpp';

export interface DiagramNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  componentType?: string;
  category?: string;
  icon?: string;
  color?: string;
  description?: string;
  config?: Record<string, string | number | boolean>;
  umlKind?: 'class' | 'interface' | 'abstract' | 'enum' | 'object' | 'lifeline' | 'action' | 'decision' | 'start' | 'end' | 'state' | 'group';
  stereotype?: string;
  attributes?: string[];
  methods?: string[];
  constructors?: string[];
  notes?: string;
  failed?: boolean;
  utilization?: number;
}

export interface DiagramEdgeData extends Record<string, unknown> {
  protocol?: string;
  relation?: 'inheritance' | 'implementation' | 'composition' | 'aggregation' | 'association' | 'dependency' | 'message' | 'async' | 'sync' | 'return';
  sourceCardinality?: string;
  targetCardinality?: string;
  direction?: 'uni' | 'bi';
  label?: string;
  animated?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: RoleName;
  isActive: boolean;
  displayName: string;
  title: string;
  bio?: string;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  totalActiveDays?: number;
  activeToday?: boolean;
  completedLessons: string[];
  completedProblems: string[];
  completedPatterns?: string[];
  weakConcepts: string[];
  preferences: { theme: 'dark' | 'light'; editorLang: CodeLanguage };
}

export interface ArchComponentDef {
  id: string;
  type: string;
  category: 'CLIENTS' | 'NETWORK' | 'APPLICATION' | 'DATABASE' | 'MESSAGING' | 'STORAGE' | 'INFRASTRUCTURE';
  label: string;
  icon: string;
  color: string;
  description: string;
  defaultProps: Record<string, string | number | boolean>;
}

export interface ProblemSummary {
  id: string;
  slug: string;
  title: string;
  category: ProblemCategory;
  difficulty: Difficulty;
  tags: string[];
  estimatedMins: number;
  xpReward: number;
  isDailyChallenge: boolean;
  statement: string;
  completed?: boolean;
  bookmarked?: boolean;
}

export interface ProblemDetail extends ProblemSummary {
  clarificationQs: string[];
  functionalReqs: string[];
  nonFunctionalReqs: string[];
  constraints: string[];
  entities: { name: string; responsibility: string; keyFields?: string[] }[];
  relationships: string[];
  capacityEstimation?: {
    dau: string;
    rps: string;
    writeRps: string;
    storagePerDay: string;
    bandwidth: string;
    assumptions: string[];
  };
  apiDesign?: { method: string; path: string; description: string }[];
  dbSchema?: { table: string; columns: string[]; indexes: string[] }[];
  starterDiagram: { nodes: any[]; edges: any[] };
  starterCode?: Record<CodeLanguage, string>;
  testCases?: { id: string; name: string; description: string; inputSummary: string; expectedOutput: string; points: number }[];
  referenceSolution: {
    summary: string;
    diagram: { nodes: any[]; edges: any[] };
    keyDecisions: string[];
    complexityNotes?: string;
    locked?: boolean;
  };
  bottlenecks: string[];
  scalingStrategy: string[];
  failureScenarios: { scenario: string; impact: string; mitigation: string }[];
  tradeoffs: { decision: string; pros: string; cons: string }[];
  evaluationRubric: { criterion: string; weight: number; description: string }[];
  recommendedPatterns?: string[];
  hasAttempted?: boolean;
}

export interface DesignPatternItem {
  id: string;
  slug: string;
  name: string;
  category: 'Creational' | 'Structural' | 'Behavioral';
  difficulty: Difficulty;
  summary: string;
  problemSolved: string;
  realWorldEx: string;
  umlMermaid: string;
  umlDiagram: { nodes: any[]; edges: any[] };
  codeSamples: Record<CodeLanguage, string>;
  whenToUse: string[];
  whenNotToUse: string[];
  practiceExercise: { title: string; prompt: string; hints: string[]; expectedSymbols: string[] };
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  rule: string;
  title: string;
  explanation: string;
  suggestion: string;
  nodeIds: string[];
}

export interface EvaluationResult {
  score: number;
  interviewReadiness: number;
  breakdown: { criterion: string; score: number; maxScore: number; feedback: string }[];
  strengths: string[];
  weaknesses: string[];
  missingComponents: string[];
  architecturalRisks: string[];
  suggestedImprovements: string[];
  warnings: ValidationIssue[];
  disclaimer: string;
}

export interface CodeRunResult {
  engine: string;
  status: 'passed' | 'partial' | 'failed';
  passed: number;
  total: number;
  executionNote: string;
  cases: { id: string; name: string; passed: boolean; message: string; expected: string; actual: string; points: number }[];
  diagnostics: string[];
  complexityHint: string;
  securityNotice: string;
}

export interface SimulationResult {
  scenario: string;
  metrics: {
    requestsPerSecond: number;
    dailyRequestVolume: number;
    readRps: number;
    writeRps: number;
    effectiveDbRps: number;
    dailyWriteStorageGb: number;
    bandwidthMbps: number;
    bandwidthUtilPct: number;
    serverUtilPct: number;
    recommendedServers: number;
    approxCacheGb: number;
    p50LatencyMs: number;
    p99LatencyMs: number;
    throughputRps: number;
    errorRatePct: number;
    cacheHitRatio: number;
    healthyServers: number;
  };
  bottlenecks: { area: string; severity: 'critical' | 'warning' | 'ok'; detail: string }[];
  scenarioAlerts: string[];
  timeSeries: { time: string; trafficRps: number; throughputRps: number; latencyMs: number; utilizationPct: number; cacheHitPct: number }[];
  storageGrowth: { month: string; storageGb: number; cacheGb: number }[];
  disclaimer: string;
}

export interface SavedDesign {
  id: string;
  userId: string;
  problemId?: string | null;
  title: string;
  description?: string;
  diagramType: DiagramType;
  shareToken: string;
  isPublic: boolean;
  viewport: { x: number; y: number; zoom: number };
  nodes: any[];
  edges: any[];
  codeSnippets: Partial<Record<CodeLanguage, string>>;
  notes: string;
  versions: { id: string; version: number; label: string; nodes: any[]; edges: any[]; viewport: { x: number; y: number; zoom: number }; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface TopicItem {
  id: string;
  slug: string;
  name: string;
  track: ProblemCategory;
  orderIndex: number;
  description: string;
  modules: {
    id: string;
    slug: string;
    title: string;
    difficulty: Difficulty;
    estimatedMins: number;
    summary: string;
    miniProject?: { title: string; description: string; deliverables: string[] };
    lessons: {
      id: string;
      slug: string;
      title: string;
      orderIndex: number;
      contentMd: string;
      visualExample?: { title: string; caption: string; mermaid: string };
      exercise?: { prompt: string; hint: string };
      quiz?: { question: string; options: string[]; correctIndex: number; explanation: string }[];
      xpReward: number;
    }[];
  }[];
}
