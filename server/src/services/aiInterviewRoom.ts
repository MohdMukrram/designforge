import crypto from 'crypto';
import { config } from '../config.js';
import {
  ExperienceLevel,
  InterviewDifficulty,
  InterviewMistakeRecord,
  InterviewRoomEvaluation,
  InterviewRoomMessage,
  InterviewRoomSessionRecord,
  InterviewRoomType,
  MistakeCategory,
  ProblemRecord,
  RecommendedPracticeRecord,
  StudentSkillProfileRecord,
} from '../types.js';

export function getRoomStages(type: InterviewRoomType): string[] {
  if (type === 'LLD') {
    return [
      'Introduction',
      'Requirement Gathering',
      'Problem Understanding',
      'Class & UML Design',
      'Object Relationships & APIs',
      'SOLID & Extensibility',
      'Edge Cases & Concurrency',
      'Follow-up Questions',
      'Final Review',
    ];
  }
  return [
    'Introduction',
    'Requirement Gathering',
    'Problem Understanding',
    'Architecture Design',
    'Database and API Design',
    'Scalability and Design Decisions',
    'Failure Scenarios',
    'Follow-up Questions',
    'Final Review',
  ];
}

export function getProviderCapability() {
  if (config.openaiApiKey) {
    return { kind: 'openai' as const, label: `OpenAI (${config.openaiModel})`, isExternalLlm: true, voiceNote: 'Browser Web Speech STT/TTS enabled (no API key exposed in frontend).' };
  }
  if (config.geminiApiKey) {
    return { kind: 'gemini' as const, label: 'Google Gemini (gemini-2.0-flash)', isExternalLlm: true, voiceNote: 'Browser Web Speech STT/TTS enabled (no API key exposed in frontend).' };
  }
  return {
    kind: 'guided-fallback' as const,
    label: 'Guided System-Design Mode (Local Fallback)',
    isExternalLlm: false,
    voiceNote: 'Voice uses free browser Web Speech API (STT/TTS) with text fallback. Set OPENAI_API_KEY or GEMINI_API_KEY in server .env to enable live LLM follow-ups.',
  };
}

function makeRoomMsg(
  role: 'interviewer' | 'candidate' | 'system',
  stageIndex: number,
  stageName: string,
  content: string,
  feedbackHint?: string,
  inputMode: 'text' | 'voice' = 'text'
): InterviewRoomMessage {
  return {
    id: crypto.randomUUID(),
    role,
    stageIndex,
    stageName,
    content,
    feedbackHint,
    inputMode,
    timestamp: new Date().toISOString(),
  };
}

export function buildRoomOpeningMessage(
  problem: ProblemRecord,
  type: InterviewRoomType,
  difficulty: InterviewDifficulty,
  experienceLevel: ExperienceLevel,
  adaptedTopics: string[],
  practicedTopics: string[]
): InterviewRoomMessage {
  const stages = getRoomStages(type);
  const adaptedNote =
    practicedTopics.length > 0
      ? ` I also noticed you practiced **${practicedTopics.slice(0, 2).join(', ')}** recently — I'll include a deeper follow-up on that later to verify your progress.`
      : adaptedTopics.length > 0
      ? ` We'll pay extra attention to **${adaptedTopics.slice(0, 2).join(', ')}** since those came up as focus areas before.`
      : '';

  const intro =
    `Hi! Welcome to your ${difficulty.toLowerCase()} **${type}** mock interview (${experienceLevel.toLowerCase()} level). Today we're tackling **${problem.title}**.\n\n` +
    `${problem.statement}\n\n` +
    `Before we jump into diagrams or code, give me a brief intro on how you'd approach this problem and ask your top 2–3 clarifying questions.${adaptedNote}`;

  return makeRoomMsg(
    'interviewer',
    0,
    stages[0],
    intro,
    'Start by scoping core users, key features, scale/concurrency expectations, and out-of-scope assumptions.'
  );
}

interface MistakeRule {
  id: string;
  appliesTo: InterviewRoomType[];
  test: (lower: string, stageIndex: number) => boolean;
  category: MistakeCategory;
  severity: 'low' | 'medium' | 'high';
  topic: string;
  whyIncorrect: string;
  correctConcept: string;
  simpleExplanation: string;
  recommendedExercise: string;
  labType: 'LLD' | 'HLD' | 'ROADMAP' | 'SIMULATOR';
  targetProblemSlug: string;
  challengePrompt: string;
}

