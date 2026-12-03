export interface Point {
	x: number
	y: number
}

export interface Size {
	width: number
	height: number
}

export interface Rect extends Point, Size {}

export type Vector = Point

export const ZERO: Readonly<Point> = Object.freeze({ x: 0, y: 0 })

export function rect(x: number, y: number, width: number, height: number): Rect {
	return { x, y, width, height }
}

export function center(r: Rect): Point {
	return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}

export function contains(r: Rect, p: Point): boolean {
	return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height
}

/** Returns the size of the area that `a` and `b` share. Width or height is 0 when they do not touch. */
export function intersection(a: Rect, b: Rect): Size {
	return {
		width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)),
		height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
	}
}

export function distanceBetween(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y)
}

export function translate(r: Rect, by: Vector): Rect {
	return { ...r, x: r.x + by.x, y: r.y + by.y }
}

export function subtract(a: Point, b: Point): Vector {
	return { x: a.x - b.x, y: a.y - b.y }
}

export function isZero(v: Vector): boolean {
	return v.x === 0 && v.y === 0
}

/**
 * Converts a rect from container content space to viewport space. `origin` is the viewport position
 * of the container content at scroll 0.
 */
export function toViewport(r: Rect, origin: Point, scroll: Point): Rect {
	return { ...r, x: r.x + origin.x - scroll.x, y: r.y + origin.y - scroll.y }
}

/** Converts a rect from viewport space to container content space. */
export function toContent(r: Rect, origin: Point, scroll: Point): Rect {
	return { ...r, x: r.x - origin.x + scroll.x, y: r.y - origin.y + scroll.y }
}
