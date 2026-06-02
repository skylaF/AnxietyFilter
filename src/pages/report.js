import { loadHistory } from '../engine/storage.js'
import { navigateTo } from '../navigation.js'

let abortController = null

export function renderReport(container) {
  container.innerHTML = `
    <div class="page">
      <div class="page-header">
        <button class="back-btn" data-action="back">← 返回</button>
        <h2 class="page-title">焦虑报告</h2>
      </div>
      <div id="report-content"></div>
    </div>
  `

  abortController = new AbortController()
  const signal = abortController.signal

  const reportContent = container.querySelector('#report-content')

  function renderAll() {
    const history = loadHistory()
    renderReportContent(reportContent, history)
  }

  container.addEventListener('click', (e) => {
    const action = e.target.dataset.action
    if (!action) return

    switch (action) {
      case 'back':
        navigateTo('home')
        break
    }
  }, { signal })

  renderAll()
}

export function cleanupReport() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
}

function computeStats(history) {
  const total = history.length
  let pass = 0
  let intercepted = 0
  let overridden = 0
  const dimensionHits = {}
  const overriddenRecords = []

  for (const record of history) {
    const result = record.result || {}
    if (result.intercepted) {
      intercepted++
      if (result.overridden) {
        overridden++
        overriddenRecords.push(record)
      }
      if (result.matches) {
        const seen = new Set()
        for (const match of result.matches) {
          const key = match.dimensionId || match.dimensionName
          if (!seen.has(key)) {
            seen.add(key)
            if (!dimensionHits[key]) {
              dimensionHits[key] = {
                name: match.dimensionName,
                count: 0,
              }
            }
            dimensionHits[key].count++
          }
        }
      }
    } else {
      pass++
    }
  }

  const interceptedPercent = total > 0 ? Math.round((intercepted / total) * 100) : 0

  return {
    total,
    pass,
    intercepted,
    overridden,
    interceptedPercent,
    dimensionHits: Object.values(dimensionHits),
    overriddenRecords,
    totalIntercepted: intercepted,
  }
}

function renderReportContent(container, history) {
  if (history.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">📊</div>
        <p>还没有足够的记录来生成报告</p>
      </div>
    `
    return
  }

  const stats = computeStats(history)

  container.innerHTML = `
    <div class="report-grid">
      <div class="report-card">
        <div class="report-number">${stats.total}</div>
        <div class="report-label">总记录数</div>
      </div>
      <div class="report-card">
        <div class="report-number">${stats.intercepted}</div>
        <div class="report-label">拦截次数 (${stats.interceptedPercent}%)</div>
      </div>
      <div class="report-card">
        <div class="report-number">${stats.overridden}</div>
        <div class="report-label">放行次数</div>
      </div>
      <div class="report-card">
        <div class="report-number">${stats.pass}</div>
        <div class="report-label">通过次数</div>
      </div>
    </div>
    ${renderDimensionDistribution(stats.dimensionHits)}
    ${renderOverriddenList(stats.overriddenRecords)}
  `
}

function renderDimensionDistribution(dimensionHits) {
  if (dimensionHits.length === 0) return ''

  const maxCount = Math.max(...dimensionHits.map(d => d.count), 1)

  return `
    <div class="report-card full">
      <h3 class="report-section-title">维度命中分布</h3>
      <div class="dimension-distribution">
        ${dimensionHits.map(d => {
          const percent = Math.round((d.count / maxCount) * 100)
          return `
            <div class="dist-item">
              <div class="dist-label">${escapeHtml(d.name)}</div>
              <div class="dist-bar">
                <div class="dist-fill" style="width:${percent}%"></div>
              </div>
              <div class="dist-count">${d.count}</div>
            </div>
          `
        }).join('')}
      </div>
    </div>
  `
}

function renderOverriddenList(records) {
  if (records.length === 0) return ''

  const sorted = [...records].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

  return `
    <div class="report-card full">
      <h3 class="report-section-title">被放行的焦虑（标记为真实焦虑）</h3>
      <div class="history-list">
        ${sorted.map(r => `
          <div class="history-item">
            <div class="history-content">${escapeHtml(r.input)}</div>
            <div class="history-meta">
              <span>${new Date(r.timestamp).toLocaleString()}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `
}

function escapeHtml(str) {
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}