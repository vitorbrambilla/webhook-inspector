import { db } from "@/db";
import { webhooks } from "@/db/schema";
import { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import z from "zod";

export const captureWebhook: FastifyPluginAsyncZod = async (app) => {
  app.all(
    "/capture/*",
    {
      schema: {
        summary: "Capture a webhook",
        tags: ["External"],
        hide: true,
        response: {
          201: z.object({ id: z.uuidv7() }),
        },
      },
    },
    async (request, reply) => {
      const method = request.method;
      const pathname = new URL(request.url).pathname.replace("/capture", "");
      const ip = request.id;
      const contentType = request.headers["content-type"];
      const contentLength = request.headers["content-length"]
        ? Number(request.headers["content-length"])
        : null;

      const headers = Object.fromEntries(
        Object.entries(request.headers).map(([key, value]) => [
          key,
          Array.isArray(value) ? value.join(", ") : value || "",
        ])
      );

      let body: string | null = null;

      if (request.body) {
        body =
          typeof request.body === "string"
            ? request.body
            : JSON.stringify(request.body);
      }

      const result = await db
        .insert(webhooks)
        .values({
          method,
          pathname,
          ip,
          contentType,
          contentLength,
          headers,
          body,
        })
        .returning();

      return reply.status(201).send({ id: result[0].id });
    }
  );
};
