import {
	HOLIDAY_BY_DATE,
	HOLIDAYS,
	PERFORMANCES,
	TIME_SLOTS,
	ZONE_ELLIPSES,
	ZONE_ORDER,
	ZONE_REACTIONS,
	ZONE_SHAPES,
	type HolidayKey,
	type PerformanceDef,
	type TimeSlot,
	type ZoneId
} from './live2d-performance-config'

export function getTimeSlot(date: Date): TimeSlot {
	const hour = date.getHours()
	for (const slot of TIME_SLOTS) {
		if (hour >= slot.startHour && hour < slot.endHour) return slot
	}
	return TIME_SLOTS[TIME_SLOTS.length - 1]
}

export function getHolidayKey(date: Date): HolidayKey | null {
	const mm = String(date.getMonth() + 1).padStart(2, '0')
	const dd = String(date.getDate()).padStart(2, '0')
	return HOLIDAY_BY_DATE[`${mm}-${dd}`] ?? null
}

function pickIndex(length: number, excludeIndex: number, rng: () => number): number {
	if (length <= 1) return 0
	const candidates: number[] = []
	for (let i = 0; i < length; i++) {
		if (i !== excludeIndex) candidates.push(i)
	}
	const raw = Math.floor(rng() * candidates.length)
	const idx = Math.max(0, Math.min(candidates.length - 1, raw))
	return candidates[idx]
}

export interface AmbientChoice {
	key: string
	performanceId: string
	line: string
}

/** 节日优先于常规时段；每次调用重新读取传入 Date 的本地时间，排除上一次 key 防相邻重复 */
export function selectAmbient(date: Date, lastKey: string | null, rng: () => number): AmbientChoice {
	const holidayKey = getHolidayKey(date)
	const options = holidayKey ? HOLIDAYS[holidayKey].options : getTimeSlot(date).options
	const poolKey = holidayKey ? `holiday:${holidayKey}` : `slot:${getTimeSlot(date).id}`
	let excludeIndex = -1
	if (lastKey !== null && lastKey.startsWith(poolKey + ':')) {
		const parsed = Number(lastKey.slice(poolKey.length + 1))
		if (Number.isInteger(parsed)) excludeIndex = parsed
	}
	const index = pickIndex(options.length, excludeIndex, rng)
	return {
		key: `${poolKey}:${index}`,
		performanceId: options[index].performance,
		line: options[index].line
	}
}

export interface SampledPose {
	params: Record<string, number>
	custom: Record<string, number>
}

function smoothstep(unit: number): number {
	const t = Math.max(0, Math.min(1, unit))
	return t * t * (3 - 2 * t)
}

function sampleTrack(points: Array<{ at: number; value: number }>, t: number): number {
	if (t <= points[0].at) return points[0].value
	const last = points[points.length - 1]
	if (t >= last.at) return last.value
	for (let i = 0; i < points.length - 1; i++) {
		const a = points[i]
		const b = points[i + 1]
		if (t >= a.at && t <= b.at) {
			const span = b.at - a.at
			const ratio = span > 0 ? (t - a.at) / span : 1
			return a.value + (b.value - a.value) * smoothstep(ratio)
		}
	}
	return last.value
}

interface PoseTracks {
	paramTracks: Map<string, Array<{ at: number; value: number }>>
	customTracks: Map<string, Array<{ at: number; value: number }>>
}

const poseTrackCache = new WeakMap<PerformanceDef, PoseTracks>()

function getPoseTracks(performance: PerformanceDef): PoseTracks {
	const cached = poseTrackCache.get(performance)
	if (cached) return cached
	const paramTracks = new Map<string, Array<{ at: number; value: number }>>()
	const customTracks = new Map<string, Array<{ at: number; value: number }>>()
	const sorted = [...performance.frames].sort((a, b) => a.at - b.at)
	for (const frame of sorted) {
		if (frame.params) {
			for (const [id, value] of Object.entries(frame.params)) {
				const track = paramTracks.get(id) ?? []
				track.push({ at: frame.at, value })
				paramTracks.set(id, track)
			}
		}
		if (frame.custom) {
			for (const [id, value] of Object.entries(frame.custom)) {
				const track = customTracks.get(id) ?? []
				track.push({ at: frame.at, value })
				customTracks.set(id, track)
			}
		}
	}
	const built = { paramTracks, customTracks }
	poseTrackCache.set(performance, built)
	return built
}

/** 按键帧轨道插值（轨道按表演缓存一次）；未在某帧出现的参数沿用轨道值，配合包络权重保证平滑起止 */
export function samplePerformancePose(performance: PerformanceDef, elapsedSec: number): SampledPose {
	const { paramTracks, customTracks } = getPoseTracks(performance)
	const t = Math.max(0, Math.min(performance.duration, elapsedSec))
	const params: Record<string, number> = {}
	const custom: Record<string, number> = {}
	for (const [id, points] of paramTracks) params[id] = sampleTrack(points, t)
	for (const [id, points] of customTracks) custom[id] = sampleTrack(points, t)
	return { params, custom }
}

