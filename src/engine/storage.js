import { defaultRules } from './defaultRules.js'

const STORAGE_KEYS = {
  rules: 'anxiety_filter_rules',
  history: 'anxiety_filter_history',
}

export function loadRules() {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.rules)
    if (data) {
      const parsed = JSON.parse(data)
      if (parsed.intensity) {
        return parsed
      }
    }
  } catch (e) {
    console.warn('Failed to load rules from localStorage:', e)
  }
  return JSON.parse(JSON.stringify(defaultRules))
}

export function saveRules(rules) {
  try {
    localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(rules))
  } catch (e) {
    console.warn('Failed to save rules:', e)
  }
}

export function loadHistory() {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.history)
    if (data) {
      return JSON.parse(data)
    }
  } catch (e) {
    console.warn('Failed to load history:', e)
  }
  return []
}

export function saveHistory(history) {
  try {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history))
  } catch (e) {
    console.warn('Failed to save history:', e)
  }
}

export function addHistoryRecord(record) {
  const history = loadHistory()
  history.unshift(record)
  saveHistory(history)
  return history
}

export function updateHistoryRecord(id, updates) {
  const history = loadHistory()
  const index = history.findIndex(r => r.id === id)
  if (index !== -1) {
    history[index] = { ...history[index], ...updates }
    saveHistory(history)
  }
  return history
}

export function clearHistory() {
  saveHistory([])
}

export function resetToDefaultRules() {
  saveRules(JSON.parse(JSON.stringify(defaultRules)))
}

export function saveMisreport(text, context = {}) {
  try {
    const misreports = JSON.parse(localStorage.getItem('anxiety_filter_misreports') || '[]')
    misreports.push({
      id: crypto.randomUUID(),
      originalInput: text,
      timestamp: new Date().toISOString(),
      filterResult: context,
    })
    localStorage.setItem('anxiety_filter_misreports', JSON.stringify(misreports))
  } catch (e) {
    console.warn('Failed to save misreport:', e)
  }
}

export function loadMisreports() {
  try {
    const data = localStorage.getItem('anxiety_filter_misreports')
    if (data) {
      return JSON.parse(data)
    }
  } catch (e) {
    console.warn('Failed to load misreports:', e)
  }
  return []
}