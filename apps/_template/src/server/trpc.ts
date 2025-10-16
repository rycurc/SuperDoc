import { initTRPC } from "@trpc/server";

// If you add a transformer like superjson, set it both here and on the client link
const t = initTRPC.create();

export const router = t.router;
export const publicProcedure = t.procedure;

export type TrpcContext = Record<string, never>;

export async function createContext(): Promise<TrpcContext> {
  return {} as const;
}
