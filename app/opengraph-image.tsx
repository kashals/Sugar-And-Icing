import { ImageResponse } from 'next/og';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export const alt = 'Sugar & Icing, custom cakes and small-batch bakes in Brickfields, Kuala Lumpur';
export const size = {
    width: 1200,
    height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
    const displayHost = SITE_URL.replace(/^https?:\/\//, '');

    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '64px 72px',
                    backgroundColor: '#F7F2EC',
                    color: '#241C1B',
                    fontFamily: 'Georgia, serif',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <div
                            style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '14px',
                                backgroundColor: '#9E194D',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '20px',
                                fontWeight: 600,
                                fontFamily: 'sans-serif',
                            }}
                        >
                            S&amp;I
                        </div>
                        <span style={{ fontSize: '30px', fontWeight: 600, letterSpacing: '-0.02em' }}>
                            {SITE_NAME}
                        </span>
                    </div>
                    <div
                        style={{
                            padding: '10px 18px',
                            borderRadius: '999px',
                            backgroundColor: '#F9EBF0',
                            border: '1px solid #E5B8C8',
                            color: '#9E194D',
                            fontSize: '18px',
                            fontFamily: 'sans-serif',
                            fontWeight: 500,
                        }}
                    >
                        Brickfields, Kuala Lumpur
                    </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '880px' }}>
                    <div
                        style={{
                            fontSize: '72px',
                            lineHeight: 1.06,
                            fontWeight: 600,
                            letterSpacing: '-0.03em',
                            color: '#241C1B',
                        }}
                    >
                        Celebration cakes and small-batch bakes
                    </div>
                    <div
                        style={{
                            fontSize: '26px',
                            lineHeight: 1.4,
                            color: '#5C504F',
                            fontFamily: 'sans-serif',
                        }}
                    >
                        Custom cakes, brownies, and cupcake boxes made to order for studio pickup and postcode 50470 delivery.
                    </div>
                </div>

                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderTop: '1px solid rgba(36, 28, 27, 0.14)',
                        paddingTop: '24px',
                        fontFamily: 'sans-serif',
                        fontSize: '20px',
                        color: '#6E615F',
                    }}
                >
                    <span>Lot 633, Jalan Tebing, Brickfields</span>
                    <span style={{ color: '#9E194D', fontWeight: 500 }}>{displayHost}</span>
                </div>
            </div>
        ),
        { ...size }
    );
}
