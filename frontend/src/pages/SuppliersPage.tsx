import { PartnerPage } from '../components/PartnerPage';

export function SuppliersPage() {
  return (
    <PartnerPage
      config={{
        entityLabel: 'supplier',
        title: 'Suppliers',
        subtitle: 'Vendors you buy stock from',
        queryKey: 'suppliers',
        endpoint: '/suppliers',
      }}
    />
  );
}
