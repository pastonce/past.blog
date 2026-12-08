export function isChristmasSeason(date: Date) {
	const month = date.getMonth()
	const day = date.getDate()
	return (month === 11 && day >= 18) || (month === 0 && day === 1)
}

export function snowWeather(hour: number) {
	const cold = (1 + Math.cos(((hour - 3) * Math.PI) / 12)) / 2
	return {
		density: 0.12 + 0.88 * cold ** 1.6,
		// 地上的薄雪在清晨最厚，白天随当地时间消退。
		cover: Math.max(0, 0.43 + 0.45 * Math.cos(((hour - 6) * Math.PI) / 12)),
		melt: 1 / (1800 + 14400 * cold)
	}
}

export class Snowpack {
	private deposits: Float32Array
	private next: Float32Array
	private profile: Float32Array
	private edge: Float32Array
	private settledAt: number

	constructor(
		readonly columns: number,
		readonly limit: number,
		phase: number,
		ledge: boolean,
		time: number,
		previous?: Snowpack
	) {
		this.deposits = new Float32Array(columns)
		this.next = new Float32Array(columns)
		this.profile = new Float32Array(columns)
		this.edge = new Float32Array(columns)
		this.settledAt = time
		for (let index = 0; index < columns; index++) {
			const x = index / (columns - 1)
			this.profile[index] = 0.59 + 0.19 * Math.sin(x * 16 + phase) + 0.13 * Math.sin(x * 37 - phase) + 0.07 * Math.sin(x * 72 + phase)
			this.edge[index] = ledge ? Math.min(1, Math.min(x, 1 - x) * 8) : 1
			if (previous) this.deposits[index] = this.sample(previous.deposits, x)
		}
	}

	private sample(values: Float32Array, fraction: number) {
		const position = Math.min(1, Math.max(0, fraction)) * (values.length - 1)
		const left = Math.floor(position)
		const right = Math.min(left + 1, values.length - 1)
		return values[left] + (values[right] - values[left]) * (position - left)
	}

	depth(index: number, cover: number) {
		return Math.min(this.limit, this.limit * cover * this.profile[index] + this.deposits[index]) * this.edge[index]
	}

	height(fraction: number, cover: number) {
		const position = Math.min(1, Math.max(0, fraction)) * (this.columns - 1)
		const left = Math.floor(position)
		const right = Math.min(left + 1, this.columns - 1)
		const depth = this.depth(left, cover)
		return depth + (this.depth(right, cover) - depth) * (position - left)
	}

	deposit(fraction: number, mass: number) {
		const position = fraction * (this.columns - 1)
		const start = Math.max(0, Math.ceil(position - 2))
		const end = Math.min(this.columns - 1, Math.floor(position + 2))
		for (let index = start; index <= end; index++) {
			const weight = 1 - Math.abs(index - position) / 2
			this.deposits[index] = Math.min(this.limit, this.deposits[index] + mass * weight)
		}
	}

	settle(time: number, melt: number) {
		const elapsed = time - this.settledAt
		if (elapsed <= 0) return
		this.settledAt = time
		const remaining = Math.exp(-elapsed * melt)
		const spread = 0.48 * (1 - Math.exp(-elapsed / 32))
		for (let index = 0; index < this.columns; index++) {
			const depth = this.deposits[index]
			const neighbors = ((this.deposits[index - 1] ?? depth) + (this.deposits[index + 1] ?? depth)) / 2
			this.next[index] = (depth + (neighbors - depth) * spread) * remaining
		}
		const previous = this.deposits
		this.deposits = this.next
		this.next = previous
	}
}
