export type PracticeKind = "name" | "sutra" | "bow" | "custom";

export type DailyPractice = {
  checkedIn: boolean;
  name: number;
  sutra: number;
  bow: number;
  custom: Record<string, number>;
};

export type PracticeGoal = {
  id: string;
  title: string;
  kind: PracticeKind;
  unit: string;
  dailyTarget: number;
  totalDays: number;
  startDate: string;
  completedAt?: string;
};

export type PracticeStore = {
  streak: number;
  lastCheckIn: string | null;
  records: Record<string, DailyPractice>;
  goals: PracticeGoal[];
};

export const practiceStorageKey = "dizang-practice-v2";

export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

const createDefaultGoals = (): PracticeGoal[] => [
  {
    id: "name-3-years",
    title: "每日持诵地藏圣号一千声 · 三年",
    kind: "name",
    unit: "声",
    dailyTarget: 1000,
    totalDays: 1095,
    startDate: dateKey(),
  },
  {
    id: "sutra-10-years",
    title: "每日读诵《地藏菩萨本愿经》一部 · 十年",
    kind: "sutra",
    unit: "部",
    dailyTarget: 1,
    totalDays: 3650,
    startDate: dateKey(),
  },
];

export const emptyDaily = (): DailyPractice => ({
  checkedIn: false,
  name: 0,
  sutra: 0,
  bow: 0,
  custom: {},
});

export const initialPracticeStore = (): PracticeStore => ({
  streak: 0,
  lastCheckIn: null,
  records: {},
  goals: createDefaultGoals(),
});

export function readPracticeStore(): PracticeStore {
  if (typeof window === "undefined") return initialPracticeStore();
  const raw = window.localStorage.getItem(practiceStorageKey);
  if (!raw) return initialPracticeStore();
  try {
    const parsed = JSON.parse(raw) as Partial<PracticeStore>;
    return {
      streak: Math.max(0, Number(parsed.streak) || 0),
      lastCheckIn: parsed.lastCheckIn ?? null,
      records: parsed.records ?? {},
      goals:
        Array.isArray(parsed.goals) && parsed.goals.length
          ? parsed.goals
          : createDefaultGoals(),
    };
  } catch {
    return initialPracticeStore();
  }
}

export function writePracticeStore(store: PracticeStore) {
  window.localStorage.setItem(practiceStorageKey, JSON.stringify(store));
}

export function goalProgress(store: PracticeStore, goal: PracticeGoal) {
  return Object.values(store.records).reduce((sum, record) => {
    if (goal.kind === "custom") return sum + (record.custom[goal.id] ?? 0);
    return sum + record[goal.kind];
  }, 0);
}

export function goalTarget(goal: PracticeGoal) {
  return goal.dailyTarget * goal.totalDays;
}

export function goalEndDate(goal: PracticeGoal) {
  const date = new Date(`${goal.startDate}T12:00:00`);
  date.setDate(date.getDate() + Math.max(0, goal.totalDays - 1));
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function daysBetween(left: string, right: string) {
  const day = 86_400_000;
  return Math.round(
    (new Date(`${left}T12:00:00`).getTime() -
      new Date(`${right}T12:00:00`).getTime()) /
      day,
  );
}
