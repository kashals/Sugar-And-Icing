import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import Navbar from '@/app/components/Navbar';
import Footer from '@/app/components/Footer';
import BottomNav from '@/app/components/BottomNav';
import AuthSync from '@/app/components/AuthSync';
import { ToastProvider } from '@/app/components/ui/ToastProvider';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jakarta',
  display: 'swap',
});

const displaySerif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sugar & Icing',
  description: 'Custom celebration cakes and small-batch bakes from Brickfields, Kuala Lumpur.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${jakarta.variable} ${displaySerif.variable}`}>
      <body className="bg-canvas min-h-screen flex flex-col font-sans antialiased text-ink">
        <ToastProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[1500] focus:px-4 focus:py-2 focus:rounded-[10px] focus:bg-ink focus:text-canvas focus:text-sm focus:font-medium"
          >
            Skip to main content
          </a>

          <AuthSync />

          <Navbar />

          <main id="main-content" className="flex-grow relative">
            {children}
          </main>

          <Footer />
          <BottomNav />
        </ToastProvider>
      </body>
    </html>
  );
}
