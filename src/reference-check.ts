export const countries = ["DE", "AT"] as const;
export const references = ["missing", "blank", "present"] as const;
type Country = (typeof countries)[number];

export type InvoiceFields = {
  seller: Country;
  buyer: Country;
  reference: (typeof references)[number];
  order: boolean;
};

// A deliberately small test domain. R003 checks whether the element exists.
// DE-R-015 also tests its normalized content, but only on the domestic route.
export function checkReferences(fields: InvoiceFields) {
  const { seller, buyer, reference, order } = fields;
  const base = order || reference !== "missing";
  const domestic =
    seller === "DE" && buyer === "DE" ? reference === "present" : null;
  return { ...fields, base, domestic, passes: base && domestic !== false };
}

export const referenceCases = countries.flatMap((seller) =>
  countries.flatMap((buyer) =>
    references.flatMap((reference) =>
      [false, true].map((order) =>
        checkReferences({ seller, buyer, reference, order }),
      ),
    ),
  ),
);

export const originalInvoice = checkReferences({
  seller: "DE",
  buyer: "DE",
  reference: "missing",
  order: true,
});

export function resultKeys(result: ReturnType<typeof checkReferences>) {
  const { base, domestic, order, reference } = result;
  let baseReason = "noReference";
  if (order) baseReason = "orderFound";
  else if (reference === "blank") baseReason = "emptyElement";
  else if (reference === "present") baseReason = "referenceFound";
  return {
    verdict: result.passes ? "accepted" : "flagged",
    general: base ? "pass" : "fail",
    local: domestic === null ? "outside" : domestic ? "pass" : "fail",
    baseReason,
    localReason: domestic === null ? "otherRoute" : reference,
  } as const;
}
