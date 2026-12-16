import { httpServer } from "../http-server.mjs";
import { paperTrail } from "../../server/paper-trail.mjs";

const port = Number(process.env.PORT || 4174);
httpServer(paperTrail).listen(port, "127.0.0.1", () => {
  console.log("Open Paper Trail at http://127.0.0.1:" + port);
});
