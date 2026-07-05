# shortdrama-subtitle-localizer

Utilities for short-drama subtitle localization workflows.

## What it does

- Convert ASS subtitle files to Excel for translation.
- Convert translated Excel files back to ASS while preserving non-text fields.
- Convert SRT subtitle files to Excel for translation or MTPE.
- Convert completed Excel files back to SRT.

## Commands

```bash
npm run ass:to-excel -- input.ass output.xlsx
npm run ass:from-excel -- original.ass translations.xlsx output.ass
npm run srt:to-excel -- input.srt output-directory
npm run srt:from-excel -- input.xlsx output-directory
```

Directory input is supported by the SRT commands.

## Test

```bash
npm test
```
