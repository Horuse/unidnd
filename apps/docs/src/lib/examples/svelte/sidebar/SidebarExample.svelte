<script lang="ts">
	import {
		DndProvider,
		DomDnd,
		Draggable,
		Droppable,
		dwell,
		list,
		moveBetween,
		moveItem
	} from '@unidnd/svelte'
	import { slide } from 'svelte/transition'

	interface Channel {
		id: string
		name: string
	}

	interface Category {
		id: string
		title: string
		collapsed: boolean
	}

	let categories = $state<Category[]>([
		{ id: 'info', title: 'Information', collapsed: false },
		{ id: 'text', title: 'Text channels', collapsed: false },
		{ id: 'voice', title: 'Voice channels', collapsed: false },
		{ id: 'archive', title: 'Archive', collapsed: true }
	])

	let channels = $state<Record<string, Channel[]>>({
		info: [
			{ id: 'c1', name: 'welcome' },
			{ id: 'c2', name: 'rules' }
		],
		text: [
			{ id: 'c3', name: 'general' },
			{ id: 'c4', name: 'random' },
			{ id: 'c5', name: 'showcase' },
			{ id: 'c6', name: 'help' }
		],
		voice: [
			{ id: 'c7', name: 'lounge' },
			{ id: 'c8', name: 'standup' }
		],
		archive: [{ id: 'c9', name: 'old-announcements' }]
	})

	let next = 10

	const dnd = new DomDnd()

	function addChannel(categoryId: string) {
		const id = `c${next++}`
		channels[categoryId] = [
			...(channels[categoryId] ?? []),
			{ id, name: `channel-${next - 1}` }
		]
	}

	function removeChannel(categoryId: string, id: string) {
		channels[categoryId] = (channels[categoryId] ?? []).filter((c) => c.id !== id)
	}
</script>

<DndProvider {dnd}>
	<div class="sidebar">
		<Droppable
			id="sidebar"
			strategy={list()}
			accepts="category"
			class="sidebar-categories"
			ondrop={({ item, to }) =>
				(categories = moveItem(categories, { id: item.id, index: to.place.index }))}
		>
			{#each categories as category, categoryIndex (category.id)}
				<Draggable id={category.id} index={categoryIndex} type="category">
					<section class="category">
						<header
							class="header"
							{@attach (element) =>
								dwell(dnd, element, {
									accepts: (item) => item.type === 'channel',
									onDwell: () => (category.collapsed = false)
								})}
						>
							<button
								type="button"
								class="toggle"
								aria-label={category.collapsed ? 'Expand' : 'Collapse'}
								onclick={() => (category.collapsed = !category.collapsed)}
							>
								{category.collapsed ? '▸' : '▾'}
							</button>
							<h3 data-unidnd-handle class="title">
								{category.title}
							</h3>
							<button
								type="button"
								class="add"
								aria-label="Add channel"
								onclick={() => {
									category.collapsed = false
									addChannel(category.id)
								}}
							>
								+
							</button>
						</header>
						{#if !category.collapsed}
							<div transition:slide={{ duration: 200 }}>
								<Droppable
									id={category.id}
									strategy={list()}
									accepts="channel"
									class="sidebar-channels"
									ondrop={({ item, to }) =>
										(channels = moveBetween(channels, {
											id: item.id,
											to: category.id,
											index: to.place.index
										}))}
								>
									{#each channels[category.id] ?? [] as channel, channelIndex (channel.id)}
										<Draggable
											id={channel.id}
											index={channelIndex}
											type="channel"
										>
											<div class="channel">
												<span class="hash">#</span>
												<span class="name">{channel.name}</span>
												<button
													type="button"
													class="remove"
													aria-label="Remove channel"
													onclick={() =>
														removeChannel(category.id, channel.id)}
												>
													×
												</button>
											</div>
										</Draggable>
									{/each}
								</Droppable>
							</div>
						{/if}
					</section>
				</Draggable>
			{/each}
		</Droppable>
	</div>
</DndProvider>

<style>
	.sidebar {
		box-sizing: border-box;
		width: 16rem;
		margin-inline: auto;
		padding: 0.5rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1rem;
	}

	:global(.sidebar-categories) {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.category {
		padding-bottom: 0.25rem;
	}

	.header {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.375rem 0.25rem;
	}

	.toggle,
	.add,
	.remove {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 1.25rem;
		height: 1.25rem;
		padding: 0;
		font: inherit;
		color: inherit;
		background: none;
		border: none;
		opacity: 0.6;
		cursor: pointer;
	}

	.toggle {
		font-size: 0.75rem;
	}

	.add {
		font-size: 1rem;
		line-height: 1;
	}

	.toggle:hover,
	.add:hover,
	.remove:hover {
		opacity: 1;
	}

	.title {
		flex: 1;
		margin: 0;
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		opacity: 0.6;
		cursor: grab;
		user-select: none;
	}

	:global(.sidebar-channels) {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		min-height: 2.25rem;
	}

	.channel {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: 2rem;
		padding-inline: 0.5rem;
		font-size: 0.875rem;
		border-radius: 0.375rem;
		user-select: none;
	}

	.channel:hover {
		background: color-mix(in oklab, currentColor 10%, transparent);
	}

	.hash {
		opacity: 0.6;
	}

	.name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.remove {
		display: none;
	}

	.channel:hover .remove {
		display: flex;
	}
</style>
