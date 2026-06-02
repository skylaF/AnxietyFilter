let currentPage = 'home'
let onNavigate = null

export function navigateTo(page) {
  currentPage = page
  if (onNavigate) onNavigate(page)
}

export function getCurrentPage() {
  return currentPage
}

export function setNavigationCallback(cb) {
  onNavigate = cb
}

export function createNavigation() {
  const nav = document.createElement('div')
  nav.className = 'nav-container'

  nav.innerHTML = `
    <button class="nav-trigger" title="菜单">+</button>
    <div class="nav-menu">
      <button class="nav-item" data-page="home">过滤焦虑</button>
      <button class="nav-item" data-page="rules">规则管理</button>
      <button class="nav-item" data-page="history">焦虑历史</button>
      <button class="nav-item" data-page="report">焦虑报告</button>
      <button class="nav-item" data-page="import-export">导入导出</button>
    </div>
  `

  nav.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      navigateTo(item.dataset.page)
      nav.querySelector('.nav-menu').classList.remove('active')
    })
  })

  setNavigationCallback((page) => {
    nav.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page)
    })
  })

  return nav
}