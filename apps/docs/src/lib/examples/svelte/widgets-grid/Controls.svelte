<script lang="ts">
	import Segmented from './Segmented.svelte'

	let {
		editing = $bindable(),
		collision = $bindable(),
		reflow = $bindable(),
		compact = $bindable()
	}: {
		editing: boolean
		collision: 'push' | 'swap' | 'none'
		reflow: 'live' | 'settle' | 'drop'
		compact: boolean
	} = $props()
</script>

<div class="controls">
	<button class="edit" onclick={() => (editing = !editing)}>
		{editing ? 'Done' : 'Edit'}
	</button>
	<Segmented label="Collision" options={['push', 'swap', 'none']} bind:value={collision} />
	<Segmented label="Reflow" options={['live', 'settle', 'drop']} bind:value={reflow} />
	<button
		class="switch"
		role="switch"
		aria-checked={compact}
		onclick={() => (compact = !compact)}
	>
		<span class="track" class:on={compact}>
			<span class="thumb"></span>
		</span>
		Compact
	</button>
</div>

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.25rem;
		margin-bottom: 1rem;
		font-size: 0.875rem;
	}

	.edit {
		padding: 0.375rem 1rem;
		font: inherit;
		font-weight: 500;
		color: white;
		background: #6366f1;
		border: none;
		border-radius: 9999px;
		cursor: pointer;
	}

	.switch {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0;
		font: inherit;
		color: inherit;
		background: none;
		border: none;
		cursor: pointer;
	}

	.track {
		box-sizing: border-box;
		display: flex;
		align-items: center;
		width: 2.5rem;
		height: 1.5rem;
		padding: 0.125rem;
		background: color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 9999px;
		transition: background-color 0.15s;
	}

	.track.on {
		background: #22c55e;
	}

	.thumb {
		width: 1.25rem;
		height: 1.25rem;
		background: white;
		border-radius: 50%;
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
		transition: transform 0.15s;
	}

	.track.on .thumb {
		transform: translateX(1rem);
	}
</style>
