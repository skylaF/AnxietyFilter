const anxietyIndicators = [
  '担心', '害怕', '焦虑', '不安', '愁', '烦', '困扰', '纠结',
  '迷茫', '恐慌', '紧张', '压力', '慌', '受不了', '撑不住',
  '不够', '太差', '不满意', '没信心', '不自信',
  '怎么办', '万一', '会不会', '能不能',
  '后悔', '早知道', '怪自己',
  '失败', '被拒绝', '被批评', '看不起', '丢脸', '出丑',
  '难过', '伤心', '痛苦', '绝望', '无助', '孤独',
  '没对象', '单身', '失恋', '分手', '离婚',
  '吵架', '冷战', '矛盾', '误会', '出轨', '背叛',
  '不被爱', '不回复', '不主动',
  '讨厌', '厌恶', '恨',
  '失眠', '睡不着', '做噩梦',
  '没意思', '没意义', '没希望',
  '没人', '没钱', '没时间',
  '不如', '比不上', '落后',
  '业绩', '收入', '考核', '指标', '裁员', '被裁', '失业', '降薪',
  '掉粉', '没人看',
  '还贷', '房贷', '负债',
  '来不及', '赶不上', '不多了',
  '不对劲', '不正常', '不顺利', '出问题',
  '犯错', '搞砸', '闯祸', '惹麻烦',
  '怕', '丑', '累', '差', '糟', '穷', '惨',
]

const positivityIndicators = [
  '真好', '真棒', '不错', '顺利', '成功',
  '很好', '很棒', '太好', '好棒', '太棒',
  '开心', '快乐', '幸福', '美好',
  '谢谢', '感谢', '感恩',
  '晚安', '早安', '恭喜',
]

function isRegexPattern(pattern) {
  return pattern.includes('.*') || pattern.includes('^') || pattern.includes('$') ||
         pattern.includes('+') || pattern.includes('?') || pattern.includes('[') ||
         pattern.includes('(') || pattern.includes('|')
}

function matchKeyword(text, keyword) {
  return text.includes(keyword)
}

function matchRegex(text, pattern) {
  try {
    const regex = new RegExp(pattern)
    return regex.test(text)
  } catch (e) {
    return false
  }
}

export function isAnxietyText(text) {
  if (text.trim().length < 2) return false
  return anxietyIndicators.some(word => text.includes(word))
}

export function isPositiveText(text) {
  return positivityIndicators.some(word => text.includes(word))
}

export function calculateIntensity(matches, text) {
  const matchCount = matches.filter(m => m.severity > 0).length
  const rawMatchScore = Math.max(1, matchCount)

  const rawSeverityScore = matches.reduce((sum, m) => sum + (m.severity || 0), 0)

  let rawRepetitionScore = 0
  for (const match of matches) {
    for (const pattern of match.matchedPatterns) {
      const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const count = (text.match(new RegExp(escaped, 'g')) || []).length
      rawRepetitionScore += 1 + Math.max(0, count - 1) * 0.5
    }
  }

  const total = rawMatchScore * 0.4 + rawSeverityScore * 0.4 + rawRepetitionScore * 0.2
  return Math.round(total * 10) / 10
}

export function getIntensityLevel(total, rules) {
  const levels = rules.intensity?.levels || []
  for (const level of levels) {
    if (total < level.threshold) return level
  }
  if (levels.length > 0) {
    return levels[levels.length - 1]
  }
  return { id: 'moderate', name: '中度', threshold: 999, messagePrefix: '🧐', action: 'guide' }
}

export function filterAnxiety(text, rules) {
  const matches = []

  for (const dimension of rules.dimensions) {
    for (const value of dimension.values) {
      const matchedPatterns = []

      for (const pattern of value.patterns) {
        if (isRegexPattern(pattern)) {
          if (matchRegex(text, pattern)) {
            matchedPatterns.push(pattern)
          }
        } else {
          if (matchKeyword(text, pattern)) {
            matchedPatterns.push(pattern)
          }
        }
      }

      if (matchedPatterns.length > 0) {
        matches.push({
          dimensionId: dimension.id,
          dimensionName: dimension.name,
          valueId: value.id,
          valueName: value.name,
          matchedPatterns,
          severity: value.severity || 1,
          messages: value.messages || {},
          message: value.message || '',
          intercept: value.intercept,
        })
      }
    }
  }

  const intercepted = matches.some(m => m.intercept)
  const intensity = calculateIntensity(matches, text)

  return { intercepted, matches, intensity }
}