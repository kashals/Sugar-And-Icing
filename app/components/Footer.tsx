'use client';

import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Phone, Instagram, Facebook, MessageCircle } from 'lucide-react';
import { usePathname } from 'next/navigation';

export default function Footer() {
    const pathname = usePathname();
    const currentYear = new Date().getFullYear();

    if (
        pathname === '/login' ||
        pathname === '/forgot-password' ||
        pathname === '/reset-password' ||
        pathname?.startsWith('/messages') ||
        pathname?.startsWith('/admin')
    ) {
        return null;
    }

    return (
        <footer className="bg-espresso text-canvas pt-14 pb-32 lg:py-16 border-t border-white/10">
            <div className="max-w-7xl mx-auto px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
                    <div className="md:col-span-5 space-y-4">
                        <Link href="/" className="inline-flex items-center gap-2.5">
                            <Image
                                src="/images/logo/icon-white.svg"
                                alt=""
                                width={26}
                                height={26}
                                className="object-contain opacity-95"
                            />
                            <span translate="no" className="font-serif text-2xl font-medium tracking-[-0.015em] text-canvas">
                                Sugar &amp; Icing
                            </span>
                        </Link>
                        <p className="text-sm text-canvas/70 leading-relaxed max-w-sm">
                            Custom celebration cakes and small-batch bakes made to order in Brickfields, Kuala Lumpur. Local pickup and 50470 delivery.
                        </p>
                    </div>

                    <div className="md:col-span-3 space-y-4">
                        <h3 className="font-sans text-xs font-medium text-canvas/55">Menu</h3>
                        <ul className="space-y-2.5 text-sm">
                            <li>
                                <Link href="/" className="text-canvas/80 hover:text-bubblegum transition-colors">
                                    Home
                                </Link>
                            </li>
                            <li>
                                <Link href="/custom-cakes" className="text-canvas/80 hover:text-bubblegum transition-colors">
                                    Custom cakes
                                </Link>
                            </li>
                            <li>
                                <Link href="/other-treats" className="text-canvas/80 hover:text-bubblegum transition-colors">
                                    Other treats
                                </Link>
                            </li>
                            <li>
                                <Link href="/orders" className="text-canvas/80 hover:text-bubblegum transition-colors">
                                    Track orders
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div className="md:col-span-4 space-y-4">
                        <h3 className="font-sans text-xs font-medium text-canvas/55">Studio</h3>
                        <ul className="space-y-3 text-sm text-canvas/80">
                            <li className="flex items-start gap-2.5">
                                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-bubblegum" strokeWidth={1.6} aria-hidden="true" />
                                <span>Lot 633, Jalan Tebing, Brickfields, 50470 Kuala Lumpur</span>
                            </li>
                            <li className="flex items-center gap-2.5">
                                <Phone className="w-4 h-4 shrink-0 text-bubblegum" strokeWidth={1.6} aria-hidden="true" />
                                <a href="tel:+60108091351" className="hover:text-bubblegum transition-colors tabular-nums">
                                    +60 10 809 1351
                                </a>
                            </li>
                            <li className="flex items-center gap-2.5">
                                <MessageCircle className="w-4 h-4 shrink-0 text-bubblegum" strokeWidth={1.6} aria-hidden="true" />
                                <a
                                    href="https://wa.me/60108091351"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-bubblegum transition-colors"
                                >
                                    Message on WhatsApp
                                </a>
                            </li>
                        </ul>

                        <div className="flex items-center gap-3 pt-2">
                            <a
                                href="https://instagram.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Sugar & Icing on Instagram"
                                className="w-9 h-9 rounded-[10px] border border-white/15 flex items-center justify-center text-canvas/80 hover:border-bubblegum hover:text-bubblegum transition-colors"
                            >
                                <Instagram className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            </a>
                            <a
                                href="https://facebook.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Sugar & Icing on Facebook"
                                className="w-9 h-9 rounded-[10px] border border-white/15 flex items-center justify-center text-canvas/80 hover:border-bubblegum hover:text-bubblegum transition-colors"
                            >
                                <Facebook className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            </a>
                        </div>
                    </div>
                </div>

                <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-canvas/55">
                    <p>© {currentYear} Sugar &amp; Icing. Baked in Kuala Lumpur.</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <Link href="/delivery" className="hover:text-canvas transition-colors">
                            Delivery &amp; pickup
                        </Link>
                        <Link href="/refund-policy" className="hover:text-canvas transition-colors">
                            Refunds &amp; cancellations
                        </Link>
                        <Link href="/privacy" className="hover:text-canvas transition-colors">
                            Privacy
                        </Link>
                        <Link href="/terms" className="hover:text-canvas transition-colors">
                            Terms
                        </Link>
                        <Link href="/data-deletion" className="hover:text-canvas transition-colors">
                            Data deletion
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
}