const MISTAKE_RULES: MistakeRule[] = [
  {
    id: 'plain-password',
    appliesTo: ['HLD', 'LLD', 'MIXED'],
    test: (l) => /plain\s*text\s*password|store\s*passwords?\s*directly|no\s*hashing/.test(l),
    category: 'FACTUAL_ERROR',
    severity: 'high',
    topic: 'Security & Auth',
    whyIncorrect: 'Storing raw/plaintext passwords exposes every user account immediately if the database leaks.',
    correctConcept: 'Adaptive salted password hashing (bcrypt / Argon2id) + JWT/OAuth2 session boundaries.',
    simpleExplanation: 'Always hash passwords with a per-user salt using slow hashing so leaked tables cannot be reversed quickly.',
    recommendedExercise: 'Add an Auth Service boundary and design token/password security in the HLD Lab.',
    labType: 'HLD',
    targetProblemSlug: 'rate-limiter',
    challengePrompt: 'Quick security check: storing plaintext passwords is risky if the DB leaks. How would you protect credentials and API endpoints instead?',
  },
  {
    id: 'sqlite-massive-scale',
    appliesTo: ['HLD', 'MIXED'],
    test: (l) => /\bsqlite\b|single\s*database\s*node\s*for\s*all|no\s*need\s*for\s*replication/.test(l),
    category: 'FACTUAL_ERROR',
    severity: 'high',
    topic: 'Database Scaling',
    whyIncorrect: 'A single-file or unreplicated database becomes a hard write bottleneck and single point of failure under distributed load.',
    correctConcept: 'Primary-replica replication, horizontal sharding/partitioning, and read caching.',
    simpleExplanation: 'Spread reads across replicas and Redis, and shard writes across multiple database nodes when one machine hits CPU/IOPS limits.',
    recommendedExercise: 'Open the HLD Lab and design replication, sharding, and Redis cache-aside for URL Shortener or Twitter/X.',
    labType: 'HLD',
    targetProblemSlug: 'url-shortener',
    challengePrompt: 'Wait — let me challenge that assumption: what happens if that single database node fails or hits write saturation at peak load? How would you scale and replicate it?',
  },
  {
    id: 'http-polling-realtime',
    appliesTo: ['HLD', 'MIXED'],
    test: (l) => /poll(ing)?\s+every\s+second|short\s*polling\s+for\s+chat/.test(l),
    category: 'TRADEOFF_NEEDED',
    severity: 'medium',
    topic: 'Real-Time Protocols',
    whyIncorrect: 'Frequent HTTP polling wastes massive bandwidth, headers, and server CPU for mostly empty responses.',
    correctConcept: 'WebSockets (full-duplex) or SSE (server-push) for real-time delivery.',
    simpleExplanation: 'Keep one persistent connection open so the server pushes new events immediately instead of clients repeatedly asking "anything new?".',
    recommendedExercise: 'Practice WebSocket gateway & pub/sub fan-out design in WhatsApp / Chat Application.',
    labType: 'HLD',
    targetProblemSlug: 'whatsapp',
    challengePrompt: 'Short HTTP polling adds heavy overhead at scale. What trade-offs would push you toward WebSockets or SSE instead?',
  },
  {
    id: 'global-lock-lld',
    appliesTo: ['LLD', 'MIXED'],
    test: (l) => /global\s*(lock|mutex)|synchronize\s*entire\s*system|lock\s*the\s*whole\s*lot/.test(l),
    category: 'TRADEOFF_NEEDED',
    severity: 'medium',
    topic: 'Concurrency & Locking',
    whyIncorrect: 'A single global mutex serializes unrelated requests and destroys throughput across independent entities.',
    correctConcept: 'Fine-grained per-entity locks (e.g., per floor/seat/room) or optimistic concurrency control.',
    simpleExplanation: 'Only lock the specific resource being booked or modified so other users proceed in parallel safely.',
    recommendedExercise: 'Refactor Seat/Spot locking concurrency in Parking Lot or BookMyShow LLD Lab.',
    labType: 'LLD',
    targetProblemSlug: 'bookmyshow',
    challengePrompt: 'Using one global lock hurts throughput when two unrelated users act simultaneously. How could you make locking more fine-grained?',
  },
  {
    id: 'god-class-lld',
    appliesTo: ['LLD', 'MIXED'],
    test: (l) => /one\s*(big|single|god)\s*class|put\s*everything\s*in\s*one\s*class|giant\s*switch|if\s*else\s*chain/.test(l),
    category: 'FACTUAL_ERROR',
    severity: 'high',
    topic: 'SOLID Principles',
    whyIncorrect: 'A god class or giant switch violates Single Responsibility (SRP) and Open/Closed (OCP), making changes fragile.',
    correctConcept: 'Decompose cohesive domain entities and apply Strategy/Factory/State patterns behind interfaces.',
    simpleExplanation: 'Give each class one clear job, and isolate changing rules (pricing, dispatch, payments) behind interfaces so new features add code instead of rewriting existing code.',
    recommendedExercise: 'Complete the SOLID Principles module and refactor Parking Lot using Strategy Pattern.',
    labType: 'LLD',
    targetProblemSlug: 'parking-lot',
    challengePrompt: 'Putting everything in one class or giant switch makes every new rule risky. How would you apply SOLID (SRP/OCP) or a Strategy interface here?',
  },
  {
    id: 'no-cache-mention-alt',
    appliesTo: ['HLD', 'MIXED'],
    test: (l) => /skip\s*cache|no\s*cache\s*needed|don.?t\s*need\s*caching/.test(l),
    category: 'ALTERNATIVE_VALID',
    severity: 'low',
    topic: 'Caching & Performance',
    whyIncorrect: 'Skipping caching can be valid for low-QPS or write-only tools, but requires clear justification for read-heavy scale.',
    correctConcept: 'Cache-aside (Redis) with TTLs, jitter, and stampede protection for hot read paths.',
    simpleExplanation: 'Caching is a trade-off between added complexity/staleness and lower database load. Always quantify when you skip or add it.',
    recommendedExercise: 'Test Cache Disabled vs 85% Cache Hit inside the System Design Simulator.',
    labType: 'SIMULATOR',
    targetProblemSlug: 'distributed-cache',
    challengePrompt: 'Skipping cache can simplify consistency — fair point if read load is small. At what QPS or latency target would you introduce Redis or a CDN?',
  },
  {
    id: 'no-indexes-db',
    appliesTo: ['HLD', 'MIXED'],
    test: (l) => /no\s*index|full\s*table\s*scan|skip\s*indexing/.test(l),
    category: 'FACTUAL_ERROR',
    severity: 'medium',
    topic: 'Database Indexing',
    whyIncorrect: 'Unindexed queries on large tables cause O(N) full scans and severe p99 latency spikes.',
    correctConcept: 'B-Tree / composite indexes matched to query filters and cursor pagination.',
    simpleExplanation: 'Indexes act like a book index, letting the DB jump directly to matching rows in O(log N) instead of reading millions of rows.',
    recommendedExercise: 'Practice schema & index design in HLD Lab (Amazon / URL Shortener).',
    labType: 'HLD',
    targetProblemSlug: 'amazon',
    challengePrompt: 'Without indexes, reads on millions of rows degrade fast. Which query fields would you index, and what write-overhead trade-off does that introduce?',
  },
  {
    id: 'ignore-failure',
    appliesTo: ['HLD', 'MIXED'],
    test: (l) => /never\s*fails|won.?t\s*go\s*down|no\s*failure\s*handling|100%\s*uptime/.test(l),
    category: 'FACTUAL_ERROR',
    severity: 'high',
    topic: 'Failure Handling & Resilience',
    whyIncorrect: 'In distributed systems, nodes, networks, and third-party APIs fail regularly — 100% uptime is unrealistic.',
    correctConcept: 'Timeouts, retries with exponential backoff + jitter, circuit breakers, DLQs, and multi-AZ failover.',
    simpleExplanation: 'Design assuming parts WILL break: degrade gracefully, isolate failing dependencies, and automate recovery.',
    recommendedExercise: 'Run the DB Unavailable & Server Failure scenarios in the System Design Simulator.',
    labType: 'SIMULATOR',
    targetProblemSlug: 'payment-gateway',
    challengePrompt: 'In production, dependencies always fail eventually. If the DB or downstream service stalls for 30s, how do you prevent cascading failures?',
  },
];

