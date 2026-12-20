import { ShopShell } from './shop-shell';
import Storefront from './storefront';

export default function Page() {
  return (
    <ShopShell>
      <Storefront />
    </ShopShell>
  );
}
