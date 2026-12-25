import type { Metadata } from 'next'
import '@/parking/src/style.css'
import '@/parking/src/extras.css'
import './globals.css'
export const metadata: Metadata = {
  title: 'Parkside · Find parking',
  description:
    'Explore 16 markets across India, find a parking bay and try a free one- or two-hour reservation in the Parkside demo.',
  icons: { icon: '/mark.svg', shortcut: '/mark.svg' },
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
