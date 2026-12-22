import { DiagramNode, DiagramEdge, ProblemRecord, EvaluationResultRecord, EvaluationBreakdownItem, CodeLanguage } from '../types.js';
import { validateArchitecture } from './architectureValidator.js';
import { verifyCodeSubmission } from './codeRunner.js';

export async function evaluateSubmission(params: {
  problem: ProblemRecord;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  code?: string;
  language?: CodeLanguage;
  rationale?: string;
}): Promise<{ evaluation: EvaluationResultRecord; testResults?: Awaited<ReturnType<typeof verifyCodeSubmission>> }> {
  const { problem, nodes, edges, code = '', language = 'typescript', rationale = '' } = params;
  const combinedText = `${rationale}\n${code}\n${nodes.map((n) => `${n.data.label} ${n.data.description || ''} ${(n.data.attributes || []).join(' ')} ${(n.data.methods || []).join(' ')}`).join(' ')}`.toLowerCase();

  if (problem.category === 'LLD') {
    const testResults = code.trim() ? await verifyCodeSubmission(code, language, problem) : undefined;
    const umlNodes = nodes.filter((n) => n.data?.umlKind !== 'group');
    const interfaces = umlNodes.filter((n) => n.data?.umlKind === 'interface' || n.data?.umlKind === 'abstract');
    const classes = umlNodes.filter((n) => n.data?.umlKind === 'class' || !n.data?.umlKind);
    const hasMethods = umlNodes.some((n) => (n.data?.methods || []).length > 0);
    const hasAttrs = umlNodes.some((n) => (n.data?.attributes || []).length > 0);
    const hasRelVariety = new Set(edges.map((e) => e.data?.relation || 'association')).size;

    const patternHits = (problem.recommendedPatterns || []).filter((p) => combinedText.includes(p.toLowerCase()));
    const hasEncap = /\b(private|protected)\b|self\._/.test(code) || umlNodes.some((n) => (n.data?.attributes || []).some((a) => a.trim().startsWith('-')));
    const hasInterfaces = interfaces.length > 0 || /\b(interface|abstract|ABC|virtual)\b/.test(code);
    const codeRatio = testResults ? testResults.passed / Math.max(1, testResults.total) : 0.4;

    const rubricScores: Record<string, { ratio: number; feedback: string }> = {
      'Requirement Coverage': {
        ratio: Math.min(1, 0.35 + (umlNodes.length >= 3 ? 0.35 : 0.1) + (rationale.length > 40 ? 0.25 : 0.1) + (code.length > 100 ? 0.05 : 0)),
        feedback: umlNodes.length >= 3 ? 'Core domain entities cover the problem requirements.' : 'Add more domain classes and explain edge-case handling.',
      },
      'Object Modelling & Relationships': {
        ratio: Math.min(1, 0.2 + (classes.length >= 2 ? 0.3 : 0.1) + (hasAttrs && hasMethods ? 0.25 : 0.1) + Math.min(0.25, hasRelVariety * 0.1)),
        feedback: hasRelVariety >= 2 ? `Good variety of ${hasRelVariety} UML relationship types.` : 'Use explicit UML composition, aggregation, and implementation links.',
      },
      'SOLID Principles & Encapsulation': {
        ratio: Math.min(1, 0.25 + (hasEncap ? 0.35 : 0) + (hasInterfaces ? 0.35 : 0) + (combinedText.includes('inject') || combinedText.includes('constructor') ? 0.05 : 0)),
        feedback: hasEncap && hasInterfaces ? 'Strong encapsulation and abstraction boundaries.' : 'Add private fields (`-`) and extract narrow interfaces for DIP/OCP.',
      },
      'Design Patterns': {
        ratio: Math.min(1, 0.3 + Math.min(0.7, patternHits.length * 0.3)),
        feedback: patternHits.length > 0 ? `Detected pattern thinking: ${patternHits.join(', ')}.` : `Consider applying ${problem.recommendedPatterns?.slice(0, 2).join(' or ') || 'Strategy/Factory'} where behavior varies.`,
      },
      'Extensibility & Maintainability': {
        ratio: Math.min(1, 0.3 + (hasInterfaces ? 0.35 : 0) + (edges.length >= 2 ? 0.2 : 0) + (combinedText.includes('extens') || combinedText.includes('override') || combinedText.includes('implements') ? 0.15 : 0)),
        feedback: hasInterfaces ? 'Adding new variants requires minimal changes to core orchestrators.' : 'Decouple concrete classes behind interfaces so future requirements remain low-risk.',
      },
      'Code Quality & Unit Tests': {
        ratio: Math.min(1, code.trim() ? 0.2 + codeRatio * 0.8 : 0.25),
        feedback: testResults ? `${testResults.passed}/${testResults.total} structural/contract checks passed.` : 'Include an implementation in the Coding Workspace to earn full code quality points.',
      },
    };

    const breakdown: EvaluationBreakdownItem[] = problem.evaluationRubric.map((r) => {
      const entry = rubricScores[r.criterion] || { ratio: 0.6, feedback: 'Reasonable baseline coverage.' };
      return {
        criterion: r.criterion,
        score: Math.round(r.weight * entry.ratio),
        maxScore: r.weight,
        feedback: entry.feedback,
      };
    });

    const totalScore = breakdown.reduce((s, b) => s + b.score, 0);
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const missingComponents: string[] = [];
    const improvements: string[] = [];

    if (hasInterfaces) strengths.push('Uses interfaces / abstract classes for polymorphism and DIP.');
    else missingComponents.push('Abstraction interface decoupling swappable strategies/policies.');

    if (hasEncap) strengths.push('Encapsulates mutable internal state properly.');
    else weaknesses.push('Internal fields appear exposed or lacking private access modifiers.');

    if (edges.length >= 3) strengths.push('Explicit UML relationships model collaborations across entities.');
    else weaknesses.push('Diagram has limited UML relationships — add cardinality and ownership arrows.');

    if (patternHits.length > 0) strengths.push(`Applied relevant design pattern(s): ${patternHits.join(', ')}.`);
    else improvements.push(`Explore adding ${problem.recommendedPatterns?.slice(0, 2).join(' and ')} to isolate changing rules.`);

    if (!code.trim()) improvements.push('Implement at least the core classes in TypeScript/Python/Java/C++ and run verification.');
    if (!rationale.trim()) improvements.push('Add a brief design rationale explaining concurrency safety and trade-offs.');

    return {
      evaluation: {
        score: totalScore,
        interviewReadiness: Math.min(100, Math.round(totalScore * 0.95 + (rationale.length > 50 ? 5 : 0))),
        breakdown,
        strengths: strengths.length ? strengths : ['Baseline domain modeling started cleanly.'],
        weaknesses: weaknesses.length ? weaknesses : ['Few major structural gaps detected — refine edge cases.'],
        missingComponents,
        architecturalRisks: hasInterfaces ? ['Monitor lock contention under concurrent state updates.'] : ['Tight coupling to concrete classes makes future changes risky.'],
        suggestedImprovements: improvements.length ? improvements : ['Stress-test concurrent edge cases and write unit tests covering invalid state transitions.'],
        warnings: [],
        disclaimer: 'Evaluation applies multi-factor OOP/SOLID heuristics across diagrams, code, and rationale. Multiple valid designs can earn high scores.',
      },
      testResults,
    };
  }

  // ================= HLD EVALUATION =================
  const validation = validateArchitecture(nodes, edges);
  const categories = new Set(nodes.map((n) => (n.data?.category || '').toUpperCase()));
  const types = new Set(nodes.map((n) => (n.data?.componentType || n.type || '').toLowerCase()));

  const hasClient = categories.has('CLIENTS');
  const hasNetwork = categories.has('NETWORK') || types.has('load-balancer') || types.has('api-gateway');
  const hasApp = categories.has('APPLICATION');
  const hasDb = categories.has('DATABASE');
  const hasCache = types.has('redis') || [...types].some((t) => t.includes('cache'));
  const hasMsg = categories.has('MESSAGING');
  const hasObs = types.has('monitoring') || types.has('logging');
  const hasSecurity = types.has('auth-service') || types.has('api-gateway') || types.has('rate-limiter');

  const expectedCats = problem.expectedComponentCategories || ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE'];
  const missingCats = expectedCats.filter((c) => !categories.has(c));

  const scaleMentions = ['qps', 'rps', 'dau', 'storage', 'gb', 'tb', 'bandwidth', 'cache', 'latency'].filter((k) => combinedText.includes(k));
  const tradeoffMentions = ['trade', 'consisten', 'availab', 'latency', 'cost', 'failover', 'replica', 'shard', 'partition', 'idempoten'].filter((k) => combinedText.includes(k));

  const rubricMap: Record<string, { ratio: number; feedback: string }> = {
    'Requirement Coverage': {
      ratio: Math.min(1, 0.3 + (expectedCats.length - missingCats.length) / Math.max(1, expectedCats.length) * 0.5 + (rationale.length > 40 ? 0.2 : 0.05)),
      feedback: missingCats.length === 0 ? 'All expected architectural layers are represented.' : `Consider adding layer(s): ${missingCats.join(', ')}.`,
    },
    'Capacity Estimation': {
      ratio: Math.min(1, 0.2 + scaleMentions.length * 0.16),
      feedback: scaleMentions.length >= 3 ? 'Good quantitative scale signals referenced in notes.' : 'Include back-of-the-envelope QPS, storage/day, and cache sizing in Design Notes.',
    },
    'API & Database Design': {
      ratio: Math.min(1, (hasDb ? 0.65 : 0.1) + (combinedText.includes('index') || combinedText.includes('shard') || combinedText.includes('sql') || combinedText.includes('nosql') || combinedText.includes('postgres') || combinedText.includes('cassandra') ? 0.35 : 0.15)),
      feedback: hasDb ? 'Persistent data tier modeled; clarify partitioning/indexing strategy in notes.' : 'No persistent database tier detected on the canvas.',
    },
    'Architecture & Connectivity': {
      ratio: Math.max(0.15, Math.min(1, (validation.summary.healthScore / 100) * 0.7 + (edges.length >= 3 ? 0.3 : edges.length * 0.08))),
      feedback: validation.summary.errors === 0 ? `Flow graph looks sound (${nodes.length} components, ${edges.length} links).` : `Resolve ${validation.summary.errors} critical architecture wiring issue(s).`,
    },
    'Scalability & Performance': {
      ratio: Math.min(1, (hasCache ? 0.35 : 0) + (hasNetwork ? 0.3 : 0) + (hasMsg ? 0.2 : 0) + (hasApp ? 0.15 : 0)),
      feedback: hasCache && hasNetwork ? 'Caching and edge load distribution improve read scalability.' : 'Add Load Balancing and Redis caching (plus CDN/queues where applicable).',
    },
    'Reliability, Fault Tolerance & Security': {
      ratio: Math.min(1, (hasSecurity ? 0.35 : 0) + (hasObs ? 0.25 : 0) + Math.min(0.4, tradeoffMentions.length * 0.1)),
      feedback: hasSecurity ? 'Security boundary modeled cleanly.' : 'Add API Gateway / Auth Service / Rate Limiter and discuss failover trade-offs.',
    },
  };

  const breakdown: EvaluationBreakdownItem[] = problem.evaluationRubric.map((r) => {
    const entry = rubricMap[r.criterion] || { ratio: 0.6, feedback: 'Solid baseline.' };
    return {
      criterion: r.criterion,
      score: Math.round(r.weight * entry.ratio),
      maxScore: r.weight,
      feedback: entry.feedback,
    };
  });

  const totalScore = breakdown.reduce((s, b) => s + b.score, 0);
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const missingComponents: string[] = [...missingCats.map((c) => `${c} layer component`)];
  const improvements: string[] = [];

  if (hasClient && hasNetwork && hasApp) strengths.push('Clear end-to-end client -> network -> application request flow.');
  if (hasCache) strengths.push('In-memory cache reduces database read pressure and tail latency.');
  else missingComponents.push('Redis / caching tier for hot read paths');
  if (hasMsg) strengths.push('Async messaging decouples spikes, fan-out, or background jobs.');
  if (hasSecurity) strengths.push('Includes explicit edge authentication / rate-limiting boundary.');
  else improvements.push('Add an API Gateway, Auth Service, or Rate Limiter to protect downstream services.');
  if (!hasObs) improvements.push('Include Monitoring/Logging components to track SLOs, errors, and p99 latency.');

  for (const issue of validation.issues) {
    if (issue.severity === 'error') weaknesses.push(issue.title);
    else if (issue.severity === 'warning') improvements.push(issue.suggestion);
  }
  if (scaleMentions.length < 2) {
    improvements.push('Document back-of-the-envelope capacity estimates (QPS, storage, bandwidth) in your rationale.');
  }

  return {
    evaluation: {
      score: totalScore,
      interviewReadiness: Math.min(100, Math.round(totalScore * 0.92 + (tradeoffMentions.length >= 2 ? 8 : 0))),
      breakdown,
      strengths: strengths.length ? strengths : ['Started structuring core system components.'],
      weaknesses: weaknesses.length ? weaknesses : ['No critical wiring errors detected.'],
      missingComponents,
      architecturalRisks: validation.issues.filter((i) => i.severity !== 'info').map((i) => `${i.title}: ${i.explanation}`),
      suggestedImprovements: [...new Set(improvements)].slice(0, 6),
      warnings: validation.issues,
      disclaimer: 'Multiple architectures can be valid for the same system. This score reflects distributed-systems heuristics across structure, scale, resilience, and reasoning — not similarity to a single reference diagram.',
    },
  };
}
