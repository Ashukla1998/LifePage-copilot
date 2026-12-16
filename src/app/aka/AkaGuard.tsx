'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAkaAuth } from './akaAuth';

export const VALID_MEMBER_ID = '6d318c2e86f30a13cc0f6266a73514a0';

// Only the AKA admin account may open the AKA management pages. Uses the separate AKA
// session, not the main website login.
export default function AkaGuard({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { isReady, user } = useAkaAuth();
    const isAllowed = user?.memberid === VALID_MEMBER_ID;

    useEffect(() => {
        if (isReady && !isAllowed) {
            router.replace('/aka');
        }
    }, [isReady, isAllowed, router]);

    if (!isAllowed) {
        return (
            <div className="flex justify-center items-center min-h-screen font-sans">
                Loading...
            </div>
        );
    }

    return <>{children}</>;
}
