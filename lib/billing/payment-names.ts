// How Paddle's cards and ways to pay read in Frank.
const BRANDS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  american_express: "American Express",
  discover: "Discover",
  diners_club: "Diners Club",
  jcb: "JCB",
  maestro: "Maestro",
  union_pay: "UnionPay",
};
const METHODS: Record<string, string> = { paypal: "PayPal", apple_pay: "Apple Pay", google_pay: "Google Pay" };

export const paidWith = (m: { type: string; brand: string | null; last4: string | null }) =>
  m.type === "card"
    ? `${m.brand ? (BRANDS[m.brand] ?? m.brand) : "Card"} ending ${m.last4}`
    : (METHODS[m.type] ?? m.type.replace(/_/g, " "));
