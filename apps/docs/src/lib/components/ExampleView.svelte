<script lang="ts">
	import { onMount } from 'svelte'

	import { svelteExampleFor } from '../examples'
	import { change, describe, reset, revision, settings } from '../playground/settings.svelte'

	let { slug }: { slug: string } = $props()

	const example = $derived(svelteExampleFor(slug))
	let open = $state(false)
	const code = $derived((void revision.value, describe()))

	onMount(() => {
		document.body.dataset.hydrated = 'true'
		reset()
	})

	const number =
		'w-20 rounded-lg border bg-background px-2 py-1 text-right font-mono text-xs text-foreground'

	let copied = $state(false)

	async function copy() {
		await navigator.clipboard.writeText(code)
		copied = true
		setTimeout(() => (copied = false), 1500)
	}

	const previews = [
		['default', 'Default'],
		['fade', 'Fade'],
		['slide', 'Slide']
	] as const
	const geometries = [
		['default', 'Default'],
		['cells', 'Cells'],
		['halves', 'Halves']
	] as const
	const scrolls = [
		['default', 'Default'],
		['keep', 'Keeps scrolling'],
		['stop', 'Stops']
	] as const
</script>

{#if example}
	{@const Example = example.component}
	<div class="mb-3 rounded-xl border bg-card">
		<button
			type="button"
			class="flex w-full items-center justify-between px-4 py-2 text-sm"
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			<span class="font-medium">Settings</span>
			<span class="text-muted-foreground">{open ? '▾' : '▸'}</span>
		</button>
		{#if open}
			<div class="grid gap-5 border-t p-4 md:grid-cols-2" data-playground>
				{#snippet segmented(
					label: string,
					options: readonly (readonly [string, string])[],
					current: string,
					pick: (value: string) => void
				)}
					<div class="flex flex-col gap-2">
						<span class="text-xs text-muted-foreground">{label}</span>
						<div
							class="flex w-fit gap-1 rounded-xl border p-1"
							role="radiogroup"
							aria-label={label}
						>
							{#each options as [value, text] (value)}
								<button
									type="button"
									role="radio"
									aria-checked={current === value}
									class="rounded-lg px-3 py-1 text-xs font-medium transition-colors {current ===
									value
										? 'bg-accent text-foreground'
										: 'text-muted-foreground hover:text-foreground'}"
									onclick={() => pick(value)}
								>
									{text}
								</button>
							{/each}
						</div>
					</div>
				{/snippet}
				<section class="flex flex-col gap-4">
					<h3 class="text-xs font-semibold tracking-wider uppercase">Behavior</h3>
					{@render segmented('Zone geometry', geometries, settings.geometry, (value) =>
						change({ geometry: value as typeof settings.geometry })
					)}
					{@render segmented('Preview mode', previews, settings.preview, (value) =>
						change({ preview: value as typeof settings.preview })
					)}
				</section>
				<section class="flex flex-col gap-4">
					<h3 class="text-xs font-semibold tracking-wider uppercase">Scroll</h3>
					{@render segmented(
						'Auto scroll on release',
						scrolls,
						settings.scroll,
						(value) => change({ scroll: value as typeof settings.scroll })
					)}
					<div class="flex gap-6">
						<label class="flex flex-col gap-2 text-xs text-muted-foreground">
							Max scroll speed
							<input
								class={number}
								type="number"
								min="1"
								max="100"
								placeholder="30"
								value={settings.maxSpeed ?? ''}
								onchange={(e) =>
									change({
										maxSpeed: e.currentTarget.value
											? Number(e.currentTarget.value)
											: null
									})}
							/>
						</label>
						<label class="flex flex-col gap-2 text-xs text-muted-foreground">
							Edge zone ratio
							<input
								class={number}
								type="number"
								min="0.05"
								max="0.5"
								step="0.05"
								placeholder="0.3"
								value={settings.zoneRatio ?? ''}
								onchange={(e) =>
									change({
										zoneRatio: e.currentTarget.value
											? Number(e.currentTarget.value)
											: null
									})}
							/>
						</label>
					</div>
				</section>
				<section class="flex flex-col gap-4">
					<h3 class="text-xs font-semibold tracking-wider uppercase">Debug</h3>
					<label class="flex items-center gap-2 text-sm">
						<input
							type="checkbox"
							checked={settings.debug}
							onchange={(e) => change({ debug: e.currentTarget.checked })}
						/>
						Debug zones
					</label>
				</section>
				<div
					class="col-span-full flex items-start justify-between gap-4 rounded-xl border bg-background p-3"
				>
					<pre
						class="min-w-0 flex-1 overflow-x-auto font-mono text-xs text-muted-foreground"
						data-playground-code>{code ||
							'No changes. The example uses its own options.'}</pre>
					<div class="flex shrink-0 gap-1">
						<button
							type="button"
							class="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							disabled={!code}
							onclick={copy}
						>
							{copied ? 'Copied' : 'Copy'}
						</button>
						<button
							type="button"
							class="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							onclick={reset}
						>
							Reset
						</button>
					</div>
				</div>
			</div>
		{/if}
	</div>
	{#key revision.value}
		<div
			class="flex min-h-64 w-full flex-col bg-card rounded-xl border p-4 lg:p-8"
			data-example
		>
			<Example />
		</div>
	{/key}
{/if}
