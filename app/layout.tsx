import type { Metadata } from 'next'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'TraceMoney — AI-Powered Personal Finance',
  description: 'Every rupee, finally explained. TraceMoney connects all your UPI apps, cards and wallets.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'Inter, sans-serif' }}>{children}</body>
    </html>
  )
}
