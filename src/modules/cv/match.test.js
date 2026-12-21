import { it, expect } from 'vitest'
import { analyze, tailor } from './match.js'

it('يرتّب السيرة الثنائية حسب الإعلان دون تغيير الأصل', () => {
  const cv = { experience: [{ role: 'Writer' }, { role: 'Engineer' }], skills: { ar: 'تحليل، تصميم', en: 'Writing, React' }, certificates: [], education: [] }
  const result = analyze(cv, 'Engineer React تصميم')
  expect(result.score).toBe(100)
  const copy = tailor(cv, result.matchedSet)
  expect(copy.experience[0].role).toBe('Engineer')
  expect(copy.skills.ar).toBe('تصميم، تحليل')
  expect(cv.experience[0].role).toBe('Writer')
})
