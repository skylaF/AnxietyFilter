import { filterAnxiety, isAnxietyText, isPositiveText, getIntensityLevel } from '../engine/ruleEngine.js'
import { loadRules, addHistoryRecord, updateHistoryRecord, saveMisreport } from '../engine/storage.js'

let abortController = null
let currentRecordId = null

export function renderHome(container) {
  container.innerHTML = `
    <div class="page home-page">
      <div class="title-wrapper">
        <h1 class="home-title">焦虑过滤器</h1>
        <div class="title-tooltip" data-fulltext="焦虑上头的时候人类被焦虑控制，但是并不是所有焦虑都真实，您可以在理智占据主导地位的时候制定规则过滤不必要的焦虑，拯救焦虑的自己"></div>
      </div>
      <div class="input-wrapper">
        <textarea class="home-input" placeholder="写下让你焦虑的事情..." rows="6"></textarea>
      </div>
      <button class="filter-btn">过滤</button>
      <div class="result-area" style="display:none;"></div>
    </div>
  `

  abortController = new AbortController()
  const signal = abortController.signal

  const textarea = container.querySelector('.home-input')
  const filterBtn = container.querySelector('.filter-btn')
  const resultArea = container.querySelector('.result-area')
  const titleWrapper = container.querySelector('.title-wrapper')
  const tooltip = container.querySelector('.title-tooltip')

  let typingTimer = null
  let currentTypeIndex = 0
  const fullText = tooltip.dataset.fulltext || ''

  titleWrapper.addEventListener('mouseenter', () => {
    if (typingTimer || tooltip.textContent.length > 0) return
    currentTypeIndex = 0
    typingTimer = setInterval(() => {
      if (currentTypeIndex < fullText.length) {
        tooltip.textContent = fullText.slice(0, currentTypeIndex + 1)
        currentTypeIndex++
      } else {
        clearInterval(typingTimer)
        typingTimer = null
      }
    }, 40)
  }, { signal })

  titleWrapper.addEventListener('mouseleave', () => {
    if (typingTimer) {
      clearInterval(typingTimer)
      typingTimer = null
    }
    currentTypeIndex = 0
    tooltip.textContent = ''
  }, { signal })

  function executeFilter() {
    const text = textarea.value.trim()
    if (!text) return

    const rules = loadRules()
    const result = filterAnxiety(text, rules)

    const record = {
      id: crypto.randomUUID(),
      input: text,
      timestamp: new Date().toISOString(),
      result: {
        intercepted: result.intercepted,
        matches: result.matches,
        intensity: result.intensity,
        overridden: false,
      },
    }
    addHistoryRecord(record)
    currentRecordId = record.id

    resultArea.style.display = 'block'
    renderResult(resultArea, result, text)
  }

  filterBtn.addEventListener('click', executeFilter, { signal })

  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      executeFilter()
    }
  }, { signal })
}

export function cleanupHome() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  currentRecordId = null
}

function getLevelMessage(match, levelId) {
  const messages = match.messages || {}
  return messages[levelId] || match.message || ''
}

function showInterception(container, result, rawText) {
  const interceptedMatches = result.matches.filter(m => m.intercept)
  const intensity = result.intensity
  const rules = loadRules()
  const level = getIntensityLevel(intensity, rules)

  container.innerHTML = `
    <div class="result-card intercepted">
      <div class="result-icon">${level.messagePrefix}</div>
      <div class="result-title intercepted intensity-${level.id}">
        ${level.name}焦虑 · 强度 ${intensity}
      </div>
      <div class="result-sub">以下是一些相关的提醒：</div>
      <div class="match-list">
        ${interceptedMatches.map(m => `
          <div class="match-item">
            <div class="match-header">${m.dimensionName} · ${m.valueName}</div>
            <div class="match-value">匹配: ${m.matchedPatterns.join(', ')}</div>
            <div class="match-message">${getLevelMessage(m, level.id)}</div>
          </div>
        `).join('')}
      </div>
      <div class="result-actions">
        <button class="override-btn">放行 · 这是真实焦虑</button>
        <button class="misreport-btn">反馈误报</button>
      </div>
    </div>
  `

  const overrideBtn = container.querySelector('.override-btn')
  overrideBtn.addEventListener('click', () => {
    if (currentRecordId) {
      updateHistoryRecord(currentRecordId, {
        result: {
          intercepted: result.intercepted,
          matches: result.matches,
          intensity: result.intensity,
          overridden: true,
        },
      })
    }
    container.innerHTML = `
      <div class="result-card pass">
        <div class="result-icon">💚</div>
        <div class="result-title pass">这看起来是一个值得关注的焦虑</div>
        <div class="result-sub">即使在过滤中检测到了一些相关维度，这个焦虑对你来说是有意义的。</div>
      </div>
    `
  })

  const misreportBtn = container.querySelector('.misreport-btn')
  misreportBtn.addEventListener('click', () => {
    saveMisreport(rawText, {
      decision: 'intercepted',
      intensity: result.intensity,
      intensityLevel: level.id,
      matches: result.matches.map(m => ({
        dimensionName: m.dimensionName,
        valueName: m.valueName,
        matchedPatterns: m.matchedPatterns,
        intercept: m.intercept,
        severity: m.severity,
      })),
    })
    container.innerHTML = `
      <div class="result-card pass">
        <div class="result-icon">🙏</div>
        <div class="result-title pass">感谢你的反馈</div>
        <div class="result-sub">已记录误报信息，可以反馈给开发者哦。</div>
      </div>
    `
  })
}

