import { rand } from './utils'
import { Snowpack, snowWeather } from './snowpack'
import { catchSnow, measureSnowLedge, positionSnowpack, type SnowLine, type SnowShelf } from './snow-ledge'

const CRYSTALS = ['/images/christmas/snowflake/1.webp', '/images/christmas/snowflake/2.webp', '/images/christmas/snowflake/3.webp']
const SURFACES = '.card, [data-snow-surface]'
const PREVIEW_DAY_SECONDS = 100
const MAX_SHELF_DEPTH = 13
const MAX_POINTER_WIND = 76
type SnowColors = [crest: string, middle: string, rim: string]

interface Flake {
	x: number
	y: number
	speed: number
	phase: number
	radius: number
	opacity: number
	crystal: number
	catchOnShelf: boolean
}

function createFlake(width: number, height: number, foreground: boolean): Flake {
	const crystal = foreground && Math.random() < 0.14 ? Math.floor(rand(0, CRYSTALS.length)) : -1
	return {
		x: rand(0, width),
		y: rand(0, height),
		speed: foreground ? rand(44, 92) : rand(23, 57),
		phase: rand(0, 2 * Math.PI),
		radius: crystal >= 0 ? rand(4.8, 8.8) : foreground ? rand(1.6, 3.7) : rand(0.9, 2.6),
		opacity: foreground ? rand(0.56, 0.85) : rand(0.38, 0.67),
		crystal,
		catchOnShelf: foreground && Math.random() < 0.76
	}
}

function createPowder() {
	const sprite = document.createElement('canvas')
	sprite.width = sprite.height = 32
	const context = sprite.getContext('2d')
	if (!context) return sprite
	const ink = context.createRadialGradient(16, 16, 2, 16, 16, 15)
	ink.addColorStop(0, '#fcffff')
	ink.addColorStop(0.54, '#eaf5fd')
	ink.addColorStop(0.79, '#9ab7d5a6')
	ink.addColorStop(1, '#a7c6e200')
	context.fillStyle = ink
	context.fillRect(0, 0, 32, 32)
	return sprite
}

function paintPack(context: CanvasRenderingContext2D, line: SnowLine, pack: Snowpack, cover: number, colors: SnowColors, opacity: number) {
	const { x, y, width, curve } = line
	const last = pack.columns - 1
	const step = width / last
	const bed = (index: number) => y + (curve?.(index / last) ?? 0)
	const bottom = (index: number) => bed(index) + Math.min(0.65, pack.depth(index, cover) * 0.25)
	let peak = pack.depth(0, cover)
	let previous = bed(0) - peak
	let highest = previous
	let lowest = bed(0)
	context.beginPath()
	context.moveTo(x, previous)
	for (let index = 1; index <= last; index++) {
		const depth = pack.depth(index, cover)
		const floor = bed(index)
		const crest = floor - depth
		context.quadraticCurveTo(x + (index - 1) * step, previous, x + (index - 0.5) * step, (previous + crest) / 2)
		previous = crest
		peak = Math.max(peak, depth)
		highest = Math.min(highest, crest)
		lowest = Math.max(lowest, floor)
	}
	if (peak < 0.24) return
	context.lineTo(x + width, previous)
	if (curve) {
		let edge = bottom(last)
		context.lineTo(x + width, edge)
		for (let index = last - 1; index >= 0; index--) {
			const next = bottom(index)
			context.quadraticCurveTo(x + (index + 1) * step, edge, x + (index + 0.5) * step, (edge + next) / 2)
			edge = next
		}
		context.lineTo(x, edge)
	} else {
		context.lineTo(x + width, y + 0.6)
		context.lineTo(x, y + 0.6)
	}
	context.closePath()
	const fill = context.createLinearGradient(0, highest, 0, lowest + 0.65)
	fill.addColorStop(0, colors[0])
	fill.addColorStop(0.55, colors[1])
	fill.addColorStop(1, colors[2])
	context.globalAlpha = opacity * Math.min(1, peak / 1.3)
	context.fillStyle = fill
	context.fill()
	context.globalAlpha = 1
}

