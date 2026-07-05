#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

import { serializeSrt } from "./srt_excel_core.mjs";

const DEFAULT_OUTPUT_DIR = "outputs/srt-localization/srt";
const TRANSLATION_HEADERS = ["译文/校对", "法语译文", "译文"];

function usage() {
  const command = path.basename(fileURLToPath(import.meta.url));
  return [
    `Usage: node tools/${command} <input.xlsx|input-directory> [output-directory]`,
    "",
    "Writes one .srt per workbook, using the translation column when present.",
  ].join("\n");
}

async function listWorkbookInputs(inputPath) {
  const stat = await fs.stat(inputPath);
  if (stat.isFile()) {
    if (!inputPath.toLowerCase().endsWith(".xlsx")) {
      throw new Error(`Input file is not an .xlsx file: ${inputPath}`);
    }
    return [inputPath];
  }

  if (!stat.isDirectory()) {
    throw new Error(`Input is neither a file nor a directory: ${inputPath}`);
  }

  const entries = await fs.readdir(inputPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".xlsx"))
    .map((entry) => path.join(inputPath, entry.name))
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b), "zh-Hans-CN"));
}

function normalizeCell(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function findColumn(headers, names) {
  for (const name of names) {
    const index = headers.indexOf(name);
    if (index !== -1) return index;
  }
  return -1;
}

function outputPathFor(inputPath, outputDir) {
  return path.join(outputDir, `${path.parse(inputPath).name}.srt`);
}

async function readWorkbookCues(workbookPath) {
  const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(workbookPath));
  const sheet = workbook.worksheets.getItem("Subtitles");
  const values = sheet.getUsedRange(true).values;
  const headers = values[0].map(normalizeCell);
  const indexCol = headers.indexOf("SRT序号");
  const startCol = headers.indexOf("开始");
  const endCol = headers.indexOf("结束");
  const sourceTextCol = headers.indexOf("字幕文本");
  const translationCol = findColumn(headers, TRANSLATION_HEADERS);

  const missing = [
    ["SRT序号", indexCol],
    ["开始", startCol],
    ["结束", endCol],
    ["字幕文本", sourceTextCol],
  ]
    .filter(([, index]) => index === -1)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`${workbookPath} is missing required column(s): ${missing.join(", ")}`);
  }

  const rows = values.slice(1);
  let translatedRows = 0;
  let fallbackRows = 0;
  const cues = rows.map((row, rowIndex) => {
    const translation = translationCol === -1 ? "" : normalizeCell(row[translationCol]);
    const sourceText = normalizeCell(row[sourceTextCol]);
    const text = translation.trim().length > 0 ? translation : sourceText;
    if (translation.trim().length > 0) translatedRows += 1;
    else fallbackRows += 1;

    return {
      index: normalizeCell(row[indexCol] || rowIndex + 1),
      start: normalizeCell(row[startCol]),
      end: normalizeCell(row[endCol]),
      settings: "",
      text,
    };
  });

  return {
    cues,
    translatedRows,
    fallbackRows,
    rows: rows.length,
  };
}

async function exportSrt(workbookPath, outputPath) {
  const result = await readWorkbookCues(workbookPath);
  const srt = serializeSrt(result.cues, { hadBom: true, newline: "\r\n" });

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, srt, "utf8");

  return {
    workbookPath,
    outputPath,
    ...result,
  };
}

async function main() {
  const [inputPath, outputDirArg] = process.argv.slice(2);
  if (!inputPath) {
    console.error(usage());
    process.exitCode = 1;
    return;
  }

  const outputDir = outputDirArg ?? DEFAULT_OUTPUT_DIR;
  const inputs = await listWorkbookInputs(inputPath);
  if (inputs.length === 0) {
    throw new Error(`No .xlsx files found in: ${inputPath}`);
  }

  for (const workbookPath of inputs) {
    const result = await exportSrt(workbookPath, outputPathFor(workbookPath, outputDir));
    console.log(
      `Exported ${result.rows} cues: ${result.outputPath} ` +
        `(${result.translatedRows} translated, ${result.fallbackRows} fallback)`,
    );
  }

  console.log(`Converted ${inputs.length} workbook(s).`);
}

await main();
