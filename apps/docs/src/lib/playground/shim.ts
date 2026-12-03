import {
	DomDnd as BaseDomDnd,
	type DomDndOptions,
	grid as baseGrid,
	list as baseList
} from '@unidnd/svelte'

import { dndOptions, gridGeometry, listGeometry } from './settings.svelte'

export * from '@unidnd/svelte'
export { default as DndProvider } from './DndProvider.svelte'

export class DomDnd extends BaseDomDnd {
	constructor(options?: DomDndOptions) {
		super(dndOptions(options))
	}
}

export const list: typeof baseList = (options = {}) =>
	baseList({ zones: listGeometry(), ...options })

export const grid: typeof baseGrid = (options = {}) =>
	baseGrid({ zones: gridGeometry(), ...options })
