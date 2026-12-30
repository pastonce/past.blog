export const CALENDAR_EVENT_KINDS = [
	'new-year',
	'valentine',
	'new-years-eve',
	'spring-festival',
	'qingming',
	'labor',
	'dragon-boat',
	'qixi',
	'mid-autumn',
	'national-day',
	'christmas-eve',
	'christmas',
	'birthday',
	'partner-birthday',
	'anniversary',
	'nahida-birthday'
] as const

export type CalendarEventKind = (typeof CALENDAR_EVENT_KINDS)[number]

interface ChineseCalendarDate {
	month: number
	day: number
	isLeapMonth: boolean
}

const FIXED_SOLAR_EVENTS = new Map<string, CalendarEventKind>([
	['1-1', 'new-year'],
	['2-14', 'valentine'],
	['5-1', 'labor'],
	['9-30', 'anniversary'],
	['10-1', 'national-day'],
	['10-27', 'nahida-birthday'],
	['12-24', 'christmas-eve'],
	['12-25', 'christmas']
])

const LUNAR_EVENTS = new Map<string, CalendarEventKind>([
	['1-1', 'spring-festival'],
	['1-20', 'partner-birthday'],
	['5-5', 'dragon-boat'],
	['6-26', 'birthday'],
	['7-7', 'qixi'],
	['8-15', 'mid-autumn']
])

const chineseCalendarFormatter = new Intl.DateTimeFormat('en-u-ca-chinese', {
	calendar: 'chinese',
	timeZone: 'UTC',
	year: 'numeric',
	month: 'numeric',
	day: 'numeric'
})

// UTC 正午仅作公历日期锚点，避免用户时区把农历换算推到相邻日期。
function utcDate(year: number, month: number, day: number) {
	const date = new Date(0)
	date.setUTCFullYear(year, month - 1, day)
	date.setUTCHours(12, 0, 0, 0)
	return date
}

function chineseCalendarDate(year: number, month: number, day: number): ChineseCalendarDate {
	const parts = chineseCalendarFormatter.formatToParts(utcDate(year, month, day))
	const monthPart = parts.find(part => part.type === 'month')?.value ?? ''
	return {
		month: Number.parseInt(monthPart, 10),
		day: Number.parseInt(parts.find(part => part.type === 'day')?.value ?? '', 10),
		isLeapMonth: /bis|闰/i.test(monthPart)
	}
}

function qingmingDay(year: number) {
	// 通用寿星公式适用于现代日历的 1900–2099 年，清明只取日期不扩展节假日。
	const centuryConstant = year >= 2000 ? 4.81 : 5.59
	const shortYear = year % 100
	return Math.floor(shortYear * 0.2422 + centuryConstant) - Math.floor(shortYear / 4)
}

export function getMonthSpecialDates(year: number, month: number): CalendarEventKind[][] {
	const daysInMonth = utcDate(year, month + 1, 0).getUTCDate()
	// 多换算下个月首日一次，用春节是否紧接次日识别廿九或三十除夕。
	const lunarDates = Array.from({ length: daysInMonth + 1 }, (_, index) => chineseCalendarDate(year, month, index + 1))

	return Array.from({ length: daysInMonth }, (_, index) => {
		const day = index + 1
		const events: CalendarEventKind[] = []
		const solarEvent = FIXED_SOLAR_EVENTS.get(`${month}-${day}`)
		if (solarEvent) events.push(solarEvent)
		if (month === 4 && day === qingmingDay(year)) events.push('qingming')

		const lunar = lunarDates[index]
		if (!lunar.isLeapMonth) {
			const lunarEvent = LUNAR_EVENTS.get(`${lunar.month}-${lunar.day}`)
			if (lunarEvent) events.push(lunarEvent)
			const nextLunar = lunarDates[index + 1]
			if (lunar.month === 12 && nextLunar.month === 1 && nextLunar.day === 1 && !nextLunar.isLeapMonth) {
				events.push('new-years-eve')
			}
		}
		return events
	})
}
