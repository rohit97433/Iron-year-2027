import React, { useState } from 'react';
import {
  Flame,
  Check,
  Play,
  Sun,
  Sunset,
  Moon,
  Droplets,
  Smartphone,
  ShieldAlert,
  Sparkles,
  Building2,
  Home,
  Palmtree,
  Bookmark,
  ArrowUpDown,
  Lock,
  ThermometerSnowflake,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import { HABITS } from '../data/habits';
import { QUOTES_365 } from '../data/quotes365';
import { getScreenTimeCoachLine, getTodayCoachAlert } from '../data/coachEngine';
import {
  addDaysISO,
  getAccumulatedStats,
  getDayOfYear2027,
  getDayScoreSummary,
  getDaysRemainingInYear,
  getEffectiveDayMode,
  getHabitLabel,
  getHabitPointsForDay,
  getOverallActiveStreak,
  getScreenTimePoints,
  isHabitActiveOnDate,
} from '../lib/scoring';
import { DayLog, HabitDef, ShowerState, TimeSlot, VaultData } from '../types';

interface TodayTabProps {
  todayISO: string;
  vault: VaultData;
  onUpdateLog: (dateISO: string, updater: (prev: DayLog) => DayLog) => void;
  onTogglePinQuote: (dayIndex: number) => void;
  onStartTimer: (habit: HabitDef) => void;
  onOpenEndDay: (dateISO: string) => void;
}

const SLOT_META: { id: TimeSlot; label: string; icon: React.ReactNode }[] = [
  { id: 'morning', label: 'Morning Ignition', icon: <Sun className="w-4 h-4 text-amber-400" /> },
  { id: 'midday', label: 'Midday Focus & Flow', icon: <Sunset className="w-4 h-4 text-orange-400" /> },
  { id: 'evening', label: 'Evening Execution', icon: <Moon className="w-4 h-4 text-indigo-400" /> },
];

export const TodayTab: React.FC<TodayTabProps> = ({
  todayISO,
  vault,
  onUpdateLog,
  onTogglePinQuote,
  onStartTimer,
  onOpenEndDay,
}) => {
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [ironNote, setIronNote] = useState('');
  const [showIronPrompt, setShowIronPrompt] = useState(false);

  const log = vault.logs[todayISO];
  const dayNum = getDayOfYear2027(todayISO);
  const daysLeft = getDaysRemainingInYear(todayISO);
  const quote = QUOTES_365[Math.min(364, Math.max(0, dayNum - 1))];
  const isPinned = vault.settings.pinnedQuotes.includes(dayNum - 1);

  const activeSeasonId = todayISO <= '2027-04-30' ? 's1' : 's2';
  const seasonStats = getAccumulatedStats(activeSeasonId, todayISO, vault);
  const todayScore = getDayScoreSummary(todayISO, vault);
  const streak = getOverallActiveStreak(todayISO, vault);
  const mode = getEffectiveDayMode(todayISO, log);
  const coach = getTodayCoachAlert(todayISO, vault, todayScore.coreDoneCount, todayScore.coreTotalCount);

  // Check if yesterday wasn't locked in
  const yesterdayISO = addDaysISO(todayISO, -1);
  const showYesterdayPrompt = yesterdayISO >= '2027-01-01' && !vault.logs[yesterdayISO]?.reflection?.win && !vault.logs[yesterdayISO]?.reflection?.leak;

  const activeHabits = HABITS.filter((h) => isHabitActiveOnDate(h, todayISO, vault));
  const getSlot = (h: HabitDef): TimeSlot =>
    log?.slotOverrides?.[h.id] ?? (mode === 'office' ? vault.defaultSlots.office[h.id] : vault.defaultSlots.wfh[h.id]) ?? h.defaultSlotWfh;

  const toggleHabit = (h: HabitDef) => {
    onUpdateLog(todayISO, (prev) => ({
      ...prev,
      completed: { ...prev.completed, [h.id]: !prev.completed[h.id] },
    }));
  };

  const setShower = (state: ShowerState) => {
    onUpdateLog(todayISO, (prev) => ({ ...prev, shower: state }));
  };

  const waterGoal = log?.mvd ? 8 : 12;
  const setWater = (glasses: number) => {
    const clamped = Math.max(0, Math.min(12, glasses));
    onUpdateLog(todayISO, (prev) => ({
      ...prev,
      waterGlasses: clamped,
      completed: { ...prev.completed, hydration: clamped >= (prev.mvd ? 8 : 12) },
    }));
  };

  const setScreenTime = (minutes: number) => {
    onUpdateLog(todayISO, (prev) => ({ ...prev, screenTimeMin: minutes }));
  };

  const swapSlot = (habitId: string, nextSlot: TimeSlot) => {
    onUpdateLog(todayISO, (prev) => ({
      ...prev,
      slotOverrides: { ...(prev.slotOverrides || {}), [habitId]: nextSlot },
    }));
    setSwappingId(null);
  };

  const ringRadius = 48;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (todayScore.pct / 100) * ringCirc;

  const screenCoach = getScreenTimeCoachLine(log?.screenTimeMin);
  const screenPts = getScreenTimePoints(log?.screenTimeMin);

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Yesterday Reflection Gentle Banner */}
      {showYesterdayPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Yesterday ({yesterdayISO}) wasn&apos;t locked in yet — add your <strong>1 Win + 1 Leak (+5 pts)</strong> anytime.
            </span>
          </div>
          <button
            onClick={() => onOpenEndDay(yesterdayISO)}
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-obsidian-950 font-bold hover:bg-amber-400 transition"
          >
            Backfill Yesterday
          </button>
        </div>
      )}

      {/* Hero Countdown + Daily Fire Line + Live Ring */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 glass-card rounded-3xl p-5 sm:p-6 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-500/10 blur-[70px] pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 relative z-10">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <Flame className="w-3.5 h-3.5" /> Day {dayNum} / 365
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-zinc-300 tabular-nums">
                {daysLeft} days left in 2027
              </span>
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full bg-white/5 text-[11px] font-medium text-zinc-400">
                {quote.arc}
              </span>
            </div>
            <button
              onClick={() => onTogglePinQuote(dayNum - 1)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${
                isPinned
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isPinned ? 'currentColor' : 'none'} />
              {isPinned ? 'Pinned' : 'Pin Line'}
            </button>
          </div>

          <blockquote className="text-xl sm:text-2xl font-black tracking-tight text-white leading-snug relative z-10">
            “{quote.text}”
          </blockquote>

          {/* Controls row */}
          <div className="flex flex-wrap items-center gap-2 mt-5 relative z-10">
            <div className="inline-flex items-center rounded-xl bg-obsidian-900 border border-white/10 p-0.5">
              {(
                [
                  { id: 'office', label: 'Office', icon: Building2, activeCls: 'bg-indigo-500/25 text-indigo-200 border border-indigo-500/40' },
                  { id: 'wfh', label: 'WFH', icon: Home, activeCls: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40' },
                  { id: 'holiday', label: 'Holiday / Leave', icon: Palmtree, activeCls: 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40' },
                ] as const
              ).map((m) => {
                const MIcon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => onUpdateLog(todayISO, (prev) => ({ ...prev, mode: m.id }))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                      active ? m.activeCls : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    <MIcon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => onUpdateLog(todayISO, (prev) => ({ ...prev, mvd: !prev.mvd }))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                log?.mvd
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                  : 'bg-white/5 border-white/10 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {log?.mvd ? 'Minimum Viable Day ON' : 'Sick/Travel MVD'}
            </button>

            <div className="ml-auto flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-zinc-200 tabular-nums">
                🔥 Streak: <span className="text-amber-400">{streak.current}d</span>
              </div>
              <button
                onClick={() => onOpenEndDay(todayISO)}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-obsidian-950 font-black text-xs shadow-ember transition active:scale-[0.97]"
              >
                {log?.lockedIn ? 'Edit Day Lock-In' : 'End Day (+5)'}
              </button>
            </div>
          </div>
        </div>

        {/* Today Pace Ring + Triple Readout */}
        <div className="xl:col-span-4 glass-card rounded-3xl p-5 flex items-center gap-5">
          <div className="relative shrink-0">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 116 116">
              <circle cx="58" cy="58" r={ringRadius} stroke="rgba(255,255,255,0.07)" strokeWidth="10" fill="none" />
              <circle
                cx="58"
                cy="58"
                r={ringRadius}
                stroke={todayScore.pct >= 90 ? '#10B981' : todayScore.pct >= 70 ? '#F59E0B' : '#F43F5E'}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black tabular-nums text-white">{todayScore.pct}%</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Today</span>
            </div>
          </div>

          <div className="space-y-2.5 flex-1 min-w-0">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold">Today Points</div>
              <div className="text-xl font-black tabular-nums text-white">
                {todayScore.earned} <span className="text-xs text-zinc-500 font-semibold">/ {todayScore.maxPossible}</span>
              </div>
            </div>
            <div className="pt-2 border-t border-white/5">
              <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1">
                <Trophy className="w-3 h-3" /> {activeSeasonId === 's1' ? 'Season 1 (May 1)' : 'Season 2 (Dec 31)'}
              </div>
              <div className="text-xs font-bold text-zinc-200 tabular-nums mt-0.5">
                {seasonStats.score.toLocaleString()} <span className="text-zinc-500">/ {seasonStats.maxSoFar.toLocaleString()} max</span>
              </div>
              <div className="text-[11px] text-zinc-400 tabular-nums">Target: {seasonStats.target.toLocaleString()} pts</div>
              <div className="w-full h-1.5 rounded-full bg-white/10 mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${seasonStats.targetPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {mode === 'holiday' && (
        <div className="flex items-center gap-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 px-4 py-3 text-xs text-cyan-200">
          <Palmtree className="w-4 h-4 text-cyan-300 shrink-0" />
          <span>
            <strong>Holiday / Leave Day active:</strong> Office Deep Work (15 pts) is hidden and removed from today&apos;s max score — zero streak penalty, zero scold.
          </span>
        </div>
      )}

      {/* Firm Coach Booster / Scold Banner */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          coach.level === 'red'
            ? 'bg-rose-500/10 border-rose-500/50 animate-red-pulse shadow-crimsonGlow'
            : coach.level === 'yellow'
            ? 'bg-amber-500/10 border-amber-500/40'
            : 'bg-emerald-500/10 border-emerald-500/35 shadow-emeraldGlow'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              coach.level === 'red'
                ? 'bg-rose-500/20 text-rose-400'
                : coach.level === 'yellow'
                ? 'bg-amber-500/20 text-amber-400'
                : 'bg-emerald-500/20 text-emerald-400'
            }`}
          >
            {coach.level === 'boost' ? <Sparkles className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
          </div>
          <div>
            <div
              className={`text-[11px] font-black uppercase tracking-widest ${
                coach.level === 'red' ? 'text-rose-300' : coach.level === 'yellow' ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {coach.title}
            </div>
            <p className="text-sm font-semibold text-white mt-0.5">{coach.message}</p>
            <p className="text-xs text-zinc-300 mt-1">{coach.push}</p>
          </div>
        </div>
      </div>

      {/* Grouped Interactive Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {SLOT_META.map((slot) => {
          const items = activeHabits.filter((h) => getSlot(h) === slot.id);
          return (
            <div key={slot.id} className="glass-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <div className="flex items-center gap-2">
                  {slot.icon}
                  <h3 className="text-sm font-black tracking-tight text-white">{slot.label}</h3>
                </div>
                <span className="text-[11px] font-mono text-zinc-400 tabular-nums">{items.length}</span>
              </div>

              <div className="space-y-2.5">
                {items.map((h) => {
                  const label = getHabitLabel(h, vault);
                  const pts = getHabitPointsForDay(h, log);
                  const done =
                    h.kind === 'screenTime'
                      ? log?.screenTimeMin !== undefined && log.screenTimeMin <= 120
                      : h.kind === 'hydration'
                      ? (log?.waterGlasses ?? 0) >= waterGoal || Boolean(log?.completed[h.id])
                      : h.kind === 'reflection'
                      ? Boolean(log?.reflection && (log.reflection.win.trim() || log.reflection.leak.trim()))
                      : h.kind === 'shower'
                      ? log?.shower === 'cold'
                      : Boolean(log?.completed[h.id]);

                  return (
                    <div
                      key={h.id}
                      className={`rounded-2xl p-3.5 border transition-all ${
                        done
                          ? 'bg-emerald-500/[0.07] border-emerald-500/30'
                          : 'bg-obsidian-850/90 border-white/[0.06] hover:border-amber-500/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {h.kind !== 'screenTime' && h.kind !== 'shower' && h.kind !== 'reflection' && (
                            <button
                              onClick={() => toggleHabit(h)}
                              className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 transition ${
                                done
                                  ? 'bg-emerald-500 border-emerald-400 text-obsidian-950 animate-pop'
                                  : 'bg-obsidian-950 border-white/15 hover:border-amber-400'
                              }`}
                            >
                              {done && <Check className="w-4 h-4 stroke-[3]" />}
                            </button>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-sm font-bold ${done ? 'text-emerald-200' : 'text-white'}`}>{label}</span>
                              {(h.id === 'gym' || h.id === 'martial_arts') && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/35 text-[9px] font-bold uppercase text-amber-300">
                                  Pillar
                                </span>
                              )}
                              {h.kind === 'shower' && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-[9px] font-bold uppercase text-cyan-300">
                                  Bonus
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">
                              {log?.mvd && h.mvdMinNote ? `MVD: ${h.mvdMinNote}` : h.shortDesc}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className={`font-mono text-xs font-bold tabular-nums ${done ? 'text-emerald-300' : 'text-zinc-400'}`}>
                            {pts > 0 ? `+${pts}` : `${h.points}p`}
                          </span>
                          <button
                            onClick={() => setSwappingId(swappingId === h.id ? null : h.id)}
                            className="text-zinc-500 hover:text-amber-400 p-1 rounded-md hover:bg-white/5"
                            title="Swap time slot for today"
                          >
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Slot Swap Pills */}
                      {swappingId === h.id && (
                        <div className="flex items-center gap-1.5 mt-2.5 pt-2.5 border-t border-white/5">
                          <span className="text-[10px] text-zinc-500 mr-1">Move today:</span>
                          {(['morning', 'midday', 'evening'] as TimeSlot[]).map((s) => (
                            <button
                              key={s}
                              onClick={() => swapSlot(h.id, s)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold capitalize transition ${
                                getSlot(h) === s
                                  ? 'bg-amber-500 text-obsidian-950'
                                  : 'bg-obsidian-950 text-zinc-300 border border-white/10 hover:border-amber-400'
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Timer launch */}
                      {h.kind === 'timer' && (
                        <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-white/5">
                          <span className="text-[10px] text-zinc-400 font-mono">
                            {log?.timerMinutes?.[h.id] ? `Logged ${log.timerMinutes[h.id]}m` : `Preset: ${h.defaultTimerMin}m`}
                          </span>
                          <button
                            onClick={() => onStartTimer(h)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 text-[11px] font-bold transition"
                          >
                            <Play className="w-3 h-3 fill-current" /> Start Timer
                          </button>
                        </div>
                      )}

                      {/* Screen Time Tiered Control */}
                      {h.kind === 'screenTime' && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/5 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="flex items-center gap-1 text-zinc-300 font-semibold">
                              <Smartphone className="w-3.5 h-3.5 text-amber-400" />
                              {log?.screenTimeMin !== undefined ? `${(log.screenTimeMin / 60).toFixed(1)}h (${log.screenTimeMin}m)` : 'Set today'}
                            </span>
                            <span className="font-bold text-amber-300">{screenPts.label}</span>
                          </div>
                          <input
                            type="range"
                            min={15}
                            max={240}
                            step={15}
                            value={log?.screenTimeMin ?? 90}
                            onChange={(e) => setScreenTime(Number(e.target.value))}
                            className="w-full accent-amber-500"
                          />
                          <div className="flex gap-1.5 flex-wrap">
                            {[
                              { m: 45, lbl: '≤1h (10p)' },
                              { m: 75, lbl: '1.25h (7p)' },
                              { m: 105, lbl: '1.75h (4p)' },
                              { m: 150, lbl: '>2h (0p)' },
                            ].map((p) => (
                              <button
                                key={p.m}
                                onClick={() => setScreenTime(p.m)}
                                className="px-2 py-1 rounded-lg bg-obsidian-950 border border-white/10 text-[10px] font-semibold text-zinc-300 hover:border-amber-400"
                              >
                                {p.lbl}
                              </button>
                            ))}
                          </div>
                          <p
                            className={`text-[11px] font-medium ${
                              screenCoach.tone === 'emerald'
                                ? 'text-emerald-300'
                                : screenCoach.tone === 'amber'
                                ? 'text-amber-300'
                                : screenCoach.tone === 'orange'
                                ? 'text-orange-300'
                                : screenCoach.tone === 'rose'
                                ? 'text-rose-300'
                                : 'text-zinc-400'
                            }`}
                          >
                            {screenCoach.line}
                          </p>
                        </div>
                      )}

                      {/* Cold Shower 3-state */}
                      {h.kind === 'shower' && (
                        <div className="flex items-center gap-1.5 mt-2.5 pt-2.5 border-t border-white/5">
                          <ThermometerSnowflake className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          {(['cold', 'warm', 'none'] as ShowerState[]).map((s) => (
                            <button
                              key={s}
                              onClick={() => setShower(s)}
                              className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition ${
                                log?.shower === s
                                  ? s === 'cold'
                                    ? 'bg-cyan-500/25 border border-cyan-400 text-cyan-200'
                                    : 'bg-white/15 border border-white/30 text-white'
                                  : 'bg-obsidian-950 border border-white/10 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {s === 'cold' ? 'Cold +5' : s === 'warm' ? 'Warm +1' : 'No Shower'}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Hydration 3L tap counter */}
                      {h.kind === 'hydration' && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/5 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-[11px] font-bold text-cyan-300 tabular-nums">
                            <Droplets className="w-3.5 h-3.5" /> {((log?.waterGlasses ?? 0) * 0.25).toFixed(2)}L / {(waterGoal * 0.25).toFixed(2)}L{log?.mvd ? ' (MVD)' : ''}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setWater((log?.waterGlasses ?? 0) - 1)}
                              className="w-7 h-7 rounded-lg bg-obsidian-950 border border-white/10 text-zinc-300 font-bold"
                            >
                              -
                            </button>
                            <button
                              onClick={() => setWater((log?.waterGlasses ?? 0) + 1)}
                              className="px-2.5 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 text-xs font-bold"
                            >
                              +1 glass
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Reflection quick button */}
                      {h.kind === 'reflection' && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/5 flex items-center justify-between">
                          <span className="text-[11px] text-zinc-400 truncate">
                            {log?.reflection?.win ? `Win: ${log.reflection.win}` : 'Log 1 Win + 1 Leak'}
                          </span>
                          <button
                            onClick={() => onOpenEndDay(todayISO)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-bold shrink-0"
                          >
                            {log?.reflection ? 'Edit' : 'Open'}
                          </button>
                        </div>
                      )}

                      {/* Iron Rule subtle reset prompt */}
                      {h.id === 'iron_rule' && !done && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/5">
                          {!showIronPrompt ? (
                            <button
                              onClick={() => setShowIronPrompt(true)}
                              className="text-[10px] text-zinc-500 hover:text-rose-300 font-semibold transition"
                            >
                              Slipped? Log 1-line trigger reset
                            </button>
                          ) : (
                            <div className="flex gap-1.5">
                              <input
                                value={ironNote}
                                onChange={(e) => setIronNote(e.target.value)}
                                placeholder="What triggered it?"
                                className="flex-1 rounded-lg bg-obsidian-950 border border-rose-500/30 px-2.5 py-1 text-[11px] text-white"
                              />
                              <button
                                onClick={() => {
                                  onUpdateLog(todayISO, (prev) => ({ ...prev, ironTrigger: ironNote.trim() }));
                                  setShowIronPrompt(false);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-200 text-[10px] font-bold"
                              >
                                Save
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {items.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-zinc-500">
                    <Lock className="w-4 h-4 mx-auto mb-1 opacity-60" />
                    No habits scheduled here.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
