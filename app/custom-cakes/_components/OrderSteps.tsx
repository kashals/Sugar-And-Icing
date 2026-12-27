export default function OrderSteps() {
    const steps = [
        {
            title: '1. Share your idea',
            body: 'Send your reference photo, occasion date, and guest count on WhatsApp.',
        },
        {
            title: '2. Confirm your quote',
            body: 'We agree on weight, sponge flavor, frosting, and final decoration pricing.',
        },
        {
            title: '3. Fresh bake and handover',
            body: 'Your cake is baked to order for Brickfields pickup or local 50470 delivery.',
        },
    ];

    return (
        <section className="bg-subtle border-t border-hairline py-16 px-5 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto">
                <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-ink mb-10">
                    How custom orders work
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-hairline">
                    {steps.map((step) => (
                        <div key={step.title} className="space-y-2">
                            <h3 className="font-sans text-base font-semibold text-ink">
                                {step.title}
                            </h3>
                            <p className="text-sm text-ink-secondary leading-relaxed max-w-sm">
                                {step.body}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
