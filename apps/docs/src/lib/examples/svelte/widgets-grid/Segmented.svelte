<script lang="ts" generics="T extends string">
	let {
		label,
		options,
		value = $bindable()
	}: { label: string; options: T[]; value: T } = $props()
</script>

<div class="segmented">
	<span class="label">{label}</span>
	<div class="options" role="radiogroup" aria-label={label}>
		{#each options as option (option)}
			<button
				class="option"
				class:active={value === option}
				role="radio"
				aria-checked={value === option}
				onclick={() => (value = option)}
			>
				{option}
			</button>
		{/each}
	</div>
</div>

<style>
	.segmented {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.label {
		opacity: 0.6;
	}

	.options {
		display: flex;
		padding: 0.125rem;
		background: color-mix(in oklab, currentColor 10%, transparent);
		border-radius: 9999px;
	}

	.option {
		padding: 0.25rem 0.75rem;
		font: inherit;
		color: inherit;
		background: none;
		border: none;
		border-radius: 9999px;
		opacity: 0.6;
		cursor: pointer;
		transition: background-color 0.15s;
	}

	.option.active {
		font-weight: 500;
		background: color-mix(in oklab, currentColor 18%, transparent);
		opacity: 1;
	}
</style>
