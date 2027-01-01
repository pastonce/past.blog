'use client'

import { useState, useRef } from 'react'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { DialogModal } from '@/components/dialog-modal'
import siteContent from '@/config/site-content.json'
import { cn } from '@/lib/utils'
import type { ImageItem } from '../../projects/components/image-upload-dialog'

export interface UploadPayload {
	images: ImageItem[]
	description: string
	uploadedAt?: string
	noteColor?: string
}

interface UploadDialogProps {
	onClose: () => void
	onSubmit: (payload: UploadPayload) => void
}

// datetime-local 的值按本地时间解析；非法输入回退 undefined，由调用方使用当前时间
const toLocalIso = (value: string): string | undefined => {
	if (!value) return undefined
	const date = new Date(value)
	if (Number.isNaN(date.getTime())) return undefined
	return date.toISOString()
}

export default function UploadDialog({ onClose, onSubmit }: UploadDialogProps) {
	const [description, setDescription] = useState('')
	const [images, setImages] = useState<ImageItem[]>([])
	const [uploadedAt, setUploadedAt] = useState('')
	const [noteColor, setNoteColor] = useState<string>('auto')
	const fileInputRef = useRef<HTMLInputElement>(null)

	const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || [])
		if (files.length === 0) return

		const nextImages: ImageItem[] = []

		for (const file of files) {
			if (!file.type.startsWith('image/')) {
				toast.error('请选择图片文件')
				return
			}

			const previewUrl = URL.createObjectURL(file)
			nextImages.push({
				type: 'file',
				file,
				previewUrl
			})
		}

		setImages(nextImages)
	}

	const resetForm = () => {
		setImages([])
		setDescription('')
		setUploadedAt('')
		setNoteColor('auto')
	}

	const handleSubmit = () => {
		if (images.length === 0) {
			toast.error('请至少选择一张图片')
			return
		}

		onSubmit({
			images,
			description,
			uploadedAt: toLocalIso(uploadedAt),
			noteColor: noteColor === 'auto' ? undefined : noteColor
		})

		resetForm()
		onClose()
	}

	const handleClose = () => {
		images.forEach(image => {
			if (image.type === 'file') {
				URL.revokeObjectURL(image.previewUrl)
			}
		})
		resetForm()
		onClose()
	}

	return (
		<DialogModal open onClose={handleClose} disableCloseOnOverlay className='card max-h-[85vh] w-md overflow-y-auto max-sm:w-full'>
			<div className='space-y-4'>
				<h2 className='text-xl font-bold'>上传图片</h2>

				<div>
					<label className='text-secondary mb-2 block text-sm font-medium'>选择图片（可多选）</label>
					<input ref={fileInputRef} type='file' accept='image/*' multiple className='hidden' onChange={handleFileSelect} />

					{images.length === 0 ? (
						<div
							onClick={() => fileInputRef.current?.click()}
							className='flex h-32 cursor-pointer items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 transition-colors hover:bg-secondary/10'>
							<div className='text-center'>
								<Plus className='mx-auto mb-1 h-8 w-8 text-gray-500' />
								<p className='text-secondary text-xs'>点击选择图片</p>
							</div>
						</div>
					) : (
						<>
							<div className='relative flex h-40 items-center justify-center overflow-visible rounded-xl bg-linear-to-br from-gray-50 to-gray-100'>
								{images.slice(0, 3).map((image, index) =>
									image.type === 'file' ? (
										<div
											key={index}
											className={`absolute h-32 w-44 overflow-hidden rounded-xl border-4 border-white bg-white shadow-xl transition-transform ${
												index === 0 ? '-left-4 -translate-y-2 -rotate-6' : index === 1 ? 'z-20 rotate-1' : 'right-0 translate-y-2 rotate-6'
											}`}>
											<img src={image.previewUrl} alt={`preview-${index}`} className='h-full w-full object-cover' />
										</div>
									) : null
								)}

								{images.length > 3 && (
									<div className='absolute right-4 -bottom-2 rounded-full bg-black/70 px-3 py-1 text-xs text-white shadow-lg'>共 {images.length} 张</div>
								)}
							</div>

							<div className='mt-3 flex items-center justify-between'>
								<span className='text-secondary text-xs'>已选择 {images.length} 张图片</span>
								<button
									type='button'
									onClick={() => fileInputRef.current?.click()}
									className='rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-700 transition-colors hover:bg-gray-50'>
									继续添加
								</button>
							</div>
						</>
					)}
				</div>

				<div>
					<label htmlFor='upload-description' className='text-secondary mb-2 block text-sm font-medium'>描述（可选，应用于本次所有图片）</label>
					<textarea
						id='upload-description'
						value={description}
						onChange={e => setDescription(e.target.value)}
						placeholder='这组图片的说明...'
						className='w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm focus:outline-none'
						rows={3}
					/>
					<p className='text-secondary mt-1 text-xs leading-relaxed'>**粗体**、*斜体*、~~删除线~~、++下划线++，空行分段</p>
				</div>

				<div>
					<label htmlFor='upload-datetime' className='text-secondary mb-2 block text-sm font-medium'>上传时间（可选，留空为当前时间）</label>
					<div className='flex items-center gap-2'>
						<input
							id='upload-datetime'
							type='datetime-local'
							value={uploadedAt}
							onChange={e => setUploadedAt(e.target.value)}
							className='min-w-0 flex-1 rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm focus:outline-none'
						/>
						{uploadedAt && (
							<button
								type='button'
								onClick={() => setUploadedAt('')}
								className='shrink-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-700 transition-colors hover:bg-gray-50'>
								清空
							</button>
						)}
					</div>
				</div>

				<div>
					<label className='text-secondary mb-2 block text-sm font-medium'>便签颜色（可选，同批共用）</label>
					<div className='flex flex-wrap items-center gap-2'>
						<button
							type='button'
							aria-pressed={noteColor === 'auto'}
							onClick={() => setNoteColor('auto')}
							className={cn(
								'rounded-md border px-3 py-1.5 text-xs transition-colors',
								noteColor === 'auto' ? 'border-gray-700 bg-gray-100 font-medium' : 'border-gray-300 bg-white hover:bg-gray-50'
							)}>
							自动
						</button>
						{siteContent.backgroundColors.map(color => (
							<button
								key={color}
								type='button'
								aria-label={`便签颜色 ${color}`}
								aria-pressed={noteColor === color}
								onClick={() => setNoteColor(color)}
								style={{ backgroundColor: color }}
								className={cn('h-7 w-7 cursor-pointer rounded-full border border-black/10 shadow-inner transition-transform', noteColor === color && 'ring-2 ring-gray-700 ring-offset-2')}
							/>
						))}
					</div>
				</div>

				<div className='mt-4 flex gap-3'>
					<button
						type='button'
						onClick={handleClose}
						className='flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm transition-colors hover:bg-gray-50'>
						取消
					</button>
					<button type='button' onClick={handleSubmit} className='brand-btn flex-1 justify-center px-4'>
						确认上传
					</button>
				</div>
			</div>
		</DialogModal>
	)
}
