import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeWorkbook } from '../scripts/xlsx-writer.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const API_URL = (process.env.API_URL || 'http://127.0.0.1:5000').replace(/\/$/, '')
const VIRTUAL_USERS = Math.max(1, Number(process.env.LOAD_VUS || 100))
const DURATION_SECONDS = Math.max(5, Number(process.env.LOAD_DURATION_SEC || 60))
const THINK_TIME_MS = Math.max(10, Number(process.env.LOAD_THINK_MS || 220))
const REPORT_PATH = path.resolve(__dirname, 'reports/baseline-load-report.xlsx')

const parsed = new URL(API_URL)
const isHttps = parsed.protocol === 'https:'
const httpAgent = isHttps
  ? new https.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 20 })
  : new http.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 20 })

function requestOnce(endpointPath, method = 'GET', headers = {}, body = null) {
  return new Promise((resolve) => {
    const start = performance.now()
    const client = isHttps ? https : http
    const req = client.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname === '/' ? '' : parsed.pathname}${endpointPath}`,
        method,
        agent: httpAgent,
        headers,
        timeout: 10000,
      },
      (res) => {
        res.resume()
        res.on('end', () => {
          const latencyMs = Number((performance.now() - start).toFixed(2))
          resolve({
            endpoint: endpointPath,
            method,
            status: res.statusCode || 0,
            ok: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 400,
            latencyMs,
            timestampOffsetSec: 0,
          })
        })
      },
    )
    req.on('timeout', () => {
      req.destroy()
      resolve({ endpoint: endpointPath, method, status: 408, ok: false, latencyMs: Number((performance.now() - start).toFixed(2)), timestampOffsetSec: 0 })
    })
    req.on('error', () => {
      resolve({ endpoint: endpointPath, method, status: 0, ok: false, latencyMs: Number((performance.now() - start).toFixed(2)), timestampOffsetSec: 0 })
    })
    if (body) req.write(body)
    req.end()
  })
}

async function provisionLoadUser() {
  const email = `loadtest.${Date.now()}@gmail.com`
  const password = 'LoadUser@2026'
  const payload = JSON.stringify({ email, password, confirmPassword: password })

  const signupRes = await new Promise((resolve) => {
    const client = isHttps ? https : http
    const req = client.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: '/api/auth/signup',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
      },
      (res) => {
        let raw = ''
        res.on('data', (c) => (raw += c))
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw))
          } catch {
            resolve({})
          }
        })
      },
    )
    req.on('error', () => resolve({}))
    req.write(payload)
    req.end()
  })

  return signupRes.token || ''
}

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx]
}

async function main() {
  console.log(`Starting Baseline Load Test: ${VIRTUAL_USERS} Virtual Users for ${DURATION_SECONDS}s against ${API_URL}...`)
  const token = await provisionLoadUser()

  // Weighted baseline traffic mix matching real app usage
  const scenarios = [
    { path: '/api/interviews/domains', auth: true },
    { path: '/api/interviews/domains', auth: true },
    { path: '/api/question-bank/domains', auth: true },
    { path: '/api/question-bank/ai-engineering', auth: true },
    { path: '/api/interviews', auth: true },
    { path: '/api/reports', auth: true },
    { path: '/health', auth: false },
  ]

  const allMetrics = []
  const samples = []
  const startMs = performance.now()
  const endMs = startMs + DURATION_SECONDS * 1000

  async function virtualUserWorker(vuIndex) {
    let iter = 0
    while (performance.now() < endMs) {
      const target = scenarios[(vuIndex + iter) % scenarios.length]
      iter += 1
      const headers = target.auth && token ? { Authorization: `Bearer ${token}` } : {}
      const res = await requestOnce(target.path, 'GET', headers)
      const offsetSec = Number(((performance.now() - startMs) / 1000).toFixed(2))
      res.timestampOffsetSec = offsetSec
      allMetrics.push(res)

      if (samples.length < 350 && iter % 3 === 1) {
        samples.push({
          vu: `VU-${String(vuIndex + 1).padStart(3, '0')}`,
          endpoint: res.endpoint,
          method: res.method,
          status: res.status,
          result: res.ok ? 'PASS' : 'FAIL',
          latencyMs: res.latencyMs,
          offsetSec,
        })
      }

      if (performance.now() < endMs) {
        await new Promise((r) => setTimeout(r, THINK_TIME_MS))
      }
    }
  }

  await Promise.all(Array.from({ length: VIRTUAL_USERS }, (_, idx) => virtualUserWorker(idx)))
  httpAgent.destroy()

  const actualDurationSec = Number(((performance.now() - startMs) / 1000).toFixed(2))
  const totalRequests = allMetrics.length
  const passedRequests = allMetrics.filter((m) => m.ok).length
  const failedRequests = totalRequests - passedRequests
  const rps = Number((totalRequests / Math.max(0.1, actualDurationSec)).toFixed(2))
  const errorRate = totalRequests ? `${((failedRequests / totalRequests) * 100).toFixed(2)}%` : '0%'

  const sortedLatencies = allMetrics.map((m) => m.latencyMs).sort((a, b) => a - b)
  const avgMs = totalRequests
    ? Number((allMetrics.reduce((sum, m) => sum + m.latencyMs, 0) / totalRequests).toFixed(2))
    : 0
  const minMs = sortedLatencies[0] ?? 0
  const maxMs = sortedLatencies[sortedLatencies.length - 1] ?? 0
  const p50Ms = percentile(sortedLatencies, 50)
  const p95Ms = percentile(sortedLatencies, 95)
  const p99Ms = percentile(sortedLatencies, 99)

  // Endpoint breakdown
  const byEp = new Map()
  for (const m of allMetrics) {
    const arr = byEp.get(m.endpoint) || []
    arr.push(m)
    byEp.set(m.endpoint, arr)
  }

  const endpointRows = Array.from(byEp.entries()).map(([ep, list]) => {
    const lats = list.map((x) => x.latencyMs).sort((a, b) => a - b)
    const okCount = list.filter((x) => x.ok).length
    return {
      endpoint: ep,
      requests: list.length,
      passed: okCount,
      failed: list.length - okCount,
      rps: Number((list.length / Math.max(0.1, actualDurationSec)).toFixed(2)),
      minMs: lats[0] ?? 0,
      avgMs: Number((lats.reduce((s, v) => s + v, 0) / list.length).toFixed(2)),
      p95Ms: percentile(lats, 95),
      maxMs: lats[lats.length - 1] ?? 0,
      status: okCount / list.length >= 0.95 ? 'PASS' : 'FAIL',
    }
  })

  // 10-second bucket timeline
  const bucketCount = Math.max(1, Math.ceil(DURATION_SECONDS / 10))
  const bucketRows = []
  for (let b = 0; b < bucketCount; b++) {
    const lo = b * 10
    const hi = (b + 1) * 10
    const slice = allMetrics.filter((m) => m.timestampOffsetSec >= lo && m.timestampOffsetSec < hi)
    const lats = slice.map((s) => s.latencyMs).sort((a, b2) => a - b2)
    bucketRows.push({
      window: `${lo}s - ${hi}s`,
      requests: slice.length,
      rps: Number((slice.length / 10).toFixed(2)),
      passed: slice.filter((s) => s.ok).length,
      failed: slice.filter((s) => !s.ok).length,
      avgMs: slice.length ? Number((lats.reduce((s, v) => s + v, 0) / slice.length).toFixed(2)) : 0,
      maxMs: lats[lats.length - 1] ?? 0,
    })
  }

  const summaryRows = [
    { metric: 'Test Type', value: 'Baseline / Concurrent Load Test', notes: `${VIRTUAL_USERS} Virtual Users x ${DURATION_SECONDS}s` },
    { metric: 'Target API Base URL', value: API_URL, notes: 'Express 5 + Neon / PostgreSQL' },
    { metric: 'Concurrent Virtual Users', value: VIRTUAL_USERS, notes: 'Continuous concurrent async workers' },
    { metric: 'Planned / Actual Duration (s)', value: `${DURATION_SECONDS}s / ${actualDurationSec}s`, notes: `Think time: ${THINK_TIME_MS}ms` },
    { metric: 'Total Requests Sent', value: totalRequests, notes: `${passedRequests} succeeded / ${failedRequests} failed` },
    { metric: 'Throughput (Requests Per Second)', value: `${rps} req/sec`, notes: 'Average RPS across entire 1-minute window' },
    { metric: 'Average Response Time', value: `${avgMs} ms`, notes: 'Mean end-to-end HTTP response latency' },
    { metric: 'Fastest Response (Min)', value: `${minMs} ms`, notes: 'Minimum observed latency' },
    { metric: 'Median Response (P50)', value: `${p50Ms} ms`, notes: '50th percentile latency' },
    { metric: '95th Percentile (P95)', value: `${p95Ms} ms`, notes: '95% of requests completed faster' },
    { metric: '99th Percentile (P99)', value: `${p99Ms} ms`, notes: '99% of requests completed faster' },
    { metric: 'Slowest Response (Max)', value: `${maxMs} ms`, notes: 'Peak latency under 100 VUs' },
    { metric: 'Error Rate', value: errorRate, notes: failedRequests === 0 ? 'Zero errors' : `${failedRequests} non-2xx/3xx` },
  ]

  writeWorkbook(REPORT_PATH, [
    {
      name: 'Summary',
      title: `VocaVision AI - Baseline Load Test Summary (${VIRTUAL_USERS} VUs / ${DURATION_SECONDS}s)`,
      boldFirstCol: true,
      columns: [
        { header: 'Performance Metric', key: 'metric', width: 34 },
        { header: 'Measured Value', key: 'value', width: 28 },
        { header: 'Interpretation / Notes', key: 'notes', width: 46 },
      ],
      rows: summaryRows,
    },
    {
      name: 'Endpoint Breakdown',
      title: `Per-Endpoint Load Performance (${totalRequests} Requests)`,
      columns: [
        { header: 'Endpoint', key: 'endpoint', width: 34 },
        { header: 'Requests', key: 'requests', width: 12 },
        { header: 'Passed', key: 'passed', width: 12 },
        { header: 'Failed', key: 'failed', width: 12 },
        { header: 'RPS (req/s)', key: 'rps', width: 14 },
        { header: 'Min (ms)', key: 'minMs', width: 12 },
        { header: 'Avg (ms)', key: 'avgMs', width: 12 },
        { header: 'P95 (ms)', key: 'p95Ms', width: 12 },
        { header: 'Max (ms)', key: 'maxMs', width: 12 },
        { header: 'Status', key: 'status', width: 12, statusStyled: true },
      ],
      rows: endpointRows,
    },
    {
      name: '10s Time Windows',
      title: '10-Second Throughput & Latency Progression',
      columns: [
        { header: 'Time Window', key: 'window', width: 16 },
        { header: 'Requests', key: 'requests', width: 12 },
        { header: 'RPS (req/s)', key: 'rps', width: 14 },
        { header: 'Passed', key: 'passed', width: 12 },
        { header: 'Failed', key: 'failed', width: 12 },
        { header: 'Avg (ms)', key: 'avgMs', width: 12 },
        { header: 'Max (ms)', key: 'maxMs', width: 12 },
      ],
      rows: bucketRows,
    },
    {
      name: 'Sample Requests',
      title: `Sample Virtual User Requests (${samples.length} Samples Captured)`,
      columns: [
        { header: 'Virtual User', key: 'vu', width: 14 },
        { header: 'Endpoint', key: 'endpoint', width: 34 },
        { header: 'Method', key: 'method', width: 10 },
        { header: 'HTTP Status', key: 'status', width: 14 },
        { header: 'Result', key: 'result', width: 12, statusStyled: true },
        { header: 'Latency (ms)', key: 'latencyMs', width: 14 },
        { header: 'Elapsed (s)', key: 'offsetSec', width: 12 },
      ],
      rows: samples,
    },
  ])

  console.log(`LOAD_TEST_COMPLETE: VUs=${VIRTUAL_USERS} duration=${actualDurationSec}s totalRequests=${totalRequests} rps=${rps} avgMs=${avgMs} minMs=${minMs} maxMs=${maxMs} errorRate=${errorRate}`)
  console.log(`LOAD_EXCEL_REPORT: ${REPORT_PATH}`)

  if (passedRequests === 0 || failedRequests / Math.max(1, totalRequests) > 0.1) {
    process.exitCode = 1
  }
}

main().catch((err) => {
  console.error('Baseline load test error:', err)
  process.exit(1)
})
