// The approved wording from DRD 5.1
export function EscrowNote() {
  return (
    <p className="rounded-lg bg-surface-alt p-3 text-sm text-primary-dark">
      Your payment is held in <strong>secure escrow</strong> and only released to vendors after delivery is verified.
    </p>
  );
}

export function VettedVendorsNote() {
  return (
    <p className="rounded-lg bg-surface-alt p-3 text-sm text-primary-dark">
      All equipment sourced through <strong>vetted vendors</strong> with manufacturer warranty where available.
    </p>
  );
}
