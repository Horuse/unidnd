import type { ListTarget, ListZone, Point, Rect, Zone } from '@unidnd/core'

export function viewportRect(element: Element): Rect {
	const r = element.getBoundingClientRect()
	return { x: r.left, y: r.top, width: r.width, height: r.height }
}

/**
 * Translate that the computed `transform` of `element` applies now, also in the middle of a
 * transition.
 */
function currentTranslate(element: Element): Point {
	const value = getComputedStyle(element).transform
	const matrix3d = /^matrix3d\((.+)\)$/.exec(value)
	if (matrix3d?.[1]) {
		const n = matrix3d[1].split(',').map(Number)
		return { x: n[12] ?? 0, y: n[13] ?? 0 }
	}
	const matrix = /^matrix\((.+)\)$/.exec(value)
	if (matrix?.[1]) {
		const n = matrix[1].split(',').map(Number)
		return { x: n[4] ?? 0, y: n[5] ?? 0 }
	}
	const translate = /^translate(?:3d)?\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(value)
	return translate ? { x: Number(translate[1]), y: Number(translate[2]) } : { x: 0, y: 0 }
}

/**
 * Viewport rect of `element` without its current translate. The library moves items with a
 * transform, so this is the place that the layout gives to the item.
 */
export function layoutRect(element: Element): Rect {
	const r = viewportRect(element)
	const shift = currentTranslate(element)
	return { ...r, x: r.x - shift.x, y: r.y - shift.y }
}

/** Viewport position of the content origin of `container` (its border box corner at scroll 0). */
export function contentOrigin(container: HTMLElement): Point {
	const r = container.getBoundingClientRect()
	return { x: r.left - container.scrollLeft, y: r.top - container.scrollTop }
}

/** Converts a viewport rect to the content space of `container`. */
export function toContentRect(container: HTMLElement, r: Rect): Rect {
	const origin = contentOrigin(container)
	return { ...r, x: r.x - origin.x, y: r.y - origin.y }
}

/** Converts a rect in the content space of `container` to the viewport. */
export function toViewportRect(container: HTMLElement, r: Rect): Rect {
	const origin = contentOrigin(container)
	return { ...r, x: r.x + origin.x, y: r.y + origin.y }
}

/** Converts a zone in the content space of `container` to a zone in the viewport. */
export function toViewportZone(
	container: HTMLElement,
	containerId: string,
	zone: ListZone
): Zone<ListTarget> {
	const rect = toViewportRect(container, zone.rect)
	const { contains, path } = zone
	const dx = rect.x - zone.rect.x
	const dy = rect.y - zone.rect.y
	return {
		containerId,
		target: zone.target,
		rect,
		...(contains && { contains: (p: Point) => contains({ x: p.x - dx, y: p.y - dy }) }),
		...(path !== undefined && { path })
	}
}

/** The visible area of `container` in its content space. */
export function visibleBounds(container: HTMLElement): Rect {
	const r = container.getBoundingClientRect()
	return { x: container.scrollLeft, y: container.scrollTop, width: r.width, height: r.height }
}

export function intersects(a: Rect, b: Rect): boolean {
	return (
		a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
	)
}

export function px(value: string): number {
	const n = parseFloat(value)
	return Number.isFinite(n) ? n : 0
}

export function canUseDom(): boolean {
	return typeof window !== 'undefined' && typeof document !== 'undefined'
}

/** Makes the browser apply the pending style changes of `element` so the next change animates. */
export function forceReflow(element: HTMLElement): number {
	return element.offsetWidth
}