function isAllKeywordPatternsNegated(matches, text) {
  for (const match of matches) {
    if (!match.intercept) continue
    for (const pattern of match.matchedPatterns) {
      if (/[.*+?^${}()|[\]\\]/.test(pattern)) {
        return false
      }
      const idx = text.indexOf(pattern)
      if (idx <= 0) return false
      const charBefore = text[idx - 1]
      if (charBefore !== '不' && charBefore !== '没' && charBefore !== '别') {
        return false
      }
    }
  }
  return matches.some(m => m.intercept)
}

function addMisreportAction(container, rawText, decision, result) {
  const actionsDiv = document.createElement('div')
  actionsDiv.className = 'result-actions'
  actionsDiv.style.cssText = 'margin-top:12px;display:flex;gap:8px;justify-content:center;'

  const btn = document.createElement('button')
  btn.className = 'misreport-btn'
  btn.textContent = '反馈误报'
  btn.addEventListener('click', () => {
    saveMisreport(rawText, {
      decision,
      intensity: result.intensity,
      intensityLevel: null,
      matches: result.matches.map(m => ({
        dimensionName: m.dimensionName,
        valueName: m.valueName,
        matchedPatterns: m.matchedPatterns,
        intercept: m.intercept,
        severity: m.severity,
      })),
    })
    container.innerHTML = `
      <div class="result-card pass">
        <div class="result-icon" style="margin-bottom:8px;">🙏</div>
        <div class="result-title pass">感谢你的反馈</div>
        <div class="result-sub">已记录误报信息，可以反馈给开发者哦。</div>
      </div>
    `
  })

  actionsDiv.appendChild(btn)
  container.querySelector('.result-card').appendChild(actionsDiv)
}

function renderResult(container, result, rawText) {
  if (result.intercepted) {
    if (rawText.length < 4 && !isAnxietyText(rawText)) {
      container.innerHTML = `
        <div class="result-card" style="background:var(--bg-card);border:1px solid var(--border);">
          <div class="result-icon" style="margin-bottom:8px;">🤔</div>
          <div class="result-title" style="font-size:1.1rem;font-weight:500;margin-bottom:4px;color:var(--text-secondary);">这看起来不像是一个明确的焦虑</div>
          <div class="result-sub" style="color:var(--text-muted);font-size:0.9rem;">试着描述一下具体在担心什么，焦虑通常伴随着对未来的担忧或对过去的纠结。</div>
        </div>
      `
      addMisreportAction(container, rawText, 'intercepted_short', result)
      return
    }

    if (isAllKeywordPatternsNegated(result.matches, rawText)) {
      container.innerHTML = `
        <div class="result-card" style="background:var(--bg-card);border:1px solid var(--border);">
          <div class="result-icon" style="margin-bottom:8px;">🤔</div>
          <div class="result-title" style="font-size:1.1rem;font-weight:500;margin-bottom:4px;color:var(--text-secondary);">这看起来不像是一个明确的焦虑</div>
          <div class="result-sub" style="color:var(--text-muted);font-size:0.9rem;">试着描述一下具体在担心什么，焦虑通常伴随着对未来的担忧或对过去的纠结。</div>
        </div>
      `
      addMisreportAction(container, rawText, 'intercepted_negated', result)
      return
    }

    showInterception(container, result, rawText)
    return
  }

  if (isAnxietyText(rawText)) {
    container.innerHTML = `
      <div class="result-card pass">
        <div class="result-icon">💚</div>
        <div class="result-title pass">这看起来是一个值得关注的焦虑</div>
        <div class="result-sub">这个焦虑可能值得你认真对待，关注它、理解它。</div>
      </div>
    `
    addMisreportAction(container, rawText, 'passed_as_anxiety', result)
    return
  }

  if (isPositiveText(rawText) || rawText.trim().length < 3) {
    container.innerHTML = `
      <div class="result-card" style="background:var(--bg-card);border:1px solid var(--border);">
        <div class="result-icon" style="margin-bottom:8px;">🤔</div>
        <div class="result-title" style="font-size:1.1rem;font-weight:500;margin-bottom:4px;color:var(--text-secondary);">这看起来不像是一个明确的焦虑</div>
        <div class="result-sub" style="color:var(--text-muted);font-size:0.9rem;">试着描述一下具体在担心什么，焦虑通常伴随着对未来的担忧或对过去的纠结。</div>
      </div>
    `
    addMisreportAction(container, rawText, 'not_anxiety', result)
    return
  }

  container.innerHTML = `
    <div class="result-card" style="background:var(--bg-card);border:1px solid var(--border);">
      <div class="result-icon" style="margin-bottom:8px;">🤷</div>
      <div class="result-title" style="font-size:1.1rem;font-weight:500;margin-bottom:4px;color:var(--text-secondary);">对这个内容不好判断</div>
      <div class="result-sub" style="color:var(--text-muted);font-size:0.9rem;">这个内容没有被识别为明确的焦虑，但也不一定是无意义的。你可以再具体描述一下你的感受或担忧。</div>
    </div>
  `
  addMisreportAction(container, rawText, 'uncertain', result)
}