/** 表演叠加权重包络：平滑淡入淡出，结束时精确为 0，reduced-motion 下降低峰值 */
export function envelopeWeight(elapsedSec: number, duration: number, reducedMotion: boolean): number {
	if (elapsedSec < 0 || elapsedSec >= duration || duration <= 0) return 0
	const fadeIn = smoothstep(elapsedSec / 0.28)
	const fadeOut = smoothstep((duration - elapsedSec) / 0.5)
	const peak = reducedMotion ? 0.4 : 1
	return fadeIn * fadeOut * peak
}

/** 无音频说话口型，纯时间函数不累积 */
export function sampleTalkMouth(elapsedSec: number, reducedMotion: boolean): number {
	if (reducedMotion) return 0.05 + 0.05 * Math.abs(Math.sin(elapsedSec * 4))
	return 0.12 + 0.36 * Math.abs(Math.sin(elapsedSec * 9.2)) * (0.65 + 0.35 * Math.sin(elapsedSec * 2.7))
}

export interface OverlayTarget {
	base: number
	target: number
	weight: number
}

/**
 * 对每帧模型原值做指数平滑逼近，权重归零后收敛到 base 并释放控制权，
 * 避免切换跳变、逐帧累积或结束卡脸。
 */
export class OverlaySmoother {
	private current = new Map<string, number>()

	trackedIds(): string[] {
		return Array.from(this.current.keys())
	}

	reset(): void {
		this.current.clear()
	}

	step(targets: Map<string, OverlayTarget>, dtSec: number): Map<string, number> {
		const out = new Map<string, number>()
		const dt = Math.min(0.1, Math.max(0, dtSec))
		const factor = dt <= 0 ? 1 : 1 - Math.exp(-dt * 16)
		const ids = new Set<string>([...Array.from(targets.keys()), ...this.current.keys()])
		for (const id of ids) {
			const entry = targets.get(id)
			if (!entry) continue
			const knownPrev = this.current.get(id)
			const prev = knownPrev !== undefined ? knownPrev : entry.base
			const base = entry.base
			const target = entry.target
			const weight = Math.max(0, Math.min(1, entry.weight))
			if (weight <= 0) {
				const next = prev + (base - prev) * factor
				if (Math.abs(next - base) < 0.002) {
					this.current.delete(id)
					out.set(id, base)
				} else {
					this.current.set(id, next)
					out.set(id, next)
				}
			} else {
				const desired = base + (target - base) * weight
				const next = prev + (desired - prev) * factor
				this.current.set(id, next)
				out.set(id, next)
			}
		}
		return out
	}
}

export const TAP_MAX_DISTANCE_PX = 12
export const TAP_MAX_DURATION_MS = 600

export function classifyGesture(input: {
	startX: number
	startY: number
	endX: number
	endY: number
	durationMs: number
	moved: boolean
	cancelled?: boolean
	multiTouch?: boolean
}): 'tap' | 'swipe' | 'cancel' {
	if (input.cancelled || input.multiTouch) return 'cancel'
	if (input.moved || Math.hypot(input.endX - input.startX, input.endY - input.startY) > TAP_MAX_DISTANCE_PX) return 'swipe'
	if (input.durationMs < 0 || input.durationMs > TAP_MAX_DURATION_MS) return 'cancel'
	return 'tap'
}

export interface ZoneCenter {
	cx: number
	cy: number
}

export type DynamicZoneCenters = Partial<Record<ZoneId, ZoneCenter>>

/** nx/ny 为模型原始画布归一化坐标 [0,1]，返回命中的部位或 null（空白）；嘴与手可传入动态网格中心覆盖静态主椭圆 */
export function hitTestZone(nx: number, ny: number, dynamicCenters?: DynamicZoneCenters): ZoneId | null {
	if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null
	for (const zone of ZONE_ORDER) {
		const dynamic = dynamicCenters?.[zone]
		if (dynamic && Number.isFinite(dynamic.cx) && Number.isFinite(dynamic.cy)) {
			const s = ZONE_SHAPES[zone]
			const dx = (nx - dynamic.cx) / s.rx
			const dy = (ny - dynamic.cy) / s.ry
			if (dx * dx + dy * dy <= 1) return zone
			continue
		}
		for (const s of ZONE_ELLIPSES[zone]) {
			const dx = (nx - s.cx) / s.rx
			const dy = (ny - s.cy) / s.ry
			if (dx * dx + dy * dy <= 1) return zone
		}
	}
	return null
}

/** 眼睛中心归一化坐标（y 向下），跟随输出供 focusController.focus 使用（y 向上为正） */
export const GAZE_EYE_CENTER = { x: 0.5, y: 0.166 }
export const GAZE_MAX_X = 0.58
export const GAZE_MAX_Y = 0.62

function gazeAxis(delta: number, deadzone: number, scale: number, max: number): number {
	const excess = Math.max(0, Math.abs(delta) - deadzone)
	if (excess === 0) return 0
	return Math.sign(delta) * max * Math.tanh(excess / scale)
}

