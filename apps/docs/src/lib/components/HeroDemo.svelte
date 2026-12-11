<script lang="ts">
	import { DndProvider, DomDnd, Draggable, Droppable, list, moveBetween } from '@unidnd/svelte'

	import Mascot from './Mascot.svelte'

	interface Friend {
		id: string
		color: string
		mood: 'happy' | 'wink'
	}

	let zones = $state<Record<string, Friend[]>>({
		play: [
			{ id: 'sunny', color: '#e78a53', mood: 'happy' },
			{ id: 'bluey', color: '#6c7bff', mood: 'wink' },
			{ id: 'minty', color: '#4ec9a0', mood: 'happy' },
			{ id: 'rosy', color: '#f272a8', mood: 'wink' },
			{ id: 'skye', color: '#4cb8ee', mood: 'happy' }
		],
		nap: []
	})

	const everyone = $derived(Object.values(zones).flat())
	const friendOf = (id: string) => everyone.find((friend) => friend.id === id)
	const moodOf = (id: string) =>
		zones.nap?.some((friend) => friend.id === id) ? 'sleepy' : (friendOf(id)?.mood ?? 'happy')

	let landing = $state<Friend['mood'] | 'sleepy' | null>(null)

	let startled = $state<string | null>(null)
	let arrived = $state<string | null>(null)
	let busy = $state(false)

	const dnd = new DomDnd({
		visuals: { placeholder: false },
		animation: { drop: 350 }
	})

	async function shuffle() {
		busy = true
		const next = zones.play.toSorted(() => Math.random() - 0.5)
		await dnd.animateLayout(() => {
			zones = { ...zones, play: next }
		})
		busy = false
	}

	const strategy = list({ direction: 'horizontal' })
</script>

<DndProvider
	{dnd}
	onbeforedrop={({ item, to }) => {
		arrived = item.id
		landing = to.containerId === 'nap' ? 'sleepy' : (friendOf(item.id)?.mood ?? 'happy')
	}}
	ondragstart={() => {
		landing = null
		arrived = null
	}}
	ondragover={({ over }) => {
		const target = over?.place
		const index =
			target && typeof target === 'object' && 'index' in target ? Number(target.index) : -1
		startled = over?.containerId === 'play' ? (zones.play[index]?.id ?? null) : null
	}}
	ondragend={() => (startled = null)}
>
	{#snippet ghost({ item })}
		<div class="mascot-ghost">
			<Mascot
				color={friendOf(item.id)?.color ?? '#e78a53'}
				from={moodOf(item.id)}
				mood={landing ?? 'wow'}
				size={88}
			/>
		</div>
	{/snippet}
	<div class="stage" aria-label="Drag the friends around">
		<div class="head">
			<p class="label">Playground</p>
			<button type="button" class="shuffle" disabled={busy} onclick={shuffle}>Shuffle</button>
		</div>
		<Droppable
			id="play"
			{strategy}
			class="zone"
			ondrop={({ item, to }) => {
				zones = moveBetween(zones, { id: item.id, to: 'play', index: to.place.index })
			}}
		>
			{#each zones.play ?? [] as friend, index (friend.id)}
				<Draggable id={friend.id} {index} class="mascot" aria-label={`Friend ${friend.id}`}>
					<Mascot
						color={friend.color}
						mood={startled === friend.id ? 'wow' : friend.mood}
						look
						pop={arrived === friend.id}
					/>
				</Draggable>
			{/each}
		</Droppable>
		<p class="label">Nap zone</p>
		<Droppable
			id="nap"
			{strategy}
			class="zone nap"
			ondrop={({ item, to }) => {
				zones = moveBetween(zones, { id: item.id, to: 'nap', index: to.place.index })
			}}
		>
			{#each zones.nap ?? [] as friend, index (friend.id)}
				<Draggable id={friend.id} {index} class="mascot" aria-label={`Friend ${friend.id}`}>
					<Mascot
						color={friend.color}
						from="wow"
						mood="sleepy"
						pop={arrived === friend.id}
					/>
				</Draggable>
			{/each}
			{#if (zones.nap ?? []).length === 0}
				<span class="hint">Drop a friend here to put it to sleep</span>
			{/if}
		</Droppable>
	</div>
</DndProvider>

<style>
	.stage {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		border: 1px solid var(--border);
		border-radius: 1.5rem;
		background: color-mix(in oklab, var(--card) 80%, transparent);
		padding: 1.25rem;
		text-align: left;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.shuffle {
		border: 1px solid var(--border);
		border-radius: 0.5rem;
		background: var(--card);
		padding: 0.25rem 0.75rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--foreground);
		cursor: pointer;
	}
	.shuffle:hover:not(:disabled) {
		background: var(--accent);
	}
	.shuffle:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.stage :global(.zone.nap) {
		background: color-mix(in oklab, var(--background) 60%, transparent);
	}
	.label {
		margin: 0;
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.stage :global(.zone) {
		position: relative;
		display: flex;
		min-height: 7.5rem;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
		border-radius: 2.125rem;
		padding: 0.75rem;
	}
	.stage :global(.zone.nap) {
		border: 2px dashed color-mix(in oklab, var(--foreground) 18%, transparent);
	}
	.hint {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.875rem;
		color: var(--muted-foreground);
		pointer-events: none;
	}
	.mascot-ghost {
		filter: drop-shadow(0 12px 18px rgb(0 0 0 / 0.35));
		transition: filter 350ms ease;
	}
	.mascot-ghost :global(.mascot-face) {
		transform: rotate(-6deg) scale(1.06);
	}
	:global([data-status]:not([data-status='dragging'])) .mascot-ghost {
		filter: drop-shadow(0 0 0 transparent);
	}
</style>
