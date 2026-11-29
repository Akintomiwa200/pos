import { VerticalPlaybook } from "@/components/departments/VerticalPlaybook";

export default function IndustryPage() {
  return (
    <VerticalPlaybook
      playbook={{
        kicker: "Vertical · Industry",
        title: "Industry",
        copy: "Factory outlet sales, production batches and trade credit — one till for the front counter and the works floor.",
        features: [
          {
            label: "Factory outlet counter",
            detail:
              "Sell finished goods, spares and seconds from the same item grid, with barcode search and quick tender for driver collections.",
            href: "/setup/items/items",
            cta: "Manage items",
          },
          {
            label: "Production batches",
            detail:
              "Raise production orders, record yields and tie batch costs back to the finished goods sold at the counter.",
            href: "/production",
            cta: "Production desk",
          },
          {
            label: "Stock & reorder",
            detail:
              "Watch raw material and finished stock separately, then raise purchase invoices when reorder points are hit.",
            href: "/procurement",
            cta: "Reorder desk",
          },
          {
            label: "Trade accounts",
            detail:
              "Invoice corporate buyers, track balances and reconcile payments without leaving the console.",
            href: "/reports/balance/customer",
            cta: "Customer balances",
          },
        ],
      }}
    />
  );
}
