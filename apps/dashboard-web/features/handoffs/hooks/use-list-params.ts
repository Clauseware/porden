'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  parseDirection,
  parseStatus,
  readListParams,
  writeListParams,
  type ListParams,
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
    view,
    // A new filter starts again from the first page.
    setStatus: (value: string | null) => update({ status: parseStatus(value), page: 1 }),
    setDirection: (value: string | null) => update({ direction: parseDirection(value), page: 1 }),
    /** Sorting by the active column again turns it around. */
    sortBy: (by: ListParams['sort']['by']) =>
      update({ sort: { by, ascending: by === view.sort.by && !view.sort.ascending } }),
    setPage: (page: number | null) => {
      if (page !== null) update({ page });
    },
  };
}
