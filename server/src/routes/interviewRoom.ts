import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { store } from '../services/store.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import {
  buildRoomEvaluationAndPractices,
  buildRoomOpeningMessage,
  getProviderCapability,
  getRoomStages,
  processRoomTurn,
} from '../services/aiInterviewRoom.js';
import { ExperienceLevel, InterviewDifficulty, InterviewRoomSessionRecord, InterviewRoomType } from '../types.js';

const router = Router();

// Landing overview & capability info (never exposes API keys!)
router.get('/overview', requireAuth, (req: AuthRequest, res) => {
  const uid = req.user!.id;
  const sessions = store.data.interviewRoomSessions
    .filter((s) => s.userId === uid)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const completed = sessions.filter((s) => s.status === 'COMPLETED' && s.evaluation);
  const progress = store.data.interviewProgress.find((p) => p.userId === uid) || {
    userId: uid,
    totalInterviews: completed.length,
    avgScore: completed.length ? Math.round(completed.reduce((sum, s) => sum + (s.evaluation?.overallScore || 0), 0) / completed.length) : 0,
    bestScore: completed.length ? Math.max(...completed.map((s) => s.evaluation?.overallScore || 0)) : 0,
    lastScore: completed[0]?.evaluation?.overallScore,
    totalTokensUsed: sessions.reduce((sum, s) => sum + (s.tokensUsed || 0), 0),
    practicesCompleted: store.data.recommendedPractices.filter((p) => p.userId === uid && p.status === 'COMPLETED').length,
    updatedAt: new Date().toISOString(),
  };

  const skillProfiles = store.data.studentSkillProfiles
    .filter((p) => p.userId === uid)
    .sort((a, b) => a.masteryScore - b.masteryScore);

  const recommendedPractices = store.data.recommendedPractices
    .filter((p) => p.userId === uid)
    .sort((a, b) => (a.status === 'PENDING' ? -1 : 1) - (b.status === 'PENDING' ? -1 : 1) || b.createdAt.localeCompare(a.createdAt));

  const performanceTrend = completed
    .slice(0, 10)
    .reverse()
    .map((s, idx) => ({
      attempt: `#${idx + 1}`,
      title: s.problemTitle,
      type: s.interviewType,
      score: s.evaluation?.overallScore || 0,
      date: new Date(s.updatedAt).toLocaleDateString(),
    }));

  res.json({
    provider: getProviderCapability(),
    progress,
    skillProfiles,
    recommendedPractices: recommendedPractices.slice(0, 12),
    performanceTrend,
    recentSessions: sessions.slice(0, 8).map((s) => ({
      id: s.id,
      problemTitle: s.problemTitle,
      interviewType: s.interviewType,
      difficulty: s.difficulty,
      plannedMins: s.plannedMins,
      durationSecs: s.durationSecs,
      status: s.status,
      score: s.evaluation?.overallScore,
      weakAreas: s.evaluation?.conceptsToImprove || [],
      practicesDone: store.data.recommendedPractices.filter((p) => p.sessionId === s.id && p.status === 'COMPLETED').length,
      practicesTotal: store.data.recommendedPractices.filter((p) => p.sessionId === s.id).length,
      createdAt: s.createdAt,
    })),
    problems: store.data.problems.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      difficulty: p.difficulty,
    })),
  });
});

router.get('/history', requireAuth, (req: AuthRequest, res) => {
  const uid = req.user!.id;
  const sessions = store.data.interviewRoomSessions
    .filter((s) => s.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => ({
      id: s.id,
      problemTitle: s.problemTitle,
      problemSlug: s.problemSlug,
      interviewType: s.interviewType,
      difficulty: s.difficulty,
      experienceLevel: s.experienceLevel,
      plannedMins: s.plannedMins,
      durationSecs: s.durationSecs,
      status: s.status,
      score: s.evaluation?.overallScore,
      weakAreas: s.evaluation?.conceptsToImprove || [],
      mistakeCount: s.mistakes.length,
      practicesDone: store.data.recommendedPractices.filter((p) => p.sessionId === s.id && p.status === 'COMPLETED').length,
      practicesTotal: store.data.recommendedPractices.filter((p) => p.sessionId === s.id).length,
      createdAt: s.createdAt,
    }));
  res.json({ sessions });
});

