export type RoleName = 'USER' | 'MODERATOR' | 'ADMIN';
export type ProblemCategory = 'LLD' | 'HLD';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type DiagramType = 'CLASS' | 'OBJECT' | 'SEQUENCE' | 'ACTIVITY' | 'STATE' | 'ARCHITECTURE';
export type CodeLanguage = 'typescript' | 'python' | 'java' | 'cpp';

export interface DiagramNodeData {
  label: string;
  subtitle?: string;
  componentType?: string;
  category?: string;
  icon?: string;
  color?: string;
  description?: string;
  config?: Record<string, string | number | boolean>;
  // UML class/object/sequence/activity/state fields
  umlKind?: 'class' | 'interface' | 'abstract' | 'enum' | 'object' | 'lifeline' | 'action' | 'decision' | 'start' | 'end' | 'state' | 'group';
  stereotype?: string;
  attributes?: string[];
  methods?: string[];
  constructors?: string[];
  notes?: string;
  groupLabel?: string;
  failed?: boolean;
  utilization?: number;
}

export interface DiagramNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: DiagramNodeData;
  width?: number;
  height?: number;
  parentId?: string;
  style?: Record<string, string | number>;
}

export interface DiagramEdgeData {
  protocol?: string;
  relation?: 'inheritance' | 'implementation' | 'composition' | 'aggregation' | 'association' | 'dependency' | 'message' | 'async' | 'sync' | 'return';
  sourceCardinality?: string;
  targetCardinality?: string;
  direction?: 'uni' | 'bi';
  label?: string;
  animated?: boolean;
  description?: string;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  type?: string;
  label?: string;
  animated?: boolean;
  data?: DiagramEdgeData;
}

export interface UserRecord {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  role: RoleName;
  isActive: boolean;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  title: string;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveAt?: string;
  completedLessons: string[];
  completedProblems: string[];
  completedPatterns?: string[];
  weakConcepts: string[];
  preferences: { theme: 'dark' | 'light'; editorLang: CodeLanguage };
  createdAt: string;
  updatedAt: string;
}

export interface ArchitectureComponentDef {
  id: string;
  type: string;
  category: 'CLIENTS' | 'NETWORK' | 'APPLICATION' | 'DATABASE' | 'MESSAGING' | 'STORAGE' | 'INFRASTRUCTURE';
  label: string;
  icon: string;
  color: string;
  description: string;
  defaultProps: Record<string, string | number | boolean>;
}

export interface TestCaseDef {
  id: string;
  name: string;
  description: string;
  expectedSymbols: string[];
  expectedPatterns?: string[];
  inputSummary: string;
  expectedOutput: string;
  points: number;
}

