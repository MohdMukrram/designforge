import { PrismaClient, UserRoleName, ProblemCategory, Difficulty } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { LLD_PROBLEMS } from '../src/data/lldProblems.js';
import { HLD_PROBLEMS } from '../src/data/hldProblems.js';
import { DESIGN_PATTERNS } from '../src/data/patterns.js';
import { ROADMAP_TOPICS } from '../src/data/roadmaps.js';
import { ARCHITECTURE_COMPONENTS } from '../src/data/components.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding DesignForge PostgreSQL database...');

  const userRole = await prisma.role.upsert({
    where: { name: UserRoleName.USER },
    update: {},
    create: { name: UserRoleName.USER, description: 'Standard learner account', permissions: ['practice', 'design', 'interview'] },
  });
  await prisma.role.upsert({
    where: { name: UserRoleName.MODERATOR },
    update: {},
    create: { name: UserRoleName.MODERATOR, description: 'Content moderator', permissions: ['practice', 'design', 'review'] },
  });
  const adminRole = await prisma.role.upsert({
    where: { name: UserRoleName.ADMIN },
    update: {},
    create: { name: UserRoleName.ADMIN, description: 'Full administrator', permissions: ['*'] },
  });

  const demoHash = await bcrypt.hash('DesignForge@123', 10);
  const adminHash = await bcrypt.hash('AdminForge@123', 10);

  await prisma.user.upsert({
    where: { email: 'demo@designforge.dev' },
    update: {},
    create: {
      email: 'demo@designforge.dev',
      username: 'alex_architect',
      passwordHash: demoHash,
      roleId: userRole.id,
      profile: { create: { displayName: 'Alex Chen', title: 'Senior Software Engineer', totalXp: 1450, level: 4, currentStreak: 5, longestStreak: 12 } },
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@designforge.dev' },
    update: {},
    create: {
      email: 'admin@designforge.dev',
      username: 'forge_admin',
      passwordHash: adminHash,
      roleId: adminRole.id,
      profile: { create: { displayName: 'Maya Patel', title: 'Staff Architect & Admin', totalXp: 4200, level: 9, currentStreak: 14, longestStreak: 28 } },
    },
  });

  for (const c of ARCHITECTURE_COMPONENTS) {
    await prisma.architectureComponent.upsert({
      where: { type: c.type },
      update: { label: c.label, description: c.description, defaultProps: c.defaultProps, color: c.color },
      create: { type: c.type, category: c.category, label: c.label, icon: c.icon, description: c.description, defaultProps: c.defaultProps, color: c.color },
    });
  }

  for (const p of [...LLD_PROBLEMS, ...HLD_PROBLEMS]) {
    await prisma.problem.upsert({
      where: { slug: p.slug },
      update: { title: p.title, statement: p.statement, evaluationRubric: p.evaluationRubric },
      create: {
        slug: p.slug,
        title: p.title,
        category: p.category as ProblemCategory,
        difficulty: p.difficulty as Difficulty,
        tags: p.tags,
        estimatedMins: p.estimatedMins,
        xpReward: p.xpReward,
        isDailyChallenge: p.isDailyChallenge,
        statement: p.statement,
        clarificationQs: p.clarificationQs,
        functionalReqs: p.functionalReqs,
        nonFunctionalReqs: p.nonFunctionalReqs,
        constraints: p.constraints,
        entities: p.entities,
        relationships: p.relationships,
        capacityEstimation: p.capacityEstimation,
        apiDesign: p.apiDesign,
        dbSchema: p.dbSchema,
        starterDiagram: p.starterDiagram as object,
        starterCode: p.starterCode as object,
        testCases: p.testCases as object,
        referenceSolution: p.referenceSolution as object,
        bottlenecks: p.bottlenecks,
        scalingStrategy: p.scalingStrategy,
        failureScenarios: p.failureScenarios as object,
        tradeoffs: p.tradeoffs as object,
        evaluationRubric: p.evaluationRubric as object,
      },
    });
  }

  for (const pat of DESIGN_PATTERNS) {
    await prisma.designPattern.upsert({
      where: { slug: pat.slug },
      update: { summary: pat.summary },
      create: {
        slug: pat.slug,
        name: pat.name,
        category: pat.category,
        difficulty: pat.difficulty as Difficulty,
        summary: pat.summary,
        problemSolved: pat.problemSolved,
        realWorldEx: pat.realWorldEx,
        umlMermaid: pat.umlMermaid,
        umlDiagram: pat.umlDiagram as object,
        codeSamples: pat.codeSamples as object,
        whenToUse: pat.whenToUse,
        whenNotToUse: pat.whenNotToUse,
        practiceExercise: pat.practiceExercise as object,
      },
    });
  }

  for (const t of ROADMAP_TOPICS) {
    const topic = await prisma.topic.upsert({
      where: { slug: t.slug },
      update: { name: t.name },
      create: { slug: t.slug, name: t.name, track: t.track as ProblemCategory, orderIndex: t.orderIndex, description: t.description },
    });
    for (const m of t.modules) {
      const mod = await prisma.learningModule.upsert({
        where: { slug: m.slug },
        update: { title: m.title },
        create: {
          topicId: topic.id,
          slug: m.slug,
          title: m.title,
          track: m.track as ProblemCategory,
          difficulty: m.difficulty as Difficulty,
          estimatedMins: m.estimatedMins,
          orderIndex: m.orderIndex,
          summary: m.summary,
          miniProject: m.miniProject as object,
        },
      });
      for (const l of m.lessons) {
        await prisma.lesson.upsert({
          where: { slug: l.slug },
          update: { title: l.title, contentMd: l.contentMd },
          create: {
            moduleId: mod.id,
            slug: l.slug,
            title: l.title,
            orderIndex: l.orderIndex,
            contentMd: l.contentMd,
            visualExample: l.visualExample as object,
            exercise: l.exercise as object,
            quiz: l.quiz as object,
            xpReward: l.xpReward,
          },
        });
      }
    }
  }

  for (const a of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { slug: a.slug },
      update: { title: a.title },
      create: {
        slug: a.slug,
        title: a.title,
        description: a.description,
        icon: a.icon,
        xpBonus: a.xpBonus,
        criteria: { type: a.criteriaType, threshold: a.threshold },
      },
    });
  }

  console.log('Seed completed cleanly.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