router.post('/start', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    interviewType: z.enum(['LLD', 'HLD', 'MIXED']),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
    durationMins: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60)]),
    experienceLevel: z.enum(['BEGINNER', 'STUDENT', 'EXPERIENCED']),
    problemSlug: z.string().optional(),
    voiceConsent: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid interview configuration.', details: parsed.error.flatten() });
    return;
  }

  const { interviewType, difficulty, durationMins, experienceLevel, problemSlug, voiceConsent } = parsed.data;

  // Pick a matching problem from reusable DesignForge question banks
  const diffTarget = difficulty === 'BEGINNER' ? 'EASY' : difficulty === 'ADVANCED' ? 'HARD' : 'MEDIUM';
  let problem = problemSlug ? store.data.problems.find((p) => p.slug === problemSlug || p.id === problemSlug) : undefined;
  if (!problem) {
    const pool = store.data.problems.filter((p) => (interviewType === 'MIXED' ? true : p.category === interviewType));
    const exactDiff = pool.filter((p) => p.difficulty === diffTarget);
    const chosenPool = exactDiff.length ? exactDiff : pool;
    problem = chosenPool[Math.floor(Math.random() * chosenPool.length)] || store.data.problems[0];
  }

  // Personalized Learning Memory adaptation
  const userProfiles = store.data.studentSkillProfiles.filter((p) => p.userId === req.user!.id);
  const adaptedTopics = userProfiles.filter((p) => p.masteryScore < 65).map((p) => p.topic).slice(0, 3);
  const practicedTopics = userProfiles.filter((p) => p.practiceCompletedCount > 0).map((p) => p.topic).slice(0, 3);

  const stageList = getRoomStages(interviewType as InterviewRoomType);
  const cap = getProviderCapability();
  const now = new Date().toISOString();

  const session: InterviewRoomSessionRecord = {
    id: `room-${crypto.randomUUID()}`,
    userId: req.user!.id,
    problemId: problem.id,
    problemSlug: problem.slug,
    problemTitle: problem.title,
    interviewType: interviewType as InterviewRoomType,
    difficulty: difficulty as InterviewDifficulty,
    experienceLevel: experienceLevel as ExperienceLevel,
    plannedMins: durationMins,
    stageIndex: 0,
    stageName: stageList[0],
    stageList,
    status: 'ACTIVE',
    provider: cap.label,
    providerKind: cap.kind,
    durationSecs: 0,
    tokensUsed: 0,
    maxTurns: durationMins <= 15 ? 10 : durationMins <= 30 ? 16 : 24,
    voiceConsent,
    voiceAccent: 'en-IN',
    voiceRate: 1.15,
    adaptedTopics,
    attachedNodes: problem.starterDiagram?.nodes || [],
    attachedEdges: problem.starterDiagram?.edges || [],
    messages: [
      buildRoomOpeningMessage(problem, interviewType as InterviewRoomType, difficulty as InterviewDifficulty, experienceLevel as ExperienceLevel, adaptedTopics, practicedTopics),
    ],
    stageScores: {},
    mistakes: [],
    recommendedPracticeIds: [],
    createdAt: now,
    updatedAt: now,
  };

  store.data.interviewRoomSessions.unshift(session);
  store.persist();

  res.status(201).json({ session, provider: cap, components: store.data.components });
});

router.get('/:id', requireAuth, (req: AuthRequest, res) => {
  const session = store.data.interviewRoomSessions.find((s) => s.id === req.params.id && s.userId === req.user!.id);
  if (!session) {
    res.status(404).json({ error: 'Interview room session not found.' });
    return;
  }
  const practices = store.data.recommendedPractices.filter((p) => p.sessionId === session.id);
  res.json({ session, practices, provider: getProviderCapability(), components: store.data.components });
});

