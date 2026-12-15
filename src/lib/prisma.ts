import { Prisma, PrismaClient } from "@prisma/client";

const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

export function buildSafeDatabaseUrl(
  rawUrl: string | undefined
): string | undefined {
  if (!rawUrl) return rawUrl;
  // Cap pool size on PgBouncer/Supavisor URLs so long-lived or serverless processes
  // stay well below Supabase Nano pooler limits instead of defaulting to 17+.
  if (
    rawUrl.includes("pgbouncer=true") &&
    !/[?&]connection_limit=/.test(rawUrl)
  ) {
    const separator = rawUrl.includes("?") ? "&" : "?";
    return `${rawUrl}${separator}connection_limit=10`;
  }
  return rawUrl;
}

function isClosedConnectionError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P1017") {
    return true;
  }
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P1017"
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return msg.includes("Server has closed the connection");
}

function createExtendedPrismaClient() {
  const safeUrl = buildSafeDatabaseUrl(process.env.DATABASE_URL);
  const base = new PrismaClient({
    ...(safeUrl ? { datasources: { db: { url: safeUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          try {
            return await query(args);
          } catch (err) {
            if (READ_OPERATIONS.has(operation) && isClosedConnectionError(err)) {
              return query(args);
            }
            throw err;
          }
        },
      },
    },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createExtendedPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined;
};

export const prisma: ExtendedPrismaClient =
  globalForPrisma.prisma ?? createExtendedPrismaClient();

globalForPrisma.prisma = prisma;