export interface ProblemRecord {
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
  apiDesign?: { method: string; path: string; description: string; payload?: string }[];
  dbSchema?: { table: string; columns: string[]; indexes: string[] }[];
  starterDiagram: { nodes: DiagramNode[]; edges: DiagramEdge[] };
  starterCode?: Record<CodeLanguage, string>;
  testCases?: TestCaseDef[];
  referenceSolution: {
    summary: string;
    diagram: { nodes: DiagramNode[]; edges: DiagramEdge[] };
    keyDecisions: string[];
    complexityNotes?: string;
  };
  bottlenecks: string[];
  scalingStrategy: string[];
  failureScenarios: { scenario: string; impact: string; mitigation: string }[];
  tradeoffs: { decision: string; pros: string; cons: string }[];
  evaluationRubric: { criterion: string; weight: number; description: string; keywords?: string[] }[];
  expectedComponentCategories?: string[];
  recommendedPatterns?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DesignPatternRecord {
  id: string;
  slug: string;
  name: string;
  category: 'Creational' | 'Structural' | 'Behavioral';
  difficulty: Difficulty;
  summary: string;
  problemSolved: string;
  realWorldEx: string;
  umlMermaid: string;
  umlDiagram: { nodes: DiagramNode[]; edges: DiagramEdge[] };
  codeSamples: Record<CodeLanguage, string>;
  whenToUse: string[];
  whenNotToUse: string[];
  practiceExercise: {
    title: string;
    prompt: string;
    hints: string[];
    expectedSymbols: string[];
  };
}

export interface LessonRecord {
  id: string;
  slug: string;
  title: string;
  orderIndex: number;
  contentMd: string;
  visualExample?: {
    title: string;
    caption: string;
    mermaid: string;
  };
  exercise?: {
    prompt: string;
    hint: string;
  };
  quiz?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  xpReward: number;
}

export interface LearningModuleRecord {
  id: string;
  slug: string;
  title: string;
  track: ProblemCategory;
  difficulty: Difficulty;
  estimatedMins: number;
  orderIndex: number;
  summary: string;
  miniProject?: { title: string; description: string; deliverables: string[] };
  lessons: LessonRecord[];
}

export interface TopicRecord {
  id: string;
  slug: string;
  name: string;
  track: ProblemCategory;
  orderIndex: number;
  description: string;
  modules: LearningModuleRecord[];
}

export interface DesignVersionRecord {
  id: string;
  version: number;
  label: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  viewport: { x: number; y: number; zoom: number };
  createdAt: string;
}

export interface UserDesignRecord {
  id: string;
  userId: string;
  problemId?: string | null;
  title: string;
  description?: string;
  diagramType: DiagramType;
  shareToken: string;
  isPublic: boolean;
  viewport: { x: number; y: number; zoom: number };
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  codeSnippets: Partial<Record<CodeLanguage, string>>;
  notes: string;
  versions: DesignVersionRecord[];
  createdAt: string;
  updatedAt: string;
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

export interface EvaluationBreakdownItem {
  criterion: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface EvaluationResultRecord {
  score: number;
  interviewReadiness: number;
  breakdown: EvaluationBreakdownItem[];
  strengths: string[];
  weaknesses: string[];
  missingComponents: string[];
  architecturalRisks: string[];
  suggestedImprovements: string[];
  warnings: ValidationIssue[];
  disclaimer: string;
}

export interface SubmissionRecord {
  id: string;
  userId: string;
  problemId: string;
  designId?: string | null;
  language?: CodeLanguage;
  code?: string;
  diagramData?: { nodes: DiagramNode[]; edges: DiagramEdge[] };
  rationale?: string;
  testResults?: {
    engine: string;
    passed: number;
    total: number;
    cases: { id: string; name: string; passed: boolean; message: string; expected: string; actual: string }[];
    diagnostics: string[];
  };
  evaluation: EvaluationResultRecord;
  createdAt: string;
}

export interface InterviewMessage {
  id: string;
  role: 'interviewer' | 'candidate' | 'system';
  stageIndex: number;
  stageName: string;
  content: string;
  feedbackHint?: string;
  timestamp: string;
}

export interface InterviewSessionRecord {
  id: string;
  userId: string;
  problemId: string;
  problemTitle: string;
  problemCategory: ProblemCategory;
  stageIndex: number;
  stageName: string;
  status: 'ACTIVE' | 'COMPLETED';
  provider: string;
  durationSecs: number;
  messages: InterviewMessage[];
  attachedNodes: DiagramNode[];
  attachedEdges: DiagramEdge[];
  stageScores: Record<number, number>;
  finalReport?: {
    overallScore: number;
    interviewReadiness: string;
    stageBreakdown: { stage: string; score: number; comment: string }[];
    strengths: string[];
    improvements: string[];
    summary: string;
  };
  score?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PracticeHistoryRecord {
  id: string;
  userId: string;
  problemId?: string | null;
  activityType: 'LLD_EVAL' | 'HLD_EVAL' | 'CODE_RUN' | 'INTERVIEW' | 'LESSON' | 'PATTERN' | 'DESIGN_SAVED' | 'SIMULATION';
  title: string;
  score?: number;
  xpEarned: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AchievementRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  xpBonus: number;
  criteriaType: string;
  threshold: number;
}

export interface UserAchievementRecord {
  id: string;
  userId: string;
  achievementId: string;
  unlockedAt: string;
}

export interface XPTransactionRecord {
  id: string;
  userId: string;
  amount: number;
  reason: string;
  source: string;
  createdAt: string;
}

export interface BookmarkRecord {
  id: string;
  userId: string;
  problemId: string;
  createdAt: string;
}

// ==================== AI INTERVIEW ROOM TYPES ====================
export type InterviewRoomType = 'LLD' | 'HLD' | 'MIXED';
export type InterviewDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type ExperienceLevel = 'BEGINNER' | 'STUDENT' | 'EXPERIENCED';
export type MistakeCategory = 'FACTUAL_ERROR' | 'ALTERNATIVE_VALID' | 'INCOMPLETE_EXPLANATION' | 'TRADEOFF_NEEDED';

export interface InterviewRoomMessage {
  id: string;
  role: 'interviewer' | 'candidate' | 'system';
  stageIndex: number;
  stageName: string;
  content: string;
  feedbackHint?: string;
  inputMode?: 'text' | 'voice';
  timestamp: string;
}

export interface InterviewMistakeRecord {
  id: string;
  sessionId: string;
  userId: string;
  category: MistakeCategory;
  severity: 'low' | 'medium' | 'high';
  topic: string;
  stageName: string;
  userSaid: string;
  whyIncorrect: string;
  correctConcept: string;
  simpleExplanation: string;
  recommendedExercise: string;
  labType: 'LLD' | 'HLD' | 'ROADMAP' | 'SIMULATOR';
  targetProblemSlug?: string;
  createdAt: string;
}

export interface InterviewRoomEvaluation {
  overallScore: number;
  dimensions: {
    requirementUnderstanding: number;
    technicalKnowledge: number;
    architectureQuality: number;
    problemSolving: number;
    communicationClarity: number;
    designDecisionQuality: number;
    scalabilityUnderstanding: number;
  };
  strengths: string[];
  weaknesses: string[];
  incorrectAssumptions: string[];
  questionsNeedingWork: { stage: string; note: string }[];
  conceptsToImprove: string[];
  summary: string;
  disclaimer: string;
}

export interface StudentSkillProfileRecord {
  id: string;
  userId: string;
  topic: string;
  category: 'LLD' | 'HLD';
  masteryScore: number; // 0..100
  mistakeCount: number;
  practiceCompletedCount: number;
  trend: 'improving' | 'steady' | 'needs_focus';
  lastAssessedAt: string;
}

export interface RecommendedPracticeRecord {
  id: string;
  userId: string;
  sessionId: string;
  topic: string;
  title: string;
  description: string;
  labType: 'LLD' | 'HLD' | 'ROADMAP' | 'SIMULATOR';
  targetRoute: string;
  targetProblemSlug?: string;
  status: 'PENDING' | 'COMPLETED';
  completedAt?: string;
  createdAt: string;
}

export interface InterviewProgressRecord {
  userId: string;
  totalInterviews: number;
  avgScore: number;
  bestScore: number;
  lastScore?: number;
  totalTokensUsed: number;
  practicesCompleted: number;
  updatedAt: string;
}

export interface InterviewRoomSessionRecord {
  id: string;
  userId: string;
  problemId: string;
  problemSlug: string;
  problemTitle: string;
  interviewType: InterviewRoomType;
  difficulty: InterviewDifficulty;
  experienceLevel: ExperienceLevel;
  plannedMins: number;
  stageIndex: number;
  stageName: string;
  stageList: string[];
  status: 'ACTIVE' | 'COMPLETED';
  provider: string;
  providerKind: 'openai' | 'gemini' | 'guided-fallback';
  durationSecs: number;
  tokensUsed: number;
  maxTurns: number;
  voiceConsent: boolean;
  voiceAccent?: string;
  voiceRate?: number;
  adaptedTopics: string[];
  attachedNodes?: DiagramNode[];
  attachedEdges?: DiagramEdge[];
  messages: InterviewRoomMessage[];
  stageScores: Record<number, number>;
  mistakes: InterviewMistakeRecord[];
  evaluation?: InterviewRoomEvaluation;
  recommendedPracticeIds: string[];
  createdAt: string;
  updatedAt: string;
}
