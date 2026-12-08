import type { Snowpack } from './snowpack'

export interface SnowLine {
	x: number
	y: number
	width: number
	curve?: (fraction: number) => number
}

interface SnowLedge extends SnowLine {
	axisX: number
	axisY: number
	photo?: SnowLine & { canvas: HTMLCanvasElement; height: number }
}

export interface SnowShelf extends SnowLedge {
	pack: Snowpack
	left: number
	right: number
	top: number
}

function pixels(value: string, size: number) {
	if (value.includes('infinity')) return 1e9
	return (parseFloat(value) || 0) * (value.endsWith('%') ? size / 100 : 1)
}

function readRadius(value: string, width: number, height: number) {
	const [x, y = x] = value.trim().split(/\s+/)
	return { x: pixels(x, width), y: pixels(y, height) }
}

function cornerDrop(distance: number, radiusX: number, radiusY: number, shape: string) {
	if (distance >= radiusX || !radiusY) return 0
	const power = shape === 'squircle' || shape === 'superellipse(2)' ? 4 : 2
	const across = 1 - distance / radiusX
	return radiusY * (1 - Math.max(0, 1 - across ** power) ** (1 / power))
}

function roundedLedge(anchor: HTMLElement, rect: DOMRect, style: CSSStyleDeclaration): SnowLedge {
	const w = anchor.offsetWidth || rect.width
	const h = anchor.offsetHeight || rect.height
	const tl = readRadius(style.borderTopLeftRadius, w, h)
	const tr = readRadius(style.borderTopRightRadius, w, h)
	const bl = readRadius(style.borderBottomLeftRadius, w, h)
	const br = readRadius(style.borderBottomRightRadius, w, h)
	// CSS reduces all four radii together when the arcs overlap, as on rounded-full buttons.
	const factor = Math.min(1, w / (tl.x + tr.x), w / (bl.x + br.x), h / (tl.y + bl.y), h / (tr.y + br.y))
	const scaleX = (factor * rect.width) / w
	const scaleY = (factor * rect.height) / h
	const inset = (radius: number) => Math.min(rect.width * 0.24, Math.max(5, radius * scaleX * 0.31))
	const left = inset(tl.x)
	const right = inset(tr.x)
	const width = rect.width - left - right
	const leftShape = style.getPropertyValue('corner-top-left-shape')
	const rightShape = style.getPropertyValue('corner-top-right-shape')
	return {
		x: rect.left + left,
		y: rect.top,
		width,
		axisX: 1,
		axisY: 0,
		curve: fraction =>
			cornerDrop(left + width * fraction, tl.x * scaleX, tl.y * scaleY, leftShape) +
			cornerDrop(right + width * (1 - fraction), tr.x * scaleX, tr.y * scaleY, rightShape)
	}
}

function photoLedge(canvas: HTMLCanvasElement, transform: string): SnowLedge | undefined {
	const width = canvas.clientWidth
	const height = canvas.clientHeight
	if (!width || !height) return
	const matrix = transform === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform)
	const axisLength = Math.hypot(matrix.a, matrix.b)
	if (!axisLength) return

	const cosine = matrix.a / axisLength
	const sine = matrix.b / axisLength
	const rect = canvas.getBoundingClientRect()
	const scale = rect.width / (Math.abs(cosine) * width + Math.abs(sine) * height)
	if (!scale) return
	const axisX = cosine * scale
	const axisY = sine * scale
	const base = height - 1
	const rise = base - height / 2
	// The snow is painted in the frame's coordinates. Project its ledge into the viewport for collisions.
	return {
		x: rect.left + rect.width / 2 - (axisX * width) / 2 - axisY * rise,
		y: rect.top + rect.height / 2 - (axisY * width) / 2 + axisX * rise,
		width,
		axisX,
		axisY,
		photo: { canvas, x: 0, y: base, width, height }
	}
}

export function measureSnowLedge(anchor: HTMLElement, rect: DOMRect) {
	const style = getComputedStyle(anchor)
	if (anchor.dataset.snowSurface !== 'photo') return roundedLedge(anchor, rect, style)
	const canvas = anchor.querySelector<HTMLCanvasElement>('canvas[data-snow-photo]')
	return canvas ? photoLedge(canvas, style.transform) : undefined
}

export function positionSnowpack(ledge: SnowLedge, pack: Snowpack): SnowShelf {
	const { x, y, width, axisX, axisY } = ledge
	const reach = Math.abs(axisY) * pack.limit
	return {
		...ledge,
		pack,
		left: Math.min(x, x + axisX * width) - reach,
		right: Math.max(x, x + axisX * width) + reach,
		top: Math.min(y, y + axisY * width) - Math.hypot(axisX, axisY) * pack.limit
	}
}

export function catchSnow(shelves: SnowShelf[], fromX: number, fromY: number, toX: number, toY: number, cover: number) {
	let landing: { pack: Snowpack; fraction: number } | undefined
	let first = Infinity
	const left = Math.min(fromX, toX)
	const right = Math.max(fromX, toX)
	for (const shelf of shelves) {
		if (shelf.top > toY) break
		if (right < shelf.left || left > shelf.right) continue
		const { x, y, width, axisX, axisY, pack, curve } = shelf
		const inverseScale = 1 / (axisX * axisX + axisY * axisY)
		const start = (((fromX - x) * axisX + (fromY - y) * axisY) * inverseScale) / width
		const end = (((toX - x) * axisX + (toY - y) * axisY) * inverseScale) / width
		if (Math.max(start, end) <= 0 || Math.min(start, end) >= 1) continue
		const startY = ((fromY - y) * axisX - (fromX - x) * axisY) * inverseScale
		const endY = ((toY - y) * axisX - (toX - x) * axisY) * inverseScale
		const distance = (fraction: number, height: number) => height - (curve?.(Math.max(0, Math.min(1, fraction))) ?? 0) + pack.height(fraction, cover)
		const before = distance(start, startY)
		const after = distance(end, endY)
		if (before > 0 || after < 0 || before === after) continue
		const hit = -before / (after - before)
		const fraction = start + (end - start) * hit
		if (fraction > 0 && fraction < 1 && hit < first) {
			first = hit
			landing = { pack, fraction }
		}
	}
	return landing
}
