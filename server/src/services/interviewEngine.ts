import { DiagramEdge, DiagramNode, InterviewMessage, InterviewSessionRecord, ProblemRecord } from '../types.js';
import { config } from '../config.js';
import crypto from 'crypto';

export const INTERVIEW_STAGES = [
  'Problem Presentation',
  'Requirement Clarification',
  'Scale Estimation',
  'API Design',
  'Data Modelling',
  'Architecture Design',
  'Design Challenges',
  'Failure Scenarios',
  'Scalability & Bottlenecks',
  'Final Feedback',
];

function makeMsg(role: 'interviewer' | 'candidate' | 'system', stageIndex: number, content: string, feedbackHint?: string): InterviewMessage {
  return {
    id: crypto.randomUUID(),
    role,
    stageIndex,
    stageName: INTERVIEW_STAGES[stageIndex] || 'Interview',
    content,
    feedbackHint,
    timestamp: new Date().toISOString(),
  };
}

export function buildOpeningMessage(problem: ProblemRecord): InterviewMessage {
  const prompt = `Welcome! Today we'll design **${problem.title}** (${problem.category}, ${problem.difficulty}).\n\n> ${problem.statement}\n\nLet's start like a real interview. Before jumping into diagrams, what **clarifying questions** and **functional/non-functional requirements** would you nail down first?`;
  return makeMsg('interviewer', 0, prompt, 'Aim to clarify users, read/write ratio, latency/consistency goals, and scope boundaries.');
}

function evaluateStageAnswer(stageIndex: number, text: string, problem: ProblemRecord, nodes: DiagramNode[]): { score: number; hint: string } {
  const lower = text.toLowerCase();
  const lenScore = Math.min(40, Math.round(text.trim().length / 6));
  const stageKeywords: Record<number, string[]> = {
    0: ['user', 'requirement', 'scope', 'scale', 'latency', 'consisten', 'availab', 'functional'],
    1: ['read', 'write', 'latency', 'availability', 'consistency', 'nfr', 'sla', 'mobile', 'web', 'auth'],
    2: ['dau', 'qps', 'rps', 'gb', 'tb', 'mb', 'bandwidth', 'cache', 'storage', 'peak', 'ratio', 'day'],
    3: ['get', 'post', 'put', 'delete', '/api', 'rest', 'grpc', 'websocket', 'pagination', 'cursor', 'idempoten'],
    4: ['table', 'schema', 'sql', 'nosql', 'postgres', 'cassandra', 'mongo', 'dynamo', 'index', 'shard', 'primary key', 'partition'],
    5: ['gateway', 'load balancer', 'cache', 'redis', 'queue', 'kafka', 'microservice', 'cdn', 'worker', 'db'],
    6: ['trade', 'because', 'pros', 'cons', 'alternative', 'instead', 'consistency', 'cost', 'latency'],
    7: ['fail', 'fallback', 'circuit', 'retry', 'replica', 'standby', 'dlq', 'timeout', 'outage', 'backup'],
    8: ['shard', 'partition', 'autoscale', 'replica', 'cdn', 'cache', 'hot key', 'bottleneck', 'queue', 'region'],
  };
  const kws = stageKeywords[stageIndex] || ['design', 'system'];
  const hits = kws.filter((k) => lower.includes(k)).length;
  const nodeBonus = stageIndex === 5 && nodes.length >= 4 ? 15 : 0;
  const score = Math.min(100, Math.max(30, lenScore + hits * 14 + nodeBonus));
  const missing = kws.filter((k) => !lower.includes(k)).slice(0, 3);
  const hint = hits >= 3 ? 'Strong engineering reasoning!' : `Consider mentioning: ${missing.join(', ')}.`;
  return { score, hint };
}

