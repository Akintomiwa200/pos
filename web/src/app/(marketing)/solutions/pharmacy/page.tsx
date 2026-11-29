import VerticalPage from "../_vertical";

export default function Page() {
  return (
    <VerticalPage
      kicker="Solutions · Pharmacy"
      title="Dispense without losing the trail."
      copy="Fast counter sales, batch and expiry visibility, and customer records for repeat prescriptions."
      points={[
        "Scan or search the formulary and settle in a few taps at the till.",
        "Watch expiry and batch stock from the HQ stock reports.",
        "Keep phone, loyalty and credit notes on one customer record.",
      ]}
    />
  );
}
