import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { store } from '../services/store.js';
import { AuthRequest, optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validateArchitecture } from '../services/architectureValidator.js';
import { runSimulation } from '../services/simulator.js';
import { verifyCodeSubmission } from '../services/codeRunner.js';
import { checkPatternSolution } from '../services/patternChecker.js';
import { evaluateSubmission } from '../services/evaluator.js';
import { buildOpeningMessage, finalizeInterview, INTERVIEW_STAGES, processInterviewTurn } from '../services/interviewEngine.js';
import { CodeLanguage, DiagramEdge, DiagramNode, DiagramType, ProblemRecord } from '../types.js';

const router = Router();

// Helper to compute real ranked leaderboard rows with strict tie-breaking.
// System-seeded accounts (e.g. `user-admin`) are excluded so ONLY real registered users appear.
function buildLeaderboardRows(scope: 'all' | 'learners' = 'all', sortBy: 'xp' | 'solved' | 'streak' | 'designs' = 'xp') {
  const realUsers = store.data.users.filter(
    (u) => u.isActive && u.id !== 'user-admin' && (scope === 'all' || u.role !== 'ADMIN')
  );
  const enriched = realUsers.map((u) => {
    const streak = store.computeStreak(u.id);
    u.currentStreak = streak.currentStreak;
    u.longestStreak = streak.longestStreak;
    const savedDesigns = store.data.designs.filter((d) => d.userId === u.id).length;
    const classicDone = store.data.interviews.filter((i) => i.userId === u.id && i.status === 'COMPLETED').length;
    const roomDone = store.data.interviewRoomSessions.filter((i) => i.userId === u.id && i.status === 'COMPLETED').length;
    const scored = store.data.practiceHistory.filter((h) => h.userId === u.id && typeof h.score === 'number');
    const avgScore = scored.length ? Math.round(scored.reduce((s, h) => s + (h.score || 0), 0) / scored.length) : 0;
    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      title: u.title,
      role: u.role,
      totalXp: u.totalXp,
      level: u.level,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalActiveDays: streak.totalActiveDays,
      activeToday: streak.activeToday,
      completedProblems: u.completedProblems.length,
      completedCount: u.completedProblems.length,
      completedLessons: u.completedLessons.length,
      completedPatterns: (u.completedPatterns || []).length,
      savedDesigns,
      interviewsCompleted: classicDone + roomDone,
      avgScore,
      lastActiveAt: u.lastActiveAt,
      joinedAt: u.createdAt,
    };
  });

  enriched.sort((a, b) => {
    if (sortBy === 'solved') {
      if (b.completedProblems !== a.completedProblems) return b.completedProblems - a.completedProblems;
    } else if (sortBy === 'streak') {
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
    } else if (sortBy === 'designs') {
      if (b.savedDesigns !== a.savedDesigns) return b.savedDesigns - a.savedDesigns;
    }
    if (b.totalXp !== a.totalXp) return b.totalXp - a.totalXp;
    if (b.completedProblems !== a.completedProblems) return b.completedProblems - a.completedProblems;
    if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
    if (b.savedDesigns !== a.savedDesigns) return b.savedDesigns - a.savedDesigns;
    return a.joinedAt.localeCompare(b.joinedAt);
  });

  return enriched.map((row, idx) => ({ rank: idx + 1, ...row }));
}

