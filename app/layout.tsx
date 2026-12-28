import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

const satoshi = localFont({ src: '../fonts/Satoshi-Variable.woff2', variable: '--font-satoshi', weight: '300 900' });
export const metadata: Metadata = { title: 'Screenshot cards' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={satoshi.variable}><body className="font-sans">{children}</body></html>;
}
