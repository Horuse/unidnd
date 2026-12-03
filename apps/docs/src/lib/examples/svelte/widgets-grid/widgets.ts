export interface Widget {
	id: string
	title: string
	icon: string
	col: number
	row: number
	w: number
	h: number
	color: string
}

export const initialWidgets: Widget[] = [
	{
		id: 'clock',
		title: 'Clock',
		icon: '🕒',
		col: 0,
		row: 0,
		w: 2,
		h: 2,
		color: 'linear-gradient(135deg,#6366f1,#8b5cf6)'
	},
	{
		id: 'weather',
		title: 'Weather',
		icon: '⛅',
		col: 2,
		row: 0,
		w: 2,
		h: 1,
		color: 'linear-gradient(135deg,#0ea5e9,#22d3ee)'
	},
	{
		id: 'mail',
		title: 'Mail',
		icon: '✉️',
		col: 2,
		row: 1,
		w: 1,
		h: 1,
		color: 'linear-gradient(135deg,#22c55e,#4ade80)'
	},
	{
		id: 'music',
		title: 'Music',
		icon: '🎵',
		col: 3,
		row: 1,
		w: 1,
		h: 1,
		color: 'linear-gradient(135deg,#ec4899,#f43f5e)'
	},
	{
		id: 'calendar',
		title: 'Calendar',
		icon: '📅',
		col: 0,
		row: 2,
		w: 4,
		h: 1,
		color: 'linear-gradient(135deg,#f59e0b,#f97316)'
	},
	{
		id: 'notes',
		title: 'Notes',
		icon: '📝',
		col: 0,
		row: 3,
		w: 1,
		h: 2,
		color: 'linear-gradient(135deg,#eab308,#facc15)'
	},
	{
		id: 'photos',
		title: 'Photos',
		icon: '🖼️',
		col: 2,
		row: 3,
		w: 2,
		h: 2,
		color: 'linear-gradient(135deg,#14b8a6,#2dd4bf)'
	}
]

export const initialLibrary: Widget[] = [
	{
		id: 'battery',
		title: 'Battery',
		icon: '🔋',
		col: 0,
		row: 0,
		w: 1,
		h: 1,
		color: 'linear-gradient(135deg,#ef4444,#f87171)'
	},
	{
		id: 'stocks',
		title: 'Stocks',
		icon: '📈',
		col: 0,
		row: 0,
		w: 2,
		h: 1,
		color: 'linear-gradient(135deg,#475569,#64748b)'
	},
	{
		id: 'maps',
		title: 'Maps',
		icon: '🗺️',
		col: 0,
		row: 0,
		w: 2,
		h: 2,
		color: 'linear-gradient(135deg,#10b981,#84cc16)'
	}
]
