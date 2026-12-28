'use client'
import { PropsWithChildren } from 'react'
import { useCenterInit } from '@/hooks/use-center'
import BlurredBubblesBackground from './backgrounds/blurred-bubbles'
import SnowfallBackground from './backgrounds/snowfall'
import NavCard from '@/components/nav-card'
import { Toaster } from 'sonner'
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react'
import { useSize, useSizeInit } from '@/hooks/use-size'
import { useConfigStore } from '@/app/(home)/stores/config-store'
import { ScrollTopButton } from '@/components/scroll-top-button'
import MusicCard from '@/components/music-card'
import SearchProvider from '@/components/site-search'
import ThemeToggle from '@/components/theme-toggle'
import { useThemeInit, useThemeStore } from '@/hooks/use-theme'
import { getThemeAppearance } from '@/lib/theme'

export default function Layout({ children }: PropsWithChildren) {
	useCenterInit()
	useSizeInit()
	useThemeInit()
	const { cardStyles, siteContent, regenerateKey, christmasPreview } = useConfigStore()
	const mode = useThemeStore(state => state.mode)
	const appearance = getThemeAppearance(siteContent, mode)
	const { maxSM, init } = useSize()

	const backgroundImages = (siteContent.backgroundImages ?? []) as Array<{ id: string; url: string }>
	const currentBackgroundImageId = siteContent.currentBackgroundImageId
	const currentBackgroundImage =
		currentBackgroundImageId && currentBackgroundImageId.trim() ? backgroundImages.find(item => item.id === currentBackgroundImageId) : null

	return (
		<>
			<Toaster
				position='bottom-right'
				richColors
				icons={{
					success: <CircleCheckIcon className='size-4' />,
					info: <InfoIcon className='size-4' />,
					warning: <TriangleAlertIcon className='size-4' />,
					error: <OctagonXIcon className='size-4' />,
					loading: <Loader2Icon className='size-4 animate-spin' />
				}}
				style={
					{
						'--border-radius': '12px'
					} as React.CSSProperties
				}
			/>
			{currentBackgroundImage && (
				<div
					className='theme-background-image fixed inset-0 z-0 overflow-hidden'
					style={{
						backgroundImage: `url(${currentBackgroundImage.url})`,
						backgroundSize: 'cover',
						backgroundPosition: 'center',
						backgroundRepeat: 'no-repeat'
					}}
				/>
			)}
			<BlurredBubblesBackground colors={appearance.backgroundColors} alpha={mode === 'dark' ? 0.55 : 0.8} regenerateKey={regenerateKey} />

			<SearchProvider>
				<SnowfallBackground enabled={siteContent.enableChristmas} preview={christmasPreview}>
					{children}
					<NavCard />

					{!maxSM && cardStyles.musicCard?.enabled !== false && <MusicCard />}
				</SnowfallBackground>
			</SearchProvider>
			<ThemeToggle />

			{maxSM && init && <ScrollTopButton className='bg-brand/20 fixed right-6 bottom-8 z-50 shadow-md' />}
		</>
	)
}