function buildRuleBasedFollowUp(nextStage: number, problem: ProblemRecord, candidateMsg: string, nodes: DiagramNode[]): string {
  const lower = candidateMsg.toLowerCase();
  const hasCacheNode = nodes.some((n) => (n.data.componentType || '').includes('redis'));
  const hasQueueNode = nodes.some((n) => (n.data.category || '').toUpperCase() === 'MESSAGING');

  switch (nextStage) {
    case 1:
      return `Good opening framing! To keep us aligned on scope for **${problem.title}**, assume core flows include: ${problem.functionalReqs.slice(0, 2).join(' ')}. Now tell me your top **non-functional requirements** (availability, latency, consistency vs availability) and any constraints you'd prioritize.`;
    case 2:
      return `Great requirements. Now let's do **back-of-the-envelope scale estimation**${problem.capacityEstimation ? ` (think around ${problem.capacityEstimation.dau} DAU)` : ''}. Estimate:\n- Average & peak RPS (read vs write)\n- Storage per day / 5 years\n- Approximate bandwidth & cache memory footprint.`;
    case 3:
      return `Nice math. Let's move to **API Design**. List the 2–4 core endpoints or protocols you would expose (REST, gRPC, or WebSocket), key request/response fields, pagination approach, and how you handle idempotency or rate limits.`;
    case 4:
      return `Clear API surface. Next is **Data Modelling**. Which database engine(s) would you choose for ${problem.title} and why? Sketch the core tables/collections, primary keys, indexes, and potential sharding/partition key.`;
    case 5:
      return `Solid data model! Now outline the **High-Level Architecture** (feel free to link/update your canvas too — I currently see **${nodes.length} component(s)** attached). Walk me through a read request and a write request end-to-end.`;
    case 6: {
      if (hasCacheNode || lower.includes('redis') || lower.includes('cache')) {
        return `Let me challenge a decision: you rely on caching. How do you prevent **stale reads**, **hot keys**, or a **cache stampede** when a popular entry expires? What trade-offs did you accept?`;
      }
      if (hasQueueNode || lower.includes('kafka') || lower.includes('queue')) {
        return `Let me challenge a decision: introducing async messaging adds eventual consistency. How do you handle **duplicate deliveries**, **ordering guarantees**, and **poison messages**?`;
      }
      return `Let me challenge your design: why did you pick this architecture over a simpler monolith or alternative database? Explicitly explain at least one major **trade-off** (cost vs latency vs consistency).`;
    }
    case 7:
      return `Now let's test **Failure Scenarios**: suppose your primary database or a core downstream service suddenly becomes unavailable for 5 minutes during peak traffic. What breaks first, what degrades gracefully, and how do you recover without data loss?`;
    case 8:
      return `Traffic just jumped **10x** overnight! Identify the top 2 **bottlenecks** in your design and explain how you would scale compute, storage, caching, and observability to stay within SLOs.`;
    default:
      return `Thanks for walking through the full design of **${problem.title}**! Click **Finish & Generate Report** (or send a brief wrap-up note) to receive your structured evaluation report.`;
  }
}