/** 以眼睛中心为基准计算平滑、有界、随距离递增且近中心防抖动区可控的跟随量 */
export function computeGazeTarget(nx: number, ny: number): { x: number; y: number } {
	if (!Number.isFinite(nx) || !Number.isFinite(ny)) return { x: 0, y: 0 }
	const dx = nx - GAZE_EYE_CENTER.x
	const dy = GAZE_EYE_CENTER.y - ny
	return {
		x: gazeAxis(dx, 0.016, 0.24, GAZE_MAX_X),
		y: gazeAxis(dy, 0.01, 0.3, GAZE_MAX_Y)
	}
}

export type DirectorEvent =
	| { type: 'start'; performanceId: string; line: string; source: 'ambient' | 'click'; durationMs: number }
	| { type: 'stop' }

export interface DirectorOptions {
	rng?: () => number
	minAmbientMs?: number
	maxAmbientMs?: number
	tapDebounceMs?: number
	clickSwitchMs?: number
	resumeDelayMs?: number
}

/**
 * 纯状态机，不持有任何定时器/DOM：由外部在 rAF 中调用 update(now, new Date())。
 * 点击优先（可打断自动表演）、短冷却（点击表演前段不被新点击打断）、不堆叠（单一 active）、
 * 结束自动 stop 恢复待机、后台暂停且恢复后重新按本地日期时间触发。
 */
export class Live2DDirector {
	private rng: () => number
	private minAmbientMs: number
	private maxAmbientMs: number
	private tapDebounceMs: number
	private clickSwitchMs: number
	private resumeDelayMs: number

	private hidden = false
	private active: { source: 'ambient' | 'click'; startedAt: number; durationMs: number } | null = null
	private nextAmbientAt: number | null = null
	private lastAmbientKey: string | null = null
	private lastZoneIndex: Partial<Record<ZoneId, number>> = {}
	private lastTapAt = -Infinity

	constructor(options: DirectorOptions = {}) {
		this.rng = options.rng ?? Math.random
		this.minAmbientMs = options.minAmbientMs ?? 30000
		this.maxAmbientMs = options.maxAmbientMs ?? 60000
		this.tapDebounceMs = options.tapDebounceMs ?? 180
		this.clickSwitchMs = options.clickSwitchMs ?? 1100
		this.resumeDelayMs = options.resumeDelayMs ?? 2000
	}

	ready(now: number, date: Date): DirectorEvent[] {
		if (this.hidden) {
			this.nextAmbientAt = now + this.resumeDelayMs
			return []
		}
		return this.startAmbient(now, date)
	}

	update(now: number, date: Date): DirectorEvent[] {
		if (this.hidden) return []
		const events: DirectorEvent[] = []
		if (this.active && now - this.active.startedAt >= this.active.durationMs) {
			this.active = null
			events.push({ type: 'stop' })
			this.scheduleNextAmbient(now)
		}
		if (!this.active && this.nextAmbientAt !== null && now >= this.nextAmbientAt) {
			events.push(...this.startAmbient(now, date))
		}
		return events
	}

	tap(zone: ZoneId | null, now: number): DirectorEvent[] {
		if (!zone || this.hidden) return []
		if (now - this.lastTapAt < this.tapDebounceMs) return []
		if (this.active) {
			if (this.active.source === 'click' && now - this.active.startedAt < this.clickSwitchMs) return []
		}
		const options = ZONE_REACTIONS[zone]
		const index = pickIndex(options.length, this.lastZoneIndex[zone] ?? -1, this.rng)
		this.lastZoneIndex[zone] = index
		const performance = PERFORMANCES[options[index].performance]
		if (!performance) return []
		this.lastTapAt = now
		this.active = { source: 'click', startedAt: now, durationMs: performance.duration * 1000 }
		return [
			{
				type: 'start',
				performanceId: performance.id,
				line: options[index].line,
				source: 'click',
				durationMs: this.active.durationMs
			}
		]
	}

	setHidden(hidden: boolean, now: number): DirectorEvent[] {
		if (hidden === this.hidden) return []
		this.hidden = hidden
		if (hidden) {
			this.nextAmbientAt = null
			if (this.active) {
				this.active = null
				return [{ type: 'stop' }]
			}
			return []
		}
		this.nextAmbientAt = now + this.resumeDelayMs
		return []
	}

	getNextAmbientAt(): number | null {
		return this.nextAmbientAt
	}

	hasActive(): boolean {
		return this.active !== null
	}

	private startAmbient(now: number, date: Date): DirectorEvent[] {
		const choice = selectAmbient(date, this.lastAmbientKey, this.rng)
		const performance = PERFORMANCES[choice.performanceId]
		if (!performance) {
			this.scheduleNextAmbient(now)
			return []
		}
		this.lastAmbientKey = choice.key
		this.nextAmbientAt = null
		this.active = { source: 'ambient', startedAt: now, durationMs: performance.duration * 1000 }
		return [
			{
				type: 'start',
				performanceId: performance.id,
				line: choice.line,
				source: 'ambient',
				durationMs: this.active.durationMs
			}
		]
	}

	private scheduleNextAmbient(fromNow: number): void {
		this.nextAmbientAt = fromNow + this.minAmbientMs + this.rng() * (this.maxAmbientMs - this.minAmbientMs)
	}
}
