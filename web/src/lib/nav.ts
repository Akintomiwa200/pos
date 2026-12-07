import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Boxes,
  Building2,
  Calculator,
  CircleDollarSign,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Flag,
  FlaskConical,
  BarChart3,
  HelpCircle,
  History,
  IdCard,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Megaphone,
  MessageSquare,
  MonitorSmartphone,
  Package,
  RotateCcw,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  User,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

export type NavLink = {
  id: string;
  label: string;
  href: string;
};

export type NavGroup = {
  id: string;
  label: string;
  children: NavNode[];
};

export type NavNode = NavLink | NavGroup;

export type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  children?: NavNode[];
};

export type NavSection = {
  heading: string;
  department: DepartmentName;
  items: NavItem[];
};

export function isNavGroup(node: NavNode): node is NavGroup {
  return Array.isArray((node as NavGroup).children);
}

export const DEPARTMENTS = ["Report", "Transaction", "Setup"] as const;
export type TenantDepartmentName = (typeof DEPARTMENTS)[number];

export const PRODUCER_DEPARTMENTS = [
  "Main",
  "Business",
  "Catalog",
  "People",
  "Billing",
  "Commerce",
  "Analytics",
  "Support",
  "Security",
  "System",
  "Developer",
  "Admin",
] as const;
export type ProducerDepartmentName = (typeof PRODUCER_DEPARTMENTS)[number];
export type DepartmentName = TenantDepartmentName | ProducerDepartmentName;

export type AccessNode = {
  id: string;
  label: string;
  href?: string;
  children?: AccessNode[];
};

const PRODUCTS_NAV: NavNode[] = [
  { id: "items-items", label: "All Products", href: "/setup/items/items" },
  { id: "items-groups", label: "Categories", href: "/setup/items/groups" },
  { id: "items-subgroups", label: "Subcategories", href: "/setup/items/subgroups" },
  { id: "items-units", label: "Units of Measure", href: "/setup/items/units" },
  { id: "items-packages", label: "Pack & Cartons", href: "/setup/items/packs" },
  { id: "items-combos", label: "Combos", href: "/setup/items/combos" },
  { id: "manufacturer", label: "Brands", href: "/setup/items/brands" },
  { id: "items-prices", label: "Price List", href: "/setup/items/prices" },
  { id: "items-low-stock", label: "Low Stock", href: "/setup/items/low-stock" },
  { id: "items-expiring", label: "Expiring", href: "/setup/items/expiring" },
  { id: "scan-barcode", label: "Print Labels", href: "/setup/items/barcode" },
  { id: "others-import", label: "Import Products", href: "/setup/others/import" },
  { id: "items-export", label: "Export Products", href: "/setup/others/export" },
];

const STOCK_REPORT_NAV: NavNode[] = [
  { id: "stock-balance", label: "Balance", href: "/reports/stock/balance" },
  { id: "stock-sheet", label: "Sheet", href: "/reports/stock/sheet" },
  { id: "stock-on-hand", label: "On Hand", href: "/reports/stock/on-hand" },
  { id: "stock-low", label: "Low Inventory", href: "/reports/stock/low" },
  { id: "stock-replenishment", label: "Replenishment", href: "/reports/stock/replenishment" },
  { id: "stock-performance", label: "Performance", href: "/reports/stock/performance" },
  { id: "stock-analysis", label: "Analysis", href: "/reports/stock/analysis" },
  { id: "stock-movement", label: "Movement", href: "/reports/stock/movement" },
  { id: "stock-awaiting-pickup", label: "Awaiting Pickup", href: "/reports/stock/awaiting-pickup" },
  { id: "stock-bin-card", label: "Bin Card", href: "/reports/stock/bin-card" },
  { id: "stock-expiry", label: "Expiry", href: "/reports/stock/expiry" },
];

const BALANCE_REPORT_NAV: NavNode[] = [
  { id: "balance-customer", label: "Customer", href: "/reports/balance/customer" },
  { id: "balance-vendor", label: "Vendor", href: "/reports/balance/vendor" },
  {
    id: "balance-sales-rep",
    label: "Sales Representative",
    href: "/reports/balance/sales-representative",
  },
  { id: "balance-staff", label: "Staff", href: "/reports/balance/staff" },
];

const LEDGER_REPORT_NAV: NavNode[] = [
  { id: "ledger-customer", label: "Customer", href: "/reports/ledger/customer" },
  { id: "ledger-vendor", label: "Vendor", href: "/reports/ledger/vendor" },
  {
    id: "ledger-sales-rep",
    label: "Sales Representative",
    href: "/reports/ledger/sales-representative",
  },
  { id: "ledger-staff", label: "Staff", href: "/reports/ledger/staff" },
];

const TRAIL_REPORT_NAV: NavNode[] = [
  { id: "trail-customer", label: "Customer", href: "/reports/trail/customer" },
  { id: "trail-vendor", label: "Vendor", href: "/reports/trail/vendor" },
  {
    id: "trail-sales-rep",
    label: "Sales Representative",
    href: "/reports/trail/sales-representative",
  },
  { id: "trail-staff", label: "Staff", href: "/reports/trail/staff" },
];

