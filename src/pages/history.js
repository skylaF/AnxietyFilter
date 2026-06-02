import { loadHistory, clearHistory } from '../engine/storage.js'
import { navigateTo } from '../navigation.js'

let abortController = null

export function renderHistory(container) {
  container.innerHTML = `
    <div class="page">
      <div class="page-header">
        <button class="back-btn" data-action="back">← 返回</button>
        <h2 class="page-title">焦虑历史</h2>
      </div>
      <div id="history-content"></div>
    </div>
  `

  abortController = new AbortController()
  const signal = abortController.signal

  const historyContent = container.querySelector('#history-content')

  function renderAll() {
    const history = loadHistory()
    renderHistoryList(historyContent, history)
  }

  container.addEventListener('click', (e) => {
    const action = e.target.dataset.action
    if (!action) return

    switch (action) {
      case 'back':
        navigateTo('home')
        break

      case 'clear-history':
        clearHistory()
        renderAll()
        break
    }
  }, { signal })

  renderAll()
}

export function cleanupHistory() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
}

function renderHistoryList(container, history) {
  if (history.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">📝</div>
        <p>还没有记录过焦虑</p>
      </div>
    `
    return
  }

  const sorted = [...history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

  container.innerHTML = `
    <button class="danger-btn" data-action="clear-history" style="margin-bottom:16px;">清空所有历史</button>
    <div class="history-list">
      ${sorted.map(item => renderHistoryItem(item)).join('')}
    </div>
  `
}

function renderHistoryItem(item) {
  const { input, timestamp, result } = item
  const intercepted = result && result.intercepted
  const overridden = result && result.overridden

  let statusClass, statusText
  if (!intercepted) {
    statusClass = 'pass'
    statusText = '通过'
  } else if (overridden) {
    statusClass = 'overridden'
    statusText = '已放行'
  } else {
    statusClass = 'intercepted'
    statusText = '被拦截'
  }

  const matchesHtml = (result && result.matches && intercepted && !overridden)
    ? `<div class="history-matches">
        ${result.matches.filter(m => m.intercept).map(m => `
          <span class="history-match-tag">${escapeHtml(m.dimensionName)} · ${escapeHtml(m.valueName)}</span>
        `).join('')}
      </div>`
    : ''

  return `
    <div class="history-item">
      <div class="history-content">${escapeHtml(input)}</div>
      <div class="history-meta">
        <span>${new Date(timestamp).toLocaleString()}</span>
        <span class="history-status ${statusClass}">${statusText}</span>
      </div>
      ${matchesHtml}
    </div>
  `
}

function escapeHtml(str) {
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}