import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

async function readJson(filename) {
  const value = await fs.readFile(new URL(`../app/data/${filename}`, import.meta.url));
  return JSON.parse(value.toString("utf8"));
}

test("includes all three complete scripture structures with pinyin", async () => {
  const vows = await readJson("ksitigarbha-vows.json");
  const tenWheels = await readJson("ten-wheels.json");
  const divination = await readJson("divination-sutra.json");

  assert.equal(vows.chapters.length, 13);
  assert.equal(tenWheels.chapters.length, 10);
  assert.equal(divination.chapters.length, 2);

  for (const book of [vows, tenWheels, divination]) {
    assert.ok(book.chapters.every((chapter) => chapter.paragraphs.length > 0));
    assert.ok(
      book.chapters.every((chapter) =>
        chapter.paragraphs.every(
          (passage) => passage.text.length > 0 && passage.pinyin.length > 0,
        ),
      ),
    );
  }
});

test("includes the 189 canonical third-wheel results", async () => {
  const results = await readJson("divination-results.json");
  assert.equal(results.length, 189);
  assert.deepEqual(results[0], { number: 1, text: "求上乘得不退。" });
  assert.deepEqual(results[188], { number: 189, text: "舍身已住上乘。" });
  assert.deepEqual(
    results.map((result) => result.number),
    Array.from({ length: 189 }, (_, index) => index + 1),
  );
});

test("imports the supplied Mengcan commentary without webpage debris", async () => {
  const commentary = await readJson("mengcan-commentary.json");

  assert.equal(commentary.source.speaker, "梦参长老讲解");
  assert.equal(
    commentary.source.providedFile,
    "地藏三经_原文与白话文对照_梦参长老.docx",
  );

  assert.equal(commentary.stats.vows.available, commentary.stats.vows.passages);
  assert.equal(
    commentary.stats.divination.available,
    commentary.stats.divination.passages,
  );
  assert.equal(
    commentary.stats["ten-wheels"].available,
    commentary.stats["ten-wheels"].passages,
  );

  for (const passageId of [
    "vows:01-001",
    "divination:01-001",
    "ten-wheels:01-001",
  ]) {
    const entry = commentary.entries[passageId];
    assert.ok(entry, `missing commentary entry for ${passageId}`);
    assert.ok(commentary.units[entry.unit]?.paragraphs.length > 0);
  }

  const importedText = Object.values(commentary.units)
    .flatMap((unit) => unit.paragraphs)
    .join("\n");
  for (const webpageMarker of [
    "上一页",
    "下一页",
    "更多最新文章",
    "分享到手机",
    "佛说阿弥陀经白话译",
    "慈悲药师宝忏",
  ]) {
    assert.equal(
      importedText.includes(webpageMarker),
      false,
      `webpage debris remains: ${webpageMarker}`,
    );
  }
});
