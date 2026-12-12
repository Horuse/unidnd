# unidnd

[![npm](https://img.shields.io/npm/v/@unidnd/svelte.svg?style=flat-square&label=%40unidnd%2Fsvelte)](https://www.npmjs.com/package/@unidnd/svelte)
[![npm](https://img.shields.io/npm/v/@unidnd/dom.svg?style=flat-square&label=%40unidnd%2Fdom)](https://www.npmjs.com/package/@unidnd/dom)
[![npm](https://img.shields.io/npm/v/@unidnd/core.svg?style=flat-square&label=%40unidnd%2Fcore)](https://www.npmjs.com/package/@unidnd/core)
[![CI](https://img.shields.io/github/actions/workflow/status/Horuse/unidnd/ci.yaml?style=flat-square&label=CI)](https://github.com/Horuse/unidnd/actions/workflows/ci.yaml)
[![GitHub issues](https://img.shields.io/github/issues/Horuse/unidnd.svg?style=flat-square)](https://github.com/Horuse/unidnd/issues)
[![License](https://img.shields.io/github/license/Horuse/unidnd.svg?style=flat-square)](LICENSE.md)

Drag and drop for lists, grids and free layouts, with animated drops, auto scroll, touch and keyboard support.

unidnd is the successor of [`@horuse/svelte-dnd`](https://github.com/Horuse/svelte-dnd), which worked only with Svelte. The core now has no framework code, so the same engine can serve other frameworks. The Svelte adapter is ready. Adapters for the other popular frameworks are planned.

- [Documentation](https://unidnd.vercel.app/docs/introduction)
- [Examples](https://unidnd.vercel.app/examples/svelte/vertical)

## Features

- Lists, horizontal lists, grids, free grids and single drop targets
- Move items between containers
- Pointer, touch and keyboard sensors, with screen reader announcements
- Animated drops, placeholders and ghost, with reduced motion support
- Auto scroll near the edges of a container
- Replaceable collision detection, modifiers and visuals

## Packages

| Package                             | Use it for                             |
| ----------------------------------- | -------------------------------------- |
| [`@unidnd/svelte`](packages/svelte) | Svelte 5. Re-exports `dom` and `core`. |
| [`@unidnd/dom`](packages/dom)       | Plain TypeScript. Re-exports `core`.   |
| [`@unidnd/core`](packages/core)     | The drag manager, without the DOM.     |

## Svelte

```bash
bun add @unidnd/svelte
```

```svelte
<script lang="ts">
	import '@unidnd/svelte/base.css'
	import '@unidnd/svelte/theme.css'
	import { DndProvider, Draggable, Droppable, list, moveItem } from '@unidnd/svelte'

	let items = $state([{ id: 'a' }, { id: 'b' }, { id: 'c' }])
</script>

<DndProvider>
	<Droppable
		id="list"
		strategy={list()}
		ondrop={({ item, to }) => (items = moveItem(items, { id: item.id, index: to.place.index }))}
	>
		{#each items as item, index (item.id)}
			<Draggable id={item.id} {index} class="unidnd-item">{item.id}</Draggable>
		{/each}
	</Droppable>
</DndProvider>
```

For TypeScript, see the [quick start](https://unidnd.vercel.app/docs/typescript/quick-start).

## Development

```bash
bun install
bun run build
bun run test
```

## License

[MIT](LICENSE.md)
