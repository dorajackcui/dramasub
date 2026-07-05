import assert from "node:assert/strict";
import test from "node:test";

import { applyTranslationsToAss, parseAss } from "../tools/ass_excel_core.mjs";

test("parseAss extracts dialogue text while keeping commas inside Text", () => {
  const source = [
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    "Dialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,你好,世界",
    "",
  ].join("\r\n");

  const ass = parseAss(source);

  assert.equal(ass.dialogues.length, 1);
  assert.equal(ass.dialogues[0].id, "D0001");
  assert.equal(ass.dialogues[0].start, "0:00:01.00");
  assert.equal(ass.dialogues[0].end, "0:00:02.00");
  assert.equal(ass.dialogues[0].text, "你好,世界");
});

test("applyTranslationsToAss only changes the Dialogue Text field", () => {
  const source = [
    "\uFEFF[Script Info]",
    "Title: Demo",
    "",
    "[V4+ Styles]",
    "Style: Default,Arial,75,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,2,2,2,10,10,560,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    "Dialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,原文",
    "Dialogue: 0,0:00:03.00,0:00:04.00,Default,,0,0,0,画面字,[第1集]",
    "",
  ].join("\r\n");

  const output = applyTranslationsToAss(source, new Map([["D0001", "Texte traduit"]]));

  assert.match(output, /^\uFEFF/);
  assert.match(output, /\r\n/);
  assert.ok(output.includes("Title: Demo"));
  assert.ok(output.includes("Style: Default,Arial,75"));
  assert.ok(
    output.includes(
      "Dialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,Texte traduit",
    ),
  );
  assert.ok(
    output.includes("Dialogue: 0,0:00:03.00,0:00:04.00,Default,,0,0,0,画面字,[第1集]"),
  );
});
