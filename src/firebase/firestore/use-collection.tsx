'use client';

import { useState, useEffect } from 'react';
import {
  Query,
  onSnapshot,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
  CollectionReference,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/** Utility type to add an 'id' field to a given type T. */
export type WithId<T> = T & { id: string };

/**
 * Interface for the return value of the useCollection hook.
 * @template T Type of the document data.
 */
export interface UseCollectionResult<T> {
  data: WithId<T>[];
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 * Handles nullable queries safely.
 *
 * @param {Query<DocumentData> | CollectionReference<DocumentData> | null | undefined} queryOrRef - The Firestore Query or CollectionReference. The hook will not perform any action if this is null or undefined.
 * @returns {UseCollectionResult<T>} An object containing the data, loading state, and any error.
 */
export function useCollection<T = any>(
    queryOrRef: Query<DocumentData> | CollectionReference<DocumentData> | null | undefined,
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[];

  const [data, setData] = useState<StateDataType>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  useEffect(() => {
    // --- CRITICAL GUARD ---
    // If the query is null or undefined, do not proceed. This is the core of the fix.
    // By returning early, we prevent onSnapshot from ever being called with an invalid query.
    if (!queryOrRef) {
      setData([]);
      setIsLoading(false); // We are not loading because there is nothing to fetch.
      setError(null);
      return; // Stop execution of the effect.
    }

    // A valid query has been provided, so we are now officially loading.
    setIsLoading(true);
    setError(null);

    const unsubscribe = onSnapshot(
      queryOrRef,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results: ResultItemType[] = snapshot.docs.map(doc => ({ ...(doc.data() as T), id: doc.id }));
        setData(results);
        setError(null);
        setIsLoading(false); // Loading is complete.
      },
      (err: FirestoreError) => {
        // This block is executed when Firestore returns a permissions error.
        const path = (queryOrRef as any)._query?.path?.canonicalString() ?? (queryOrRef as any).path ?? "unknown path";
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path,
        });

        setError(contextualError);
        setData([]); // Clear data on error.
        setIsLoading(false); // Stop loading on error.
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    // Cleanup function to unsubscribe from the listener on unmount or when the query changes.
    return () => unsubscribe();
  }, [queryOrRef]); // Re-run effect ONLY if the query object itself changes.

  return { data, isLoading, error };
}
