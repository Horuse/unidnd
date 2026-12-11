import { describe, expect, it } from 'bun:test'

import { clipsScroll, limitInPixels, resolveOffscreen } from '../src/offscreen'

describe('resolveOffscreen', () => {
	it('uses auto and 200% without any setting', () => {
		expect(resolveOffscreen()).toEqual({ mode: 'auto', limit: '200%' })
	})

	it('reads a string as the mode', () => {
		expect(resolveOffscreen('clip')).toEqual({ mode: 'clip', limit: '200%' })
	})

	it('reads an object without a mode as auto with its limit', () => {
		expect(resolveOffscreen({ limit: 1500 })).toEqual({ mode: 'auto', limit: 1500 })
	})

	it('lets the first level win for each field', () => {
		expect(resolveOffscreen('scroll', { mode: 'clip', limit: '50%' }, { limit: 10 })).toEqual({
			mode: 'scroll',
			limit: '50%'
		})
	})

	it('skips the levels that are not set', () => {
		expect(resolveOffscreen(undefined, undefined, 'clip').mode).toBe('clip')
	})
})

describe('limitInPixels', () => {
	it('keeps a number', () => {
		expect(limitInPixels(300, 480)).toBe(300)
	})

	it('takes a part of the size for a percent', () => {
		expect(limitInPixels('200%', 480)).toBe(960)
		expect(limitInPixels('50%', 480)).toBe(240)
	})
})

describe('clipsScroll', () => {
	const auto = { mode: 'auto', limit: '200%' } as const

	it('scrolls a short distance and clips a long one in auto mode', () => {
		expect(clipsScroll(auto, 900, 480)).toBe(false)
		expect(clipsScroll(auto, 961, 480)).toBe(true)
	})

	it('always scrolls in scroll mode and never in clip mode', () => {
		expect(clipsScroll({ ...auto, mode: 'scroll' }, 99_999, 480)).toBe(false)
		expect(clipsScroll({ ...auto, mode: 'clip' }, 1, 480)).toBe(true)
	})
})
