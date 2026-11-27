import type { StandardSchemaV1 } from "@standard-schema/spec";
import {
	createTransformRecord,
	type Middleware,
	MiddlewareError,
} from "http-controller-abstractions";
import type Koa from "koa";

export class ValidationError extends MiddlewareError {
	constructor(issues: string[], schema: StandardSchemaV1) {
		super(422, issues.join("; "), schema);
		this.name = "ValidationError";
	}
}

export function createBodyMiddleware<
	TIn,
	TOut,
	TBindings extends {},
	TCtxIn extends {},
>(
	schema: StandardSchemaV1<TIn, TOut>,
): Middleware<Koa.Context, TCtxIn, TBindings, {}, TOut> {
	return async function bodyMiddleware(input) {
		const validated = await schema["~standard"].validate(
			["POST", "PUT", "PATCH"].includes(input.method)
				? (input.request.body ?? {})
				: input.request.query,
		);

		if ("issues" in validated && validated.issues) {
			throw new ValidationError(
				validated.issues.map((i) => i.message),
				schema,
			);
		}

		return createTransformRecord(validated.value, {});
	};
}
