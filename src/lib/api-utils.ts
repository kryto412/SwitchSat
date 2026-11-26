import { NextResponse } from "next/server";
import { z, type ZodSchema } from "zod";
import { auth } from "@/lib/auth";

export class ApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(code: string, message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: message,
      code,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export async function parseJsonBody<Output, Def extends z.ZodTypeDef = z.ZodTypeDef, Input = Output>(
  req: Request,
  schema: z.ZodType<Output, Def, Input>,
  maxBytes = 512_000
): Promise<Output> {
  const contentLength = req.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new ApiError(
      "PAYLOAD_TOO_LARGE",
      `Request body exceeds maximum allowed size of ${maxBytes} bytes.`,
      413
    );
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    throw new ApiError("INVALID_BODY", "Unable to read request body.", 400);
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new ApiError(
      "PAYLOAD_TOO_LARGE",
      `Request body exceeds maximum allowed size of ${maxBytes} bytes.`,
      413
    );
  }

  let json: unknown;
  try {
    json = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new ApiError("INVALID_JSON", "Malformed JSON request body.", 400);
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const fieldErrors = parsed.error.issues.map((iss) => ({
      field: iss.path.join(".") || "body",
      message: iss.message,
    }));
    throw new ApiError(
      "VALIDATION_ERROR",
      "Validation failed for request payload.",
      400,
      fieldErrors
    );
  }

  return parsed.data;
}

export function parsePagination(
  url: string,
  defaultLimit = 50,
  maxLimit = 100
) {
  const { searchParams } = new URL(url);
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawLimit = Number(searchParams.get("limit") ?? String(defaultLimit));

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(maxLimit, Math.floor(rawLimit))
      : defaultLimit;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export type ApiContext = {
  requestId: string;
  userId: string | null;
  userRole: string | null;
  userName: string | null;
};

export function withApiHandler<C = unknown>(
  route: string,
  handler: (req: Request, context: C, apiCtx: ApiContext) => Promise<Response>
) {
  return async (req: Request, context: C): Promise<Response> => {
    const requestId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const start = Date.now();
    let userId: string | null = null;
    let userRole: string | null = null;
    let userName: string | null = null;

    try {
      const session = await auth();
      userId = session?.user?.id ?? null;
      userRole = session?.user?.role ?? null;
      userName = session?.user?.name ?? null;

      const res = await handler(req, context, {
        requestId,
        userId,
        userRole,
        userName,
      });

      const durationMs = Date.now() - start;
      if (process.env.NODE_ENV !== "test") {
        console.info(
          JSON.stringify({
            level: "info",
            requestId,
            userId,
            route,
            method: req.method,
            status: res.status,
            durationMs,
          })
        );
      }
      return res;
    } catch (err) {
      const durationMs = Date.now() - start;
      if (err instanceof ApiError) {
        console.warn(
          JSON.stringify({
            level: "warn",
            requestId,
            userId,
            route,
            method: req.method,
            status: err.status,
            code: err.code,
            durationMs,
          })
        );
        return apiError(err.code, err.message, err.status, err.details);
      }

      if (err instanceof z.ZodError) {
        return apiError("VALIDATION_ERROR", "Validation failed.", 400, err.issues);
      }

      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          userId,
          route,
          method: req.method,
          status: 500,
          durationMs,
          errorName: err instanceof Error ? err.name : "UnknownError",
        })
      );
      return apiError(
        "INTERNAL_ERROR",
        "An unexpected server error occurred.",
        500
      );
    }
  };
}
