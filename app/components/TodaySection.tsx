"use client";

import { useEffect, useMemo, useState } from "react";
import {
  dateKey,
  emptyDaily,
  goalProgress,
  goalTarget,
  initialPracticeStore,
  readPracticeStore,
  type PracticeStore,
} from "./practice-store";

type SectionKey =
  | "today"
  | "scripture"
  | "offerings"
  | "divination"
  | "practice"
  | "dedication";

export default function TodaySection({
  name,
  onNavigate,
}: {
  name: string;
  onNavigate: (section: SectionKey) => void;
}) {
  const [store, setStore] = useState<PracticeStore>(initialPracticeStore);
  const [ready, setReady] = useState(false);
  const [recipientCount, setRecipientCount] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setStore(readPracticeStore());
      try {
        const dedication = JSON.parse(
          window.localStorage.getItem("dizang-dedication-v1") ?? "null",
        ) as { recipients?: string[] } | null;
        setRecipientCount(dedication?.recipients?.length ?? 0);
      } catch {
        setRecipientCount(0);
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const today = store.records[dateKey()] ?? emptyDaily();
  const total = today.name + today.sutra + today.bow;
  const nextGoal = useMemo(
    () =>
      store.goals
        .map((goal) => ({
          ...goal,
          current: goalProgress(store, goal),
          target: goalTarget(goal),
        }))
        .filter((goal) => goal.current < goal.target)
        .sort(
          (left, right) =>
            left.current / left.target - right.current / right.target,
        )[0],
    [store],
  );

  return (
    <section className="module-page today-page">
      <div className="today-hero">
        <div>
          <span>今日修学</span>
          <h2>{name}，愿今日每一念，都成为清净的种子。</h2>
          <p>供养、经藏、占察、愿行与回向，已经汇成一条完整的日课路径。</p>
          <div className="today-actions">
            <button type="button" onClick={() => onNavigate("offerings")}>
              先行供养
            </button>
            <button type="button" onClick={() => onNavigate("practice")}>
              记录今日愿行
            </button>
          </div>
        </div>
        <div className={`today-lotus ${total > 0 ? "awake" : ""}`} aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => (
            <i key={index} style={{ transform: `rotate(${index * 30}deg)` }} />
          ))}
          <b>愿</b>
        </div>
      </div>

      <div className="today-metrics">
        <article>
          <span>连续签到</span>
          <strong>{ready ? store.streak : "—"}</strong>
          <small>日</small>
        </article>
        <article>
          <span>今日圣号</span>
          <strong>{today.name.toLocaleString("zh-CN")}</strong>
          <small>声</small>
        </article>
        <article>
          <span>今日诵经</span>
          <strong>{today.sutra}</strong>
          <small>部</small>
        </article>
        <article>
          <span>回向对象</span>
          <strong>{recipientCount}</strong>
          <small>位</small>
        </article>
      </div>

      <div className="today-grid">
        <article className="today-card goal-glance">
          <header>
            <div>
              <span>长期愿心</span>
              <h3>{nextGoal?.title ?? "所有愿心皆已圆满"}</h3>
            </div>
            <button type="button" onClick={() => onNavigate("practice")}>
              查看
            </button>
          </header>
          {nextGoal && (
            <>
              <div className="goal-line">
                <span
                  style={{
                    width: `${Math.min(
                      100,
                      (nextGoal.current / nextGoal.target) * 100,
                    )}%`,
                  }}
                />
              </div>
              <p>
                已完成 {nextGoal.current.toLocaleString("zh-CN")} /{" "}
                {nextGoal.target.toLocaleString("zh-CN")} {nextGoal.unit}
              </p>
            </>
          )}
        </article>

        <article className="today-card daily-path">
          <span>今日次第</span>
          <div>
            {[
              ["供", "庄严供养", "offerings"],
              ["经", "读诵经文", "scripture"],
              ["察", "至心占察", "divination"],
              ["回", "发愿回向", "dedication"],
            ].map(([mark, label, section]) => (
              <button
                type="button"
                key={section}
                onClick={() => onNavigate(section as SectionKey)}
              >
                <b>{mark}</b>
                <span>{label}</span>
                <i>→</i>
              </button>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
