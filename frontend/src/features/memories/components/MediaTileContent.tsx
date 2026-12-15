import Image from 'next/image'
import { MicIcon, VideoIcon } from '@/components/atoms/icons'
import type { MediaItem } from '@/features/memories/types'

export function MediaTileContent({ item }: { item: MediaItem }) {
  if (item.kind === 'photo' && item.url !== null) {
    return <Image src={item.url} alt="" fill unoptimized className="object-cover" />
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-primary-soft/50 text-primary">
      {item.kind === 'video' ? <VideoIcon size={24} /> : <MicIcon size={24} />}
      <span className="text-[11px] font-medium uppercase">{item.kind}</span>
    </div>
  )
}