function detectStageGap(
  stageIndex: number,
  type: InterviewRoomType,
  text: string,
  session: InterviewRoomSessionRecord
): InterviewMistakeRecord | null {
  const lower = text.toLowerCase();
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const stageName = session.stageList[stageIndex] || 'Interview';

  // Very short / incomplete answers -> record INCOMPLETE_EXPLANATION
  if (stageIndex >= 1 && stageIndex <= 7 && wordCount < 8 && !/stuck|hint|don.?t know|not sure/.test(lower)) {
    const isLld = type === 'LLD';
    return {
      id: crypto.randomUUID(),
      sessionId: session.id,
      userId: session.userId,
      category: 'INCOMPLETE_EXPLANATION',
      severity: 'medium',
      topic: stageIndex <= 2 ? 'Requirement Gathering' : stageIndex === 3 ? (isLld ? 'SOLID Principles' : 'Architecture Design') : stageIndex === 4 ? (isLld ? 'Object Modelling' : 'API & Database Design') : stageIndex === 5 ? (isLld ? 'Design Patterns' : 'Scalability') : 'Failure Handling & Resilience',
      stageName,
      userSaid: text.slice(0, 180),
      whyIncorrect: `Your answer during ${stageName} was brief (${wordCount} words) and skipped concrete engineering justification.`,
      correctConcept: isLld ? 'Name core classes, interfaces, state invariants, and why a pattern fits.' : 'Explain data flow, storage choices, numbers/bounds, and trade-offs explicitly.',
      simpleExplanation: 'In real interviews, explain the "why" behind every choice in 2–4 crisp sentences so the interviewer can follow your reasoning.',
      recommendedExercise: `Practice ${session.problemTitle} inside the ${isLld ? 'LLD' : 'HLD'} Lab and write a brief design rationale.`,
      labType: isLld ? 'LLD' : 'HLD',
      targetProblemSlug: session.problemSlug,
      createdAt: new Date().toISOString(),
    };
  }

  // Stage-specific missing concept checks
  if (type !== 'LLD' && stageIndex === 4 && wordCount >= 8 && !/(api|get|post|put|endpoint|rest|grpc|ws|websocket|schema|table|postgres|mysql|mongo|cassandra|dynamo|sql|nosql|index)/.test(lower)) {
    return {
      id: crypto.randomUUID(),
      sessionId: session.id,
      userId: session.userId,
      category: 'INCOMPLETE_EXPLANATION',
      severity: 'medium',
      topic: 'API & Database Design',
      stageName,
      userSaid: text.slice(0, 200),
      whyIncorrect: 'Discussed the stage without naming concrete API contracts or database engine/schema choices.',
      correctConcept: 'Explicit REST/gRPC/WebSocket endpoints plus justified SQL/NoSQL tables, keys, and indexes.',
      simpleExplanation: 'Interviewers look for exact endpoints (e.g., POST /api/v1/urls) and why SQL or NoSQL matches your read/write pattern.',
      recommendedExercise: 'Review core APIs & DB schemas in HLD Lab Brief and complete the Databases roadmap lesson.',
      labType: 'HLD',
      targetProblemSlug: session.problemSlug,
      createdAt: new Date().toISOString(),
    };
  }

  if (type !== 'LLD' && stageIndex === 5 && wordCount >= 8 && !/(cache|redis|cdn|shard|partition|replica|load\s*balanc|queue|kafka|autoscale|scale|latency|throughput)/.test(lower)) {
    return {
      id: crypto.randomUUID(),
      sessionId: session.id,
      userId: session.userId,
      category: 'TRADEOFF_NEEDED',
      severity: 'medium',
      topic: 'Scalability & Caching',
      stageName,
      userSaid: text.slice(0, 200),
      whyIncorrect: 'Missing concrete horizontal scaling mechanisms or trade-off justification.',
      correctConcept: 'Combine load balancing, caching, read replicas, partitioning/sharding, and async queues where justified.',
      simpleExplanation: 'Always identify the first bottleneck (usually DB or single server) and name how you scale past it.',
      recommendedExercise: 'Run the 10x Traffic Spike scenario in System Design Simulator.',
      labType: 'SIMULATOR',
      targetProblemSlug: session.problemSlug,
      createdAt: new Date().toISOString(),
    };
  }

  if (type === 'LLD' && stageIndex === 5 && wordCount >= 8 && !/(solid|srp|ocp|lsp|isp|dip|strategy|factory|observer|state|decorator|adapter|interface|abstract|composition|injection)/.test(lower)) {
    return {
      id: crypto.randomUUID(),
      sessionId: session.id,
      userId: session.userId,
      category: 'INCOMPLETE_EXPLANATION',
      severity: 'medium',
      topic: 'SOLID Principles',
      stageName,
      userSaid: text.slice(0, 200),
      whyIncorrect: 'Did not clearly connect extensibility choices to SOLID principles or design patterns.',
      correctConcept: 'Apply SRP, OCP, DIP (constructor injection), and patterns like Strategy/State/Factory.',
      simpleExplanation: 'Name which part of the system changes often and place an interface around it.',
      recommendedExercise: 'Complete the SOLID Principles roadmap module and refactor your LLD problem.',
      labType: 'LLD',
      targetProblemSlug: session.problemSlug,
      createdAt: new Date().toISOString(),
    };
  }

  return null;
}