// ==================== DASHBOARD ====================
router.get('/dashboard', optionalAuth, (req: AuthRequest, res) => {
  const user = req.user || null;
  const uid = user?.id;
  const lldProblems = store.data.problems.filter((p) => p.category === 'LLD');
  const hldProblems = store.data.problems.filter((p) => p.category === 'HLD');
  const totalLessons = store.data.topics.reduce((s, t) => s + t.modules.reduce((ms, m) => ms + m.lessons.length, 0), 0);
  const dailyChallenges = store.data.problems.filter((p) => p.isDailyChallenge).map((p) => ({
    id: p.id, slug: p.slug, title: p.title, category: p.category, difficulty: p.difficulty, xpReward: p.xpReward, estimatedMins: p.estimatedMins, statement: p.statement,
  }));
  const leaderboard = buildLeaderboardRows('all', 'xp').slice(0, 5);

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const last7Keys: { key: string; day: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setHours(0, 0, 0, 0);
    dt.setDate(dt.getDate() - i);
    last7Keys.push({ key: dt.toISOString().slice(0, 10), day: dayLabels[dt.getDay()] });
  }

  if (!user || !uid) {
    res.json({
      isAuthenticated: false,
      stats: {
        completedProblems: 0,
        totalProblems: store.data.problems.length,
        lldTotal: lldProblems.length,
        hldTotal: hldProblems.length,
        completedLessons: 0,
        totalLessons,
        completedPatterns: 0,
        totalPatterns: store.data.patterns.length,
        avgScore: 0,
        totalXp: 0,
        level: 1,
        currentStreak: 0,
        savedDesignsCount: 0,
        interviewsCompleted: 0,
        achievementsUnlocked: 0,
        achievementsTotal: store.data.achievements.length,
      },
      weakConcepts: [],
      recentHistory: [],
      recentDesigns: [],
      dailyChallenges,
      leaderboard,
      weeklyActivity: last7Keys.map((d) => ({ day: d.day, xp: 0, designs: 0 })),
      skillBreakdown: [
        { skill: 'OOP & SOLID', score: 0 },
        { skill: 'Design Patterns', score: 0 },
        { skill: 'HLD Scaling', score: 0 },
        { skill: 'Databases', score: 0 },
        { skill: 'Resilience', score: 0 },
        { skill: 'Interviews', score: 0 },
      ],
    });
    return;
  }

  const userHistory = store.data.practiceHistory.filter((h) => h.userId === uid);
  const scored = userHistory.filter((h) => typeof h.score === 'number');
  const avgScore = scored.length ? Math.round(scored.reduce((s, h) => s + (h.score || 0), 0) / scored.length) : 0;
  const recentDesigns = store.data.designs
    .filter((d) => d.userId === uid)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6)
    .map((d) => ({ id: d.id, title: d.title, diagramType: d.diagramType, nodeCount: d.nodes.length, edgeCount: d.edges.length, updatedAt: d.updatedAt, problemId: d.problemId, isPublic: d.isPublic }));
  const unlockedIds = new Set(store.data.userAchievements.filter((ua) => ua.userId === uid).map((ua) => ua.achievementId));

  // Real last-7-day XP and design counts strictly for this user
  const xpByDay = new Map<string, number>();
  for (const tx of store.data.xpTransactions.filter((t) => t.userId === uid)) {
    const key = tx.createdAt.slice(0, 10);
    xpByDay.set(key, (xpByDay.get(key) || 0) + tx.amount);
  }
  const designsByDay = new Map<string, number>();
  for (const d of store.data.designs.filter((x) => x.userId === uid)) {
    const key = d.createdAt.slice(0, 10);
    designsByDay.set(key, (designsByDay.get(key) || 0) + 1);
  }
  const weeklyActivity = last7Keys.map((d) => ({
    day: d.day,
    xp: xpByDay.get(d.key) || 0,
    designs: designsByDay.get(d.key) || 0,
  }));

  // Real competency radar derived from this user's own progress
  const lldEvals = userHistory.filter((h) => h.activityType === 'LLD_EVAL' && typeof h.score === 'number');
  const hldEvals = userHistory.filter((h) => h.activityType === 'HLD_EVAL' && typeof h.score === 'number');
  const sims = userHistory.filter((h) => h.activityType === 'SIMULATION').length;
  const interviewsDone =
    store.data.interviews.filter((i) => i.userId === uid && i.status === 'COMPLETED').length +
    store.data.interviewRoomSessions.filter((i) => i.userId === uid && i.status === 'COMPLETED').length;
  const roomScores = store.data.interviewRoomSessions
    .filter((i) => i.userId === uid && i.status === 'COMPLETED' && i.evaluation?.overallScore !== undefined)
    .map((i) => i.evaluation!.overallScore);
  const classicScores = store.data.interviews
    .filter((i) => i.userId === uid && i.status === 'COMPLETED' && typeof i.score === 'number')
    .map((i) => i.score!);
  const allIntScores = [...roomScores, ...classicScores];
  const avgIntScore = allIntScores.length ? Math.round(allIntScores.reduce((a, b) => a + b, 0) / allIntScores.length) : 0;
  const avgLld = lldEvals.length ? Math.round(lldEvals.reduce((a, b) => a + (b.score || 0), 0) / lldEvals.length) : 0;
  const avgHld = hldEvals.length ? Math.round(hldEvals.reduce((a, b) => a + (b.score || 0), 0) / hldEvals.length) : 0;
  const streak = store.computeStreak(uid);
  user.currentStreak = streak.currentStreak;
  user.longestStreak = streak.longestStreak;

  res.json({
    isAuthenticated: true,
    stats: {
      completedProblems: user.completedProblems.length,
      totalProblems: store.data.problems.length,
      lldTotal: lldProblems.length,
      hldTotal: hldProblems.length,
      completedLessons: user.completedLessons.length,
      totalLessons,
      completedPatterns: (user.completedPatterns || []).length,
      totalPatterns: store.data.patterns.length,
      avgScore,
      totalXp: user.totalXp,
      level: user.level,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalActiveDays: streak.totalActiveDays,
      activeToday: streak.activeToday,
      savedDesignsCount: store.data.designs.filter((d) => d.userId === uid).length,
      interviewsCompleted: interviewsDone,
      achievementsUnlocked: unlockedIds.size,
      achievementsTotal: store.data.achievements.length,
    },
    streak,
    weakConcepts: user.weakConcepts || [],
    recentHistory: userHistory.slice(0, 8),
    recentDesigns,
    dailyChallenges,
    leaderboard,
    weeklyActivity,
    skillBreakdown: [
      { skill: 'OOP & SOLID', score: Math.min(100, avgLld || user.completedLessons.length * 12) },
      { skill: 'Design Patterns', score: Math.min(100, Math.round(((user.completedPatterns || []).length / Math.max(1, store.data.patterns.length)) * 100)) },
      { skill: 'HLD Scaling', score: Math.min(100, avgHld) },
      { skill: 'Simulation', score: Math.min(100, sims * 25) },
      { skill: 'Consistency', score: Math.min(100, streak.currentStreak * 15) },
      { skill: 'Interviews', score: Math.min(100, avgIntScore) },
    ],
  });
});

// ==================== COMPONENTS CATALOG ====================
router.get('/components', (_req, res) => {
  res.json({ components: store.data.components });
});

