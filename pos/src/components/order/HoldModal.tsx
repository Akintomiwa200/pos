import { useState } from "react";
import { Bookmark, X } from "lucide-react";
import { formatMoney } from "../../lib/types";

type Props = {
  itemCount: number;
  totalMinor: number;
  currency: string;
  parkName: string;
  expiryMinutes: number;
  onHold: (name: string, note: string) => void;
  onCancel: () => void;
};

export function HoldModal({
  itemCount,
  totalMinor,
  currency,
  parkName,
  expiryMinutes,
  onHold,
  onCancel,
}: Props) {
  const [note, setNote] = useState("");

  return (
    <div className="dialog-scrim" onClick={onCancel}>
      <div className="pos-modal" onClick={(event) => event.stopPropagation()}>
        <button className="pos-modal-close" onClick={onCancel} aria-label="Close">
          <X size={18} />
        </button>
        <div className="pos-modal-icon">
          <Bookmark size={24} strokeWidth={1.8} />
        </div>
        <h3>Park this order</h3>
        <p className="pos-modal-copy">
          {itemCount} item{itemCount === 1 ? "" : "s"} ·{" "}
          {formatMoney(totalMinor, currency)}. You can recall it from Saved on any
          till
          {expiryMinutes > 0
            ? ` for the next ${expiryMinutes} minutes`
            : ""}.
        </p>

        <label className="pos-field">
          <span>Park number</span>
          <input type="text" value={parkName} readOnly />
        </label>
        <label className="pos-field">
          <span>Note for the cashier (optional)</span>
          <textarea
            rows={2}
            autoFocus
            value={note}
            placeholder="e.g. Customer stepped out to get cash"
            onChange={(event) => setNote(event.target.value)}
          />
        </label>

        <div className="pos-modal-actions">
          <button
            className="continue"
            onClick={() => onHold(parkName, note)}
          >
            Park order
          </button>
          <button className="pos-link" type="button" onClick={onCancel}>
            Keep editing
          </button>
        </div>
      </div>
    </div>
  );
}
