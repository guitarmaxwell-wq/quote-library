import { useState, type ReactNode } from 'react';

interface Props {
  /** The button shown at first. */
  label: string;
  /** What will happen, shown after the first click. */
  message: ReactNode;
  /** The button that actually does it. */
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/**
 * A two-step button with the confirmation shown in the page. Used instead of window.confirm(),
 * which some embedded browsers and installed web apps block silently.
 */
export function ConfirmButton({ label, message, confirmLabel, onConfirm, disabled, danger }: Props) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button className="button secondary" disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className={danger ? 'confirm danger-confirm' : 'confirm'} role="alertdialog" aria-live="polite">
      <div className="confirm-message">{message}</div>
      <div className="actions">
        <button
          className={danger ? 'button danger-button' : 'button'}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {confirmLabel}
        </button>
        <button className="button secondary" onClick={() => setAsking(false)} autoFocus>
          Cancel
        </button>
      </div>
    </div>
  );
}