const TAX_REPORT_NAV: NavNode[] = [
  { id: "tax-output", label: "Output Tax", href: "/reports/tax/output-tax" },
  { id: "tax-input", label: "Input Tax", href: "/reports/tax/input-tax" },
  { id: "tax-liability", label: "Liability", href: "/reports/tax/liability" },
  { id: "tax-detail", label: "Detail", href: "/reports/tax/detail" },
  { id: "tax-by-category", label: "By Category", href: "/reports/tax/by-category" },
];

const BILLING_NAV: NavNode[] = [
  {
    id: "billing-subscriptions",
    label: "Subscriptions",
    href: "/setup/billing/subscriptions",
  },
  {
    id: "billing-licences",
    label: "Till Licences",
    href: "/setup/billing/licences",
  },
  {
    id: "billing-invoices",
    label: "Invoices",
    href: "/setup/billing/invoices",
  },
];

const ACCOUNTING_BOOKS_NAV: NavNode[] = [
  {
    id: "accounting-coa",
    label: "Chart of Accounts",
    href: "/reports/accounting/chart-of-accounts",
  },
  { id: "accounting-journal", label: "Journal", href: "/reports/accounting/journal" },
  { id: "accounting-cash-book", label: "Cash Book", href: "/reports/accounting/cash-book" },
  {
    id: "accounting-trial-balance",
    label: "Trial Balance",
    href: "/reports/accounting/trial-balance",
  },
];

const AUDIT_NAV: NavNode[] = [
  { id: "audit-overview", label: "Today's Summary", href: "/audit" },
  { id: "audit-x-report", label: "Mid-day Check", href: "/audit/x-report" },
  { id: "audit-z-report", label: "End of Day", href: "/audit/z-report" },
  { id: "audit-tenders", label: "Payment Methods", href: "/audit/tenders" },
  { id: "audit-tickets", label: "Sales List", href: "/audit/tickets" },
  { id: "audit-cashiers", label: "Staff Sales", href: "/audit/cashiers" },
  { id: "audit-drawer", label: "Cash Count", href: "/audit/drawer" },
  { id: "audit-exceptions", label: "Problems to Check", href: "/audit/exceptions" },
];

const ACCOUNTING_STATEMENTS_NAV: NavNode[] = [
  {
    id: "accounting-profit-loss",
    label: "Profit & Loss",
    href: "/reports/accounting/profit-loss",
  },
  {
    id: "accounting-balance-sheet",
    label: "Balance Sheet",
    href: "/reports/accounting/balance-sheet",
  },
  {
    id: "accounting-cashflow",
    label: "Cashflow Statement",
    href: "/reports/accounting/cashflow",
  },
];

const ORDERS_NAV: NavNode[] = [
  { id: "purchase-order-summary", label: "Order Summary", href: "/orders/summary" },
  { id: "purchase-order-new", label: "New Order", href: "/orders/new" },
  {
    id: "purchase-order-lifecycle",
    label: "All Orders",
    children: [
      { id: "purchase-order-list", label: "All Orders", href: "/orders/list" },
      { id: "purchase-order-drafts", label: "Drafts", href: "/orders/drafts" },
      { id: "purchase-order-pending", label: "Pending Approval", href: "/orders/pending" },
      { id: "purchase-order-approved", label: "Approved & Sent", href: "/orders/approved" },
    ],
  },
  {
    id: "purchase-order-fulfilment",
    label: "Fulfilment",
    children: [
      { id: "purchase-order-receiving", label: "Receiving", href: "/orders/receiving" },
      { id: "purchase-order-received", label: "Received", href: "/orders/received" },
      { id: "purchase-order-cancelled", label: "Cancelled", href: "/orders/cancelled" },
    ],
  },
];

