import type { TillDisplayMode } from "./store-settings";
import { apiUrl } from "./api-base";
import { loadDeviceTill } from "./tills";

/** Shared labels for every display-mode picker in POS and HQ. */
export const DISPLAY_MODE_OPTIONS: Array<{
  value: TillDisplayMode;
  name: string;
  description: string;
}> = [
  {
    value: "split",
    name: "Split — standard counter",
    description: "Products and order side by side",
  },
  {
    value: "full-cart",
    name: "Checkout board",
    description: "Wide scan-and-pay desk",
  },
  {
    value: "full-items",
    name: "Product wall",
    description: "Full catalogue with basket drawer",
  },
  {
    value: "compact",
    name: "Quick rail",
    description: "Dense cashier layout",
  },
  {
    value: "restro",
    name: "Restaurant till",
    description: "Live table map and item grid",
  },
  {
    value: "kiosk",
    name: "Self-order kiosk",
    description: "Touch catalogue with live basket",
  },
  {
    value: "drive-thru",
    name: "Drive-thru",
    description: "Quick keys with parked orders",
  },
];

/** Publish the register's choice so HQ and every other till follow it. */
export function publishDisplayMode(displayMode: TillDisplayMode) {
  const till = loadDeviceTill();
  if (!till.sessionToken) return;
  void fetch(apiUrl("/api/console/setup/settings/display-mode"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${till.sessionToken}`,
    },
    body: JSON.stringify({ displayMode }),
  }).catch(() => {
    /* The local choice still applies until the next HQ heartbeat. */
  });
}
