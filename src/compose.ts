import type { MaybePromise } from "./common";
import { isTransformRecord, type Middleware } from "./middleware";

export type Composed<TIn, TOut, TBindings = {}> = (
	input: TIn,
	bindings: TBindings,
) => Promise<TOut>;

export type ErrorHandler<TFallback, TBindings extends {}> = (
	error: any,
	input: any,
	context: any,
	bindings: Readonly<TBindings>,
	middleware: Function,
) => undefined | MaybePromise<TFallback>;

export type Interceptor<TCtx extends {} = {}, TBindings extends {} = {}> = (
	ctx: Readonly<TCtx>,
	bindings: Readonly<TBindings>,
	middleware: Function,
) => void;

export class Compose<
	TNextIn,
	TBindings extends {},
	TCtx extends {},
	TInitialInput,
	TCurrentOut,
	TErrorRet,
> {
	private constructor(
		protected readonly middlewares: Middleware<any, TCtx, TBindings>[] = [],
		protected readonly errorHandler?: ErrorHandler<any, TBindings>,
		protected readonly interceptor?: {
			f: Interceptor<any, TBindings>;
			/**
			 * index of the middleware to start invoking after,
			 * as this function may depend on the context registered
			 * by a certain middleware
			 */
			afterIndex: number;
		},
	) {}

	public static new<T, U extends {}>() {
		return new Compose<T, U, {}, T, undefined, never>();
	}

	public with<T, U extends {}>(
		m: Middleware<TNextIn, TCtx, TBindings, U, T>,
	): Compose<
		T,
		TBindings,
		U & Omit<TCtx, keyof U>,
		TInitialInput,
		T,
		TErrorRet
	> {
		return new Compose(
			[...(this.middlewares as any), m],
			this.errorHandler,
			this.interceptor && { ...this.interceptor },
		);
	}

	public catch<T>(
		f: ErrorHandler<T, TBindings>,
	): Compose<TNextIn, TBindings, TCtx, TInitialInput, TCurrentOut, T> {
		return new Compose(
			[...this.middlewares],
			f,
			this.interceptor && { ...this.interceptor },
		);
	}

	public intercept(
		f: Interceptor<TCtx, TBindings>,
	): Compose<
		TNextIn,
		TBindings,
		TCtx,
		TInitialInput,
		TCurrentOut,
		TErrorRet
	> {
		return new Compose([...(this.middlewares as any)], this.errorHandler, {
			f,
			afterIndex: this.middlewares.length,
		});
	}

	public end(): Composed<TInitialInput, TCurrentOut | TErrorRet, TBindings> {
		if (!this.middlewares.length)
			throw new Error("Cannot compose an empty chain of middlewares");

		return async (input, bindings) => {
			let inp: any = input;
			let ctx: any = {};

			for (let i = 0; i < this.middlewares.length; ++i) {
				const m = this.middlewares[i];

				if (this.interceptor && i >= this.interceptor.afterIndex)
					this.interceptor.f(ctx, bindings, m);

				try {
					const next = await m(inp, ctx, bindings);
					if (isTransformRecord(next)) {
						inp = next.out;
						ctx = { ...ctx, ...next.ctx };
					} else {
						inp = next;
					}
				} catch (e) {
					if (this.errorHandler)
						return await this.errorHandler(
							e,
							inp,
							ctx,
							bindings,
							m,
						);

					throw e;
				}
			}

			return inp;
		};
	}
}
