import type { PerformanceDef } from './live2d-performance-config'
import {
	OverlaySmoother,
	computeGazeTarget,
	envelopeWeight,
	samplePerformancePose,
	sampleTalkMouth,
	type DynamicZoneCenters,
	type OverlayTarget,
	type ZoneCenter
} from './live2d-director'

interface CoreModelLike {
	getParameterIndex?: (id: string) => number
	getParameterValueByIndex?: (index: number) => number
	setParameterValueByIndex?: (index: number, value: number) => void
	getParameterMinimumValue?: (index: number) => number
	getParameterMaximumValue?: (index: number) => number
	getParameterDefaultValue?: (index: number) => number
	parameters?: ParameterStructLike
	_model?: { parameters?: ParameterStructLike }
}

interface ParameterStructLike {
	ids?: ArrayLike<string>
	values?: { [index: number]: number }
	minimumValues?: ArrayLike<number>
	maximumValues?: ArrayLike<number>
	defaultValues?: ArrayLike<number>
}

interface MotionManagerLike {
	startMotion?: (group: string, index: number, priority: number) => Promise<unknown> | unknown
	isMotionPlaying?: () => boolean
	isAnyMotionPlaying?: () => boolean
	setIdleGroup?: (group: string) => void
}

export interface Live2DModelLike {
	internalModel?: {
		originalWidth?: number
		originalHeight?: number
		coreModel?: CoreModelLike
		motionManager?: MotionManagerLike
		focusController?: { focus?: (x: number, y: number) => void }
		getDrawableVertices?: (id: string) => ArrayLike<number> | null | undefined
		on?: (event: string, listener: () => void) => void
		off?: (event: string, listener: () => void) => void
	}
	anchor?: { x: number; y: number; set: (x: number, y: number) => void }
	x?: number
	y?: number
	scale?: { x: number; y: number; set: (x: number, y: number) => void }
	motion?: (group: string, index?: number, priority?: number) => Promise<unknown>
	focus?: (x: number, y: number) => void
	destroy?: (options?: unknown) => void
}

interface ParamMeta {
	index: number
	min: number | null
	max: number | null
	defaultValue: number
}

const FALLBACK_RANGES: Record<string, { min: number; max: number; defaultValue: number }> = {
	ParamEyeLOpen: { min: 0, max: 1, defaultValue: 0 },
	ParamEyeROpen: { min: 0, max: 1, defaultValue: 0 },
	ParamEyeLSmile: { min: 0, max: 1, defaultValue: 0 },
	ParamEyeRSmile: { min: 0, max: 1, defaultValue: 0 },
	ParamAngleX: { min: -30, max: 30, defaultValue: 0 },
	ParamAngleY: { min: -30, max: 30, defaultValue: 0 },
	ParamAngleZ: { min: -30, max: 30, defaultValue: 0 },
	ParamBodyAngleX: { min: -10, max: 10, defaultValue: 0 },
	ParamBodyAngleY: { min: -10, max: 10, defaultValue: 0 },
	ParamBodyAngleZ: { min: -10, max: 10, defaultValue: 0 },
	ParamBrowLY: { min: -0.5, max: 1, defaultValue: 0 },
	ParamBrowRY: { min: -0.5, max: 1, defaultValue: 0 },
	ParamBrowLAngle: { min: -0.5, max: 1, defaultValue: 0 },
	ParamBrowRAngle: { min: -0.5, max: 1, defaultValue: 0 },
	ParamMouthForm: { min: -1, max: 1, defaultValue: 0 },
	ParamMouthOpenY: { min: 0, max: 1, defaultValue: 0 },
	Param2: { min: 0, max: 1, defaultValue: 0 },
	Param4: { min: 0, max: 1, defaultValue: 0 },
	Param5: { min: 0, max: 1, defaultValue: 0 },
	Param6: { min: 0, max: 1, defaultValue: 0 },
	Param72: { min: 0, max: 1, defaultValue: 1 },
	Param73: { min: 0, max: 1, defaultValue: 1 }
}

