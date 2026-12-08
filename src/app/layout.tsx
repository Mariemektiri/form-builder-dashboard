import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: { default: 'Ezza Creative · Forms', template: '%s · Ezza Creative' },
  description: 'Custom forms, client management and submissions dashboard',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning : certaines extensions de navigateur ajoutent des attributs
    // à <html>/<body> avant le chargement de React. Ne concerne que ces deux balises, pas leurs enfants.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="font-sans" suppressHydrationWarning>{children}</body>
    </html>
  );
}
