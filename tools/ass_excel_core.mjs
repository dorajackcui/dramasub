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

function parseFormatLine(line) {
  return line
    .slice(line.indexOf(":") + 1)
    .split(",")
    .map((field) => field.trim());
}

function splitDialoguePayload(payload, fieldCount) {
  const fields = [];
  let rest = payload;

  for (let index = 0; index < fieldCount - 1; index += 1) {
    const commaIndex = rest.indexOf(",");
    if (commaIndex === -1) {
      throw new Error(`Dialogue line has fewer fields than its Format declares: ${payload}`);
    }

    fields.push(rest.slice(0, commaIndex));
    rest = rest.slice(commaIndex + 1);
  }

  fields.push(rest);
  return fields;
}

function makeDialogueId(index) {
  return `D${String(index + 1).padStart(4, "0")}`;
}

export function parseAss(content) {
  const hadBom = content.startsWith(BOM);
  const newline = detectNewline(content);
  const lines = splitLines(content);
  let currentSection = "";
  let eventFormat = null;
  const dialogues = [];

  lines.forEach((line, lineIndex) => {
    const sectionMatch = line.match(/^\s*\[(.+)]\s*$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim().toLowerCase();
      return;
    }

    if (currentSection !== "events") return;

    if (/^\s*Format\s*:/i.test(line)) {
      eventFormat = parseFormatLine(line);
      const textIndex = eventFormat.findIndex((field) => field.toLowerCase() === "text");
      if (textIndex !== eventFormat.length - 1) {
        throw new Error("Only ASS Event formats with Text as the final field are supported.");
      }
      return;
    }

    const dialogueMatch = line.match(/^(\s*Dialogue\s*:\s*)(.*)$/i);
    if (!dialogueMatch) return;
    if (!eventFormat) {
      throw new Error(`Dialogue appears before an Events Format line at ASS line ${lineIndex + 1}.`);
    }

    const fields = splitDialoguePayload(dialogueMatch[2], eventFormat.length);
    const fieldValue = (name) => {
      const fieldIndex = eventFormat.findIndex((field) => field.toLowerCase() === name);
      return fieldIndex === -1 ? "" : fields[fieldIndex];
    };

    dialogues.push({
      id: makeDialogueId(dialogues.length),
      lineIndex,
      assLineNumber: lineIndex + 1,
      prefix: dialogueMatch[1],
      fields,
      format: eventFormat,
      layer: fieldValue("layer"),
      start: fieldValue("start"),
      end: fieldValue("end"),
      style: fieldValue("style"),
      name: fieldValue("name"),
      effect: fieldValue("effect"),
      text: fieldValue("text"),
    });
  });

  return {
    hadBom,
    newline,
    lines,
    dialogues,
  };
}

export function applyTranslationsToAss(content, translationsById) {
  const ass = parseAss(content);
  const outputLines = [...ass.lines];

  for (const dialogue of ass.dialogues) {
    const replacement = translationsById.get(dialogue.id);
    if (replacement === undefined || replacement === null || String(replacement).length === 0) {
      continue;
    }

    const textIndex = dialogue.format.findIndex((field) => field.toLowerCase() === "text");
    const fields = [...dialogue.fields];
    fields[textIndex] = String(replacement);
    outputLines[dialogue.lineIndex] = `${dialogue.prefix}${fields.join(",")}`;
  }

  return `${ass.hadBom ? BOM : ""}${outputLines.join(ass.newline)}`;
}
