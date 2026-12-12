import fs from 'node:fs'
import path from 'node:path'
import { emitQaReports } from './qa-report-helper.mjs'

const [inputJsonPath, excelPath, jsonOutPath, htmlOutPath] = process.argv.slice(2)
if (!inputJsonPath || !excelPath || !jsonOutPath || !htmlOutPath) {
  console.error('Usage: node json-to-xlsx.mjs <input.json> <out.xlsx> <out.json> <out.html>')
  process.exit(1)
}

const payload = JSON.parse(fs.readFileSync(path.resolve(inputJsonPath), 'utf8'))
const summary = emitQaReports({
  suiteTitle: payload.suiteTitle,
  toolName: payload.toolName,
  targetUrl: payload.targetUrl,
  durationSec: payload.durationSec,
  excelPath: path.resolve(excelPath),
  jsonPath: path.resolve(jsonOutPath),
  htmlPath: path.resolve(htmlOutPath),
  cases: payload.cases,
})

console.log(`BRIDGE_COMPLETE: total=${summary.totalCases} pass=${summary.passed} fail=${summary.failed} blocked=${summary.blocked}`)
