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

export async function GET() {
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

    const products = productsRes.data ?? [];
    const treats = products.filter((p) => p.product_type !== 'cake');
    const cakes = products.filter((p) => p.product_type === 'cake');
    const settings = settingsRes.data;
    const storeName = settings?.store_name?.trim() || SITE_NAME;
    const businessHours = settings?.business_hours?.trim() || 'Daily by appointment and pre-order';
    const postcodes =
        settings?.delivery_postcodes && settings.delivery_postcodes.length > 0
            ? settings.delivery_postcodes.join(', ')
            : STUDIO_POSTCODE;
    const slots =
        settings?.delivery_slots && settings.delivery_slots.length > 0
            ? settings.delivery_slots.join(', ')
            : 'Confirmed at checkout';
    const whatsapp = (settings?.whatsapp_number ?? STUDIO_PHONE).replace(/\D/g, '') || '60108091351';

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
            const catObj = Array.isArray(item.categories) ? item.categories[0] : item.categories;
            const category = catObj?.name ? ` (${catObj.name})` : '';
            const price = `RM ${Number(item.base_price || 0).toFixed(2)}`;
            const desc = item.description ? `: ${item.description.replace(/\s+/g, ' ').trim().slice(0, 140)}` : '';
            lines.push(`- [${item.name}](${toAbsoluteUrl(`/products/${slug}`)})${category} - from ${price}${desc}`);
        }
    }

    if (cakes.length > 0) {
        lines.push('', '## Custom Cakes Gallery (Quote Request)');
        for (const cake of cakes) {
            const slug = generateProductSlug({ id: cake.id, name: cake.name });
            const desc = cake.description ? `: ${cake.description.replace(/\s+/g, ' ').trim().slice(0, 140)}` : '';
            lines.push(`- [${cake.name}](${toAbsoluteUrl(`/custom-cakes/${slug}`)})${desc}`);
        }
    }

    return new Response(`${lines.join('\n')}\n`, {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
    });
}