// ==================== PROBLEMS LIBRARY ====================
router.get('/problems', optionalAuth, (req: AuthRequest, res) => {
  const { category, difficulty, search, daily } = req.query;
  let items = store.data.problems;
  if (category === 'LLD' || category === 'HLD') items = items.filter((p) => p.category === category);
  if (difficulty === 'EASY' || difficulty === 'MEDIUM' || difficulty === 'HARD') items = items.filter((p) => p.difficulty === difficulty);
  if (daily === 'true') items = items.filter((p) => p.isDailyChallenge);
  if (typeof search === 'string' && search.trim()) {
    const q = search.toLowerCase();
    items = items.filter((p) => p.title.toLowerCase().includes(q) || p.statement.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)));
  }

  const completed = new Set(req.user?.completedProblems || []);
  const bookmarked = new Set(req.user ? store.data.bookmarks.filter((b) => b.userId === req.user!.id).map((b) => b.problemId) : []);

  res.json({
    problems: items.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      difficulty: p.difficulty,
      tags: p.tags,
      estimatedMins: p.estimatedMins,
      xpReward: p.xpReward,
      isDailyChallenge: p.isDailyChallenge,
      statement: p.statement,
      completed: completed.has(p.id),
      bookmarked: bookmarked.has(p.id),
    })),
  });
});

router.get('/problems/:idOrSlug', optionalAuth, (req: AuthRequest, res) => {
  const idOrSlug = String(req.params.idOrSlug);
  const problem = store.data.problems.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
  if (!problem) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }
  const revealSolution = req.query.revealSolution === 'true';
  const hasAttempted = req.user
    ? store.data.submissions.some((s) => s.userId === req.user!.id && s.problemId === problem.id)
    : false;
  const bookmarked = req.user
    ? store.data.bookmarks.some((b) => b.userId === req.user!.id && b.problemId === problem.id)
    : false;

  res.json({
    problem: {
      ...problem,
      referenceSolution: revealSolution || hasAttempted ? problem.referenceSolution : {
        summary: 'Attempt and evaluate your design first to unlock the full reference architecture, or click "Reveal Reference" when you are ready.',
        diagram: { nodes: [], edges: [] },
        keyDecisions: [],
        locked: true,
      },
      bookmarked,
      hasAttempted,
    },
  });
});

router.post('/problems/:id/bookmark', requireAuth, (req: AuthRequest, res) => {
  const problem = store.data.problems.find((p) => p.id === req.params.id || p.slug === req.params.id);
  if (!problem) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }
  const idx = store.data.bookmarks.findIndex((b) => b.userId === req.user!.id && b.problemId === problem.id);
  if (idx >= 0) {
    store.data.bookmarks.splice(idx, 1);
    store.persist();
    res.json({ bookmarked: false });
  } else {
    store.data.bookmarks.push({ id: crypto.randomUUID(), userId: req.user!.id, problemId: problem.id, createdAt: new Date().toISOString() });
    store.persist();
    res.json({ bookmarked: true });
  }
});

// ==================== DESIGN PATTERNS ====================
router.get('/patterns', (_req, res) => {
  res.json({ patterns: store.data.patterns });
});

router.get('/patterns/:slug', (req, res) => {
  const pat = store.data.patterns.find((p) => p.slug === req.params.slug || p.id === req.params.slug);
  if (!pat) {
    res.status(404).json({ error: 'Design pattern not found.' });
    return;
  }
  res.json({ pattern: pat });
});