export function startSnowfall(scene: HTMLElement, rearCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement, preview: boolean) {
	const rear = rearCanvas.getContext('2d')
	const front = frontCanvas.getContext('2d')
	if (!rear || !front) return

	const events = new AbortController()
	const { signal } = events
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
	const powder = createPowder()
	const crystals = CRYSTALS.map(src => {
		const image = new Image()
		image.addEventListener('load', requestPaint, { once: true, signal })
		image.src = src
		return image
	})
	const shelfPacks = new WeakMap<HTMLElement, Snowpack>()
	const timeScale = preview ? (24 * 60 * 60) / PREVIEW_DAY_SECONDS : 1
	let width = 0
	let height = 0
	let ratio = 0
	let ground: (SnowLine & { pack: Snowpack }) | undefined
	let shelves: SnowShelf[] = []
	let flakes: Flake[] = []
	let frameId = 0
	let lastFrame: number | undefined
	let nextLayout = 0
	let sizeDirty = true
	let elapsed = 0
	let colors: SnowColors = ['#fcffff', '#f4f7f1', '#eaf1e9']
	let focused = document.hasFocus()
	let pointerWind: number | undefined
	let wind = 7

	function sizeCanvases() {
		const nextWidth = Math.max(1, frontCanvas.clientWidth)
		const nextHeight = Math.max(1, frontCanvas.clientHeight)
		const nextRatio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3_000_000 / (nextWidth * nextHeight)))
		if (width === nextWidth && height === nextHeight && ratio === nextRatio) return

		const previousWidth = width
		const previousHeight = height
		width = nextWidth
		height = nextHeight
		ratio = nextRatio
		for (const canvas of [rearCanvas, frontCanvas]) {
			canvas.width = Math.ceil(width * ratio)
			canvas.height = Math.ceil(height * ratio)
		}
		rear?.setTransform(ratio, 0, 0, ratio, 0, 0)
		front?.setTransform(ratio, 0, 0, ratio, 0, 0)

		const compact = width < 640
		const limit = Math.min(compact ? 28 : 44, height * 0.062)
		const columns = Math.max(13, Math.min(130, Math.ceil(width / 17)))
		ground = { x: 0, y: height, width, pack: new Snowpack(columns, limit, 1.4, false, elapsed * timeScale, ground?.pack) }

		const count = Math.min(compact ? 98 : 285, Math.max(compact ? 54 : 90, Math.round((width * height) / 4900)))
		flakes = Array.from({ length: count }, (_, index) => {
			const flake = flakes[index]
			if (!flake) return createFlake(width, height, index % 2 === 1)
			flake.x *= width / previousWidth
			flake.y *= height / previousHeight
			return flake
		})
	}

	function measureShelves(time: number) {
		const visible: SnowShelf[] = []
		for (const anchor of scene.querySelectorAll<HTMLElement>(SURFACES)) {
			const rect = anchor.getBoundingClientRect()
			const photo = anchor.dataset.snowSurface === 'photo'
			if ((photo ? rect.bottom < 0 : rect.top < -MAX_SHELF_DEPTH) || rect.top >= height + MAX_SHELF_DEPTH) continue
			if (rect.left >= width || rect.right <= 0 || rect.width < 28 || rect.height < 20) continue
			if (anchor.closest('.prose') || anchor.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) continue
			const ledge = measureSnowLedge(anchor, rect)
			if (!ledge) continue
			let pack = shelfPacks.get(anchor)
			if (!pack) {
				const limit = photo ? 6 : Math.min(MAX_SHELF_DEPTH, Math.max(4, rect.height * 0.15))
				const columns = Math.max(13, Math.min(37, Math.ceil(ledge.width / 16)))
				pack = new Snowpack(columns, limit, rand(0, 2 * Math.PI), true, time)
				shelfPacks.set(anchor, pack)
			}
			visible.push(positionSnowpack(ledge, pack))
		}
		return visible.sort((a, b) => a.top - b.top)
	}

	function paintPhoto(shelf: SnowShelf, cover: number, opacity: number) {
		const photo = shelf.photo
		if (!photo) return
		const { canvas, width, height } = photo
		const pixelWidth = Math.ceil(width * ratio)
		const pixelHeight = Math.ceil(height * ratio)
		if (canvas.width !== pixelWidth) canvas.width = pixelWidth
		if (canvas.height !== pixelHeight) canvas.height = pixelHeight
		const context = canvas.getContext('2d')
		if (!context) return
		context.setTransform(ratio, 0, 0, ratio, 0, 0)
		context.clearRect(0, 0, width, height)
		paintPack(context, photo, shelf.pack, cover, colors, opacity)
	}

	function draw(timestamp: number) {
		frameId = 0
		const still = reducedMotion.matches
		if (!still && lastFrame !== undefined && timestamp - lastFrame < 1000 / 45 && nextLayout > timestamp) {
			requestPaint()
			return
		}
		const seconds = still || lastFrame === undefined ? 0 : Math.min(0.08, (timestamp - lastFrame) / 1000)
		lastFrame = timestamp
		elapsed += seconds
		const snowTime = elapsed * timeScale
		const date = new Date()
		const hour = preview ? 4 + (elapsed * 24) / PREVIEW_DAY_SECONDS : date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
		const { cover, density, melt } = snowWeather(hour)
		if (sizeDirty) {
			sizeCanvases()
			sizeDirty = false
		}
		if (timestamp >= nextLayout) {
			shelves = measureShelves(snowTime)
			const dark = document.documentElement.classList.contains('dark')
			colors = ['#fcffff', dark ? '#dfedfc' : '#f4f7f1', getComputedStyle(frontCanvas).color]
			nextLayout = timestamp + 110
		}
		if (!rear || !front || !ground) return

		const quiet = frontCanvas.hasAttribute('data-snow-quiet')
		rear.clearRect(0, 0, width, height)
		front.clearRect(0, 0, width, height)
		ground.pack.settle(snowTime, melt)
		paintPack(front, ground, ground.pack, cover, colors, quiet ? 0.7 : 0.91)
		const shelfOpacity = quiet ? 0.68 : 0.92
		for (const shelf of shelves) {
			// 以同一时刻的雪量绘制新进入视口的卡片，同时补算旧雪的消融。
			shelf.pack.settle(snowTime, melt)
			if (shelf.photo) paintPhoto(shelf, cover, shelfOpacity)
			else paintPack(front, shelf, shelf.pack, cover, colors, shelfOpacity)
		}

		const count = (still ? 0.29 : density) * flakes.length
		if (focused) {
			const target = pointerWind ?? 7 + Math.sin(elapsed * 0.44) * 14
			wind += (target - wind) * (1 - Math.exp(-6 * seconds))
		}
		for (let index = 0; index < count; index++) {
			const flake = flakes[index]
			const weight = Math.min(1, (count - index) / 5)
			const foreground = index % 2 === 1
			const context = foreground ? front : rear
			const fromX = flake.x
			const from = flake.y + flake.radius * 0.55
			flake.phase += seconds * 1.25
			flake.x += (wind + Math.sin(flake.phase) * (9 + flake.radius * 2.9)) * seconds
			flake.y += flake.speed * seconds
			if (flake.x > width + 14) flake.x = -14
			if (flake.x < -14) flake.x = width + 14

			const to = flake.y + flake.radius * 0.55
			const x = flake.x / width
			if (seconds && x >= 0 && x <= 1) {
				const groundY = height - ground.pack.height(x, cover)
				const toGround = Math.max(0, Math.min(1, (groundY - from) / (to - from)))
				const shelf =
					flake.catchOnShelf && toGround > 0 ? catchSnow(shelves, fromX, from, fromX + (flake.x - fromX) * toGround, Math.min(to, groundY), cover) : undefined
				const mass = (0.01 + flake.radius * 0.003) * weight * (preview ? 16 : 1)
				if (shelf) shelf.pack.deposit(shelf.fraction, mass)
				else if (to >= groundY) ground.pack.deposit((fromX + (flake.x - fromX) * toGround) / width, mass)
				if (shelf || to >= groundY) flake.y = -rand(12, 48)
			}
			if (flake.y > height + 14) flake.y = -rand(12, 48)
			const crystal = crystals[flake.crystal]
			context.globalAlpha = flake.opacity * weight * (foreground && quiet ? 0.44 : 1)
			if (crystal?.naturalWidth) {
				context.save()
				context.translate(flake.x, flake.y)
				context.rotate(flake.phase * 0.35)
				context.drawImage(crystal, -flake.radius, -flake.radius, flake.radius * 2, flake.radius * 2)
				context.restore()
			} else {
				const radius = Math.min(flake.radius, 3.7)
				context.drawImage(powder, flake.x - radius, flake.y - radius, radius * 2, radius * 2)
			}
		}
		rear.globalAlpha = front.globalAlpha = 1
		if (!still) requestPaint()
	}

	function requestPaint() {
		if (!signal.aborted && !frameId && !document.hidden) frameId = requestAnimationFrame(draw)
	}

	function refreshLayout() {
		nextLayout = 0
		requestPaint()
	}

	function resize() {
		sizeDirty = true
		refreshLayout()
	}

	function syncMotion() {
		cancelAnimationFrame(frameId)
		frameId = 0
		lastFrame = undefined
		resize()
	}

	function moveWind(event: PointerEvent) {
		if (!focused || document.hidden || event.pointerType !== 'mouse') return
		const across = Math.max(0, Math.min(1, event.clientX / Math.max(1, width || window.innerWidth)))
		pointerWind = (2 * across - 1) * MAX_POINTER_WIND
		if (event.buttons) refreshLayout()
	}

	function focus() {
		focused = true
	}

	function blur() {
		// Keep the last applied wind while this window is visible but inactive.
		focused = false
	}

	const observer = new MutationObserver(refreshLayout)
	observer.observe(scene, { childList: true, subtree: true })
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
	window.addEventListener('scroll', refreshLayout, { capture: true, passive: true, signal })
	window.addEventListener('resize', resize, { signal })
	window.addEventListener('pointermove', moveWind, { passive: true, signal })
	window.addEventListener('focus', focus, { signal })
	window.addEventListener('blur', blur, { signal })
	window.addEventListener('pageshow', syncMotion, { signal })
	document.addEventListener('visibilitychange', syncMotion, { signal })
	reducedMotion.addEventListener('change', syncMotion, { signal })
	scene.addEventListener('load', refreshLayout, { capture: true, signal })
	scene.addEventListener('transitionend', refreshLayout, { signal })
	requestPaint()

	return () => {
		events.abort()
		observer.disconnect()
		cancelAnimationFrame(frameId)
	}
}
