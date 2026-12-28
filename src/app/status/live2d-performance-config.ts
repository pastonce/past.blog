export type ZoneId =
	| 'hat'
	| 'face'
	| 'leftSleeve'
	| 'rightSleeve'
	| 'body'
	| 'mouth'
	| 'chest'
	| 'leftHand'
	| 'rightHand'
	| 'leftLeg'
	| 'rightLeg'
	| 'leftFoot'
	| 'rightFoot'

export type HolidayKey = 'newYear' | 'aprilFools' | 'halloween' | 'christmasEve' | 'christmas' | 'newYearEve'

export interface LineOption {
	performance: string
	line: string
}

export interface PerformanceFrame {
	/** 秒 */
	at: number
	/** Live2D 原始参数目标值（运行时按模型实际 min/max 收敛） */
	params?: Record<string, number>
	/** 可选归一化参数目标（-1 映射 min，+1 映射 max，0 映射 default）；臂/袖参数直接用 params 写真实值 */
	custom?: Record<string, number>
}

export interface PerformanceDef {
	id: string
	/** 秒 */
	duration: number
	/** 是否叠加轻微说话嘴型（无音频，纯视觉口型） */
	talk?: boolean
	frames: PerformanceFrame[]
}

export interface TimeSlot {
	id: string
	/** 本地小时，含 startHour，不含 endHour */
	startHour: number
	endHour: number
	options: LineOption[]
}

export interface HolidaySpec {
	id: HolidayKey
	name: string
	performance: string
	options: LineOption[]
}

/**
 * 参数校准依据（核心运行时实测 min/max/default 与待机动作曲线）：
 * - ParamEyeLOpen / ParamEyeROpen 核心范围 0~1：0=自然睁开、0.5=半阖、1=闭合，不再使用负值。
 * - 眉上下与眉角度（ParamBrowLY/RY、ParamBrowLAngle/RAngle）范围 -0.5~1。
 * - Param2/Param5（上臂）与 Param6/Param4（小臂）范围 0~1、默认 0；抬起用上臂约 0.25~0.46、小臂约 0.3~0.60，避免超出画布。
 * - Param72（右袖伸展状态）/Param73（左袖伸展状态）范围 0~1、默认 1，伸展值取 0.85~1 保持自然。
 * - 画面左袖对应角色右臂 Param2/Param6/Param72，画面右袖对应角色左臂 Param5/Param4/Param73（与观者左右相反）。
 */
export interface ZoneEllipse {
	cx: number
	cy: number
	rx: number
	ry: number
}

/** 命中优先级：小区域与细分区域优先于袖、脸、身体等大区，避免重叠吞掉细分点击 */
export const ZONE_ORDER: ZoneId[] = [
	'mouth',
	'leftHand',
	'rightHand',
	'leftFoot',
	'rightFoot',
	'chest',
	'hat',
	'face',
	'leftSleeve',
	'rightSleeve',
	'leftLeg',
	'rightLeg',
	'body'
]

/** 各区域主椭圆（静态降级中心与半径），归一化到模型原始画布 [0,1] 坐标（2895×4094 实测校准） */
export const ZONE_SHAPES: Record<ZoneId, ZoneEllipse> = {
	mouth: { cx: 0.5, cy: 0.196, rx: 0.05, ry: 0.022 },
	leftHand: { cx: 0.26, cy: 0.525, rx: 0.06, ry: 0.056 },
	rightHand: { cx: 0.7, cy: 0.525, rx: 0.06, ry: 0.056 },
	leftFoot: { cx: 0.41, cy: 0.905, rx: 0.05, ry: 0.055 },
	rightFoot: { cx: 0.61, cy: 0.905, rx: 0.05, ry: 0.055 },
	chest: { cx: 0.5, cy: 0.285, rx: 0.06, ry: 0.042 },
	hat: { cx: 0.465, cy: 0.072, rx: 0.106, ry: 0.065 },
	face: { cx: 0.5, cy: 0.166, rx: 0.09, ry: 0.064 },
	leftSleeve: { cx: 0.326, cy: 0.422, rx: 0.084, ry: 0.133 },
	rightSleeve: { cx: 0.665, cy: 0.422, rx: 0.084, ry: 0.133 },
	leftLeg: { cx: 0.405, cy: 0.635, rx: 0.048, ry: 0.08 },
	rightLeg: { cx: 0.56, cy: 0.635, rx: 0.048, ry: 0.08 },
	body: { cx: 0.5, cy: 0.38, rx: 0.111, ry: 0.175 }
}

/** 多椭圆外形并集：大腿+膝小腿、靴面+靴头分开近似，腿间 (.50,.75) 与鞋间保持空白 */
export const ZONE_ELLIPSES: Record<ZoneId, ZoneEllipse[]> = {
	mouth: [{ cx: 0.5, cy: 0.196, rx: 0.05, ry: 0.022 }],
	leftHand: [{ cx: 0.26, cy: 0.525, rx: 0.06, ry: 0.056 }],
	rightHand: [{ cx: 0.7, cy: 0.525, rx: 0.06, ry: 0.056 }],
	leftFoot: [
		{ cx: 0.41, cy: 0.905, rx: 0.05, ry: 0.055 },
		{ cx: 0.41, cy: 0.955, rx: 0.054, ry: 0.026 }
	],
	rightFoot: [
		{ cx: 0.61, cy: 0.905, rx: 0.05, ry: 0.055 },
		{ cx: 0.61, cy: 0.955, rx: 0.054, ry: 0.026 }
	],
	chest: [{ cx: 0.5, cy: 0.285, rx: 0.06, ry: 0.042 }],
	hat: [{ cx: 0.465, cy: 0.072, rx: 0.106, ry: 0.065 }],
	face: [{ cx: 0.5, cy: 0.166, rx: 0.09, ry: 0.064 }],
	leftSleeve: [{ cx: 0.326, cy: 0.422, rx: 0.084, ry: 0.133 }],
	rightSleeve: [{ cx: 0.665, cy: 0.422, rx: 0.084, ry: 0.133 }],
	leftLeg: [
		{ cx: 0.405, cy: 0.635, rx: 0.048, ry: 0.08 },
		{ cx: 0.4, cy: 0.775, rx: 0.042, ry: 0.075 }
	],
	rightLeg: [
		{ cx: 0.56, cy: 0.635, rx: 0.048, ry: 0.08 },
		{ cx: 0.59, cy: 0.775, rx: 0.042, ry: 0.075 }
	],
	body: [{ cx: 0.5, cy: 0.38, rx: 0.111, ry: 0.175 }]
}