/** Report pages wired into the report centre — POS, Money, Customers, Outlets, Production. */
const REPORT_HUB_NAV: NavNode[] = [
  { id: "reports-pos-reconciliation", label: "POS Reconciliation & Exceptions", href: "/reports/pos/reconciliation" },
  { id: "reports-pos-promotions", label: "Promotions Performance & Cost", href: "/reports/pos/promotions" },
  { id: "reports-pos-discount-cards", label: "Discount Card Cost", href: "/reports/pos/discount-cards" },
  { id: "reports-pos-discount-exceptions", label: "Discount Exceptions", href: "/reports/pos/discount-exceptions" },
  { id: "reports-pos-gift-cards", label: "Gift Cards", href: "/reports/pos/gift-cards" },
  { id: "reports-pos-loyalty-accrued", label: "Loyalty Accrued", href: "/reports/pos/loyalty-accrued" },
  { id: "reports-pos-loyalty-redeemed", label: "Loyalty Redeemed", href: "/reports/pos/loyalty-redeemed" },
  { id: "reports-money-cash-forecast", label: "Cash Forecast", href: "/reports/money/cash-forecast" },
  { id: "reports-money-receivables-aging", label: "Receivables Aging", href: "/reports/money/receivables-aging" },
  { id: "reports-money-payables-aging", label: "Payables Aging", href: "/reports/money/payables-aging" },
  { id: "reports-money-customer-advances", label: "Customer Advances", href: "/reports/money/customer-advances" },
  { id: "reports-money-fixed-assets", label: "Fixed Asset Rollforward", href: "/reports/money/fixed-assets" },
  { id: "reports-money-prepaid", label: "Prepaid Schedule", href: "/reports/money/prepaid" },
  { id: "reports-customers-top", label: "Top Customers", href: "/reports/customers/top" },
  { id: "reports-customers-dormant", label: "Dormant Customers", href: "/reports/customers/dormant" },
  { id: "reports-customers-credit-control", label: "Credit Control", href: "/reports/customers/credit-control" },
  { id: "reports-outlets-branches", label: "Branch Summary", href: "/reports/outlets/branches" },
  { id: "reports-outlets-stores", label: "Store Performance", href: "/reports/outlets/stores" },
  { id: "reports-outlets-sales", label: "Sales by Outlet", href: "/reports/outlets/sales" },
  { id: "reports-outlets-trend", label: "Store Sales Trend", href: "/reports/outlets/trend" },
  { id: "reports-outlets-staff", label: "Staff by Outlet", href: "/reports/outlets/staff" },
  { id: "reports-outlets-targets", label: "Targets vs Actual", href: "/reports/outlets/targets" },
  { id: "reports-outlets-comparison", label: "Outlet Comparison", href: "/reports/outlets/comparison" },
  { id: "reports-outlets-returns", label: "Returns by Outlet", href: "/reports/outlets/returns" },
  { id: "reports-outlets-payments", label: "Payments by Outlet", href: "/reports/outlets/payments" },
  { id: "reports-outlets-stock", label: "Stock by Outlet", href: "/reports/outlets/stock" },
  { id: "reports-outlets-transfers", label: "Store Transfers", href: "/reports/outlets/transfers" },
  { id: "reports-outlets-storefronts", label: "Storefronts", href: "/reports/outlets/storefronts" },
  { id: "reports-production-overview", label: "Production Overview", href: "/reports/production/overview" },
  { id: "reports-production-orders", label: "Production Orders", href: "/reports/production/orders" },
  { id: "reports-production-insights", label: "Production Insights", href: "/reports/production/insights" },
  { id: "reports-production-analysis", label: "Production Analysis", href: "/reports/production/analysis" },
  { id: "reports-production-cost-report", label: "Cost Report", href: "/reports/production/cost-report" },
  { id: "reports-production-batch-costs", label: "Batch Costs", href: "/reports/production/batch-costs" },
  { id: "reports-production-deviations", label: "Deviations", href: "/reports/production/deviations" },
  { id: "reports-production-waste", label: "Waste", href: "/reports/production/waste" },
  { id: "reports-production-efficiency", label: "Efficiency", href: "/reports/production/efficiency" },
  { id: "reports-production-line-performance", label: "Line Performance", href: "/reports/production/line-performance" },
  { id: "reports-production-recipes", label: "Recipes", href: "/reports/production/recipes" },
  { id: "reports-production-quality", label: "Quality", href: "/reports/production/quality" },
  { id: "reports-production-inventory-usage", label: "Inventory Usage", href: "/reports/production/inventory-usage" },
  { id: "reports-production-schedule", label: "Schedule", href: "/reports/production/schedule" },
  { id: "reports-production-downtime", label: "Downtime", href: "/reports/production/downtime" },
  { id: "reports-production-staff", label: "Production Staff", href: "/reports/production/staff" },
];

/** Point of Sale reports — live under the Point of Sales nav group. */
const POS_REPORTS_NAV: NavNode[] = REPORT_HUB_NAV.slice(0, 7);

/** Money reports — live under the Account nav group. */
const MONEY_REPORTS_NAV: NavNode[] = REPORT_HUB_NAV.slice(7, 13);

/** Customer reports — live under the Customer nav group. */
const CUSTOMER_REPORTS_NAV: NavNode[] = REPORT_HUB_NAV.slice(13, 16);

/** Outlet reports — live under the Outlets & Locations nav group. */
const OUTLET_REPORTS_NAV: NavNode[] = REPORT_HUB_NAV.slice(16, 28);

/** Production reports — live under the Production nav group. */
const PRODUCTION_REPORTS_NAV: NavNode[] = REPORT_HUB_NAV.slice(28);

/** Additional sales reports from the former report centre — live under the Sales nav group. */
const SALES_REPORTS_NAV: NavNode[] = [
  { id: "sales-report-type", label: "By Type", href: "/reports/sales/type" },
  { id: "sales-report-channel", label: "By Channel", href: "/reports/sales/channel" },
  {
    id: "sales-report-staff-performance",
    label: "Staff Performance",
    href: "/reports/sales/staff-performance",
  },
  { id: "sales-report-staff-targets", label: "Staff Targets", href: "/reports/sales/staff-targets" },
  { id: "sales-report-customer", label: "By Customer", href: "/reports/sales/customer" },
  {
    id: "sales-report-customer-group",
    label: "By Customer Group",
    href: "/reports/sales/customer-group",
  },
  { id: "sales-report-other-income", label: "Other Income", href: "/reports/sales/other-income" },
  { id: "sales-report-inventory", label: "Sales Inventory", href: "/reports/sales/inventory" },
];

