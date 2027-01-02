// The approved wording from DRD 5.1
export function EscrowNote() {
  return (
    <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">
      Your payment is held in <strong>secure escrow</strong> and only released to vendors after delivery is verified.
    </p>
  );
}

export function VettedVendorsNote() {
  return (
    <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">
      All equipment sourced through <strong>vetted vendors</strong> with manufacturer warranty where available.
    </p>
  );
}
