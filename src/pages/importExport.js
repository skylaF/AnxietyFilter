import { loadRules, saveRules, loadHistory, saveHistory, loadMisreports } from '../engine/storage.js'
import { navigateTo } from '../navigation.js'
import { defaultRules } from '../engine/defaultRules.js'

let abortController = null

export function renderImportExport(container) {
  container.innerHTML = `
    <div class="page">
      <div class="page-header">
        <button class="back-btn" data-action="back">← 返回</button>
        <h2 class="page-title">导入导出</h2>
      </div>

      <div class="io-section">
        <h3>导出规则</h3>
        <div class="io-checkbox-group" id="export-checkboxes"></div>
        <button class="io-btn" data-action="export-rules">导出选中规则</button>
      </div>

      <div class="io-section">
        <h3>导出历史</h3>
        <p>将全部焦虑历史记录导出为 JSON 文件，便于备份或迁移数据。</p>
        <button class="io-btn" data-action="export-history">导出全部历史</button>
      </div>

      <div class="io-section">
        <h3>导出误报报告</h3>
        <p>将误报记录导出为 JSON 文件，你可以提供给开发者以帮助改进过滤效果。</p>
        <button class="io-btn" data-action="export-misreports">导出误报报告</button>
      </div>

      <div class="io-section">
        <h3>导入规则</h3>
        <p>从 JSON 文件导入规则。如果导入的维度名称已存在，将提供选项供你选择处理方式。</p>
        <input type="file" class="io-file-input" id="import-file-input" accept=".json">
        <button class="io-btn secondary" data-action="import-rules">选择文件导入</button>
      </div>
    </div>
  `

  abortController = new AbortController()
  const signal = abortController.signal

  const rules = loadRules()
  renderCheckboxList(container.querySelector('#export-checkboxes'), rules)

  container.addEventListener('click', (e) => {
    const action = e.target.dataset.action
    if (!action) return

    switch (action) {
      case 'back':
        navigateTo('home')
        break

      case 'export-rules':
        handleExportRules(container)
        break

      case 'export-history':
        handleExportHistory()
        break

      case 'export-misreports':
        handleExportMisreports()
        break

      case 'import-rules':
        container.querySelector('#import-file-input').click()
        break
    }
  }, { signal })

  container.querySelector('#import-file-input').addEventListener('change', (e) => {
    const file = e.target.files[0]
    if (!file) return
    handleImportRules(file, container)
  }, { signal })
}

export function cleanupImportExport() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
}

function renderCheckboxList(container, rules) {
  container.innerHTML = rules.dimensions.map(dim => `
    <label class="io-checkbox">
      <input type="checkbox" value="${escapeHtml(dim.id)}" checked>
      ${escapeHtml(dim.name)}
    </label>
  `).join('')
}

function handleExportRules(container) {
  const rules = loadRules()
  const checkedBoxes = container.querySelectorAll('#export-checkboxes input[type="checkbox"]:checked')
  const selectedIds = new Set(Array.from(checkedBoxes).map(cb => cb.value))
  const selectedDims = rules.dimensions.filter(dim => selectedIds.has(dim.id))

  if (selectedDims.length === 0) return

  const exportData = { dimensions: selectedDims }
  downloadJson(exportData, 'anxiety_filter_rules_export.json')
}

function handleExportHistory() {
  const history = loadHistory()
  if (history.length === 0) return
  downloadJson(history, 'anxiety_filter_history_export.json')
}

function handleExportMisreports() {
  const misreports = loadMisreports()
  if (misreports.length === 0) {
    alert('暂无误报记录')
    return
  }
  const exportData = {
    exportedAt: new Date().toISOString(),
    appVersion: '1.0.0',
    totalMisreports: misreports.length,
    misreports,
  }
  downloadJson(exportData, 'anxiety_filter_misreports.json')
}

function handleImportRules(file, container) {
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result)
      if (!data.dimensions || !Array.isArray(data.dimensions)) {
        alert('无效的规则文件：缺少 dimensions 数组')
        return
      }
      processImport(data.dimensions)
    } catch (err) {
      alert('无效的 JSON 文件：' + err.message)
    }
  }
  reader.readAsText(file)
  container.querySelector('#import-file-input').value = ''
}

function processImport(importedDims) {
  const rules = loadRules()
  const existingNames = new Map(rules.dimensions.map((dim, idx) => [dim.name, idx]))

  const toAdd = []
  const conflictQueue = importedDims.filter(dim => existingNames.has(dim.name))
  const noConflict = importedDims.filter(dim => !existingNames.has(dim.name))

  for (const dim of noConflict) {
    toAdd.push(dim)
  }

  if (conflictQueue.length === 0) {
    applyImport(rules, toAdd)
    return
  }

  let currentIndex = 0
  function processNextConflict() {
    if (currentIndex >= conflictQueue.length) {
      applyImport(rules, toAdd)
      return
    }

    const dim = conflictQueue[currentIndex]
    showImportConflictModal(dim, (action) => {
      switch (action) {
        case 'keep':
          break
        case 'overwrite': {
          const idx = existingNames.get(dim.name)
          rules.dimensions[idx] = JSON.parse(JSON.stringify(dim))
          break
        }
        case 'duplicate': {
          const newDim = JSON.parse(JSON.stringify(dim))
          newDim.id = dim.id + '_imported_' + Date.now()
          newDim.name = dim.name + '（导入）'
          toAdd.push(newDim)
          break
        }
      }
      currentIndex++
      processNextConflict()
    })
  }

  processNextConflict()
}

function applyImport(rules, dimsToAdd) {
  for (const dim of dimsToAdd) {
    rules.dimensions.push(dim)
  }
  saveRules(rules)
  alert('规则导入成功！')
}

function showImportConflictModal(dim, onChoice) {
  const overlay = document.createElement('div')
  overlay.className = 'modal-overlay'
  overlay.innerHTML = `
    <div class="modal">
      <h3>维度冲突</h3>
      <p>维度"${escapeHtml(dim.name)}"已存在，请选择处理方式：</p>
      <div class="modal-actions" style="flex-wrap:wrap;justify-content:stretch;">
        <button class="modal-btn secondary" data-import-action="keep" style="flex:1;">保留现有</button>
        <button class="modal-btn primary" data-import-action="overwrite" style="flex:1;">覆盖为导入内容</button>
        <button class="modal-btn secondary" data-import-action="duplicate" style="flex:1;margin-top:0;">合并为两个维度</button>
      </div>
    </div>
  `
  document.body.appendChild(overlay)

  overlay.querySelectorAll('[data-import-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      overlay.remove()
      onChoice(btn.dataset.importAction)
    })
  })

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove()
  })
}

function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function escapeHtml(str) {
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}