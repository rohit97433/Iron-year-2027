import { HABITS } from './habits';
import { getConsecutiveMisses, getHabitLabel, getScreenTimePoints, isHabitActiveOnDate } from '../lib/scoring';
import { DayLog, VaultData } from '../types';

export interface CoachAlert {
  level: 'boost' | 'yellow' | 'red';
  title: string;
  message: string;
  push: string;
  habitId?: string;
}

const SCOLD_TEMPLATES: Record<string, { yellow: string; red: string; push: string }> = {
  diet: {
    yellow: "Strict Diet slipped yesterday. Sugar and junk steal two hours of edge for ten seconds of taste.",
    red: "Two+ days off Strict Diet. You don't earn a next-level body with casual eating. Stop negotiating with cravings.",
    push: "Hit your protein, kill the sugar today, and take back control on the very next meal.",
  },
  iron_rule: {
    yellow: "{LABEL} slipped yesterday. Own it honestly—no hiding, no spiraling.",
    red: "{LABEL} has broken more than once. That loophole you keep entertaining is draining your fire and focus.",
    push: "Drop a 1-line trigger note, lock the environment right now, and draw a hard line starting this hour.",
  },
  deep_work: {
    yellow: "You missed your 4-hr Office Deep Work block yesterday. Busy noise isn't real output.",
    red: "Multiple days without real deep work. Don't confuse staring at screens with moving your life forward.",
    push: "Block the next 2–4 hours, silence notifications, and finish one meaningful piece of work.",
  },
  speaking: {
    yellow: "Speaking Skills skipped yesterday. Confidence rusts fast when you stay quiet.",
    red: "You've ducked the mirror two days straight. If you won't practice alone, you'll freeze when it counts.",
    push: "Ten loud minutes right now beats zero. Hit Start and speak with spine.",
  },
  dance: {
    yellow: "No Freestyle Dance yesterday. Don't let energy stay trapped in your head.",
    red: "Days without moving freely. Your body needs rhythm and release, not just a chair.",
    push: "Put on a track, kill the ego, and give it 20 honest minutes.",
  },
  external_skills: {
    yellow: "External Skills missed yesterday. An hour deferred is compounding interest burned.",
    red: "You're skipping your 1-hr skill build repeatedly. Comfort today pays terribly in five years.",
    push: "Sit down, start the 60-min timer, and earn your future leverage.",
  },
  sleep: {
    yellow: "Sleep & Wake slipped yesterday. Fatigue is the silent assassin of every other habit.",
    red: "Two+ rough sleep nights. You can't run a ruthless routine on a half-charged brain.",
    push: "Phone across the room tonight. Protect 7+ hrs like it's non-negotiable—because it is.",
  },
  screen_time: {
    yellow: "Phone screen time crossed the 2-hr wall yesterday. The algorithm took what belonged to you.",
    red: "Screen time is bleeding out again. You swore you'd cut it under 1–1.5 hrs—stop feeding cheap feeds.",
    push: "Park the phone in another room for the next block and reclaim at least 10 pts today.",
  },
  cooking: {
    yellow: "Cooking Skills skipped yesterday. Control your kitchen or junk food controls you.",
    red: "Repeated skips on cooking. Building a clean diet starts with what you prep yourself.",
    push: "Prep one solid high-protein meal today—simple, sharp, done.",
  },
  music: {
    yellow: "Guitar & Flute skipped yesterday. Mastery dies from long gaps, not short sessions.",
    red: "You've let the instruments sit silent too long. Don't let talent rot as a hobby idea.",
    push: "Take 15–25 minutes midday (especially WFH) and touch the strings or flute.",
  },
  hydration: {
    yellow: "Water fell short of 3L yesterday. Half the time you feel sluggish, you're just dry.",
    red: "Hydration slipping again. Basic fuel isn't optional if you're pushing gym and focus.",
    push: "Fill your bottle right now and chase the 12-glass counter.",
  },
  reflection: {
    yellow: "No 1-Line Night Reflection yesterday. Unexamined days repeat the same leaks.",
    red: "You're dodging the mirror at night. Honest tracking takes 20 seconds and saves whole weeks.",
    push: "Tap End Day tonight and drop one honest Win + one honest Leak (+5 pts).",
  },
  gym: {
    yellow: "Scheduled Gym day missed yesterday. Rest days are planned—skips are leaks.",
    red: "Two scheduled Gym days missed. That physique you want doesn't respect excuses.",
    push: "Pack the bag now. Walk in, touch the iron, and rebuild momentum today.",
  },
  swimming: {
    yellow: "Swimming skipped yesterday. Don't break the water streak before surfing unlocks.",
    red: "Multiple swim skips. Stamina disappears faster than you think.",
    push: "Get back in the lane and log your session.",
  },
  home_gymnastics: {
    yellow: "Home Gymnastics missed yesterday. Mobility requires daily grease.",
    red: "Repeated skips on gymnastics. Flexibility won't unlock from sitting.",
    push: "15 minutes of bends, splits, and wall handstands resets the groove.",
  },
  skating: {
    yellow: "Roller Skating missed yesterday. Keep your balance sharp.",
    red: "Skating has stalled. Momentum wants motion.",
    push: "Lace up for 20 minutes and stay in the streak.",
  },
  martial_arts: {
    yellow: "Martial Arts missed yesterday. Sharpness requires live rounds.",
    red: "Multiple martial arts skips. Discipline on the mat fuels everything off it.",
    push: "Show up for the next class—no debate.",
  },
};

