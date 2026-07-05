#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

import { parseAss } from "./ass_excel_core.mjs";

const HEADERS = ["ID", "ASS行号", "开始", "结束", "样式", "特效", "中文字幕", "法语译文"];

function usage() {
  const command = path.basename(fileURLToPath(import.meta.url));
  return [
    `Usage: node tools/${command} <input.ass> [output.xlsx]`,
    "",
    "The generated workbook has one editable translation column: 法语译文.",
  ].join("\n");
}

function resolveOutputPath(inputPath, outputPath) {
  if (outputPath) return outputPath;

  const parsed = path.parse(inputPath);
  return path.join(parsed.dir, `${parsed.name}.xlsx`);
}

async function main() {
  const [inputPath, outputPathArg] = process.argv.slice(2);
  if (!inputPath) {
    console.error(usage());
    process.exitCode = 1;
    return;
  }

  const outputPath = resolveOutputPath(inputPath, outputPathArg);
  const source = await fs.readFile(inputPath, "utf8");
  const ass = parseAss(source);
  const workbook = Workbook.create();
  const sheet = workbook.worksheets.add("Subtitles");
  const rows = ass.dialogues.map((dialogue) => [
    dialogue.id,
    dialogue.assLineNumber,
    dialogue.start,
    dialogue.end,
    dialogue.style,
    dialogue.effect,
    dialogue.text,
    "",
  ]);
  const tableRows = [HEADERS, ...rows];
  const lastRow = tableRows.length;

  sheet.showGridLines = false;
  sheet.getRangeByIndexes(0, 0, lastRow, HEADERS.length).values = tableRows;

  sheet.getRange("A1:H1").format = {
    fill: "#1F4E79",
    font: { bold: true, color: "#FFFFFF" },
    horizontalAlignment: "center",
  };
  sheet.getRange(`A1:H${lastRow}`).format.borders = {
    preset: "all",
    style: "thin",
    color: "#D9E2F3",
  };
  sheet.getRange(`A2:F${lastRow}`).format = {
    font: { color: "#404040" },
    verticalAlignment: "top",
  };
  sheet.getRange(`G2:H${lastRow}`).format = {
    wrapText: true,
    verticalAlignment: "top",
  };
  sheet.getRange(`H2:H${lastRow}`).format.fill = "#FFF2CC";
  sheet.getRange(`A2:B${lastRow}`).format.horizontalAlignment = "center";
  sheet.getRange(`C2:D${lastRow}`).format.horizontalAlignment = "center";

  sheet.getRange(`A1:A${lastRow}`).format.columnWidth = 10;
  sheet.getRange(`B1:B${lastRow}`).format.columnWidth = 10;
  sheet.getRange(`C1:D${lastRow}`).format.columnWidth = 13;
  sheet.getRange(`E1:F${lastRow}`).format.columnWidth = 12;
  sheet.getRange(`G1:G${lastRow}`).format.columnWidth = 44;
  sheet.getRange(`H1:H${lastRow}`).format.columnWidth = 52;
  sheet.getRange(`A2:H${lastRow}`).format.rowHeight = 32;
  sheet.freezePanes.freezeRows(1);
  sheet.tables.add(`A1:H${lastRow}`, true, "SubtitleTranslationTable");

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const output = await SpreadsheetFile.exportXlsx(workbook);
  await output.save(outputPath);

  console.log(`Exported ${rows.length} subtitle rows to ${outputPath}`);
}

await main();
