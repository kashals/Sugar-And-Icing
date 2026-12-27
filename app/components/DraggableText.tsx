'use client';

import { useEffect, useRef } from 'react';

export default function DraggableText() {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const cleanups: Array<() => void> = [];
        const letters = container.querySelectorAll<HTMLElement>('.draggable-letter');

        letters.forEach((letter) => {
            let isDragging = false;
            let currentX = 0;
            let currentY = 0;
            let initialX = 0;
            let initialY = 0;
            let xOffset = 0;
            let yOffset = 0;

            const dragStart = (e: MouseEvent) => {
                initialX = e.clientX - xOffset;
                initialY = e.clientY - yOffset;
                if (e.target === letter) {
                    isDragging = true;
                    letter.style.cursor = 'grabbing';
                }
            };

            const dragEnd = () => {
                if (!isDragging) return;
                initialX = currentX;
                initialY = currentY;
                isDragging = false;
                letter.style.cursor = 'grab';
            };

            const drag = (e: MouseEvent) => {
                if (!isDragging) return;
                e.preventDefault();
                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;
                xOffset = currentX;
                yOffset = currentY;
                letter.style.transform = `translate(${currentX}px, ${currentY}px)`;
            };

            letter.addEventListener('mousedown', dragStart);
            document.addEventListener('mouseup', dragEnd);
            document.addEventListener('mousemove', drag);

            cleanups.push(() => {
                letter.removeEventListener('mousedown', dragStart);
                document.removeEventListener('mouseup', dragEnd);
                document.removeEventListener('mousemove', drag);
            });
        });

        return () => {
            cleanups.forEach((fn) => fn());
        };
    }, []);

    const text = 'Sugar And Icing';
    const subtitle = 'Baked Fresh For You.';

    return (
        <div ref={containerRef} className="select-none">
            <h1
                aria-label={text}
                className="font-serif text-6xl md:text-7xl font-normal leading-[1.1] mb-4 text-sai-charcoal"
            >
                {text.split('').map((char, index) => (
                    <span
                        key={index}
                        aria-hidden="true"
                        className="draggable-letter inline-block cursor-grab hover:text-sai-pink-dark transition-colors"
                    >
                        {char === ' ' ? '\u00A0' : char}
                    </span>
                ))}
            </h1>

            <h2
                aria-label={subtitle}
                className="font-serif text-5xl md:text-6xl font-normal leading-[1.1] mb-8 text-sai-charcoal"
            >
                {subtitle.split('').map((char, index) => (
                    <span
                        key={index}
                        aria-hidden="true"
                        className="draggable-letter inline-block cursor-grab hover:text-sai-pink-dark transition-colors"
                    >
                        {char === ' ' ? '\u00A0' : char}
                    </span>
                ))}
            </h2>
        </div>
    );
}
