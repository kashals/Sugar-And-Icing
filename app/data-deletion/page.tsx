import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageLayout } from '@/app/components/LegalPageLayout';

export const metadata: Metadata = {
    title: 'Data Deletion - Sugar & Icing',
    description: 'Instructions for deleting your Sugar & Icing account and associated personal data.',
};

export default function DataDeletionPage() {
    return (
        <LegalPageLayout
            mobileTitle="Data deletion"
            title="User data deletion"
            subtitle="You can delete your Sugar & Icing account and personal information anytime, including data linked from Google or Facebook sign-in."
            lastUpdated="December 28, 2026"
            sections={[
                {
                    heading: 'Option 1: Delete your account in the app',
                    body: (
                        <ol className="list-decimal pl-5 space-y-1.5">
                            <li>Sign in to your Sugar &amp; Icing account.</li>
                            <li>Open your Profile and go to the Settings tab.</li>
                            <li>Scroll to Delete account and follow the confirmation prompt.</li>
                            <li>Your profile, saved addresses, and active login access are removed immediately.</li>
                        </ol>
                    ),
                },
                {
                    heading: 'Option 2: Request deletion by email',
                    body: (
                        <p>
                            If you cannot sign in (for example, if you removed Sugar &amp; Icing from your Facebook or Google account settings), send an email to{' '}
                            <a
                                href="mailto:sugarandicingshop@gmail.com?subject=Data%20Deletion%20Request"
                                className="text-rose hover:underline"
                            >
                                sugarandicingshop@gmail.com
                            </a>{' '}
                            with the subject line <span className="font-medium text-ink">Data Deletion Request</span> and include the email address used to sign in. We will verify ownership and complete the deletion within 7 business days.
                        </p>
                    ),
                },
                {
                    heading: 'What is removed and what is kept',
                    body: (
                        <p>
                            Account profile details, saved delivery addresses, shopping cart contents, and OAuth sign-in links are deleted. Minimal anonymized transaction records may be retained where required for accounting, dispute resolution, or fulfilled order bookkeeping. For full details, see our{' '}
                            <Link href="/privacy" className="text-rose hover:underline">
                                Privacy policy
                            </Link>
                            .
                        </p>
                    ),
                },
            ]}
        />
    );
}
