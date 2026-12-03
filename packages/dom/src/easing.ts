export type Easing = (t: number) => number

const KEYWORDS: Record<string, [number, number, number, number]> = {
	ease: [0.25, 0.1, 0.25, 1],
	'ease-in': [0.42, 0, 1, 1],
	'ease-out': [0, 0, 0.58, 1],
	'ease-in-out': [0.42, 0, 0.58, 1]
}

const BEZIER = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/

const STEPS =
	/^steps\(\s*(\d+)\s*(?:,\s*(jump-start|jump-end|jump-none|jump-both|start|end)\s*)?\)$/
const LINEAR = /^linear\(([^)]*)\)$/

/**
 * Converts a CSS timing function to a function of `t` in 0..1. Supports `linear`, the `ease`
 * keywords, `cubic-bezier(...)`, `steps(...)`, `step-start`, `step-end` and `linear(...)`. Other
 * input gives `linear`, so a drop never fails because of a timing function.
 */
export function parseEasing(value: string): Easing {
	const text = value.trim().toLowerCase()
	if (text === 'linear') return (t) => t
	const keyword = KEYWORDS[text]
	if (keyword) return cubicBezier(...keyword)
	if (text === 'step-start') return steps(1, 'start')
	if (text === 'step-end') return steps(1, 'end')
	const match = BEZIER.exec(text)
	if (match) {
		const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = match.slice(1).map(Number)
		return cubicBezier(x1, y1, x2, y2)
	}
	const stepped = STEPS.exec(text)
	if (stepped) return steps(Number(stepped[1]), stepped[2] ?? 'end')
	const piecewise = LINEAR.exec(text)
	if (piecewise) return piecewiseLinear(piecewise[1] ?? '') ?? ((t) => t)
	return (t) => t
}

function steps(count: number, jump: string): Easing {
	const n = Math.max(1, count)
	return (t) => {
		if (t >= 1) return 1
		const step = Math.floor(n * Math.max(0, t))
		switch (jump) {
			case 'start':
			case 'jump-start':
				return Math.min(1, (step + 1) / n)
			case 'jump-none':
				return n < 2 ? t : step / (n - 1)
			case 'jump-both':
				return (step + 1) / (n + 1)
			default:
				return step / n
		}
	}
}

/** Parses the stops of `linear(...)`: values with an optional start and end position. */
function piecewiseLinear(list: string): Easing | null {
	const stops: { value: number; at: number | null }[] = []
	for (const part of list.split(',')) {
		const [value, ...positions] = part.trim().split(/\s+/)
		const number = Number(value)
		if (value === undefined || value === '' || Number.isNaN(number)) return null
		const marks = positions.map((p) => parseFloat(p) / 100)
		if (marks.some(Number.isNaN)) return null
		if (marks.length === 0) stops.push({ value: number, at: null })
		for (const at of marks) stops.push({ value: number, at })
	}
	if (stops.length < 2) return null
	const last = stops.length - 1
	const firstStop = stops[0]
	const lastStop = stops[last]
	if (firstStop?.at === null) firstStop.at = 0
	if (lastStop?.at === null) lastStop.at = 1
	let previous = 0
	for (const stop of stops) {
		if (stop.at !== null) {
			stop.at = Math.max(stop.at, previous)
			previous = stop.at
		}
	}
	for (let i = 0; i <= last; i++) {
		if (stops[i]?.at !== null) continue
		let j = i
		while (stops[j]?.at === null) j++
		const from = stops[i - 1]?.at ?? 0
		const to = stops[j]?.at ?? 1
		for (let k = i; k < j; k++) {
			const stop = stops[k]
			if (stop) stop.at = from + ((to - from) * (k - i + 1)) / (j - i + 1)
		}
	}
	const points = stops.map((s) => ({ value: s.value, at: s.at ?? 0 }))
	return (t) => {
		if (t <= (points[0]?.at ?? 0)) return points[0]?.value ?? 0
		for (let i = 1; i < points.length; i++) {
			const a = points[i - 1]
			const b = points[i]
			if (!a || !b || t > b.at) continue
			return b.at === a.at
				? b.value
				: a.value + ((b.value - a.value) * (t - a.at)) / (b.at - a.at)
		}
		return points[last]?.value ?? 1
	}
}

function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
	const ax = 1 - 3 * x2 + 3 * x1
	const bx = 3 * x2 - 6 * x1
	const cx = 3 * x1
	const ay = 1 - 3 * y2 + 3 * y1
	const by = 3 * y2 - 6 * y1
	const cy = 3 * y1
	const curveX = (t: number) => ((ax * t + bx) * t + cx) * t
	const curveY = (t: number) => ((ay * t + by) * t + cy) * t
	const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx

	const solve = (x: number): number => {
		let t = x
		for (let i = 0; i < 8; i++) {
			const error = curveX(t) - x
			if (Math.abs(error) < 1e-6) return t
			const slope = slopeX(t)
			if (Math.abs(slope) < 1e-6) break
			t -= error / slope
		}
		let lo = 0
		let hi = 1
		t = x
		while (hi - lo > 1e-6) {
			if (curveX(t) < x) lo = t
			else hi = t
			t = (lo + hi) / 2
		}
		return t
	}

	return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : curveY(solve(x)))
}
