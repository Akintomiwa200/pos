import {
  DEFAULT_REGISTER_OUTLET_OVERRIDES,
  DEFAULT_REGISTER_QUICK_BUTTONS,
  DEFAULT_REGISTER_SALE_FIELDS,
  DEFAULT_REGISTER_TENDERS,
  type RegisterOutletOverride,
  type RegisterQuickButton,
  type RegisterSaleField,
  type RegisterTender,
} from "./register-config.types";

export type HqCompany = {
  id: string;
  name: string;
  legalName: string;
  rc: string;
  tin: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  country: string;
  currency: string;
  /** Company logo / profile picture URL (uploaded via company setup). */
  logoUrl?: string | null;
};

export type HqBranch = {
  id: string;
  companyId: string;
  storeId?: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  manager: string;
  active: boolean;
};

export type StoreKind = "retail" | "warehouse" | "dark-kitchen";

export type HqStore = {
  id: string;
  companyId: string;
  /** Legacy; stores are company-wide and cover every branch. */
  branchId?: string;
  name: string;
  kind: StoreKind;
  address: string;
  active: boolean;
};

export type HqStorefront = {
  id: string;
  storeId: string;
  name: string;
  url: string;
  hours: string;
  enabled: boolean;
  syncPrices: boolean;
  syncStock: boolean;
};

export type GatewayProvider =
  | "paystack"
  | "flutterwave"
  | "moniepoint"
  | "opay"
  | "bank"
  | "cash"
  | "card";

export type GatewayMode = "test" | "live";

export type HqGateway = {
  id: string;
  name: string;
  provider: GatewayProvider;
  enabled: boolean;
  isDefault: boolean;
  publicKey: string;
  /** Server-side only: never sent to the web/POS in clear text. */
  secretKey?: string;
  /** Server-side only: webhook signing secret/hash. */
  webhookSecret?: string;
  /** Server-side only: merchant id / contract code where the provider needs one. */
  merchantId?: string;
  /** Sandbox or production rail. Defaults to test for legacy records. */
  mode: GatewayMode;
  /** Optional provider API base override (useful for regional/proxy endpoints). */
  apiBase?: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
};

export type HqTax = {
  id: string;
  name: string;
  ratePercent: number;
  inclusive: boolean;
  compound: boolean;
  active: boolean;
  isDefault: boolean;
};

export type HqOrgSettings = {
  timezone: string;
  language: string;
  currency: string;
  receiptHeader: string;
  receiptFooter: string;
  receiptPaper: "80mm" | "58mm";
  receiptTemplate: "classic" | "compact" | "bold" | "minimal";
  receiptBrandColor: string;
  receiptShowLogo: boolean;
  receiptShowTax: boolean;
  receiptShowCashier: boolean;
  receiptShowBarcode: boolean;
  /** Store title printed at top of receipt (overrides company name when set). */
  receiptTitle: string;
  /** Branch / store address line on the ticket. */
  receiptAddress: string;
  /** Contact email printed on the ticket. */
  receiptEmail: string;
  /** Sample / preview ticket id encoded as Code 128. */
  receiptBarcodeValue: string;
  /** Show “Powered by Herkintormiwer” on the ticket. */
  receiptShowPoweredBy: boolean;
  receiptShowTicketNumber: boolean;
  receiptShowDate: boolean;
  receiptShowCustomer: boolean;
  receiptShowCustomerPhone: boolean;
  receiptShowTill: boolean;
  receiptShowTender: boolean;
  receiptShowChange: boolean;
  receiptShowLoyalty: boolean;
  receiptShowLoyaltyBalance: boolean;
  receiptShowLoyaltyRedeemed: boolean;
  receiptShowLoyaltyEarned: boolean;
  receiptShowGiftCard: boolean;
  receiptShowGiftCardBalance: boolean;
  receiptShowTitle: boolean;
  receiptShowAddress: boolean;
  receiptShowEmail: boolean;
  receiptShowPhone: boolean;
  receiptShowHeader: boolean;
  receiptShowFooter: boolean;
  receiptShowDiscount: boolean;
  invoicePrefix: string;
  invoiceNextNumber: number;
  invoiceTemplate:
    | "modern"
    | "letterhead"
    | "classic"
    | "sapphire"
    | "ivory"
    | "minimal"
    | "coral"
    | "slate";
  invoiceBrandColor: string;
  invoicePanelColor: string;
  invoiceShowLogo: boolean;
  invoiceTerms: string;
  invoicePaymentNote: string;
  pricesIncludeVat: boolean;
  /** Master switch that turns VAT on/off across the dashboard and tills. */
  applyVat: boolean;
  idleLockMinutes: number;
  requireOpenShift: boolean;
  registerQuickButtons: RegisterQuickButton[];
  registerSaleFields: RegisterSaleField[];
  registerTenders: RegisterTender[];
  registerOutletOverrides: RegisterOutletOverride[];
  lowStockQty: number;
  blockNegativeStock: boolean;
  printDuplicateReceipt: boolean;
  showSkuOnReceipt: boolean;
  allowPriceOverride: boolean;
  requireManagerPin: boolean;
  allowDiscounts: boolean;
  allowHolds: boolean;
  displayMode:
    | "split"
    | "restro"
    | "full-cart"
    | "full-items"
    | "compact"
    | "kiosk"
    | "drive-thru";
  maxDiscountPercent: number;
  allowPartialRefunds: boolean;
  restockOnRefund: boolean;
  refundWithoutTicket: boolean;
  tipsEnabled: boolean;
  holdExpiryMinutes: number;
  autoPrintReceipt: boolean;
  openCashDrawer: boolean;
  receiptCopies: number;
  notifyLowStock: boolean;
  notifyNewSale: boolean;
  notifyRefund: boolean;
  notifyShiftClose: boolean;
  notifyDailySummary: boolean;
  passwordMinLength: number;
  sessionTimeoutMinutes: number;
  uiTheme: "system" | "light" | "dark";
  uiFont:
    | "inter"
    | "dm-sans"
    | "source-sans"
    | "ibm-plex"
    | "nunito"
    | "outfit"
    | "manrope"
    | "space-grotesk";
  uiAccent: "macaron" | "teal" | "blue" | "amber" | "rose" | "violet";
  uiDensity: "comfortable" | "compact";
  uiReduceMotion: boolean;
};

