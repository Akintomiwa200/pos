import { LiveTillShell, type LiveTillShellProps } from "../till/LiveTillShell";

type DriveThruTillProps = Omit<LiveTillShellProps, "variant">;

/**
 * Drive-thru / QSR till. Quick keys, the active order and the parked queue all
 * come from live till state and HQ-synced settings.
 */
export function DriveThruTill(props: DriveThruTillProps) {
  return <LiveTillShell {...props} variant="drive-thru" />;
}
