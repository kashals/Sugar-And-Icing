export default function AllergenBadge({ tag }: { tag: string }) {
    const displayText = tag
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const isWarning = tag.startsWith('contains-');
    const isAvailable = tag.endsWith('-available');

    const colorClasses = isWarning
        ? 'bg-[#FDF1F0] text-[#9A2C20] border-[#F0CBC6]'
        : isAvailable
          ? 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]'
          : 'bg-subtle text-ink-secondary border-hairline';

    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${colorClasses}`}
        >
            {displayText}
        </span>
    );
}
