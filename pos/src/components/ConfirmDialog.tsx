import { Trash2, X } from "lucide-react";

type Props = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: Props) {
  return (
    <div className="dialog-scrim" onClick={onCancel}>
      <div
        className="pos-modal confirm-modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="pos-modal-close" onClick={onCancel} aria-label="Close">
          <X size={18} />
        </button>
        <div className="pos-modal-icon danger">
          <Trash2 size={24} strokeWidth={1.8} />
        </div>
        <h3>{title}</h3>
        <p className="pos-modal-copy">{message}</p>
        <div className="pos-modal-actions">
          <button className="continue danger" autoFocus onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button className="pos-link" type="button" onClick={onCancel}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
