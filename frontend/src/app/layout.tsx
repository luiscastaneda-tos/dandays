import type { Metadata } from 'next'
import { DM_Sans, Newsreader } from 'next/font/google'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { AppProviders } from '@/providers/AppProviders'
import './globals.css'

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
})

const newsreader = Newsreader({
  variable: '--font-newsreader',
  subsets: ['latin'],
  axes: ['opsz'],
})

export const metadata: Metadata = {
  title: {
    default: appCopy.name,
    template: `%s · ${appCopy.name}`,
  },
  description: appCopy.description,
  icons: {
    icon: brandAssets.micro.src,
    apple: brandAssets.symbol.src,
  },
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className={`${dmSans.variable} ${newsreader.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
