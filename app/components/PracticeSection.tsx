"use client";

import { useEffect, useMemo, useState } from "react";
import {
  dateKey,
  daysBetween,
  emptyDaily,
  goalEndDate,
  goalProgress,
  goalTarget,
  initialPracticeStore,
  readPracticeStore,
  writePracticeStore,
  type PracticeGoal,
  type PracticeKind,
  type PracticeStore,
} from "./practice-store";

const kindMeta: Record<
  PracticeKind,
  { label: string; unit: string; increments: number[] }
> = {
  name: { label: "地藏圣号", unit: "声", increments: [1, 10, 108, 1000] },
  sutra: { label: "读诵经文", unit: "部", increments: [1, 3, 7, 10] },
  bow: { label: "礼拜", unit: "拜", increments: [1, 7, 21, 108] },
  custom: { label: "自定功课", unit: "次", increments: [1, 10, 21, 108] },
};

export default function PracticeSection({ name }: { name: string }) {
  const [store, setStore] = useState<PracticeStore>(initialPracticeStore);
  const [ready, setReady] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalKind, setGoalKind] = useState<PracticeKind>("custom");
  const [goalDaily, setGoalDaily] = useState(1);
  const [goalDays, setGoalDays] = useState(365);
  const [celebrationGoal, setCelebrationGoal] = useState<PracticeGoal | null>(
    null,
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setStore(readPracticeStore());
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const todayKey = dateKey();
  const today = store.records[todayKey] ?? emptyDaily();
  const todayPercent = Math.min(
    1,
    (Math.min(today.name / 1000, 1) +
      Math.min(today.sutra, 1) +
      Math.min(today.bow / 21, 1)) /
      3,
  );

  const persist = (next: PracticeStore, completed?: PracticeGoal) => {
    setStore(next);
    writePracticeStore(next);
    if (completed) setCelebrationGoal(completed);
  };

  const checkCompletion = (
    previous: PracticeStore,
    next: PracticeStore,
  ) => {
    for (const goal of next.goals) {
      const before = goalProgress(previous, goal);
      const after = goalProgress(next, goal);
      if (before < goalTarget(goal) && after >= goalTarget(goal)) return goal;
    }
    return undefined;
  };

  const addPractice = (
    kind: Exclude<PracticeKind, "custom">,
    amount: number,
  ) => {
    const previous = store;
    const record = { ...(store.records[todayKey] ?? emptyDaily()) };
    record[kind] = Math.max(0, record[kind] + amount);
    const next = {
      ...store,
      records: { ...store.records, [todayKey]: record },
    };
    persist(next, checkCompletion(previous, next));
  };

  const addCustomPractice = (goal: PracticeGoal, amount: number) => {
    const previous = store;
    const record = { ...(store.records[todayKey] ?? emptyDaily()) };
    record.custom = {
      ...record.custom,
      [goal.id]: Math.max(0, (record.custom[goal.id] ?? 0) + amount),
    };
    const next = {
      ...store,
      records: { ...store.records, [todayKey]: record },
    };
    persist(next, checkCompletion(previous, next));
  };

  const checkIn = () => {
    if (today.checkedIn) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const streak =
      store.lastCheckIn && daysBetween(todayKey, store.lastCheckIn) === 1
        ? store.streak + 1
        : 1;
    const next = {
      ...store,
      streak,
      lastCheckIn: todayKey,
      records: {
        ...store.records,
        [todayKey]: { ...today, checkedIn: true },
      },
    };
    persist(next);
  };

  const addGoal = () => {
    const title = goalTitle.trim();
    if (!title) return;
    const goal: PracticeGoal = {
      id: `goal-${Date.now()}`,
      title,
      kind: goalKind,
      unit: kindMeta[goalKind].unit,
      dailyTarget: Math.max(1, goalDaily),
      totalDays: Math.max(1, goalDays),
      startDate: todayKey,
    };
    persist({ ...store, goals: [...store.goals, goal] });
    setGoalTitle("");
    setShowGoalForm(false);
  };

  const totals = useMemo(
    () => ({
      name: Object.values(store.records).reduce(
        (sum, record) => sum + record.name,
        0,
      ),
      sutra: Object.values(store.records).reduce(
        (sum, record) => sum + record.sutra,
        0,
      ),
      days: Object.values(store.records).filter((record) => record.checkedIn)
        .length,
    }),
    [store],
  );

  return (
    <section className="module-page practice-page">
      <div className="practice-hero">
        <div className="practice-copy">
          <span>愿行日课</span>
          <h2>{name}，一念一数，皆不空过。</h2>
          <p>记录真实完成的功课。所有数字只保存在这台设备中，可随时继续。</p>
          <button
            type="button"
            className={today.checkedIn ? "checked" : ""}
            onClick={checkIn}
            disabled={!ready || today.checkedIn}
          >
            {today.checkedIn ? `今日已签到 · 连续 ${store.streak} 日` : "完成今日签到"}
          </button>
        </div>
        <div
          className="lotus-progress"
          style={{ "--growth": todayPercent } as React.CSSProperties}
          aria-label={`今日莲花成长 ${Math.round(todayPercent * 100)}%`}
        >
          <div className="lotus-aura" />
          {Array.from({ length: 16 }, (_, index) => (
            <i key={index} style={{ transform: `rotate(${index * 22.5}deg)` }} />
          ))}
          <b>{Math.round(todayPercent * 100)}%</b>
          <small>今日莲华</small>
        </div>
      </div>

      <div className="practice-summary">
        <article>
          <span>累计圣号</span>
          <strong>{totals.name.toLocaleString("zh-CN")}</strong>
          <small>声</small>
        </article>
        <article>
          <span>累计诵经</span>
          <strong>{totals.sutra.toLocaleString("zh-CN")}</strong>
          <small>部</small>
        </article>
        <article>
          <span>累计签到</span>
          <strong>{totals.days}</strong>
          <small>日</small>
        </article>
      </div>

      <div className="practice-counter-grid">
        {(["name", "sutra", "bow"] as const).map((kind) => (
          <article key={kind}>
            <header>
              <span>{kind === "name" ? "念" : kind === "sutra" ? "经" : "礼"}</span>
              <div>
                <small>{kindMeta[kind].label}</small>
                <strong>
                  {today[kind].toLocaleString("zh-CN")} {kindMeta[kind].unit}
                </strong>
              </div>
            </header>
            <div>
              {kindMeta[kind].increments.map((amount) => (
                <button
                  type="button"
                  key={amount}
                  onClick={() => addPractice(kind, amount)}
                >
                  +{amount}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="undo-count"
              onClick={() => addPractice(kind, -1)}
              disabled={today[kind] === 0}
            >
              误记减一
            </button>
          </article>
        ))}
      </div>

      <section className="goals-section">
        <header>
          <div>
            <span>长期目标</span>
            <h3>把大愿落在每一天</h3>
          </div>
          <button type="button" onClick={() => setShowGoalForm((value) => !value)}>
            {showGoalForm ? "收起" : "＋ 添加愿心"}
          </button>
        </header>

        {showGoalForm && (
          <form
            className="goal-form"
            onSubmit={(event) => {
              event.preventDefault();
              addGoal();
            }}
          >
            <label>
              愿心名称
              <input
                value={goalTitle}
                onChange={(event) => setGoalTitle(event.target.value)}
                placeholder="例如：每日礼拜地藏菩萨"
                maxLength={40}
              />
            </label>
            <label>
              功课类型
              <select
                value={goalKind}
                onChange={(event) =>
                  setGoalKind(event.target.value as PracticeKind)
                }
              >
                {Object.entries(kindMeta).map(([key, meta]) => (
                  <option value={key} key={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              每日目标
              <input
                type="number"
                min="1"
                value={goalDaily}
                onChange={(event) => setGoalDaily(Number(event.target.value))}
              />
            </label>
            <label>
              坚持天数
              <input
                type="number"
                min="1"
                value={goalDays}
                onChange={(event) => setGoalDays(Number(event.target.value))}
              />
            </label>
            <button type="submit">立此愿心</button>
          </form>
        )}

        <div className="goal-list">
          {store.goals.map((goal) => {
            const current = goalProgress(store, goal);
            const target = goalTarget(goal);
            const percent = Math.min(100, (current / target) * 100);
            const customToday = today.custom[goal.id] ?? 0;
            return (
              <article key={goal.id} className={percent >= 100 ? "complete" : ""}>
                <header>
                  <div>
                    <small>
                      {kindMeta[goal.kind].label} · 至 {goalEndDate(goal)}
                    </small>
                    <h4>{goal.title}</h4>
                  </div>
                  <strong>{percent.toFixed(percent < 1 ? 2 : 1)}%</strong>
                </header>
                <div className="goal-track">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <footer>
                  <span>
                    {current.toLocaleString("zh-CN")} /{" "}
                    {target.toLocaleString("zh-CN")} {goal.unit}
                  </span>
                  {goal.kind === "custom" && (
                    <div>
                      <small>今日 {customToday}</small>
                      <button
                        type="button"
                        onClick={() => addCustomPractice(goal, 1)}
                      >
                        ＋1
                      </button>
                    </div>
                  )}
                  {goal.id.startsWith("goal-") && (
                    <button
                      type="button"
                      className="delete-goal"
                      onClick={() =>
                        persist({
                          ...store,
                          goals: store.goals.filter((item) => item.id !== goal.id),
                        })
                      }
                    >
                      删除
                    </button>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      {celebrationGoal && (
        <div className="blessing-backdrop" role="dialog" aria-modal="true">
          <div className="blessing-scene">
            <div
              className="blessing-image"
              role="img"
              aria-label="地藏菩萨摩顶祝福，莲花盛开"
            />
            <div className="blessing-light" />
            <div className="blessing-copy">
              <span>摩顶受记 · 莲华圆满</span>
              <h3>{name}，此愿今日圆满。</h3>
              <p>
                愿你不忘初发之心，将此功德回向法界一切众生，所愿善缘，念念增长。
              </p>
              <strong>{celebrationGoal.title}</strong>
              <button type="button" onClick={() => setCelebrationGoal(null)}>
                合掌领受
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
