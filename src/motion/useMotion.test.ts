import { afterEach, describe, expect, it, vi } from 'vitest'
import { goToSection } from './useMotion'

afterEach(() => vi.unstubAllGlobals())

describe('touch chapter navigation', () => {
  function setup(reduced = false) {
    const target = { scrollIntoView: vi.fn(), hasAttribute: () => false, setAttribute: vi.fn(), focus: vi.fn() }
    vi.stubGlobal('window', { matchMedia: (query: string) => ({ matches: query.includes('no-preference') ? !reduced : true }) })
    vi.stubGlobal('document', { getElementById: () => target })
    vi.stubGlobal('history', { replaceState: vi.fn() })
    return target
  }

  it('uses native scrolling without waiting for the motion runtime on a phone', () => {
    const target = setup()
    goToSection('dia-diem')
    expect(target.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth', block: 'start' })
    expect(history.replaceState).toHaveBeenCalledWith(null, '', '#dia-diem')
    expect(target.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('respects reduced motion and still moves keyboard focus', () => {
    const target = setup(true)
    goToSection('dia-diem')
    expect(target.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant', block: 'start' })
    expect(target.focus).toHaveBeenCalledWith({ preventScroll: true })
  })
})