function getHintForStage(stageIndex: number, type: InterviewRoomType, problem: ProblemRecord): string {
  if (type === 'LLD') {
    const hints = [
      'Start by clarifying key actors, supported operations, and concurrency rules.',
      'List 3–4 core functional flows (e.g., create, update, query, cancel) and 2 NFRs like thread safety.',
      `Think about the core nouns in ${problem.title}: ${problem.entities.slice(0, 3).map((e) => e.name).join(', ')}.`,
      'Separate data entities from orchestrator/service classes and add explicit state enums.',
      'Use composition (has-a) over deep inheritance, and define clear public method contracts.',
      'Which business rule changes most often? Put it behind a Strategy/State/Factory interface.',
      'Consider invalid inputs, duplicate calls, or two threads updating the same item at once.',
      'Summarize how easy it would be to add one brand-new requirement without breaking old classes.',
    ];
    return hints[stageIndex] || 'Break your reasoning into small cohesive classes and trade-offs.';
  }
  const hints = [
    'Clarify who uses the system, read vs write ratio, and latency/consistency goals.',
    'List core functional features vs out-of-scope features, plus availability SLA.',
    'Estimate rough DAU, average & peak QPS, storage per day, and bandwidth.',
    'Trace a request from Client → Load Balancer/Gateway → Stateless Service → Cache/DB.',
    'Pick 2 core endpoints (method + path) and explain SQL vs NoSQL + primary/partition key.',
    'Where is the first bottleneck under 10x traffic? Think Redis cache, replicas, sharding, or Kafka.',
    'Imagine the DB or a downstream service goes down: mention retries, timeouts, circuit breakers, or failover.',
    'Call out one explicit trade-off (cost vs latency, strong vs eventual consistency).',
  ];
  return hints[stageIndex] || 'Think step-by-step: requirements, bottleneck, solution, trade-off.';
}

