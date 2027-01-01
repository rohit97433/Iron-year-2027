import { HABITS, MONTHLY_BADGES, SEASONS } from '../data/habits';
import { DayLog, DayMode, HabitDef, SeasonId, VaultData } from '../types';

export const YEAR_START = '2027-01-01';
export const YEAR_END = '2027-12-31';

export function formatDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const iso = formatDateISO(now);
  // Clamp gracefully into 2027 if testing right around New Year
  if (iso < YEAR_START) return YEAR_START;
  if (iso > YEAR_END) return YEAR_END;
  return iso;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysISO(iso: string, delta: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + delta);
  return formatDateISO(d);
}

export function diffDaysISO(start: string, end: string): number {
  const a = parseISO(start).getTime();
  const b = parseISO(end).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function getDayOfYear2027(iso: string): number {
  const clamped = iso < YEAR_START ? YEAR_START : iso > YEAR_END ? YEAR_END : iso;
  return diffDaysISO(YEAR_START, clamped) + 1; // 1..365
}

export function getDaysRemainingInYear(iso: string): number {
  return Math.max(0, 365 - getDayOfYear2027(iso));
}

export function getWeekKey(iso: string): string {
  const d = parseISO(iso);
  const target = new Date(d.valueOf());
  const dayNr = (d.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((target.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
  return `${target.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function getDefaultDayMode(iso: string): DayMode {
  const dow = parseISO(iso).getDay(); // 0=Sun, 2=Tue, 3=Wed, 4=Thu
  return dow >= 2 && dow <= 4 ? 'office' : 'wfh';
}

export function getEffectiveDayMode(iso: string, log?: DayLog): DayMode {
  return log?.mode ?? getDefaultDayMode(iso);
}

export function getScreenTimePoints(minutes?: number): { points: number; tier: 'elite' | 'strong' | 'ceiling' | 'fail' | 'unset'; label: string } {
  if (minutes === undefined || minutes === null || Number.isNaN(minutes)) {
    return { points: 0, tier: 'unset', label: 'Not logged' };
  }
  if (minutes <= 60) return { points: 10, tier: 'elite', label: '≤ 1h · Elite' };
  if (minutes <= 90) return { points: 7, tier: 'strong', label: '1–1.5h · Strong' };
  if (minutes <= 120) return { points: 4, tier: 'ceiling', label: '1.5–2h · Ceiling' };
  return { points: 0, tier: 'fail', label: '> 2h · Scold' };
}

export function isGymScheduledOnDate(iso: string, vault: VaultData): boolean {
  const weekKey = getWeekKey(iso);
  const chosen = vault.weeklyGymDays[weekKey];
  const dow = parseISO(iso).getDay();
  if (!chosen || chosen.length === 0) {
    // Default Mon, Tue, Thu, Fri, Sat (5 days) until user picks that week
    return [1, 2, 4, 5, 6].includes(dow);
  }
  return chosen.includes(dow);
}

export function isHabitUnlocked(habit: HabitDef, iso: string, vault: VaultData): boolean {
  const state = vault.habitStates[habit.id];
  if (!state) return !habit.defaultLocked;
  if (!state.unlocked) return false;
  if (state.unlockedSince && iso < state.unlockedSince) return false;
  return true;
}

export function isHabitActiveOnDate(habit: HabitDef, iso: string, vault: VaultData): boolean {
  if (!isHabitUnlocked(habit, iso, vault)) return false;
  const mode = getEffectiveDayMode(iso, vault.logs[iso]);
  if (habit.id === 'deep_work' && mode === 'holiday') return false;
  if (habit.usesWeeklySchedule) return isGymScheduledOnDate(iso, vault);
  return true;
}

export function getHabitLabel(habit: HabitDef, vault: VaultData): string {
  if (habit.id === 'iron_rule') return vault.settings.ironRuleCodeWord || 'Iron Rule';
  return habit.label;
}

export function getHabitPointsForDay(habit: HabitDef, log?: DayLog): number {
  if (!log) return 0;
  if (habit.kind === 'screenTime') return getScreenTimePoints(log.screenTimeMin).points;
  if (habit.kind === 'shower') {
    if (log.shower === 'cold') return 5;
    if (log.shower === 'warm') return 1;
    return 0;
  }
  if (habit.kind === 'hydration') {
    const g = log.waterGlasses ?? 0;
    const goal = log.mvd ? 8 : 12;
    return g >= goal || log.completed[habit.id] ? habit.points : 0;
  }
  if (habit.kind === 'reflection') {
    return log.reflection && (log.reflection.win.trim() || log.reflection.leak.trim()) ? habit.points : 0;
  }
  return log.completed[habit.id] ? habit.points : 0;
}

export function getDayScoreSummary(iso: string, vault: VaultData) {
  const log = vault.logs[iso];
  let earned = 0;
  let coreEarned = 0;
  let maxPossible = 0;
  let coreMax = 0;
  let bonusEarned = 0;
  let coreDoneCount = 0;
  let coreTotalCount = 0;

  for (const h of HABITS) {
    const active = isHabitActiveOnDate(h, iso, vault);
    if (!active) continue;
    const pts = getHabitPointsForDay(h, log);
    earned += pts;

    if (h.isCore) {
      coreEarned += pts;
      coreMax += h.points;
      maxPossible += h.points;
      coreTotalCount += 1;
      const isDone =
        h.kind === 'screenTime'
          ? log?.screenTimeMin !== undefined && log.screenTimeMin <= 120
          : h.kind === 'reflection'
          ? Boolean(log?.reflection && (log.reflection.win.trim() || log.reflection.leak.trim()))
          : h.kind === 'hydration'
          ? (log?.waterGlasses ?? 0) >= (log?.mvd ? 8 : 12) || Boolean(log?.completed[h.id])
          : Boolean(log?.completed[h.id]);
      if (isDone) coreDoneCount += 1;
    } else {
      bonusEarned += pts;
      // Cold shower only adds to max if user actually took a shower that day
      if (h.kind === 'shower') {
        if (log?.shower === 'cold' || log?.shower === 'warm') {
          maxPossible += h.points;
        }
      } else {
        maxPossible += h.points;
      }
    }
  }

  const pct = maxPossible > 0 ? Math.round((earned / maxPossible) * 100) : 0;
  return {
    iso,
    earned,
    maxPossible,
    coreEarned,
    coreMax,
    bonusEarned,
    coreDoneCount,
    coreTotalCount,
    pct,
    lockedIn: Boolean(log?.lockedIn),
    mvd: Boolean(log?.mvd),
  };
}

export function getSeasonRange(season: SeasonId): { start: string; end: string; target: number; bronze: number; silver: number; gold: number; totalDays: number } {
  if (season === 's1') {
    return { start: SEASONS.s1.start, end: SEASONS.s1.end, target: SEASONS.s1.silver, bronze: SEASONS.s1.bronze, silver: SEASONS.s1.silver, gold: SEASONS.s1.gold, totalDays: SEASONS.s1.days };
  }
  if (season === 's2') {
    return { start: SEASONS.s2.start, end: SEASONS.s2.end, target: SEASONS.s2.silver, bronze: SEASONS.s2.bronze, silver: SEASONS.s2.silver, gold: SEASONS.s2.gold, totalDays: SEASONS.s2.days };
  }
  return {
    start: YEAR_START,
    end: YEAR_END,
    target: SEASONS.s1.silver + SEASONS.s2.silver,
    bronze: SEASONS.s1.bronze + SEASONS.s2.bronze,
    silver: SEASONS.s1.silver + SEASONS.s2.silver,
    gold: SEASONS.s1.gold + SEASONS.s2.gold,
    totalDays: 365,
  };
}

export function getAccumulatedStats(season: SeasonId, upToISO: string, vault: VaultData) {
  const range = getSeasonRange(season);
  const effectiveEnd = upToISO < range.start ? range.start : upToISO > range.end ? range.end : upToISO;
  let score = 0;
  let maxSoFar = 0;
  let daysElapsed = 0;

  if (upToISO >= range.start) {
    let cur = range.start;
    while (cur <= effectiveEnd) {
      const s = getDayScoreSummary(cur, vault);
      score += s.earned;
      maxSoFar += s.maxPossible;
      daysElapsed += 1;
      cur = addDaysISO(cur, 1);
    }
  }

  const pacePct = maxSoFar > 0 ? Math.round((score / maxSoFar) * 100) : 0;
  const targetPct = Math.min(100, Math.round((score / range.target) * 100));
  const avgDaily = daysElapsed > 0 ? Math.round(score / daysElapsed) : 0;

  return {
    ...range,
    score,
    maxSoFar,
    daysElapsed,
    daysLeft: Math.max(0, range.totalDays - daysElapsed),
    pacePct,
    targetPct,
    avgDaily,
    status:
      pacePct >= 90
        ? { label: 'On Fire', color: 'emerald' }
        : pacePct >= 75
        ? { label: 'On Track', color: 'amber' }
        : pacePct >= 50
        ? { label: 'Slipping', color: 'orange' }
        : { label: 'Red Zone', color: 'rose' },
  };
}

export function getHabitStatsForRange(habit: HabitDef, start: string, end: string, vault: VaultData) {
  let done = 0;
  let expected = 0;
  let coldCount = 0;
  let showerCount = 0;
  let cur = start;
  while (cur <= end) {
    if (isHabitActiveOnDate(habit, cur, vault)) {
      const log = vault.logs[cur];
      if (habit.kind === 'shower') {
        if (log?.shower === 'cold') {
          coldCount += 1;
          showerCount += 1;
        } else if (log?.shower === 'warm') {
          showerCount += 1;
        }
      } else {
        expected += 1;
        const pts = getHabitPointsForDay(habit, log);
        const passed = habit.kind === 'screenTime' ? log?.screenTimeMin !== undefined && log.screenTimeMin <= 120 : pts > 0;
        if (passed) done += 1;
      }
    }
    cur = addDaysISO(cur, 1);
  }
  if (habit.kind === 'shower') {
    const pct = showerCount > 0 ? Math.round((coldCount / showerCount) * 100) : 0;
    return { done: coldCount, expected: showerCount, pct };
  }
  const pct = expected > 0 ? Math.round((done / expected) * 100) : 0;
  return { done, expected, pct };
}

export function getConsecutiveMisses(habit: HabitDef, todayISO: string, vault: VaultData): number {
  let misses = 0;
  let cur = addDaysISO(todayISO, -1);
  for (let i = 0; i < 14 && cur >= YEAR_START; i++) {
    if (isHabitActiveOnDate(habit, cur, vault)) {
      const log = vault.logs[cur];
      if (habit.kind === 'shower') break;
      const pts = getHabitPointsForDay(habit, log);
      const passed = habit.kind === 'screenTime' ? log?.screenTimeMin !== undefined && log.screenTimeMin <= 120 : pts > 0;
      if (!passed) misses += 1;
      else break;
    }
    cur = addDaysISO(cur, -1);
  }
  return misses;
}

export function getOverallActiveStreak(todayISO: string, vault: VaultData): { current: number; best: number } {
  let best = 0;
  let run = 0;
  let cur = YEAR_START;
  while (cur <= todayISO) {
    const s = getDayScoreSummary(cur, vault);
    if (s.maxPossible > 0 && s.earned >= Math.round(s.maxPossible * 0.6)) {
      run += 1;
      if (run > best) best = run;
    } else if (cur !== todayISO) {
      run = 0;
    }
    cur = addDaysISO(cur, 1);
  }
  return { current: run, best };
}

export interface MonthlyReport {
  key: string;
  name: string;
  short: string;
  title: string;
  score: number;
  maxPossible: number;
  pct: number;
  avgDaily: number;
  gymDays: number;
  avgScreenMin: number | null;
  weightDelta: number | null;
  badge: 'gold' | 'silver' | 'bronze' | 'none';
  deltaPct: number | null;
  deltaAvg: number | null;
}

export function getMonthlyReports(upToISO: string, vault: VaultData): MonthlyReport[] {
  const reports: MonthlyReport[] = [];
  for (const m of MONTHLY_BADGES) {
    const start = `${m.key}-01`;
    const endFull = `${m.key}-${String(m.days).padStart(2, '0')}`;
    const isFuture = start > upToISO;
    const end = upToISO < endFull ? upToISO : endFull;

    let score = 0;
    let maxPossible = 0;
    let daysCount = 0;
    let gymDays = 0;
    let screenSum = 0;
    let screenCount = 0;

    if (!isFuture) {
      let cur = start;
      while (cur <= end) {
        const s = getDayScoreSummary(cur, vault);
        score += s.earned;
        maxPossible += s.maxPossible;
        daysCount += 1;
        const log = vault.logs[cur];
        if (log?.completed?.gym) gymDays += 1;
        if (log?.screenTimeMin !== undefined) {
          screenSum += log.screenTimeMin;
          screenCount += 1;
        }
        cur = addDaysISO(cur, 1);
      }
    }

    const monthWeights = vault.weights
      .filter((w) => w.date >= start && w.date <= endFull)
      .sort((a, b) => a.date.localeCompare(b.date));
    const weightDelta =
      monthWeights.length >= 2
        ? Number((monthWeights[monthWeights.length - 1].weightKg - monthWeights[0].weightKg).toFixed(1))
        : null;

    const pct = maxPossible > 0 ? Math.round((score / maxPossible) * 100) : 0;
    const avgDaily = daysCount > 0 ? Math.round(score / daysCount) : 0;
    const badge: MonthlyReport['badge'] =
      daysCount === 0 || isFuture
        ? 'none'
        : pct >= 90
        ? 'gold'
        : pct >= 80
        ? 'silver'
        : pct >= 70
        ? 'bronze'
        : 'none';

    const prev = reports[reports.length - 1];
    reports.push({
      key: m.key,
      name: m.name,
      short: m.short,
      title: m.title,
      score,
      maxPossible,
      pct,
      avgDaily,
      gymDays,
      avgScreenMin: screenCount > 0 ? Math.round(screenSum / screenCount) : null,
      weightDelta,
      badge,
      deltaPct: prev && !isFuture && prev.maxPossible > 0 ? pct - prev.pct : null,
      deltaAvg: prev && !isFuture && prev.avgDaily > 0 ? avgDaily - prev.avgDaily : null,
    });
  }
  return reports;
}

export function getWeeklyAudit(todayISO: string, vault: VaultData) {
  const start = addDaysISO(todayISO, -6) < YEAR_START ? YEAR_START : addDaysISO(todayISO, -6);
  const rows = HABITS.filter((h) => h.isCore || isHabitUnlocked(h, todayISO, vault)).map((h) => ({
    habit: h,
    label: getHabitLabel(h, vault),
    ...getHabitStatsForRange(h, start, todayISO, vault),
  }));
  const valid = rows.filter((r) => r.expected > 0);
  const wins = [...valid].sort((a, b) => b.pct - a.pct).slice(0, 3);
  const leaks = [...valid].filter((r) => r.pct < 80).sort((a, b) => a.pct - b.pct).slice(0, 3);
  const reflections: { date: string; win: string; leak: string }[] = [];
  let cur = start;
  while (cur <= todayISO) {
    const r = vault.logs[cur]?.reflection;
    if (r && (r.win.trim() || r.leak.trim())) {
      reflections.push({ date: cur, win: r.win, leak: r.leak });
    }
    cur = addDaysISO(cur, 1);
  }
  return { start, end: todayISO, wins, leaks, reflections };
}
