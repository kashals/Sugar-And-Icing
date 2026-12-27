'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useMotionValueEvent } from 'framer-motion';
import { cn } from '@/lib/utils';

interface NavbarProps {
    children: React.ReactNode;
    className?: string;
}

interface NavBodyProps {
    children: React.ReactNode;
    className?: string;
}

interface NavItemsProps {
    items: {
        name: string;
        link: string;
    }[];
    className?: string;
    onItemClick?: () => void;
    pathname?: string;
}

const NavbarContext = React.createContext({ visible: false });

export const Navbar = ({ children, className }: NavbarProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const { scrollY } = useScroll({
        target: ref,
        offset: ['start start', 'end start'],
    });
    const [visible, setVisible] = useState(false);

    useMotionValueEvent(scrollY, 'change', (latest) => {
        setVisible(latest > 100);
    });

    return (
        <NavbarContext.Provider value={{ visible }}>
            <motion.div
                ref={ref}
                className={cn('fixed inset-x-0 top-0 z-40 w-full', className)}
            >
                {children}
            </motion.div>
        </NavbarContext.Provider>
    );
};

export const NavBody = ({ children, className }: NavBodyProps) => {
    const { visible } = React.useContext(NavbarContext);

    return (
        <motion.div
            animate={{
                backdropFilter: visible ? 'blur(10px)' : 'none',
                boxShadow: visible
                    ? '0 0 24px rgba(34, 42, 53, 0.06), 0 1px 1px rgba(0, 0, 0, 0.05), 0 0 0 1px rgba(34, 42, 53, 0.04)'
                    : '0 2px 8px rgba(0, 0, 0, 0.08)',
                width: visible ? '40%' : '100%',
                y: visible ? 20 : 0,
            }}
            transition={{
                type: 'spring',
                stiffness: 200,
                damping: 50,
            }}
            style={{
                minWidth: '800px',
            }}
            className={cn(
                'relative z-[60] mx-auto hidden w-full max-w-7xl flex-row items-center justify-between self-start rounded-full px-4 h-12 lg:flex bg-sai-white',
                className
            )}
        >
            {children}
        </motion.div>
    );
};

export const NavItems = ({ items, className, onItemClick, pathname }: NavItemsProps) => {
    const [hovered, setHovered] = useState<number | null>(null);

    return (
        <motion.nav
            aria-label="Primary navigation"
            onMouseLeave={() => setHovered(null)}
            className={cn(
                'absolute inset-0 hidden flex-1 flex-row items-center justify-center space-x-2 text-sm font-medium text-neutral-600 lg:flex',
                className
            )}
        >
            {items.map((item, idx) => {
                const isActive = pathname === item.link;
                return (
                    <Link
                        onMouseEnter={() => setHovered(idx)}
                        onClick={onItemClick}
                        className={cn(
                            'relative px-4 py-2 transition-colors',
                            isActive ? 'text-sai-pink-dark font-semibold' : 'text-neutral-700 hover:text-sai-charcoal'
                        )}
                        key={item.link}
                        href={item.link}
                    >
                        {hovered === idx && (
                            <motion.div
                                layoutId="hovered"
                                className="absolute inset-0 h-full w-full rounded-full bg-neutral-100"
                            />
                        )}
                        <span className="relative z-20">{item.name}</span>
                    </Link>
                );
            })}
        </motion.nav>
    );
};
