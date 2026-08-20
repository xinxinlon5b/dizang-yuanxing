"use client";

import { useMemo, useState } from "react";
import divinationResultsData from "../data/divination-results.json";

type Stage = "prepare" | "first" | "second" | "third" | "result";
type FirstWheel = {
  name: string;
  group: "身" | "口" | "意";
  result: "善" | "恶" | "不现";
};
type SecondWheel = {
  group: "身" | "口" | "意";
  result: "大善" | "小善" | "大恶" | "小恶";
};

const divinationResults = divinationResultsData as Array<{
  number: number;
  text: string;
}>;

const firstWheelNames: Array<{
  name: string;
  group: "身" | "口" | "意";
}> = [
  { name: "不杀生 / 杀生", group: "身" },
  { name: "不偷盗 / 偷盗", group: "身" },
  { name: "不邪淫 / 邪淫", group: "身" },
  { name: "不妄语 / 妄语", group: "口" },
  { name: "不绮语 / 绮语", group: "口" },
  { name: "不两舌 / 两舌", group: "口" },
  { name: "不恶口 / 恶口", group: "口" },
  { name: "不贪 / 贪", group: "意" },
  { name: "不瞋 / 瞋", group: "意" },
  { name: "不邪见 / 邪见", group: "意" },
];

const secureIndex = (max: number) => {
  const values = new Uint32Array(1);
  window.crypto.getRandomValues(values);
  return values[0] % max;
};

