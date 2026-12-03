import {
	autoScroll,
	type DomDndOptions,
	fadePlaceholder,
	gridCells,
	gridHalves,
	listCells,
	listHalves,
	setDebugZones,
	slidePlaceholder
} from '@unidnd/svelte'

export interface PlaygroundSettings {
	debug: boolean
	preview: 'default' | 'fade' | 'slide'
	geometry: 'default' | 'cells' | 'halves'
	scroll: 'default' | 'stop' | 'keep'
	maxSpeed: number | null
	zoneRatio: number | null
}

const initial = (): PlaygroundSettings => ({
	debug: false,
	preview: 'default',
	geometry: 'default',
	scroll: 'default',
	maxSpeed: null,
	zoneRatio: null
})

/** The options that the panel above an example changes. */
export const settings = $state<PlaygroundSettings>(initial())

/** Changes when a setting changes, so an example can start again. */
export const revision = $state({ value: 0 })

export function change(patch: Partial<PlaygroundSettings>): void {
	Object.assign(settings, patch)
	setDebugZones(settings.debug)
	revision.value++
}

export function reset(): void {
	change(initial())
}

function scrollOptions() {
	const options: { stopOnDrop?: boolean; maxSpeed?: number; zoneRatio?: number } = {}
	if (settings.scroll !== 'default') options.stopOnDrop = settings.scroll === 'stop'
	if (settings.maxSpeed !== null) options.maxSpeed = settings.maxSpeed
	if (settings.zoneRatio !== null) options.zoneRatio = settings.zoneRatio
	return options
}

/** Adds the panel settings to the options of an example. */
export function dndOptions(options: DomDndOptions = {}): DomDndOptions {
	const merged: DomDndOptions = { ...options }
	const scroll = scrollOptions()
	if (Object.keys(scroll).length > 0 && options.plugins === undefined) {
		merged.plugins = [autoScroll(scroll)]
	}
	if (settings.preview !== 'default') {
		merged.visuals = {
			...options.visuals,
			placeholder: settings.preview === 'slide' ? slidePlaceholder() : fadePlaceholder()
		}
	}
	return merged
}

/** The list zone geometry that the panel chooses, or `undefined` to keep the one of the example. */
export function listGeometry() {
	if (settings.geometry === 'default') return undefined
	return settings.geometry === 'halves' ? listHalves : listCells
}

/** The grid zone geometry that the panel chooses, or `undefined` to keep the one of the example. */
export function gridGeometry() {
	if (settings.geometry === 'default') return undefined
	return settings.geometry === 'halves' ? gridHalves : gridCells
}

/** The code that makes the same change in an application. */
export function describe(): string {
	const lines: string[] = []
	const scroll = scrollOptions()
	const entries = Object.entries(scroll).map(([key, value]) => `${key}: ${String(value)}`)
	const options: string[] = []
	if (entries.length > 0) options.push(`plugins: [autoScroll({ ${entries.join(', ')} })]`)
	if (settings.preview !== 'default')
		options.push(`visuals: { placeholder: ${settings.preview}Placeholder() }`)
	if (options.length > 0) lines.push(`new DomDnd({\n\t${options.join(',\n\t')}\n})`)
	if (settings.geometry !== 'default') {
		const suffix = settings.geometry === 'halves' ? 'Halves' : 'Cells'
		lines.push(`list({ zones: list${suffix} })`, `grid({ zones: grid${suffix} })`)
	}
	if (settings.debug) lines.push('setDebugZones(true)')
	return lines.join('\n\n')
}
