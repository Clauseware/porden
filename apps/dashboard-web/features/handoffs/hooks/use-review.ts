'use client';
import { useState } from 'react';

/**
 * The "I reviewed this version" confirmation. It is tied to one exact version and revision, so a
 * new version arriving while the page is open clears it. Decisions stay disabled until it is
 * checked and no other write is running or unresolved.
 */
export function useReview(reviewKey: string, locked: boolean) {
  const [reviewed, setReviewed] = useState('');
  const checked = reviewed === reviewKey;
  return {
    checked,
    setChecked: (value: boolean) => setReviewed(value ? reviewKey : ''),
    canSubmit: checked && !locked,
  };
}