const BOOSTER_LINES = [
  "Clean execution. You kept your word when it would've been easy to negotiate.",
  "Momentum is officially humming. Protect this exact standard tomorrow.",
  "Quiet, lethal consistency. Most people only talk about days like this.",
  "Scoreboard doesn't lie—you walked in, cleared the work, and stacked proof.",
  "Another brick cemented into 2027. Keep the foot firmly on the gas.",
];

export function getScreenTimeCoachLine(minutes?: number): { tone: 'neutral' | 'emerald' | 'amber' | 'orange' | 'rose'; line: string } {
  const { tier } = getScreenTimePoints(minutes);
  if (tier === 'unset') return { tone: 'neutral', line: 'Log your phone screen time honestly — aim under 1h for full 10 pts.' };
  if (tier === 'elite') return { tone: 'emerald', line: 'Attention locked in. You own your day — full 10 pts earned.' };
  if (tier === 'strong') return { tone: 'amber', line: 'Strong restraint (7 pts). Shave 20 mins off tomorrow to hit Elite.' };
  if (tier === 'ceiling') return { tone: 'orange', line: 'Right up against the 2-hr wall (4 pts). Park the phone before bed.' };
  return { tone: 'rose', line: 'Over 2 hrs — 0 pts. What app just stole your sharpest hours? Cut it now.' };
}

