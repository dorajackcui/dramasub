const BOM = "\uFEFF";

function detectNewline(text) {
  if (text.includes("\r\n")) return "\r\n";
  if (text.includes("\r")) return "\r";
  return "\n";
}

function stripBom(text) {
  return text.startsWith(BOM) ? text.slice(1) : text;
}

function splitLines(text) {
  return stripBom(text).split(/\r\n|\n|\r/);
}

function makeCueId(index) {
  return `S${String(index + 1).padStart(4, "0")}`;
}

function parseTimingLine(line, blockNumber) {
  const match = line.match(/^(.+?)\s+-->\s+(\S+)(?:\s+(.*))?$/);
  if (!match) {
    throw new Error(`Expected SRT timing line in block ${blockNumber}, got: ${line}`);
  }

  return {
    start: match[1].trim(),
    end: match[2].trim(),
    settings: (match[3] ?? "").trim(),
  };
}

export function parseSrt(content) {
  const hadBom = content.startsWith(BOM);
  const newline = detectNewline(content);
  const lines = splitLines(content);
  const cues = [];
  let cursor = 0;

  while (cursor < lines.length) {
    while (cursor < lines.length && lines[cursor].trim() === "") cursor += 1;
    if (cursor >= lines.length) break;

    const index = lines[cursor].trim();
    cursor += 1;

    if (cursor >= lines.length) {
      throw new Error(`Expected SRT timing line in block ${cues.length + 1}, got end of file`);
    }

    const timing = parseTimingLine(lines[cursor].trim(), cues.length + 1);
    cursor += 1;

    const textLines = [];
    while (cursor < lines.length && lines[cursor].trim() !== "") {
      textLines.push(lines[cursor]);
      cursor += 1;
    }

    cues.push({
      id: makeCueId(cues.length),
      index,
      start: timing.start,
      end: timing.end,
      settings: timing.settings,
      text: textLines.join("\n"),
    });
  }

  return {
    hadBom,
    newline,
    cues,
  };
}

function normalizeCueText(text, newline) {
  return String(text ?? "")
    .replace(/\r\n|\r|\n/g, newline)
    .trimEnd();
}

export function serializeSrt(cues, options = {}) {
  const newline = options.newline ?? "\r\n";
  const hadBom = options.hadBom ?? true;
  const blocks = cues.map((cue) => {
    const settings = cue.settings ? ` ${cue.settings}` : "";
    return [
      String(cue.index),
      `${cue.start} --> ${cue.end}${settings}`,
      normalizeCueText(cue.text, newline),
    ].join(newline);
  });

  return `${hadBom ? BOM : ""}${blocks.join(`${newline}${newline}`)}${newline}`;
}
