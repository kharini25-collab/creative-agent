import { createFalClient } from "@fal-ai/client";
export const fal = createFalClient(); // server only: reads FAL_KEY
export const fail = (e: unknown) => {
  console.error(e);
  return Response.json({ error: e instanceof Error ? e.message : "Request failed" }, { status: 500 });
};
