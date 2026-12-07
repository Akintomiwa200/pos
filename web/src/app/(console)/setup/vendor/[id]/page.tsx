import { VendorDetailPage } from "@/components/setup/vendors/VendorDetail";

export default async function SetupVendorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <VendorDetailPage id={id} />;
}
