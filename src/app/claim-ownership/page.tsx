'use client';

import { redirect } from 'next/navigation';
import { useEffect } from 'react';

// This page is deprecated and should not be used.
// The owner assignment logic is now handled automatically on first user registration.
export default function ClaimOwnershipPage() {
    useEffect(() => {
        redirect('/dashboard');
    }, []);
    
    return null;
}
