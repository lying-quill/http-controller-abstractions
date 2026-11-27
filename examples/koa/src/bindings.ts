export interface AuthContext {
	user: number;
}

export interface DummyContext {
	/**
	 * tuples of middleware name and the value of perf.now() before invocation
	 */
	timing: Array<[string, number]>;
}

// dummy service bindings
export interface ServiceBindings {
	db: null;
}