router.post('/patterns/:slug/check', optionalAuth, (req: AuthRequest, res) => {
  const pat = store.data.patterns.find((p) => p.slug === req.params.slug || p.id === req.params.slug);
  if (!pat) {
    res.status(404).json({ error: 'Design pattern not found.' });
    return;
  }
  const schema = z.object({
    code: z.string(),
    language: z.enum(['typescript', 'python', 'java', 'cpp']).default('typescript'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide code and a valid language.' });
    return;
  }
  const result = checkPatternSolution(pat, parsed.data.code, parsed.data.language as CodeLanguage);
  if (req.user && result.passed) {
    const completed = req.user.completedPatterns || [];
    if (!completed.includes(pat.slug)) {
      completed.push(pat.slug);
      req.user.completedPatterns = completed;
      store.awardXp(req.user.id, 40, `Mastered pattern: ${pat.name}`, 'PATTERN', {
        activityType: 'PATTERN',
        title: `Pattern Verified: ${pat.name} (${parsed.data.language})`,
        score: result.score,
      });
      result.xpEarned = 40;
    }
  }
  res.json(result);
});

// ==================== ROADMAPS & LESSONS ====================
router.get('/roadmaps', optionalAuth, (req: AuthRequest, res) => {
  const track = req.query.track;
  let topics = store.data.topics;
  if (track === 'LLD' || track === 'HLD') topics = topics.filter((t) => t.track === track);
  const completedSet = new Set(req.user?.completedLessons || []);
  res.json({
    topics: [...topics].sort((a, b) => a.orderIndex - b.orderIndex),
    completedLessons: Array.from(completedSet),
  });
});

router.post('/lessons/:lessonId/complete', requireAuth, (req: AuthRequest, res) => {
  const lessonId = String(req.params.lessonId);
  let foundLesson = null as null | { id: string; title: string; xpReward: number };
  for (const t of store.data.topics) {
    for (const m of t.modules) {
      const l = m.lessons.find((x) => x.id === lessonId);
      if (l) foundLesson = l;
    }
  }
  if (!foundLesson) {
    res.status(404).json({ error: 'Lesson not found.' });
    return;
  }
  const user = req.user!;
  if (!user.completedLessons.includes(lessonId)) {
    user.completedLessons.push(lessonId);
    store.awardXp(user.id, foundLesson.xpReward, `Completed lesson: ${foundLesson.title}`, 'LESSON', {
      activityType: 'LESSON',
      title: `Completed: ${foundLesson.title}`,
    });
  }
  res.json({ ok: true, completedLessons: user.completedLessons, totalXp: user.totalXp, level: user.level });
});

// ==================== USER DESIGNS (CRUD + VERSIONS + SHARE) ====================
const saveDesignSchema = z.object({
  id: z.string().optional(),
  problemId: z.string().nullable().optional(),
  title: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  diagramType: z.enum(['CLASS', 'OBJECT', 'SEQUENCE', 'ACTIVITY', 'STATE', 'ARCHITECTURE']).default('ARCHITECTURE'),
  viewport: z.object({ x: z.number(), y: z.number(), zoom: z.number() }).optional(),
  nodes: z.array(z.any()),
  edges: z.array(z.any()),
  codeSnippets: z.record(z.string()).optional(),
  notes: z.string().max(8000).optional(),
  versionLabel: z.string().max(120).optional(),
  isPublic: z.boolean().optional(),
});

router.get('/designs', requireAuth, (req: AuthRequest, res) => {
  const designs = store.data.designs
    .filter((d) => d.userId === req.user!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ designs });
});

router.get('/designs/share/:shareToken', (req, res) => {
  const d = store.data.designs.find((x) => x.shareToken === req.params.shareToken && x.isPublic);
  if (!d) {
    res.status(404).json({ error: 'Shared design not found or not public.' });
    return;
  }
  res.json({ design: d });
});

router.get('/designs/:id', optionalAuth, (req: AuthRequest, res) => {
  const d = store.data.designs.find((x) => x.id === req.params.id);
  if (!d) {
    res.status(404).json({ error: 'Design not found.' });
    return;
  }
  if (!d.isPublic && (!req.user || (d.userId !== req.user.id && req.user.role !== 'ADMIN'))) {
    res.status(403).json({ error: 'You do not have access to this private design.' });
    return;
  }
  res.json({ design: d });
});

router.post('/designs', requireAuth, (req: AuthRequest, res) => {
  const parsed = saveDesignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid design payload', details: parsed.error.flatten() });
    return;
  }
  const b = parsed.data;
  const now = new Date().toISOString();
  const vp = b.viewport || { x: 0, y: 0, zoom: 1 };

  if (b.id) {
    const existing = store.data.designs.find((d) => d.id === b.id && d.userId === req.user!.id);
    if (!existing) {
      res.status(404).json({ error: 'Design not found.' });
      return;
    }
    existing.title = b.title;
    existing.description = b.description ?? existing.description;
    existing.diagramType = b.diagramType as DiagramType;
    existing.viewport = vp;
    existing.nodes = b.nodes as DiagramNode[];
    existing.edges = b.edges as DiagramEdge[];
    if (b.codeSnippets) existing.codeSnippets = b.codeSnippets;
    if (b.notes !== undefined) existing.notes = b.notes;
    if (b.isPublic !== undefined) existing.isPublic = b.isPublic;
    existing.updatedAt = now;
    const nextVer = (existing.versions[existing.versions.length - 1]?.version || 0) + 1;
    existing.versions.push({
      id: crypto.randomUUID(),
      version: nextVer,
      label: b.versionLabel || `Snapshot v${nextVer}`,
      nodes: JSON.parse(JSON.stringify(b.nodes)),
      edges: JSON.parse(JSON.stringify(b.edges)),
      viewport: vp,
      createdAt: now,
    });
    if (existing.versions.length > 20) existing.versions = existing.versions.slice(-20);
    store.persist();
    res.json({ design: existing });
    return;
  }

  const created = {
    id: `design-${crypto.randomUUID()}`,
    userId: req.user!.id,
    problemId: b.problemId || null,
    title: b.title,
    description: b.description || '',
    diagramType: b.diagramType as DiagramType,
    shareToken: crypto.randomBytes(6).toString('hex'),
    isPublic: b.isPublic ?? false,
    viewport: vp,
    nodes: b.nodes as DiagramNode[],
    edges: b.edges as DiagramEdge[],
    codeSnippets: b.codeSnippets || {},
    notes: b.notes || '',
    versions: [
      {
        id: crypto.randomUUID(),
        version: 1,
        label: b.versionLabel || 'Initial save',
        nodes: JSON.parse(JSON.stringify(b.nodes)),
        edges: JSON.parse(JSON.stringify(b.edges)),
        viewport: vp,
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  store.data.designs.push(created);
  store.awardXp(req.user!.id, 25, `Saved design: ${created.title}`, 'DESIGN', {
    activityType: 'DESIGN_SAVED',
    title: `Saved: ${created.title}`,
    problemId: created.problemId,
  });
  res.status(201).json({ design: created });
});

router.patch('/designs/:id/visibility', requireAuth, (req: AuthRequest, res) => {
  const design = store.data.designs.find((d) => d.id === req.params.id && (d.userId === req.user!.id || req.user!.role === 'ADMIN'));
  if (!design) {
    res.status(404).json({ error: 'Design not found.' });
    return;
  }
  const schema = z.object({ isPublic: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide isPublic boolean.' });
    return;
  }
  design.isPublic = parsed.data.isPublic;
  design.updatedAt = new Date().toISOString();
  store.persist();
  res.json({ design });
});

router.delete('/designs/:id', requireAuth, (req: AuthRequest, res) => {
  const idx = store.data.designs.findIndex((d) => d.id === req.params.id && (d.userId === req.user!.id || req.user!.role === 'ADMIN'));
  if (idx < 0) {
    res.status(404).json({ error: 'Design not found.' });
    return;
  }
  store.data.designs.splice(idx, 1);
  store.persist();
  res.json({ ok: true });
});

// ==================== VALIDATE ARCHITECTURE ====================
router.post('/validate', (req, res) => {
  const schema = z.object({ nodes: z.array(z.any()), edges: z.array(z.any()) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide nodes and edges arrays.' });
    return;
  }
  res.json(validateArchitecture(parsed.data.nodes as DiagramNode[], parsed.data.edges as DiagramEdge[]));
});

// ==================== SYSTEM DESIGN SIMULATOR ====================
router.post('/simulate', optionalAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    dailyActiveUsers: z.number().min(1).default(100000),
    requestsPerSecond: z.number().min(1).default(1000),
    readWriteRatio: z.number().min(0).max(100).default(85),
    avgPayloadSizeKb: z.number().min(0.1).default(12),
    databaseSizeGb: z.number().min(1).default(500),
    trafficGrowthPct: z.number().min(0).max(500).default(30),
    cacheHitRatio: z.number().min(0).max(99).default(80),
    numServers: z.number().min(1).max(500).default(4),
    serverCapacityRps: z.number().min(10).default(400),
    networkBandwidthMbps: z.number().min(10).default(1000),
    scenario: z.enum(['normal', 'traffic_10x', 'server_failure', 'db_unavailable', 'cache_disabled', 'queue_overloaded']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid simulation parameters', details: parsed.error.flatten() });
    return;
  }
  const result = runSimulation(parsed.data);
  if (req.user && parsed.data.scenario && parsed.data.scenario !== 'normal') {
    store.awardXp(req.user.id, 20, `Ran chaos scenario: ${parsed.data.scenario}`, 'SIMULATION', {
      activityType: 'SIMULATION',
      title: `Simulator Scenario: ${parsed.data.scenario.replace(/_/g, ' ')}`,
    });
  }
  res.json(result);
});

// ==================== SAFE CODE RUNNER ====================
router.post('/code/run', optionalAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    code: z.string(),
    language: z.enum(['typescript', 'python', 'java', 'cpp']),
    problemId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid code run request.' });
    return;
  }
  const problem = parsed.data.problemId
    ? store.data.problems.find((p) => p.id === parsed.data.problemId || p.slug === parsed.data.problemId)
    : null;
  const result = await verifyCodeSubmission(parsed.data.code, parsed.data.language as CodeLanguage, problem);
  if (req.user) {
    store.awardXp(req.user.id, 10, `Code check (${parsed.data.language}): ${problem?.title || 'Sandbox'}`, 'CODE_RUN', {
      problemId: problem?.id,
      activityType: 'CODE_RUN',
      title: `Code check (${parsed.data.language}): ${problem?.title || 'Sandbox'}`,
      score: Math.round((result.passed / Math.max(1, result.total)) * 100),
    });
  }
  res.json(result);
});

// ==================== EVALUATION ENGINE ====================
router.post('/evaluate', optionalAuth, async (req: AuthRequest, res) => {
  const schema = z.object({
    problemId: z.string(),
    nodes: z.array(z.any()).default([]),
    edges: z.array(z.any()).default([]),
    code: z.string().optional(),
    language: z.enum(['typescript', 'python', 'java', 'cpp']).optional(),
    rationale: z.string().optional(),
    designId: z.string().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid evaluation payload.' });
    return;
  }
  const problem = store.data.problems.find((p) => p.id === parsed.data.problemId || p.slug === parsed.data.problemId);
  if (!problem) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }

  const out = await evaluateSubmission({
    problem,
    nodes: parsed.data.nodes as DiagramNode[],
    edges: parsed.data.edges as DiagramEdge[],
    code: parsed.data.code,
    language: parsed.data.language as CodeLanguage,
    rationale: parsed.data.rationale,
  });

  if (req.user) {
    const submission = {
      id: `sub-${crypto.randomUUID()}`,
      userId: req.user.id,
      problemId: problem.id,
      designId: parsed.data.designId || null,
      language: parsed.data.language as CodeLanguage,
      code: parsed.data.code,
      diagramData: { nodes: parsed.data.nodes as DiagramNode[], edges: parsed.data.edges as DiagramEdge[] },
      rationale: parsed.data.rationale,
      testResults: out.testResults,
      evaluation: out.evaluation,
      createdAt: new Date().toISOString(),
    };
    store.data.submissions.unshift(submission);
    const passedThreshold = out.evaluation.score >= 60;
    const alreadyDone = req.user.completedProblems.includes(problem.id);
    if (passedThreshold && !alreadyDone) {
      req.user.completedProblems.push(problem.id);
    }
    const xpAward = !passedThreshold ? 20 : alreadyDone ? 40 : problem.xpReward;
    store.awardXp(
      req.user.id,
      xpAward,
      `Evaluated ${problem.title} (${out.evaluation.score}/100)`,
      problem.category,
      {
        activityType: problem.category === 'LLD' ? 'LLD_EVAL' : 'HLD_EVAL',
        title: `${problem.title} (${problem.category}) Evaluated`,
        problemId: problem.id,
        score: out.evaluation.score,
      }
    );
  }

  res.json(out);
});

// ==================== INTERVIEW SIMULATOR ====================
router.get('/interviews', requireAuth, (req: AuthRequest, res) => {
  const sessions = store.data.interviews
    .filter((i) => i.userId === req.user!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ sessions, stages: INTERVIEW_STAGES });
});

router.post('/interviews/start', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    problemId: z.string(),
    nodes: z.array(z.any()).optional(),
    edges: z.array(z.any()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide problemId.' });
    return;
  }
  const problem = store.data.problems.find((p) => p.id === parsed.data.problemId || p.slug === parsed.data.problemId);
  if (!problem) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }
  const now = new Date().toISOString();
  const session = {
    id: `int-${crypto.randomUUID()}`,
    userId: req.user!.id,
    problemId: problem.id,
    problemTitle: problem.title,
    problemCategory: problem.category,
    stageIndex: 0,
    stageName: INTERVIEW_STAGES[0],
    status: 'ACTIVE' as const,
    provider: 'rule-based-fallback',
    durationSecs: 0,
    messages: [buildOpeningMessage(problem)],
    attachedNodes: (parsed.data.nodes || []) as DiagramNode[],
    attachedEdges: (parsed.data.edges || []) as DiagramEdge[],
    stageScores: {},
    createdAt: now,
    updatedAt: now,
  };
  store.data.interviews.unshift(session);
  store.persist();
  res.status(201).json({ session, stages: INTERVIEW_STAGES });
});

