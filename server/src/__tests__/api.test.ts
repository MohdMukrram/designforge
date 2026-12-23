import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { store } from '../services/store.js';
import { validateArchitecture } from '../services/architectureValidator.js';
import { runSimulation } from '../services/simulator.js';
import { verifyCodeSubmission } from '../services/codeRunner.js';
import { computeUserStreakFromTimestamps } from '../services/streak.js';

let app: ReturnType<typeof createApp>;
let userToken = '';
let userId = '';
let user2Token = '';
let user2Id = '';
let adminToken = '';

const testSuffix = Date.now().toString(36);
const user1Email = `qa_alice_${testSuffix}@example.com`;
const user1Name = `qa_alice_${testSuffix}`;
const user2Email = `qa_bob_${testSuffix}@example.com`;
const user2Name = `qa_bob_${testSuffix}`;

beforeAll(async () => {
  await store.init();
  app = createApp();
});

afterAll(async () => {
  // Clean up ephemeral QA accounts so local dev data stays spotless
  const ids = new Set([userId, user2Id].filter(Boolean));
  store.data.users = store.data.users.filter((u) => !ids.has(u.id));
  store.data.designs = store.data.designs.filter((d) => !ids.has(d.userId));
  store.data.submissions = store.data.submissions.filter((s) => !ids.has(s.userId));
  store.data.interviews = store.data.interviews.filter((i) => !ids.has(i.userId));
  store.data.practiceHistory = store.data.practiceHistory.filter((h) => !ids.has(h.userId));
  store.data.userAchievements = store.data.userAchievements.filter((a) => !ids.has(a.userId));
  store.data.xpTransactions = store.data.xpTransactions.filter((x) => !ids.has(x.userId));
  store.data.bookmarks = store.data.bookmarks.filter((b) => !ids.has(b.userId));
  store.data.interviewRoomSessions = store.data.interviewRoomSessions.filter((s) => !ids.has(s.userId));
  store.data.studentSkillProfiles = store.data.studentSkillProfiles.filter((s) => !ids.has(s.userId));
  store.data.recommendedPractices = store.data.recommendedPractices.filter((r) => !ids.has(r.userId));
  store.data.interviewProgress = store.data.interviewProgress.filter((p) => !ids.has(p.userId));
  await store.flush();
});

