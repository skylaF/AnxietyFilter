import { loadRules, saveRules, resetToDefaultRules } from '../engine/storage.js'
import { navigateTo } from '../navigation.js'

let abortController = null

export function renderRules(container) {
  container.innerHTML = `
    <div class="page">
      <div class="page-header">
        <button class="back-btn" data-action="back">← 返回</button>
        <h2 class="page-title">规则管理</h2>
      </div>
      <div id="rules-content"></div>
      <div class="settings-section">
        <h3>危险操作</h3>
        <p>将所有规则重置为默认值，此操作不可撤销。</p>
        <button class="danger-btn" data-action="reset">重置为默认规则</button>
      </div>
    </div>
  `

  abortController = new AbortController()
  const signal = abortController.signal

  const rulesContent = container.querySelector('#rules-content')

  let rules = loadRules()

  function renderAll() {
    rules = loadRules()
    renderDimensions(rulesContent, rules)
  }

  container.addEventListener('click', (e) => {
    const action = e.target.dataset.action
    if (!action) return

    switch (action) {
      case 'back':
        navigateTo('home')
        break

      case 'reset':
        showConfirmModal(
          '重置规则',
          '确定要将所有规则重置为默认值吗？此操作不可撤销。',
          () => {
            resetToDefaultRules()
            renderAll()
          }
        )
        break

      case 'toggle-dim': {
        if (e.target.closest('.icon-btn')) return
        const dimCard = e.target.closest('.dimension-card')
        if (!dimCard) return
        const body = dimCard.querySelector('.dimension-body')
        body.style.display = body.style.display === 'none' ? 'block' : 'none'
        break
      }

      case 'edit-dim': {
        const dimCard = e.target.closest('.dimension-card')
        if (!dimCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        showEditDimensionModal(rules, dimIndex, () => {
          saveRules(rules)
          renderAll()
        })
        break
      }

      case 'delete-dim': {
        const dimCard = e.target.closest('.dimension-card')
        if (!dimCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        showConfirmModal('删除维度', `确定要删除维度"${rules.dimensions[dimIndex].name}"吗？`, () => {
          rules.dimensions.splice(dimIndex, 1)
          saveRules(rules)
          renderAll()
        })
        break
      }

      case 'edit-val': {
        const dimCard = e.target.closest('.dimension-card')
        const valCard = e.target.closest('.value-card')
        if (!dimCard || !valCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        const valIndex = parseInt(valCard.dataset.valIndex)
        showEditValueModal(rules, dimIndex, valIndex, () => {
          saveRules(rules)
          renderAll()
        })
        break
      }

      case 'delete-val': {
        const dimCard = e.target.closest('.dimension-card')
        const valCard = e.target.closest('.value-card')
        if (!dimCard || !valCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        const valIndex = parseInt(valCard.dataset.valIndex)
        const valName = rules.dimensions[dimIndex].values[valIndex].name
        showConfirmModal('删除值', `确定要删除值"${valName}"吗？`, () => {
          rules.dimensions[dimIndex].values.splice(valIndex, 1)
          saveRules(rules)
          renderAll()
        })
        break
      }

      case 'add-pattern': {
        const dimCard = e.target.closest('.dimension-card')
        const valCard = e.target.closest('.value-card')
        if (!dimCard || !valCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        const valIndex = parseInt(valCard.dataset.valIndex)
        const pattern = prompt('输入新模式（支持正则表达式）：')
        if (pattern && pattern.trim()) {
          rules.dimensions[dimIndex].values[valIndex].patterns.push(pattern.trim())
          saveRules(rules)
          renderAll()
        }
        break
      }

      case 'remove-pattern': {
        const dimCard = e.target.closest('.dimension-card')
        const valCard = e.target.closest('.value-card')
        if (!dimCard || !valCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        const valIndex = parseInt(valCard.dataset.valIndex)
        const pIdx = parseInt(e.target.dataset.patternIndex)
        rules.dimensions[dimIndex].values[valIndex].patterns.splice(pIdx, 1)
        saveRules(rules)
        renderAll()
        break
      }

      case 'add-value': {
        const dimCard = e.target.closest('.dimension-card')
        if (!dimCard) return
        const dimIndex = parseInt(dimCard.dataset.dimIndex)
        showAddValueModal(rules, dimIndex, () => {
          saveRules(rules)
          renderAll()
        })
        break
      }

      case 'add-dim':
        showAddDimensionModal(rules, () => {
          saveRules(rules)
          renderAll()
        })
        break
    }
  }, { signal })

  renderAll()
}

export function cleanupRules() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
}

function renderDimensions(container, rules) {
  container.innerHTML = rules.dimensions.map((dim, dimIdx) => `
    <div class="dimension-card" data-dim-index="${dimIdx}">
      <div class="dimension-header" data-action="toggle-dim">
        <div>
          <div class="dimension-name">${escapeHtml(dim.name)}</div>
          <div class="dimension-desc">${escapeHtml(dim.description || '')}</div>
        </div>
        <div class="dimension-actions">
          <button class="icon-btn" data-action="edit-dim" title="编辑维度">✏</button>
          <button class="icon-btn danger" data-action="delete-dim" title="删除维度">✕</button>
        </div>
      </div>
      <div class="dimension-body" style="display:none;">
        ${dim.values.map((val, valIdx) => `
          <div class="value-card" data-val-index="${valIdx}">
            <div class="value-header">
              <div>
                <span class="value-name">${escapeHtml(val.name)}</span>
                ${val.severity !== undefined
                  ? `<span class="severity-badge severity-${val.severity}">${['仅标记','轻度','中度','重度'][val.severity] || '轻度'}</span>`
                  : (val.intercept
                      ? '<span class="intercept-badge">拦截</span>'
                      : '<span class="intercept-badge" style="background:var(--pass-light);color:var(--pass);">放行</span>')}
              </div>
              <div class="dimension-actions">
                <button class="icon-btn" data-action="edit-val" title="编辑值">✏</button>
                <button class="icon-btn danger" data-action="delete-val" title="删除值">✕</button>
              </div>
            </div>
            ${val.messages?.mild ? `<div class="value-message">轻度: ${escapeHtml(val.messages.mild)}</div>` : (val.message ? `<div class="value-message">${escapeHtml(val.message)}</div>` : '')}
            ${val.messages?.moderate ? `<div class="value-message">中度: ${escapeHtml(val.messages.moderate)}</div>` : ''}
            ${val.messages?.severe ? `<div class="value-message">重度: ${escapeHtml(val.messages.severe)}</div>` : ''}
            <div class="patterns-list">
              ${val.patterns.map((p, pIdx) => `
                <span class="pattern-tag">
                  ${escapeHtml(p)}
                  <span class="remove" data-action="remove-pattern" data-pattern-index="${pIdx}">×</span>
                </span>
              `).join('')}
            </div>
            <button class="add-btn" data-action="add-pattern">+ 添加模式</button>
          </div>
        `).join('')}
        <button class="add-btn" data-action="add-value">+ 添加值</button>
      </div>
    </div>
  `).join('') + `
    <button class="dimension-add-btn" data-action="add-dim">+ 添加维度</button>
  `
}

function escapeHtml(str) {
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}

function showModal(html) {
  const overlay = document.createElement('div')
  overlay.className = 'modal-overlay'
  overlay.innerHTML = `<div class="modal">${html}</div>`
  document.body.appendChild(overlay)

  const close = () => overlay.remove()
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close()
  })

  const modal = overlay.querySelector('.modal')
  modal.querySelectorAll('[data-action="cancel"]').forEach(btn => {
    btn.addEventListener('click', close)
  })

  return { overlay, close }
}

function showConfirmModal(title, message, onConfirm) {
  const { overlay, close } = showModal(`
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(message)}</p>
    <div class="modal-actions">
      <button class="modal-btn secondary" data-action="cancel">取消</button>
      <button class="modal-btn primary">确认</button>
    </div>
  `)

  overlay.querySelector('.modal-btn.primary').addEventListener('click', () => {
    close()
    onConfirm()
  })
}

function showEditDimensionModal(rules, dimIndex, onSave) {
  const dim = rules.dimensions[dimIndex]
  const { overlay, close } = showModal(`
    <h3>编辑维度</h3>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
      <input class="form-input" id="modal-dim-name" value="${escapeHtml(dim.name)}" placeholder="维度名称">
      <input class="form-input" id="modal-dim-desc" value="${escapeHtml(dim.description || '')}" placeholder="维度描述（可选）">
    </div>
    <div class="modal-actions">
      <button class="modal-btn secondary" data-action="cancel">取消</button>
      <button class="modal-btn primary">保存</button>
    </div>
  `)

  overlay.querySelector('.modal-btn.primary').addEventListener('click', () => {
    const nameInput = overlay.querySelector('#modal-dim-name')
    const descInput = overlay.querySelector('#modal-dim-desc')
    const name = nameInput.value.trim()
    if (!name) {
      nameInput.focus()
      return
    }
    dim.name = name
    dim.description = descInput.value.trim()
    close()
    onSave()
  })
}

function showAddDimensionModal(rules, onSave) {
  const { overlay, close } = showModal(`
    <h3>添加维度</h3>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
      <input class="form-input" id="modal-dim-name" placeholder="维度名称">
      <input class="form-input" id="modal-dim-desc" placeholder="维度描述（可选）">
    </div>
    <div class="modal-actions">
      <button class="modal-btn secondary" data-action="cancel">取消</button>
      <button class="modal-btn primary">添加</button>
    </div>
  `)

  overlay.querySelector('.modal-btn.primary').addEventListener('click', () => {
    const nameInput = overlay.querySelector('#modal-dim-name')
    const descInput = overlay.querySelector('#modal-dim-desc')
    const name = nameInput.value.trim()
    if (!name) {
      nameInput.focus()
      return
    }
    rules.dimensions.push({
      id: 'dim_' + Date.now(),
      name,
      description: descInput.value.trim(),
      values: [],
    })
    close()
    onSave()
  })
}

function showAddValueModal(rules, dimIndex, onSave) {
  const { overlay, close } = showModal(`
    <h3>添加值</h3>
    <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:16px;">
      <div>
        <label class="form-label">值名称 <span class="hint">必填，描述这个值对应的焦虑类型</span></label>
        <input class="form-input" id="modal-val-name" placeholder="例如：能力否定、人际关系">
      </div>

      <div>
        <label class="form-label">匹配模式 <span class="hint">按逗号分隔，支持关键词和正则</span></label>
        <input class="form-input" id="modal-val-patterns" placeholder="例如：.*不行, 不好, 太差">
        <div class="regex-help">
          <details>
            <summary>正则表达式说明</summary>
            <div>
              <code>关键词</code> — 直接填写文字即可精确匹配<br>
              <code>.*不行</code> — 匹配"什么都<em>不行</em>"、"做得<em>不行</em>"等<br>
              <code>.*[少低]</code> — 匹配"<em>少</em>"或"<em>低</em>"结尾的内容<br>
              <code>担心.*失败</code> — 匹配同时包含"担心"和"失败"的句子
            </div>
          </details>
        </div>
      </div>

      <div>
        <label class="form-label">严重程度 <span class="hint">决定拦截行为和强度评分</span></label>
        <div class="severity-options">
          <label><input type="radio" name="modal-severity" value="0"> 仅标记</label>
          <label><input type="radio" name="modal-severity" value="1" checked> 轻度</label>
          <label><input type="radio" name="modal-severity" value="2"> 中度</label>
          <label><input type="radio" name="modal-severity" value="3"> 重度</label>
        </div>
      </div>

      <div>
        <label class="form-label">分级提示消息 <span class="hint">可选，根据强度等级自动选择</span></label>
        <div class="msg-inputs">
          <input class="form-input" id="modal-msg-mild" placeholder="轻度提示（强度轻度时显示）">
          <input class="form-input" id="modal-msg-moderate" placeholder="中度提示（强度中度时显示）">
          <input class="form-input" id="modal-msg-severe" placeholder="重度提示（强度重度时显示）">
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <button class="modal-btn secondary" data-action="cancel">取消</button>
      <button class="modal-btn primary">添加</button>
    </div>
  `)

  overlay.querySelector('.modal-btn.primary').addEventListener('click', () => {
    const nameInput = overlay.querySelector('#modal-val-name')
    const name = nameInput.value.trim()
    if (!name) {
      nameInput.focus()
      return
    }
    const severity = parseInt(overlay.querySelector('input[name="modal-severity"]:checked').value)
    const patternsStr = overlay.querySelector('#modal-val-patterns').value.trim()
    const patterns = patternsStr ? patternsStr.split(/[,，\s]+/).map(s => s.trim()).filter(Boolean) : []
    const msgMild = overlay.querySelector('#modal-msg-mild').value.trim()
    const msgModerate = overlay.querySelector('#modal-msg-moderate').value.trim()
    const msgSevere = overlay.querySelector('#modal-msg-severe').value.trim()
    const messages = {}
    if (msgMild) messages.mild = msgMild
    if (msgModerate) messages.moderate = msgModerate
    if (msgSevere) messages.severe = msgSevere

    rules.dimensions[dimIndex].values.push({
      id: 'val_' + Date.now(),
      name,
      patterns,
      severity,
      intercept: severity > 0,
      messages: Object.keys(messages).length > 0 ? messages : {},
    })
    close()
    onSave()
  })
}

function showEditValueModal(rules, dimIndex, valIndex, onSave) {
  const val = rules.dimensions[dimIndex].values[valIndex]
  const { overlay, close } = showModal(`
    <h3>编辑值</h3>
    <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:16px;">
      <div>
        <label class="form-label">值名称 <span class="hint">必填，描述这个值对应的焦虑类型</span></label>
        <input class="form-input" id="modal-val-name" value="${escapeHtml(val.name)}" placeholder="例如：能力否定、人际关系">
      </div>

      <div>
        <label class="form-label">匹配模式 <span class="hint">按逗号分隔，支持关键词和正则</span></label>
        <input class="form-input" id="modal-val-patterns" value="${escapeHtml(val.patterns.join(', '))}" placeholder="例如：.*不行, 不好, 太差">
        <div class="regex-help">
          <details>
            <summary>正则表达式说明</summary>
            <div>
              <code>关键词</code> — 直接填写文字即可精确匹配<br>
              <code>.*不行</code> — 匹配"什么都<em>不行</em>"、"做得<em>不行</em>"等<br>
              <code>.*[少低]</code> — 匹配"<em>少</em>"或"<em>低</em>"结尾的内容<br>
              <code>担心.*失败</code> — 匹配同时包含"担心"和"失败"的句子
            </div>
          </details>
        </div>
      </div>

      <div>
        <label class="form-label">严重程度 <span class="hint">决定拦截行为和强度评分</span></label>
        <div class="severity-options">
          <label><input type="radio" name="modal-severity" value="0" ${val.severity === 0 ? 'checked' : ''}> 仅标记</label>
          <label><input type="radio" name="modal-severity" value="1" ${(val.severity === undefined || val.severity === 1) ? 'checked' : ''}> 轻度</label>
          <label><input type="radio" name="modal-severity" value="2" ${val.severity === 2 ? 'checked' : ''}> 中度</label>
          <label><input type="radio" name="modal-severity" value="3" ${val.severity === 3 ? 'checked' : ''}> 重度</label>
        </div>
      </div>

      <div>
        <label class="form-label">分级提示消息 <span class="hint">可选，根据强度等级自动选择</span></label>
        <div class="msg-inputs">
          <input class="form-input" id="modal-msg-mild" value="${escapeHtml(val.messages?.mild || '')}" placeholder="轻度提示（强度轻度时显示）">
          <input class="form-input" id="modal-msg-moderate" value="${escapeHtml(val.messages?.moderate || '')}" placeholder="中度提示（强度中度时显示）">
          <input class="form-input" id="modal-msg-severe" value="${escapeHtml(val.messages?.severe || '')}" placeholder="重度提示（强度重度时显示）">
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <button class="modal-btn secondary" data-action="cancel">取消</button>
      <button class="modal-btn primary">保存</button>
    </div>
  `)

  overlay.querySelector('.modal-btn.primary').addEventListener('click', () => {
    const nameInput = overlay.querySelector('#modal-val-name')
    const name = nameInput.value.trim()
    if (!name) {
      nameInput.focus()
      return
    }
    val.name = name
    val.severity = parseInt(overlay.querySelector('input[name="modal-severity"]:checked').value)
    val.intercept = val.severity > 0
    const patternsStr = overlay.querySelector('#modal-val-patterns').value.trim()
    val.patterns = patternsStr ? patternsStr.split(/[,，\s]+/).map(s => s.trim()).filter(Boolean) : []
    const msgMild = overlay.querySelector('#modal-msg-mild').value.trim()
    const msgModerate = overlay.querySelector('#modal-msg-moderate').value.trim()
    const msgSevere = overlay.querySelector('#modal-msg-severe').value.trim()
    val.messages = {}
    if (msgMild) val.messages.mild = msgMild
    if (msgModerate) val.messages.moderate = msgModerate
    if (msgSevere) val.messages.severe = msgSevere
    close()
    onSave()
  })
}