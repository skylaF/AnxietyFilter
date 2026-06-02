import './style.css'
import { createNavigation, setNavigationCallback } from './navigation.js'
import { renderHome, cleanupHome } from './pages/home.js'
import { renderRules, cleanupRules } from './pages/rules.js'
import { renderHistory, cleanupHistory } from './pages/history.js'
import { renderReport, cleanupReport } from './pages/report.js'
import { renderImportExport, cleanupImportExport } from './pages/importExport.js'

const app = document.getElementById('app')

const cleanups = {
  home: cleanupHome,
  rules: cleanupRules,
  history: cleanupHistory,
  report: cleanupReport,
  'import-export': cleanupImportExport,
}

function cleanupAll() {
  Object.values(cleanups).forEach(fn => {
    try { fn() } catch (e) { /* ignore */ }
  })
}

function renderPage(page) {
  cleanupAll()
  app.innerHTML = ''

  const pageContainer = document.createElement('div')
  pageContainer.className = 'page'

  switch (page) {
    case 'home':
      renderHome(pageContainer)
      break
    case 'rules':
      renderRules(pageContainer)
      break
    case 'history':
      renderHistory(pageContainer)
      break
    case 'report':
      renderReport(pageContainer)
      break
    case 'import-export':
      renderImportExport(pageContainer)
      break
    default:
      renderHome(pageContainer)
  }

  app.appendChild(pageContainer)
}

const nav = createNavigation()
document.body.appendChild(nav)

setNavigationCallback((page) => {
  renderPage(page)
})

renderPage('home')