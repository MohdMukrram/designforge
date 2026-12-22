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

class DesignForgeStore {
  public storageBackend: 'postgresql' | 'json-file' = 'json-file';
  private dbFile: string;
  private state: DatabaseSnapshot;
  private initialized = false;

  constructor() {
    this.dbFile = path.join(config.dataDir, 'designforge-db.json');
    this.state = {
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

  public async init(): Promise<void> {
    if (this.initialized) return;
    fs.mkdirSync(config.dataDir, { recursive: true });

    // Optional PostgreSQL connectivity check (uses Prisma when DATABASE_URL is reachable)
    if (config.storageMode !== 'file' && config.databaseUrl) {
      try {
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();
        await prisma.$queryRaw`SELECT 1`;
        this.storageBackend = 'postgresql';
        await prisma.$disconnect();
      } catch {
        if (config.storageMode === 'postgres') {
          throw new Error('STORAGE_MODE=postgres required, but PostgreSQL is unreachable at DATABASE_URL.');
        }
        this.storageBackend = 'json-file';
      }
    }

    if (fs.existsSync(this.dbFile)) {
      try {
        const raw = fs.readFileSync(this.dbFile, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSnapshot>;
        this.state = {
          users: parsed.users || [],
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
      } catch {
        this.seedFresh();
      }
    } else {
      this.seedFresh();
    }

    // Ensure baseline catalog exists even if file existed from an older run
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
    if (this.state.users.length === 0) this.seedUsers();

    this.persist();
    this.initialized = true;
  }

  private seedUsers(): void {
    const now = new Date().toISOString();
    const demoPass = bcrypt.hashSync('DesignForge@123', 10);
    const adminPass = bcrypt.hashSync('AdminForge@123', 10);

    this.state.users = [
      {
        id: 'user-demo',
        email: 'demo@designforge.dev',
        username: 'alex_architect',
        passwordHash: demoPass,
        role: 'USER',
        isActive: true,
        displayName: 'Alex Chen',
        title: 'Senior Software Engineer',
        bio: 'Practicing distributed systems and object-oriented architecture.',
        totalXp: 1450,
        level: 4,
        currentStreak: 5,
        longestStreak: 12,
        lastActiveAt: now,
        completedLessons: ['les-encapsulation', 'les-composition', 'les-protocols'],
        completedProblems: ['lld-parking-lot', 'hld-url-shortener'],
        weakConcepts: ['Sharding Strategies', 'Cache Stampede Mitigation', 'Concurrency Locking'],
        preferences: { theme: 'dark', editorLang: 'typescript' },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'user-admin',
        email: 'admin@designforge.dev',
        username: 'forge_admin',
        passwordHash: adminPass,
        role: 'ADMIN',
        isActive: true,
        displayName: 'Maya Patel',
        title: 'Staff Architect & Admin',
        bio: 'Platform curator managing problems, patterns, and rubrics.',
        totalXp: 4200,
        level: 9,
        currentStreak: 14,
        longestStreak: 28,
        lastActiveAt: now,
        completedLessons: ['les-encapsulation', 'les-composition', 'les-srp-ocp', 'les-protocols', 'les-db-choice'],
        completedProblems: ['lld-parking-lot', 'lld-elevator-system', 'hld-url-shortener', 'hld-whatsapp', 'hld-uber'],
        weakConcepts: ['Multi-Region Active-Active'],
        preferences: { theme: 'dark', editorLang: 'typescript' },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'user-peer-1',
        email: 'sarah@designforge.dev',
        username: 'sarah_k',
        passwordHash: demoPass,
        role: 'USER',
        isActive: true,
        displayName: 'Sarah Kim',
        title: 'Staff Backend Engineer',
        totalXp: 3680,
        level: 8,
        currentStreak: 11,
        longestStreak: 19,
        lastActiveAt: now,
        completedLessons: ['les-encapsulation', 'les-protocols', 'les-db-choice', 'les-caching-patterns'],
        completedProblems: ['hld-youtube', 'hld-whatsapp', 'lld-bookmyshow', 'hld-payment-gateway'],
        weakConcepts: [],
        preferences: { theme: 'dark', editorLang: 'java' },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'user-peer-2',
        email: 'rohan@designforge.dev',
        username: 'rohan_m',
        passwordHash: demoPass,
        role: 'USER',
        isActive: true,
        displayName: 'Rohan Mehta',
        title: 'Distributed Systems Engineer',
        totalXp: 2890,
        level: 6,
        currentStreak: 7,
        longestStreak: 15,
        lastActiveAt: now,
        completedLessons: ['les-srp-ocp', 'les-kafka-rabbit'],
        completedProblems: ['hld-twitter-x', 'lld-elevator-system', 'hld-rate-limiter'],
        weakConcepts: ['Circuit Breakers'],
        preferences: { theme: 'dark', editorLang: 'cpp' },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'user-peer-3',
        email: 'elena@designforge.dev',
        username: 'elena_v',
        passwordHash: demoPass,
        role: 'USER',
        isActive: true,
        displayName: 'Elena Volkov',
        title: 'Systems Engineer',
        totalXp: 1980,
        level: 5,
        currentStreak: 4,
        longestStreak: 9,
        lastActiveAt: now,
        completedLessons: ['les-encapsulation', 'les-uml-arrows'],
        completedProblems: ['lld-splitwise', 'hld-instagram'],
        weakConcepts: ['Consistent Hashing'],
        preferences: { theme: 'dark', editorLang: 'python' },
        createdAt: now,
        updatedAt: now,
      },
    ];

    const urlShortener = HLD_PROBLEMS.find((p) => p.slug === 'url-shortener');
    const parkingLot = LLD_PROBLEMS.find((p) => p.slug === 'parking-lot');

    if (urlShortener) {
      this.state.designs.push({
        id: 'design-sample-hld',
        userId: 'user-demo',
        problemId: urlShortener.id,
        title: 'URL Shortener — Production Blueprint',
        description: 'Read-heavy redirect architecture with Redis cache-aside and async Kafka click analytics.',
        diagramType: 'ARCHITECTURE',
        shareToken: 'url-shortener-demo',
        isPublic: true,
        viewport: { x: 0, y: 0, zoom: 0.9 },
        nodes: urlShortener.referenceSolution.diagram.nodes,
        edges: urlShortener.referenceSolution.diagram.edges,
        codeSnippets: {},
        notes: 'Target 12k read RPS with 90% Redis cache hit rate. Base62 encoding over Snowflake IDs prevents collisions.',
        versions: [
          {
            id: crypto.randomUUID(),
            version: 1,
            label: 'Initial draft',
            nodes: urlShortener.starterDiagram.nodes,
            edges: urlShortener.starterDiagram.edges,
            viewport: { x: 0, y: 0, zoom: 1 },
            createdAt: now,
          },
          {
            id: crypto.randomUUID(),
            version: 2,
            label: 'Added Redis & Kafka analytics',
            nodes: urlShortener.referenceSolution.diagram.nodes,
            edges: urlShortener.referenceSolution.diagram.edges,
            viewport: { x: 0, y: 0, zoom: 0.9 },
            createdAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      });
    }

    if (parkingLot) {
      this.state.designs.push({
        id: 'design-sample-lld',
        userId: 'user-demo',
        problemId: parkingLot.id,
        title: 'Parking Lot — Class Diagram v1',
        description: 'Multi-floor parking lot applying Strategy pattern for hourly/weekend pricing.',
        diagramType: 'CLASS',
        shareToken: 'parking-lot-demo',
        isPublic: true,
        viewport: { x: 0, y: 0, zoom: 1 },
        nodes: parkingLot.starterDiagram.nodes,
        edges: parkingLot.starterDiagram.edges,
        codeSnippets: parkingLot.starterCode || {},
        notes: 'Lock per floor rather than global mutex to reduce entry gate contention.',
        versions: [
          {
            id: crypto.randomUUID(),
            version: 1,
            label: 'Core entities & Strategy',
            nodes: parkingLot.starterDiagram.nodes,
            edges: parkingLot.starterDiagram.edges,
            viewport: { x: 0, y: 0, zoom: 1 },
            createdAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      });
    }

    this.state.practiceHistory.push(
      {
        id: crypto.randomUUID(),
        userId: 'user-demo',
        problemId: 'hld-url-shortener',
        activityType: 'HLD_EVAL',
        title: 'URL Shortener Architecture Evaluated',
        score: 86,
        xpEarned: 150,
        createdAt: new Date(Date.now() - 86400_000 * 1).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        userId: 'user-demo',
        problemId: 'lld-parking-lot',
        activityType: 'LLD_EVAL',
        title: 'Parking Lot LLD Evaluated',
        score: 79,
        xpEarned: 150,
        createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        userId: 'user-demo',
        activityType: 'LESSON',
        title: 'Completed: REST vs gRPC vs WebSocket',
        xpEarned: 50,
        createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
      }
    );

    this.state.userAchievements.push(
      { id: crypto.randomUUID(), userId: 'user-demo', achievementId: 'ach-first-design', unlockedAt: now },
      { id: crypto.randomUUID(), userId: 'user-demo', achievementId: 'ach-streak-3', unlockedAt: now },
      { id: crypto.randomUUID(), userId: 'user-demo', achievementId: 'ach-score-85', unlockedAt: now }
    );

    this.state.bookmarks.push(
      { id: crypto.randomUUID(), userId: 'user-demo', problemId: 'hld-whatsapp', createdAt: now },
      { id: crypto.randomUUID(), userId: 'user-demo', problemId: 'lld-bookmyshow', createdAt: now }
    );
  }

  private seedFresh(): void {
    this.state = {
      users: [],
      problems: [...LLD_PROBLEMS, ...HLD_PROBLEMS],
      patterns: [...DESIGN_PATTERNS],
      topics: [...ROADMAP_TOPICS],
      components: [...ARCHITECTURE_COMPONENTS],
      designs: [],
      submissions: [],
      interviews: [],
      practiceHistory: [],
      achievements: [...ACHIEVEMENTS],
      userAchievements: [],
      xpTransactions: [],
      bookmarks: [],
      interviewRoomSessions: [],
      studentSkillProfiles: [],
      recommendedPractices: [],
      interviewProgress: [],
    };
    this.seedUsers();
    this.persist();
  }

  public persist(): void {
    try {
      const tmp = this.dbFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, this.dbFile);
    } catch (err) {
      console.error('[DesignForgeStore] Failed to persist DB file:', err);
    }
  }

  public get data(): DatabaseSnapshot {
    return this.state;
  }

  public awardXp(userId: string, amount: number, reason: string, source: string, activity?: Omit<PracticeHistoryRecord, 'id' | 'userId' | 'createdAt' | 'xpEarned'>): UserRecord | undefined {
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return undefined;

    const now = new Date().toISOString();
    user.totalXp += amount;
    user.level = Math.max(1, Math.floor(user.totalXp / 500) + 1);
    // Update streak
    if (user.lastActiveAt) {
      const diffHours = (Date.now() - new Date(user.lastActiveAt).getTime()) / 3600_000;
      if (diffHours >= 20 && diffHours <= 48) {
        user.currentStreak += 1;
        user.longestStreak = Math.max(user.longestStreak, user.currentStreak);
      } else if (diffHours > 48) {
        user.currentStreak = 1;
      }
    } else {
      user.currentStreak = 1;
    }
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

    this.checkAchievements(user);
    this.persist();
    return user;
  }

  public checkAchievements(user: UserRecord): string[] {
    const unlockedNow: string[] = [];
    const existing = new Set(this.state.userAchievements.filter((ua) => ua.userId === user.id).map((ua) => ua.achievementId));
    const designsCount = this.state.designs.filter((d) => d.userId === user.id).length;
    const lldCount = this.state.practiceHistory.filter((h) => h.userId === user.id && h.activityType === 'LLD_EVAL').length;
    const hldCount = this.state.practiceHistory.filter((h) => h.userId === user.id && h.activityType === 'HLD_EVAL').length;
    const interviewsCount = this.state.interviews.filter((i) => i.userId === user.id && i.status === 'COMPLETED').length;
    const simsCount = this.state.practiceHistory.filter((h) => h.userId === user.id && h.activityType === 'SIMULATION').length;
    const maxScore = Math.max(0, ...this.state.practiceHistory.filter((h) => h.userId === user.id && h.score !== undefined).map((h) => h.score || 0));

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
    return rest;
  }
}

export const store = new DesignForgeStore();
