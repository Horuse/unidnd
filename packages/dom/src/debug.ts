import { effect, signal } from '@unidnd/core'

import type { SlotContext } from './visuals'

const enabled = signal(false)

/** Shows or hides the drop zones of the drag that runs, and of each next drag. */
export function setDebugZones(on: boolean): void {
	enabled.value = on
}

export function toggleDebugZones(): boolean {
	enabled.value = !enabled.value
	return enabled.value
}

export function debugZonesEnabled(): boolean {
	return enabled.value
}

function label(target: unknown): string {
	if (typeof target === 'object' && target !== null) {
		const values = Object.values(target)
		if (values.every((v) => typeof v === 'number')) return values.join(',')
	}
	return JSON.stringify(target)
}

const SVG = 'http://www.w3.org/2000/svg'

function shapeSvg(path: string, color: string, active: boolean): SVGSVGElement {
	const svg = document.createElementNS(SVG, 'svg')
	svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible'
	const shape = document.createElementNS(SVG, 'path')
	shape.setAttribute('d', path)
	shape.setAttribute('fill', color)
	shape.setAttribute('fill-opacity', active ? '0.18' : '0.08')
	shape.setAttribute('stroke', color)
	shape.setAttribute('stroke-dasharray', '4 3')
	svg.append(shape)
	return svg
}

/**
 * Draws a box for each zone of each container while the debug flag is on. The zone that the drag is
 * over has a stronger color. Returns a function that removes the boxes.
 */
export function mountDebugZones({ operation }: SlotContext): () => void {
	const layer = document.createElement('div')
	layer.className = 'unidnd-debug-zones'
	layer.setAttribute('aria-hidden', 'true')
	layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:10000'
	let frame = 0

	const draw = () => {
		const over = operation.over.peek()
		const boxes: HTMLElement[] = []
		for (const [containerId, session] of operation.sessions) {
			for (const zone of session.zones()) {
				const active =
					over?.containerId === containerId && session.equals(over.target, zone.target)
				const color = active ? '#22c55e' : '#f43f5e'
				const box = document.createElement('div')
				box.className = 'unidnd-debug-zone'
				const outline = zone.path
					? ''
					: `border:1px dashed ${color};background:${active ? 'rgba(34,197,94,0.18)' : 'rgba(244,63,94,0.08)'};`
				box.style.cssText = `position:absolute;box-sizing:border-box;left:${zone.rect.x}px;top:${zone.rect.y}px;width:${zone.rect.width}px;height:${zone.rect.height}px;${outline}font:10px/1.2 monospace;color:${color};overflow:hidden`
				box.title = `${containerId} ${JSON.stringify(zone.target)}`
				box.textContent = label(zone.target)
				if (zone.path) box.prepend(shapeSvg(zone.path, color, active))
				boxes.push(box)
			}
		}
		layer.replaceChildren(...boxes)
		frame = requestAnimationFrame(draw)
	}

	const stop = effect(() => {
		if (enabled.value) {
			document.body.append(layer)
			frame = requestAnimationFrame(draw)
		} else {
			cancelAnimationFrame(frame)
			layer.remove()
		}
		return undefined
	})

	return () => {
		stop()
		cancelAnimationFrame(frame)
		layer.remove()
	}
}
