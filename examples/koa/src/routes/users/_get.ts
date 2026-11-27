import Router from "@koa/router";
import {
	Compose,
	MiddlewareError,
	Response,
	response,
} from "http-controller-abstractions";
import type Koa from "koa";
import type { ServiceBindings } from "~/bindings";
import listUsers, {
	inputSchema as listUsersInputSchema,
} from "~/controllers/list-users";
import { createBodyMiddleware } from "~/lib/create-body-middleware";
import { fromComposed } from "~/lib/from-composed";
import { loadServices } from "~/lib/load-services";
import { dummyMiddleware } from "~/middlewares/dummy";
import { jwtMiddleware } from "~/middlewares/jwt";

const router = new Router();

router.get(
	"/",
	fromComposed(
		Compose.new<Koa.Context, ServiceBindings>()
			.with(dummyMiddleware)
			// records the time before invoking each middleware
			.intercept((ctx, _bindings, middleware) => {
				ctx.timing.push([middleware.name, performance.now()]);
			})
			// the order matters here because "jwtMiddleware" depends on
			// the "dummyMiddleware" context
			.with(jwtMiddleware)
			.with(createBodyMiddleware(listUsersInputSchema))
			.with(listUsers)
			.with((input, ctx, _bindings) => {
				const timeDiffTuples = ctx.timing
					.slice(0, -1)
					.map((t, i) => [
						t[0],
						`${(ctx.timing[i + 1][1] - t[1]).toPrecision(5)}ms`,
					]);

				return response(input.status, input.body, {
					...input.options,
					headers: {
						"X-Times": JSON.stringify(timeDiffTuples),
					},
				});
			})
			.catch(async (e, _input, ctx, bindings, middleware) => {
				console.debug(
					(e as Error).message,
					// input,
					ctx,
					bindings,
					middleware,
				);

				if (e instanceof MiddlewareError)
					return new Response(
						e.status,
						{ error: e.name, message: e.message },
						{},
					);

				// could log the error here
				await new Promise((r) => setTimeout(r, 100));

				return new Response(
					500,
					{
						error: "UncaughtError",
						message: "Internal server error",
					},
					{},
				);
			})
			.end(),
		// allows lazy-loading the service bindings.
		loadServices,
	),
);

export default router;
