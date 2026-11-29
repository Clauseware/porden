'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  parseDirection,
  parseStatus,
  readListParams,
  writeListParams,
  type ListParams,
  type Tab,
} from '../utils/list-params';

/** The list view (tab, filters, page) lives in the URL, so it survives reloads and can be shared. */
export function useListParams() {
  const router = useRouter();
  const pathname = usePathname();
  const view = readListParams(useSearchParams());

  function update(change: Partial<ListParams>) {
    router.replace(`${pathname}${writeListParams({ ...view, ...change })}`, { scroll: false });
  }

  return {
    ...view,
    setTab: (tab: Tab) => update({ tab }),
    // A new filter starts again from the first page.
    setStatus: (value: string | null) => update({ status: parseStatus(value), page: 1 }),
    setDirection: (value: string | null) => update({ direction: parseDirection(value), page: 1 }),
    setPage: (page: number | null) => {
      if (page !== null) update({ page });
    },
  };
}
