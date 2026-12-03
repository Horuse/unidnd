<script lang="ts">
	import { untrack } from 'svelte'

	type Mood = 'happy' | 'wow' | 'sleepy' | 'wink'

	interface Props {
		color: string
		mood?: Mood
		from?: Mood
		look?: boolean
		pop?: boolean
		size?: number
	}

	let { color, mood = 'happy', from, look = false, pop = false, size = 88 }: Props = $props()

	let shown = $state<Mood>(untrack(() => from ?? mood))

	$effect(() => {
		const next = mood
		if (shown === next) return
		let second = 0
		const first = requestAnimationFrame(() => {
			second = requestAnimationFrame(() => (shown = next))
		})
		return () => {
			cancelAnimationFrame(first)
			cancelAnimationFrame(second)
		}
	})

	let face = $state<SVGSVGElement>()
	let held = $state(untrack(() => pop))

	$effect(() => {
		if (!pop) return
		held = true
		const timer = setTimeout(() => (held = false), 600)
		return () => clearTimeout(timer)
	})
	let gaze = $state({ x: 0, y: 0 })

	$effect(() => {
		if (!look || !face) return
		const element = face
		const follow = (event: PointerEvent) => {
			const rect = element.getBoundingClientRect()
			const dx = event.clientX - (rect.left + rect.width / 2)
			const dy = event.clientY - (rect.top + rect.height / 2)
			const distance = Math.hypot(dx, dy) || 1
			const reach = Math.min(1, distance / 160)
			gaze = { x: (dx / distance) * reach, y: (dy / distance) * reach }
		}
		window.addEventListener('pointermove', follow)
		return () => window.removeEventListener('pointermove', follow)
	})
</script>

<svg
	bind:this={face}
	class="mascot-face"
	class:held
	style:--gx={`${gaze.x * 5}px`}
	style:--gy={`${gaze.y * 4}px`}
	width={size}
	height={size}
	viewBox="0 0 140 140"
	aria-hidden="true"
	data-mood={mood}
>
	<g class="inner" class:pop>
		<rect class="body" width="140" height="140" rx="36" fill={color} />
		<g class="layer" class:on={shown === 'sleepy'}>
			<path
				d="M28 58q14 12 28 0M84 58q14 12 28 0"
				fill="none"
				stroke="#161b3d"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<path
				d="M54 96q16 12 32 0"
				fill="none"
				stroke="#161b3d"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<text
				class="zzz"
				x="104"
				y="34"
				font-size="22"
				font-weight="700"
				fill="#161b3d"
				opacity="0.7">z</text
			>
			<text
				class="zzz late"
				x="116"
				y="20"
				font-size="16"
				font-weight="700"
				fill="#161b3d"
				opacity="0.5">z</text
			>
		</g>
		<g class="layer" class:on={shown === 'wow'}>
			<circle cx="42" cy="56" r="17" fill="#fff" />
			<circle cx="98" cy="56" r="17" fill="#fff" />
			<circle class="pupil" cx="44" cy="58" r="9" fill="#161b3d" />
			<circle class="pupil" cx="100" cy="58" r="9" fill="#161b3d" />
			<ellipse cx="70" cy="102" rx="12" ry="16" fill="#161b3d" />
		</g>
		<g class="layer" class:on={shown === 'wink'}>
			<path
				d="M28 58q14 12 28 0"
				fill="none"
				stroke="#161b3d"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<circle cx="98" cy="56" r="14" fill="#fff" />
			<circle class="pupil" cx="101" cy="59" r="7" fill="#161b3d" />
			<path d="M42 86h56c0 36-56 36-56 0z" fill="#161b3d" />
		</g>
		<g class="layer" class:on={shown === 'happy'}>
			<circle cx="42" cy="56" r="14" fill="#fff" />
			<circle cx="98" cy="56" r="14" fill="#fff" />
			<circle class="pupil" cx="45" cy="59" r="7" fill="#161b3d" />
			<circle class="pupil" cx="101" cy="59" r="7" fill="#161b3d" />
			<path d="M42 86h56c0 36-56 36-56 0z" fill="#161b3d" />
		</g>
	</g>
</svg>

<style>
	.layer {
		opacity: 0;
		transform: scale(0.94);
		transform-origin: 70px 70px;
		transition:
			opacity 280ms ease,
			transform 280ms ease;
	}
	.layer.on {
		opacity: 1;
		transform: none;
	}
	.pupil {
		transform: translate(var(--gx, 0), var(--gy, 0));
		transition: transform 120ms ease-out;
	}
	.zzz {
		animation: float 2.4s ease-in-out infinite;
	}
	.zzz.late {
		animation-delay: 1.2s;
	}
	@keyframes float {
		50% {
			transform: translateY(-5px);
			opacity: 0.25;
		}
	}
	.inner {
		transform-box: fill-box;
		transform-origin: center;
	}
	.pop {
		animation: pop 420ms cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	@keyframes pop {
		0% {
			transform: scale(0.85, 1.12);
		}
		100% {
			transform: none;
		}
	}
	.body {
		transition: fill 280ms ease;
	}
	.mascot-face {
		display: block;
		transition: transform 200ms ease;
	}
	.mascot-face.held,
	:global(.mascot:hover) .mascot-face {
		transform: rotate(-6deg) scale(1.06);
	}
</style>