/** Expense reports from the former report centre — live under the Account nav group. */
const EXPENSE_REPORTS_NAV: NavNode[] = [
  { id: "expense-report-overview", label: "Expense Overview", href: "/reports/expenses/overview" },
  {
    id: "expense-report-matrix",
    label: "Expense Performance Overview",
    href: "/reports/expenses/matrix",
  },
  {
    id: "expense-report-requests",
    label: "Requests & Advances",
    href: "/reports/expenses/requests",
  },
];

/** Purchase reports from the former report centre — live under the Purchase nav group. */
const PURCHASE_REPORTS_NAV: NavNode[] = [
  {
    id: "purchase-report-inventory",
    label: "Purchase Inventory",
    href: "/reports/purchases/inventory",
  },
  {
    id: "purchase-report-breakdown",
    label: "Purchase Breakdown",
    href: "/reports/purchases/breakdown",
  },
  {
    id: "purchase-report-suppliers",
    label: "Supplier Performance",
    href: "/reports/purchases/suppliers",
  },
];

const CUSTOMER_NAV: NavNode[] = [
  { id: "customer-list", label: "All Customers", href: "/setup/customers/list" },
  { id: "customer-groups", label: "Groups", href: "/setup/customers/groups" },
  { id: "customer-credits", label: "Credits", href: "/setup/customers/credits" },
  { id: "customer-credit-rules", label: "Credit Rules", href: "/setup/customers/credit-rules" },
  {
    id: "customer-loyalty",
    label: "Loyalty",
    children: [
      { id: "customer-loyalty-program", label: "Programme", href: "/setup/customers/loyalty/program" },
      { id: "customer-loyalty-registration", label: "Registration", href: "/setup/customers/loyalty/registration" },
      { id: "customer-loyalty-rules", label: "Rules", href: "/setup/customers/loyalty/rules" },
      { id: "customer-loyalty-cards", label: "Assign Cards", href: "/setup/customers/loyalty/cards" },
    ],
  },
  {
    id: "customer-gift",
    label: "Gift Cards",
    children: [
      { id: "customer-gift-list", label: "All Gift Cards", href: "/setup/customers/gift-cards" },
      { id: "customer-gift-batches", label: "Issue Batches", href: "/setup/customers/gift-batches" },
    ],
  },
  { id: "customer-import", label: "Import", href: "/setup/customers/import" },
  {
    id: "customer-reports",
    label: "Reports",
    children: [
      { id: "customer-report-balance", label: "Balance", href: "/reports/balance/customer" },
      { id: "customer-report-ledger", label: "Ledger", href: "/reports/ledger/customer" },
      { id: "customer-report-trail", label: "Trail", href: "/reports/trail/customer" },
      { id: "customer-report-top", label: "Top Customers", href: "/reports/customers/top" },
      { id: "customer-report-dormant", label: "Dormant Customers", href: "/reports/customers/dormant" },
      {
        id: "customer-report-credit-control",
        label: "Credit Control",
        href: "/reports/customers/credit-control",
      },
    ],
  },
];

const VENDOR_NAV: NavNode[] = [
  { id: "vendor-list", label: "All Vendors", href: "/setup/vendor" },
  { id: "vendor-payables", label: "Payables", href: "/reports/ledger/vendor" },
  { id: "vendor-import", label: "Import", href: "/setup/vendor/import" },
  {
    id: "vendor-reports",
    label: "Reports",
    children: [
      { id: "vendor-report-balance", label: "Balance", href: "/reports/balance/vendor" },
      { id: "vendor-report-ledger", label: "Ledger", href: "/reports/ledger/vendor" },
      { id: "vendor-report-trail", label: "Trail", href: "/reports/trail/vendor" },
      {
        id: "vendor-report-performance",
        label: "Supplier Performance",
        href: "/reports/purchases/suppliers",
      },
    ],
  },
];

const SUPPORT_NAV: NavNode[] = [
  { id: "support-overview", label: "Overview", href: "/crm/overview" },
  { id: "support-contacts", label: "Contacts", href: "/crm/contacts" },
  { id: "support-deals", label: "Deals", href: "/crm/deals" },
  { id: "support-pipeline", label: "Pipeline", href: "/crm/pipeline" },
  { id: "support-tickets", label: "Tickets", href: "/crm/tickets" },
  { id: "support-activity", label: "Activity", href: "/crm/activity" },
  { id: "support-projects", label: "Projects", href: "/crm/projects" },
  { id: "support-issues", label: "Issues", href: "/crm/issues" },
];

function nodeToAccess(node: NavNode): AccessNode {
  if (isNavGroup(node)) {
    return {
      id: node.id,
      label: node.label,
      children: node.children.map(nodeToAccess),
    };
  }
  return { id: node.id, label: node.label, href: node.href };
}

export function itemToAccess(item: NavItem): AccessNode {
  return {
    id: item.id,
    label: item.label,
    href: item.href,
    children: item.children?.map(nodeToAccess),
  };
}

