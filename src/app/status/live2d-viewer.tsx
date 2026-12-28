'use client'

import { useEffect, useRef, useState } from 'react'
import { PERFORMANCES } from './live2d-performance-config'
import { Live2DDirector, classifyGesture, hitTestZone, type DirectorEvent } from './live2d-director'
import { Live2DModelBridge, type Live2DModelLike } from './live2d-model-bridge'

interface PixiAppInstance {
	stage: { addChild: (child: unknown) => void; removeChild?: (child: unknown) => void }
	view: HTMLCanvasElement
	renderer: { resize: (width: number, height: number) => void; resolution?: number }
	destroy: (opts?: { removeView?: boolean }) => void
}

interface PixiLike {
	Application: new (opts: {
		view: HTMLCanvasElement
		width?: number
		height?: number
		backgroundAlpha?: number
		resolution?: number
		autoDensity?: boolean
	}) => PixiAppInstance
	live2d?: {
		Live2DModel?: {
			from: (url: string, options?: { autoInteract?: boolean }) => Promise<Live2DModelLike>
		}
	}
}

interface WindowWithPixi extends Window {
	PIXI?: PixiLike
	Live2DCubismCore?: unknown
}

const CDN_SCRIPTS: Array<{ src: string; ready: () => boolean }> = [
	{
		src: 'https://cdnjs.cloudflare.com/ajax/libs/pixi.js/6.2.0/browser/pixi.min.js',
		ready: () => Boolean((window as WindowWithPixi).PIXI?.Application)
	},
	{
		src: 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js',
		ready: () => Boolean((window as WindowWithPixi).Live2DCubismCore)
	},
	{
		src: 'https://cdn.jsdelivr.net/npm/pixi-live2d-display/dist/cubism4.min.js',
		ready: () => Boolean((window as WindowWithPixi).PIXI?.live2d?.Live2DModel)
	}
]

const MODEL_URL = '/live2d/火花LIVE2D.model3.json'
const scriptLoads = new Map<string, Promise<void>>()

function loadScriptOnce(src: string, isReady: () => boolean): Promise<void> {
	if (isReady()) return Promise.resolve()
	const cached = scriptLoads.get(src)
	if (cached) return cached

	const promise = new Promise<void>((resolve, reject) => {
		const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null
		const script = existing ?? document.createElement('script')
		let settled = false
		const pollId = window.setInterval(() => {
			if (!settled && isReady()) onLoad()
		}, 200)
		const timerId = window.setTimeout(() => onError(), 20000)
		const cleanup = () => {
			window.clearInterval(pollId)
			window.clearTimeout(timerId)
			script.removeEventListener('load', onLoad)
			script.removeEventListener('error', onError)
		}
		const onLoad = () => {
			if (settled) return
			settled = true
			cleanup()
			resolve()
		}
		const onError = () => {
			if (settled) return
			settled = true
			cleanup()
			scriptLoads.delete(src)
			script.remove()
			reject(new Error(`Failed to load script: ${src}`))
		}
		script.addEventListener('load', onLoad)
		script.addEventListener('error', onError)
		if (!existing) {
			script.src = src
			script.crossOrigin = 'anonymous'
			script.async = true
			document.head.appendChild(script)
		} else if (isReady()) {
			onLoad()
		}
	})

	scriptLoads.set(src, promise)
	return promise
}

function safeDestroyModel(model: Live2DModelLike | null): void {
	if (!model || typeof model.destroy !== 'function') return
	try {
		model.destroy()
	} catch {
		// 卸载清理不阻断后续资源释放
	}
}

