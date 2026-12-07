"use client";

import { DIRECTORY_CONFIGS, DirectoryManager } from "../DirectoryManager";

const KICKER = "Workspace · Vendors";

export function VendorListManager() {
  const config = {
    ...DIRECTORY_CONFIGS.vendor,
    kicker: KICKER,
    title: "All Vendors",
    copy: "Vendors you raise purchase orders and record purchase invoices against.",
    singular: "vendor",
  };
  return <DirectoryManager config={config} />;
}