router.post('/:id/message', requireAuth, async (req: AuthRequest, res) => {
  const session = store.data.interviewRoomSessions.find((s) => s.id === req.params.id && s.userId === req.user!.id);
  if (!session) {
    res.status(404).json({ error: 'Interview room session not found.' });
    return;
  }
  if (session.status !== 'ACTIVE') {
    res.status(400).json({ error: 'This interview session has already ended.' });
    return;
  }
  const candidateTurns = session.messages.filter((m) => m.role === 'candidate').length;
  if (candidateTurns >= session.maxTurns) {
    res.status(429).json({ error: `Session turn limit (${session.maxTurns}) reached to keep student usage sustainable. Please click End Interview to generate your report.` });
    return;
  }
  const schema = z.object({
    content: z.string().min(1).max(4000),
    durationSecs: z.number().min(0).optional(),
    inputMode: z.enum(['text', 'voice']).default('text'),
    nodes: z.array(z.any()).optional(),
    edges: z.array(z.any()).optional(),
    voiceAccent: z.string().max(20).optional(),
    voiceRate: z.number().min(0.5).max(2.5).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Response text cannot be empty.' });
    return;
  }
  const problem = store.data.problems.find((p) => p.id === session.problemId);
  if (!problem) {
    res.status(404).json({ error: 'Linked problem not found.' });
    return;
  }

  if (parsed.data.durationSecs !== undefined) session.durationSecs = parsed.data.durationSecs;
  if (Array.isArray(parsed.data.nodes)) session.attachedNodes = parsed.data.nodes;
  if (Array.isArray(parsed.data.edges)) session.attachedEdges = parsed.data.edges;
  if (parsed.data.voiceAccent) session.voiceAccent = parsed.data.voiceAccent;
  if (parsed.data.voiceRate) session.voiceRate = parsed.data.voiceRate;
  await processRoomTurn(session, problem, parsed.data.content, parsed.data.inputMode);
  store.persist();

  res.json({ session, turnsUsed: candidateTurns + 1, maxTurns: session.maxTurns });
});

router.post('/:id/end', requireAuth, (req: AuthRequest, res) => {
  const session = store.data.interviewRoomSessions.find((s) => s.id === req.params.id && s.userId === req.user!.id);
  if (!session) {
    res.status(404).json({ error: 'Interview room session not found.' });
    return;
  }
  const problem = store.data.problems.find((p) => p.id === session.problemId);
  if (!problem) {
    res.status(404).json({ error: 'Linked problem not found.' });
    return;
  }

  if (req.body?.durationSecs !== undefined && Number.isFinite(Number(req.body.durationSecs))) {
    session.durationSecs = Math.max(0, Number(req.body.durationSecs));
  }
  if (Array.isArray(req.body?.nodes)) session.attachedNodes = req.body.nodes;
  if (Array.isArray(req.body?.edges)) session.attachedEdges = req.body.edges;

  if (session.status !== 'COMPLETED') {
    const existingProfiles = store.data.studentSkillProfiles.filter((p) => p.userId === req.user!.id);
    const { evaluation, practices, updatedProfiles } = buildRoomEvaluationAndPractices(session, problem, existingProfiles);

    session.status = 'COMPLETED';
    session.stageIndex = session.stageList.length - 1;
    session.stageName = session.stageList[session.stageIndex];
    session.evaluation = evaluation;
    session.recommendedPracticeIds = practices.map((p) => p.id);
    session.updatedAt = new Date().toISOString();

    store.data.recommendedPractices.unshift(...practices);

    // Upsert skill profiles
    for (const up of updatedProfiles) {
      const idx = store.data.studentSkillProfiles.findIndex((p) => p.userId === up.userId && p.topic === up.topic);
      if (idx >= 0) store.data.studentSkillProfiles[idx] = up;
      else store.data.studentSkillProfiles.push(up);
    }

    // Update InterviewProgress aggregate
    const userCompleted = store.data.interviewRoomSessions.filter((s) => s.userId === req.user!.id && s.status === 'COMPLETED' && s.evaluation);
    const avgScore = userCompleted.length ? Math.round(userCompleted.reduce((sum, s) => sum + (s.evaluation?.overallScore || 0), 0) / userCompleted.length) : evaluation.overallScore;
    const bestScore = Math.max(...userCompleted.map((s) => s.evaluation?.overallScore || 0), evaluation.overallScore);
    const totalTokens = store.data.interviewRoomSessions.filter((s) => s.userId === req.user!.id).reduce((sum, s) => sum + s.tokensUsed, 0);
    const pIdx = store.data.interviewProgress.findIndex((p) => p.userId === req.user!.id);
    const prog = {
      userId: req.user!.id,
      totalInterviews: userCompleted.length,
      avgScore,
      bestScore,
      lastScore: evaluation.overallScore,
      totalTokensUsed: totalTokens,
      practicesCompleted: store.data.recommendedPractices.filter((p) => p.userId === req.user!.id && p.status === 'COMPLETED').length,
      updatedAt: new Date().toISOString(),
    };
    if (pIdx >= 0) store.data.interviewProgress[pIdx] = prog;
    else store.data.interviewProgress.push(prog);

    // Award XP cleanly using existing store reward system
    store.awardXp(req.user!.id, 220, `Completed AI Interview Room: ${session.problemTitle}`, 'INTERVIEW', {
      activityType: 'INTERVIEW',
      title: `AI Interview Room (${session.interviewType}): ${session.problemTitle}`,
      problemId: session.problemId,
      score: evaluation.overallScore,
    });
  }

  const practices = store.data.recommendedPractices.filter((p) => p.sessionId === session.id);
  res.json({ session, practices });
});

router.post('/practice/:practiceId/complete', requireAuth, (req: AuthRequest, res) => {
  const practice = store.data.recommendedPractices.find((p) => p.id === req.params.practiceId && p.userId === req.user!.id);
  if (!practice) {
    res.status(404).json({ error: 'Practice task not found.' });
    return;
  }
  if (practice.status !== 'COMPLETED') {
    const now = new Date().toISOString();
    practice.status = 'COMPLETED';
    practice.completedAt = now;

    // Improve student skill profile when practice is completed!
    const prof = store.data.studentSkillProfiles.find((p) => p.userId === req.user!.id && p.topic === practice.topic);
    if (prof) {
      prof.practiceCompletedCount += 1;
      prof.masteryScore = Math.min(98, prof.masteryScore + 12);
      prof.trend = 'improving';
      prof.lastAssessedAt = now;
    }

    const prog = store.data.interviewProgress.find((p) => p.userId === req.user!.id);
    if (prog) {
      prog.practicesCompleted = store.data.recommendedPractices.filter((p) => p.userId === req.user!.id && p.status === 'COMPLETED').length;
      prog.updatedAt = now;
    }

    store.awardXp(req.user!.id, 80, `Completed weak-area practice: ${practice.topic}`, 'PRACTICE', {
      activityType: practice.labType === 'LLD' ? 'LLD_EVAL' : 'HLD_EVAL',
      title: `Practiced Weak Area: ${practice.topic}`,
    });
  }
  res.json({ ok: true, practice });
});

// Privacy control: allow students to delete transcripts & interview sessions completely
router.delete('/:id', requireAuth, (req: AuthRequest, res) => {
  const idx = store.data.interviewRoomSessions.findIndex((s) => s.id === req.params.id && s.userId === req.user!.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }
  const sid = store.data.interviewRoomSessions[idx].id;
  store.data.interviewRoomSessions.splice(idx, 1);
  store.data.recommendedPractices = store.data.recommendedPractices.filter((p) => p.sessionId !== sid);
  store.persist();
  res.json({ ok: true, message: 'Interview session and transcript deleted.' });
});

export default router;