export default function DivinationSection({ name }: { name: string }) {
  const [stage, setStage] = useState<Stage>("prepare");
  const [intention, setIntention] = useState("");
  const [chantCount, setChantCount] = useState(0);
  const [ritualChecks, setRitualChecks] = useState([false, false, false]);
  const [firstWheels, setFirstWheels] = useState<FirstWheel[]>([]);
  const [secondWheels, setSecondWheels] = useState<SecondWheel[]>([]);
  const [selectedFirst, setSelectedFirst] = useState<FirstWheel | null>(null);
  const [casts, setCasts] = useState<number[][]>([]);
  const [rolling, setRolling] = useState(false);

  const prepared =
    intention.trim().length > 0 &&
    chantCount >= 1000 &&
    ritualChecks.every(Boolean);
  const total = casts.flat().reduce((sum, value) => sum + value, 0);
  const result = useMemo(
    () => divinationResults.find((item) => item.number === total),
    [total],
  );

  const animate = (callback: () => void) => {
    setRolling(true);
    window.setTimeout(() => {
      callback();
      setRolling(false);
    }, 780);
  };

  const castFirst = () =>
    animate(() => {
      setFirstWheels(
        firstWheelNames.map((wheel) => ({
          ...wheel,
          result: (["善", "恶", "不现", "不现"] as const)[secureIndex(4)],
        })),
      );
      setStage("first");
    });

  const castSecond = (wheel: FirstWheel) =>
    animate(() => {
      setSelectedFirst(wheel);
      const possibilities =
        wheel.result === "善"
          ? (["大善", "小善"] as const)
          : (["大恶", "小恶"] as const);
      setSecondWheels([
        {
          group: wheel.group,
          result: possibilities[secureIndex(possibilities.length)],
        },
      ]);
      setStage("second");
    });

  const castThird = () =>
    animate(() => {
      const next = Array.from({ length: 3 }, () =>
        Array.from({ length: 6 }, (_, wheel) => {
          const start = wheel * 3 + 1;
          return [0, start, start + 1, start + 2][secureIndex(4)];
        }),
      );
      setCasts(next);
      setStage("result");
    });

  const reset = () => {
    setStage("prepare");
    setFirstWheels([]);
    setSecondWheels([]);
    setSelectedFirst(null);
    setCasts([]);
  };

  return (
    <section className="module-page divination-page">
      <aside className="ritual-panel">
        <header>
          <span>占察善恶业报</span>
          <h2>至心 · 木轮三相</h2>
          <p>依《占察善恶业报经》卷上建立，结果只呈现经文原句。</p>
        </header>

        <label className="intention-field">
          <span>此次所观之事</span>
          <textarea
            value={intention}
            onChange={(event) => setIntention(event.target.value)}
            placeholder="一事一占，简明写下所疑之事"
            rows={3}
          />
        </label>

        <div className="ritual-checks">
          {[
            "至心礼敬十方佛、法、贤圣及地藏菩萨",
            "随力修供养，并为一切众生发愿",
            "一心告请：愿所观称实相应",
          ].map((label, index) => (
            <label key={label}>
              <input
                type="checkbox"
                checked={ritualChecks[index]}
                onChange={(event) =>
                  setRitualChecks(
                    ritualChecks.map((value, itemIndex) =>
                      itemIndex === index ? event.target.checked : value,
                    ),
                  )
                }
              />
              <span>{ritualChecks[index] ? "✓" : index + 1}</span>
              {label}
            </label>
          ))}
        </div>

        <section className="chant-counter">
          <span>称念「南无地藏菩萨摩诃萨」</span>
          <strong>{chantCount.toLocaleString("zh-CN")} / 1,000</strong>
          <div>
            {[1, 10, 108].map((amount) => (
              <button
                type="button"
                key={amount}
                onClick={() => setChantCount((value) => value + amount)}
              >
                +{amount}
              </button>
            ))}
            <button type="button" onClick={() => setChantCount(1000)}>
              我已圆满千声
            </button>
          </div>
        </section>

        <button
          type="button"
          className="begin-divination"
          disabled={!prepared || rolling}
          onClick={castFirst}
        >
          {prepared ? "净手执轮 · 开始占察" : "完成仪轨准备后开启"}
        </button>

        <p className="ritual-note">
          电子木轮用于学习与仪轨辅助，不替代实体木轮及善知识指导；不可代替医疗、法律或投资判断。
        </p>
      </aside>

      <article className={`wheel-stage ${rolling ? "rolling" : ""}`}>
        <header>
          <div>
            <span>当前次第</span>
            <h3>
              {stage === "prepare"
                ? "摄心准备"
                : stage === "first"
                  ? "第一轮相 · 十善十恶"
                  : stage === "second"
                    ? "第二轮相 · 久近强弱"
                    : stage === "third"
                      ? "第三轮相 · 三世果报"
                      : "占察结果"}
            </h3>
          </div>
          {stage !== "prepare" && (
            <button type="button" onClick={reset}>
              重新开始
            </button>
          )}
        </header>

        {stage === "prepare" && (
          <div className="wheel-intro">
            <div className="wheel-mandala" aria-hidden="true">
              {Array.from({ length: 10 }, (_, index) => (
                <i key={index} style={{ transform: `rotate(${index * 36}deg)` }}>
                  {index + 1}
                </i>
              ))}
              <b>察</b>
            </div>
            <h4>{name}，先令心意清净、所观专一。</h4>
            <p>经中先说礼敬、供养、称名满千，然后执轮傍掷。</p>
          </div>
        )}

        {stage === "first" && (
          <div className="first-wheel-results">
            {firstWheels.map((wheel) => (
              <button
                type="button"
                key={wheel.name}
                data-result={wheel.result}
                disabled={wheel.result === "不现"}
                onClick={() => castSecond(wheel)}
              >
                <span>{wheel.group}</span>
                <strong>{wheel.name}</strong>
                <b>{wheel.result}</b>
                <em>{wheel.result === "不现" ? "微弱" : "细察 →"}</em>
              </button>
            ))}
            <footer>
              <p>
                此相显示宿世所作十善、十恶业种差别；不现者表示该业微弱、未能牵果。依经法，点击一项已显现的业相，再用相应的身、口或意轮分别细察。
              </p>
            </footer>
          </div>
        )}

        {stage === "second" && (
          <div className="second-wheel-results">
            {secondWheels.map((wheel) => (
              <div key={wheel.group}>
                <span>{wheel.group}业轮</span>
                <i className={wheel.result.includes("善") ? "good" : "harm"}>
                  {wheel.result.includes("大") ? "大" : "小"}
                </i>
                <strong>{wheel.result}</strong>
              </div>
            ))}
            <p>
              所观「{selectedFirst?.name}」：画长大、画细短，表示善业久近强弱；刻粗深、刻细浅，表示恶业久近强弱。此轮只依第一轮所现业种，按所属身、口、意轮分别占察。
            </p>
            <div className="second-wheel-actions">
              <button type="button" onClick={() => setStage("first")}>
                返回另选业相
              </button>
              <button type="button" onClick={() => setStage("third")}>
                进入第三轮相
              </button>
            </div>
          </div>
        )}

        {stage === "third" && (
          <div className="third-wheel-ready">
            <div>
              {Array.from({ length: 6 }, (_, index) => (
                <i key={index}>
                  {index * 3 + 1} · {index * 3 + 2} · {index * 3 + 3}
                </i>
              ))}
            </div>
            <h4>六轮各具三数与一空面，共掷三次。</h4>
            <p>三次所得合数，对应经中一百八十九种果报差别。</p>
            <button type="button" onClick={castThird} disabled={rolling}>
              至心三掷
            </button>
          </div>
        )}

        {stage === "result" && (
          <div className="divination-result">
            <div className="cast-ledger">
              {casts.map((cast, index) => (
                <section key={index}>
                  <span>第 {index + 1} 掷</span>
                  <div>
                    {cast.map((value, wheel) => (
                      <i key={wheel}>{value || "空"}</i>
                    ))}
                  </div>
                  <strong>{cast.reduce((sum, value) => sum + value, 0)}</strong>
                </section>
              ))}
            </div>
            <div className="result-oracle">
              <span>{total === 0 ? "三掷皆无所现" : `合数 · ${total}`}</span>
              <h4>
                {result?.text ??
                  "经云：三掷而皆无所现者，此人则名已得无所得也。"}
              </h4>
              <p>
                经文提示：所得合数须与所观主念之事相当；若不相当，则应视为不至心、名为虚谬，不可强作解释。
              </p>
              <blockquote>所观之事：{intention}</blockquote>
              <button type="button" onClick={reset}>
                合掌收轮
              </button>
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