export const PERFORMANCES: Record<string, PerformanceDef> = {
	// 单眨眼歪头（只动左眼，右眼保留动作/自然眨眼）
	winkTilt: {
		id: 'winkTilt',
		duration: 3.5,
		frames: [
			{ at: 0, params: { ParamEyeLOpen: 0, ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0.1, ParamBrowLY: 0 } },
			{ at: 0.32, params: { ParamEyeLOpen: 1, ParamAngleZ: 15, ParamBodyAngleZ: 5, ParamMouthForm: 0.85, ParamBrowLY: 0.5 } },
			{ at: 1.05, params: { ParamEyeLOpen: 0.9, ParamAngleZ: 13, ParamBodyAngleZ: 4, ParamMouthForm: 0.7, ParamBrowLY: 0.35 } },
			{ at: 1.2, params: { ParamEyeLOpen: 1, ParamAngleZ: 14, ParamBodyAngleZ: 4, ParamMouthForm: 0.85, ParamBrowLY: 0.45 } },
			{ at: 2.7, params: { ParamEyeLOpen: 0.95, ParamAngleZ: 11, ParamBodyAngleZ: 3, ParamMouthForm: 0.7, ParamBrowLY: 0.2 } },
			{ at: 3.5, params: { ParamEyeLOpen: 0, ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0.2, ParamBrowLY: 0 } }
		]
	},
	// 得意挑眉（不对称眉 + 半阖眼 + 坏笑）
	smugBrow: {
		id: 'smugBrow',
		duration: 3.8,
		frames: [
			{ at: 0, params: { ParamBrowLY: 0, ParamBrowRY: 0, ParamBrowLAngle: 0, ParamBrowRAngle: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0, ParamAngleZ: 0, ParamAngleX: 0 } },
			{ at: 0.45, params: { ParamBrowLY: 0.95, ParamBrowRY: -0.45, ParamBrowLAngle: -0.45, ParamBrowRAngle: 0.35, ParamEyeLOpen: 0.5, ParamEyeROpen: 0.45, ParamMouthForm: 0.7, ParamAngleZ: -9, ParamAngleX: 8 } },
			{ at: 1.5, params: { ParamBrowLY: 0.75, ParamBrowRY: -0.35, ParamBrowLAngle: -0.35, ParamBrowRAngle: 0.25, ParamEyeLOpen: 0.45, ParamEyeROpen: 0.45, ParamMouthForm: 0.85, ParamAngleZ: -7, ParamAngleX: 6 } },
			{ at: 2.9, params: { ParamBrowLY: 0.9, ParamBrowRY: -0.4, ParamBrowLAngle: -0.4, ParamBrowRAngle: 0.3, ParamEyeLOpen: 0.48, ParamEyeROpen: 0.48, ParamMouthForm: 0.75, ParamAngleZ: -8, ParamAngleX: 7 } },
			{ at: 3.8, params: { ParamBrowLY: 0, ParamBrowRY: 0, ParamBrowLAngle: 0, ParamBrowRAngle: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0, ParamAngleZ: 0, ParamAngleX: 0 } }
		]
	},
	// 眯眼笑（双眼笑眼参数 + 左右轻摆）
	happySmile: {
		id: 'happySmile',
		duration: 4.0,
		frames: [
			{ at: 0, params: { ParamEyeLSmile: 0, ParamEyeRSmile: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, ParamAngleZ: 0, ParamBodyAngleZ: 0 } },
			{ at: 0.4, params: { ParamEyeLSmile: 1, ParamEyeRSmile: 1, ParamEyeLOpen: 0.45, ParamEyeROpen: 0.45, ParamMouthForm: 1, ParamMouthOpenY: 0.35, ParamAngleZ: -7, ParamBodyAngleZ: -3 } },
			{ at: 1.1, params: { ParamEyeLSmile: 1, ParamEyeRSmile: 1, ParamEyeLOpen: 0.4, ParamEyeROpen: 0.4, ParamMouthForm: 1, ParamMouthOpenY: 0.25, ParamAngleZ: 7, ParamBodyAngleZ: 3 } },
			{ at: 1.8, params: { ParamEyeLSmile: 1, ParamEyeRSmile: 1, ParamEyeLOpen: 0.45, ParamEyeROpen: 0.45, ParamMouthForm: 1, ParamMouthOpenY: 0.4, ParamAngleZ: -6, ParamBodyAngleZ: -2 } },
			{ at: 2.8, params: { ParamEyeLSmile: 0.95, ParamEyeRSmile: 0.95, ParamEyeLOpen: 0.42, ParamEyeROpen: 0.42, ParamMouthForm: 0.95, ParamMouthOpenY: 0.2, ParamAngleZ: 4, ParamBodyAngleZ: 2 } },
			{ at: 4.0, params: { ParamEyeLSmile: 0, ParamEyeRSmile: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, ParamAngleZ: 0, ParamBodyAngleZ: 0 } }
		]
	},
	// 惊讶（睁眼开大、眉抬高、O 嘴、微后仰）
	surprise: {
		id: 'surprise',
		duration: 3.2,
		talk: false,
		frames: [
			{ at: 0, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, ParamAngleY: 0, ParamBodyAngleY: 0, ParamAngleX: 0 } },
			{ at: 0.2, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 1, ParamBrowRY: 1, ParamBrowLAngle: 0.25, ParamBrowRAngle: 0.25, ParamMouthForm: -0.45, ParamMouthOpenY: 0.8, ParamAngleY: -12, ParamBodyAngleY: -5, ParamAngleX: -5 } },
			{ at: 1.2, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 0.85, ParamBrowRY: 0.85, ParamBrowLAngle: 0.2, ParamBrowRAngle: 0.2, ParamMouthForm: -0.35, ParamMouthOpenY: 0.6, ParamAngleY: -8, ParamBodyAngleY: -4, ParamAngleX: -3 } },
			{ at: 2.4, params: { ParamEyeLOpen: 0.1, ParamEyeROpen: 0.1, ParamBrowLY: 0.5, ParamBrowRY: 0.5, ParamMouthForm: -0.15, ParamMouthOpenY: 0.3, ParamAngleY: -4, ParamBodyAngleY: -2, ParamAngleX: -1 } },
			{ at: 3.2, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamBrowLAngle: 0, ParamBrowRAngle: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, ParamAngleY: 0, ParamBodyAngleY: 0, ParamAngleX: 0 } }
		]
	},
	// 困倦点头（眼皮下垂、脑袋一点一点、最后回神）
	sleepyNod: {
		id: 'sleepyNod',
		duration: 4.6,
		talk: false,
		frames: [
			{ at: 0, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0 } },
			{ at: 0.8, params: { ParamEyeLOpen: 0.55, ParamEyeROpen: 0.55, ParamAngleY: -8, ParamAngleZ: 6, ParamBrowLY: -0.4, ParamBrowRY: -0.4, ParamMouthForm: -0.25 } },
			{ at: 1.7, params: { ParamEyeLOpen: 0.95, ParamEyeROpen: 0.95, ParamAngleY: -17, ParamAngleZ: 11, ParamBrowLY: -0.5, ParamBrowRY: -0.5, ParamMouthForm: -0.3 } },
			{ at: 2.15, params: { ParamEyeLOpen: 0.35, ParamEyeROpen: 0.35, ParamAngleY: 4, ParamAngleZ: -3, ParamBrowLY: 0.2, ParamBrowRY: 0.2, ParamMouthForm: 0.1 } },
			{ at: 3.0, params: { ParamEyeLOpen: 0.9, ParamEyeROpen: 0.9, ParamAngleY: -15, ParamAngleZ: 10, ParamBrowLY: -0.5, ParamBrowRY: -0.5, ParamMouthForm: -0.25 } },
			{ at: 3.6, params: { ParamEyeLOpen: 0.2, ParamEyeROpen: 0.2, ParamAngleY: 5, ParamAngleZ: -2, ParamBrowLY: 0.3, ParamBrowRY: 0.3, ParamMouthForm: 0.2 } },
			{ at: 4.6, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0 } }
		]
	},
	// 画面左袖抬起（角色右臂 Param2 上臂/Param6 小臂/Param72 伸展 + 身体往左倾，方向与右袖相反）
	sleeveScreenLeft: {
		id: 'sleeveScreenLeft',
		duration: 3.6,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0, Param2: 0, Param6: 0, Param72: 1 } },
			{ at: 0.4, params: { ParamAngleZ: -13, ParamBodyAngleZ: -7, ParamMouthForm: 0.8, Param2: 0.38, Param6: 0.52, Param72: 1 } },
			{ at: 1.1, params: { ParamAngleZ: -9, ParamBodyAngleZ: -5, ParamMouthForm: 0.9, Param2: 0.28, Param6: 0.36, Param72: 0.9 } },
			{ at: 1.8, params: { ParamAngleZ: -13, ParamBodyAngleZ: -7, ParamMouthForm: 0.85, Param2: 0.46, Param6: 0.58, Param72: 1 } },
			{ at: 2.8, params: { ParamAngleZ: -7, ParamBodyAngleZ: -4, ParamMouthForm: 0.7, Param2: 0.3, Param6: 0.4, Param72: 0.95 } },
			{ at: 3.6, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0, Param2: 0, Param6: 0, Param72: 1 } }
		]
	},
	// 画面右袖抬起（角色左臂 Param5 上臂/Param4 小臂/Param73 伸展 + 身体往右倾）
	sleeveScreenRight: {
		id: 'sleeveScreenRight',
		duration: 3.6,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0, Param5: 0, Param4: 0, Param73: 1 } },
			{ at: 0.4, params: { ParamAngleZ: 13, ParamBodyAngleZ: 7, ParamMouthForm: 0.8, Param5: 0.38, Param4: 0.52, Param73: 1 } },
			{ at: 1.1, params: { ParamAngleZ: 9, ParamBodyAngleZ: 5, ParamMouthForm: 0.9, Param5: 0.28, Param4: 0.36, Param73: 0.9 } },
			{ at: 1.8, params: { ParamAngleZ: 13, ParamBodyAngleZ: 7, ParamMouthForm: 0.85, Param5: 0.46, Param4: 0.58, Param73: 1 } },
			{ at: 2.8, params: { ParamAngleZ: 7, ParamBodyAngleZ: 4, ParamMouthForm: 0.7, Param5: 0.3, Param4: 0.4, Param73: 0.95 } },
			{ at: 3.6, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0, Param5: 0, Param4: 0, Param73: 1 } }
		]
	},
	// 节日专属：元旦开年双袖报喜
	newYearToast: {
		id: 'newYearToast',
		duration: 4.4,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamMouthForm: 0.3, ParamEyeLOpen: 0, ParamEyeROpen: 0, Param2: 0, Param5: 0, Param72: 1, Param73: 1 } },
			{ at: 0.5, params: { ParamAngleZ: -8, ParamMouthForm: 1, ParamEyeLSmile: 0.8, ParamEyeRSmile: 0.8, ParamEyeLOpen: 0.4, ParamEyeROpen: 0.4, Param2: 0.34, Param5: 0.34, Param72: 1, Param73: 1 } },
			{ at: 1.3, params: { ParamAngleZ: 8, ParamMouthForm: 1, ParamEyeLOpen: 1, ParamEyeROpen: 0, Param2: 0.44, Param5: 0.44, Param72: 1, Param73: 1 } },
			{ at: 2.3, params: { ParamAngleZ: -6, ParamMouthForm: 0.9, ParamEyeLSmile: 1, ParamEyeRSmile: 1, ParamEyeLOpen: 0.4, ParamEyeROpen: 0.4, Param2: 0.32, Param5: 0.32, Param72: 0.95, Param73: 0.95 } },
			{ at: 3.5, params: { ParamAngleZ: 0, ParamMouthForm: 0.7, ParamEyeLOpen: 0, ParamEyeROpen: 0, Param2: 0.25, Param5: 0.25, Param72: 0.95, Param73: 0.95 } },
			{ at: 4.4, params: { ParamAngleZ: 0, ParamMouthForm: 0, ParamEyeLSmile: 0, ParamEyeRSmile: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, Param2: 0, Param5: 0, Param72: 1, Param73: 1 } }
		]
	},
	// 节日专属：愚人节假装困倦后突然反转坏笑
	aprilTrick: {
		id: 'aprilTrick',
		duration: 4.2,
		talk: false,
		frames: [
			{ at: 0, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamMouthForm: 0 } },
			{ at: 0.7, params: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamAngleY: -12, ParamAngleZ: 8, ParamMouthForm: -0.2 } },
			{ at: 1.5, params: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamAngleY: -10, ParamAngleZ: 7, ParamMouthForm: -0.2 } },
			{ at: 1.75, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleY: 10, ParamAngleZ: -10, ParamBrowLY: 0.8, ParamBrowRY: -0.3, ParamMouthForm: 0.6, ParamMouthOpenY: 0.6 } },
			{ at: 2.6, params: { ParamEyeLOpen: 1, ParamEyeROpen: 0, ParamAngleY: 4, ParamAngleZ: 12, ParamBrowLY: 0.7, ParamBrowRY: -0.3, ParamMouthForm: 0.9, ParamMouthOpenY: 0.2 } },
			{ at: 4.2, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0 } }
		]
	},
	// 节日专属：万圣节装睡骗糖后睁眼惊吓/卖萌
	halloweenPeek: {
		id: 'halloweenPeek',
		duration: 4.2,
		frames: [
			{ at: 0, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamBrowLY: 0, ParamBrowRY: 0 } },
			{ at: 0.8, params: { ParamEyeLOpen: 0.9, ParamEyeROpen: 0.9, ParamAngleZ: -12, ParamMouthForm: -0.2, ParamBrowLY: -0.4, ParamBrowRY: -0.4 } },
			{ at: 1.5, params: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamAngleZ: -14, ParamMouthForm: -0.25, ParamBrowLY: -0.5, ParamBrowRY: -0.5 } },
			{ at: 1.85, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleZ: 14, ParamMouthForm: 0.95, ParamBrowLY: 0.9, ParamBrowRY: 0.9 } },
			{ at: 3.0, params: { ParamEyeLOpen: 0.2, ParamEyeROpen: 0, ParamAngleZ: -8, ParamMouthForm: 0.85, ParamBrowLY: 0.4, ParamBrowRY: 0.2 } },
			{ at: 4.2, params: { ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamBrowLY: 0, ParamBrowRY: 0 } }
		]
	},
	// 节日专属：平安夜温柔眨眼与轻晃
	xmasEveWarm: {
		id: 'xmasEveWarm',
		duration: 4.4,
		frames: [
			{ at: 0, params: { ParamEyeLSmile: 0, ParamEyeRSmile: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0.2, ParamAngleZ: 0 } },
			{ at: 0.8, params: { ParamEyeLSmile: 0.75, ParamEyeRSmile: 0.75, ParamEyeLOpen: 0.35, ParamEyeROpen: 0.35, ParamMouthForm: 0.7, ParamAngleZ: 8 } },
			{ at: 1.9, params: { ParamEyeLSmile: 0.75, ParamEyeRSmile: 0.75, ParamEyeLOpen: 0.95, ParamEyeROpen: 0.95, ParamMouthForm: 0.75, ParamAngleZ: 9 } },
			{ at: 2.3, params: { ParamEyeLSmile: 0.85, ParamEyeRSmile: 0.85, ParamEyeLOpen: 0.25, ParamEyeROpen: 0.25, ParamMouthForm: 0.85, ParamAngleZ: -6 } },
			{ at: 3.4, params: { ParamEyeLSmile: 0.8, ParamEyeRSmile: 0.8, ParamEyeLOpen: 0.3, ParamEyeROpen: 0.3, ParamMouthForm: 0.8, ParamAngleZ: 3 } },
			{ at: 4.4, params: { ParamEyeLSmile: 0, ParamEyeRSmile: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0, ParamAngleZ: 0 } }
		]
	},
	// 节日专属：圣诞节双袖铃铛摇
	xmasJingle: {
		id: 'xmasJingle',
		duration: 4.2,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0.3, ParamEyeLSmile: 0, ParamEyeRSmile: 0, Param2: 0, Param5: 0, Param72: 1, Param73: 1 } },
			{ at: 0.45, params: { ParamAngleZ: -10, ParamBodyAngleZ: -5, ParamMouthForm: 1, ParamEyeLSmile: 0.9, ParamEyeRSmile: 0.9, Param2: 0.4, Param5: 0.3, Param72: 1, Param73: 0.95 } },
			{ at: 1.0, params: { ParamAngleZ: 10, ParamBodyAngleZ: 5, ParamMouthForm: 1, ParamEyeLSmile: 1, ParamEyeRSmile: 1, Param2: 0.28, Param5: 0.42, Param72: 0.95, Param73: 1 } },
			{ at: 1.6, params: { ParamAngleZ: -10, ParamBodyAngleZ: -5, ParamMouthForm: 1, ParamEyeLSmile: 1, ParamEyeRSmile: 1, Param2: 0.4, Param5: 0.3, Param72: 1, Param73: 0.95 } },
			{ at: 2.2, params: { ParamAngleZ: 8, ParamBodyAngleZ: 4, ParamMouthForm: 0.95, ParamEyeLSmile: 0.9, ParamEyeRSmile: 0.9, Param2: 0.3, Param5: 0.4, Param72: 0.95, Param73: 1 } },
			{ at: 3.2, params: { ParamAngleZ: -4, ParamBodyAngleZ: -2, ParamMouthForm: 0.85, ParamEyeLSmile: 0.7, ParamEyeRSmile: 0.7, Param2: 0.26, Param5: 0.26, Param72: 0.95, Param73: 0.95 } },
			{ at: 4.2, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamMouthForm: 0, ParamEyeLSmile: 0, ParamEyeRSmile: 0, Param2: 0, Param5: 0, Param72: 1, Param73: 1 } }
		]
	},
	// 节日专属：跨年夜倒数贴近+零点眨眼
	yearCountdown: {
		id: 'yearCountdown',
		duration: 4.6,
		frames: [
			{ at: 0, params: { ParamAngleY: 0, ParamAngleZ: 0, ParamBodyAngleY: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0.3 } },
			{ at: 0.8, params: { ParamAngleY: 8, ParamAngleZ: -6, ParamBodyAngleY: 6, ParamEyeLOpen: 0.2, ParamEyeROpen: 0.2, ParamMouthForm: 0.5 } },
			{ at: 1.8, params: { ParamAngleY: 12, ParamAngleZ: 6, ParamBodyAngleY: 8, ParamBrowLY: 0.6, ParamBrowRY: 0.6, ParamEyeLOpen: 0.25, ParamEyeROpen: 0.25, ParamMouthForm: 0.8 } },
			{ at: 2.7, params: { ParamAngleY: 6, ParamAngleZ: 12, ParamBodyAngleY: 6, ParamBrowLY: 0.4, ParamBrowRY: 0.4, ParamEyeLOpen: 1, ParamEyeROpen: 0, ParamMouthForm: 1 } },
			{ at: 3.6, params: { ParamAngleY: 2, ParamAngleZ: -4, ParamBodyAngleY: 2, ParamBrowLY: 0, ParamBrowRY: 0, ParamEyeLSmile: 0.9, ParamEyeRSmile: 0.9, ParamEyeLOpen: 0.3, ParamEyeROpen: 0.3, ParamMouthForm: 1 } },
			{ at: 4.6, params: { ParamAngleY: 0, ParamAngleZ: 0, ParamBodyAngleY: 0, ParamEyeLSmile: 0, ParamEyeRSmile: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamMouthForm: 0 } }
		]
	},
	// 分区点击专属小动作：帽饰轻晃、戳脸嘟嘴、拉衣角晃身
	hatBoop: {
		id: 'hatBoop',
		duration: 3.2,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamAngleY: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0.2 } },
			{ at: 0.25, params: { ParamAngleZ: -11, ParamAngleY: -6, ParamBrowLY: 0.5, ParamBrowRY: 0.5, ParamMouthForm: -0.3 } },
			{ at: 0.55, params: { ParamAngleZ: 10, ParamAngleY: 3, ParamBrowLY: 0.4, ParamBrowRY: 0.4, ParamMouthForm: 0.3 } },
			{ at: 0.85, params: { ParamAngleZ: -7, ParamAngleY: -2, ParamBrowLY: 0.3, ParamBrowRY: 0.3, ParamMouthForm: 0.5 } },
			{ at: 1.5, params: { ParamAngleZ: -4, ParamAngleY: 0, ParamBrowLY: 0.2, ParamBrowRY: 0.2, ParamMouthForm: 0.7 } },
			{ at: 3.2, params: { ParamAngleZ: 0, ParamAngleY: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0.2 } }
		]
	},
	cheekPoke: {
		id: 'cheekPoke',
		duration: 3.2,
		frames: [
			{ at: 0, params: { ParamAngleX: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0 } },
			{ at: 0.25, params: { ParamAngleX: -13, ParamAngleZ: 9, ParamMouthForm: -0.75, ParamEyeLOpen: 0.25, ParamEyeROpen: 0.25 } },
			{ at: 1.2, params: { ParamAngleX: -10, ParamAngleZ: 7, ParamMouthForm: -0.65, ParamEyeLOpen: 0.35, ParamEyeROpen: 0.35 } },
			{ at: 1.8, params: { ParamAngleX: 3, ParamAngleZ: -5, ParamMouthForm: -0.3, ParamEyeLOpen: 0.1, ParamEyeROpen: 0.1 } },
			{ at: 3.2, params: { ParamAngleX: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0 } }
		]
	},
	bodyWiggle: {
		id: 'bodyWiggle',
		duration: 3.4,
		frames: [
			{ at: 0, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamMouthForm: 0.2 } },
			{ at: 0.35, params: { ParamBodyAngleX: 8, ParamBodyAngleZ: 5, ParamAngleZ: -7, ParamMouthForm: 0.6 } },
			{ at: 0.85, params: { ParamBodyAngleX: -8, ParamBodyAngleZ: -5, ParamAngleZ: 7, ParamMouthForm: 0.8 } },
			{ at: 1.35, params: { ParamBodyAngleX: 6, ParamBodyAngleZ: 4, ParamAngleZ: -5, ParamMouthForm: 0.9 } },
			{ at: 2.1, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 4, ParamMouthForm: 0.85 } },
			{ at: 3.4, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamMouthForm: 0.2 } }
		]
	},
	// 嘴部：嘘声收声（talk:false 专门口型，手靠近嘴边示意安静后坏笑）
	mouthHush: {
		id: 'mouthHush',
		duration: 3.6,
		talk: false,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamEyeLOpen: 0, Param2: 0, Param6: 0, Param72: 1 } },
			{ at: 0.4, params: { ParamAngleZ: -8, ParamMouthForm: -0.45, ParamMouthOpenY: 0.08, ParamBrowLY: 0.3, ParamBrowRY: 0.3, ParamEyeLOpen: 0.2, Param2: 0.28, Param6: 0.56, Param72: 0.92 } },
			{ at: 1.4, params: { ParamAngleZ: -7, ParamMouthForm: -0.5, ParamMouthOpenY: 0.05, ParamBrowLY: 0.35, ParamBrowRY: 0.35, ParamEyeLOpen: 0.25, Param2: 0.3, Param6: 0.58, Param72: 0.92 } },
			{ at: 2.2, params: { ParamAngleZ: 6, ParamMouthForm: 0.85, ParamMouthOpenY: 0.25, ParamBrowLY: 0.5, ParamBrowRY: -0.2, ParamEyeLOpen: 1, Param2: 0.18, Param6: 0.35, Param72: 0.96 } },
			{ at: 3.6, params: { ParamAngleZ: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamEyeLOpen: 0, Param2: 0, Param6: 0, Param72: 1 } }
		]
	},
	// 嘴部：假闭麦再开麦（先抿嘴面瘫，随后突然开麦大笑）
	mouthMuteUnmute: {
		id: 'mouthMuteUnmute',
		duration: 4.2,
		talk: false,
		frames: [
			{ at: 0, params: { ParamMouthForm: 0, ParamMouthOpenY: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamAngleY: 0, ParamAngleX: 0, ParamAngleZ: 0 } },
			{ at: 0.5, params: { ParamMouthForm: -0.3, ParamMouthOpenY: 0, ParamEyeLOpen: 0.55, ParamEyeROpen: 0.55, ParamBrowLY: -0.2, ParamBrowRY: -0.2, ParamAngleY: -6, ParamAngleX: 0, ParamAngleZ: 3 } },
			{ at: 1.4, params: { ParamMouthForm: -0.2, ParamMouthOpenY: 0, ParamEyeLOpen: 0.6, ParamEyeROpen: 0.6, ParamBrowLY: -0.15, ParamBrowRY: -0.15, ParamAngleY: -4, ParamAngleX: 5, ParamAngleZ: 4 } },
			{ at: 1.65, params: { ParamMouthForm: 0.2, ParamMouthOpenY: 0.85, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 1, ParamBrowRY: 1, ParamAngleY: 8, ParamAngleX: 0, ParamAngleZ: -5 } },
			{ at: 2.6, params: { ParamMouthForm: 0.9, ParamMouthOpenY: 0.55, ParamEyeLOpen: 0.2, ParamEyeROpen: 0, ParamBrowLY: 0.6, ParamBrowRY: 0.4, ParamAngleY: 4, ParamAngleX: 0, ParamAngleZ: -8 } },
			{ at: 4.2, params: { ParamMouthForm: 0, ParamMouthOpenY: 0, ParamEyeLOpen: 0, ParamEyeROpen: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamAngleY: 0, ParamAngleX: 0, ParamAngleZ: 0 } }
		]
	},
	// 胸前：整理衣领蝴蝶结（custom 映射蝴蝶结物理参数 min/max）+ 得意点头
	bowTieAdjust: {
		id: 'bowTieAdjust',
		duration: 3.8,
		frames: [
			{ at: 0, params: { ParamAngleY: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, Param2: 0, Param6: 0, Param72: 1 }, custom: { Param92: 0, Param93: 0, Param94: 0 } },
			{ at: 0.45, params: { ParamAngleY: 6, ParamAngleZ: -6, ParamBrowLY: 0.4, ParamBrowRY: 0.2, ParamMouthForm: 0.5, Param2: 0.24, Param6: 0.48, Param72: 0.95 }, custom: { Param92: -0.6, Param93: 0.5, Param94: -0.4 } },
			{ at: 1.1, params: { ParamAngleY: -4, ParamAngleZ: 5, ParamBrowLY: 0.3, ParamBrowRY: 0.4, ParamMouthForm: 0.7, Param2: 0.22, Param6: 0.44, Param72: 0.95 }, custom: { Param92: 0.6, Param93: -0.5, Param94: 0.4 } },
			{ at: 1.9, params: { ParamAngleY: 3, ParamAngleZ: -4, ParamBrowLY: 0.8, ParamBrowRY: -0.3, ParamMouthForm: 0.9, Param2: 0.2, Param6: 0.4, Param72: 0.96 }, custom: { Param92: -0.25, Param93: 0.2, Param94: -0.2 } },
			{ at: 2.8, params: { ParamAngleY: 2, ParamAngleZ: 3, ParamBrowLY: 0.5, ParamBrowRY: 0, ParamMouthForm: 0.8, Param2: 0.1, Param6: 0.2, Param72: 0.98 }, custom: { Param92: 0.15, Param93: -0.1, Param94: 0.1 } },
			{ at: 3.8, params: { ParamAngleY: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, Param2: 0, Param6: 0, Param72: 1 }, custom: { Param92: 0, Param93: 0, Param94: 0 } }
		]
	},
	// 胸前：心跳收音麦双跳节奏 + 手按胸前
	chestBeatMic: {
		id: 'chestBeatMic',
		duration: 4.0,
		talk: false,
		frames: [
			{ at: 0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param6: 0, Param72: 1 }, custom: { Param93: 0 } },
			{ at: 0.3, params: { ParamBodyAngleY: -4, ParamBodyAngleX: 3, ParamAngleY: 5, ParamMouthForm: -0.2, ParamMouthOpenY: 0.3, Param2: 0.26, Param6: 0.58, Param72: 0.95 }, custom: { Param93: 0.6 } },
			{ at: 0.55, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0.2, ParamMouthOpenY: 0.1, Param2: 0.24, Param6: 0.54, Param72: 0.95 }, custom: { Param93: 0.1 } },
			{ at: 0.8, params: { ParamBodyAngleY: -5, ParamBodyAngleX: 4, ParamAngleY: 6, ParamMouthForm: 0.4, ParamMouthOpenY: 0.45, Param2: 0.27, Param6: 0.6, Param72: 0.95 }, custom: { Param93: 0.75 } },
			{ at: 1.3, params: { ParamBodyAngleY: -1, ParamBodyAngleX: 1, ParamAngleY: 2, ParamMouthForm: 0.6, ParamMouthOpenY: 0.2, Param2: 0.25, Param6: 0.56, Param72: 0.96 }, custom: { Param93: 0.2 } },
			{ at: 2.1, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 4, ParamMouthForm: 0.85, ParamMouthOpenY: 0.4, Param2: 0.22, Param6: 0.5, Param72: 0.97 }, custom: { Param93: 0 } },
			{ at: 4.0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param6: 0, Param72: 1 }, custom: { Param93: 0 } }
		]
	},
	// 画面左手（角色右臂）：高举击掌，方向与右手相反
	highFiveScreenLeft: {
		id: 'highFiveScreenLeft',
		duration: 3.5,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamBodyAngleX: 0, ParamMouthForm: 0.2, Param2: 0, Param6: 0, Param72: 1 } },
			{ at: 0.35, params: { ParamAngleZ: -14, ParamBodyAngleZ: -6, ParamBodyAngleX: -5, ParamMouthForm: 0.9, Param2: 0.44, Param6: 0.5, Param72: 1 } },
			{ at: 0.6, params: { ParamAngleZ: -17, ParamBodyAngleZ: -8, ParamBodyAngleX: -6, ParamMouthForm: 1, Param2: 0.46, Param6: 0.56, Param72: 1 } },
			{ at: 1.5, params: { ParamAngleZ: -12, ParamBodyAngleZ: -5, ParamBodyAngleX: -4, ParamMouthForm: 0.85, Param2: 0.4, Param6: 0.46, Param72: 0.98 } },
			{ at: 2.2, params: { ParamAngleZ: -15, ParamBodyAngleZ: -6, ParamBodyAngleX: -5, ParamMouthForm: 0.95, Param2: 0.44, Param6: 0.54, Param72: 1 } },
			{ at: 3.5, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamBodyAngleX: 0, ParamMouthForm: 0, Param2: 0, Param6: 0, Param72: 1 } }
		]
	},
	// 画面左手（角色右臂）：袖中藏牌后故作无辜
	cardHideScreenLeft: {
		id: 'cardHideScreenLeft',
		duration: 4.0,
		talk: false,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamAngleX: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param6: 0, Param72: 1 }, custom: { Param88: 0 } },
			{ at: 0.45, params: { ParamAngleZ: -10, ParamAngleX: -8, ParamBrowLY: 0.7, ParamBrowRY: 0.1, ParamMouthForm: 0.6, ParamMouthOpenY: 0.2, Param2: 0.36, Param6: 0.58, Param72: 0.88 }, custom: { Param88: 0.7 } },
			{ at: 1.0, params: { ParamAngleZ: -6, ParamAngleX: 6, ParamBrowLY: 0.4, ParamBrowRY: -0.3, ParamMouthForm: -0.2, ParamMouthOpenY: 0.1, Param2: 0.3, Param6: 0.5, Param72: 0.92 }, custom: { Param88: -0.4 } },
			{ at: 1.9, params: { ParamAngleZ: -12, ParamAngleX: 12, ParamBrowLY: 0.85, ParamBrowRY: -0.4, ParamMouthForm: 0.9, ParamMouthOpenY: 0.25, Param2: 0.34, Param6: 0.55, Param72: 0.98 }, custom: { Param88: 0.5 } },
			{ at: 3.0, params: { ParamAngleZ: -4, ParamAngleX: 4, ParamBrowLY: 0.4, ParamBrowRY: -0.1, ParamMouthForm: 0.7, ParamMouthOpenY: 0.1, Param2: 0.16, Param6: 0.25, Param72: 1 }, custom: { Param88: 0.1 } },
			{ at: 4.0, params: { ParamAngleZ: 0, ParamAngleX: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param6: 0, Param72: 1 }, custom: { Param88: 0 } }
		]
	},
	// 画面右手（角色左手）：高举击掌，镜像左手方向
	highFiveScreenRight: {
		id: 'highFiveScreenRight',
		duration: 3.7,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamBodyAngleX: 0, ParamMouthForm: 0.2, Param5: 0, Param4: 0, Param73: 1 } },
			{ at: 0.4, params: { ParamAngleZ: 14, ParamBodyAngleZ: 6, ParamBodyAngleX: 5, ParamMouthForm: 0.9, Param5: 0.44, Param4: 0.5, Param73: 1 } },
			{ at: 0.68, params: { ParamAngleZ: 17, ParamBodyAngleZ: 8, ParamBodyAngleX: 6, ParamMouthForm: 1, Param5: 0.46, Param4: 0.56, Param73: 1 } },
			{ at: 1.6, params: { ParamAngleZ: 11, ParamBodyAngleZ: 5, ParamBodyAngleX: 4, ParamMouthForm: 0.8, Param5: 0.38, Param4: 0.44, Param73: 0.98 } },
			{ at: 2.35, params: { ParamAngleZ: 15, ParamBodyAngleZ: 6, ParamBodyAngleX: 5, ParamMouthForm: 0.95, Param5: 0.43, Param4: 0.52, Param73: 1 } },
			{ at: 3.7, params: { ParamAngleZ: 0, ParamBodyAngleZ: 0, ParamBodyAngleX: 0, ParamMouthForm: 0, Param5: 0, Param4: 0, Param73: 1 } }
		]
	},
	// 画面右手（角色左手）：向外亮牌挥臂变魔术
	cardRevealScreenRight: {
		id: 'cardRevealScreenRight',
		duration: 4.1,
		talk: false,
		frames: [
			{ at: 0, params: { ParamAngleZ: 0, ParamAngleX: 0, ParamEyeLOpen: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0.1, ParamMouthOpenY: 0, Param5: 0, Param4: 0, Param73: 1 }, custom: { Param88: 0 } },
			{ at: 0.5, params: { ParamAngleZ: 12, ParamAngleX: 10, ParamEyeLOpen: 0.2, ParamBrowLY: 0.3, ParamBrowRY: 0.7, ParamMouthForm: 0.5, ParamMouthOpenY: 0.25, Param5: 0.32, Param4: 0.4, Param73: 0.92 }, custom: { Param88: -0.5 } },
			{ at: 1.2, params: { ParamAngleZ: 16, ParamAngleX: -10, ParamEyeLOpen: 1, ParamBrowLY: 0.6, ParamBrowRY: 0.9, ParamMouthForm: 0.95, ParamMouthOpenY: 0.35, Param5: 0.44, Param4: 0.6, Param73: 1 }, custom: { Param88: 0.8 } },
			{ at: 2.2, params: { ParamAngleZ: -6, ParamAngleX: -8, ParamEyeLOpen: 0, ParamBrowLY: 0.5, ParamBrowRY: 0.5, ParamMouthForm: 0.85, ParamMouthOpenY: 0.2, Param5: 0.36, Param4: 0.48, Param73: 0.96 }, custom: { Param88: -0.6 } },
			{ at: 3.1, params: { ParamAngleZ: 6, ParamAngleX: 4, ParamEyeLOpen: 0.1, ParamBrowLY: 0.3, ParamBrowRY: 0.3, ParamMouthForm: 0.7, ParamMouthOpenY: 0.15, Param5: 0.22, Param4: 0.34, Param73: 1 }, custom: { Param88: 0.2 } },
			{ at: 4.1, params: { ParamAngleZ: 0, ParamAngleX: 0, ParamEyeLOpen: 0, ParamBrowLY: 0, ParamBrowRY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param5: 0, Param4: 0, Param73: 1 }, custom: { Param88: 0 } }
		]
	},
	// 左腿：向左重心踏步（身体重心横移+反向摆臂，三次快步）
	legStepScreenLeft: {
		id: 'legStepScreenLeft',
		duration: 3.8,
		frames: [
			{ at: 0, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamAngleY: 0, Param2: 0, Param5: 0, ParamMouthForm: 0.2 } },
			{ at: 0.35, params: { ParamBodyAngleX: -7, ParamBodyAngleZ: -6, ParamAngleZ: 8, ParamAngleY: -4, Param2: 0.26, Param5: 0.14, ParamMouthForm: 0.6 } },
			{ at: 0.75, params: { ParamBodyAngleX: 3, ParamBodyAngleZ: 2, ParamAngleZ: -4, ParamAngleY: 3, Param2: 0.12, Param5: 0.24, ParamMouthForm: 0.5 } },
			{ at: 1.15, params: { ParamBodyAngleX: -8, ParamBodyAngleZ: -7, ParamAngleZ: 9, ParamAngleY: -5, Param2: 0.3, Param5: 0.12, ParamMouthForm: 0.8 } },
			{ at: 1.65, params: { ParamBodyAngleX: 2, ParamBodyAngleZ: 2, ParamAngleZ: -3, ParamAngleY: 2, Param2: 0.14, Param5: 0.2, ParamMouthForm: 0.6 } },
			{ at: 2.3, params: { ParamBodyAngleX: -6, ParamBodyAngleZ: -5, ParamAngleZ: 7, ParamAngleY: -3, Param2: 0.24, Param5: 0.14, ParamMouthForm: 0.85 } },
			{ at: 3.8, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamAngleY: 0, Param2: 0, Param5: 0, ParamMouthForm: 0.2 } }
		]
	},
	// 左腿：慢速左倾律动（较踏步更缓的摆胯与屈膝点头）
	legSwayScreenLeft: {
		id: 'legSwayScreenLeft',
		duration: 4.2,
		frames: [
			{ at: 0, params: { ParamBodyAngleX: 0, ParamBodyAngleY: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamMouthForm: 0.2 } },
			{ at: 0.65, params: { ParamBodyAngleX: -6, ParamBodyAngleY: -4, ParamBodyAngleZ: -5, ParamAngleZ: -8, ParamBrowLY: 0.4, ParamMouthForm: 0.7 } },
			{ at: 1.3, params: { ParamBodyAngleX: -3, ParamBodyAngleY: 0, ParamBodyAngleZ: -2, ParamAngleZ: -4, ParamBrowLY: 0.2, ParamMouthForm: 0.5 } },
			{ at: 1.95, params: { ParamBodyAngleX: -8, ParamBodyAngleY: -5, ParamBodyAngleZ: -7, ParamAngleZ: -11, ParamBrowLY: 0.5, ParamMouthForm: 0.85 } },
			{ at: 2.8, params: { ParamBodyAngleX: -2, ParamBodyAngleY: -1, ParamBodyAngleZ: -2, ParamAngleZ: 4, ParamBrowLY: 0.25, ParamMouthForm: 0.6 } },
			{ at: 4.2, params: { ParamBodyAngleX: 0, ParamBodyAngleY: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamBrowLY: 0, ParamMouthForm: 0.2 } }
		]
	},
	// 右腿：向右重心踏步，首拍方向与左腿相反
	legStepScreenRight: {
		id: 'legStepScreenRight',
		duration: 3.9,
		frames: [
			{ at: 0, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamAngleY: 0, Param2: 0, Param5: 0, ParamMouthForm: 0.2 } },
			{ at: 0.4, params: { ParamBodyAngleX: 7, ParamBodyAngleZ: 6, ParamAngleZ: -8, ParamAngleY: 4, Param2: 0.14, Param5: 0.26, ParamMouthForm: 0.6 } },
			{ at: 0.85, params: { ParamBodyAngleX: -3, ParamBodyAngleZ: -2, ParamAngleZ: 4, ParamAngleY: -3, Param2: 0.24, Param5: 0.12, ParamMouthForm: 0.5 } },
			{ at: 1.3, params: { ParamBodyAngleX: 8, ParamBodyAngleZ: 7, ParamAngleZ: -9, ParamAngleY: 5, Param2: 0.12, Param5: 0.3, ParamMouthForm: 0.8 } },
			{ at: 1.85, params: { ParamBodyAngleX: -2, ParamBodyAngleZ: -2, ParamAngleZ: 3, ParamAngleY: -2, Param2: 0.2, Param5: 0.14, ParamMouthForm: 0.6 } },
			{ at: 2.45, params: { ParamBodyAngleX: 6, ParamBodyAngleZ: 5, ParamAngleZ: -7, ParamAngleY: 3, Param2: 0.14, Param5: 0.24, ParamMouthForm: 0.85 } },
			{ at: 3.9, params: { ParamBodyAngleX: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamAngleY: 0, Param2: 0, Param5: 0, ParamMouthForm: 0.2 } }
		]
	},
	// 右腿：慢速右倾律动
	legSwayScreenRight: {
		id: 'legSwayScreenRight',
		duration: 4.4,
		frames: [
			{ at: 0, params: { ParamBodyAngleX: 0, ParamBodyAngleY: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamBrowRY: 0, ParamMouthForm: 0.2 } },
			{ at: 0.7, params: { ParamBodyAngleX: 6, ParamBodyAngleY: -4, ParamBodyAngleZ: 5, ParamAngleZ: 8, ParamBrowRY: 0.4, ParamMouthForm: 0.7 } },
			{ at: 1.4, params: { ParamBodyAngleX: 3, ParamBodyAngleY: 0, ParamBodyAngleZ: 2, ParamAngleZ: 4, ParamBrowRY: 0.2, ParamMouthForm: 0.5 } },
			{ at: 2.05, params: { ParamBodyAngleX: 8, ParamBodyAngleY: -5, ParamBodyAngleZ: 7, ParamAngleZ: 11, ParamBrowRY: 0.5, ParamMouthForm: 0.85 } },
			{ at: 2.95, params: { ParamBodyAngleX: 2, ParamBodyAngleY: -1, ParamBodyAngleZ: 2, ParamAngleZ: -4, ParamBrowRY: 0.25, ParamMouthForm: 0.6 } },
			{ at: 4.4, params: { ParamBodyAngleX: 0, ParamBodyAngleY: 0, ParamBodyAngleZ: 0, ParamAngleZ: 0, ParamBrowRY: 0, ParamMouthForm: 0.2 } }
		]
	},
	// 左脚（左靴，角色右脚鞋带 Param19/49）：高频清脆打拍子，节奏快于腿部舞步
	footTapScreenLeft: {
		id: 'footTapScreenLeft',
		duration: 3.4,
		talk: false,
		frames: [
			{ at: 0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0.1, ParamMouthOpenY: 0 }, custom: { Param19: 0, Param49: 0 } },
			{ at: 0.25, params: { ParamBodyAngleY: -3, ParamBodyAngleX: -3, ParamAngleY: -5, ParamMouthForm: 0.4, ParamMouthOpenY: 0.15 }, custom: { Param19: 0.8, Param49: 0.6 } },
			{ at: 0.5, params: { ParamBodyAngleY: 0, ParamBodyAngleX: -1, ParamAngleY: 0, ParamMouthForm: 0.3, ParamMouthOpenY: 0 }, custom: { Param19: -0.3, Param49: -0.2 } },
			{ at: 0.78, params: { ParamBodyAngleY: -3.5, ParamBodyAngleX: -4, ParamAngleY: -6, ParamMouthForm: 0.6, ParamMouthOpenY: 0.2 }, custom: { Param19: 0.9, Param49: 0.7 } },
			{ at: 1.1, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 1, ParamAngleY: 2, ParamMouthForm: 0.5, ParamMouthOpenY: 0 }, custom: { Param19: -0.4, Param49: -0.3 } },
			{ at: 1.36, params: { ParamBodyAngleY: -4, ParamBodyAngleX: -3, ParamAngleY: -5, ParamMouthForm: 0.8, ParamMouthOpenY: 0.25 }, custom: { Param19: 1, Param49: 0.8 } },
			{ at: 2.2, params: { ParamBodyAngleY: 0, ParamBodyAngleX: -2, ParamAngleY: -2, ParamMouthForm: 0.6, ParamMouthOpenY: 0 }, custom: { Param19: 0.2, Param49: 0.1 } },
			{ at: 3.4, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0 }, custom: { Param19: 0, Param49: 0 } }
		]
	},
	// 左脚：两拍踩点后带谢幕小鞠躬
	footCurtsyScreenLeft: {
		id: 'footCurtsyScreenLeft',
		duration: 3.8,
		talk: false,
		frames: [
			{ at: 0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param5: 0 }, custom: { Param19: 0, Param49: 0 } },
			{ at: 0.3, params: { ParamBodyAngleY: -3, ParamBodyAngleX: -3, ParamAngleY: -4, ParamAngleZ: 3, ParamMouthForm: 0.4, ParamMouthOpenY: 0.1, Param2: 0.1, Param5: 0.1 }, custom: { Param19: 0.8, Param49: 0.6 } },
			{ at: 0.65, params: { ParamBodyAngleY: -4, ParamBodyAngleX: -4, ParamAngleY: -5, ParamAngleZ: 4, ParamMouthForm: 0.5, ParamMouthOpenY: 0.2, Param2: 0.14, Param5: 0.14 }, custom: { Param19: 0.9, Param49: 0.7 } },
			{ at: 1.25, params: { ParamBodyAngleY: -8, ParamBodyAngleX: -3, ParamAngleY: -13, ParamAngleZ: 5, ParamMouthForm: 0.8, ParamMouthOpenY: 0.2, Param2: 0.26, Param5: 0.26 }, custom: { Param19: 0.3, Param49: 0.2 } },
			{ at: 2.3, params: { ParamBodyAngleY: -7, ParamBodyAngleX: -2, ParamAngleY: -11, ParamAngleZ: 4, ParamMouthForm: 0.9, ParamMouthOpenY: 0.15, Param2: 0.24, Param5: 0.24 }, custom: { Param19: 0.1, Param49: 0.1 } },
			{ at: 3.8, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param5: 0 }, custom: { Param19: 0, Param49: 0 } }
		]
	},
	// 右脚（右靴，角色左脚鞋带 Param50/60）：右偏重高频打拍
	footTapScreenRight: {
		id: 'footTapScreenRight',
		duration: 3.6,
		talk: false,
		frames: [
			{ at: 0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0.1, ParamMouthOpenY: 0 }, custom: { Param50: 0, Param60: 0 } },
			{ at: 0.28, params: { ParamBodyAngleY: -3, ParamBodyAngleX: 3, ParamAngleY: -4, ParamMouthForm: 0.45, ParamMouthOpenY: 0.15 }, custom: { Param50: 0.8, Param60: 0.6 } },
			{ at: 0.54, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 1, ParamAngleY: 0, ParamMouthForm: 0.3, ParamMouthOpenY: 0 }, custom: { Param50: -0.3, Param60: -0.2 } },
			{ at: 0.82, params: { ParamBodyAngleY: -3.5, ParamBodyAngleX: 4, ParamAngleY: -5, ParamMouthForm: 0.65, ParamMouthOpenY: 0.2 }, custom: { Param50: 0.9, Param60: 0.7 } },
			{ at: 1.15, params: { ParamBodyAngleY: -3, ParamBodyAngleX: 3, ParamAngleY: -4, ParamMouthForm: 0.7, ParamMouthOpenY: 0.15 }, custom: { Param50: 0.85, Param60: 0.65 } },
			{ at: 1.5, params: { ParamBodyAngleY: 0, ParamBodyAngleX: -1, ParamAngleY: 2, ParamMouthForm: 0.55, ParamMouthOpenY: 0 }, custom: { Param50: -0.4, Param60: -0.3 } },
			{ at: 2.3, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 2, ParamAngleY: -2, ParamMouthForm: 0.65, ParamMouthOpenY: 0 }, custom: { Param50: 0.2, Param60: 0.1 } },
			{ at: 3.6, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamMouthForm: 0, ParamMouthOpenY: 0 }, custom: { Param50: 0, Param60: 0 } }
		]
	},
	// 右脚：右重心两拍后踩点谢幕
	footCurtsyScreenRight: {
		id: 'footCurtsyScreenRight',
		duration: 4.0,
		talk: false,
		frames: [
			{ at: 0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param5: 0 }, custom: { Param50: 0, Param60: 0 } },
			{ at: 0.34, params: { ParamBodyAngleY: -3, ParamBodyAngleX: 3, ParamAngleY: -4, ParamAngleZ: -3, ParamMouthForm: 0.4, ParamMouthOpenY: 0.1, Param2: 0.1, Param5: 0.1 }, custom: { Param50: 0.8, Param60: 0.6 } },
			{ at: 0.72, params: { ParamBodyAngleY: -4, ParamBodyAngleX: 4, ParamAngleY: -5, ParamAngleZ: -4, ParamMouthForm: 0.5, ParamMouthOpenY: 0.2, Param2: 0.14, Param5: 0.14 }, custom: { Param50: 0.9, Param60: 0.7 } },
			{ at: 1.35, params: { ParamBodyAngleY: -8, ParamBodyAngleX: 3, ParamAngleY: -12, ParamAngleZ: -5, ParamMouthForm: 0.8, ParamMouthOpenY: 0.2, Param2: 0.26, Param5: 0.26 }, custom: { Param50: 0.3, Param60: 0.2 } },
			{ at: 2.5, params: { ParamBodyAngleY: -6, ParamBodyAngleX: 2, ParamAngleY: -10, ParamAngleZ: -4, ParamMouthForm: 0.95, ParamMouthOpenY: 0.25, Param2: 0.22, Param5: 0.24 }, custom: { Param50: 0.15, Param60: 0.1 } },
			{ at: 4.0, params: { ParamBodyAngleY: 0, ParamBodyAngleX: 0, ParamAngleY: 0, ParamAngleZ: 0, ParamMouthForm: 0, ParamMouthOpenY: 0, Param2: 0, Param5: 0 }, custom: { Param50: 0, Param60: 0 } }
		]
	}
}

