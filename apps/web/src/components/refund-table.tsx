/** One refund table for both /terms and /refunds, so they can't disagree. */
export const REFUND_RULES = [
  { situation: "You ask before our team starts reviewing your case", refund: "Full refund" },
  { situation: "We cancel your case, or can't deliver the service", refund: "Full refund" },
  { situation: "You were charged twice or the wrong amount", refund: "Full refund of the extra charge" },
  { situation: "You ask after our review has started", refund: "No refund" },
  { situation: "The Government refuses or delays your eTA", refund: "No refund: our service was delivered" },
] as const;

export function RefundTable() {
  return (
    <table>
      <thead>
        <tr><th>Situation</th><th>Refund</th></tr>
      </thead>
      <tbody>
        {REFUND_RULES.map((r) => (
          <tr key={r.situation}><td>{r.situation}</td><td>{r.refund}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
