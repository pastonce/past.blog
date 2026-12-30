import type { CalendarEventKind } from '@/lib/calendar-special-dates'

interface CalendarPatternProps {
	kind: CalendarEventKind
	isToday: boolean
}

const PALETTES: Record<CalendarEventKind, { primary: string; detail: string; todayPrimary: string; todayDetail: string }> = {
	'new-year': { primary: '#7e6bc4', detail: '#f2b84d', todayPrimary: '#7954d8', todayDetail: '#ffc34d' },
	valentine: { primary: '#e75a78', detail: '#f3c34f', todayPrimary: '#ec3f68', todayDetail: '#ffd05a' },
	'new-years-eve': { primary: '#df5a4e', detail: '#f2bd4a', todayPrimary: '#f04438', todayDetail: '#ffd05a' },
	'spring-festival': { primary: '#e65b4e', detail: '#f3c14d', todayPrimary: '#f13e36', todayDetail: '#ffd15c' },
	qingming: { primary: '#4fa58e', detail: '#70b7d9', todayPrimary: '#27b993', todayDetail: '#62c8ef' },
	labor: { primary: '#e9b93f', detail: '#728aa0', todayPrimary: '#ffc83d', todayDetail: '#6c9bbc' },
	'dragon-boat': { primary: '#5b9a67', detail: '#93b86a', todayPrimary: '#42a85a', todayDetail: '#a8cc68' },
	qixi: { primary: '#8a6ab5', detail: '#e9b84f', todayPrimary: '#9261d0', todayDetail: '#ffc851' },
	'mid-autumn': { primary: '#f0c75c', detail: '#fff8e9', todayPrimary: '#ffd15c', todayDetail: '#ffffff' },
	'national-day': { primary: '#e74c3c', detail: '#f4c542', todayPrimary: '#f43d32', todayDetail: '#ffd34e' },
	'christmas-eve': { primary: '#e45b55', detail: '#65a665', todayPrimary: '#f34545', todayDetail: '#4db86a' },
	christmas: { primary: '#4c9365', detail: '#e9ba45', todayPrimary: '#35a75b', todayDetail: '#ffc941' },
	birthday: { primary: '#6f9fd0', detail: '#f3c9a6', todayPrimary: '#579fe1', todayDetail: '#ffd2a8' },
	'partner-birthday': { primary: '#e68ca8', detail: '#b18ac0', todayPrimary: '#f477a2', todayDetail: '#c17ac9' },
	anniversary: { primary: '#e45b6d', detail: '#f09aac', todayPrimary: '#f04763', todayDetail: '#ff8eaa' },
	'nahida-birthday': { primary: '#82a483', detail: '#e9ba45', todayPrimary: '#67a96f', todayDetail: '#ffc941' }
}

