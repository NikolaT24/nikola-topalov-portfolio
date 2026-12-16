import "../app.ts";
import { get } from "../dom.ts";
const project = get<HTMLElement>("[data-project]").dataset.project!;
if (project === "procurement-workbench") {
  const [{ mountApiClient }, { mountRetryStudy }] = await Promise.all([
    import("../api-client.ts"),
    import("../retry-study.ts"),
  ]);
  mountApiClient();
  mountRetryStudy();
} else {
  const { mountDemo } = await import("../demos.ts");
  mountDemo(project);
}
