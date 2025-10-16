import { z } from "zod";
import { publicProcedure, router } from "./trpc";

export const appRouter = router({
  ping: publicProcedure.query(() => ({ ok: true as const })),

  userList: publicProcedure.query(async () => {
    return [
      { id: "1", name: "Ada" },
      { id: "2", name: "Linus" },
    ];
  }),

  userById: publicProcedure.input(z.string()).query(async ({ input }) => {
    const map: Record<string, { id: string; name: string }> = {
      "1": { id: "1", name: "Ada" },
      "2": { id: "2", name: "Linus" },
    };
    return map[input] ?? null;
  }),

  userCreate: publicProcedure
    .input(z.object({ name: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const id = String(Date.now());
      return { id, name: input.name };
    }),
});

export type AppRouter = typeof appRouter;
