import { PartnerPage } from '../components/PartnerPage';

export function CustomersPage() {
  return (
    <PartnerPage
      config={{
        entityLabel: 'customer',
        title: 'Customers',
        subtitle: 'Businesses you sell to',
        queryKey: 'customers',
        endpoint: '/customers',
      }}
    />
  );
}
