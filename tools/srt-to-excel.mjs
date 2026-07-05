#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

import { parseSrt } from "./srt_excel_core.mjs";

const HEADERS = ["ID", "SRT序号", "开始", "结束", "时长秒", "字幕文本", "译文/校对"];
const DEFAULT_OUTPUT_DIR = "outputs/srt-localization";

function usage() {
  const command = path.basename(fileURLToPath(import.meta.url));
  return [
    `Usage: node tools/${command} <input.srt|input-directory> [output-directory]`,
    "",
    `Directory input converts every .srt file into ${DEFAULT_OUTPUT_DIR}/<name>.xlsx by default.`,
  ].join("\n");
}

function parseSrtTimestamp(value) {
  const match = value.match(/^(\d+):(\d{2}):(\d{2}),(\d{3})$/);
  if (!match) return null;
  const [, hours, minutes, seconds, millis] = match;
  return (
    Number(hours) * 3600 +
    Number(minutes) * 60 +
    Number(seconds) +
    Number(millis) / 1000
  );
}

function durationSeconds(start, end) {
  const startSeconds = parseSrtTimestamp(start);
  const endSeconds = parseSrtTimestamp(end);
  if (startSeconds === null || endSeconds === null) return null;
  return Math.max(0, Number((endSeconds - startSeconds).toFixed(3)));
}

async function listSrtInputs(inputPath) {
  const stat = await fs.stat(inputPath);
  if (stat.isFile()) {
    if (!inputPath.toLowerCase().endsWith(".srt")) {
      throw new Error(`Input file is not an .srt file: ${inputPath}`);
    }
    return [inputPath];
  }

  if (!stat.isDirectory()) {
    throw new Error(`Input is neither a file nor a directory: ${inputPath}`);
  }

  const entries = await fs.readdir(inputPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".srt"))
    .map((entry) => path.join(inputPath, entry.name))
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b), "zh-Hans-CN"));
}

function outputPathFor(inputPath, outputDir) {
  return path.join(outputDir, `${path.parse(inputPath).name}.xlsx`);
}

function buildRows(cues) {
  return cues.map((cue) => [
    cue.id,
    cue.index,
    cue.start,
    cue.end,
    durationSeconds(cue.start, cue.end),
    cue.text,
    "",
  ]);
}

async function exportSrtWorkbook(inputPath, outputPath) {
  const source = await fs.readFile(inputPath, "utf8");
  const srt = parseSrt(source);
  const workbook = Workbook.create();
  const sheet = workbook.worksheets.add("Subtitles");
  const rows = buildRows(srt.cues);
  const tableRows = [HEADERS, ...rows];
  const lastRow = tableRows.length;

  sheet.showGridLines = false;
  sheet.getRangeByIndexes(0, 0, lastRow, HEADERS.length).values = tableRows;

  sheet.getRange("A1:G1").format = {
    fill: "#1F4E79",
    font: { bold: true, color: "#FFFFFF" },
    horizontalAlignment: "center",
  };
  sheet.getRange(`A1:G${lastRow}`).format.borders = {
    preset: "all",
    style: "thin",
    color: "#D9E2F3",
  };
  sheet.getRange(`A2:E${lastRow}`).format = {
    font: { color: "#404040" },
    horizontalAlignment: "center",
    verticalAlignment: "top",
  };
  sheet.getRange(`F2:G${lastRow}`).format = {
    wrapText: true,
    verticalAlignment: "top",
  };
  sheet.getRange(`G2:G${lastRow}`).format.fill = "#FFF2CC";
  sheet.getRange(`E2:E${lastRow}`).format.numberFormat = "0.000";

  sheet.getRange(`A1:A${lastRow}`).format.columnWidth = 10;
  sheet.getRange(`B1:B${lastRow}`).format.columnWidth = 10;
  sheet.getRange(`C1:D${lastRow}`).format.columnWidth = 16;
  sheet.getRange(`E1:E${lastRow}`).format.columnWidth = 10;
  sheet.getRange(`F1:F${lastRow}`).format.columnWidth = 52;
  sheet.getRange(`G1:G${lastRow}`).format.columnWidth = 52;
  sheet.getRange(`A2:G${lastRow}`).format.rowHeight = 42;
  sheet.freezePanes.freezeRows(1);
  sheet.tables.add(`A1:G${lastRow}`, true, "SrtTranslationTable");

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const output = await SpreadsheetFile.exportXlsx(workbook);
  await output.save(outputPath);
  await fs.rm(`${outputPath}.inspect.ndjson`, { force: true });

  return {
    inputPath,
    outputPath,
    cues: rows.length,
    hadBom: srt.hadBom,
    newline: srt.newline,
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
  const inputs = await listSrtInputs(inputPath);
  if (inputs.length === 0) {
    throw new Error(`No .srt files found in: ${inputPath}`);
  }

  const results = [];
  for (const srtPath of inputs) {
    const result = await exportSrtWorkbook(srtPath, outputPathFor(srtPath, outputDir));
    results.push(result);
    console.log(`Exported ${result.cues} cues: ${result.outputPath}`);
  }

  console.log(`Converted ${results.length} SRT file(s).`);
}

await main();
