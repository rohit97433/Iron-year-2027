export type TimeSlot = 'morning' | 'midday' | 'evening';
export type HabitKind = 'boolean' | 'timer' | 'screenTime' | 'shower' | 'hydration' | 'reflection';
export type ShowerState = 'cold' | 'warm' | 'none';
export type DayMode = 'office' | 'wfh' | 'holiday';
export type HabitTier = 'pillar' | 'growth' | 'craft' | 'bonus';
export type SeasonId = 's1' | 's2' | 'year';

export interface HabitDef {
  id: string;
  label: string;
  shortDesc: string;
  tier: HabitTier;
  kind: HabitKind;
  points: number;
  isCore: boolean; // true = counted in daily 115 pt baseline; false = bonus/phased
  defaultSlotOffice: TimeSlot;
  defaultSlotWfh: TimeSlot;
  defaultLocked: boolean;
  tentativeUnlock?: string; // YYYY-MM-DD
  timerPresetsMin?: number[];
  defaultTimerMin?: number;
  usesWeeklySchedule?: boolean; // Gym 5-6 days/wk
  mvdMinNote?: string;
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  mode?: DayMode; // override auto Tue-Thu office mode
  mvd?: boolean; // Minimum Viable Day
  completed: Record<string, boolean>; // habitId -> done
  timerMinutes?: Record<string, number>;
  screenTimeMin?: number; // minutes spent on phone
  shower?: ShowerState; // cold | warm | none
  waterGlasses?: number; // out of 12 (250ml = 3L)
  slotOverrides?: Record<string, TimeSlot>;
  reflection?: {
    win: string;
    leak: string;
    lockedAt?: string;
  };
  ironTrigger?: string; // 1-line note if Iron Rule missed
  lockedIn?: boolean;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  note?: string;
}

export interface LiftPR {
  id: string;
  date: string;
  exercise: string;
  weightKg: number;
  reps: number;
}

export interface BodyPhotoMeta {
  id: string;
  date: string;
  angle: 'front' | 'side' | 'back';
  note?: string;
  sizeBytes: number;
}

export interface JapanDeposit {
  id: string;
  date: string;
  amount: number;
  note: string;
}

export interface AppSettings {
  ironRuleCodeWord: string; // Default: "Iron Rule"
  autoLockMinutes: number; // Default: 10
  reminders: {
    morning: string; // "06:30"
    midday: string; // "14:00"
    evening: string; // "21:00"
    browserEnabled: boolean;
  };
  pinnedQuotes: number[]; // indices in QUOTES_365
  customQuotes: { id: string; text: string; tag: string }[];
  privacyBlurPhotos: boolean;
  currencySymbol: string; // "₹"
  japanTarget: number; // Default 150000
  googleDriveClientId?: string;
  googleDriveFileId?: string;
  lastDriveSyncAt?: string;
  driveIncludePhotos?: boolean;
}

export interface VaultData {
  version: number;
  lastModifiedAt?: string;
  logs: Record<string, DayLog>;
  // Universal lock/unlock: maps habitId -> { unlocked: boolean, unlockedAt?: string, history?: Array<{from:string,to?:string}> }
  habitStates: Record<string, { unlocked: boolean; lockedSince?: string; unlockedSince?: string }>;
  // Weekly gym days: key = ISO week string e.g. "2027-W02", value = array of weekday indices (0=Sun..6=Sat)
  weeklyGymDays: Record<string, number[]>;
  // Default slot preferences per mode
  defaultSlots: {
    office: Record<string, TimeSlot>;
    wfh: Record<string, TimeSlot>;
  };
  // Body tracking
  weights: BodyWeightEntry[];
  prs: LiftPR[];
  photos: BodyPhotoMeta[];
  // Aspirations
  surfingUnlocked: {
    surf: boolean;
    jetSurf: boolean;
    kiteSurf: boolean;
    dates: Record<string, string>;
  };
  japanDeposits: JapanDeposit[];
  japanUnlocked: boolean;
  settings: AppSettings;
}

export interface MonthlyBadgeMeta {
  monthIndex: number; // 0..11
  key: string; // "2027-01"
  name: string;
  short: string;
  title: string;
  days: number;
}