export function CalendarPattern({ kind, isToday }: CalendarPatternProps) {
	if (kind === 'nahida-birthday') {
		return (
			<span aria-hidden className='pointer-events-none absolute inset-0'>
				<img
					src='/images/project-icons/nahida1027.png'
					alt=''
					width={128}
					height={128}
					loading='eager'
					decoding='sync'
					draggable={false}
					className='absolute inset-0 m-auto size-[94%] object-contain'
				/>
				{isToday && (
					<svg className='absolute inset-0 size-full' viewBox='0 0 32 32'>
						<Star x={27} y={5} scale={0.65} color={PALETTES[kind].todayDetail} />
						<Star x={5} y={25} scale={0.4} color={PALETTES[kind].todayDetail} />
					</svg>
				)}
			</span>
		)
	}

	const palette = PALETTES[kind]
	const primary = isToday ? palette.todayPrimary : palette.primary
	const detail = isToday ? palette.todayDetail : palette.detail

	return (
		<svg aria-hidden focusable='false' className='pointer-events-none absolute inset-0 size-full' viewBox='0 0 32 32' preserveAspectRatio='xMidYMid meet'>
			<g fill={primary}>
				{kind === 'new-year' && (
					<>
						<path d='M6 30 12 11l11 7Z' />
						<path d='m9 22 9 5 2-4-9-5Z' fill={detail} />
						<path d='m11 16 9 5 2-4-9-5Z' fill='#56b7a5' />
						<path d='M18 13C18 6 25 9 25 2m-3 13c8 0 3-8 8-9' fill='none' stroke='#ef6a67' strokeWidth='2.4' strokeLinecap='round' />
						<Star x={27} y={5} scale={0.6} color={detail} />
						<circle cx='21' cy='4' r='1.4' fill='#ef6a67' />
						<circle cx='24' cy='11' r='1.5' fill='#56b7a5' />
						<circle cx='29' cy='18' r='1.5' fill='#ef6a67' />
					</>
				)}
				{kind === 'valentine' && (
					<>
						<Heart color={primary} />
						<path d='M4 27 28 5' fill='none' stroke={detail} strokeWidth='2.2' strokeLinecap='round' />
						<path d='m21 5 8-2-2 8Z' fill={detail} />
						<path d='m2 20 8 3-6 7 1-6Z' fill={detail} />
					</>
				)}
				{kind === 'new-years-eve' && (
					<>
						<g transform='rotate(-25 16 16)'>
							<path d='M16 1v30' fill='none' stroke={detail} strokeWidth='2' />
							<rect x='4' y='5' width='10' height='6' rx='2' />
							<rect x='18' y='8' width='10' height='6' rx='2' />
							<rect x='3' y='14' width='10' height='6' rx='2' />
							<rect x='19' y='17' width='10' height='6' rx='2' />
							<rect x='5' y='22' width='10' height='6' rx='2' />
							<path d='M9 5v6M23 8v6M8 14v6M24 17v6M10 22v6' fill='none' stroke={detail} strokeWidth='1.8' />
						</g>
						<path d='M25 7c1-4 3-5 5-4' fill='none' stroke={primary} strokeWidth='1.8' strokeLinecap='round' />
						<Star x={29} y={3} scale={0.48} color={detail} />
					</>
				)}
				{kind === 'spring-festival' && (
					<>
						<path d='M16 5C7 5 3 10 4 17c1 8 7 10 12 10s11-2 12-10C29 10 25 5 16 5Z' />
						<path d='M10 3h12v4H10Zm1 22h10v3H11Z' fill={detail} />
						<path d='M10 9c-3 3-3 8-1 11' fill='none' stroke='#ff9a72' strokeWidth='2.5' strokeLinecap='round' />
						<path d='M14 28h4l-1 4h-2Z' fill={detail} />
					</>
				)}
				{kind === 'qingming' && (
					<>
						<path d='M2 15C4 6 11 2 17 3c8 0 13 5 14 12-3-2-6-2-9 0-3-2-6-2-9 0-3-2-6-2-9 0Z' />
						<path d='M17 3c-4 2-7 6-8 12 3-2 6-2 9 0V3Z' fill='#78c1a5' />
						<path d='M15 1h3v4h-3Z' fill='#367e71' />
						<path d='M16 14v11c0 5 7 5 7 0' fill='none' stroke='#367e71' strokeWidth='2.2' strokeLinecap='round' />
						<path d='M5 21c3 4 2 6 0 6s-3-2 0-6Zm7 5c3 4 2 6 0 6s-3-2 0-6Zm15-5c3 4 2 6 0 6s-3-2 0-6Z' fill={detail} />
					</>
				)}
				{kind === 'labor' && (
					<>
						<path d='M23 2c3-1 6 0 8 2l-5 4 2 4 4-1c0 4-3 7-7 7l-16 13-5-5L20 10c0-3 1-6 3-8Z' fill={detail} />
						<path d='M2 19C2 11 7 6 14 6s12 5 12 13Z' />
						<path d='M1 18h26v5H1Z' />
						<path d='M10 6h4v11h-4Zm7 1h3v10h-3Z' fill='#ffd972' />
					</>
				)}
				{kind === 'dragon-boat' && (
					<>
						<path d='M12 8c2-4 7-4 10 0l8 17c3 5 0 7-4 7H6c-4 0-6-3-4-7Z' />
						<path d='M12 8c2-4 7-4 10 0l4 7-18 1Z' fill='#fff4d6' stroke='#f2c14c' strokeWidth='1.1' strokeLinejoin='round' />
						<path d='m8 16 18-1 4 17H6Z' fill={detail} />
						<path d='m8 16 9 16H6c-4 0-6-3-4-7Z' fill={primary} />
						<path d='M5 25 28 17M8 16l18 14' fill='none' stroke='#f2c14c' strokeWidth='2.3' strokeLinecap='round' />
						<circle cx='17' cy='22' r='2' fill='#f2c14c' />
						<path d='m15 23-3 5m6-5 3 4' fill='none' stroke='#f2c14c' strokeWidth='1.8' strokeLinecap='round' />
					</>
				)}
				{kind === 'qixi' && (
					<>
						<path fillRule='evenodd' d='M2 29v-8c5-6 9-8 14-8s9 2 14 8v8h-5v-6c-4-4-6-5-9-5s-5 1-9 5v6Z' />
						<path d='M3 18c5-4 8-1 12-4 3-2 5-2 8 0 3 2 4 2 6 4' fill='none' stroke={primary} strokeWidth='2' strokeLinecap='round' />
						<path d='M1 17h4v12H1Zm26 0h4v12h-4Z' />
						<Heart x={8.8} y={-0.5} scale={0.45} color='#f06c91' />
						<Star x={4} y={7} scale={0.55} color={detail} />
						<Star x={28} y={7} scale={0.55} color={detail} />
					</>
				)}
				{kind === 'mid-autumn' && (
					<>
						<circle cx='16' cy='16' r='15.5' />
						<path
							d='M10 28c-4 0-5-3-3-6 1-2 3-3 5-3-2-3-1-6 1-7l-1-7c0-3 2-3 3 0l2 6 3-6c2-3 4-1 2 2l-2 6c3 1 5 3 5 6 0 2-1 4-3 5 2 0 4 1 4 3 0 2-3 2-6 2Z'
							fill={detail}
							stroke='#765b63'
							strokeWidth='1.2'
							strokeLinejoin='round'
						/>
						<circle cx='21' cy='17' r='1.2' fill='#5c5461' />
					</>
				)}
				{kind === 'national-day' && (
					<>
						<path d='M3 1h2.5v30H3Z' fill={detail} />
						<path d='M6 3c8-2 15 2 23 0v16c-8 2-15-2-23 0Z' />
						<Star x={12} y={9} scale={0.75} color={detail} />
						<Star x={18} y={5.5} scale={0.26} color={detail} />
						<Star x={21} y={8} scale={0.26} color={detail} />
						<Star x={21} y={12} scale={0.26} color={detail} />
						<Star x={18} y={14.5} scale={0.26} color={detail} />
					</>
				)}
				{kind === 'christmas-eve' && (
					<>
						<path d='M16 9C8 3 2 9 3 18c1 9 8 13 13 10 5 3 12-1 13-10C30 9 24 3 16 9Z' />
						<path d='M15 9c0-5 2-7 5-8' fill='none' stroke='#80613e' strokeWidth='2.4' strokeLinecap='round' />
						<path d='M16 7C12 1 6 2 5 5c4 3 8 3 11 2Zm1 0c4-6 10-4 11-1-4 3-8 2-11 1Z' fill={detail} />
						<ellipse cx='9' cy='14' rx='2.2' ry='4' fill='#ffd8c9' transform='rotate(25 9 14)' />
					</>
				)}
				{kind === 'christmas' && (
					<>
						<Star x={16} y={4} scale={0.8} color={detail} />
						<path d='M16 6 8 16h16Z' />
						<path d='M16 11 4 24h24Z' />
						<path d='M16 17 2 30h28Z' />
						<path d='M14 27h4v5h-4Z' fill='#8b6546' />
						<circle cx='12' cy='19' r='1.7' fill='#e85d55' />
						<circle cx='21' cy='25' r='1.8' fill='#e85d55' />
						<circle cx='10' cy='27' r='1.5' fill={detail} />
					</>
				)}
				{kind === 'birthday' && (
					<>
						<path d='M5 16h22v13H5Z' fill={detail} />
						<path d='M9 10h14v9H9Z' fill={primary} />
						<path d='M4 15h24v6c-4 3-6-3-10 0-4 3-7-3-11 0-2 1-3 0-3-1Z' fill={primary} />
						<path d='M2 28h28v3H2Z' fill={primary} />
						<path d='M14.5 4h3v8h-3Z' fill='#e76b72' />
						<path d='M16 1c4 4-2 6-2 3 0-1 1-2 2-3Z' fill='#f6c344' />
					</>
				)}
				{kind === 'partner-birthday' && (
					<>
						<Heart x={8.32} y={-0.5} scale={0.48} color='#e64b65' />
						<path d='M7 22c-3-3 0-6 4-6 0-4 9-4 10 0 5 0 7 4 4 6 2 2 1 3-2 3H9c-4 0-5-2-2-3Z' fill='#ffd1dc' />
						<path d='M6 20h20l-3 11H9Z' fill={detail} />
						<path d='m12 21 1 9m7-9-1 9' fill='none' stroke={primary} strokeWidth='2' />
					</>
				)}
				{kind === 'anniversary' && (
					<>
						<Heart x={-1} y={1} scale={0.72} color={primary} />
						<Heart x={11} y={8} scale={0.72} color={detail} />
					</>
				)}
			</g>
		</svg>
	)
}

// 共用饱满轮廓，让星形和爱心在 16px 下仍保留主要识别特征。
function Star({ x, y, scale, color }: { x: number; y: number; scale: number; color: string }) {
	return <path d='M0-5 1.5-1.6 5-1.5 2.3.9 3.2 4.3 0 2.4-3.2 4.3-2.3.9-5-1.5-1.5-1.6Z' fill={color} transform={`translate(${x} ${y}) scale(${scale})`} />
}

function Heart({ color, x = 0, y = 0, scale = 1 }: { color: string; x?: number; y?: number; scale?: number }) {
	return <path d='M16 28S3 20 3 11.5C3 4 12 2.5 16 9c4-6.5 13-5 13 2.5C29 20 16 28 16 28Z' fill={color} transform={`translate(${x} ${y}) scale(${scale})`} />
}
