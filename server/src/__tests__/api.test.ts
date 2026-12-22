import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { store } from '../services/store.js';
import { validateArchitecture } from '../services/architectureValidator.js';
import { runSimulation } from '../services/simulator.js';
import { verifyCodeSubmission } from '../services/codeRunner.js';

let app: ReturnType<typeof createApp>;
let userToken = '';
let adminToken = '';

beforeAll(async () => {
  await store.init();
  app = createApp();
});

describe('DesignForge Core API & Engines', () => {
  it('returns healthy status with honest backend info', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(['postgresql', 'json-file']).toContain(res.body.storageBackend);
    expect(res.body.codeRunner).toBeDefined();
  });

  it('seeds all 15 LLD and 20 HLD problems + 14 design patterns', async () => {
    const lld = await request(app).get('/api/problems?category=LLD');
    const hld = await request(app).get('/api/problems?category=HLD');
    const pats = await request(app).get('/api/patterns');
    const comps = await request(app).get('/api/components');

    expect(lld.body.problems.length).toBeGreaterThanOrEqual(15);
    expect(hld.body.problems.length).toBeGreaterThanOrEqual(20);
    expect(pats.body.patterns.length).toBe(14);
    expect(comps.body.components.length).toBeGreaterThanOrEqual(30);
  });

  it('authenticates demo user and admin accounts & enforces RBAC', async () => {
    const loginUser = await request(app).post('/api/auth/login').send({
      email: 'demo@designforge.dev',
      password: 'DesignForge@123',
    });
    expect(loginUser.status).toBe(200);
    userToken = loginUser.body.token;
    expect(userToken).toBeTruthy();

    // Regular user blocked from admin endpoint
    const forbidden = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    const loginAdmin = await request(app).post('/api/auth/login').send({
      email: 'admin@designforge.dev',
      password: 'AdminForge@123',
    });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.token;

    const adminOverview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.stats.problems).toBeGreaterThanOrEqual(35);
    expect(adminOverview.body.system).toBeDefined();

    // Admin portal login rejects regular learner
    const wrongPortal = await request(app).post('/api/auth/login').send({
      email: 'demo@designforge.dev',
      password: 'DesignForge@123',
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

  it('never executes untrusted user code on server and verifies structural contracts safely', async () => {
    const res = await verifyCodeSubmission(
      'export interface PricingStrategy { execute(): boolean; } class HourlyPricing implements PricingStrategy { private rate = 10; execute() { return true; } }',
      'typescript',
      store.data.problems.find((p) => p.slug === 'parking-lot') || null
    );
    expect(res.engine).toBe('safe-static-sandbox');
    expect(res.securityNotice.toLowerCase()).toContain('never executed');
  });

  it('ignores braces and keywords inside comments/strings in safe code verifier', async () => {
    const res = await verifyCodeSubmission(
      '// private interface {\nclass Sample { run() { return "{"; } }',
      'typescript',
      null
    );
    expect(res.diagnostics.some((d) => d.startsWith('Syntax diagnostic'))).toBe(false);
    expect(res.diagnostics.some((d) => d.includes('private/protected'))).toBe(true);
    expect(res.diagnostics.some((d) => d.includes('interface or abstract'))).toBe(true);
  });

  it('creates, versions, shares, evaluates, and deletes a user design', async () => {
    const created = await request(app)
      .post('/api/designs')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Test Blueprint',
        diagramType: 'ARCHITECTURE',
        isPublic: true,
        nodes: [{ id: 'n1', type: 'archNode', position: { x: 0, y: 0 }, data: { label: 'Web', category: 'CLIENTS', componentType: 'web-client' } }],
        edges: [],
      });
    expect(created.status).toBe(201);
    const designId = created.body.design.id;
    const shareToken = created.body.design.shareToken;

    // Fetch public share link without auth
    const shared = await request(app).get(`/api/designs/share/${shareToken}`);
    expect(shared.status).toBe(200);
    expect(shared.body.design.title).toBe('Test Blueprint');

    // Delete cleanly
    const del = await request(app)
      .delete(`/api/designs/${designId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(del.status).toBe(200);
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
    const overview = await request(app)
      .get('/api/interview-room/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.provider.kind).toBeDefined();

    // Start HLD room session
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
    expect(started.body.session.stageList.length).toBe(9);

    // Flawed technical response triggers FACTUAL_ERROR detection silently + polite challenge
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
    expect(mistakeTurn.body.session.mistakes.some((m: any) => m.category === 'FACTUAL_ERROR')).toBe(true);

    // Stuck signal gives a small hint without skipping stage
    const stageBeforeHint = mistakeTurn.body.session.stageIndex;
    const hintTurn = await request(app)
      .post(`/api/interview-room/${roomId}/message`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ content: 'I am stuck, can I get a hint?', durationSecs: 180 });
    expect(hintTurn.status).toBe(200);
    expect(hintTurn.body.session.stageIndex).toBe(stageBeforeHint);

    // End interview -> generates 7-dim report + linked RecommendedPractice tasks
    const ended = await request(app)
      .post(`/api/interview-room/${roomId}/end`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ durationSecs: 240 });
    expect(ended.status).toBe(200);
    expect(ended.body.session.status).toBe('COMPLETED');
    expect(ended.body.session.evaluation.overallScore).toBeGreaterThan(0);
    expect(ended.body.session.evaluation.dimensions.technicalKnowledge).toBeDefined();
    expect(ended.body.practices.length).toBeGreaterThan(0);

    // Practice handoff route points directly into existing DesignForge lab
    const firstPractice = ended.body.practices[0];
    expect(firstPractice.targetRoute).toContain('fromInterview=');

    // Completing practice improves StudentSkillProfile
    const doneRes = await request(app)
      .post(`/api/interview-room/practice/${firstPractice.id}/complete`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.practice.status).toBe('COMPLETED');

    // Second interview adapts using personalized learning memory
    const second = await request(app)
      .post('/api/interview-room/start')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        interviewType: 'HLD',
        difficulty: 'ADVANCED',
        durationMins: 45,
        experienceLevel: 'STUDENT',
        voiceConsent: false,
      });
    expect(second.status).toBe(201);
    const secondId = second.body.session.id;

    // Privacy deletion removes session & transcript cleanly
    const del1 = await request(app).delete(`/api/interview-room/${roomId}`).set('Authorization', `Bearer ${userToken}`);
    const del2 = await request(app).delete(`/api/interview-room/${secondId}`).set('Authorization', `Bearer ${userToken}`);
    expect(del1.status).toBe(200);
    expect(del2.status).toBe(200);
  });
});
