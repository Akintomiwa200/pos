import { LiveTillShell, type LiveTillShellProps } from "../till/LiveTillShell";

type RestroPOSProps = Omit<LiveTillShellProps, "variant">;

/**
 * Restaurant till. The specialist frame only changes the arrangement: the
 * catalogue, cart, loyalty lookup, holds and checkout are the same live state
 * used by the standard register.
 */
export function RestroPOS(props: RestroPOSProps) {
  return <LiveTillShell {...props} variant="restro" />;
}