router.post('/interviews/:id/message', requireAuth, async (req: AuthRequest, res) => {
  const session = store.data.interviews.find((i) => i.id === req.params.id && i.userId === req.user!.id);
  if (!session) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }
  const problem = store.data.problems.find((p) => p.id === session.problemId);
  if (!problem) {
    res.status(404).json({ error: 'Linked problem not found.' });
    return;
  }
  const schema = z.object({
    content: z.string().min(1).max(4000),
    durationSecs: z.number().optional(),
    nodes: z.array(z.any()).optional(),
    edges: z.array(z.any()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (parsed.data.durationSecs !== undefined) session.durationSecs = parsed.data.durationSecs;
  await processInterviewTurn(
    session,
    problem,
    parsed.data.content,
    parsed.data.nodes as DiagramNode[] | undefined,
    parsed.data.edges as DiagramEdge[] | undefined
  );
  if (session.status === 'COMPLETED' && session.score !== undefined) {
    store.awardXp(req.user!.id, 200, `Completed interview: ${session.problemTitle}`, 'INTERVIEW', {
      activityType: 'INTERVIEW',
      title: `Mock Interview: ${session.problemTitle}`,
      problemId: session.problemId,
      score: session.score,
    });
  } else {
    store.persist();
  }
  res.json({ session, stages: INTERVIEW_STAGES });
});

router.post('/interviews/:id/finish', requireAuth, (req: AuthRequest, res) => {
  const session = store.data.interviews.find((i) => i.id === req.params.id && i.userId === req.user!.id);
  if (!session) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }
  if (session.status !== 'COMPLETED') {
    finalizeInterview(session);
    store.awardXp(req.user!.id, 200, `Completed interview: ${session.problemTitle}`, 'INTERVIEW', {
      activityType: 'INTERVIEW',
      title: `Mock Interview: ${session.problemTitle}`,
      problemId: session.problemId,
      score: session.score,
    });
  }
  res.json({ session, stages: INTERVIEW_STAGES });
});

// ==================== LEADERBOARD, ANALYTICS & PROFILE ACTIVITY ====================
router.get('/leaderboard', optionalAuth, (req: AuthRequest, res) => {
  const scope = req.query.scope === 'learners' ? 'learners' : 'all';
  const sortRaw = String(req.query.sort || 'xp');
  const sortBy = (['xp', 'solved', 'streak', 'designs'].includes(sortRaw) ? sortRaw : 'xp') as 'xp' | 'solved' | 'streak' | 'designs';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const allRanked = buildLeaderboardRows(scope, sortBy);
  const filtered = q
    ? allRanked.filter((r) => r.displayName.toLowerCase().includes(q) || r.username.toLowerCase().includes(q) || (r.title || '').toLowerCase().includes(q))
    : allRanked;

  let me = null;
  if (req.user) {
    const myRow = allRanked.find((r) => r.id === req.user!.id);
    if (myRow) {
      const above = myRow.rank > 1 ? allRanked[myRow.rank - 2] : null;
      const nextLevelXp = myRow.level * 500;
      me = {
        ...myRow,
        totalUsers: allRanked.length,
        xpToNextLevel: Math.max(0, nextLevelXp - myRow.totalXp),
        xpToOvertakeAbove: above ? Math.max(0, above.totalXp - myRow.totalXp + 1) : 0,
      };
    }
  }

  res.json({
    leaderboard: filtered,
    totalUsers: allRanked.length,
    me,
  });
});

router.get('/profile/activity', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!;
  const uid = user.id;

  const userDesigns = store.data.designs
    .filter((d) => d.userId === uid)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((d) => ({
      id: d.id,
      title: d.title,
      diagramType: d.diagramType,
      problemId: d.problemId,
      nodeCount: d.nodes.length,
      edgeCount: d.edges.length,
      versionsCount: d.versions?.length || 1,
      isPublic: d.isPublic,
      shareToken: d.shareToken,
      updatedAt: d.updatedAt,
    }));

  const userHistory = store.data.practiceHistory
    .filter((h) => h.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const userSubmissions = store.data.submissions
    .filter((s) => s.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30)
    .map((s) => {
      const prob = store.data.problems.find((p) => p.id === s.problemId);
      return {
        id: s.id,
        problemId: s.problemId,
        problemTitle: prob?.title || s.problemId,
        problemSlug: prob?.slug || '',
        category: prob?.category || 'LLD',
        language: s.language,
        score: s.evaluation?.score || 0,
        readiness: s.evaluation?.interviewReadiness || 0,
        createdAt: s.createdAt,
      };
    });

  const classicInterviews = store.data.interviews
    .filter((i) => i.userId === uid)
    .map((i) => ({
      id: i.id,
      kind: 'CLASSIC' as const,
      title: i.problemTitle,
      category: i.problemCategory,
      status: i.status,
      score: i.score ?? i.finalReport?.overallScore,
      durationSecs: i.durationSecs || 0,
      createdAt: i.createdAt,
    }));

  const aiRooms = store.data.interviewRoomSessions
    .filter((r) => r.userId === uid)
    .map((r) => ({
      id: r.id,
      kind: 'AI_ROOM' as const,
      title: r.problemTitle,
      category: r.interviewType,
      status: r.status,
      score: r.evaluation?.overallScore,
      durationSecs: r.durationSecs || 0,
      mistakeCount: r.mistakes?.length || 0,
      createdAt: r.createdAt,
    }));

  const recentInterviews = [...aiRooms, ...classicInterviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const xpTransactions = store.data.xpTransactions
    .filter((x) => x.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 40);

  const unlockedMap = new Map(
    store.data.userAchievements
      .filter((ua) => ua.userId === uid)
      .map((ua) => [ua.achievementId, ua.unlockedAt])
  );
  const achievements = store.data.achievements.map((a) => ({
    ...a,
    unlocked: unlockedMap.has(a.id),
    unlockedAt: unlockedMap.get(a.id) || null,
  }));

  const bookmarks = store.data.bookmarks
    .filter((b) => b.userId === uid)
    .map((b) => {
      const prob = store.data.problems.find((p) => p.id === b.problemId);
      return {
        id: b.id,
        problemId: b.problemId,
        title: prob?.title || b.problemId,
        slug: prob?.slug || '',
        category: prob?.category || 'HLD',
        difficulty: prob?.difficulty || 'MEDIUM',
        createdAt: b.createdAt,
      };
    });

  const scoredHistory = userHistory.filter((h) => typeof h.score === 'number');
  const avgScore = scoredHistory.length
    ? Math.round(scoredHistory.reduce((s, h) => s + (h.score || 0), 0) / scoredHistory.length)
    : 0;

  const ranked = buildLeaderboardRows('all', 'xp');
  const myRank = ranked.find((r) => r.id === uid)?.rank || null;
  const streak = store.computeStreak(uid);
  user.currentStreak = streak.currentStreak;
  user.longestStreak = streak.longestStreak;

  res.json({
    summary: {
      designsCount: userDesigns.length,
      submissionsCount: userSubmissions.length,
      interviewsCompleted: recentInterviews.filter((i) => i.status === 'COMPLETED').length,
      totalInterviews: recentInterviews.length,
      problemsCompleted: user.completedProblems.length,
      totalProblems: store.data.problems.length,
      lessonsCompleted: user.completedLessons.length,
      patternsCompleted: (user.completedPatterns || []).length,
      totalPatterns: store.data.patterns.length,
      bookmarksCount: bookmarks.length,
      avgScore,
      achievementsUnlocked: unlockedMap.size,
      achievementsTotal: store.data.achievements.length,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalActiveDays: streak.totalActiveDays,
      activeToday: streak.activeToday,
      rank: myRank,
      totalUsers: ranked.length,
    },
    streak,
    recentHistory: userHistory.slice(0, 50),
    recentDesigns: userDesigns,
    recentSubmissions: userSubmissions,
    recentInterviews,
    xpTransactions,
    achievements,
    bookmarks,
    completedPatterns: user.completedPatterns || [],
    weakConcepts: user.weakConcepts || [],
  });
});

router.get('/analytics', requireAuth, (req: AuthRequest, res) => {
  const uid = req.user!.id;
  const history = store.data.practiceHistory.filter((h) => h.userId === uid);
  const subs = store.data.submissions.filter((s) => s.userId === uid);
  const scoreTrend = history
    .filter((h) => typeof h.score === 'number')
    .slice(0, 12)
    .reverse()
    .map((h, i) => ({ attempt: `#${i + 1}`, title: h.title, score: h.score || 0, type: h.activityType }));
  const unlockedIds = new Set(store.data.userAchievements.filter((ua) => ua.userId === uid).map((ua) => ua.achievementId));
  res.json({
    history,
    submissionsCount: subs.length,
    scoreTrend,
    xpTransactions: store.data.xpTransactions.filter((x) => x.userId === uid).slice(-20).reverse(),
    achievements: store.data.achievements.map((a) => ({ ...a, unlocked: unlockedIds.has(a.id) })),
    weakConcepts: req.user!.weakConcepts,
  });
});

// ==================== ADMIN PANEL (RBAC) ====================
router.get('/admin/overview', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const users = store.data.users;
  const activeUsers = users.filter((u) => u.isActive).length;
  const suspendedUsers = users.length - activeUsers;
  const aiRooms = store.data.interviewRoomSessions;
  const completedRooms = aiRooms.filter((s) => s.status === 'COMPLETED');
  const avgRoomScore = completedRooms.length
    ? Math.round(completedRooms.reduce((sum, s) => sum + (s.evaluation?.overallScore || 0), 0) / completedRooms.length)
    : 0;

  res.json({
    stats: {
      users: users.length,
      activeUsers,
      suspendedUsers,
      admins: users.filter((u) => u.role === 'ADMIN').length,
      problems: store.data.problems.length,
      lldProblems: store.data.problems.filter((p) => p.category === 'LLD').length,
      hldProblems: store.data.problems.filter((p) => p.category === 'HLD').length,
      dailyChallenges: store.data.problems.filter((p) => p.isDailyChallenge).length,
      patterns: store.data.patterns.length,
      designs: store.data.designs.length,
      submissions: store.data.submissions.length,
      interviews: store.data.interviews.length + aiRooms.length,
      aiRoomSessions: aiRooms.length,
      avgRoomScore,
    },
    users: users.map((u) => store.publicUser(u)),
    problems: store.data.problems.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      difficulty: p.difficulty,
      xpReward: p.xpReward,
      isDailyChallenge: p.isDailyChallenge,
      tags: p.tags,
    })),
    patterns: store.data.patterns.map((p) => ({ id: p.id, slug: p.slug, name: p.name, category: p.category, difficulty: p.difficulty })),
    topics: store.data.topics.map((t) => ({ id: t.id, name: t.name, track: t.track, modulesCount: t.modules.length })),
    recentRooms: aiRooms.slice(0, 15).map((r) => ({
      id: r.id,
      problemTitle: r.problemTitle,
      interviewType: r.interviewType,
      difficulty: r.difficulty,
      status: r.status,
      score: r.evaluation?.overallScore,
      tokensUsed: r.tokensUsed,
      mistakeCount: r.mistakes.length,
      createdAt: r.createdAt,
      userEmail: users.find((u) => u.id === r.userId)?.email || 'unknown',
    })),
    system: {
      storageBackend: store.storageBackend,
      nodeEnv: process.env.NODE_ENV || 'development',
      uptimeSecs: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    },
  });
});

