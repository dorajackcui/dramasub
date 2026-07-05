import assert from "node:assert/strict";
import test from "node:test";

import { parseSrt, serializeSrt } from "../tools/srt_excel_core.mjs";

test("parseSrt extracts cue timing and multiline text", () => {
  const source = [
    "\uFEFF1",
    "00:00:05,005 --> 00:00:07,257",
    "Our very first",
    "mate-bond anniversary.",
    "",
    "2",
    "00:00:07,632 --> 00:00:08,633 position:50%",
    "I really",
    "hope Kael will",
    "",
  ].join("\r\n");

  const srt = parseSrt(source);

  assert.equal(srt.hadBom, true);
  assert.equal(srt.newline, "\r\n");
  assert.equal(srt.cues.length, 2);
  assert.deepEqual(srt.cues[0], {
    id: "S0001",
    index: "1",
    start: "00:00:05,005",
    end: "00:00:07,257",
    settings: "",
    text: "Our very first\nmate-bond anniversary.",
  });
  assert.equal(srt.cues[1].settings, "position:50%");
  assert.equal(srt.cues[1].text, "I really\nhope Kael will");
});

test("parseSrt rejects a block without a timing line", () => {
  assert.throws(
    () => parseSrt("1\nOnly text\n\n"),
    /Expected SRT timing line/,
  );
});

test("serializeSrt writes standard cue blocks with BOM and CRLF", () => {
  const output = serializeSrt([
    {
      index: "1",
      start: "00:00:05,005",
      end: "00:00:07,257",
      text: "Un an déjà\nque nos âmes sont liées.",
    },
    {
      index: "2",
      start: "00:00:07,632",
      end: "00:00:08,633",
      settings: "position:50%",
      text: "J'espère vraiment\r\nque Kael va",
    },
  ]);

  assert.equal(
    output,
    [
      "\uFEFF1",
      "00:00:05,005 --> 00:00:07,257",
      "Un an déjà",
      "que nos âmes sont liées.",
      "",
      "2",
      "00:00:07,632 --> 00:00:08,633 position:50%",
      "J'espère vraiment",
      "que Kael va",
      "",
    ].join("\r\n"),
  );
});
