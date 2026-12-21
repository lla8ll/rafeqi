import { describe, expect, it } from 'vitest'
import { getThemePref, resolveTheme } from './theme.js'

describe('resolveTheme', () => {
  it('يحترم الاختيار الصريح', () => {
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
  })
  it('يتبع النظام عند system أو قيمة غير معروفة', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme(undefined, true)).toBe('dark')
  })
})

describe('getThemePref', () => {
  it('يرجع المحفوظ أو system افتراضيًا', () => {
    expect(getThemePref({ getItem: () => 'dark' })).toBe('dark')
    expect(getThemePref({ getItem: () => 'bogus' })).toBe('system')
    expect(getThemePref({ getItem: () => { throw new Error('x') } })).toBe('system')
  })
})
