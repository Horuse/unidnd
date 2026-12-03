export interface ExampleMeta {
	slug: string
	title: string
	description: string
	/** The demo lives on a concept page, so the Examples list in the sidebar hides it. */
	embedded?: boolean
}

export const examples: ExampleMeta[] = [
	{
		slug: 'vertical',
		title: 'Vertical List',
		description:
			'The simplest setup. One container with the list strategy, built with plain DOM. The list has 30 items to show auto scroll near the edges.'
	},
	{
		slug: 'grid',
		title: 'Grid',
		description:
			'Items in a CSS grid. The grid strategy finds the drop place from the cells of the grid.'
	},
	{
		slug: 'multi-container',
		title: 'Multi Container',
		description:
			'Three columns. A card moves between columns, so the example adds it to the container that receives it.'
	},
	{
		slug: 'collision',
		title: 'Collision',
		description:
			'Two lists with two collision algorithms. The left list uses the default, centerPoint, so the center of the ghost must be inside the list. The right list uses overlap(1), so a 1px overlap is enough.',
		embedded: true
	},
	{
		slug: 'modifiers',
		title: 'Modifiers',
		description:
			'Change the position of the ghost with modifiers. Choose an axis lock, bounds, a snap grid, or a mix.',
		embedded: true
	},
	{
		slug: 'sensors',
		title: 'Sensors',
		description:
			'Tune how a drag starts. Change the distance, the delay and the tolerance of the pointer sensor. The delay and the tolerance work only for touch, so use a touch screen to feel them. The keyboard sensor stays on.',
		embedded: true
	},
	{
		slug: 'accessibility',
		title: 'Accessibility',
		description:
			'A board that works from the keyboard. A log shows what a screen reader reads, built from the drag events.',
		embedded: true
	},
	{
		slug: 'plugins',
		title: 'Plugins',
		description:
			'Three plugins that react to a drop: a sound, a flash on the item, and confetti. Each one is a short function over the drag events.',
		embedded: true
	},
	{
		slug: 'group-by-color',
		title: 'Group by Color',
		description:
			'Rearrange the items with code. animateLayout moves every item to its new place with one smooth animation.',
		embedded: true
	},
	{
		slug: 'programmatic-moves',
		title: 'Programmatic Moves',
		description:
			'Sort a list with animateLayout and undo a move with animateItem, which flies one item back to its old place.',
		embedded: true
	},
	{
		slug: 'custom-strategy',
		title: 'Custom Strategy',
		description:
			'A strategy that you write. The queue sorts itself by priority, so a task lands in the place that its priority gives, wherever you drop it. The placeholder shows that place while you drag.',
		embedded: true
	},
	{
		slug: 'custom-visuals',
		title: 'Custom Visuals',
		description:
			'Replace two parts of the drag with your own. The ghost tilts with the speed of the pointer, and it lands with a spring.',
		embedded: true
	}
]

const mounts = new Map(
	Object.entries(
		import.meta.glob<{ mount: (root: HTMLElement) => () => void }>('./*/main.ts', {
			eager: true
		})
	)
)
const sources = new Map(
	Object.entries(
		import.meta.glob<string>('./*/{index.html,main.ts,style.css}', {
			eager: true,
			query: '?raw',
			import: 'default'
		})
	)
)

export function exampleFor(slug: string) {
	const meta = examples.find((e) => e.slug === slug)
	const mount = mounts.get(`./${slug}/main.ts`)?.mount
	const files = ['index.html', 'main.ts', 'style.css'].flatMap((name) => {
		const code = sources.get(`./${slug}/${name}`)
		return code === undefined ? [] : [{ name, code }]
	})
	if (!meta || !mount || files.length < 3) return null
	return { meta, mount, files }
}