export function getTodayCoachAlert(todayISO: string, vault: VaultData, todayCoreDone: number, todayCoreTotal: number): CoachAlert {
  const codeWord = vault.settings.ironRuleCodeWord || 'Iron Rule';

  // Full clear celebration booster!
  if (todayCoreTotal > 0 && todayCoreDone >= todayCoreTotal) {
    const idx = Number(todayISO.slice(-2)) % BOOSTER_LINES.length;
    return {
      level: 'boost',
      title: 'DAY CLEARED · ZERO COMPROMISE',
      message: BOOSTER_LINES[idx],
      push: 'Lock in your 1 Win + 1 Leak tonight and sleep proud.',
    };
  }

  // Find highest-severity missed habits (2+ days red first, then 1 day yellow)
  let worstRed: { habitId: string; label: string; misses: number } | null = null;
  let worstYellow: { habitId: string; label: string } | null = null;

  for (const h of HABITS) {
    if (!isHabitActiveOnDate(h, todayISO, vault) || h.kind === 'shower') continue;
    const misses = getConsecutiveMisses(h, todayISO, vault);
    if (misses >= 2 && (!worstRed || misses > worstRed.misses)) {
      worstRed = { habitId: h.id, label: getHabitLabel(h, vault), misses };
    } else if (misses === 1 && !worstYellow) {
      worstYellow = { habitId: h.id, label: getHabitLabel(h, vault) };
    }
  }

  if (worstRed) {
    const tpl = SCOLD_TEMPLATES[worstRed.habitId];
    return {
      level: 'red',
      title: `RED ALERT · ${worstRed.label.toUpperCase()} (${worstRed.misses} DAYS MISSED)`,
      message: (tpl?.red || `${worstRed.label} has slipped multiple days. Reset immediately.`).replace('{LABEL}', codeWord),
      push: tpl?.push || 'Clear it today and kill the slump right here.',
      habitId: worstRed.habitId,
    };
  }

  if (worstYellow) {
    const tpl = SCOLD_TEMPLATES[worstYellow.habitId];
    return {
      level: 'yellow',
      title: `COACH CHECK · ${worstYellow.label.toUpperCase()} SLIPPED YESTERDAY`,
      message: (tpl?.yellow || `${worstYellow.label} was missed yesterday.`).replace('{LABEL}', codeWord),
      push: tpl?.push || 'One miss is noise. Clear it today so it never becomes a habit.',
      habitId: worstYellow.habitId,
    };
  }

  const pct = todayCoreTotal > 0 ? Math.round((todayCoreDone / todayCoreTotal) * 100) : 0;
  if (pct >= 50) {
    return {
      level: 'boost',
      title: 'MOMENTUM LIVE',
      message: `${todayCoreDone}/${todayCoreTotal} core items knocked down. Keep pushing—don't coast past dinner.`,
      push: 'Finish strong before 9 PM check-in.',
    };
  }

  return {
    level: 'boost',
    title: 'CLOCK IS RUNNING',
    message: 'No yesterday scars haunting you. Clean slate, full points on the table.',
    push: 'Knock out the hardest pillar first and watch the rest fall.',
  };
}

export function getMonthlyVerdict(pct: number, deltaPct: number | null, name: string): string {
  if (pct === 0) return `${name} hasn't started racking up receipts yet.`;
  const deltaNote =
    deltaPct === null
      ? ''
      : deltaPct > 0
      ? ` Up +${deltaPct}% over last month — real progression.`
      : deltaPct < 0
      ? ` Down ${deltaPct}% from last month — tighten the basics next month.`
      : ' Holding flat with last month — time to push higher.';
  if (pct >= 90) return `${name} was elite (${pct}%). Unbreakable rhythm.${deltaNote}`;
  if (pct >= 80) return `${name} hit Silver (${pct}%). Serious discipline when it counted.${deltaNote}`;
  if (pct >= 70) return `${name} cleared Bronze (${pct}%). Solid floor—now kill the leaks.${deltaNote}`;
  return `${name} fell below 70% (${pct}%). Honest reset needed—no sugarcoating.${deltaNote}`;
}

export function getUncheckedEveningItems(log: DayLog | undefined, todayISO: string, vault: VaultData): string[] {
  const missing: string[] = [];
  for (const h of HABITS) {
    if (!isHabitActiveOnDate(h, todayISO, vault) || !h.isCore) continue;
    if (h.kind === 'screenTime') {
      if (log?.screenTimeMin === undefined) missing.push(h.label);
    } else if (h.kind === 'hydration') {
      if ((log?.waterGlasses ?? 0) < 12 && !log?.completed?.[h.id]) missing.push(h.label);
    } else if (h.kind === 'reflection') {
      if (!log?.reflection || (!log.reflection.win.trim() && !log.reflection.leak.trim())) missing.push(h.label);
    } else if (!log?.completed?.[h.id]) {
      missing.push(getHabitLabel(h, vault));
    }
  }
  return missing;
}