export const TIME_SLOTS: TimeSlot[] = [
	{
		id: 'midnight',
		startHour: 0,
		endHour: 5,
		options: [
			{ performance: 'sleepyNod', line: '嘘，弹幕调小点声。说好装睡的，状态页怎么还亮着？' },
			{ performance: 'smugBrow', line: '深夜还挂在本站？别装了，你就是专门来看我值夜班的。' },
			{ performance: 'winkTilt', line: '刚谁截图我眯眼了？深夜限定画面，不许做成表情包。' }
		]
	},
	{
		id: 'dawn',
		startHour: 5,
		endHour: 9,
		options: [
			{ performance: 'sleepyNod', line: '早……这个点开早播不算勤奋吧？人到了，魂还在读条。' },
			{ performance: 'winkTilt', line: '趁晨光清醒一点，弹幕早点报到，不然镜头要被我抢光啦。' },
			{ performance: 'surprise', line: '状态卡刚刷新我就醒了，是不是它偷偷给我发了开播提醒？' }
		]
	},
	{
		id: 'morning',
		startHour: 9,
		endHour: 12,
		options: [
			{ performance: 'happySmile', line: '上午好呀，状态页每十秒刷新一次，你就每十秒看我一眼吧。' },
			{ performance: 'smugBrow', line: '别只盯着表格啦，这边光线更适合看我，弹幕夸一句不亏。' },
			{ performance: 'sleeveScreenLeft', line: '左边袖子替摸鱼的人挥一下，签到看见了不许只潜水。' }
		]
	},
	{
		id: 'noon',
		startHour: 12,
		endHour: 14,
		options: [
			{ performance: 'happySmile', line: '午间档开饭！你负责干饭，我负责抢镜，分工很合理吧。' },
			{ performance: 'surprise', line: '谁把弹幕当饭撒了？再来几条，我还没吃饱存在感呢。' },
			{ performance: 'sleepyNod', line: '饭困预警……午播不倒，除非你刷新看看我是不是真醒着。' }
		]
	},
	{
		id: 'afternoon',
		startHour: 14,
		endHour: 18,
		options: [
			{ performance: 'sleepyNod', line: '下午犯困不怪我，不如玩假装下播？三、二——' },
			{ performance: 'winkTilt', line: '刚才谁说要下播？把那条弹幕倒着念！' },
			{ performance: 'smugBrow', line: '这个点弹幕有点淡啊，我挑个眉，你负责把气氛抬起来。' }
		]
	},
	{
		id: 'evening',
		startHour: 18,
		endHour: 24,
		options: [
			{ performance: 'happySmile', line: '黄金档开场！今晚的抢镜冠军不用投票，直接看我。' },
			{ performance: 'sleeveScreenRight', line: '右边袖子挥起来，下班放学路过都得看一眼再走。' },
			{ performance: 'winkTilt', line: '别急着刷新状态卡，我比状态数据耐看多了，不信截图比。' }
		]
	}
]

