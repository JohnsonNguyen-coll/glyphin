import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import '@fontsource-variable/inter'
import './globals.css'
import { Providers } from '@/components/providers'
import { Shell } from '@/components/shell'
import { locale, t } from '@/lib/i18n'

export const metadata: Metadata = { title: t.brand, description: t.feed.subtitle }

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('glyphin-theme')?.value === 'light' ? 'light' : 'dark'
  return <html lang={locale} data-theme={theme}><body><Providers><Shell initialTheme={theme}>{children}</Shell></Providers></body></html>
}
