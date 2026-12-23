import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { config } from '../config.js';
import {
  UserRecord,
  ProblemRecord,
  DesignPatternRecord,
  TopicRecord,
  ArchitectureComponentDef,
  UserDesignRecord,
  SubmissionRecord,
  InterviewSessionRecord,
  PracticeHistoryRecord,
  AchievementRecord,
  UserAchievementRecord,
  XPTransactionRecord,
  BookmarkRecord,
  InterviewRoomSessionRecord,
  StudentSkillProfileRecord,
  RecommendedPracticeRecord,
  InterviewProgressRecord,
} from '../types.js';
import { LLD_PROBLEMS } from '../data/lldProblems.js';
import { HLD_PROBLEMS } from '../data/hldProblems.js';
import { DESIGN_PATTERNS } from '../data/patterns.js';
import { ROADMAP_TOPICS } from '../data/roadmaps.js';
import { ARCHITECTURE_COMPONENTS } from '../data/components.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { collectUserActivityTimestamps, computeUserStreakFromTimestamps, UserStreakSummary } from './streak.js';

export interface DatabaseSnapshot {
  users: UserRecord[];
  problems: ProblemRecord[];
  patterns: DesignPatternRecord[];
  topics: TopicRecord[];
  components: ArchitectureComponentDef[];
  designs: UserDesignRecord[];
  submissions: SubmissionRecord[];
  interviews: InterviewSessionRecord[];
  practiceHistory: PracticeHistoryRecord[];
  achievements: AchievementRecord[];
  userAchievements: UserAchievementRecord[];
  xpTransactions: XPTransactionRecord[];
  bookmarks: BookmarkRecord[];
  interviewRoomSessions: InterviewRoomSessionRecord[];
  studentSkillProfiles: StudentSkillProfileRecord[];
  recommendedPractices: RecommendedPracticeRecord[];
  interviewProgress: InterviewProgressRecord[];
}

const LEGACY_DEMO_IDS = new Set(['user-demo', 'user-peer-1', 'user-peer-2', 'user-peer-3']);

class DesignForgeStore {
  public storageBackend: 'postgresql' | 'json-file' = 'json-file';
  private dbFile: string;
  private state: DatabaseSnapshot;
  private initialized = false;
  private prisma: any = null;
  private pgWriteQueue: Promise<void> = Promise.resolve();
  private pgStateId = 'main';

  constructor() {
    this.dbFile = path.join(config.dataDir, 'designforge-db.json');
    this.state = this.emptyState();
  }

  private emptyState(): DatabaseSnapshot {
    return {
      users: [],
      problems: [],
      patterns: [],
      topics: [],
      components: [],
      designs: [],
      submissions: [],
      interviews: [],
      practiceHistory: [],
      achievements: [],
      userAchievements: [],
      xpTransactions: [],
      bookmarks: [],
      interviewRoomSessions: [],
      studentSkillProfiles: [],
      recommendedPractices: [],
      interviewProgress: [],
    };
  }

  private hydrateSnapshot(parsed: Partial<DatabaseSnapshot>): DatabaseSnapshot {
    return {
      users: (parsed.users || []).map((u) => ({
        ...u,
        completedLessons: u.completedLessons || [],
        completedProblems: u.completedProblems || [],
        completedPatterns: u.completedPatterns || [],
        weakConcepts: u.weakConcepts || [],
        preferences: u.preferences || { theme: 'dark', editorLang: 'typescript' },
      })),
      problems: parsed.problems || [],
      patterns: parsed.patterns || [],
      topics: parsed.topics || [],
      components: parsed.components || [],
      designs: parsed.designs || [],
      submissions: parsed.submissions || [],
      interviews: parsed.interviews || [],
      practiceHistory: parsed.practiceHistory || [],
      achievements: parsed.achievements || [],
      userAchievements: parsed.userAchievements || [],
      xpTransactions: parsed.xpTransactions || [],
      bookmarks: parsed.bookmarks || [],
      interviewRoomSessions: parsed.interviewRoomSessions || [],
      studentSkillProfiles: parsed.studentSkillProfiles || [],
      recommendedPractices: parsed.recommendedPractices || [],
      interviewProgress: parsed.interviewProgress || [],
    };
  }

