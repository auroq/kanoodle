import { getContainer } from "@/container";
import { withHandler } from "../handler";

export const dynamic = "force-dynamic";

export const GET = withHandler(async () =>
  Response.json(await getContainer().listPuzzles.execute(), { headers: { "Cache-Control": "no-store" } }),
);