/** Full tree for group privileges and route access — not shown in the sidebar. */
export const ACCESS_NAV: NavSection[] = [
  {
    heading: "Report",
    department: "Report",
    items: [
      {
        id: "sales",
        label: "Sales",
        icon: ShoppingCart,
        children: [
          { id: "sales-analytics", label: "Analytics", href: "/reports/sales/analytics" },
          {
            id: "sales-invoice",
            label: "Invoice",
            children: [
              { id: "sales-invoice-list", label: "Invoice List", href: "/reports/sales/invoice/list" },
              {
                id: "sales-invoice-summary",
                label: "Summary",
                href: "/reports/sales/invoice/summary",
              },
              {
                id: "sales-invoice-balance",
                label: "Balance",
                href: "/reports/sales/invoice/balance",
              },
              {
                id: "sales-invoice-history",
                label: "History",
                href: "/reports/sales/invoice/history",
              },
              { id: "sales-invoice-shift", label: "Shift", href: "/reports/sales/invoice/shift" },
            ],
          },
          {
            id: "sales-gross-profit",
            label: "Gross Profit",
            children: [
              {
                id: "sales-gp-group",
                label: "By Group",
                href: "/reports/sales/gross-profit/by-group",
              },
              {
                id: "sales-gp-subgroup",
                label: "By Subgroup",
                href: "/reports/sales/gross-profit/by-subgroup",
              },
              {
                id: "sales-gp-item",
                label: "By Item",
                href: "/reports/sales/gross-profit/by-item",
              },
            ],
          },
          {
            id: "sales-quote",
            label: "Quote",
            children: [
              { id: "sales-quote-list", label: "List", href: "/reports/sales/quote/list" },
              {
                id: "sales-quote-summary",
                label: "Summary",
                href: "/reports/sales/quote/summary",
              },
            ],
          },
          {
            id: "sales-return",
            label: "Return",
            children: [
              { id: "sales-return-list", label: "List", href: "/reports/sales/return/list" },
              {
                id: "sales-return-summary",
                label: "Summary",
                href: "/reports/sales/return/summary",
              },
            ],
          },
          {
            id: "sales-reports",
            label: "More Reports",
            children: SALES_REPORTS_NAV,
          },
        ],
      },
      {
        id: "pos-hub",
        label: "Point of Sales",
        icon: ShoppingBasket,
        children: [
          { id: "others-till", label: "Till", href: "/setup/others/till" },
          { id: "others-store", label: "Store", href: "/setup/others/store" },
          {
            id: "reports-pos",
            label: "Point of Sale Reports",
            children: POS_REPORTS_NAV,
          },
        ],
      },
      {
        id: "stock-report",
        label: "Stock",
        icon: Boxes,
        children: STOCK_REPORT_NAV,
      },
      {
        id: "balance",
        label: "Balance",
        icon: Scale,
        children: BALANCE_REPORT_NAV,
      },
      {
        id: "accounting-books",
        label: "Books",
        icon: ScrollText,
        children: ACCOUNTING_BOOKS_NAV,
      },
      {
        id: "accounting-statements",
        label: "Statements",
        icon: FileSpreadsheet,
        children: ACCOUNTING_STATEMENTS_NAV,
      },
      {
        id: "ledger",
        label: "Ledger",
        icon: FileText,
        children: LEDGER_REPORT_NAV,
      },
      {
        id: "trail",
        label: "Trail",
        icon: History,
        children: TRAIL_REPORT_NAV,
      },
      {
        id: "tax",
        label: "Tax",
        icon: CircleDollarSign,
        children: TAX_REPORT_NAV,
      },
      { id: "audit", label: "Audit", icon: ShieldCheck, children: AUDIT_NAV },
      { id: "finance", label: "Finance", icon: Landmark, href: "/finance" },
      {
        id: "expense-account",
        label: "Expense Account",
        icon: Calculator,
        children: [
          { id: "expense-account-link", label: "Expense Accounts", href: "/setup/expense-account" },
          ...EXPENSE_REPORTS_NAV,
        ],
      },
      {
        id: "billing",
        label: "Billing",
        icon: FileText,
        children: BILLING_NAV,
      },
      {
        id: "production",
        label: "Production",
        icon: FlaskConical,
        children: [
          { id: "production-desk", label: "Production Desk", href: "/production" },
          ...PRODUCTION_REPORTS_NAV,
        ],
      },
      {
        id: "money-desk",
        label: "Money",
        icon: Calculator,
        children: [
          { id: "money-desk-link", label: "Accounting Desk", href: "/money" },
          ...MONEY_REPORTS_NAV,
        ],
      },
      {
        id: "outlets-desk",
        label: "Outlets & Locations",
        icon: Store,
        children: [
          { id: "outlets-desk-link", label: "Outlets Desk", href: "/outlets" },
          ...OUTLET_REPORTS_NAV,
        ],
      },
    ],
  },
  {
    heading: "Transaction",
    department: "Transaction",
    items: [
      {
        id: "purchase",
        label: "Purchase",
        icon: Truck,
        children: [
          {
            id: "purchase-invoice",
            label: "Invoice",
            children: [
              {
                id: "purchase-invoice-list",
                label: "List",
                href: "/transactions/purchase/invoice/list",
              },
              {
                id: "purchase-invoice-summary",
                label: "Summary",
                href: "/transactions/purchase/invoice/summary",
              },
              {
                id: "purchase-invoice-book",
                label: "Book",
                href: "/transactions/purchase/invoice/book",
              },
              {
                id: "purchase-invoice-history",
                label: "History",
                href: "/transactions/purchase/invoice/history",
              },
            ],
          },
          {
            id: "purchase-order",
            label: "Order",
            children: ORDERS_NAV,
          },
          {
            id: "purchase-return",
            label: "Return",
            children: [
              {
                id: "purchase-return-list",
                label: "List",
                href: "/transactions/purchase/return/list",
              },
              {
                id: "purchase-return-summary",
                label: "Summary",
                href: "/transactions/purchase/return/summary",
              },
            ],
          },
          {
            id: "purchase-reports",
            label: "Purchase Reports",
            children: PURCHASE_REPORTS_NAV,
          },
        ],
      },
      {
        id: "stock-txn",
        label: "Stock",
        icon: ArrowLeftRight,
        children: [
          {
            id: "stock-txn-transfer",
            label: "Inventory Transfer",
            href: "/transactions/stock/inventory-transfer",
          },
          {
            id: "stock-txn-adjustment",
            label: "Inventory Adjustment",
            href: "/transactions/stock/inventory-adjustment",
          },
        ],
      },
      {
        id: "receipt",
        label: "Receipt",
        icon: FileText,
        children: [
          { id: "receipt-list", label: "List", href: "/transactions/receipt/list" },
          { id: "receipt-analysis", label: "Analysis", href: "/transactions/receipt/analysis" },
        ],
      },
      { id: "payments", label: "Payments", icon: CreditCard, href: "/transactions/payments" },
      {
        id: "expenses",
        label: "Expenses",
        icon: Banknote,
        children: [
          { id: "expenses-list", label: "List", href: "/transactions/expenses/list" },
          { id: "expenses-summary", label: "Summary", href: "/transactions/expenses/summary" },
        ],
      },
    ],
  },
  {
    heading: "Setup",
    department: "Setup",
    items: [
      {
        id: "items",
        label: "Products",
        icon: Package,
        children: PRODUCTS_NAV,
      },
      { id: "customer", label: "Customers", icon: User, children: CUSTOMER_NAV },
      { id: "support", label: "Support", icon: LifeBuoy, children: SUPPORT_NAV },
      { id: "chat", label: "Chat", icon: MessageSquare, href: "/chat" },
      { id: "vendor", label: "Vendors", icon: Building2, children: VENDOR_NAV },
      {
        id: "sales-rep",
        label: "Sales Representative",
        icon: IdCard,
        href: "/setup/sales-representative",
      },
      { id: "staff", label: "Staff", icon: UserRound, href: "/setup/staff" },
      {
        id: "payment-method",
        label: "Payment Method",
        icon: CreditCard,
        href: "/setup/payment-method",
      },
      {
        id: "sales-promotion",
        label: "Sales Promotion",
        icon: Megaphone,
        href: "/setup/sales-promotion",
      },
      {
        id: "users",
        label: "Users",
        icon: Users,
        children: [
          { id: "users-account", label: "Accounts", href: "/setup/users/account" },
          { id: "users-group", label: "Groups", href: "/setup/users/group" },
          { id: "users-role", label: "Roles & privileges", href: "/setup/access" },
        ],
      },
      {
        id: "others",
        label: "Others",
        icon: Settings,
        children: [
          { id: "others-company", label: "Company", href: "/setup/others/company" },
          { id: "others-branch", label: "Branch", href: "/setup/others/branch" },
          { id: "others-storefront", label: "Storefront", href: "/setup/others/storefront" },
          {
            id: "others-payment-gateway",
            label: "Payment Gateway",
            href: "/setup/others/payment-gateway",
          },
          { id: "others-tax", label: "Tax", href: "/setup/others/tax" },
          { id: "others-settings", label: "Settings", href: "/setup/others/settings" },
          { id: "others-data", label: "Data", href: "/setup/others/data" },
          { id: "others-export", label: "Export", href: "/setup/others/export" },
          { id: "others-data-transfer", label: "Data Transfer", href: "/setup/others/data-transfer" },
        ],
      },
      { id: "help", label: "Help", icon: HelpCircle, href: "/help" },
    ],
  },
];

