import { BadRequestError, NotFoundError } from "@/models/errors";

type RouteHandler<Context> = (request: Request, context: Context) => Promise<Response>;

function status(error: unknown): number {
  if (error instanceof NotFoundError) return 404;
  if (error instanceof BadRequestError) return 400;
  return 500;
}

export function withHandler<Context>(handler: RouteHandler<Context>): RouteHandler<Context> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      const code = status(error);
      if (code === 500) console.error("request failed", { url: request.url, error });
      const message = code === 500 ? "something went wrong on the server" : (error as Error).message;
      return Response.json({ error: message }, { status: code, headers: { "Cache-Control": "no-store" } });
    }
  };
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BadRequestError("the body must be JSON");
  }
}
