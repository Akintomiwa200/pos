import { VerticalPlaybook } from "@/components/departments/VerticalPlaybook";

export default function PharmacyPage() {
  return (
    <VerticalPlaybook
      playbook={{
        kicker: "Vertical · Pharmacy",
        title: "Pharmacy",
        copy: "Counter sales, prescription records and expiry-controlled stock — dispense fast without losing the audit trail.",
        features: [
          {
            label: "Dispensary counter",
            detail:
              "Scan or search the formulary, add customer instructions and settle at the till. Every sale keeps a receipt and line history for audit.",
            href: "/setup/items/items",
            cta: "Manage formulary",
          },
          {
            label: "Batch & expiry control",
            detail:
              "Track stock by batch and watch expiry dates from the stock report so near-date stock is moved before it is written off.",
            href: "/reports/stock/expiry",
            cta: "Expiry report",
          },
          {
            label: "Reorder discipline",
            detail:
              "Set reorder points on fast movers and turn purchase invoices into auditable stock receipts from the reorder desk.",
            href: "/procurement",
            cta: "Reorder desk",
          },
          {
            label: "Customer records",
            detail:
              "Keep phone and loyalty details on the customer record so repeat prescriptions and credit notes stay tied to one person.",
            href: "/setup/customers/list",
            cta: "Customers",
          },
        ],
      }}
    />
  );
}
