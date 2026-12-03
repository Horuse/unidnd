<script lang="ts">
	import { DndProvider, Draggable, Droppable, target } from '@unidnd/svelte'

	type Block = 'left' | 'right'

	let where = $state<Block>('left')
	let over = $state<string | null>(null)

	const blocks: { id: Block; title: string }[] = [
		{ id: 'left', title: 'Inbox' },
		{ id: 'right', title: 'Archive' }
	]
</script>

<DndProvider
	ondragover={(e) => (over = e.over?.containerId ?? null)}
	ondragend={() => (over = null)}
>
	<div class="blocks">
		{#each blocks as block (block.id)}
			<div class="block">
				<h3 class="title">{block.title}</h3>
				<Droppable
					id={block.id}
					strategy={target()}
					class={['block-drop', over === block.id && 'over']}
					ondrop={() => (where = block.id)}
				>
					{#if where === block.id}
						<Draggable id="card" index={0}>
							<div class="card">
								<span class="icon">📨</span>
								<span class="name">Welcome email</span>
							</div>
						</Draggable>
					{/if}
				</Droppable>
			</div>
		{/each}
	</div>
</DndProvider>

<style>
	.blocks {
		display: flex;
		gap: 1rem;
		max-width: 42rem;
	}

	.block {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.5rem;
	}

	.title {
		margin: 0;
		padding: 0 0.25rem;
		font-size: 0.875rem;
		font-weight: 600;
		opacity: 0.6;
	}

	:global(.block-drop) {
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 14rem;
		border: 2px dashed color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1.5rem;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}

	:global(.block-drop.over) {
		border-color: #6366f1;
		background: color-mix(in oklab, #6366f1 10%, transparent);
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		width: 9rem;
		padding: 1rem;
		color: white;
		background: linear-gradient(135deg, #6366f1, #8b5cf6);
		border-radius: 1rem;
		box-shadow: 0 10px 20px rgb(0 0 0 / 0.25);
		cursor: grab;
		user-select: none;
	}

	.icon {
		font-size: 1.5rem;
	}

	.name {
		font-size: 0.875rem;
		font-weight: 600;
	}
</style>
