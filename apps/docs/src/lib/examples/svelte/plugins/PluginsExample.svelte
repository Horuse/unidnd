<script lang="ts">
	import {
		autoScroll,
		DndProvider,
		Draggable,
		Droppable,
		list,
		moveItem,
		type Plugin
	} from '@unidnd/svelte'

	const names = ['sound', 'ripple', 'confetti'] as const
	const enabled = $state({ sound: true, ripple: true, confetti: true })
	let items = $state(
		Array.from({ length: 30 }, (_, i) => ({ id: String(i), label: `Item ${i + 1}` }))
	)

	let audio: AudioContext | undefined
	const itemElement = (id: string) =>
		document.querySelector<HTMLElement>(`[data-unidnd-item="${id}"]`)

	const dropSound: Plugin = (dnd) =>
		dnd.manager.events.on('dragend', ({ drop }) => {
			if (!enabled.sound || !drop) return
			audio ??= new AudioContext()
			void audio.resume()
			const oscillator = audio.createOscillator()
			const gain = audio.createGain()
			oscillator.connect(gain).connect(audio.destination)
			oscillator.frequency.value = 660
			gain.gain.setValueAtTime(0.15, audio.currentTime)
			gain.gain.exponentialRampToValueAtTime(0.01, audio.currentTime + 0.15)
			oscillator.start()
			oscillator.stop(audio.currentTime + 0.15)
		})

	const ripple: Plugin = (dnd) =>
		dnd.manager.events.on('dragend', ({ drop }) => {
			if (!enabled.ripple || !drop) return
			itemElement(drop.item.id)?.animate(
				[{ backgroundColor: 'rgb(99 102 241 / 0.4)' }, { backgroundColor: 'transparent' }],
				{ duration: 600, easing: 'ease-out' }
			)
		})

	const confetti: Plugin = (dnd) =>
		dnd.manager.events.on('dragend', ({ drop }) => {
			const element = drop && enabled.confetti ? itemElement(drop.item.id) : null
			if (!element) return
			const rect = element.getBoundingClientRect()
			for (let i = 0; i < 6; i++) {
				const piece = document.createElement('span')
				piece.textContent = '🎉'
				piece.style.cssText = `position:fixed;left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;font-size:22px;pointer-events:none;z-index:9999`
				document.body.append(piece)
				const angle = (Math.PI * 2 * i) / 6
				const distance = 60 + Math.random() * 40
				piece
					.animate(
						[
							{ transform: 'translate(-50%, -50%) scale(0.5)', opacity: 1 },
							{
								transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance - 20}px)) scale(1.2)`,
								opacity: 0
							}
						],
						{ duration: 700, easing: 'ease-out' }
					)
					.finished.then(
						() => piece.remove(),
						() => piece.remove()
					)
			}
		})
</script>

<div class="demo">
	<div class="toggles">
		{#each names as name (name)}
			<label><input type="checkbox" bind:checked={enabled[name]} /> {name}</label>
		{/each}
	</div>

	<DndProvider options={{ plugins: [autoScroll(), dropSound, ripple, confetti] }}>
		<Droppable
			id="plugins-list"
			strategy={list()}
			class="plugins-list"
			ondrop={({ item, to }) =>
				(items = moveItem(items, { id: item.id, index: to.place.index }))}
		>
			{#each items as item, index (item.id)}
				<Draggable class="unidnd-item" id={item.id} {index}>{item.label}</Draggable>
			{/each}
		</Droppable>
	</DndProvider>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 24rem;
	}

	.toggles {
		display: flex;
		gap: 1rem;
		font-size: 0.875rem;
		text-transform: capitalize;
	}

	:global(.plugins-list) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		height: 24rem;
		padding: 0.75rem;
		overflow-y: auto;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}
</style>