/** Sidebar — merged from both reference designs, no duplicate routes or ids. */
export const NAV: NavSection[] = [
  {
    heading: "Main Menu",
    department: "Setup",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        href: "/dashboard",
      },
      {
        id: "items",
        label: "Products",
        icon: ShoppingCart,
        children: PRODUCTS_NAV,
      },
    ],
  },
  {
    heading: "Point of Sales",
    department: "Setup",
    items: [
      { id: "others-till", label: "Till", icon: MonitorSmartphone, href: "/setup/others/till" },
      { id: "others-store", label: "Store", icon: Store, href: "/setup/others/store" },
      {
        id: "reports-pos",
        label: "Point of Sale Reports",
        icon: BarChart3,
        children: POS_REPORTS_NAV,
      },
    ],
  },
  {
    heading: "Purchases",
    department: "Report",
    items: [
      {
        id: "purchases-desk",
        label: "Reorder Desk",
        icon: Package,
        href: "/procurement",
      },
      {
        id: "purchase-order",
        label: "Orders",
        icon: ShoppingCart,
        children: ORDERS_NAV,
      },
      {
        id: "purchase-invoice",
        label: "Invoices",
        icon: FileText,
        children: [
          {
            id: "purchase-invoice-list",
            label: "List",
            href: "/transactions/purchase/invoice/list",
          },
          {
            id: "purchase-invoice-summary",
            label: "Summary",
            href: "/transactions/purchase/invoice/summary",
          },
          {
            id: "purchase-invoice-book",
            label: "Book",
            href: "/transactions/purchase/invoice/book",
          },
          {
            id: "purchase-invoice-history",
            label: "History",
            href: "/transactions/purchase/invoice/history",
          },
        ],
      },
      {
        id: "purchase-return",
        label: "Returns",
        icon: RotateCcw,
        children: [
          {
            id: "purchase-return-list",
            label: "List",
            href: "/transactions/purchase/return/list",
          },
          {
            id: "purchase-return-summary",
            label: "Summary",
            href: "/transactions/purchase/return/summary",
          },
        ],
      },
      {
        id: "stock-txn",
        label: "Transfers",
        icon: ArrowLeftRight,
        children: [
          {
            id: "stock-txn-transfer",
            label: "Inventory Transfer",
            href: "/transactions/stock/inventory-transfer",
          },
          {
            id: "stock-txn-adjustment",
            label: "Inventory Adjustment",
            href: "/transactions/stock/inventory-adjustment",
          },
          {
            id: "reports-outlets-transfers",
            label: "Store Transfers",
            href: "/reports/outlets/transfers",
          },
        ],
      },
      {
        id: "purchase-reports",
        label: "Purchase Reports",
        icon: BarChart3,
        children: PURCHASE_REPORTS_NAV,
      },
    ],
  },
  {
    heading: "Stock",
    department: "Transaction",
    items: [
      {
        id: "stock-taking",
        label: "Stock",
        icon: ClipboardCheck,
        children: [
          { id: "stock-taking-overview", label: "Overview", href: "/stock-taking" },
          { id: "stock-taking-initial", label: "Initial Stock Take", href: "/stock-taking/initial" },
          { id: "stock-taking-random", label: "Random Stock Take", href: "/stock-taking/random" },
          { id: "stock-taking-adjustments", label: "Stock Adjustments", href: "/stock-taking/adjustments" },
          { id: "stock-taking-history", label: "Count History", href: "/stock-taking/history" },
        ],
      },
    ],
  },
  {
    heading: "Analytics",
    department: "Report",
    items: [
      {
        id: "sales",
        label: "Sales",
        icon: TrendingUp,
        children: [
          { id: "sales-analytics", label: "Sales Summary", href: "/reports/sales/analytics" },
          {
            id: "sales-invoice-summary",
            label: "Sales Trends",
            href: "/reports/sales/invoice/summary",
          },
          {
            id: "sales-gp-item",
            label: "Item Sales",
            href: "/reports/sales/gross-profit/by-item",
          },
          {
            id: "sales-gp-group",
            label: "Employee Sales",
            href: "/reports/sales/gross-profit/by-group",
          },
          {
            id: "sales-reports",
            label: "More Sales Reports",
            children: SALES_REPORTS_NAV,
          },
        ],
      },
      {
        id: "sales-gp-subgroup",
        label: "Leaderboards",
        icon: Flag,
        href: "/reports/sales/gross-profit/by-subgroup",
      },
      {
        id: "sales-return-list",
        label: "Refund",
        icon: RotateCcw,
        href: "/reports/sales/return/list",
      },
      {
        id: "stock-report",
        label: "Stock",
        icon: Boxes,
        children: STOCK_REPORT_NAV,
      },
      {
        id: "sales-invoice-list",
        label: "Invoices",
        icon: FileText,
        href: "/reports/sales/invoice/list",
      },
      { id: "payments", label: "Transactions", icon: Activity, href: "/transactions/payments" },
    ],
  },
  {
    heading: "Account",
    department: "Report",
    items: [
      { id: "audit", label: "Audit", icon: ShieldCheck, children: AUDIT_NAV },
      { id: "finance", label: "Finance", icon: Landmark, href: "/finance" },
      {
        id: "accounting-books",
        label: "Books",
        icon: ScrollText,
        children: ACCOUNTING_BOOKS_NAV,
      },
      {
        id: "accounting-statements",
        label: "Statements",
        icon: FileSpreadsheet,
        children: ACCOUNTING_STATEMENTS_NAV,
      },
      {
        id: "balance",
        label: "Balances",
        icon: Scale,
        children: BALANCE_REPORT_NAV,
      },
      {
        id: "ledger",
        label: "Ledger",
        icon: BookOpen,
        children: LEDGER_REPORT_NAV,
      },
      {
        id: "trail",
        label: "Trail",
        icon: History,
        children: TRAIL_REPORT_NAV,
      },
      {
        id: "tax",
        label: "Tax",
        icon: CircleDollarSign,
        children: TAX_REPORT_NAV,
      },
      {
        id: "money-desk",
        label: "Money",
        icon: Landmark,
        children: [
          { id: "money-desk-link", label: "Accounting Desk", href: "/money" },
          ...MONEY_REPORTS_NAV,
        ],
      },
      {
        id: "expense-account",
        label: "Expenses",
        icon: Calculator,
        children: [
          { id: "expense-account-link", label: "Expense Accounts", href: "/setup/expense-account" },
          ...EXPENSE_REPORTS_NAV,
        ],
      },
      {
        id: "billing",
        label: "Billing",
        icon: Wallet,
        children: BILLING_NAV,
      },
    ],
  },
  {
    heading: "Production",
    department: "Report",
    items: [
      {
        id: "production",
        label: "Production",
        icon: FlaskConical,
        children: [
          { id: "production-desk", label: "Production Desk", href: "/production" },
          ...PRODUCTION_REPORTS_NAV,
        ],
      },
    ],
  },
  {
    heading: "Outlets & Locations",
    department: "Report",
    items: [
      {
        id: "outlets-desk",
        label: "Outlets & Locations",
        icon: MapPin,
        children: [
          { id: "outlets-desk-link", label: "Outlets Desk", href: "/outlets" },
          ...OUTLET_REPORTS_NAV,
        ],
      },
    ],
  },
  {
    heading: "Workspace",
    department: "Setup",
    items: [
      { id: "chat", label: "Chat", icon: MessageSquare, href: "/chat" },
      { id: "support", label: "Support", icon: LifeBuoy, children: SUPPORT_NAV },
      { id: "customer", label: "Customers", icon: User, children: CUSTOMER_NAV },
      { id: "vendor", label: "Vendors", icon: Building2, children: VENDOR_NAV },
      { id: "staff", label: "Staff", icon: UserRound, href: "/setup/staff" },
      {
        id: "sales-rep",
        label: "Sales Representatives",
        icon: IdCard,
        href: "/setup/sales-representative",
      },
      {
        id: "payment-method",
        label: "Payment Methods",
        icon: CreditCard,
        href: "/setup/payment-method",
      },
      {
        id: "sales-promotion",
        label: "Sales Promotions",
        icon: Megaphone,
        href: "/setup/sales-promotion",
      },
    ],
  },
  {
    heading: "Settings",
    department: "Setup",
    items: [
      {
        id: "users",
        label: "Users",
        icon: Users,
        children: [
          { id: "users-account", label: "Accounts", href: "/setup/users/account" },
          { id: "users-group", label: "Groups", href: "/setup/users/group" },
          { id: "users-role", label: "Roles & privileges", href: "/setup/access" },
        ],
      },
      {
        id: "others-org",
        label: "Organization",
        icon: Building2,
        children: [
          { id: "others-company", label: "Company", href: "/setup/others/company" },
          { id: "others-branch", label: "Branch", href: "/setup/others/branch" },
          { id: "others-storefront", label: "Storefront", href: "/setup/others/storefront" },
          {
            id: "others-payment-gateway",
            label: "Payment Gateway",
            href: "/setup/others/payment-gateway",
          },
          { id: "others-tax", label: "Tax", href: "/setup/others/tax" },
        ],
      },
      {
        id: "others-settings",
        label: "Settings",
        icon: Settings,
        children: [
          {
            id: "settings-general",
            label: "General",
            href: "/setup/others/settings?section=general",
          },
          {
            id: "settings-appearance",
            label: "Appearance",
            href: "/setup/others/settings?section=appearance",
          },
          {
            id: "settings-receipts",
            label: "Receipts",
            href: "/setup/others/settings?section=receipts",
          },
          {
            id: "settings-invoices",
            label: "Invoices",
            href: "/setup/others/settings?section=invoices",
          },
          {
            id: "settings-register",
            label: "Register",
            href: "/setup/others/settings?section=register",
          },
          {
            id: "settings-sales",
            label: "Sales rules",
            href: "/setup/others/settings?section=sales",
          },
          {
            id: "settings-inventory",
            label: "Inventory",
            href: "/setup/others/settings?section=inventory",
          },
          {
            id: "settings-notifications",
            label: "Notifications",
            href: "/setup/others/settings?section=notifications",
          },
          {
            id: "settings-people",
            label: "People",
            href: "/setup/others/settings?section=people",
          },
          {
            id: "settings-data",
            label: "Data",
            href: "/setup/others/settings?section=data",
          },
          {
            id: "settings-data-transfer",
            label: "Data Transfer",
            href: "/setup/others/data-transfer",
          },
          {
            id: "settings-advanced",
            label: "Advanced",
            href: "/setup/others/settings?section=advanced",
          },
          {
            id: "settings-security",
            label: "Security",
            href: "/setup/others/settings?section=security",
          },
          {
            id: "settings-organization",
            label: "Organization",
            href: "/setup/others/settings?section=organization",
          },
        ],
      },
      { id: "help", label: "Help", icon: HelpCircle, href: "/help" },
    ],
  },
];

/** Privilege registration tree — mirrors sidebar categories, not deep ACCESS_NAV pages. */
export function accessTree(): {
  heading: string;
  department: DepartmentName;
  items: AccessNode[];
}[] {
  return NAV.map((section) => ({
    heading: section.heading,
    department: section.department,
    items: section.items.map(itemToAccess),
  }));
}
