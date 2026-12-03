# unidnd

Drag and drop for lists, grids and free layouts, with animated drops, auto scroll, touch and keyboard support.

- [Documentation](https://unidnd.vercel.app/docs/introduction)
- [Examples](https://unidnd.vercel.app/examples/svelte/vertical)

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
		ondrop={({ item, result }) => (items = moveItem(items, item.id, result.index))}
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
