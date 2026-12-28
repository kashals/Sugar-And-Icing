import { createPublicClient } from '@/lib/supabase/public';
import { generateProductSlug } from '@/lib/slugify';
import {
    SITE_NAME,
    STUDIO_CITY,
    STUDIO_EMAIL,
    STUDIO_PHONE,
    STUDIO_POSTCODE,
    STUDIO_STREET,
    toAbsoluteUrl,
} from '@/lib/site';

export const revalidate = 3600;

function sanitizeLine(value: string | null | undefined, maxLength = 200): string {
    return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function sanitizeMarkdownLabel(value: string | null | undefined, maxLength = 120): string {
    return sanitizeLine(value, maxLength).replace(/[\[\]]/g, '');
}

export async function GET() {
    let degraded = false;
    let products: Array<{
        id: string;
        name: string;
        base_price: number;
        description: string | null;
        product_type: string | null;
        categories: { name: string } | Array<{ name: string }> | null;
    }> = [];
    let settings: {
        store_name: string | null;
        business_hours: string | null;
        delivery_postcodes: string[] | null;
        delivery_slots: string[] | null;
        whatsapp_number: string | null;
    } | null = null;

    try {
        const supabase = createPublicClient();
        const [productsRes, settingsRes] = await Promise.all([
            supabase
                .from('products')
                .select('id, name, base_price, description, product_type, categories(name)')
                .eq('is_available', true)
                .order('product_type')
                .order('name'),
            supabase
                .from('store_settings')
                .select('store_name, business_hours, delivery_postcodes, delivery_slots, whatsapp_number')
                .eq('id', 1)
                .maybeSingle(),
        ]);

        if (productsRes.error || settingsRes.error) {
            degraded = true;
            console.error(
                'llms.txt query error:',
                productsRes.error?.message ?? settingsRes.error?.message
            );
        }
        products = (productsRes.data ?? []) as typeof products;
        settings = settingsRes.data ?? null;
    } catch (err) {
        degraded = true;
        console.error('llms.txt fetch error:', err instanceof Error ? err.message : 'unknown');
    }

    const treats = products.filter((p) => p.product_type !== 'cake');
    const cakes = products.filter((p) => p.product_type === 'cake');
    const storeName = sanitizeLine(settings?.store_name, 80) || SITE_NAME;
    const businessHours =
        sanitizeLine(settings?.business_hours, 120) || 'Daily by appointment and pre-order';
    const postcodes =
        settings?.delivery_postcodes && settings.delivery_postcodes.length > 0
            ? settings.delivery_postcodes.map((p) => sanitizeLine(p, 16)).filter(Boolean).join(', ')
            : STUDIO_POSTCODE;
    const slots =
        settings?.delivery_slots && settings.delivery_slots.length > 0
            ? settings.delivery_slots.map((s) => sanitizeLine(s, 48)).filter(Boolean).join(', ')
            : 'Confirmed at checkout';
    const whatsapp =
        (settings?.whatsapp_number ?? STUDIO_PHONE).replace(/\D/g, '') || '60108091351';

    const lines: string[] = [
        `# ${storeName}`,
        '',
        `> Small-batch home bakery in Brickfields, Kuala Lumpur offering custom celebration cakes, brownies, cupcake boxes, and fresh bakes for local pickup and delivery.`,
        '',
        '## Studio & Contact',
        `- Address: ${STUDIO_STREET}, ${STUDIO_POSTCODE} ${STUDIO_CITY}, Malaysia`,
        `- Business Hours: ${businessHours}`,
        `- Phone / WhatsApp: +${whatsapp}`,
        `- Email: ${STUDIO_EMAIL}`,
        `- Website: ${toAbsoluteUrl('/')}`,
        '',
        '## Ordering, Pickup & Delivery',
        '- Standard treats under Other Treats can be ordered directly online in Malaysian Ringgit (MYR).',
        '- Custom Cakes are quoted individually based on size, flavors, and design notes via in-app quote chat or WhatsApp.',
        `- Studio pickup is available at ${STUDIO_STREET}, ${STUDIO_POSTCODE} ${STUDIO_CITY}.`,
        `- Local delivery is currently available for postcode(s): ${postcodes}.`,
        `- Time slots: ${slots}.`,
        '- Advance notice is required per product (generally at least 24 hours, longer for custom cakes).',
        '',
        '## Key Pages',
        `- [Home](${toAbsoluteUrl('/')})`,
        `- [Other Treats Catalog](${toAbsoluteUrl('/other-treats')})`,
        `- [Custom Cakes Gallery](${toAbsoluteUrl('/custom-cakes')})`,
        `- [Delivery & Pickup Info](${toAbsoluteUrl('/delivery')})`,
        `- [Refund & Cancellation Policy](${toAbsoluteUrl('/refund-policy')})`,
        `- [Terms of Service](${toAbsoluteUrl('/terms')})`,
        `- [Privacy Policy](${toAbsoluteUrl('/privacy')})`,
    ];

    if (treats.length > 0) {
        lines.push('', '## Treats Catalog (Direct Order)');
        for (const item of treats) {
            const slug = generateProductSlug({ id: item.id, name: item.name });
            const label = sanitizeMarkdownLabel(item.name, 100);
            const catObj = Array.isArray(item.categories) ? item.categories[0] : item.categories;
            const categoryText = sanitizeLine(catObj?.name, 50);
            const category = categoryText ? ` (${categoryText})` : '';
            const price = `RM ${Number(item.base_price || 0).toFixed(2)}`;
            const descText = sanitizeLine(item.description, 140);
            const desc = descText ? `: ${descText}` : '';
            lines.push(`- [${label}](${toAbsoluteUrl(`/products/${slug}`)})${category} - from ${price}${desc}`);
        }
    }

    if (cakes.length > 0) {
        lines.push('', '## Custom Cakes Gallery (Quote Request)');
        for (const cake of cakes) {
            const slug = generateProductSlug({ id: cake.id, name: cake.name });
            const label = sanitizeMarkdownLabel(cake.name, 100);
            const descText = sanitizeLine(cake.description, 140);
            const desc = descText ? `: ${descText}` : '';
            lines.push(`- [${label}](${toAbsoluteUrl(`/custom-cakes/${slug}`)})${desc}`);
        }
    }

    return new Response(`${lines.join('\n')}\n`, {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': degraded
                ? 'no-store'
                : 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
    });
}