async function tryExternalRoomLLM(
  session: InterviewRoomSessionRecord,
  problem: ProblemRecord,
  candidateMsg: string,
  nextStageName: string,
  detectedMistake: InterviewMistakeRecord | null
): Promise<{ text: string; tokens: number; provider: string; kind: 'openai' | 'gemini' } | null> {
  const boardNodes = session.attachedNodes || [];
  const boardSummary = boardNodes.length
    ? `Live whiteboard has ${boardNodes.length} node(s): ${boardNodes.slice(0, 14).map((n) => n.data?.label).join(', ')} and ${(session.attachedEdges || []).length} connection(s).`
    : 'Student has not placed components on the live whiteboard yet.';

  const sysPrompt =
    `You are a realistic Staff Software Engineer conducting a ${session.difficulty} ${session.interviewType} system design interview for "${problem.title}" (${session.experienceLevel} level).\n` +
    `Current stage: ${nextStageName}.\n` +
    `Live Board State: ${boardSummary}\n` +
    `Previous focus/adapted topics for this student: ${session.adaptedTopics.join(', ') || 'None'}.\n` +
    `Candidate latest message: "${candidateMsg}".\n` +
    `${detectedMistake ? `Internal observation (${detectedMistake.category}): ${detectedMistake.whyIncorrect}. Politely probe/challenge this naturally WITHOUT lecturing or revealing the full solution.\n` : ''}` +
    `Rules: Keep reply natural, concise (max 110 words), ask ONE context-aware follow-up question. If stuck, give a small hint. Do not give away the full solution.`;

  if (config.openaiApiKey && (config.aiProvider === 'openai' || config.aiProvider === 'auto')) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.openaiApiKey}` },
        body: JSON.stringify({
          model: config.openaiModel,
          messages: [
            { role: 'system', content: sysPrompt },
            ...session.messages.slice(-10).map((m) => ({
              role: m.role === 'candidate' ? 'user' : 'assistant',
              content: m.content,
            })),
          ],
          temperature: 0.65,
          max_tokens: 240,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: { message?: { content?: string } }[];
          usage?: { total_tokens?: number };
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            text,
            tokens: data.usage?.total_tokens || 280,
            provider: `openai:${config.openaiModel}`,
            kind: 'openai',
          };
        }
      }
    } catch {
      // fall back cleanly
    }
  }

  if (config.geminiApiKey && (config.aiProvider === 'gemini' || config.aiProvider === 'auto')) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${sysPrompt}\n\nTranscript:\n${session.messages
                      .slice(-8)
                      .map((m) => `${m.role}: ${m.content}`)
                      .join('\n')}`,
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(12000),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            text,
            tokens: Math.round(text.length / 3) + 220,
            provider: 'gemini:2.0-flash',
            kind: 'gemini',
          };
        }
      }
    } catch {
      // fall back cleanly
    }
  }

  return null;
}

function buildGuidedFollowUp(
  session: InterviewRoomSessionRecord,
  problem: ProblemRecord,
  candidateMsg: string,
  prevStage: number,
  nextStage: number,
  challengePrompt?: string
): string {
  const lower = candidateMsg.toLowerCase();
  const isStuck = /\b(stuck|hint|don.?t know|not sure|confused|help|no idea)\b/.test(lower);
  const words = candidateMsg.trim().split(/\s+/).filter(Boolean).length;

  if (isStuck) {
    return `No worries — let me give you a small nudge instead of the full answer: ${getHintForStage(prevStage, session.interviewType, problem)}\n\nTake a quick stab at that in your own words!`;
  }

  if (challengePrompt) {
    return `${challengePrompt}`;
  }

  if (words < 10 && prevStage < session.stageList.length - 2) {
    return `Thanks for starting that thought! Could you elaborate a bit more — specifically, what concrete mechanism or trade-off makes that the right fit for **${problem.title}**?`;
  }

  const nextName = session.stageList[nextStage];
  const boardNodes = session.attachedNodes || [];
  const boardNote =
    nextStage === 3 || nextStage === 4
      ? boardNodes.length > 0
        ? ` I see **${boardNodes.length} item(s)** on your Live Design Board (${boardNodes.slice(0, 4).map((n) => n.data?.label).join(', ')}).`
        : ' Feel free to open the **Live Board** tab on the right to sketch your diagram as you explain.'
      : '';
  const adaptedFocus = session.adaptedTopics[0];
  const adaptedClause =
    adaptedFocus && nextStage === 6
      ? ` Pay extra attention to **${adaptedFocus}** since we're tracking improvement there.`
      : '';

  if (session.interviewType === 'LLD') {
    const map: Record<number, string> = {
      1: `Good framing. Let's move to **${nextName}**: what are the top functional requirements and non-functional constraints (e.g., concurrency, extensibility) you want to commit to?`,
      2: `Clear requirements. For **${nextName}**, walk me through the main domain actors, state transitions, and tricky edge cases we must prevent.`,
      3: `Now let's design the **${nextName}** for **${problem.title}**.${boardNote} Which core classes, abstract classes, and interfaces will you create, and what is each class's single responsibility?`,
      4: `Solid sketch. Moving to **${nextName}**: define your key public methods and explain which relationships are composition vs aggregation vs association.`,
      5: `Let's examine **${nextName}**: suppose tomorrow we add a new rule/variant (like a new pricing policy or entity type). Which SOLID principles or GoF design patterns keep you from rewriting existing code?`,
      6: `Now think about **${nextName}**: if two requests hit the same resource simultaneously, or an invalid state transition occurs, how does your design prevent race conditions and corruption?${adaptedClause}`,
      7: `Great depth. One **follow-up question**: what trade-off did you consciously accept in your class design (e.g., extra indirection for Strategy/State vs simplicity)?`,
      8: `We've reached **${nextName}**! Share a quick 2-line wrap-up of your design, or click **End Interview** to receive your detailed report and personalized practice plan.`,
    };
    return map[nextStage] || `Walk me through **${nextName}** for ${problem.title} and defend your key trade-offs.`;
  }

  const hldMap: Record<number, string> = {
    1: `Good opening. Let's move to **${nextName}**: what are the must-have functional flows vs out-of-scope features, and what availability/latency/consistency targets should we design for?`,
    2: `Makes sense. For **${nextName}**${problem.capacityEstimation ? ` (think around ${problem.capacityEstimation.dau} DAU)` : ''}, roughly estimate read/write RPS, daily storage growth, and peak traffic assumptions.`,
    3: `Nice framing. Let's design the **${nextName}**:${boardNote} trace one write request and one read request end-to-end across clients, gateway/load balancer, services, caches, and storage.`,
    4: `Now let's dig into **${nextName}**: list 2–3 core API endpoints/protocols, pick your database engine(s), and name key tables, indexes, or partition keys.`,
    5: `Let's stress-test **${nextName}**: if traffic jumps **10x**, what breaks first? Explain how you'd apply caching, replication, sharding, CDN, or async queues — and what trade-offs they add.`,
    6: `Now let's cover **${nextName}**: suppose the primary database or a core downstream service goes down during peak traffic. What degrades gracefully, and how do you recover without losing data?${adaptedClause}`,
    7: `Great thinking. One **follow-up question**: defend one key alternative you *rejected* (for example, SQL vs NoSQL, sync vs async queue, or push vs pull) and why your choice wins for this workload.`,
    8: `We've reached **${nextName}**! Add any final thoughts or click **End Interview** to generate your full report, mistake analysis, and personalized practice plan.`,
  };
  return hldMap[nextStage] || `Let's discuss **${nextName}** for ${problem.title}.`;
}

