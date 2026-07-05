#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

import { applyTranslationsToAss } from "./ass_excel_core.mjs";

function usage() {
  const command = path.basename(fileURLToPath(import.meta.url));
  return [
    `Usage: node tools/${command} <original.ass> <translations.xlsx> [output.ass]`,
    "",
    "Only non-empty values in the 法语译文 column are written back to ASS Dialogue Text.",
  ].join("\n");
}

function resolveOutputPath(inputPath, outputPath) {
  if (outputPath) return outputPath;

  const parsed = path.parse(inputPath);
  return path.join(parsed.dir, `${parsed.name}.fr.ass`);
}

function normalizeCell(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

async function readTranslations(workbookPath) {
  const input = await FileBlob.load(workbookPath);
  const workbook = await SpreadsheetFile.importXlsx(input);
  const sheet = workbook.worksheets.getItem("Subtitles");
  const values = sheet.getUsedRange(true).values;
  const headers = values[0].map(normalizeCell);
  const idIndex = headers.indexOf("ID");
  const translationIndex = headers.indexOf("法语译文");

  if (idIndex === -1 || translationIndex === -1) {
    throw new Error("Workbook must contain ID and 法语译文 columns on the Subtitles sheet.");
  }

  const translations = new Map();
  for (const row of values.slice(1)) {
    const id = normalizeCell(row[idIndex]).trim();
    const translation = normalizeCell(row[translationIndex]);
    if (id && translation.length > 0) {
      translations.set(id, translation);
    }
  }

  return translations;
}

async function main() {
  const [assPath, workbookPath, outputPathArg] = process.argv.slice(2);
  if (!assPath || !workbookPath) {
    console.error(usage());
    process.exitCode = 1;
    return;
  }

  const outputPath = resolveOutputPath(assPath, outputPathArg);
  const source = await fs.readFile(assPath, "utf8");
  const translations = await readTranslations(workbookPath);
  const output = applyTranslationsToAss(source, translations);

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, output, "utf8");

  console.log(`Wrote ${translations.size} translated subtitle rows to ${outputPath}`);
}

await main();