describe('DesignForge Core API & Engines', () => {
  it('returns healthy status with honest backend info', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(['postgresql', 'json-file']).toContain(res.body.storageBackend);
    expect(res.body.codeRunner).toBeDefined();
  });

  it('seeds all 15 LLD and 20 HLD problems + 14 design patterns without legacy demo peers', async () => {
    const lld = await request(app).get('/api/problems?category=LLD');
    const hld = await request(app).get('/api/problems?category=HLD');
    const pats = await request(app).get('/api/patterns');
    const comps = await request(app).get('/api/components');

    expect(lld.body.problems.length).toBeGreaterThanOrEqual(15);
    expect(hld.body.problems.length).toBeGreaterThanOrEqual(20);
    expect(pats.body.patterns.length).toBe(14);
    expect(comps.body.components.length).toBeGreaterThanOrEqual(30);
    expect(store.data.users.some((u) => u.id === 'user-demo')).toBe(false);
  });

  it('never leaks another user data on unauthenticated dashboard requests', async () => {
    const guest = await request(app).get('/api/dashboard');
    expect(guest.status).toBe(200);
    expect(guest.body.isAuthenticated).toBe(false);
    expect(guest.body.stats.totalXp).toBe(0);
    expect(guest.body.stats.savedDesignsCount).toBe(0);
    expect(guest.body.recentDesigns.length).toBe(0);
    expect(guest.body.recentHistory.length).toBe(0);
  });

  it('supports real user signup, RBAC, admin portal isolation, and password checks', async () => {
    const s1 = await request(app).post('/api/auth/signup').send({
      email: user1Email,
      username: user1Name,
      password: 'StrongPassword@1',
      displayName: 'Alice Tester',
    });
    expect(s1.status).toBe(201);
    expect(s1.body.user.currentStreak).toBe(0);
    expect(s1.body.user.longestStreak).toBe(0);
    expect(s1.body.user.totalActiveDays).toBe(0);
    expect(s1.body.user.activeToday).toBe(false);
    userToken = s1.body.token;
    userId = s1.body.user.id;

    // Logging in alone must NOT start a fake streak
    const reLogin = await request(app).post('/api/auth/login').send({ email: user1Email, password: 'StrongPassword@1' });
    expect(reLogin.status).toBe(200);
    expect(reLogin.body.user.currentStreak).toBe(0);
    expect(reLogin.body.user.totalActiveDays).toBe(0);

    const s2 = await request(app).post('/api/auth/signup').send({
      email: user2Email,
      username: user2Name,
      password: 'StrongPassword@2',
      displayName: 'Bob Tester',
    });
    expect(s2.status).toBe(201);
    user2Token = s2.body.token;
    user2Id = s2.body.user.id;

    // Regular user blocked from admin endpoint
    const forbidden = await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    const loginAdmin = await request(app).post('/api/auth/login').send({
      email: process.env.ADMIN_EMAIL || 'admin@designforge.dev',
      password: process.env.ADMIN_PASSWORD || 'AdminForge@123',
    });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.token;

    const adminOverview = await request(app).get('/api/admin/overview').set('Authorization', `Bearer ${adminToken}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.stats.problems).toBeGreaterThanOrEqual(35);

    // Admin portal login rejects regular learner
    const wrongPortal = await request(app).post('/api/auth/login').send({
      email: user1Email,
      password: 'StrongPassword@1',
      portal: 'admin',
    });
    expect(wrongPortal.status).toBe(403);

    // Admin cannot self-demote or suspend themselves
    const selfDemote = await request(app)
      .patch('/api/admin/users/user-admin/role')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'USER' });
    expect(selfDemote.status).toBe(400);

    const selfSuspend = await request(app)
      .patch('/api/admin/users/user-admin/role')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfSuspend.status).toBe(400);

    // Change-password rejects wrong current password cleanly
    const badPw = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ currentPassword: 'WrongPassword!', newPassword: 'NewPassword123' });
    expect(badPw.status).toBe(400);
  });

  it('strictly validates all 14 design pattern code solutions and rejects wrong/spoofed code', async () => {
    // 1. Rejects comment-spoofed / keyword-only junk for Singleton
    const spoofed = await request(app)
      .post('/api/patterns/singleton/check')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        language: 'typescript',
        code: '// class ConfigManager private constructor static instance getInstance() { if (!instance) return instance; }',
      });
    expect(spoofed.status).toBe(200);
    expect(spoofed.body.passed).toBe(false);

    // 2. Rejects syntactically valid non-Singleton class containing keyword inside comment/string
    const wrongLogic = await request(app)
      .post('/api/patterns/singleton/check')
      .send({
        language: 'typescript',
        code: 'class RandomBox { public say() { return "getInstance Singleton private constructor static"; } }',
      });
    expect(wrongLogic.status).toBe(200);
    expect(wrongLogic.body.passed).toBe(false);

    // 3. Rejects short garbage text
    const junk = await request(app)
      .post('/api/patterns/observer/check')
      .send({ language: 'typescript', code: 'hello world observer notify subscribe' });
    expect(junk.status).toBe(200);
    expect(junk.body.passed).toBe(false);

    // 4. Rejects unbalanced braces
    const brokenSyntax = await request(app)
      .post('/api/patterns/singleton/check')
      .send({
        language: 'typescript',
        code: 'class ConfigManager { private static instance: ConfigManager; private constructor() {} public static getInstance() { if (!this.instance) { this.instance = new ConfigManager(); return this.instance; }',
      });
    expect(brokenSyntax.status).toBe(200);
    expect(brokenSyntax.body.passed).toBe(false);

    // 5. All 14 reference TypeScript implementations pass cleanly
    const patterns = store.data.patterns;
    const failedPatterns: string[] = [];
    for (const p of patterns) {
      const res = await request(app)
        .post(`/api/patterns/${p.slug}/check`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ language: 'typescript', code: p.codeSamples.typescript });
      if (!res.body.passed) {
        failedPatterns.push(`${p.slug}: ${JSON.stringify(res.body.checks.filter((c: any) => !c.passed).map((c: any) => c.label))}`);
      }
    }
    expect(failedPatterns).toEqual([]);
  });

  it('enforces per-user design isolation, visibility toggle, leaderboard & profile activity', async () => {
    // Alice saves a PRIVATE design
    const created = await request(app)
      .post('/api/designs')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Alice Private Blueprint',
        diagramType: 'ARCHITECTURE',
        isPublic: false,
        nodes: [{ id: 'n1', type: 'archNode', position: { x: 0, y: 0 }, data: { label: 'Web', category: 'CLIENTS', componentType: 'web-client' } }],
        edges: [],
      });
    expect(created.status).toBe(201);
    const designId = created.body.design.id;
    const shareToken = created.body.design.shareToken;

    // Bob CANNOT read Alice's private design
    const bobRead = await request(app)
      .get(`/api/designs/${designId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(bobRead.status).toBe(403);

    // Bob's /designs list does NOT contain Alice's design
    const bobList = await request(app)
      .get('/api/designs')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(bobList.body.designs.some((d: any) => d.id === designId)).toBe(false);

    // Private share link returns 404 until toggled public
    const privShare = await request(app).get(`/api/designs/share/${shareToken}`);
    expect(privShare.status).toBe(404);

    // Toggle public via PATCH visibility endpoint
    const pubToggle = await request(app)
      .patch(`/api/designs/${designId}/visibility`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ isPublic: true });
    expect(pubToggle.status).toBe(200);
    expect(pubToggle.body.design.isPublic).toBe(true);

    // Public share link now works
    const shared = await request(app).get(`/api/designs/share/${shareToken}`);
    expect(shared.status).toBe(200);
    expect(shared.body.design.title).toBe('Alice Private Blueprint');

    // Leaderboard includes BOTH real signed-up users & ranks Alice ahead (she passed patterns + saved design)
    const lb = await request(app).get('/api/leaderboard').set('Authorization', `Bearer ${userToken}`);
    expect(lb.status).toBe(200);
    const aliceRow = lb.body.leaderboard.find((r: any) => r.id === userId);
    const bobRow = lb.body.leaderboard.find((r: any) => r.id === user2Id);
    const sysAdminRow = lb.body.leaderboard.find((r: any) => r.id === 'user-admin');
    expect(sysAdminRow).toBeUndefined(); // system-seeded admin excluded from public leaderboard
    expect(aliceRow).toBeDefined();
    expect(bobRow).toBeDefined(); // even 0-XP real users MUST appear on leaderboard
    expect(aliceRow.savedDesigns).toBe(1);
    expect(aliceRow.completedPatterns).toBe(14);
    expect(aliceRow.currentStreak).toBe(1);
    expect(aliceRow.totalActiveDays).toBe(1);
    expect(bobRow.currentStreak).toBe(0);
    expect(bobRow.totalActiveDays).toBe(0);
    expect(aliceRow.totalXp).toBeGreaterThan(bobRow.totalXp);
    expect(lb.body.me.id).toBe(userId);

    // Profile activity strictly shows Alice's own records
    const aliceAct = await request(app).get('/api/profile/activity').set('Authorization', `Bearer ${userToken}`);
    const bobAct = await request(app).get('/api/profile/activity').set('Authorization', `Bearer ${user2Token}`);
    expect(aliceAct.status).toBe(200);
    expect(aliceAct.body.summary.designsCount).toBe(1);
    expect(aliceAct.body.summary.patternsCompleted).toBe(14);
    expect(bobAct.body.summary.designsCount).toBe(0);
    expect(bobAct.body.summary.patternsCompleted).toBe(0);

    // Delete cleanly
    const del = await request(app).delete(`/api/designs/${designId}`).set('Authorization', `Bearer ${userToken}`);
    expect(del.status).toBe(200);
  });

  it('computes LeetCode-style calendar streaks strictly from real active days', () => {
    const now = new Date('2026-12-23T12:00:00.000Z');

    // Empty activity -> 0 streak
    const empty = computeUserStreakFromTimestamps([], now);
    expect(empty.currentStreak).toBe(0);
    expect(empty.longestStreak).toBe(0);
    expect(empty.totalActiveDays).toBe(0);
    expect(empty.activeToday).toBe(false);
    expect(empty.activeDays.length).toBe(84);

    // Multiple actions on same day count as 1 day
    const sameDay = computeUserStreakFromTimestamps(
      ['2026-12-23T01:00:00Z', '2026-12-23T05:00:00Z', '2026-12-23T11:30:00Z'],
      now
    );
    expect(sameDay.currentStreak).toBe(1);
    expect(sameDay.longestStreak).toBe(1);
    expect(sameDay.totalActiveDays).toBe(1);
    expect(sameDay.activeToday).toBe(true);

    // Grace period: active yesterday + day before, not today yet
    const grace = computeUserStreakFromTimestamps(
      ['2026-12-21T20:00:00Z', '2026-12-22T02:00:00Z'],
      now
    );
    expect(grace.currentStreak).toBe(2);
    expect(grace.longestStreak).toBe(2);
    expect(grace.activeToday).toBe(false);

    // Broken streak: missed yesterday and today -> currentStreak drops immediately to 0!
    const broken = computeUserStreakFromTimestamps(
      ['2026-12-18T10:00:00Z', '2026-12-19T10:00:00Z', '2026-12-20T10:00:00Z', '2026-12-21T10:00:00Z'],
      now
    );
    expect(broken.currentStreak).toBe(0);
    expect(broken.longestStreak).toBe(4);
    expect(broken.totalActiveDays).toBe(4);
    expect(broken.activeToday).toBe(false);
  });

  it('validates HLD architecture paths, orphans, missing LB & DB', () => {
    const res = validateArchitecture(
      [
        { id: 'c1', type: 'archNode', position: { x: 0, y: 0 }, data: { label: 'Web', category: 'CLIENTS', componentType: 'web-client' } },
        { id: 'd1', type: 'archNode', position: { x: 200, y: 0 }, data: { label: 'Postgres', category: 'DATABASE', componentType: 'postgresql', config: { replicas: 1 } } },
        { id: 'o1', type: 'archNode', position: { x: 400, y: 0 }, data: { label: 'OrphanSvc', category: 'APPLICATION', componentType: 'microservice', config: { replicas: 1 } } },
      ],
      [{ id: 'e1', source: 'c1', target: 'd1', data: { protocol: 'Database' } }]
    );
    const rules = res.issues.map((i) => i.rule);
    expect(rules).toContain('INCORRECT_COMM_PATH');
    expect(rules).toContain('ORPHAN_COMPONENT');
    expect(rules).toContain('MISSING_CACHE');
  });

  it('runs system design simulator and detects 10x traffic / DB outage bottlenecks', () => {
    const normal = runSimulation({
      dailyActiveUsers: 100000,
      requestsPerSecond: 1000,
      readWriteRatio: 85,
      avgPayloadSizeKb: 10,
      databaseSizeGb: 500,
      trafficGrowthPct: 25,
      cacheHitRatio: 85,
      numServers: 4,
      serverCapacityRps: 400,
      networkBandwidthMbps: 1000,
      scenario: 'normal',
    });
    const spike = runSimulation({
      dailyActiveUsers: 100000,
      requestsPerSecond: 1000,
      readWriteRatio: 85,
      avgPayloadSizeKb: 10,
      databaseSizeGb: 500,
      trafficGrowthPct: 25,
      cacheHitRatio: 85,
      numServers: 4,
      serverCapacityRps: 400,
      networkBandwidthMbps: 1000,
      scenario: 'traffic_10x',
    });
    expect(spike.metrics.requestsPerSecond).toBe(normal.metrics.requestsPerSecond * 10);
    expect(spike.metrics.serverUtilPct).toBeGreaterThan(normal.metrics.serverUtilPct);
    expect(spike.timeSeries.length).toBe(12);
    expect(spike.storageGrowth.length).toBe(12);
    expect(spike.disclaimer.toLowerCase()).toContain('educational');
  });

  it('never executes untrusted user code on server and ignores comment/string spoofing', async () => {
    const res = await verifyCodeSubmission(
      '// private interface {\nclass Sample { run() { return "{"; } }',
      'typescript',
      null
    );
    expect(res.engine).toBe('safe-static-sandbox');
    expect(res.securityNotice.toLowerCase()).toContain('never executed');
    expect(res.diagnostics.some((d) => d.startsWith('Syntax diagnostic'))).toBe(false);
    expect(res.diagnostics.some((d) => d.includes('private/protected'))).toBe(true);
    expect(res.diagnostics.some((d) => d.includes('interface or abstract'))).toBe(true);
  });

  it('runs a full interview flow and produces a final evaluation report', async () => {
    const started = await request(app)
      .post('/api/interviews/start')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ problemId: 'url-shortener' });
    expect(started.status).toBe(201);
    const sid = started.body.session.id;

    const turn = await request(app)
      .post(`/api/interviews/${sid}/message`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ content: 'First clarify read/write ratio, latency SLA, DAU, auth scope, and custom alias requirements.' });
    expect(turn.status).toBe(200);
    expect(turn.body.session.stageIndex).toBe(1);

    const finished = await request(app)
      .post(`/api/interviews/${sid}/finish`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(finished.status).toBe(200);
    expect(finished.body.session.status).toBe('COMPLETED');
    expect(finished.body.session.finalReport.overallScore).toBeGreaterThan(0);
  });

  it('runs AI Interview Room: config, mistake detection, hints, report, practice handoff, memory & delete', async () => {
    const started = await request(app)
      .post('/api/interview-room/start')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        interviewType: 'HLD',
        difficulty: 'INTERMEDIATE',
        durationMins: 30,
        experienceLevel: 'STUDENT',
        problemSlug: 'url-shortener',
        voiceConsent: false,
      });
    expect(started.status).toBe(201);
    const roomId = started.body.session.id;

    const mistakeTurn = await request(app)
      .post(`/api/interview-room/${roomId}/message`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        content: 'We will use sqlite and no need for replication, and store passwords directly in plain text password column.',
        inputMode: 'text',
        durationSecs: 120,
      });
    expect(mistakeTurn.status).toBe(200);
    expect(mistakeTurn.body.session.mistakes.length).toBeGreaterThanOrEqual(2);

    const ended = await request(app)
      .post(`/api/interview-room/${roomId}/end`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ durationSecs: 240 });
    expect(ended.status).toBe(200);
    expect(ended.body.session.status).toBe('COMPLETED');
    expect(ended.body.practices.length).toBeGreaterThan(0);

    const del1 = await request(app).delete(`/api/interview-room/${roomId}`).set('Authorization', `Bearer ${userToken}`);
    expect(del1.status).toBe(200);
  });
});
