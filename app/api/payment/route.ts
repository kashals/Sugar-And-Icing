import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getActiveUser } from '@/lib/auth/getActiveUser';
import { createAdminClient } from '@/lib/supabase/admin';
import { paymentSchema } from '@/lib/validations';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { checkRateLimit, getClientIp } from '@/lib/ratelimit';
import {
    OFFLINE_PAYMENT_METHODS,
    calculateLineTotal,
    isSafeStripeReceiptUrl,
    normalizeItemMetadata,
    validateItemOptions,
    type PricingOption,
} from '@/lib/pricing';
import { isSameOrigin } from '@/lib/security/origin';
import type { Json } from '@/types/supabase';

export async function POST(req: Request) {
    try {
        if (!isSameOrigin(req)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const active = await getActiveUser();
        if (!active) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }
        const { user } = active;

        const userAllowed = await checkRateLimit('payment', user.id);
        if (!userAllowed) {
            return NextResponse.json(
                { error: 'Too many requests. Please wait a moment and try again.' },
                { status: 429 }
            );
        }

        const rawBody: unknown = await req.json().catch(() => null);
        const parsed = paymentSchema.safeParse(rawBody);

        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message ?? 'Invalid payment request.';
            return NextResponse.json({ error: message }, { status: 400 });
        }

        const { orderId, items, deliveryType, turnstileToken } = parsed.data;
        const clientIp = getClientIp(req.headers);

        const isHuman = await verifyTurnstileToken(turnstileToken, clientIp);
        if (!isHuman) {
            return NextResponse.json(
                { error: 'Security verification failed. Please refresh and try again.' },
                { status: 403 }
            );
        }

        const admin = createAdminClient();

        if (orderId) {
            const { data: existingOrder, error: orderError } = await admin
                .from('orders')
                .select('id, user_id, status, total_amount, payment_method, stripe_payment_intent_id, quote_offer_id')
                .eq('id', orderId)
                .eq('user_id', user.id)
                .single();

            if (orderError || !existingOrder) {
                return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
            }

            if (existingOrder.status !== 'pending_payment') {
                return NextResponse.json(
                    { error: 'This order is no longer awaiting payment.' },
                    { status: 409 }
                );
            }

            const existingMethod = (existingOrder.payment_method ?? '').toLowerCase();
            if ((OFFLINE_PAYMENT_METHODS as readonly string[]).includes(existingMethod)) {
                return NextResponse.json(
                    { error: 'This order uses offline payment and cannot be paid via Stripe.' },
                    { status: 409 }
                );
            }

            const amountCents = Math.round(Number(existingOrder.total_amount) * 100);
            if (!Number.isFinite(amountCents) || amountCents < 50) {
                return NextResponse.json({ error: 'Invalid order total.' }, { status: 400 });
            }

            if (existingOrder.quote_offer_id) {
                const { data: linkedOffer, error: offerCheckError } = await admin
                    .from('quote_offers')
                    .select('id, status, order_id, quoted_price')
                    .eq('id', existingOrder.quote_offer_id)
                    .maybeSingle();

                if (
                    offerCheckError ||
                    !linkedOffer ||
                    linkedOffer.status !== 'accepted' ||
                    linkedOffer.order_id !== existingOrder.id ||
                    Math.round(Number(linkedOffer.quoted_price) * 100) !== amountCents
                ) {
                    return NextResponse.json(
                        { error: 'Order price does not match the accepted quote offer.' },
                        { status: 409 }
                    );
                }
            }

            if (existingOrder.stripe_payment_intent_id) {
                try {
                    const existingIntent = await stripe.paymentIntents.retrieve(
                        existingOrder.stripe_payment_intent_id,
                        { expand: ['latest_charge'] }
                    );

                    if (existingIntent.status === 'succeeded') {
                        const latestCharge =
                            existingIntent.latest_charge && typeof existingIntent.latest_charge !== 'string'
                                ? existingIntent.latest_charge
                                : null;
                        const receiptUrl = isSafeStripeReceiptUrl(latestCharge?.receipt_url)
                            ? (latestCharge?.receipt_url ?? null)
                            : null;

                        const { data: synced } = await admin
                            .from('orders')
                            .update({
                                status: 'paid',
                                ...(receiptUrl ? { receipt_url: receiptUrl } : {}),
                                updated_at: new Date().toISOString(),
                            })
                            .eq('id', existingOrder.id)
                            .eq('status', 'pending_payment')
                            .select('id')
                            .maybeSingle();

                        if (synced) {
                            const { error: soldErr } = await admin.rpc('increment_times_sold_atomic', { p_order_id: existingOrder.id });
                            if (soldErr) console.error('increment_times_sold_atomic failed:', soldErr.message);
                            if (!existingOrder.quote_offer_id) {
                                await admin.from('cart_items').delete().eq('user_id', user.id);
                            }
                        }

                        return NextResponse.json(
                            { error: 'This order has already been paid.' },
                            { status: 409 }
                        );
                    }

                    if (existingIntent.status === 'processing') {
                        return NextResponse.json(
                            { error: 'Payment is currently processing for this order. Please wait a moment.' },
                            { status: 409 }
                        );
                    }

                    if (
                        existingIntent.amount === amountCents &&
                        existingIntent.currency === 'myr' &&
                        (existingIntent.status === 'requires_payment_method' ||
                            existingIntent.status === 'requires_confirmation' ||
                            existingIntent.status === 'requires_action')
                    ) {
                        return NextResponse.json({
                            clientSecret: existingIntent.client_secret,
                            orderId: existingOrder.id,
                        });
                    }
                } catch (err) {
                    console.warn('Could not reuse existing PaymentIntent:', err instanceof Error ? err.message : 'unknown');
                    return NextResponse.json(
                        { error: 'Unable to verify existing payment session. Please refresh and try again.' },
                        { status: 500 }
                    );
                }
            }

            const paymentIntent = await stripe.paymentIntents.create(
                {
                    amount: amountCents,
                    currency: 'myr',
                    automatic_payment_methods: { enabled: true },
                    metadata: {
                        order_id: existingOrder.id,
                        user_id: user.id,
                        user_email: user.email ?? '',
                    },
                },
                { idempotencyKey: `order-pi-retry-${existingOrder.id}-${Math.floor(Date.now() / 60000)}` }
            );

            let bindQuery = admin
                .from('orders')
                .update({
                    stripe_payment_intent_id: paymentIntent.id,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', existingOrder.id)
                .eq('user_id', user.id)
                .eq('status', 'pending_payment');

            bindQuery = existingOrder.stripe_payment_intent_id
                ? bindQuery.eq('stripe_payment_intent_id', existingOrder.stripe_payment_intent_id)
                : bindQuery.is('stripe_payment_intent_id', null);

            const { data: boundOrder, error: bindError } = await bindQuery.select('id').maybeSingle();

            if (bindError) {
                await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => undefined);
                return NextResponse.json({ error: 'Unable to bind payment session.' }, { status: 500 });
            }

            if (!boundOrder) {
                await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => undefined);
                return NextResponse.json(
                    { error: 'This order is no longer awaiting payment.' },
                    { status: 409 }
                );
            }

            if (
                existingOrder.stripe_payment_intent_id &&
                existingOrder.stripe_payment_intent_id !== paymentIntent.id
            ) {
                await stripe.paymentIntents
                    .cancel(existingOrder.stripe_payment_intent_id, {
                        cancellation_reason: 'abandoned',
                    })
                    .catch(() => undefined);
            }

            return NextResponse.json({
                clientSecret: paymentIntent.client_secret,
                orderId: existingOrder.id,
            });
        }

        if (!items || items.length === 0) {
            return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
        }

        const { count: pendingCount, error: pendingCountError } = await admin
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .eq('status', 'pending_payment');

        if (pendingCountError) {
            console.error('Pending order count lookup failed:', pendingCountError.message);
            return NextResponse.json({ error: 'Unable to verify existing orders.' }, { status: 500 });
        }

        if ((pendingCount ?? 0) >= 5) {
            return NextResponse.json(
                { error: 'You have too many unpaid orders. Please complete or cancel an existing pending order first.' },
                { status: 409 }
            );
        }

        const uniqueProductIds = Array.from(new Set(items.map((item) => item.productId)));

        const { data: products, error: productsError } = await admin
            .from('products')
            .select('id, name, product_type, base_price, premium_price, is_available, customizable, stock_quantity')
            .in('id', uniqueProductIds);

        if (productsError || !products) {
            console.error('Product lookup failed:', productsError?.message);
            return NextResponse.json({ error: 'Unable to validate cart items.' }, { status: 500 });
        }

        const productMap = new Map(products.map((p) => [p.id, p]));
        const productTypes = Array.from(new Set(products.map((p) => p.product_type)));

        const optionsQueryResult = productTypes.length > 0
            ? await admin
                  .from('product_options')
                  .select('id, product_type, option_category, option_name, is_premium, price_modifier')
                  .in('product_type', productTypes)
            : { data: [], error: null };

        if (optionsQueryResult.error) {
            console.error('Product options lookup failed:', optionsQueryResult.error.message);
            return NextResponse.json({ error: 'Unable to validate customization pricing.' }, { status: 500 });
        }

        const optionsData = optionsQueryResult.data;

        const options: PricingOption[] = (optionsData ?? []).map((opt) => ({
            id: opt.id,
            product_type: opt.product_type,
            option_category: opt.option_category,
            option_name: opt.option_name,
            is_premium: opt.is_premium,
            price_modifier: opt.price_modifier,
        }));

        let serverTotal = 0;
        const dbOrderItems: Array<{
            product_id: string;
            product_name: string;
            quantity: number;
            price_at_purchase: number;
            metadata: Json;
        }> = [];
        const aggregatedStockMap = new Map<string, number>();

        for (const item of items) {
            const product = productMap.get(item.productId);
            if (!product) {
                return NextResponse.json({ error: 'One or more items in your cart are no longer available.' }, { status: 400 });
            }
            if (product.is_available === false) {
                return NextResponse.json({ error: `${product.name} is currently unavailable.` }, { status: 400 });
            }
            if (product.product_type === 'cake') {
                return NextResponse.json(
                    { error: `${product.name} requires a custom quote via WhatsApp.` },
                    { status: 400 }
                );
            }

            const optionError = validateItemOptions(product, options, item.metadata);
            if (optionError) {
                return NextResponse.json({ error: optionError }, { status: 400 });
            }

            const normalizedMeta = normalizeItemMetadata(item.metadata);
            const { unitPrice, lineTotal } = calculateLineTotal(product, options, item.metadata, item.quantity);

            if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
                return NextResponse.json({ error: `Unable to price ${product.name}.` }, { status: 400 });
            }

            serverTotal += lineTotal;

            dbOrderItems.push({
                product_id: product.id,
                product_name: product.name,
                quantity: item.quantity,
                price_at_purchase: unitPrice,
                metadata: normalizedMeta as unknown as Json,
            });
            aggregatedStockMap.set(
                product.id,
                (aggregatedStockMap.get(product.id) ?? 0) + item.quantity
            );
        }

        const stockItems = Array.from(aggregatedStockMap.entries()).map(([id, quantity]) => ({
            id,
            quantity,
        }));

        const amountCents = Math.round(serverTotal * 100);
        if (!Number.isFinite(amountCents) || amountCents < 50) {
            return NextResponse.json({ error: 'Order total must be at least RM 0.50.' }, { status: 400 });
        }

        const { error: stockError } = await admin.rpc('deduct_stock_atomic', {
            order_items: stockItems,
        });

        if (stockError) {
            console.warn('Stock deduction rejected:', stockError.message);
            return NextResponse.json(
                { error: 'One or more items do not have enough stock available.' },
                { status: 409 }
            );
        }

        let createdOrderId: string | null = null;
        let createdIntentId: string | null = null;
        try {
            const { data: orderData, error: orderError } = await admin
                .from('orders')
                .insert({
                    user_id: user.id,
                    total_amount: Math.round(serverTotal * 100) / 100,
                    status: 'pending_payment',
                    receipt_url: null,
                    delivery_type: deliveryType ?? 'pickup',
                    payment_method: 'card',
                })
                .select('id')
                .single();

            if (orderError || !orderData?.id) {
                throw new Error(orderError?.message ?? 'Order creation returned no ID');
            }

            createdOrderId = orderData.id;

            const itemsToInsert = dbOrderItems.map((item) => ({
                ...item,
                order_id: createdOrderId!,
            }));

            const { error: itemsError } = await admin.from('order_items').insert(itemsToInsert);
            if (itemsError) {
                throw new Error(itemsError.message);
            }

            const paymentIntent = await stripe.paymentIntents.create(
                {
                    amount: amountCents,
                    currency: 'myr',
                    automatic_payment_methods: { enabled: true },
                    metadata: {
                        order_id: createdOrderId,
                        user_id: user.id,
                        user_email: user.email ?? '',
                    },
                },
                { idempotencyKey: `order-pi-${createdOrderId}` }
            );
            createdIntentId = paymentIntent.id;

            const { error: attachError } = await admin
                .from('orders')
                .update({ stripe_payment_intent_id: paymentIntent.id })
                .eq('id', createdOrderId);

            if (attachError) {
                throw new Error(attachError.message);
            }

            const { error: clearCartError } = await admin
                .from('cart_items')
                .delete()
                .eq('user_id', user.id);

            if (clearCartError) {
                console.warn('Failed to clear cart items after order creation:', clearCartError.message);
            }

            return NextResponse.json({
                clientSecret: paymentIntent.client_secret,
                orderId: createdOrderId,
            });
        } catch (err) {
            console.error('Order initialization failed, rolling back:', err instanceof Error ? err.message : 'unknown');
            if (createdIntentId) {
                await stripe.paymentIntents.cancel(createdIntentId).catch(() => undefined);
            }
            await admin.rpc('restore_stock_atomic', { order_items: stockItems });
            if (createdOrderId) {
                await admin.from('order_items').delete().eq('order_id', createdOrderId);
                await admin.from('orders').delete().eq('id', createdOrderId);
            }
            return NextResponse.json({ error: 'Unable to initialize checkout. Please try again.' }, { status: 500 });
        }
    } catch (error) {
        console.error('Payment API error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to process payment request.' }, { status: 500 });
    }
}
