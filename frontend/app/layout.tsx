import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import '@fontsource-variable/manrope'
import './globals.css'
import './presentation.css'
import { locale, t } from '@/locales'

export const metadata: Metadata = { title: t.brand, description: t.feed.subtitle }

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('glyphin-theme')?.value === 'light' ? 'light' : 'dark'
  return <html lang={locale} data-theme={theme}><body>{children}</body></html>
}
