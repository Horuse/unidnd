<script lang="ts">
	import type { DomDnd } from '@unidnd/dom'

	import { DndProvider, Draggable, Droppable, list } from '../../src/lib'
	import type { DropInfo } from '../../src/lib'

	let {
		dnd,
		onleft,
		onright
	}: {
		dnd: DomDnd
		onleft?: (event: DropInfo<{ index: number }>) => void
		onright?: (event: DropInfo<{ index: number }>) => void
	} = $props()
</script>

<DndProvider {dnd}>
	<Droppable id="left" strategy={list()} ondrop={onleft}>
		<Draggable id="a" index={0}><span>a</span></Draggable>
		<Draggable id="b" index={1}><span>b</span></Draggable>
	</Droppable>
	<Droppable id="right" strategy={list()} ondrop={onright}>
		<Draggable id="c" index={0}><span>c</span></Draggable>
	</Droppable>
</DndProvider>