const IDLE_GROUP = 'Idle'
const IDLE_PRIORITY = 1

const DYNAMIC_ZONE_MESHES: Array<{
	zone: 'mouth' | 'leftHand' | 'rightHand'
	meshId: string
	minCx: number
	maxCx: number
	minCy: number
	maxCy: number
}> = [
	{ zone: 'mouth', meshId: 'ArtMesh52', minCx: 0.35, maxCx: 0.65, minCy: 0.12, maxCy: 0.3 },
	{ zone: 'leftHand', meshId: 'ArtMesh104', minCx: 0.08, maxCx: 0.46, minCy: 0.25, maxCy: 0.72 },
	{ zone: 'rightHand', meshId: 'ArtMesh110', minCx: 0.54, maxCx: 0.92, minCy: 0.25, maxCy: 0.72 }
]

function finiteOr(value: unknown, fallback: number | null): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export class Live2DModelBridge {
	private model: Live2DModelLike
	private internalModel: NonNullable<Live2DModelLike['internalModel']> | null
	private core: CoreModelLike | null
	private motionManager: MotionManagerLike | null
	private paramStruct: ParameterStructLike | null
	private metaCache = new Map<string, ParamMeta | null>()
	private smoother = new OverlaySmoother()
	private activePose: { def: PerformanceDef; startTimeMs: number; reducedMotion: boolean } | null = null
	private lastFrameMs: number | null = null
	private idleLoading = false
	private lastIdleAttemptMs = -Infinity
	private disposed = false

	private handleBeforeModelUpdate = () => {
		this.applyOverlay(typeof performance !== 'undefined' ? performance.now() : Date.now())
	}

	constructor(model: Live2DModelLike) {
		this.model = model
		this.internalModel = model.internalModel ?? null
		this.core = model.internalModel?.coreModel ?? null
		this.motionManager = model.internalModel?.motionManager ?? null
		this.paramStruct = this.core ? this.core.parameters ?? this.core._model?.parameters ?? null : null
		// 模型在 beforeModelUpdate 后紧接 core.update() 与 loadParameters()，此时叠加可作用于本帧求值
		this.internalModel?.on?.('beforeModelUpdate', this.handleBeforeModelUpdate)
		this.setupIdleGroup()
	}

	private setupIdleGroup(): void {
		try {
			this.motionManager?.setIdleGroup?.(IDLE_GROUP)
		} catch {
			// 非关键接口差异，忽略
		}
	}

	startIdle(nowMs: number): void {
		this.lastIdleAttemptMs = nowMs
		if (this.disposed || this.idleLoading) return
		try {
			if (typeof this.model.motion === 'function') {
				this.idleLoading = true
				Promise.resolve(this.model.motion(IDLE_GROUP, 0, IDLE_PRIORITY))
					.catch(() => undefined)
					.finally(() => {
						this.idleLoading = false
					})
			} else if (this.motionManager && typeof this.motionManager.startMotion === 'function') {
				Promise.resolve(this.motionManager.startMotion(IDLE_GROUP, 0, IDLE_PRIORITY)).catch(() => undefined)
			}
		} catch {
			this.idleLoading = false
		}
	}

	/** 低频检查基础循环动作是否仍在播放（叠加动作期间也保持待机底层动作） */
	ensureIdlePlaying(nowMs: number): void {
		if (this.disposed || this.idleLoading || nowMs - this.lastIdleAttemptMs < 2500) return
		let playing = false
		try {
			const mm = this.motionManager
			if (mm) {
				if (typeof mm.isMotionPlaying === 'function') playing = mm.isMotionPlaying()
				else if (typeof mm.isAnyMotionPlaying === 'function') playing = mm.isAnyMotionPlaying()
				else playing = true
			}
		} catch {
			playing = true
		}
		if (!playing) this.startIdle(nowMs)
	}

	/** 传入模型归一化坐标，计算目光偏移后直接交给 focusController（自带平滑，避免 model.focus 二次归一化） */
	focus(nx: number, ny: number): void {
		const target = computeGazeTarget(nx, ny)
		this.applyFocusTarget(target.x, target.y)
	}

	resetFocus(): void {
		this.applyFocusTarget(0, 0)
	}

	private applyFocusTarget(x: number, y: number): void {
		if (this.disposed) return
		try {
			this.internalModel?.focusController?.focus?.(x, y)
		} catch {
			// 跟随失败不影响模型展示
		}
	}

	/** 点按时读取嘴与左右手当前网格包围盒中心；网格缺失、退化或偏离合理区间时省略以走静态降级 */
	getDynamicZoneCenters(): DynamicZoneCenters {
		if (this.disposed) return {}
		const internal = this.internalModel
		if (!internal || typeof internal.getDrawableVertices !== 'function') return {}
		const originalWidth = internal.originalWidth || 2895
		const originalHeight = internal.originalHeight || 4094
		if (!(originalWidth > 0 && originalHeight > 0)) return {}

		const centers: DynamicZoneCenters = {}
		for (const spec of DYNAMIC_ZONE_MESHES) {
			try {
				const vertices = internal.getDrawableVertices?.(spec.meshId)
				if (!vertices || vertices.length < 4) continue
				let minX = Infinity
				let minY = Infinity
				let maxX = -Infinity
				let maxY = -Infinity
				let count = 0
				for (let i = 0; i + 1 < vertices.length; i += 2) {
					const x = vertices[i]
					const y = vertices[i + 1]
					if (!Number.isFinite(x) || !Number.isFinite(y)) continue
					if (x < minX) minX = x
					if (x > maxX) maxX = x
					if (y < minY) minY = y
					if (y > maxY) maxY = y
					count++
				}
				if (count < 2 || maxX - minX < 1 || maxY - minY < 1) continue
				const center: ZoneCenter = {
					cx: (minX + maxX) / 2 / originalWidth,
					cy: (minY + maxY) / 2 / originalHeight
				}
				if (center.cx < spec.minCx || center.cx > spec.maxCx || center.cy < spec.minCy || center.cy > spec.maxCy) continue
				centers[spec.zone] = center
			} catch {
				// 单个网格不可读时保留该区域的静态命中降级
			}
		}
		return centers
	}

	setPerformance(def: PerformanceDef | null, startTimeMs: number, reducedMotion: boolean): void {
		this.activePose = def ? { def, startTimeMs, reducedMotion } : null
	}

	setReducedMotion(reducedMotion: boolean): void {
		if (this.activePose) this.activePose.reducedMotion = reducedMotion
	}

	private resolveMeta(id: string): ParamMeta | null {
		if (this.metaCache.has(id)) return this.metaCache.get(id) ?? null
		const meta = this.computeMeta(id)
		this.metaCache.set(id, meta)
		return meta
	}

	private computeMeta(id: string): ParamMeta | null {
		const core = this.core
		if (!core) return null
		const fallback = FALLBACK_RANGES[id]
		let index = -1
		if (typeof core.getParameterIndex === 'function') {
			try {
				index = core.getParameterIndex(id)
			} catch {
				index = -1
			}
		}
		if (index < 0 || !Number.isInteger(index)) {
			const ids = this.paramStruct?.ids
			if (ids) {
				for (let i = 0; i < ids.length; i++) {
					if (ids[i] === id) {
						index = i
						break
					}
				}
			}
		}
		if (index < 0) return null

		let min = typeof core.getParameterMinimumValue === 'function' ? finiteOr(core.getParameterMinimumValue(index), null) : null
		let max = typeof core.getParameterMaximumValue === 'function' ? finiteOr(core.getParameterMaximumValue(index), null) : null
		let def = typeof core.getParameterDefaultValue === 'function' ? finiteOr(core.getParameterDefaultValue(index), null) : null
		if (min === null) min = finiteOr(this.paramStruct?.minimumValues?.[index], null)
		if (max === null) max = finiteOr(this.paramStruct?.maximumValues?.[index], null)
		if (def === null) def = finiteOr(this.paramStruct?.defaultValues?.[index], null)
		if (min === null) min = fallback ? fallback.min : null
		if (max === null) max = fallback ? fallback.max : null
		const defaultValue = def ?? fallback?.defaultValue ?? (min !== null && max !== null ? (min + max) / 2 : 0)
		return { index, min, max, defaultValue }
	}

	private readParam(meta: ParamMeta): number {
		const core = this.core
		if (!core) return meta.defaultValue
		if (typeof core.getParameterValueByIndex === 'function') {
			try {
				const value = core.getParameterValueByIndex(meta.index)
				if (Number.isFinite(value)) return value
			} catch {
				// fall through
			}
		}
		const value = this.paramStruct?.values?.[meta.index]
		return typeof value === 'number' && Number.isFinite(value) ? value : meta.defaultValue
	}

	private writeParam(meta: ParamMeta, value: number): void {
		const core = this.core
		if (!core || !Number.isFinite(value)) return
		let next = value
		if (meta.min !== null) next = Math.max(meta.min, next)
		if (meta.max !== null) next = Math.min(meta.max, next)
		if (typeof core.setParameterValueByIndex === 'function') {
			core.setParameterValueByIndex(meta.index, next)
		} else if (this.paramStruct?.values) {
			this.paramStruct.values[meta.index] = next
		}
	}

	private mapCustom(meta: ParamMeta, norm: number): number {
		const min = meta.min ?? meta.defaultValue - 1
		const max = meta.max ?? meta.defaultValue + 1
		if (max <= min) return meta.defaultValue
		const base = meta.defaultValue >= min && meta.defaultValue <= max ? meta.defaultValue : (min + max) / 2
		const n = Math.max(-1, Math.min(1, norm))
		return n >= 0 ? base + (max - base) * n : base + (base - min) * n
	}

	private applyOverlay(nowMs: number): void {
		if (this.disposed) return
		const dtSec = this.lastFrameMs !== null ? Math.max(0, (nowMs - this.lastFrameMs) / 1000) : 1 / 60
		this.lastFrameMs = nowMs

		const targets = new Map<string, OverlayTarget>()
		if (this.activePose) {
			const { def, startTimeMs, reducedMotion } = this.activePose
			const elapsedSec = (nowMs - startTimeMs) / 1000
			const weight = envelopeWeight(elapsedSec, def.duration, reducedMotion)
			if (weight > 0) {
				const pose = samplePerformancePose(def, elapsedSec)
				for (const [id, value] of Object.entries(pose.params)) {
					const meta = this.resolveMeta(id)
					if (!meta) continue
					targets.set(id, { base: this.readParam(meta), target: value, weight })
				}
				for (const [id, norm] of Object.entries(pose.custom)) {
					const meta = this.resolveMeta(id)
					if (!meta) continue
					targets.set(id, { base: this.readParam(meta), target: this.mapCustom(meta, norm), weight })
				}
				if (def.talk !== false) {
					const mouthMeta = this.resolveMeta('ParamMouthOpenY')
					if (mouthMeta) {
						targets.set('ParamMouthOpenY', {
							base: this.readParam(mouthMeta),
							target: sampleTalkMouth(elapsedSec, reducedMotion),
							weight
						})
					}
				}
			}
		}

		for (const id of this.smoother.trackedIds()) {
			if (targets.has(id)) continue
			const meta = this.resolveMeta(id)
			if (meta) {
				const base = this.readParam(meta)
				targets.set(id, { base, target: base, weight: 0 })
			}
		}

		const resolved = this.smoother.step(targets, dtSec)
		for (const [id, value] of resolved) {
			const meta = this.resolveMeta(id)
			if (meta) this.writeParam(meta, value)
		}
	}

	dispose(): void {
		if (this.disposed) return
		this.disposed = true
		this.internalModel?.off?.('beforeModelUpdate', this.handleBeforeModelUpdate)
		this.activePose = null
		this.smoother.reset()
		this.metaCache.clear()
	}
}
