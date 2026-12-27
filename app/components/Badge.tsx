interface BadgeProps {
    children: React.ReactNode;
    variant?: 'primary' | 'secondary';
}

export default function Badge({ children, variant = 'primary' }: BadgeProps) {
    return (
        <span
            className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-medium ${variant === 'primary'
                    ? 'bg-sai-rose text-white'
                    : 'bg-sai-pink/20 text-sai-rose'
                }`}
        >
            {children}
        </span>
    );
}
