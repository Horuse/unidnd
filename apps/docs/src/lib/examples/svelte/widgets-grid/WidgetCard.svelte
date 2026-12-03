<script lang="ts">
	import type { Widget } from './widgets'

	let {
		widget,
		jiggle = false,
		delay = 0,
		editing = false,
		ghost = false,
		onremove
	}: {
		widget: Widget
		jiggle?: boolean
		delay?: number
		editing?: boolean
		ghost?: boolean
		onremove?: () => void
	} = $props()
</script>

<div
	class="widget"
	class:widget--jiggle={jiggle}
	class:widget--ghost={ghost}
	style="background: {widget.color}; --jiggle-delay: {delay}s"
>
	{#if editing}
		<button
			class="widget__remove"
			aria-label="Remove {widget.title}"
			data-unidnd-no-drag
			onclick={onremove}
		>
			−
		</button>
	{/if}
	<span class="icon">{widget.icon}</span>
	<span class="title">{widget.title}</span>
</div>

<style>
	.icon {
		font-size: 1.5rem;
	}

	.title {
		font-size: 0.875rem;
		font-weight: 600;
	}

	.widget {
		position: relative;
		display: flex;
		height: 100%;
		flex-direction: column;
		justify-content: space-between;
		border-radius: 22px;
		padding: 12px;
		color: white;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
		cursor: grab;
		user-select: none;
	}

	.widget--jiggle {
		animation: jiggle 0.28s ease-in-out infinite alternate;
		animation-delay: var(--jiggle-delay);
	}

	@keyframes jiggle {
		from {
			rotate: -1.2deg;
		}
		to {
			rotate: 1.2deg;
		}
	}

	.widget--ghost {
		box-shadow:
			0 18px 40px rgba(0, 0, 0, 0.35),
			0 0 0 3px rgba(255, 255, 255, 0.9);
	}

	.widget__remove {
		position: absolute;
		top: -8px;
		left: -8px;
		z-index: 1;
		width: 24px;
		height: 24px;
		border-radius: 9999px;
		background: #e5e7eb;
		color: #111827;
		font-weight: 700;
		line-height: 22px;
		text-align: center;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
		cursor: pointer;
	}
</style>
