import { readFileSync } from "node:fs";
import { investigateInvoice } from "../../src/evidence/model.ts";

// Keep case data local. Neither the demo store nor a model endpoint is used.
try {
  const request = JSON.parse(readFileSync(0, "utf8"));
  console.log(JSON.stringify(investigateInvoice(request), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
