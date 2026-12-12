<script lang="ts">
	import type {
		Announcements,
		DomContainerOptions,
		DomDnd,
		DropCheck,
		DropEvent
	} from '@unidnd/dom'

	import { DndProvider, Draggable, Droppable, list } from '../../src/lib'
	import Status from './Status.svelte'

	let {
		dnd,
		items = ['a', 'b', 'c'],
		disabled = false,
		type,
		accepts,
		canDrop,
		canDrag,
		off = false,
		announcements,
		ondrop,
		onprovider,
		showGhost = false
	}: {
		dnd: DomDnd
		items?: string[]
		disabled?: boolean
		type?: string
		accepts?: string
		canDrop?: (check: DropCheck) => boolean
		canDrag?: DomContainerOptions['canDrag']
		off?: boolean
		announcements?: Announcements
		ondrop?: (event: DropEvent) => void
		onprovider?: (event: DropEvent) => void
		showGhost?: boolean
	} = $props()
</script>

{#snippet ghost({ item }: { item: { id: string } })}
	<b class="custom-ghost">{item.id}</b>
{/snippet}

<DndProvider {dnd} {announcements} ondrop={onprovider} ghost={showGhost ? ghost : undefined}>
	<Droppable
		id="list"
		strategy={list()}
		class="column"
		{ondrop}
		{accepts}
		{canDrop}
		{canDrag}
		disabled={off}
		data-testid="list"
	>
		{#each items as id, index (id)}
			<Draggable {id} {index} {disabled} {type} class="card"><span>{id}</span></Draggable>
		{/each}
	</Droppable>
	<Status />
</DndProvider>
