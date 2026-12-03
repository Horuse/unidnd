<script lang="ts">
	import type { Widget } from './widgets'

	let { widget, ghost = false }: { widget: Widget; ghost?: boolean } = $props()
</script>

<div class="library-item" class:library-item--ghost={ghost} style="background: {widget.color}">
	<span class="icon">{widget.icon}</span>
	<span class="title">{widget.title}</span>
	<span class="size">{widget.w}×{widget.h}</span>
</div>

<style>
	.icon {
		font-size: 1.25rem;
	}

	.title {
		font-size: 0.875rem;
		font-weight: 600;
	}

	.size {
		margin-left: auto;
		font-size: 0.75rem;
		opacity: 0.8;
	}

	.library-item {
		display: flex;
		align-items: center;
		gap: 8px;
		border-radius: 14px;
		padding: 10px 12px;
		color: white;
		cursor: grab;
		user-select: none;
	}

	.library-item--ghost {
		height: 100%;
		box-shadow: 0 12px 28px rgba(0, 0, 0, 0.3);
	}
</style>