  private purgeLegacyDemoAccounts(): boolean {
    const before = this.state.users.length;
    this.state.users = this.state.users.filter((u) => !LEGACY_DEMO_IDS.has(u.id));
    if (this.state.users.length === before) return false;

    this.state.designs = this.state.designs.filter((d) => !LEGACY_DEMO_IDS.has(d.userId));
    this.state.submissions = this.state.submissions.filter((s) => !LEGACY_DEMO_IDS.has(s.userId));
    this.state.interviews = this.state.interviews.filter((i) => !LEGACY_DEMO_IDS.has(i.userId));
    this.state.practiceHistory = this.state.practiceHistory.filter((h) => !LEGACY_DEMO_IDS.has(h.userId));
    this.state.userAchievements = this.state.userAchievements.filter((a) => !LEGACY_DEMO_IDS.has(a.userId));
    this.state.xpTransactions = this.state.xpTransactions.filter((x) => !LEGACY_DEMO_IDS.has(x.userId));
    this.state.bookmarks = this.state.bookmarks.filter((b) => !LEGACY_DEMO_IDS.has(b.userId));
    this.state.interviewRoomSessions = this.state.interviewRoomSessions.filter((s) => !LEGACY_DEMO_IDS.has(s.userId));
    this.state.studentSkillProfiles = this.state.studentSkillProfiles.filter((s) => !LEGACY_DEMO_IDS.has(s.userId));
    this.state.recommendedPractices = this.state.recommendedPractices.filter((r) => !LEGACY_DEMO_IDS.has(r.userId));
    this.state.interviewProgress = this.state.interviewProgress.filter((p) => !LEGACY_DEMO_IDS.has(p.userId));
    return true;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    fs.mkdirSync(config.dataDir, { recursive: true });

    let loadedFromPostgres = false;

    // Real PostgreSQL JSONB persistence when DATABASE_URL is reachable
    if (config.storageMode !== 'file' && config.databaseUrl) {
      try {
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();
        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS designforge_state (
            id TEXT PRIMARY KEY,
            payload JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);
        this.prisma = prisma;
        this.storageBackend = 'postgresql';

        const rows = (await prisma.$queryRawUnsafe(
          `SELECT payload FROM designforge_state WHERE id = $1 LIMIT 1`,
          this.pgStateId
        )) as Array<{ payload: DatabaseSnapshot | string }>;

        if (rows.length > 0 && rows[0]?.payload) {
          const rawPayload = typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload;
          this.state = this.hydrateSnapshot(rawPayload);
          loadedFromPostgres = true;
        }
      } catch (err) {
        if (config.storageMode === 'postgres') {
          throw new Error(`STORAGE_MODE=postgres required, but PostgreSQL failed: ${String(err)}`);
        }
        console.warn('[DesignForgeStore] PostgreSQL unavailable, using local JSON store:', err instanceof Error ? err.message : err);
        this.prisma = null;
        this.storageBackend = 'json-file';
      }
    }

    if (!loadedFromPostgres) {
      if (fs.existsSync(this.dbFile)) {
        try {
          const raw = fs.readFileSync(this.dbFile, 'utf8');
          const parsed = JSON.parse(raw) as Partial<DatabaseSnapshot>;
          this.state = this.hydrateSnapshot(parsed);
        } catch {
          this.seedFresh();
        }
      } else {
        this.seedFresh();
      }
    }

    // Remove legacy fake demo/peer users so leaderboard only displays real accounts
    this.purgeLegacyDemoAccounts();

    // Ensure baseline catalog exists and stays current
    if (this.state.problems.length === 0) this.state.problems = [...LLD_PROBLEMS, ...HLD_PROBLEMS];
    if (this.state.patterns.length === 0) this.state.patterns = [...DESIGN_PATTERNS];
    if (this.state.topics.length === 0) this.state.topics = [...ROADMAP_TOPICS];
    if (this.state.components.length === 0) {
      this.state.components = [...ARCHITECTURE_COMPONENTS];
    } else {
      const existingTypes = new Set(this.state.components.map((c) => c.type));
      for (const comp of ARCHITECTURE_COMPONENTS) {
        if (!existingTypes.has(comp.type)) {
          this.state.components.unshift(comp);
        }
      }
    }
    if (this.state.achievements.length === 0) this.state.achievements = [...ACHIEVEMENTS];

    // Ensure at least the configured platform administrator exists (never fake learner accounts)
    if (!this.state.users.some((u) => u.role === 'ADMIN')) {
      this.seedAdminAccount();
    }

    this.initialized = true;
    await this.flush();
  }

