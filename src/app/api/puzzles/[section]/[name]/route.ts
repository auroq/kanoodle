import { getContainer } from "@/container";
import { readJson, withHandler } from "../../../handler";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ section: string; name: string }>;
}

export const PUT = withHandler<Context>(async (request, { params }) => {
  const { section, name } = await params;
  const puzzle = await getContainer().updatePuzzle.execute(section, name, await readJson(request));
  return Response.json(puzzle, { headers: { "Cache-Control": "no-store" } });
});