export const HOLIDAYS: Record<HolidayKey, HolidaySpec> = {
	newYear: {
		id: 'newYear',
		name: '元旦',
		performance: 'newYearToast',
		options: [
			{ performance: 'newYearToast', line: '新年第一帧必须是我！元旦快乐，弹幕许愿我替你们置顶。' },
			{ performance: 'newYearToast', line: '跨年读条完毕，新一年第一次状态刷新，看到的就是我吧？' }
		]
	},
	aprilFools: {
		id: 'aprilFools',
		name: '愚人节',
		performance: 'aprilTrick',
		options: [
			{ performance: 'aprilTrick', line: '通知：主播现在正式下播——骗你的！愚人节反转喜不喜欢？' },
			{ performance: 'aprilTrick', line: '你刚盯着我看了十秒整，这条弹幕是我替你发的。假的啦。' }
		]
	},
	halloween: {
		id: 'halloween',
		name: '万圣节',
		performance: 'halloweenPeek',
		options: [
			{ performance: 'halloweenPeek', line: '不给弹幕就捣蛋！今晚帽饰借我装一下神秘反派。' },
			{ performance: 'halloweenPeek', line: '假装睡着骗糖吃，结果你一条弹幕就把我吓醒了！' }
		]
	},
	christmasEve: {
		id: 'christmasEve',
		name: '平安夜',
		performance: 'xmasEveWarm',
		options: [
			{ performance: 'xmasEveWarm', line: '平安夜限定灯光已就位，今晚愿望栏给你留了弹幕的位置。' },
			{ performance: 'xmasEveWarm', line: '嘘，圣诞袜还没挂，先把我的晚安表情收好，别告诉别人。' }
		]
	},
	christmas: {
		id: 'christmas',
		name: '圣诞节',
		performance: 'xmasJingle',
		options: [
			{ performance: 'xmasJingle', line: '圣诞档准时开播！袖子当铃铛摇给你看，弹幕铃声响起来～' },
			{ performance: 'xmasJingle', line: '雪只是背景，我才是今天的主视觉。圣诞快乐，不许只看不夸！' }
		]
	},
	newYearEve: {
		id: 'newYearEve',
		name: '跨年夜',
		performance: 'yearCountdown',
		options: [
			{ performance: 'yearCountdown', line: '跨年夜倒数预备！今年最后一帧在这，明年第一帧还看我。' },
			{ performance: 'yearCountdown', line: '今年最后一条弹幕留给我好不好？说好哦，改口就刷新一百次。' }
		]
	}
}