async function tryExternalLLM(problem: ProblemRecord, stageName: string, messages: InterviewMessage[], nodes: DiagramNode[]): Promise<{ reply: string; provider: string } | null> {
  const sysPrompt = `You are a seasoned Staff Software Engineer conducting a System Design interview for "${problem.title}" (${problem.category}). Current stage: ${stageName}. Keep response concise (max 110 words), ask one sharp follow-up question probing trade-offs, and evaluate reasoning. Attached canvas has ${nodes.length} nodes: ${nodes.slice(0, 12).map((n) => n.data.label).join(', ')}.`;

  if (config.openaiApiKey && (config.aiProvider === 'openai' || config.aiProvider === 'auto')) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.openaiApiKey}` },
        body: JSON.stringify({
          model: config.openaiModel,
          messages: [
            { role: 'system', content: sysPrompt },
            ...messages.slice(-8).map((m) => ({ role: m.role === 'candidate' ? 'user' : 'assistant', content: m.content })),
          ],
          temperature: 0.6,
          max_tokens: 220,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { choices?: { message?: { content?: string } }[] };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { reply: text, provider: `openai:${config.openaiModel}` };
      }
    } catch {
      // Fallback below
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
            contents: [{ role: 'user', parts: [{ text: `${sysPrompt}\n\nRecent transcript:\n${messages.slice(-6).map((m) => `${m.role}: ${m.content}`).join('\n')}` }] }],
          }),
          signal: AbortSignal.timeout(10000),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { reply: text, provider: 'gemini:2.0-flash' };
      }
    } catch {
      // Fallback below
    }
  }

  return null;
}

export async function processInterviewTurn(
  session: InterviewSessionRecord,
  problem: ProblemRecord,
  candidateContent: string,
  attachedNodes?: DiagramNode[],
  attachedEdges?: DiagramEdge[]
): Promise<InterviewSessionRecord> {
  if (attachedNodes) session.attachedNodes = attachedNodes;
  if (attachedEdges) session.attachedEdges = attachedEdges;

  const currentStage = session.stageIndex;
  const candidateMsg = makeMsg('candidate', currentStage, candidateContent);
  session.messages.push(candidateMsg);

  const stageEval = evaluateStageAnswer(currentStage, candidateContent, problem, session.attachedNodes);
  session.stageScores[currentStage] = Math.max(session.stageScores[currentStage] || 0, stageEval.score);

  const nextStage = Math.min(INTERVIEW_STAGES.length - 1, currentStage + 1);
  session.stageIndex = nextStage;
  session.stageName = INTERVIEW_STAGES[nextStage];

  const llm = await tryExternalLLM(problem, session.stageName, session.messages, session.attachedNodes);
  const replyText = llm ? llm.reply : buildRuleBasedFollowUp(nextStage, problem, candidateContent, session.attachedNodes);
  session.provider = llm ? llm.provider : 'rule-based-fallback';

  session.messages.push(makeMsg('interviewer', nextStage, replyText, stageEval.hint));
  session.updatedAt = new Date().toISOString();

  if (nextStage === INTERVIEW_STAGES.length - 1 && session.stageScores[8] !== undefined) {
    return finalizeInterview(session);
  }
  return session;
}

export function finalizeInterview(session: InterviewSessionRecord): InterviewSessionRecord {
  const breakdown = INTERVIEW_STAGES.slice(0, 9).map((stage, i) => {
    const score = session.stageScores[i] ?? 50;
    const comment =
      score >= 80
        ? 'Clear, structured engineering reasoning with concrete trade-offs.'
        : score >= 60
        ? 'Solid foundation; push deeper on edge cases and quantitative justification.'
        : 'Skipped or brief coverage — revisit this stage before live interviews.';
    return { stage, score, comment };
  });

  const overallScore = Math.round(breakdown.reduce((s, b) => s + b.score, 0) / breakdown.length);
  const readiness = overallScore >= 82 ? 'Strong Hire Ready' : overallScore >= 68 ? 'Hire Leaning — Polish Depth' : 'Needs Structured Practice';
  const strengths = breakdown.filter((b) => b.score >= 75).map((b) => `Strong performance in ${b.stage}`);
  const improvements = breakdown.filter((b) => b.score < 70).map((b) => `Deepen reasoning on ${b.stage}`);

  session.status = 'COMPLETED';
  session.stageIndex = INTERVIEW_STAGES.length - 1;
  session.stageName = INTERVIEW_STAGES[session.stageIndex];
  session.score = overallScore;
  session.finalReport = {
    overallScore,
    interviewReadiness: readiness,
    stageBreakdown: breakdown,
    strengths: strengths.length ? strengths : ['Completed full structured interview loop.'],
    improvements: improvements.length ? improvements : ['Practice defending failure mitigations with concrete SLO numbers.'],
    summary: `Interview completed with an overall score of ${overallScore}/100 (${readiness}). Evaluated across ${breakdown.length} reasoning stages using ${session.provider}.`,
  };
  session.updatedAt = new Date().toISOString();
  return session;
}
