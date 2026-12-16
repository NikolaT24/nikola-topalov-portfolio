import { all, get } from "../dom.ts";
import {
  originalInvoice,
  referenceCases,
  resultKeys,
} from "../reference-check.ts";

const section = get("#reference-check");
const options = all<HTMLInputElement>('input[type="radio"]', section);
const reset = get<HTMLButtonElement>("[data-ref-reset]", section);
const readings = all<HTMLElement>("[data-ref-text]", section);

// Choose from the exact cases covered by the XML replay in reference_check.py.
function update() {
  const values = new Map(
    options
      .filter((option) => option.checked)
      .map((option) => [option.name, option.value]),
  );
  const invoice = referenceCases.find(
    (row) =>
      row.seller === values.get("seller") &&
      row.buyer === values.get("buyer") &&
      row.reference === values.get("reference") &&
      String(row.order) === values.get("order"),
  );
  if (!invoice) return;
  const keys = resultKeys(invoice);
  for (const text of readings) {
    const field = text.dataset.refText as keyof typeof keys;
    text.hidden = keys[field] !== text.dataset.refValue;
  }
}

function loadInvoice(invoice: typeof originalInvoice) {
  for (const input of options) {
    const field = input.name as "seller" | "buyer" | "reference" | "order";
    input.checked = String(invoice[field]) === input.value;
  }
  update();
}

for (const input of options) {
  input.disabled = false;
  input.addEventListener("change", update);
}
reset.hidden = false;
reset.addEventListener("click", () => loadInvoice(originalInvoice));
for (const button of all<HTMLButtonElement>("[data-ref-example]", section)) {
  button.hidden = false;
  button.addEventListener("click", () => {
    loadInvoice(referenceCases[Number(button.dataset.refExample)]);
    get<HTMLInputElement>('input[name="reference"]:checked', section).focus({
      preventScroll: true,
    });
    get("#ref-invoice", section).scrollIntoView({ block: "start" });
  });
}
update();