export async function processRoomTurn(
  session: InterviewRoomSessionRecord,
  problem: ProblemRecord,
  candidateContent: string,
  inputMode: 'text' | 'voice' = 'text'
): Promise<{ session: InterviewRoomSessionRecord; turnMistakes: InterviewMistakeRecord[] }> {
  const prevStage = session.stageIndex;
  const prevStageName = session.stageList[prevStage] || 'Interview';

  session.messages.push(makeRoomMsg('candidate', prevStage, prevStageName, candidateContent, undefined, inputMode));

  // Silent live mistake detection
  const lower = candidateContent.toLowerCase();
  const turnMistakes: InterviewMistakeRecord[] = [];
  let challengePrompt: string | undefined;

  for (const rule of MISTAKE_RULES) {
    if (!rule.appliesTo.includes(session.interviewType)) continue;
    if (rule.test(lower, prevStage)) {
      const m: InterviewMistakeRecord = {
        id: crypto.randomUUID(),
        sessionId: session.id,
        userId: session.userId,
        category: rule.category,
        severity: rule.severity,
        topic: rule.topic,
        stageName: prevStageName,
        userSaid: candidateContent.slice(0, 220),
        whyIncorrect: rule.whyIncorrect,
        correctConcept: rule.correctConcept,
        simpleExplanation: rule.simpleExplanation,
        recommendedExercise: rule.recommendedExercise,
        labType: rule.labType,
        targetProblemSlug: rule.targetProblemSlug,
        createdAt: new Date().toISOString(),
      };
      turnMistakes.push(m);
      session.mistakes.push(m);
      if (!challengePrompt) challengePrompt = rule.challengePrompt;
    }
  }

  if (turnMistakes.length === 0) {
    const gap = detectStageGap(prevStage, session.interviewType, candidateContent, session);
    if (gap) {
      turnMistakes.push(gap);
      session.mistakes.push(gap);
    }
  }

  // Score this stage silently
  const wordCount = candidateContent.trim().split(/\s+/).filter(Boolean).length;
  const boardBonus = (prevStage === 3 || prevStage === 4) && (session.attachedNodes?.length || 0) >= 2 ? 12 : 0;
  const baseStageScore = Math.min(96, Math.max(32, 38 + boardBonus + Math.min(34, wordCount * 1.4) + (/(because|trade.?off|however|consisten|availab|scale|cache|index|solid|interface|strategy|retry|replica|shard)/.test(lower) ? 18 : 0)));
  const penalty = turnMistakes.reduce((s, m) => s + (m.severity === 'high' ? 16 : m.severity === 'medium' ? 8 : 0), 0);
  const finalStageScore = Math.max(25, Math.min(98, Math.round(baseStageScore - penalty)));
  session.stageScores[prevStage] = Math.max(session.stageScores[prevStage] || 0, finalStageScore);

  const isStuck = /\b(stuck|hint|don.?t know|not sure|confused|help)\b/.test(lower);
  const nextStage = isStuck ? prevStage : Math.min(session.stageList.length - 1, prevStage + 1);
  session.stageIndex = nextStage;
  session.stageName = session.stageList[nextStage];

  // Try external LLM if configured, else honest guided fallback
  const llm = await tryExternalRoomLLM(session, problem, candidateContent, session.stageName, turnMistakes[0] || null);
  const replyText = llm ? llm.text : buildGuidedFollowUp(session, problem, candidateContent, prevStage, nextStage, challengePrompt);
  const estTokens = llm ? llm.tokens : Math.round((candidateContent.length + replyText.length) / 4);

  session.tokensUsed += estTokens;
  if (llm) {
    session.provider = llm.provider;
    session.providerKind = llm.kind;
  }

  session.messages.push(
    makeRoomMsg(
      'interviewer',
      nextStage,
      session.stageName,
      replyText,
      isStuck ? 'Small hint provided — retry in your own words.' : `Stage ${nextStage + 1}/${session.stageList.length} • ${session.stageName}`
    )
  );
  session.updatedAt = new Date().toISOString();

  return { session, turnMistakes };
}

