import type { Component } from 'svelte'

export interface ExampleMeta {
	slug: string
	title: string
	description: string
	file: string
	/** The demo lives on a concept page, so the Examples list in the sidebar hides it. */
	embedded?: boolean
	/** Extra files of the example, relative to its folder. */
	files?: string[]
}

export const examples: ExampleMeta[] = [
	{
		slug: 'vertical',
		title: 'Vertical List',
		description:
			'The simplest setup. One Droppable with the list strategy. This example has 50 items to show auto-scroll near the edges.',
		file: 'VerticalExample'
	},
	{
		slug: 'radial-hud',
		title: 'Radial HUD',
		description:
			'A round HUD opens around a button. Its blocks sit on a ring with a custom radial strategy that lives in the example folder. Drag blocks out of the ring into the tray and back to any place on the ring.',
		file: 'RadialHudExample',
		files: ['radial.ts']
	},
	{
		slug: 'horizontal',
		title: 'Horizontal List',
		description: 'A list with the horizontal direction. Items have different widths.',
		file: 'HorizontalExample'
	},
	{
		slug: 'grid',
		title: 'Grid',
		description: 'Sortable CSS grid. Items reflow while you drag, and they can have any size.',
		file: 'GridExample'
	},
	{
		slug: 'widgets-grid',
		title: 'Widgets Grid',
		description:
			'A free-placement grid with an edit mode and a widget library. Choose how widgets collide and when the layout reflows.',
		file: 'WidgetsGridExample',
		files: [
			'widgets.ts',
			'WidgetCard.svelte',
			'LibraryItem.svelte',
			'Controls.svelte',
			'Segmented.svelte'
		]
	},
	{
		slug: 'multi-container',
		title: 'Multi Container',
		description: 'Move cards between several lists.',
		file: 'MultiContainerExample'
	},
	{
		slug: 'offscreen-drop',
		title: 'Offscreen Drop',
		description:
			'A far drop into a long list. The offscreen option picks what the ghost does when its place is outside the visible part: scroll to it, or fly on and get cut by the edge of the list. Auto scrolls a short way and cuts a long one.',
		file: 'OffscreenDropExample'
	},
	{
		slug: 'sortable-containers',
		title: 'Sortable Containers',
		description:
			'A board where the columns are sortable and the tasks move between them. The columns drag by their header.',
		file: 'SortableContainersExample'
	},
	{
		slug: 'filtered-board',
		title: 'Filtered Board',
		description:
			'A task board with search, filters and two roles. A member drags only their own cards, a blocked or done card stays in its column, and only a reviewed card can be done. In Progress has a limit, and no card goes above the urgent ones. While a filter or a search is on, the columns lock their order.',
		file: 'FilteredBoardExample'
	},
	{
		slug: 'sidebar',
		title: 'Sidebar',
		description:
			'A channel sidebar. The categories sort, and the channels move between them. Each category is as tall as its channels, so the lists grow and shrink. A category collapses, and you can add or remove channels.',
		file: 'SidebarExample'
	},
	{
		slug: 'block-to-block',
		title: 'Block to Block',
		description:
			'No sorting at all. Each block is one drop target, and the card lands in the middle of the block that you choose.',
		file: 'BlockToBlockExample'
	},
	{
		slug: 'target-zones',
		title: 'Target Zones',
		description: 'A container that uses the target strategy accepts one item as a whole.',
		file: 'TargetZonesExample'
	},
	{
		slug: 'collision',
		title: 'Collision',
		description:
			'Two lists with two collision algorithms. The left list uses the default, centerPoint, so the center of the ghost must be inside the list. The right list uses overlap(1), so a 1px overlap is enough.',
		file: 'CollisionExample',
		embedded: true
	},
	{
		slug: 'modifiers',
		title: 'Modifiers',
		description:
			'Change the position of the ghost with modifiers. Choose an axis lock, bounds, a snap grid, or a mix.',
		file: 'ModifiersExample',
		embedded: true
	},
	{
		slug: 'sensors',
		title: 'Sensors',
		description:
			'Tune how a drag starts. Change the distance, the delay and the tolerance of the pointer sensor. The delay and the tolerance work only for touch, so use a touch screen to feel them. The keyboard sensor stays on.',
		file: 'SensorsExample',
		embedded: true
	},
	{
		slug: 'accessibility',
		title: 'Accessibility',
		description:
			'A board that works from the keyboard. Custom announcements describe each step, and a log shows what a screen reader reads.',
		file: 'AccessibilityExample',
		embedded: true
	},
	{
		slug: 'plugins',
		title: 'Plugins',
		description:
			'Three plugins that react to a drop: a sound, a flash on the item, and confetti. Each one is a short function over the drag events.',
		file: 'PluginsExample',
		embedded: true
	},
	{
		slug: 'group-by-color',
		title: 'Group by Color',
		description:
			'Rearrange the items with code. animateLayout moves every item to its new place with one smooth animation.',
		file: 'GroupByColorExample',
		embedded: true
	},
	{
		slug: 'programmatic-moves',
		title: 'Programmatic Moves',
		description:
			'Sort a list with animateLayout and undo a move with animateItem, which flies one item back to its old place.',
		file: 'ProgrammaticMovesExample',
		embedded: true
	},
	{
		slug: 'custom-strategy',
		title: 'Custom Strategy',
		description:
			'A strategy that you write. The queue sorts itself by priority, so a task lands in the place that its priority gives, wherever you drop it. The placeholder shows that place while you drag.',
		file: 'CustomStrategyExample',
		files: ['sorted-list.ts'],
		embedded: true
	},
	{
		slug: 'virtualization',
		title: 'Virtualization',
		description:
			'A list of 5000 items that renders only the visible ones. The list strategy gets the total number with the count option, and the dragged item stays mounted.',
		file: 'VirtualizationExample'
	},
	{
		slug: 'custom-ghost',
		title: 'Custom Ghost',
		description:
			'Draw the ghost with your own snippet. The ghost takes the color of the column that it is over, and the change is smooth.',
		file: 'CustomGhostExample'
	},
	{
		slug: 'custom-visuals',
		title: 'Custom Visuals',
		description:
			'Replace two parts of the drag with your own. The ghost tilts with the speed of the pointer, and it lands with a spring.',
		file: 'CustomVisualsExample',
		embedded: true
	}
]

const components = new Map(
	Object.entries(import.meta.glob<{ default: Component }>('./*/*.svelte', { eager: true }))
)
const sources = new Map(
	Object.entries(
		import.meta.glob<string>('./**/*.{svelte,ts}', {
			eager: true,
			query: '?raw',
			import: 'default'
		})
	)
)

export function exampleFor(slug: string) {
	const meta = examples.find((e) => e.slug === slug)
	if (!meta) return null
	const component = components.get(`./${meta.slug}/${meta.file}.svelte`)?.default
	const names = [`${meta.file}.svelte`, ...(meta.files ?? [])]
	const files = names.flatMap((name) => {
		const code = sources.get(`./${meta.slug}/${name}`)
		return code === undefined ? [] : [{ name, code }]
	})
	if (!component || files.length !== names.length) return null
	return { meta, component, files }
}
