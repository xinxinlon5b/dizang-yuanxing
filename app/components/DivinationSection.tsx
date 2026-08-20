"use client";

import { useMemo, useRef, useState } from "react";
import divinationResultsData from "../data/divination-results.json";
import Divination3DStage from "./Divination3DStage";

type Stage = "prepare" | "choose" | "first" | "second" | "third" | "result";
type RollingSet = "first" | "second" | "third";
type FirstWheel = {
  name: string;
  group: "身" | "口" | "意";
  result: "善" | "恶" | "不现";
};
type SecondWheel = {
  group: "身" | "口" | "意";
  result: "大善" | "小善" | "大恶" | "小恶";
};
type CastPhase = "idle" | "gather" | "air" | "bounce" | "settle";
type Correspondence = "pending" | "matched" | "mismatched";
type QuestionKind =
  | "修学"
  | "人事"
  | "所求"
  | "财物"
  | "疾病"
  | "出行"
  | "梦兆"
  | "过去来处"
  | "未来去处"
  | "其他";

const divinationResults = divinationResultsData as Array<{
  number: number;
  text: string;
}>;

const firstWheelNames: Array<{ name: string; group: "身" | "口" | "意" }> = [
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

const ritualSteps = [
  ["佛", "礼佛", "至心总礼十方一切诸佛，并为众生发愿"],
  ["法", "礼法", "至心敬礼十方一切法藏，并愿受持正法"],
  ["贤", "礼贤圣", "至心敬礼十方一切贤圣，愿菩提心不退"],
  ["藏", "礼地藏", "别礼地藏菩萨摩诃萨，愿除障增信"],
  ["供", "修供养", "随所有香华灯明供养，并观想普遍十方"],
] as const;

const chineseNumber = (value: number) => {
  if (value === 0) return "空";
  const digits = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  if (value < 10) return digits[value];
  if (value < 20) return `十${value === 10 ? "" : digits[value - 10]}`;
  if (value < 100) {
    const tens = Math.floor(value / 10);
    const ones = value % 10;
    return `${digits[tens]}十${ones ? digits[ones] : ""}`;
  }
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  if (!remainder) return `${digits[hundreds]}百`;
  if (remainder < 10) return `${digits[hundreds]}百零${digits[remainder]}`;
  return `${digits[hundreds]}百${chineseNumber(remainder)}`;
};

const secureIndex = (max: number) => {
  const values = new Uint32Array(1);
  window.crypto.getRandomValues(values);
  return values[0] % max;
};

function WoodWheel({
  value,
  compact = false,
  tone = "plain",
}: {
  value: string | number;
  compact?: boolean;
  tone?: "plain" | "good" | "harm" | "blank";
}) {
  return (
    <span
      className={`wood-wheel ${compact ? "compact" : ""}`}
      data-tone={tone}
      aria-label={`木轮结果：${value}`}
    >
      <i className="wood-cube">
        <b className="wood-face front">{value}</b>
        <b className="wood-face back">卍</b>
        <b className="wood-face right">察</b>
        <b className="wood-face left">藏</b>
        <b className="wood-face top">·</b>
        <b className="wood-face bottom">·</b>
      </i>
    </span>
  );
}

export default function DivinationSection({ name }: { name: string }) {
  // Let visitors see and test the three wooden-wheel interactions immediately.
  // The complete preparatory rite remains available in the left-hand panel and
  // from the stage header, but no longer makes the animation look unavailable.
  const [stage, setStage] = useState<Stage>("choose");
  const [intention, setIntention] = useState("");
  const [chantCount, setChantCount] = useState(0);
  const [ritualChecks, setRitualChecks] = useState([
    false,
    false,
    false,
    false,
    false,
  ]);
  const [questionKind, setQuestionKind] = useState<QuestionKind>("修学");
  const [observeFor, setObserveFor] = useState<"自己" | "他人">("自己");
  const [invoked, setInvoked] = useState(false);
  const [firstWheels, setFirstWheels] = useState<FirstWheel[]>([]);
  const [secondWheels, setSecondWheels] = useState<SecondWheel[]>([]);
  const [selectedFirst, setSelectedFirst] = useState<FirstWheel | null>(null);
  const [casts, setCasts] = useState<number[][]>([]);
  const [rolling, setRolling] = useState(false);
  const [rollingSet, setRollingSet] = useState<RollingSet>("first");
  const [castPhase, setCastPhase] = useState<CastPhase>("idle");
  const [resultRevealed, setResultRevealed] = useState(false);
  const [correspondence, setCorrespondence] =
    useState<Correspondence>("pending");
  const [soundOn, setSoundOn] = useState(true);
  const audioContextRef = useRef<AudioContext | null>(null);

  const prepared =
    intention.trim().length > 0 &&
    chantCount >= 1000 &&
    ritualChecks.every(Boolean) &&
    invoked;
  const total = casts.flat().reduce((sum, value) => sum + value, 0);
  const result = useMemo(
    () => divinationResults.find((item) => item.number === total),
    [total],
  );
  const manifested = firstWheels.filter((wheel) => wheel.result !== "不现");
  const nextRitualStep = ritualChecks.findIndex((checked) => !checked);
  const ritualComplete = nextRitualStep === -1;
  const rollingLabels =
    rollingSet === "third"
      ? [1, 4, 7, 10, 13, 16].map(chineseNumber)
      : rollingSet === "second"
        ? [selectedFirst?.group ?? "业"]
        : ["杀", "盗", "淫", "妄", "绮", "舌", "口", "贪", "瞋", "见"];
  const sceneMode: RollingSet =
    rolling
      ? rollingSet
      : stage === "third" || stage === "result"
        ? "third"
        : stage === "second"
          ? "second"
          : "first";
  const sceneLabels =
    rolling
      ? rollingLabels
      : sceneMode === "third"
        ? [1, 4, 7, 10, 13, 16].map(chineseNumber)
        : sceneMode === "second"
          ? [selectedFirst?.group ?? "身"]
          : ["杀", "盗", "淫", "妄", "绮", "舌", "口", "贪", "瞋", "见"];

  const playWoodImpact = (
    context: AudioContext,
    when: number,
    strength: number,
    pitch: number,
  ) => {
    const duration = 0.16;
    const noiseBuffer = context.createBuffer(
      1,
      Math.ceil(context.sampleRate * duration),
      context.sampleRate,
    );
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] =
        Math.sin(index * 12.9898 + Math.sin(index * 0.173) * 41.31) *
        Math.exp((-index / data.length) * 8);
    }

    const noise = context.createBufferSource();
    const body = context.createOscillator();
    const filter = context.createBiquadFilter();
    const noiseGain = context.createGain();
    const bodyGain = context.createGain();

    noise.buffer = noiseBuffer;
    filter.type = "bandpass";
    filter.frequency.value = pitch * 4.6;
    filter.Q.value = 1.8;
    noiseGain.gain.setValueAtTime(0.0001, when);
    noiseGain.gain.exponentialRampToValueAtTime(strength * 0.3, when + 0.004);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    body.type = "triangle";
    body.frequency.setValueAtTime(pitch, when);
    body.frequency.exponentialRampToValueAtTime(pitch * 0.55, when + 0.12);
    bodyGain.gain.setValueAtTime(0.0001, when);
    bodyGain.gain.exponentialRampToValueAtTime(strength * 0.22, when + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.19);

    noise.connect(filter).connect(noiseGain).connect(context.destination);
    body.connect(bodyGain).connect(context.destination);
    noise.start(when);
    noise.stop(when + duration);
    body.start(when);
    body.stop(when + 0.2);
  };

  const playWoodSequence = () => {
    if (!soundOn) return;
    try {
      const context =
        audioContextRef.current && audioContextRef.current.state !== "closed"
          ? audioContextRef.current
          : new AudioContext();
      audioContextRef.current = context;
      const start = context.currentTime + 0.03;
      [
        [2.08, 1, 132],
        [2.24, 0.82, 154],
        [2.39, 0.65, 118],
        [2.55, 0.52, 143],
        [2.72, 0.42, 105],
        [2.91, 0.34, 128],
        [3.12, 0.24, 96],
        [3.36, 0.18, 112],
        [3.62, 0.12, 88],
      ].forEach(([delay, strength, pitch]) =>
        playWoodImpact(context, start + delay, strength, pitch),
      );

      const clothDuration = 1.55;
      const clothBuffer = context.createBuffer(
        1,
        Math.ceil(context.sampleRate * clothDuration),
        context.sampleRate,
      );
      const clothData = clothBuffer.getChannelData(0);
      for (let index = 0; index < clothData.length; index += 1) {
        clothData[index] =
          (Math.sin(index * 0.913) + Math.sin(index * 0.137) * 0.45) *
          Math.sin((index / clothData.length) * Math.PI);
      }
      const cloth = context.createBufferSource();
      const clothFilter = context.createBiquadFilter();
      const clothGain = context.createGain();
      cloth.buffer = clothBuffer;
      clothFilter.type = "bandpass";
      clothFilter.frequency.value = 680;
      clothFilter.Q.value = 0.65;
      clothGain.gain.setValueAtTime(0.0001, start);
      clothGain.gain.exponentialRampToValueAtTime(0.055, start + 0.38);
      clothGain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + clothDuration,
      );
      cloth.connect(clothFilter).connect(clothGain).connect(context.destination);
      cloth.start(start);
      cloth.stop(start + clothDuration);
    } catch {
      // 无声环境仍可完成仪轨演示。
    }
  };

  const playInvocationChime = () => {
    if (!soundOn) return;
    try {
      const context =
        audioContextRef.current && audioContextRef.current.state !== "closed"
          ? audioContextRef.current
          : new AudioContext();
      audioContextRef.current = context;
      const start = context.currentTime + 0.03;
      [528, 792, 1056].forEach((frequency, index) => {
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.type = "sine";
        tone.frequency.setValueAtTime(frequency, start);
        tone.frequency.exponentialRampToValueAtTime(
          frequency * 0.996,
          start + 1.9,
        );
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(
          0.075 / (index + 1),
          start + 0.025,
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.15);
        tone.connect(gain).connect(context.destination);
        tone.start(start);
        tone.stop(start + 2.2);
      });
    } catch {
      // 无声环境仍可完成启请。
    }
  };

  const animate = (set: RollingSet, callback: () => void) => {
    setRollingSet(set);
    setRolling(true);
    setCastPhase("gather");
    playWoodSequence();
    window.setTimeout(() => setCastPhase("air"), 920);
    window.setTimeout(() => setCastPhase("bounce"), 2050);
    window.setTimeout(() => setCastPhase("settle"), 3150);
    window.setTimeout(() => {
      callback();
      setRolling(false);
      setCastPhase("idle");
    }, 4300);
  };

  const castFirst = () =>
    animate("first", () => {
      setFirstWheels(
        firstWheelNames.map((wheel) => ({
          ...wheel,
          result: (["善", "恶", "不现", "不现"] as const)[secureIndex(4)],
        })),
      );
      setStage("first");
    });

  const castSecond = (wheel: FirstWheel) => {
    setSelectedFirst(wheel);
    animate("second", () => {
      const possibilities = ["大善", "小善", "大恶", "小恶"] as const;
      setSecondWheels([
        {
          group: wheel.group,
          result: possibilities[secureIndex(possibilities.length)],
        },
      ]);
      setStage("second");
    });
  };

  const castThird = () =>
    animate("third", () => {
      const nextCast = Array.from({ length: 6 }, (_, wheel) => {
        const start = wheel * 3 + 1;
        return [0, start, start + 1, start + 2][secureIndex(4)];
      });
      setCasts((current) => {
        const next = [...current, nextCast];
        if (next.length === 3) {
          setStage("result");
          setResultRevealed(false);
          setCorrespondence("pending");
          window.setTimeout(() => setResultRevealed(true), 950);
        }
        return next;
      });
    });

  const resetAll = () => {
    setStage("choose");
    setRitualChecks([false, false, false, false, false]);
    setChantCount(0);
    setFirstWheels([]);
    setSecondWheels([]);
    setSelectedFirst(null);
    setCasts([]);
    setInvoked(false);
    setCorrespondence("pending");
    setResultRevealed(false);
  };

  const backToChoice = () => {
    setStage("choose");
    setSecondWheels([]);
    setSelectedFirst(null);
    setCasts([]);
    setCorrespondence("pending");
    setResultRevealed(false);
  };

  const stageTitle = {
    prepare: "摄心准备",
    choose: "选择所用轮相",
    first: "第一轮相 · 十善十恶",
    second: "第二轮相 · 久近强弱",
    third: "第三轮相 · 三世果报",
    result: "第三轮相 · 经文结果",
  }[stage];

  return (
    <section className="module-page divination-page">
      <aside className="ritual-panel">
        <header>
          <span>占察善恶业报</span>
          <h2>至心 · 木轮三相</h2>
          <p>依《占察善恶业报经》卷上次第建立，解释只显示录入经文原句。</p>
        </header>

        <label className="intention-field">
          <span>一事一占 · 所观主念</span>
          <textarea
            value={intention}
            onChange={(event) => setIntention(event.target.value)}
            placeholder="一事一占，简明写下所疑之事"
            rows={3}
          />
        </label>

        <div className="ritual-subject-row">
          <div>
            {(["自己", "他人"] as const).map((item) => (
              <button
                type="button"
                key={item}
                className={observeFor === item ? "active" : ""}
                onClick={() => setObserveFor(item)}
              >
                观{item}
              </button>
            ))}
          </div>
          <span>所问归类</span>
        </div>

        <div className="question-kind-grid" aria-label="所问事项类别">
          {(
            [
              "修学",
              "人事",
              "所求",
              "财物",
              "疾病",
              "出行",
              "梦兆",
              "过去来处",
              "未来去处",
              "其他",
            ] as QuestionKind[]
          ).map((kind) => (
            <button
              type="button"
              key={kind}
              className={questionKind === kind ? "active" : ""}
              onClick={() => setQuestionKind(kind)}
            >
              {kind}
            </button>
          ))}
        </div>

        <div className="ritual-path">
          <div className="ritual-path-heading">
            <span>净心次第</span>
            <strong>{ritualChecks.filter(Boolean).length} / 5</strong>
          </div>
          <div className="ritual-checks">
          {ritualSteps.map(([glyph, title, detail], index) => {
            const completed = ritualChecks[index];
            const current = index === nextRitualStep;
            return (
            <button
              type="button"
              key={title}
              disabled={!completed && !current}
              className={`${completed ? "completed" : ""} ${current ? "current" : ""}`}
              onClick={() => {
                if (!current) return;
                setRitualChecks((checks) =>
                  checks.map((value, itemIndex) =>
                    itemIndex === index ? true : value,
                  ),
                );
                playInvocationChime();
              }}
            >
              <span>{completed ? "✓" : glyph}</span>
              <div>
                <strong>{title}</strong>
                <small>{detail}</small>
              </div>
              <i>{current ? "至心礼敬" : completed ? "已圆满" : "依次进行"}</i>
            </button>
          )})}
          </div>
        </div>

        <section
          className={`chant-counter ${ritualComplete ? "current" : "locked"} ${chantCount >= 1000 ? "completed" : ""}`}
        >
          <span>称念「南无地藏菩萨摩诃萨」</span>
          <strong>{chantCount.toLocaleString("zh-CN")} / 1,000</strong>
          <div>
            {[1, 10, 108].map((amount) => (
              <button
                type="button"
                key={amount}
                disabled={!ritualComplete}
                onClick={() => setChantCount((value) => value + amount)}
              >
                +{amount}
              </button>
            ))}
            <button
              type="button"
              disabled={!ritualComplete}
              onClick={() => setChantCount(1000)}
            >
              我已圆满千声
            </button>
          </div>
        </section>

        <section className={invoked ? "invocation-card active" : "invocation-card"}>
          <span>启请地藏菩萨摩诃萨</span>
          <p>
            大慈大悲，唯愿护念我及一切众生，速除诸障，增长净信，令今所观称实相应。
          </p>
          <button
            type="button"
            disabled={chantCount < 1000 || !ritualChecks.every(Boolean)}
            onClick={() => {
              setInvoked(true);
              playInvocationChime();
            }}
          >
            {invoked ? "启请已毕 · 摄心待轮" : "合掌启请"}
          </button>
        </section>

        <button
          type="button"
          className="begin-divination"
          disabled={!prepared || rolling}
          onClick={() => setStage("choose")}
        >
          {prepared ? "净手执轮 · 选择轮相" : "依次完成礼敬、供养、称名与启请"}
        </button>

        <p className="ritual-note">
          电子木轮用于学习与仪轨辅助，不替代实体木轮及善知识指导；不可代替医疗、法律或投资判断。
        </p>
      </aside>

      <article
        className={`wheel-stage stage-${stage} ${rolling ? "rolling" : ""}`}
      >
        <header>
          <div>
            <span>当前仪轨</span>
            <h3>{stageTitle}</h3>
          </div>
          {stage !== "prepare" && (
            <div className="wheel-header-actions">
              <button
                type="button"
                className={soundOn ? "sound-active" : ""}
                onClick={() => setSoundOn((value) => !value)}
              >
                木轮音 · {soundOn ? "开启" : "静音"}
              </button>
              {stage !== "choose" && (
                <button type="button" onClick={backToChoice}>
                  选择轮相
                </button>
              )}
              {stage === "choose" && (
                <button type="button" onClick={() => setStage("prepare")}>
                  完整仪轨
                </button>
              )}
              <button type="button" onClick={resetAll}>
                收轮重置
              </button>
            </div>
          )}
        </header>

        <Divination3DStage
          labels={sceneLabels}
          mode={sceneMode}
          phase={castPhase}
          rolling={rolling}
        />

        {rolling && (
          <div
            className="wood-casting-scene"
            data-phase={castPhase}
            aria-live="polite"
          >
            <div className="cast-game-hud">
              <span>
                {rollingSet === "first"
                  ? "十轮同掷"
                  : rollingSet === "second"
                    ? "一业细察"
                    : `第 ${Math.min(3, casts.length + 1)} 掷`}
              </span>
              <strong>
                {
                  {
                    idle: "净布傍掷",
                    gather: "双手捧轮 · 摄心启请",
                    air: "仰手傍掷 · 木轮旋转",
                    bounce: "轮触净布 · 观其所现",
                    settle: "余响渐息 · 轮相将定",
                  }[castPhase]
                }
              </strong>
              <small>实时 3D 木轮 · 光影与视角随指针轻移</small>
              <div className="cast-gesture-track" aria-label="投掷动作流程">
                {[
                  ["gather", "双手捧轮"],
                  ["air", "仰手傍掷"],
                  ["bounce", "落于净物"],
                  ["settle", "谛观轮相"],
                ].map(([step, label]) => (
                  <i
                    key={step}
                    className={
                      step === castPhase
                        ? "current"
                        : ["gather", "air", "bounce", "settle"].indexOf(step) <
                            ["gather", "air", "bounce", "settle"].indexOf(
                              castPhase,
                            )
                          ? "completed"
                          : ""
                    }
                  >
                    {label}
                  </i>
                ))}
              </div>
            </div>
          </div>
        )}

        {!rolling && stage === "prepare" && (
          <div className="wheel-intro game-room-intro">
            <div className="game-room-copy">
              <span>占察室 · 净轮台</span>
              <h4>{name}，先令心意清净、所观专一。</h4>
              <p>经中先说礼敬、供养、称名满千，然后于净物上傍掷木轮。</p>
              <small>移动鼠标或手指，可轻微改变观察视角</small>
            </div>
          </div>
        )}

        {!rolling && stage === "choose" && (
          <div className="wheel-methods">
            <div className="wheel-methods-intro">
              <span>动画体验已开启</span>
              <strong>请选择一种轮相，立即观看双手捧轮与仰手傍掷</strong>
              <small>
                正式依仪轨占察时，请先完成左侧礼敬、供养、称名与启请。
              </small>
            </div>
            <button type="button" onClick={castFirst}>
              <b>一</b>
              <span>第一轮相</span>
              <strong>观宿世十善十恶业种</strong>
              <small>十轮同掷一次：善面、恶面或空白不现。</small>
              <i>执十轮占察 →</i>
            </button>
            <button
              type="button"
              className={!manifested.length ? "needs-first" : ""}
              onClick={() => setStage("first")}
            >
              <b>二</b>
              <span>第二轮相</span>
              <strong>细察已现业种的久近强弱</strong>
              <small>
                {manifested.length
                  ? `已有 ${manifested.length} 项业相可分别细察。`
                  : "须先完成第一轮相，再选一项已显现业相。"}
              </small>
              <i>{manifested.length ? "选择业相 →" : "先行第一轮相 →"}</i>
            </button>
            <button
              type="button"
              onClick={() => {
                setCasts([]);
                setStage("third");
              }}
            >
              <b>三</b>
              <span>第三轮相</span>
              <strong>独立占察三世果报差别</strong>
              <small>六轮各有三数与一空面，六轮同掷，共掷三次。</small>
              <i>进入三掷 →</i>
            </button>
          </div>
        )}

        {!rolling && stage === "first" && (
          <div className="first-wheel-board">
            {!firstWheels.length ? (
              <div className="first-wheel-ready">
                <div className="wheel-rack">
                  {firstWheelNames.map((wheel) => (
                    <WoodWheel key={wheel.name} value={wheel.group} compact />
                  ))}
                </div>
                <h4>十轮各记一善一恶，两侧空白。</h4>
                <p>十轮同时于净布上傍掷一次，观察何业显现；空白即此业不现。</p>
                <button type="button" onClick={castFirst}>
                  至心执十轮傍掷
                </button>
              </div>
            ) : (
              <>
                <div className="first-wheel-results">
                  {firstWheels.map((wheel) => (
                    <button
                      type="button"
                      key={wheel.name}
                      data-result={wheel.result}
                      disabled={wheel.result === "不现"}
                      onClick={() => castSecond(wheel)}
                    >
                      <WoodWheel
                        value={wheel.result === "不现" ? "空" : wheel.result}
                        compact
                        tone={
                          wheel.result === "善"
                            ? "good"
                            : wheel.result === "恶"
                              ? "harm"
                              : "blank"
                        }
                      />
                      <span>{wheel.group}</span>
                      <strong>{wheel.name}</strong>
                      <b>{wheel.result}</b>
                      <em>{wheel.result === "不现" ? "不现" : "单独细察 →"}</em>
                    </button>
                  ))}
                </div>
                <footer className="first-wheel-note">
                  点选一项已显现的业相，只用其所属的身、口或意轮进入第二轮相；不把三轮合掷。
                </footer>
              </>
            )}
          </div>
        )}

        {!rolling && stage === "second" && (
          <div className="second-wheel-results">
            {secondWheels.map((wheel) => (
              (() => {
                const corresponding =
                  selectedFirst?.result === "善"
                    ? wheel.result.includes("善")
                    : wheel.result.includes("恶");
                return (
                  <div
                    key={wheel.group}
                    className={
                      corresponding
                        ? "second-wood-result corresponding"
                        : "second-wood-result discordant"
                    }
                  >
                    <WoodWheel
                      value={wheel.result}
                      tone={wheel.result.includes("善") ? "good" : "harm"}
                    />
                    <span>{wheel.group}业轮</span>
                    <i
                      className={wheel.result.includes("善") ? "good" : "harm"}
                    >
                      {wheel.result.includes("善")
                        ? wheel.result.includes("大")
                          ? "粗长画"
                          : "细短画"
                        : wheel.result.includes("大")
                          ? "粗深刻"
                          : "细浅刻"}
                    </i>
                    <strong>{wheel.result}</strong>
                    <em>
                      {corresponding
                        ? "与第一轮善恶性质相应"
                        : "善恶性质相反 · 不相应，名为虚谬"}
                    </em>
                  </div>
                );
              })()
            ))}
            <p>
              所观「{selectedFirst?.name}」：画长大、画细短，表示善业久近强弱；刻粗深、刻细浅，表示恶业久近强弱。
            </p>
            <div className="second-wheel-actions">
              <button type="button" onClick={() => setStage("first")}>
                返回另选业相
              </button>
              {selectedFirst && (
                <button type="button" onClick={() => castSecond(selectedFirst)}>
                  再掷此{selectedFirst.group}业轮
                </button>
              )}
            </div>
          </div>
        )}

        {!rolling && stage === "third" && (
          <div className="third-wheel-ready">
            <div className="third-wheel-rack">
              {Array.from({ length: 6 }, (_, index) => (
                <WoodWheel
                  key={index}
                  value={chineseNumber(index * 3 + 1)}
                  compact
                />
              ))}
            </div>
            <div className="third-wheel-inscriptions" aria-label="六轮四面刻字">
              {Array.from({ length: 6 }, (_, index) => (
                <span key={index}>
                  {[1, 2, 3].map((offset) => (
                    <b key={offset}>{chineseNumber(index * 3 + offset)}</b>
                  ))}
                  <b>空</b>
                </span>
              ))}
            </div>
            <h4>六轮四面皆为中文刻字；同时傍掷，如此共三掷。</h4>
            <p>三次十八面所得合数，对应经中一百八十九种果报差别。</p>
            <div className="third-cast-progress">
              {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className={casts[index] ? "completed" : index === casts.length ? "current" : ""}
                >
                  <b>{casts[index] ? "✓" : index + 1}</b>
                  第{["一", "二", "三"][index]}掷
                  {casts[index] && (
                    <i>
                      合 {casts[index].reduce((sum, value) => sum + value, 0)}
                    </i>
                  )}
                </span>
              ))}
            </div>
            {casts.length > 0 && (
              <div className="third-live-ledger">
                {casts.map((cast, index) => (
                  <section key={index}>
                    <span>第 {index + 1} 掷</span>
                    {cast.map((value, wheel) => (
                      <i key={wheel}>{chineseNumber(value)}</i>
                    ))}
                  </section>
                ))}
              </div>
            )}
            <button type="button" onClick={castThird} disabled={rolling}>
              {casts.length === 0
                ? "至心第一掷"
                : casts.length === 1
                  ? "摄心第二掷"
                  : "至心第三掷 · 请示轮相"}
            </button>
          </div>
        )}

        {!rolling && stage === "result" && (
          <div className="divination-result">
            <div className="cast-ledger">
              {casts.map((cast, index) => (
                <section key={index}>
                  <span>第 {index + 1} 掷</span>
                  <div>
                    {cast.map((value, wheel) => (
                      <WoodWheel
                        key={wheel}
                        value={chineseNumber(value)}
                        compact
                        tone={value ? "plain" : "blank"}
                      />
                    ))}
                  </div>
                  <strong>{cast.reduce((sum, value) => sum + value, 0)}</strong>
                </section>
              ))}
            </div>
            <div
              className={
                resultRevealed
                  ? "result-oracle revealed"
                  : "result-oracle revealing"
              }
            >
              <div className="oracle-reveal-stage">
                <div className="oracle-mechanism" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <b>察</b>
                  <span />
                </div>
                <article className="oracle-slip">
                  <span>
                    {total === 0
                      ? "三掷皆无所现"
                      : `第 ${chineseNumber(total)} 相 · 合数 ${chineseNumber(total)}`}
                  </span>
                  <em>{observeFor} · {questionKind}</em>
                  <h4>
                    {result?.text ??
                      "经云：三掷而皆无所现者，此人则名已得无所得也。"}
                  </h4>
                  <blockquote>所观主念：{intention}</blockquote>
                </article>
              </div>
              <section className="correspondence-check">
                <span>依经核验 · 此轮相是否与所观主念相当？</span>
                <div>
                  <button
                    type="button"
                    className={correspondence === "matched" ? "active" : ""}
                    onClick={() => setCorrespondence("matched")}
                  >
                    相当 · 名为相应
                  </button>
                  <button
                    type="button"
                    className={correspondence === "mismatched" ? "active" : ""}
                    onClick={() => setCorrespondence("mismatched")}
                  >
                    不相当 · 名为虚谬
                  </button>
                </div>
                <p>
                  {correspondence === "matched"
                    ? "此相与所问相应。吉善不应放逸，逆境亦当忏悔修善，皆以进修为归。"
                    : correspondence === "mismatched"
                      ? "此相不与主念相当，不作强解。应合掌收轮，重新摄心后再依仪轨。"
                      : "先对照所问之事，不因喜恶勉强解释；相当方可取信。"}
                </p>
              </section>
              <button type="button" onClick={backToChoice}>
                合掌收轮 · 返回轮相选择
              </button>
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
