import Image from 'next/image';

export default function HomeBackground() {
    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
            <Image
                src="/images/hero/baking.png"
                alt=""
                fill
                priority
                fetchPriority="high"
                sizes="100vw"
                quality={80}
                className="object-cover object-center opacity-90"
            />
        </div>
    );
}
