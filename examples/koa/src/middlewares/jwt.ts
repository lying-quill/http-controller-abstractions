import {
	createTransformRecord,
	type Middleware,
	MiddlewareError,
} from "http-controller-abstractions";
import type Koa from "koa";
import type { AuthContext, DummyContext, ServiceBindings } from "~/bindings";

export class AuthRequiredError extends MiddlewareError {
	constructor(message?: string) {
		super(403, message ?? "Auth required");
		this.name = "AuthRequiredError";
	}
}

export const jwtMiddleware: Middleware<
	Koa.Context,
	// this middleware depends on dummyMiddleware for some reason
	DummyContext,
	ServiceBindings,
	AuthContext
> = (i) => {
	if (Math.random() < 0.4) {
		throw new AuthRequiredError();
	}

	return createTransformRecord(i, {
		// some random user id
		user: Math.trunc(Math.random() * 1000),
	});
};
