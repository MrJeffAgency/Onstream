import "../../src/server/env";

import type { VercelRequest, VercelResponse } from "../../src/server/vercel-types";
import { getSources } from "../../src/server/store";

export default async function handler(
  _req: VercelRequest,
  res: VercelResponse
) {
  res.json({ sources: await getSources() });
}
