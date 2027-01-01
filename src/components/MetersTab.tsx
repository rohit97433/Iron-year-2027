import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Trophy,
  Flame,
  Calendar,
  Search,
  Sparkles,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Award,
} from 'lucide-react';
import { HABITS, SEASONS } from '../data/habits';
import { getMonthlyVerdict } from '../data/coachEngine';
import {
  addDaysISO,
  getAccumulatedStats,
  getDayScoreSummary,
  getHabitLabel,
  getHabitStatsForRange,
  getMonthlyReports,
  getWeeklyAudit,
  isHabitUnlocked,
  YEAR_END,
  YEAR_START,
} from '../lib/scoring';
import { SeasonId, VaultData } from '../types';

interface MetersTabProps {
  todayISO: string;
  vault: VaultData;
  onSelectDay: (iso: string) => void;
}

export const MetersTab: React.FC<MetersTabProps> = ({ todayISO, vault, onSelectDay }) => {
  const [season, setSeason] = useState<SeasonId>(todayISO <= '2027-04-30' ? 's1' : 's2');
  const [search, setSearch] = useState('');

  const stats = getAccumulatedStats(season, todayISO, vault);
  const s1Stats = getAccumulatedStats('s1', todayISO, vault);
  const s2Stats = getAccumulatedStats('s2', todayISO, vault);
  const monthlyReports = useMemo(() => getMonthlyReports(todayISO, vault), [todayISO, vault]);
  const audit = useMemo(() => getWeeklyAudit(todayISO, vault), [todayISO, vault]);

  // All 365 days of 2027 for heatmap
  const allDays = useMemo(() => {
    const arr: { iso: string; pct: number; earned: number; max: number; isFuture: boolean; mvd: boolean }[] = [];
    let cur = YEAR_START;
    while (cur <= YEAR_END) {
      const s = getDayScoreSummary(cur, vault);
      arr.push({ iso: cur, pct: s.pct, earned: s.earned, max: s.maxPossible, isFuture: cur > todayISO, mvd: s.mvd });
      cur = addDaysISO(cur, 1);
    }
    return arr;
  }, [todayISO, vault]);

  const habitRows = useMemo(() => {
    return HABITS.filter((h) => h.isCore || isHabitUnlocked(h, todayISO, vault)).map((h) => ({
      habit: h,
      label: getHabitLabel(h, vault),
      ...getHabitStatsForRange(h, stats.start, todayISO < stats.start ? stats.start : todayISO > stats.end ? stats.end : todayISO, vault),
    }));
  }, [stats.start, stats.end, todayISO, vault]);

  const reflections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.entries(vault.logs)
      .filter(([, l]) => l.reflection && (l.reflection.win.trim() || l.reflection.leak.trim()))
      .map(([date, l]) => ({ date, win: l.reflection!.win, leak: l.reflection!.leak }))
      .filter((r) => !q || r.win.toLowerCase().includes(q) || r.leak.toLowerCase().includes(q) || r.date.includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [vault.logs, search]);

  const currentMonthReport = monthlyReports.find((m) => m.key === todayISO.slice(0, 7)) || monthlyReports[0];

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Season Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-amber-400" /> Meters &amp; History
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">Live triple scoreboard, 365-day heatmap, monthly deltas &amp; searchable reflections.</p>
        </div>
        <div className="flex gap-1.5 p-1 rounded-xl bg-obsidian-850 border border-white/10">
          {([
            { id: 's1', label: 'Season 1 (May 1)' },
            { id: 's2', label: 'Season 2 (Dec 31)' },
            { id: 'year', label: 'Full 2027' },
          ] as { id: SeasonId; label: string }[]).map((t) => (
            <button
              key={t.id}
              onClick={() => setSeason(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                season === t.id ? 'bg-amber-500 text-obsidian-950 shadow-ember' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Triple Readout Scoreboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Your Score</div>
          <div className="text-3xl font-black tabular-nums text-white mt-1">{stats.score.toLocaleString()}</div>
          <div className="text-xs text-zinc-400 mt-1 tabular-nums">Avg {stats.avgDaily} pts/day · {stats.daysElapsed}d elapsed</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Max Possible So Far</div>
          <div className="text-3xl font-black tabular-nums text-white mt-1">{stats.maxSoFar.toLocaleString()}</div>
          <div className="text-xs text-zinc-400 mt-1">Excludes locked habits &amp; rest days</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Target ({season === 's1' ? 'May 1' : season === 's2' ? 'Dec 31' : '2027'})</div>
          <div className="text-3xl font-black tabular-nums text-white mt-1">{stats.target.toLocaleString()}</div>
          <div className="text-xs text-zinc-400 mt-1 tabular-nums">{stats.targetPct}% reached · {stats.daysLeft}d left</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Live Pace Status</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-black tabular-nums text-white">{stats.pacePct}%</span>
            <span
              className={`text-xs font-black uppercase px-2 py-0.5 rounded-lg ${
                stats.status.color === 'emerald'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : stats.status.color === 'amber'
                  ? 'bg-amber-500/20 text-amber-300'
                  : stats.status.color === 'orange'
                  ? 'bg-orange-500/20 text-orange-300'
                  : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {stats.status.label}
            </span>
          </div>
          <div className="text-xs text-zinc-400 mt-1 tabular-nums">
            S1: {s1Stats.score.toLocaleString()} / {SEASONS.s1.silver.toLocaleString()} · S2: {s2Stats.score.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Tier Bars (Bronze / Silver / Gold) */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Milestone Target Ladder
          </h3>
          <span className="text-xs font-mono text-zinc-400 tabular-nums">
            {stats.score.toLocaleString()} / {stats.gold.toLocaleString()} Gold
          </span>
        </div>
        <div className="relative w-full h-4 rounded-full bg-obsidian-950 border border-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-emerald-400 transition-all duration-700"
            style={{ width: `${Math.min(100, (stats.score / stats.gold) * 100)}%` }}
          />
          <div className="absolute top-0 bottom-0 w-0.5 bg-orange-300/70" style={{ left: `${(stats.bronze / stats.gold) * 100}%` }} title={`Bronze: ${stats.bronze}`} />
          <div className="absolute top-0 bottom-0 w-0.5 bg-white/80" style={{ left: `${(stats.silver / stats.gold) * 100}%` }} title={`Silver: ${stats.silver}`} />
        </div>
        <div className="flex justify-between text-[11px] font-bold mt-2 tabular-nums">
          <span className="text-orange-300">Bronze: {stats.bronze.toLocaleString()}</span>
          <span className="text-white">Silver (Major Win): {stats.silver.toLocaleString()}</span>
          <span className="text-amber-300">Gold (Unbreakable): {stats.gold.toLocaleString()}</span>
        </div>
      </div>

      {/* Clickable 365-Day Heatmap */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400" /> 365-Day Heatmap (Click any day for full scorecard)
          </h3>
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
            <span>Less</span>
            <span className="w-3 h-3 rounded-sm bg-obsidian-800 border border-white/5" />
            <span className="w-3 h-3 rounded-sm bg-rose-500/40" />
            <span className="w-3 h-3 rounded-sm bg-amber-500/50" />
            <span className="w-3 h-3 rounded-sm bg-emerald-500/55" />
            <span className="w-3 h-3 rounded-sm bg-emerald-400" />
            <span>More</span>
          </div>
        </div>
        <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] sm:grid-cols-[repeat(37,minmax(0,1fr))] gap-1 overflow-x-auto pb-1">
          {allDays.map((d) => {
            const bg = d.isFuture
              ? 'bg-white/[0.03]'
              : d.earned === 0
              ? 'bg-obsidian-800 border border-white/5'
              : d.pct >= 90
              ? 'bg-emerald-400'
              : d.pct >= 75
              ? 'bg-emerald-500/60'
              : d.pct >= 50
              ? 'bg-amber-500/55'
              : 'bg-rose-500/50';
            return (
              <button
                key={d.iso}
                onClick={() => onSelectDay(d.iso)}
                title={`${d.iso}: ${d.earned}/${d.max} pts (${d.pct}%)${d.mvd ? ' · MVD' : ''}`}
                className={`aspect-square rounded-[3px] min-w-[10px] transition-transform hover:scale-125 hover:z-10 ${bg} ${
                  d.iso === todayISO
                    ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-obsidian-900'
                    : d.mvd
                    ? 'ring-1 ring-cyan-300/80'
                    : ''
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Per-Habit Done vs Should-Have-Done */}
      <div className="glass-card rounded-3xl p-5">
        <h3 className="text-sm font-black text-white mb-4 flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-400" /> Habit Pace (Done vs. Should-Have-Done)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {habitRows.map((r) => (
            <div key={r.habit.id} className="rounded-2xl bg-obsidian-850 border border-white/5 p-3.5">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-white">{r.label}</span>
                <span className="font-mono font-bold tabular-nums text-zinc-300">
                  {r.done}/{r.expected} ·{' '}
                  <span className={r.pct >= 80 ? 'text-emerald-400' : r.pct >= 60 ? 'text-amber-400' : 'text-rose-400'}>
                    {r.pct}%
                  </span>
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-obsidian-950 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    r.pct >= 90 ? 'bg-emerald-400' : r.pct >= 75 ? 'bg-amber-400' : r.pct >= 50 ? 'bg-orange-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${r.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 12 Monthly Milestone Badges & Month-vs-Last-Month Board */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" /> Monthly Mini-Milestones &amp; Month-vs-Month Board
          </h3>
          <span className="text-xs text-zinc-400">
            {getMonthlyVerdict(currentMonthReport.pct, currentMonthReport.deltaPct, currentMonthReport.name)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
          {monthlyReports.map((m) => (
            <div
              key={m.key}
              className={`rounded-2xl p-3 border ${
                m.badge === 'gold'
                  ? 'bg-amber-500/15 border-amber-400/50'
                  : m.badge === 'silver'
                  ? 'bg-zinc-300/10 border-zinc-300/35'
                  : m.badge === 'bronze'
                  ? 'bg-orange-500/10 border-orange-400/35'
                  : 'bg-obsidian-850 border-white/5'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-white">{m.short}</span>
                <span
                  className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                    m.badge === 'gold'
                      ? 'bg-amber-400 text-obsidian-950'
                      : m.badge === 'silver'
                      ? 'bg-zinc-200 text-obsidian-950'
                      : m.badge === 'bronze'
                      ? 'bg-orange-400 text-obsidian-950'
                      : 'bg-white/10 text-zinc-400'
                  }`}
                >
                  {m.badge === 'none' ? '—' : m.badge}
                </span>
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">{m.title}</div>
              <div className="text-lg font-black tabular-nums text-white mt-2">{m.maxPossible > 0 ? `${m.pct}%` : '—'}</div>
              <div className="text-[10px] text-zinc-400 tabular-nums">{m.score.toLocaleString()} pts</div>
              {m.deltaPct !== null && (
                <div
                  className={`inline-flex items-center gap-0.5 text-[10px] font-bold mt-1 ${
                    m.deltaPct > 0 ? 'text-emerald-400' : m.deltaPct < 0 ? 'text-rose-400' : 'text-zinc-400'
                  }`}
                >
                  {m.deltaPct > 0 ? <TrendingUp className="w-3 h-3" /> : m.deltaPct < 0 ? <TrendingDown className="w-3 h-3" /> : null}
                  {m.deltaPct > 0 ? `+${m.deltaPct}%` : `${m.deltaPct}%`} vs prev
                </div>
              )}
              {m.weightDelta !== null && (
                <div className="text-[10px] text-cyan-300 mt-0.5 tabular-nums">
                  Wt: {m.weightDelta > 0 ? `+${m.weightDelta}` : m.weightDelta} kg
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Sunday Weekly Audit + Searchable Reflection History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 glass-card rounded-3xl p-5">
          <h3 className="text-sm font-black text-white mb-1">Weekly Audit (Last 7 Days)</h3>
          <p className="text-[11px] text-zinc-400 mb-4">{audit.start} → {audit.end}</p>
          <div className="space-y-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">Top Wins</div>
              {audit.wins.length === 0 ? (
                <p className="text-xs text-zinc-500">Log a few days to unlock wins.</p>
              ) : (
                audit.wins.map((w) => (
                  <div key={w.habit.id} className="flex justify-between text-xs py-1 border-b border-white/5">
                    <span className="text-zinc-200">{w.label}</span>
                    <span className="font-mono font-bold text-emerald-400">{w.pct}%</span>
                  </div>
                ))
              )}
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400 mb-1.5">Top Leaks to Fix</div>
              {audit.leaks.length === 0 ? (
                <p className="text-xs text-emerald-300">No leaks under 80%. Keep pushing!</p>
              ) : (
                audit.leaks.map((l) => (
                  <div key={l.habit.id} className="flex justify-between text-xs py-1 border-b border-white/5">
                    <span className="text-zinc-200">{l.label}</span>
                    <span className="font-mono font-bold text-rose-400">{l.pct}%</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 glass-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-black text-white">Reflection History (1 Win + 1 Leak)</h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search wins or leaks..."
                className="rounded-xl bg-obsidian-950 border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/60"
              />
            </div>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {reflections.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">Tap “End Day (+5)” on Today to start building your reflection archive.</p>
            ) : (
              reflections.map((r) => (
                <button
                  key={r.date}
                  onClick={() => onSelectDay(r.date)}
                  className="w-full text-left rounded-2xl bg-obsidian-850 border border-white/5 hover:border-amber-500/30 p-3 transition"
                >
                  <div className="text-[10px] font-mono font-bold text-amber-400 mb-1">{r.date}</div>
                  {r.win && (
                    <div className="flex items-start gap-1.5 text-xs text-zinc-200">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" /> {r.win}
                    </div>
                  )}
                  {r.leak && (
                    <div className="flex items-start gap-1.5 text-xs text-zinc-300 mt-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" /> {r.leak}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