export default function Live2DViewer() {
	const containerRef = useRef<HTMLDivElement>(null)
	const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
	const [errorMsg, setErrorMsg] = useState<string>('')
	const [bubble, setBubble] = useState<{ text: string; seq: number } | null>(null)

	useEffect(() => {
		const container = containerRef.current
		if (!container) return

		let disposed = false
		let app: PixiAppInstance | null = null
		let model: Live2DModelLike | null = null
		let bridge: Live2DModelBridge | null = null
		let canvas: HTMLCanvasElement | null = null
		let rafId: number | null = null
		let resizeRafId: number | null = null
		let resizeObserver: ResizeObserver | null = null
		let activePointer: {
			id: number
			startX: number
			startY: number
			startTime: number
			moved: boolean
			multiTouch: boolean
		} | null = null
		const pointerIds = new Set<number>()
		const director = new Live2DDirector()
		const reducedQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
		let reducedMotion = reducedQuery?.matches ?? false

		const applyDirectorEvents = (events: DirectorEvent[]) => {
			if (disposed || events.length === 0) return
			for (const event of events) {
				if (event.type === 'stop') {
					bridge?.setPerformance(null, performance.now(), reducedMotion)
					setBubble(null)
				} else {
					const def = PERFORMANCES[event.performanceId]
					if (!def) continue
					bridge?.setPerformance(def, performance.now(), reducedMotion)
					setBubble(prev => ({ text: event.line, seq: (prev?.seq ?? 0) + 1 }))
				}
			}
		}

		const fitModel = () => {
			if (disposed || !app || !model) return
			const width = container.clientWidth || 500
			const height = container.clientHeight || 500
			const dpr = Math.min(window.devicePixelRatio || 1, 2)
			if (typeof app.renderer.resolution === 'number' && Math.abs(app.renderer.resolution - dpr) > 0.001) {
				app.renderer.resolution = dpr
			}
			app.renderer.resize(width, height)
			const originalWidth = model.internalModel?.originalWidth || 1000
			const originalHeight = model.internalModel?.originalHeight || 1000
			const fit = originalWidth > 0 && originalHeight > 0 ? Math.min(width / originalWidth, height / originalHeight) * 0.95 : 0.18
			model.scale?.set(fit, fit)
			if (typeof model.x === 'number') model.x = width / 2
			if (typeof model.y === 'number') model.y = height / 2
		}

		const scheduleResize = () => {
			if (disposed || resizeRafId !== null) return
			resizeRafId = window.requestAnimationFrame(() => {
				resizeRafId = null
				fitModel()
			})
		}

		const toStagePoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
			if (!canvas || !model) return null
			const rect = canvas.getBoundingClientRect()
			const cssWidth = rect.width || container.clientWidth || 1
			const cssHeight = rect.height || container.clientHeight || 1
			const stageWidth = container.clientWidth || cssWidth
			const stageHeight = container.clientHeight || cssHeight
			return {
				x: ((clientX - rect.left) / cssWidth) * stageWidth,
				y: ((clientY - rect.top) / cssHeight) * stageHeight
			}
		}

		const toModelNormalized = (clientX: number, clientY: number): { x: number; y: number } | null => {
			const point = toStagePoint(clientX, clientY)
			if (!point || !model) return null
			const originalWidth = model.internalModel?.originalWidth || 1000
			const originalHeight = model.internalModel?.originalHeight || 1000
			const scaleX = Math.abs(model.scale?.x ?? 1) || 1
			const scaleY = Math.abs(model.scale?.y ?? 1) || 1
			const anchorX = model.anchor?.x ?? 0.5
			const anchorY = model.anchor?.y ?? 0.5
			const originX = (model.x ?? 0) - anchorX * originalWidth * scaleX
			const originY = (model.y ?? 0) - anchorY * originalHeight * scaleY
			return {
				x: (point.x - originX) / (originalWidth * scaleX),
				y: (point.y - originY) / (originalHeight * scaleY)
			}
		}

		const hitTestClientPoint = (clientX: number, clientY: number) => {
			const point = toModelNormalized(clientX, clientY)
			if (!point) return null
			return hitTestZone(point.x, point.y, bridge?.getDynamicZoneCenters())
		}

		const updateFocusFromClient = (clientX: number, clientY: number) => {
			const point = toModelNormalized(clientX, clientY)
			if (point) bridge?.focus(point.x, point.y)
			else bridge?.resetFocus()
		}

		const onPointerDown = (event: PointerEvent) => {
			if (event.pointerType === 'mouse' && event.button !== 0) return
			updateFocusFromClient(event.clientX, event.clientY)
			pointerIds.add(event.pointerId)
			if (activePointer) {
				if (activePointer.id !== event.pointerId) activePointer.multiTouch = true
				return
			}
			activePointer = {
				id: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				startTime: performance.now(),
				moved: false,
				multiTouch: pointerIds.size > 1
			}
		}

		const onPointerMove = (event: PointerEvent) => {
			if (event.pointerType === 'mouse' || (activePointer && event.pointerId === activePointer.id)) {
				updateFocusFromClient(event.clientX, event.clientY)
			}
			if (activePointer && event.pointerId === activePointer.id) {
				if (Math.hypot(event.clientX - activePointer.startX, event.clientY - activePointer.startY) > 12) {
					activePointer.moved = true
				}
			}
		}

		const onPointerUp = (event: PointerEvent) => {
			pointerIds.delete(event.pointerId)
			if (event.pointerType !== 'mouse') bridge?.resetFocus()
			if (!activePointer || activePointer.id !== event.pointerId) return
			const tracked = activePointer
			activePointer = null
			const now = performance.now()
			const gesture = classifyGesture({
				startX: tracked.startX,
				startY: tracked.startY,
				endX: event.clientX,
				endY: event.clientY,
				durationMs: now - tracked.startTime,
				moved: tracked.moved,
				multiTouch: tracked.multiTouch || pointerIds.size > 0
			})
			if (gesture === 'tap') {
				const zone = hitTestClientPoint(event.clientX, event.clientY)
				applyDirectorEvents(director.tap(zone, now))
			}
		}

		const onPointerCancel = (event: PointerEvent) => {
			pointerIds.delete(event.pointerId)
			if (activePointer && activePointer.id === event.pointerId) {
				activePointer = null
			}
			if (event.pointerType !== 'mouse') bridge?.resetFocus()
		}

		const onPointerLeave = () => {
			bridge?.resetFocus()
		}

		const onWindowBlur = () => {
			activePointer = null
			pointerIds.clear()
			bridge?.resetFocus()
		}

		const startLoop = () => {
			if (disposed || rafId !== null || document.hidden) return
			const tick = (now: number) => {
				if (disposed) return
				if (!document.hidden) {
					applyDirectorEvents(director.update(now, new Date()))
					bridge?.ensureIdlePlaying(now)
					rafId = window.requestAnimationFrame(tick)
				} else {
					rafId = null
				}
			}
			rafId = window.requestAnimationFrame(tick)
		}

		const onVisibilityChange = () => {
			const now = performance.now()
			if (document.hidden) {
				bridge?.resetFocus()
				applyDirectorEvents(director.setHidden(true, now))
				if (rafId !== null) {
					window.cancelAnimationFrame(rafId)
					rafId = null
				}
			} else {
				applyDirectorEvents(director.setHidden(false, now))
				startLoop()
			}
		}

		const onReducedMotionChange = () => {
			reducedMotion = reducedQuery?.matches ?? false
			bridge?.setReducedMotion(reducedMotion)
		}

		container.addEventListener('pointerdown', onPointerDown)
		container.addEventListener('pointermove', onPointerMove)
		container.addEventListener('pointerup', onPointerUp)
		container.addEventListener('pointercancel', onPointerCancel)
		container.addEventListener('pointerleave', onPointerLeave)
		window.addEventListener('pointerup', onPointerUp)
		window.addEventListener('pointercancel', onPointerCancel)
		window.addEventListener('blur', onWindowBlur)
		window.addEventListener('resize', scheduleResize)
		window.addEventListener('orientationchange', scheduleResize)
		document.addEventListener('visibilitychange', onVisibilityChange)
		reducedQuery?.addEventListener?.('change', onReducedMotionChange)

		if (typeof ResizeObserver !== 'undefined') {
			resizeObserver = new ResizeObserver(() => scheduleResize())
			resizeObserver.observe(container)
		}

		const init = async () => {
			try {
				for (const item of CDN_SCRIPTS) {
					await loadScriptOnce(item.src, item.ready)
					if (disposed) return
				}

				const PIXI = (window as WindowWithPixi).PIXI
				const Live2DModel = PIXI?.live2d?.Live2DModel
				if (!PIXI?.Application || !Live2DModel) {
					throw new Error('PIXI Live2D runtime not found')
				}

				if (disposed) return
				container.querySelectorAll('canvas').forEach(node => node.remove())
				canvas = document.createElement('canvas')
				canvas.style.display = 'block'
				container.appendChild(canvas)

				const width = container.clientWidth || 500
				const height = container.clientHeight || 500
				app = new PIXI.Application({
					view: canvas,
					width,
					height,
					backgroundAlpha: 0,
					resolution: Math.min(window.devicePixelRatio || 1, 2),
					autoDensity: true
				})

				const loadedModel = await Live2DModel.from(MODEL_URL, { autoInteract: false })
				if (disposed || !app) {
					safeDestroyModel(loadedModel)
					return
				}
				model = loadedModel
				app.stage.addChild(model)
				model.anchor?.set(0.5, 0.5)
				fitModel()

				bridge = new Live2DModelBridge(model)
				const now = performance.now()
				bridge.startIdle(now)

				if (document.hidden) {
					applyDirectorEvents(director.setHidden(true, now))
				} else {
					applyDirectorEvents(director.ready(now, new Date()))
				}
				setStatus('ready')
				startLoop()
			} catch (err) {
				if (disposed) return
				setErrorMsg(err instanceof Error ? err.message : String(err))
				setStatus('error')
			}
		}

		void init()

		return () => {
			disposed = true
			container.removeEventListener('pointerdown', onPointerDown)
			container.removeEventListener('pointermove', onPointerMove)
			container.removeEventListener('pointerup', onPointerUp)
			container.removeEventListener('pointercancel', onPointerCancel)
			container.removeEventListener('pointerleave', onPointerLeave)
			window.removeEventListener('pointerup', onPointerUp)
			window.removeEventListener('pointercancel', onPointerCancel)
			window.removeEventListener('blur', onWindowBlur)
			window.removeEventListener('resize', scheduleResize)
			window.removeEventListener('orientationchange', scheduleResize)
			document.removeEventListener('visibilitychange', onVisibilityChange)
			reducedQuery?.removeEventListener?.('change', onReducedMotionChange)
			resizeObserver?.disconnect()
			if (rafId !== null) window.cancelAnimationFrame(rafId)
			if (resizeRafId !== null) window.cancelAnimationFrame(resizeRafId)

			bridge?.dispose()
			bridge = null
			if (model) {
				try {
					app?.stage?.removeChild?.(model)
				} catch {
					// stage 可能已销毁
				}
			}
			safeDestroyModel(model)
			model = null
			if (app) {
				try {
					app.destroy({ removeView: true })
				} catch {
					// 已销毁时忽略
				}
				app = null
			}
			container.querySelectorAll('canvas').forEach(node => node.remove())
		}
	}, [])

	return (
		<div className='live2d-viewer relative h-full w-full'>
			<div ref={containerRef} className='live2d-stage absolute inset-0 h-full w-full' />
			<div className='live2d-bubble-layer' aria-live='polite' aria-atomic='true'>
				{bubble && status === 'ready' && (
					<div key={bubble.seq} className='live2d-bubble'>
						{bubble.text}
					</div>
				)}
			</div>
			{status === 'loading' && (
				<div className='text-(--status-text-muted) pointer-events-none absolute inset-0 flex items-center justify-center'>
					加载 Live2D 模型中…
				</div>
			)}
			{status === 'error' && (
				<div className='pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-red-500'>
					{errorMsg}
				</div>
			)}
		</div>
	)
}
