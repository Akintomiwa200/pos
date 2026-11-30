import { LiveTillShell, type LiveTillShellProps } from "../till/LiveTillShell";

type KioskTillProps = Omit<LiveTillShellProps, "variant">;

/**
 * Self-order till. It uses the live catalogue and basket drawer from the main
 * app; no sample dishes, fake order numbers or local payment shortcuts.
 */
export function KioskTill(props: KioskTillProps) {
  return <LiveTillShell {...props} variant="kiosk" />;
}
