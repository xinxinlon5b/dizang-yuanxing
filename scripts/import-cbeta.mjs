import fs from "node:fs/promises";
import path from "node:path";
import { Converter } from "opencc-js";
import { pinyin } from "pinyin-pro";

const projectRoot = process.cwd();
const outputDirectory = path.join(projectRoot, "app", "data");
const toSimplified = Converter({ from: "tw", to: "cn" });

const sources = [
  {
    key: "ten-wheels",
    url: "https://raw.githubusercontent.com/cbeta-org/xml-p5/master/T/T13/T13n0411.xml",
    filename: "ten-wheels.json",
    title: "大乘大集地藏十轮经",
    source: "CBETA《大正新修大藏经》Vol. 13, No. 411",
    translator: "唐三藏法师玄奘奉诏译",
    volumes: 10,
  },
  {
    key: "divination",
    url: "https://raw.githubusercontent.com/cbeta-org/xml-p5/master/T/T17/T17n0839.xml",
    filename: "divination-sutra.json",
    title: "占察善恶业报经",
    source: "CBETA《大正新修大藏经》Vol. 17, No. 839",
    translator: "天竺三藏菩提灯译",
    volumes: 2,
  },
];

const chineseDigits = {
  零: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

function chineseNumberToArabic(value) {
  if (value === "百") return 100;
  let total = 0;
  let current = 0;
  for (const character of value) {
    if (character in chineseDigits) {
      current = chineseDigits[character];
    } else if (character === "十") {
      total += (current || 1) * 10;
      current = 0;
    } else if (character === "百") {
      total += (current || 1) * 100;
      current = 0;
    }
  }
  return total + current;
}

function decodeEntities(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, decimal) =>
      String.fromCodePoint(Number.parseInt(decimal, 10)),
    )
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

function cleanBlock(block) {
  const withoutNotes = block
    .replace(/<note\b[^>]*>[\s\S]*?<\/note>/gi, "")
    .replace(/<app\b[^>]*>[\s\S]*?<\/app>/gi, "")
    .replace(/<rdg\b[^>]*>[\s\S]*?<\/rdg>/gi, "")
    .replace(/<cb:mulu\b[^>]*>[\s\S]*?<\/cb:mulu>/gi, "")
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, "")
    .replace(/<[^>]+>/g, "");
  return toSimplified(
    decodeEntities(withoutNotes)
      .replace(/\s+/g, "")
      .replaceAll("　", "")
      .replaceAll("※", "")
      .trim(),
  );
}

function splitReadable(text) {
  if (text.length <= 190) return [text];
  const sentences = text.match(/[^。！？；：]+[。！？；：]?/g) ?? [text];
  const chunks = [];
  let buffer = "";
  for (const sentence of sentences) {
    if (buffer && buffer.length + sentence.length > 170) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer += sentence;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

function volumeSegments(xml) {
  const body = xml.match(/<body>([\s\S]*?)<\/body>/i)?.[1] ?? "";
  const mainText = body.split(/<cb:div type="apparatus">/i)[0];
  const markers = [
    ...mainText.matchAll(/<milestone\b([^>]*unit="juan"[^>]*)\/>/gi),
  ];
  return markers.map((marker, index) => {
    const attributes = marker[1];
    const volume = Number(attributes.match(/\bn="(\d+)"/)?.[1] ?? index + 1);
    const start = (marker.index ?? 0) + marker[0].length;
    const end =
      index + 1 < markers.length ? (markers[index + 1].index ?? mainText.length) : mainText.length;
    return { volume, xml: mainText.slice(start, end) };
  });
}

function passagesFromXml(segmentXml, volume) {
  const blocks = [
    ...segmentXml.matchAll(/<(p|lg)\b[^>]*>([\s\S]*?)<\/\1>/gi),
  ];
  const texts = blocks
    .flatMap((match) => splitReadable(cleanBlock(match[2])))
    .filter((text) => text.length > 1);
  return texts.map((text, index) => ({
    id: `${String(volume).padStart(2, "0")}-${String(index + 1).padStart(3, "0")}`,
    text,
    pinyin: pinyin(text, {
      toneType: "symbol",
      type: "array",
      nonZh: "consecutive",
    }).join(" "),
  }));
}

function createBook(source, xml) {
  const chapters = volumeSegments(xml)
    .filter(({ volume }) => volume <= source.volumes)
    .map(({ volume, xml: segmentXml }) => ({
      id: String(volume).padStart(2, "0"),
      number: volume,
      title: `第${volume}卷`,
      label: "",
      volume: `卷${volume}`,
      paragraphs: passagesFromXml(segmentXml, volume),
    }));
  return {
    key: source.key,
    title: source.title,
    source: source.source,
    translator: source.translator,
    license: "CC BY-NC-SA 3.0",
    chapters,
  };
}

function extractDivinationResults(xml) {
  const plain = toSimplified(
    decodeEntities(
      xml
        .replace(/<note\b[^>]*>[\s\S]*?<\/note>/gi, "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, ""),
    ),
  );
  const resultBlock =
    plain.match(/何等为一百八十九种？([\s\S]*?)善男子！是名一百八十九种/)?.[1] ??
    "";
  const matches = [
    ...resultBlock.matchAll(
      /((?:一百)?(?:[一二三四五六七八九]?十)?[一二三四五六七八九]?|一百)者，([\s\S]*?)(?=(?:一百)?(?:[一二三四五六七八九]?十)?[一二三四五六七八九]?者，|一百者，|$)/g,
    ),
  ];
  return matches
    .map((match) => ({
      number: chineseNumberToArabic(match[1]),
      text: match[2].replace(/[「」]/g, "").trim(),
    }))
    .filter(({ number }) => number >= 1 && number <= 189)
    .sort((a, b) => a.number - b.number);
}

await fs.mkdir(outputDirectory, { recursive: true });

for (const source of sources) {
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`Failed to fetch ${source.url}`);
  const xml = await response.text();
  const book = createBook(source, xml);
  await fs.writeFile(
    path.join(outputDirectory, source.filename),
    `${JSON.stringify(book, null, 2)}\n`,
    "utf8",
  );
  if (source.key === "divination") {
    const results = extractDivinationResults(xml);
    if (results.length !== 189) {
      throw new Error(`Expected 189 divination results, received ${results.length}`);
    }
    await fs.writeFile(
      path.join(outputDirectory, "divination-results.json"),
      `${JSON.stringify(results, null, 2)}\n`,
      "utf8",
    );
  }
  console.log(
    `${source.title}: ${book.chapters.length} volumes, ${book.chapters.reduce(
      (sum, chapter) => sum + chapter.paragraphs.length,
      0,
    )} passages`,
  );
}
