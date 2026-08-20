"use client";

import { useEffect, useMemo, useState } from "react";

type DedicationStore = {
  template: string;
  recipients: string[];
};

const storageKey = "dizang-dedication-v1";
const templates = [
  {
    name: "法界通用",
    text: "愿以今日读诵、称名、礼敬、供养之功德，回向给{{names}}。愿离苦得乐，业障消除，福慧增长，善愿成就。并愿此功德普及法界一切众生，同发菩提心，共成佛道。",
  },
  {
    name: "亲友眷属",
    text: "弟子至诚将今日所修一切善根功德，回向给{{names}}。愿现世者身心安稳、福慧增长；已故者离诸苦趣、蒙佛接引。更愿历代宗亲、冤亲债主，同沾法益，共趋觉道。",
  },
  {
    name: "地藏大愿",
    text: "愿以此功德，庄严佛净土，上报四重恩，下济三途苦。若有见闻者，悉发菩提心。特别回向给{{names}}，并回向十方法界一切有情，仰仗地藏菩萨大愿威神，离苦得乐，究竟解脱。",
  },
];

export default function DedicationSection({ name }: { name: string }) {
  const [template, setTemplate] = useState(templates[0].text);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientDraft, setRecipientDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const parsed = JSON.parse(
          window.localStorage.getItem(storageKey) ?? "null",
        ) as DedicationStore | null;
        if (parsed) {
          setTemplate(parsed.template);
          setRecipients(parsed.recipients);
        }
      } catch {
        window.localStorage.removeItem(storageKey);
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ template, recipients } satisfies DedicationStore),
    );
  }, [ready, recipients, template]);

  const names = recipients.length
    ? recipients.join("、")
    : "弟子本人、历代宗亲、冤亲债主及一切有缘众生";
  const finalText = useMemo(
    () => template.replaceAll("{{names}}", names).replaceAll("{{me}}", name),
    [name, names, template],
  );

  const addRecipient = () => {
    const next = recipientDraft.trim();
    if (!next || recipients.includes(next)) return;
    setRecipients([...recipients, next]);
    setRecipientDraft("");
  };

  const copyText = async () => {
    await navigator.clipboard.writeText(finalText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="module-page dedication-page">
      <aside className="dedication-builder">
        <header>
          <span>回向文</span>
          <h2>一文一愿，自在增删</h2>
          <p>选择基础版本，再加入想要回向的人名；正文始终可以自由修改。</p>
        </header>

        <div className="template-options">
          {templates.map((item) => (
            <button
              type="button"
              key={item.name}
              className={template === item.text ? "active" : ""}
              onClick={() => setTemplate(item.text)}
            >
              {item.name}
            </button>
          ))}
        </div>

        <label className="dedication-editor">
          <span>基础正文</span>
          <textarea
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            rows={10}
          />
          <small>在文中保留 {"{{names}}"}，预览时会自动替换为人名。</small>
        </label>

        <div className="recipient-editor">
          <span>回向对象</span>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addRecipient();
            }}
          >
            <input
              value={recipientDraft}
              onChange={(event) => setRecipientDraft(event.target.value)}
              placeholder="输入姓名、法名或称谓"
              maxLength={30}
            />
            <button type="submit">加入</button>
          </form>
          <div>
            {recipients.map((recipient) => (
              <button
                type="button"
                key={recipient}
                onClick={() =>
                  setRecipients(recipients.filter((item) => item !== recipient))
                }
                title="点击删除"
              >
                {recipient} <span>×</span>
              </button>
            ))}
            {!recipients.length && <small>尚未添加，将使用通用回向对象。</small>}
          </div>
        </div>
      </aside>

      <article className="dedication-preview">
        <div className="dedication-clouds" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <header>
          <span>合掌回向</span>
          <h3>愿此功德，普及一切。</h3>
        </header>
        <blockquote>{finalText}</blockquote>
        <div className="dedication-seal">
          <span>{name.slice(0, 1)}</span>
          <div>
            <small>发愿人</small>
            <strong>{name}</strong>
          </div>
        </div>
        <footer>
          <button type="button" onClick={copyText}>
            {copied ? "已复制回向文" : "复制完整回向文"}
          </button>
          <button
            type="button"
            onClick={() => {
              setTemplate(templates[0].text);
              setRecipients([]);
            }}
          >
            恢复基础版
          </button>
        </footer>
      </article>
    </section>
  );
}