router.delete('/admin/problems/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
  const idx = store.data.problems.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }
  store.data.problems.splice(idx, 1);
  store.persist();
  res.json({ ok: true });
});

router.post('/admin/problems', requireAuth, requireRole('ADMIN'), (req, res) => {
  const schema = z.object({
    title: z.string().min(3).max(120),
    category: z.enum(['LLD', 'HLD']),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
    statement: z.string().min(10),
    xpReward: z.number().min(20).max(1000).default(150),
    tags: z.array(z.string()).default(['Custom']),
    isDailyChallenge: z.boolean().default(false),
    functionalReqs: z.array(z.string()).default(['Core workflow supported']),
    nonFunctionalReqs: z.array(z.string()).default(['Scalable & maintainable']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid problem fields', details: parsed.error.flatten() });
    return;
  }
  const p = parsed.data;
  const slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomBytes(2).toString('hex');
  const now = new Date().toISOString();
  const created: ProblemRecord = {
    id: `${p.category.toLowerCase()}-${slug}`,
    slug,
    title: p.title,
    category: p.category,
    difficulty: p.difficulty,
    tags: p.tags,
    estimatedMins: 45,
    xpReward: p.xpReward,
    isDailyChallenge: p.isDailyChallenge,
    statement: p.statement,
    clarificationQs: ['What scale and SLA targets are expected?'],
    functionalReqs: p.functionalReqs,
    nonFunctionalReqs: p.nonFunctionalReqs,
    constraints: ['Clean modularity and fault tolerance'],
    entities: [{ name: 'CoreEntity', responsibility: 'Primary domain entity' }],
    relationships: ['CoreService coordinates domain components'],
    starterDiagram: { nodes: [], edges: [] },
    referenceSolution: { summary: 'Custom admin-authored problem. Multiple valid designs accepted.', diagram: { nodes: [], edges: [] }, keyDecisions: [] },
    bottlenecks: ['Identify read/write hot spots'],
    scalingStrategy: ['Horizontal scaling with caching'],
    failureScenarios: [{ scenario: 'Dependency outage', impact: 'Partial degradation', mitigation: 'Retries + circuit breaker' }],
    tradeoffs: [{ decision: 'Simplicity vs scale', pros: 'Faster delivery', cons: 'Requires iteration at high load' }],
    evaluationRubric: [
      { criterion: 'Requirement Coverage', weight: 25, description: 'Addresses core problem goals' },
      { criterion: 'Architecture & Connectivity', weight: 25, description: 'Clean modular structure' },
      { criterion: 'Scalability & Performance', weight: 25, description: 'Handles growth cleanly' },
      { criterion: 'Reliability, Fault Tolerance & Security', weight: 25, description: 'Resilient & safe design' },
    ],
    createdAt: now,
    updatedAt: now,
  };
  store.data.problems.unshift(created);
  store.persist();
  res.status(201).json({ problem: created });
});

router.patch('/admin/problems/:id/daily', requireAuth, requireRole('ADMIN'), (req, res) => {
  const p = store.data.problems.find((x) => x.id === req.params.id);
  if (!p) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }
  p.isDailyChallenge = !p.isDailyChallenge;
  p.updatedAt = new Date().toISOString();
  store.persist();
  res.json({ problem: p });
});

router.patch('/admin/users/:id/role', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const schema = z.object({ role: z.enum(['USER', 'MODERATOR', 'ADMIN']).optional(), isActive: z.boolean().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role or status payload.' });
    return;
  }
  const u = store.data.users.find((x) => x.id === req.params.id);
  if (!u) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  // Safety guardrail: prevent an admin from locking themselves out
  if (req.user && u.id === req.user.id) {
    if (parsed.data.role && parsed.data.role !== 'ADMIN') {
      res.status(400).json({ error: 'You cannot remove your own ADMIN role.' });
      return;
    }
    if (parsed.data.isActive === false) {
      res.status(400).json({ error: 'You cannot suspend your own account.' });
      return;
    }
  }
  if (parsed.data.role) u.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) u.isActive = parsed.data.isActive;
  u.updatedAt = new Date().toISOString();
  store.persist();
  res.json({ user: store.publicUser(u) });
});

export default router;
