import Card from '@/components/card'
import { useCenterStore } from '@/hooks/use-center'
import { useConfigStore } from './stores/config-store'
import { CARD_SPACING } from '@/consts'
import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/zh-cn'
import { cn } from '@/lib/utils'
import { HomeDraggableLayer } from './home-draggable-layer'
import { useEffect, useMemo, useState } from 'react'
import { getMonthSpecialDates } from '@/lib/calendar-special-dates'
import { CalendarPattern } from './calendar-patterns'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

dayjs.locale('zh-cn')

export default function CalendarCard() {
	const center = useCenterStore()
	const { cardStyles } = useConfigStore()
	const [today, setToday] = useState(() => dayjs())
	const [viewMonth, setViewMonth] = useState<Dayjs | null>(null)
	const displayedMonth = viewMonth ?? today.startOf('month')
	const isCurrentMonth = displayedMonth.isSame(today, 'month')

	useEffect(() => {
		let timer: number
		const scheduleNextDay = () => {
			const current = dayjs()
			const delay = Math.max(current.add(1, 'day').startOf('day').diff(current) + 50, 1000)
			timer = window.setTimeout(() => {
				setToday(dayjs())
				scheduleNextDay()
			}, delay)
		}
		scheduleNextDay()
		return () => window.clearTimeout(timer)
	}, [])

	const changeMonth = (amount: number, unit: 'month' | 'year') => {
		setViewMonth(current => {
			const target = (current ?? today).startOf('month').add(amount, unit)
			return target.isSame(today, 'month') ? null : target
		})
	}

	const styles = cardStyles.calendarCard
	const hiCardStyles = cardStyles.hiCard
	const clockCardStyles = cardStyles.clockCard
	const compact = styles.height < 240 || styles.width < 240
	const compactHeader = styles.width < 276
	const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x + CARD_SPACING + hiCardStyles.width / 2
	const y = styles.offsetY !== null ? center.y + styles.offsetY : center.y - clockCardStyles.offset + CARD_SPACING
	const buttonClass = cn(
		'text-secondary hover:text-brand focus-visible:ring-brand inline-flex size-5 shrink-0 items-center justify-center rounded bg-transparent p-0 focus-visible:ring-1 focus-visible:outline-none',
		compactHeader && 'size-4'
	)
	const iconClass = cn('size-3.5', compactHeader && 'size-3')

	return (
		<HomeDraggableLayer cardKey='calendarCard' x={x} y={y} width={styles.width} height={styles.height}>
			<Card order={styles.order} width={styles.width} height={styles.height} x={x} y={y} className='flex flex-col'>
				<div className='flex items-center gap-1'>
					<h3 className={cn('text-secondary text-sm whitespace-nowrap', compactHeader && 'text-xs')}>
						{isCurrentMonth ? today.format(compactHeader ? 'YYYY/M/D' : 'YYYY/M/D ddd') : displayedMonth.format('YYYY/M')}
					</h3>
					<div className='ml-auto flex shrink-0 items-center'>
						<button type='button' aria-label='上一年' className={buttonClass} onClick={() => changeMonth(-1, 'year')}>
							<ChevronsLeft aria-hidden className={iconClass} />
						</button>
						<button type='button' aria-label='上个月' className={buttonClass} onClick={() => changeMonth(-1, 'month')}>
							<ChevronLeft aria-hidden className={iconClass} />
						</button>
						<button type='button' aria-label='回到今天' className={buttonClass} onClick={() => setViewMonth(null)}>
							<span className={cn('text-[10px] font-medium', compactHeader && 'text-[9px]')}>今</span>
						</button>
						<button type='button' aria-label='下个月' className={buttonClass} onClick={() => changeMonth(1, 'month')}>
							<ChevronRight aria-hidden className={iconClass} />
						</button>
						<button type='button' aria-label='下一年' className={buttonClass} onClick={() => changeMonth(1, 'year')}>
							<ChevronsRight aria-hidden className={iconClass} />
						</button>
					</div>
				</div>
				<CalendarDateGrid key={displayedMonth.format('YYYY-MM')} month={displayedMonth} today={today} compact={compact} />
			</Card>
		</HomeDraggableLayer>
	)
}

function CalendarDateGrid({ month, today, compact }: { month: Dayjs; today: Dayjs; compact: boolean }) {
	const year = month.year()
	const monthNumber = month.month() + 1
	const specialDates = useMemo(() => getMonthSpecialDates(year, monthNumber), [year, monthNumber])
	const [rotationStep, setRotationStep] = useState(0)
	const reduceMotion = useReducedMotion()
	const hasSpecialDates = specialDates.some(patterns => patterns.length > 0)
	const isCurrentMonth = month.isSame(today, 'month')
	const currentDate = isCurrentMonth ? today.date() : -1
	const currentWeekday = isCurrentMonth ? (today.day() + 6) % 7 : -1
	const firstDayWeekday = (month.day() + 6) % 7
	const daysInMonth = month.daysInMonth()

	// 所有特殊格共享时间步，每项图案前后都插入数字帧。
	useEffect(() => {
		if (!hasSpecialDates) return
		const timer = window.setInterval(() => setRotationStep(step => step + 1), 3000)
		return () => window.clearInterval(timer)
	}, [hasSpecialDates])

	return (
		<ul className={cn('text-secondary mt-3 grid h-[206px] flex-1 grid-cols-7 gap-2 text-sm', compact && 'text-xs')}>
			{new Array(7).fill(0).map((_, index) => (
				<li key={index} className={cn('flex items-center justify-center font-medium', index === currentWeekday && 'text-brand')}>
					{dates[index]}
				</li>
			))}

			{new Array(firstDayWeekday).fill(0).map((_, index) => (
				<li key={`empty-${index}`} />
			))}

			{new Array(daysInMonth).fill(0).map((_, index) => {
				const day = index + 1
				const isToday = day === currentDate
				const patterns = specialDates[index]
				const hasPattern = patterns.length > 0
				const phase = hasPattern ? rotationStep % (patterns.length * 2) : 0
				const showPattern = hasPattern && phase % 2 === 1
				const activePattern = patterns[Math.floor(phase / 2)]
				if (!hasPattern) {
					return (
						<li key={day} className={cn('flex items-center justify-center rounded-lg', isToday && 'bg-linear border font-medium')}>
							{day}
						</li>
					)
				}
				return (
					<li key={day} className='relative isolate flex items-center justify-center overflow-hidden rounded-lg'>
						<span className='opacity-0'>{day}</span>
						<AnimatePresence initial={false} mode='wait'>
							<motion.div
								aria-hidden='true'
								key={showPattern ? `pattern-${activePattern}` : 'number'}
								className={cn('absolute inset-0 flex items-center justify-center rounded-lg', isToday && !showPattern && 'bg-linear border font-medium')}
								initial={reduceMotion ? false : { opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
								transition={{ duration: reduceMotion ? 0 : 0.2, ease: 'easeInOut' }}>
								{showPattern ? <CalendarPattern kind={activePattern} isToday={isToday} /> : day}
							</motion.div>
						</AnimatePresence>
					</li>
				)
			})}
		</ul>
	)
}

const dates = ['一', '二', '三', '四', '五', '六', '日']