export const DEFAULT_COMPANY: HqCompany = {
  id: "",
  name: "",
  legalName: "",
  rc: "",
  tin: "",
  email: "",
  phone: "",
  address: "",
  state: "",
  country: "Nigeria",
  currency: "NGN",
  logoUrl: null,
};

export const SEED_TAXES: HqTax[] = [
  {
    id: "tax-vat",
    name: "VAT",
    ratePercent: 7.5,
    inclusive: false,
    compound: false,
    active: true,
    isDefault: true,
  },
  {
    id: "tax-service",
    name: "Service charge",
    ratePercent: 10,
    inclusive: false,
    compound: false,
    active: true,
    isDefault: false,
  },
];

export const SEED_SETTINGS: HqOrgSettings = {
  timezone: "Africa/Lagos",
  language: "en-NG",
  currency: "NGN",
  receiptHeader: "Goods sold are not returnable after 24 hours.",
  receiptFooter: "Thank you for shopping with us.",
  receiptPaper: "80mm",
  receiptTemplate: "classic",
  receiptBrandColor: "#111827",
  receiptShowLogo: true,
  receiptShowTax: true,
  receiptShowCashier: true,
  receiptShowBarcode: true,
  receiptTitle: "",
  receiptAddress: "",
  receiptEmail: "",
  receiptBarcodeValue: "",
  receiptShowPoweredBy: true,
  receiptShowTicketNumber: true,
  receiptShowDate: true,
  receiptShowCustomer: true,
  receiptShowCustomerPhone: true,
  receiptShowTill: true,
  receiptShowTender: true,
  receiptShowChange: true,
  receiptShowLoyalty: true,
  receiptShowLoyaltyBalance: true,
  receiptShowLoyaltyRedeemed: true,
  receiptShowLoyaltyEarned: true,
  receiptShowGiftCard: true,
  receiptShowGiftCardBalance: true,
  receiptShowTitle: true,
  receiptShowAddress: true,
  receiptShowEmail: true,
  receiptShowPhone: true,
  receiptShowHeader: true,
  receiptShowFooter: true,
  receiptShowDiscount: true,
  invoicePrefix: "INV",
  invoiceNextNumber: 1001,
  invoiceTemplate: "sapphire",
  invoiceBrandColor: "#0F2C59",
  invoicePanelColor: "#5788D3",
  invoiceShowLogo: true,
  invoiceTerms: "Payment is due within 7 days. Goods remain property of the seller until paid in full.",
  invoicePaymentNote: "Transfer to the account on your statement. Quote the invoice number.",
  pricesIncludeVat: false,
  applyVat: true,
  idleLockMinutes: 0,
  requireOpenShift: true,
  registerQuickButtons: DEFAULT_REGISTER_QUICK_BUTTONS,
  registerSaleFields: DEFAULT_REGISTER_SALE_FIELDS,
  registerTenders: DEFAULT_REGISTER_TENDERS,
  registerOutletOverrides: DEFAULT_REGISTER_OUTLET_OVERRIDES,
  lowStockQty: 5,
  blockNegativeStock: true,
  printDuplicateReceipt: false,
  showSkuOnReceipt: false,
  allowPriceOverride: false,
  requireManagerPin: true,
  allowDiscounts: true,
  allowHolds: true,
  displayMode: "split",
  maxDiscountPercent: 20,
  allowPartialRefunds: true,
  restockOnRefund: true,
  refundWithoutTicket: false,
  tipsEnabled: false,
  holdExpiryMinutes: 120,
  autoPrintReceipt: true,
  openCashDrawer: true,
  receiptCopies: 1,
  notifyLowStock: true,
  notifyNewSale: false,
  notifyRefund: true,
  notifyShiftClose: true,
  notifyDailySummary: true,
  passwordMinLength: 6,
  sessionTimeoutMinutes: 0,
  uiTheme: "system",
  uiFont: "inter",
  uiAccent: "macaron",
  uiDensity: "comfortable",
  uiReduceMotion: false,
};

export type HqOrgSnapshot = {
  company: HqCompany;
  branches: HqBranch[];
  stores: HqStore[];
  storefronts: HqStorefront[];
  gateways: HqGateway[];
  taxes: HqTax[];
  settings: HqOrgSettings;
};