export function buildRoomEvaluationAndPractices(
  session: InterviewRoomSessionRecord,
  problem: ProblemRecord,
  existingProfiles: StudentSkillProfileRecord[]
): {
  evaluation: InterviewRoomEvaluation;
  practices: RecommendedPracticeRecord[];
  updatedProfiles: StudentSkillProfileRecord[];
} {
  const s = (idx: number) => session.stageScores[idx] ?? 52;
  const candidateTurns = session.messages.filter((m) => m.role === 'candidate');
  const avgWords = candidateTurns.length
    ? candidateTurns.reduce((sum, m) => sum + m.content.trim().split(/\s+/).filter(Boolean).length, 0) / candidateTurns.length
    : 0;
  const factualErrors = session.mistakes.filter((m) => m.category === 'FACTUAL_ERROR');
  const tradeoffCount = session.messages.filter((m) => m.role === 'candidate' && /(trade.?off|pros|cons|because|alternative|instead)/.test(m.content.toLowerCase())).length;

  const dimensions = {
    requirementUnderstanding: Math.round((s(0) + s(1)) / 2),
    technicalKnowledge: Math.max(25, Math.min(98, Math.round((s(2) + s(4)) / 2 - factualErrors.length * 8))),
    architectureQuality: Math.round((s(3) + s(4)) / 2),
    problemSolving: Math.round((s(2) + s(6) + s(7)) / 3),
    communicationClarity: Math.max(30, Math.min(98, Math.round(45 + Math.min(45, avgWords * 1.4)))),
    designDecisionQuality: Math.max(30, Math.min(98, Math.round(50 + tradeoffCount * 12 + (session.stageScores[5] || 50) * 0.28))),
    scalabilityUnderstanding: Math.round((s(5) + s(6)) / 2),
  };

  const vals = Object.values(dimensions);
  const overallScore = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);

  const strengths: string[] = [];
  if (dimensions.requirementUnderstanding >= 72) strengths.push('Clear upfront requirement gathering and scoping.');
  if (dimensions.communicationClarity >= 72) strengths.push('Structured, articulate explanations across stages.');
  if (dimensions.designDecisionQuality >= 72) strengths.push('Defended trade-offs rather than jumping straight to tools.');
  if (dimensions.scalabilityUnderstanding >= 72) strengths.push('Strong grasp of scaling bottlenecks and resilience.');
  if (dimensions.architectureQuality >= 72) strengths.push(`Solid ${session.interviewType} architecture/class modeling.`);
  if (strengths.length === 0) strengths.push('Completed the mock interview loop and engaged with follow-up prompts.');

  const weaknesses = Array.from(new Set(session.mistakes.filter((m) => m.category !== 'ALTERNATIVE_VALID').map((m) => `${m.topic} (${m.stageName})`)));
  const incorrectAssumptions = factualErrors.map((m) => m.whyIncorrect);
  const conceptsToImprove = Array.from(new Set(session.mistakes.map((m) => m.topic)));
  if (conceptsToImprove.length === 0 && overallScore < 78) {
    conceptsToImprove.push(session.interviewType === 'LLD' ? 'SOLID Principles' : 'Scalability & Caching');
  }

  const questionsNeedingWork = Object.entries(session.stageScores)
    .filter(([, sc]) => sc < 68)
    .map(([idx, sc]) => ({
      stage: session.stageList[Number(idx)] || `Stage ${Number(idx) + 1}`,
      note: `Scored ${sc}/100 — elaborate with clearer trade-offs, edge cases, and justification.`,
    }));

  const evaluation: InterviewRoomEvaluation = {
    overallScore,
    dimensions,
    strengths,
    weaknesses: weaknesses.length ? weaknesses : ['No major weak patterns flagged in this session — try an Advanced round next.'],
    incorrectAssumptions,
    questionsNeedingWork,
    conceptsToImprove,
    summary: `Completed a ${session.interviewType} (${session.difficulty}) mock interview on ${problem.title} with ${candidateTurns.length} candidate response(s). Overall practice score: ${overallScore}/100.`,
    disclaimer: 'Educational practice evaluation based on transparent rubric signals and detected reasoning gaps. This is NOT an official hiring decision.',
  };

  // Auto-generate linked RecommendedPractice tasks pointing directly to existing DesignForge labs
  const seenTopics = new Set<string>();
  const practices: RecommendedPracticeRecord[] = [];
  const now = new Date().toISOString();

  const routeForTopic = (topic: string, fallbackSlug: string, labType: 'LLD' | 'HLD' | 'ROADMAP' | 'SIMULATOR') => {
    const pid = crypto.randomUUID();
    const qs = `fromInterview=${encodeURIComponent(session.id)}&focus=${encodeURIComponent(topic)}&practiceId=${encodeURIComponent(pid)}`;
    if (topic.toLowerCase().includes('solid') || topic.toLowerCase().includes('pattern')) {
      return { id: pid, labType: 'LLD' as const, targetProblemSlug: fallbackSlug || 'parking-lot', targetRoute: `/lld/${fallbackSlug || 'parking-lot'}?${qs}` };
    }
    if (labType === 'SIMULATOR' || topic.toLowerCase().includes('cache') || topic.toLowerCase().includes('failure')) {
      return { id: pid, labType: 'SIMULATOR' as const, targetProblemSlug: fallbackSlug, targetRoute: `/hld/${fallbackSlug || problem.slug}?${qs}&openSim=1` };
    }
    if (labType === 'LLD') {
      return { id: pid, labType: 'LLD' as const, targetProblemSlug: fallbackSlug || problem.slug, targetRoute: `/lld/${fallbackSlug || problem.slug}?${qs}` };
    }
    return { id: pid, labType: 'HLD' as const, targetProblemSlug: fallbackSlug || problem.slug, targetRoute: `/hld/${fallbackSlug || problem.slug}?${qs}` };
  };

  for (const m of session.mistakes) {
    if (m.category === 'ALTERNATIVE_VALID') continue;
    if (seenTopics.has(m.topic)) continue;
    seenTopics.add(m.topic);
    const dest = routeForTopic(m.topic, m.targetProblemSlug || problem.slug, m.labType);
    practices.push({
      id: dest.id,
      userId: session.userId,
      sessionId: session.id,
      topic: m.topic,
      title: `Practice: ${m.topic}`,
      description: m.recommendedExercise,
      labType: dest.labType,
      targetRoute: dest.targetRoute,
      targetProblemSlug: dest.targetProblemSlug,
      status: 'PENDING',
      createdAt: now,
    });
  }

  // Always offer at least 1 actionable practice card linking into the existing DesignForge lab
  if (practices.length === 0) {
    const dest = routeForTopic(
      session.interviewType === 'LLD' ? 'SOLID & Extensibility' : 'Scalability & Caching',
      problem.slug,
      session.interviewType === 'LLD' ? 'LLD' : 'HLD'
    );
    practices.push({
      id: dest.id,
      userId: session.userId,
      sessionId: session.id,
      topic: session.interviewType === 'LLD' ? 'SOLID & Extensibility' : 'Scalability & Caching',
      title: `Deepen ${problem.title} in ${session.interviewType === 'LLD' ? 'LLD' : 'HLD'} Lab`,
      description: `Build and evaluate your diagram for ${problem.title} directly in the existing DesignForge lab to cement today's discussion.`,
      labType: dest.labType,
      targetRoute: dest.targetRoute,
      targetProblemSlug: dest.targetProblemSlug,
      status: 'PENDING',
      createdAt: now,
    });
  }

  // Update Personalized Learning Memory (StudentSkillProfile) — never permanently labels weak!
  const updatedProfiles: StudentSkillProfileRecord[] = [];
  for (const topic of conceptsToImprove) {
    const existing = existingProfiles.find((p) => p.userId === session.userId && p.topic === topic);
    const mistakesForTopic = session.mistakes.filter((m) => m.topic === topic && m.category !== 'ALTERNATIVE_VALID').length;
    if (existing) {
      const nextScore = mistakesForTopic > 0 ? Math.max(20, existing.masteryScore - 6 * mistakesForTopic) : Math.min(95, existing.masteryScore + 8);
      updatedProfiles.push({
        ...existing,
        masteryScore: nextScore,
        mistakeCount: existing.mistakeCount + mistakesForTopic,
        trend: nextScore > existing.masteryScore ? 'improving' : mistakesForTopic > 0 ? 'needs_focus' : 'steady',
        lastAssessedAt: now,
      });
    } else {
      updatedProfiles.push({
        id: crypto.randomUUID(),
        userId: session.userId,
        topic,
        category: session.interviewType === 'LLD' ? 'LLD' : 'HLD',
        masteryScore: Math.max(28, 72 - mistakesForTopic * 14),
        mistakeCount: mistakesForTopic,
        practiceCompletedCount: 0,
        trend: mistakesForTopic > 0 ? 'needs_focus' : 'steady',
        lastAssessedAt: now,
      });
    }
  }

  // Positively nudge topics student improved on (no mistakes recorded for previously tracked profile)
  for (const existing of existingProfiles.filter((p) => p.userId === session.userId && !conceptsToImprove.includes(p.topic))) {
    if (existing.category === (session.interviewType === 'LLD' ? 'LLD' : 'HLD')) {
      updatedProfiles.push({
        ...existing,
        masteryScore: Math.min(98, existing.masteryScore + 4),
        trend: 'improving',
        lastAssessedAt: now,
      });
    }
  }

  return { evaluation, practices, updatedProfiles };
}
