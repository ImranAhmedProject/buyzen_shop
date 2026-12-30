import { getCatalog } from '@/features/products/catalog';
import { Listing, type ListingParams } from '@/features/products/Listing';

export const metadata = { title: 'সব পণ্য' };

export default async function ShopPage({ searchParams }: { searchParams: ListingParams }) {
  const { cards } = await getCatalog();
  return <Listing title="সব পণ্য" cards={cards} params={searchParams} />;
}
