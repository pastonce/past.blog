'use client'

import { useEffect, useRef, useState, type PropsWithChildren } from 'react'
import { usePathname } from 'next/navigation'
import { isChristmasSeason } from './snowpack'
import { startSnowfall } from './snowfall-canvas'

type Props = PropsWithChildren<{ enabled: boolean; preview: boolean }>

export default function SnowfallBackground({ enabled, preview, children }: Props) {
	const pathname = usePathname()
	const quiet = pathname?.startsWith('/blog/') || pathname === '/write' || pathname?.startsWith('/write/')
	const [inSeason, setInSeason] = useState(false)
	const scene = useRef<HTMLElement>(null)
	const rear = useRef<HTMLCanvasElement>(null)
	const front = useRef<HTMLCanvasElement>(null)
	const active = preview || (enabled && inSeason)

	useEffect(() => {
		if (!enabled) return
		let timer = 0
		const sync = () => {
			const now = new Date()
			setInSeason(isChristmasSeason(now))
			window.clearTimeout(timer)
			// 对齐浏览器本地整分钟，跨过季节起止的午夜时自动切换。
			timer = window.setTimeout(sync, 60_000 - (now.getTime() % 60_000))
		}
		sync()
		window.addEventListener('pageshow', sync)
		document.addEventListener('visibilitychange', sync)
		return () => {
			window.clearTimeout(timer)
			window.removeEventListener('pageshow', sync)
			document.removeEventListener('visibilitychange', sync)
		}
	}, [enabled])

	useEffect(() => {
		if (active && scene.current && rear.current && front.current) {
			return startSnowfall(scene.current, rear.current, front.current, preview)
		}
	}, [active, preview])

	return (
		<>
			{active && <canvas ref={rear} aria-hidden='true' data-snow-layer='rear' className='pointer-events-none fixed inset-0 z-1 size-full' />}
			<main ref={scene} data-christmas={active ? '' : undefined} className='relative z-10 h-full'>
				{children}
				{active && (
					<canvas
						ref={front}
						aria-hidden='true'
						data-snow-layer='front'
						data-snow-quiet={quiet ? '' : undefined}
						className='pointer-events-none fixed inset-0 z-20 size-full'
					/>
				)}
			</main>
		</>
	)
}
