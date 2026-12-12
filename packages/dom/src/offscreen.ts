/** The distance of a scroll. A number is in pixels. A percent is a part of the container size. */
export type OffscreenLimit = number | `${number}%`

/**
 * What the ghost does when its place is outside the visible part of a scroll container. `scroll`
 * scrolls the container. `clip` does not scroll, and the container cuts the ghost. `auto` scrolls,
 * unless the scroll is longer than the limit.
 */
export type OffscreenMode = 'auto' | 'scroll' | 'clip'

export type Offscreen = OffscreenMode | { mode?: OffscreenMode; limit?: OffscreenLimit }

export interface ResolvedOffscreen {
	mode: OffscreenMode
	limit: OffscreenLimit
}

export const DEFAULT_OFFSCREEN: ResolvedOffscreen = { mode: 'auto', limit: '200%' }

/** Merges the levels. A field that the first level sets wins over the same field of the next. */
export function resolveOffscreen(...levels: (Offscreen | undefined)[]): ResolvedOffscreen {
	let mode: OffscreenMode | undefined
	let limit: OffscreenLimit | undefined
	for (const level of levels) {
		if (level === undefined) continue
		const given = typeof level === 'string' ? { mode: level } : level
		mode ??= given.mode
		limit ??= 'limit' in given ? given.limit : undefined
	}
	return { mode: mode ?? DEFAULT_OFFSCREEN.mode, limit: limit ?? DEFAULT_OFFSCREEN.limit }
}

/** Converts a limit to pixels. `size` is the size of the container on the axis of the scroll. */
export function limitInPixels(limit: OffscreenLimit, size: number): number {
	return typeof limit === 'number' ? limit : (Number.parseFloat(limit) / 100) * size
}

/** Tells if a scroll of `distance` px is too long for `mode` and `limit`. */
export function clipsScroll(offscreen: ResolvedOffscreen, distance: number, size: number): boolean {
	if (offscreen.mode === 'scroll') return false
	if (offscreen.mode === 'clip') return true
	return distance > limitInPixels(offscreen.limit, size)
}
