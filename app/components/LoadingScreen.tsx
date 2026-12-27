export default function LoadingScreen() {
    return (
        <div className="fixed inset-0 bg-canvas z-[999999] flex flex-col items-center justify-center pointer-events-auto gap-3">
            <div className="w-10 h-10 border-[3px] border-hairline border-t-rose rounded-full animate-spin" />
            <p className="text-sm text-ink-secondary font-medium">Loading</p>
        </div>
    );
}
