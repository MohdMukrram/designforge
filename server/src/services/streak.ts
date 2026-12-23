import { DatabaseSnapshot } from './store.js';

export interface StreakDayEntry {
  date: string; // YYYY-MM-DD (UTC)
  count: number;
}

export interface UserStreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  activeToday: boolean;
  lastActivityDate: string | null;
  activeDays: StreakDayEntry[]; // last 84 UTC days (12 weeks) ascending for heatmap
  timezone: 'UTC';
}

const DAY_MS = 86_400_000;

export function toUtcDayKey(isoOrDate: string | Date): string | null {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function dayKeyToEpochDay(dayKey: string): number {
  return Math.floor(Date.parse(`${dayKey}T00:00:00.000Z`) / DAY_MS);
}

function epochDayToDayKey(epochDay: number): string {
  return new Date(epochDay * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Computes LeetCode-style real calendar-day streak purely from qualifying practice timestamps.
 * Signups and logins alone do NOT count as active days.
 * - currentStreak counts consecutive UTC days ending today, OR ending yesterday if today isn't done yet (grace period).
 * - If neither today nor yesterday has activity, currentStreak is 0.
 * - longestStreak is the longest consecutive-day run across all recorded history.
 */
export function computeUserStreakFromTimestamps(
  timestamps: string[],
  nowDate: Date = new Date(),
  heatmapDays = 84
): UserStreakSummary {
  const countByDay = new Map<string, number>();

  for (const ts of timestamps) {
    if (!ts) continue;
    const key = toUtcDayKey(ts);
    if (!key) continue;
    countByDay.set(key, (countByDay.get(key) || 0) + 1);
  }

  const sortedEpochDays = Array.from(countByDay.keys())
    .map(dayKeyToEpochDay)
    .sort((a, b) => a - b);

  const todayEpoch = dayKeyToEpochDay(toUtcDayKey(nowDate)!);
  const activeEpochSet = new Set(sortedEpochDays);
  const activeToday = activeEpochSet.has(todayEpoch);

  // Current streak (LeetCode rule: check today first, else grace period for yesterday)
  let currentStreak = 0;
  let cursor = activeToday ? todayEpoch : activeEpochSet.has(todayEpoch - 1) ? todayEpoch - 1 : null;
  if (cursor !== null) {
    while (activeEpochSet.has(cursor)) {
      currentStreak += 1;
      cursor -= 1;
    }
  }

  // Longest streak across all recorded days
  let longestStreak = 0;
  let run = 0;
  let prevDay: number | null = null;
  for (const ed of sortedEpochDays) {
    if (prevDay !== null && ed === prevDay + 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDay = ed;
  }

  // Build dense last N days array for heatmap
  const activeDays: StreakDayEntry[] = [];
  for (let i = heatmapDays - 1; i >= 0; i--) {
    const key = epochDayToDayKey(todayEpoch - i);
    activeDays.push({ date: key, count: countByDay.get(key) || 0 });
  }

  const lastActivityDate =
    sortedEpochDays.length > 0 ? epochDayToDayKey(sortedEpochDays[sortedEpochDays.length - 1]) : null;

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: sortedEpochDays.length,
    activeToday,
    lastActivityDate,
    activeDays,
    timezone: 'UTC',
  };
}

/**
 * Collects all qualifying practice activity timestamps for a single user.
 * NOTE: account creation and login timestamps are intentionally excluded.
 */
export function collectUserActivityTimestamps(state: DatabaseSnapshot, userId: string): string[] {
  const out: string[] = [];

  for (const h of state.practiceHistory) {
    if (h.userId === userId && h.createdAt) out.push(h.createdAt);
  }
  for (const s of state.submissions) {
    if (s.userId === userId && s.createdAt) out.push(s.createdAt);
  }
  for (const d of state.designs) {
    if (d.userId === userId && d.createdAt) out.push(d.createdAt);
  }
  for (const i of state.interviews) {
    if (i.userId === userId && i.status === 'COMPLETED' && i.updatedAt) out.push(i.updatedAt);
  }
  for (const r of state.interviewRoomSessions) {
    if (r.userId === userId && r.status === 'COMPLETED' && r.updatedAt) out.push(r.updatedAt);
  }
  for (const x of state.xpTransactions) {
    if (x.userId === userId && x.source !== 'ACHIEVEMENT' && x.createdAt) out.push(x.createdAt);
  }

  return out;
}