  private seedAdminAccount(): void {
    const now = new Date().toISOString();
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@designforge.dev').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'AdminForge@123';
    if (this.state.users.some((u) => u.email.toLowerCase() === adminEmail)) return;

    this.state.users.push({
      id: 'user-admin',
      email: adminEmail,
      username: 'forge_admin',
      passwordHash: bcrypt.hashSync(adminPassword, 10),
      role: 'ADMIN',
      isActive: true,
      displayName: 'Platform Admin',
      title: 'System Administrator',
      bio: 'DesignForge platform administrator.',
      totalXp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveAt: now,
      completedLessons: [],
      completedProblems: [],
      completedPatterns: [],
      weakConcepts: [],
      preferences: { theme: 'dark', editorLang: 'typescript' },
      createdAt: now,
      updatedAt: now,
    });
  }

  private seedFresh(): void {
    this.state = {
      ...this.emptyState(),
      problems: [...LLD_PROBLEMS, ...HLD_PROBLEMS],
      patterns: [...DESIGN_PATTERNS],
      topics: [...ROADMAP_TOPICS],
      components: [...ARCHITECTURE_COMPONENTS],
      achievements: [...ACHIEVEMENTS],
    };
    this.seedAdminAccount();
  }

  private persistFile(): void {
    try {
      const tmp = this.dbFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, this.dbFile);
    } catch (err) {
      console.error('[DesignForgeStore] Failed to persist DB file:', err);
    }
  }

  private enqueuePostgresWrite(): void {
    if (this.storageBackend !== 'postgresql' || !this.prisma) return;
    const serialized = JSON.stringify(this.state);
    this.pgWriteQueue = this.pgWriteQueue
      .then(async () => {
        await this.prisma.$executeRawUnsafe(
          `INSERT INTO designforge_state (id, payload, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          this.pgStateId,
          serialized
        );
      })
      .catch((err) => {
        console.error('[DesignForgeStore] PostgreSQL persist failed:', err);
      });
  }

  public persist(): void {
    this.persistFile();
    this.enqueuePostgresWrite();
  }

  public async flush(): Promise<void> {
    this.persistFile();
    this.enqueuePostgresWrite();
    await this.pgWriteQueue;
  }

  public get data(): DatabaseSnapshot {
    return this.state;
  }

  public awardXp(
    userId: string,
    amount: number,
    reason: string,
    source: string,
    activity?: Omit<PracticeHistoryRecord, 'id' | 'userId' | 'createdAt' | 'xpEarned'>
  ): UserRecord | undefined {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return undefined;

    const now = new Date().toISOString();
    user.totalXp += amount;
    user.level = Math.max(1, Math.floor(user.totalXp / 500) + 1);
    user.lastActiveAt = now;
    user.updatedAt = now;

    this.state.xpTransactions.push({
      id: crypto.randomUUID(),
      userId,
      amount,
      reason,
      source,
      createdAt: now,
    });

    if (activity) {
      this.state.practiceHistory.unshift({
        id: crypto.randomUUID(),
        userId,
        xpEarned: amount,
        createdAt: now,
        ...activity,
      });
    }

    // Recompute true LeetCode-style calendar-day streak from real qualifying activities
    const streak = this.computeStreak(userId);
    user.currentStreak = streak.currentStreak;
    user.longestStreak = streak.longestStreak;

    this.checkAchievements(user);
    this.persist();
    return user;
  }

  public computeStreak(userId: string, nowDate: Date = new Date()): UserStreakSummary {
    const timestamps = collectUserActivityTimestamps(this.state, userId);
    return computeUserStreakFromTimestamps(timestamps, nowDate, 84);
  }

  public checkAchievements(user: UserRecord): string[] {
    const unlockedNow: string[] = [];
    const existing = new Set(this.state.userAchievements.filter((ua) => ua.userId === user.id).map((ua) => ua.achievementId));
    const designsCount = this.state.designs.filter((d) => d.userId === user.id).length;
    const lldCount = this.state.practiceHistory.filter((h) => h.userId === user.id && h.activityType === 'LLD_EVAL').length;
    const hldCount = this.state.practiceHistory.filter((h) => h.userId === user.id && h.activityType === 'HLD_EVAL').length;
    const interviewsCount =
      this.state.interviews.filter((i) => i.userId === user.id && i.status === 'COMPLETED').length +
      this.state.interviewRoomSessions.filter((i) => i.userId === user.id && i.status === 'COMPLETED').length;
    const simsCount = this.state.practiceHistory.filter((h) => h.userId === user.id && h.activityType === 'SIMULATION').length;
    const maxScore = Math.max(
      0,
      ...this.state.practiceHistory.filter((h) => h.userId === user.id && h.score !== undefined).map((h) => h.score || 0)
    );

    for (const ach of this.state.achievements) {
      if (existing.has(ach.id)) continue;
      let earned = false;
      if (ach.criteriaType === 'designs' && designsCount >= ach.threshold) earned = true;
      if (ach.criteriaType === 'lld_evals' && lldCount >= ach.threshold) earned = true;
      if (ach.criteriaType === 'hld_evals' && hldCount >= ach.threshold) earned = true;
      if (ach.criteriaType === 'interviews' && interviewsCount >= ach.threshold) earned = true;
      if (ach.criteriaType === 'streak' && user.currentStreak >= ach.threshold) earned = true;
      if (ach.criteriaType === 'high_score' && maxScore >= ach.threshold) earned = true;
      if (ach.criteriaType === 'lessons' && user.completedLessons.length >= ach.threshold) earned = true;
      if (ach.criteriaType === 'simulations' && simsCount >= ach.threshold) earned = true;

      if (earned) {
        const unlockedAt = new Date().toISOString();
        this.state.userAchievements.push({
          id: crypto.randomUUID(),
          userId: user.id,
          achievementId: ach.id,
          unlockedAt,
        });
        user.totalXp += ach.xpBonus;
        user.level = Math.max(1, Math.floor(user.totalXp / 500) + 1);
        this.state.xpTransactions.push({
          id: crypto.randomUUID(),
          userId: user.id,
          amount: ach.xpBonus,
          reason: `Achievement unlocked: ${ach.title}`,
          source: 'ACHIEVEMENT',
          createdAt: unlockedAt,
        });
        unlockedNow.push(ach.title);
      }
    }
    return unlockedNow;
  }

  public publicUser(u: UserRecord) {
    const { passwordHash: _, ...rest } = u;
    const streak = this.computeStreak(u.id);
    // Keep in-memory fields synced with real calendar-day streak
    u.currentStreak = streak.currentStreak;
    u.longestStreak = streak.longestStreak;
    return {
      ...rest,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalActiveDays: streak.totalActiveDays,
      activeToday: streak.activeToday,
      completedPatterns: rest.completedPatterns || [],
    };
  }
}

export const store = new DesignForgeStore();
