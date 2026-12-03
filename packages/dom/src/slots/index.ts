import { cloneGhost } from '../ghost'
import type { Visuals } from '../visuals'
import { collapseSlot } from './collapse'
import { moveSiblings } from './displace'
import { flyGhost } from './fly'
import { growContainers } from './grow'
import { flipLayout } from './layout'
import { lockPage } from './page'
import { fadePlaceholder } from './placeholder'
import { hideSource } from './source'

/** The visuals that `DomDnd` uses. Each slot is a function that a user can replace. */
export const defaultVisuals: Visuals = {
	source: hideSource,
	ghost: ({ operation, dragged, config }) =>
		dragged ? cloneGhost(operation, dragged.content, config()) : () => undefined,
	placeholder: fadePlaceholder(),
	displace: moveSiblings,
	grow: growContainers,
	page: lockPage,
	fly: flyGhost,
	collapse: collapseSlot,
	layout: flipLayout
}