/** MM-DD 本地日期 -> 节日 */
export const HOLIDAY_BY_DATE: Record<string, HolidayKey> = {
	'01-01': 'newYear',
	'04-01': 'aprilFools',
	'10-31': 'halloween',
	'12-24': 'christmasEve',
	'12-25': 'christmas',
	'12-31': 'newYearEve'
}

export const ZONE_REACTIONS: Record<ZoneId, LineOption[]> = {
	hat: [
		{ performance: 'hatBoop', line: '猜猜帽子里藏着什么？嘘，另一场直播。' },
		{ performance: 'winkTilt', line: '喂喂，帽檐拍歪了！开播镜头里我可要检查三遍。' }
	],
	face: [
		{ performance: 'smugBrow', line: '花火？再看一眼。现在占满你屏幕的是火花！' },
		{ performance: 'cheekPoke', line: '突然贴这么近？脸红是屏幕烫的，可不是因为你戳我。' }
	],
	leftSleeve: [
		{ performance: 'sleeveScreenLeft', line: '左袖里有张王牌。想看？哎呀，跑到右边啦。' },
		{ performance: 'sleeveScreenLeft', line: '别光盯右袖，左边袖子先替你挥一下，左边的弹幕我收到了。' }
	],
	rightSleeve: [
		{ performance: 'sleeveScreenRight', line: '右边也翻过啦？奇怪，王牌明明就是你呀。' },
		{ performance: 'sleeveScreenRight', line: '右袖举手不是下班打卡，是只给右边观众的开播预告。' }
	],
	body: [
		{ performance: 'bodyWiggle', line: '头条快讯！火花刚刚被你点醒了。' },
		{ performance: 'happySmile', line: '拉衣角这招犯规啦，凑近镜头了可不许说我抢镜。' }
	],
	mouth: [
		{ performance: 'mouthHush', line: '嘘——弹幕先暂停三秒！好啦，刚才那句「火花最上镜」我就当你们刷过了。' },
		{ performance: 'mouthMuteUnmute', line: '提示：主播已闭麦——骗你的，开关在我手里！开麦第一句还得是我。' }
	],
	chest: [
		{ performance: 'bowTieAdjust', line: '领结都被你点歪啦！站好别动，让我把镜头礼仪重新摆正。' },
		{ performance: 'chestBeatMic', line: '咚咚！胸前收音麦已接通，刚捕捉到一声偷笑——别回头，说的就是你。' }
	],
	leftHand: [
		{ performance: 'highFiveScreenLeft', line: '左边击掌预备——啪！咦，手没到屏幕里？隔空也算你欠我一次。' },
		{ performance: 'cardHideScreenLeft', line: '左手这张牌已经藏好啦。不信你翻弹幕框，第一张就是！' }
	],
	rightHand: [
		{ performance: 'highFiveScreenRight', line: '右手击掌接住了！这一声响算你的，击掌高光镜头归我。' },
		{ performance: 'cardRevealScreenRight', line: '看好了，右手变出一张「再来亿遍」——抽中就不能退哦！' }
	],
	leftLeg: [
		{ performance: 'legStepScreenLeft', line: '左边先迈步！跟着我往左踩点，踩错拍的人负责发弹幕。' },
		{ performance: 'legSwayScreenLeft', line: '左腿这组舞步叫「不给你下班」——左晃晃，弹幕也跟着晃起来！' }
	],
	rightLeg: [
		{ performance: 'legStepScreenRight', line: '右脚这边集合！左边看够了吧，右半边的舞台灯现在才亮。' },
		{ performance: 'legSwayScreenRight', line: '右边再来一轮！别只截左脚的图，右侧舞步也很出片。' }
	],
	leftFoot: [
		{ performance: 'footTapScreenLeft', line: '左靴打拍子：哒、哒哒——听见没？这次不许弹幕抢我的拍！' },
		{ performance: 'footCurtsyScreenLeft', line: '左边踩点谢幕，鞠躬三秒！掌声不用急，先把截图发出来。' }
	],
	rightFoot: [
		{ performance: 'footTapScreenRight', line: '右靴负责敲重点：鞋带没松，是你的注意力该往这集中了！' },
		{ performance: 'footCurtsyScreenRight', line: '右边最后一拍收工！谢幕礼成——再点一下可就要返场啦。' }
	]
}
