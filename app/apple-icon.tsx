import { ImageResponse } from 'next/og';

export const size = {
    width: 180,
    height: 180,
};
export const contentType = 'image/png';

export default function AppleIcon() {
    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#9E194D',
                    color: '#F7F2EC',
                    borderRadius: '36px',
                    fontSize: '64px',
                    fontWeight: 600,
                    fontFamily: 'Georgia, serif',
                    letterSpacing: '-0.03em',
                }}
            >
                S&amp;I
            </div>
        ),
        { ...size }
    );
}
