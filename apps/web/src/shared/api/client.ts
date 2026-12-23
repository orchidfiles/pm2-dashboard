interface ApiErrorBody {
	message?: string;
	error?: string;
	errors?: string[];
}

/**
 * API routes are absolute (`/api/...`) in shared constants. They are resolved against `document.baseURI`
 * so the dashboard works behind a reverse proxy under a sub-path (the server rewrites `<base href>`).
 */
export class ApiClient {
	static async get<T>(url: string): Promise<T> {
		const res = await fetch(this.resolveUrl(url));

		if (!res.ok) {
			throw await ApiClient.buildError(res);
		}

		const data = await res.json();

		return data as T;
	}

	static async getOrNull<T>(url: string): Promise<T | null> {
		const res = await fetch(this.resolveUrl(url));

		if (res.status === 401) {
			return null;
		}

		if (!res.ok) {
			throw await ApiClient.buildError(res);
		}

		const data = await res.json();

		return data as T;
	}

	static async post<T>(url: string, body?: unknown): Promise<T> {
		const res = await fetch(this.resolveUrl(url), {
			method: 'POST',
			headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
			body: body !== undefined ? JSON.stringify(body) : undefined
		});

		if (!res.ok) {
			throw await ApiClient.buildError(res);
		}

		const data = await res.json();

		return data as T;
	}

	private static resolveUrl(url: string): string {
		const relativeUrl = url.replace(/^\/+/, '');

		return new URL(relativeUrl, document.baseURI).toString();
	}

	private static async buildError(res: Response): Promise<Error> {
		const json = await res.json().catch(() => ({}));
		const body = json as ApiErrorBody;
		const message = body.errors?.[0] ?? body.message ?? body.error ?? `HTTP ${res.status}`;

		return new Error(message);
	}
}
