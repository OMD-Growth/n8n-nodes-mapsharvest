import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const API_URL = 'https://api.mapsharvest.com';

type Context = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

// Plain messages for the API's documented errors (https://www.mapsharvest.com/docs#errors).
const MESSAGES: Record<number, string> = {
	401: 'Maps Harvest did not accept the API key. Check it, or create a new one under Settings, API keys.',
	402: 'Your Maps Harvest account has no credits left. Pick a bigger plan or credit amount at mapsharvest.com/pricing.',
	403: 'That search belongs to another Maps Harvest account.',
	404: 'Maps Harvest could not find that search.',
	429: 'Maps Harvest runs one search at a time per account, and one is already running. Try again when it has finished.',
	503: 'Maps Harvest searches are paused for a short while. Nothing was started or charged; try again in a few minutes.',
};

export async function mapsHarvestRequest(
	this: Context,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<unknown> {
	const options: IHttpRequestOptions = {
		method,
		url: `${API_URL}${endpoint}`,
		json: true,
	};
	if (body && Object.keys(body).length) options.body = body;
	if (qs && Object.keys(qs).length) options.qs = qs;
	try {
		return await this.helpers.httpRequestWithAuthentication.call(this, 'mapsHarvestApi', options);
	} catch (error) {
		const status = Number(
			(error as JsonObject).httpCode ??
				((error as JsonObject).response as JsonObject | undefined)?.status ??
				0,
		);
		const message = MESSAGES[status];
		throw new NodeApiError(this.getNode(), error as JsonObject, message ? { message } : {});
	}
}

export const FINISHED = ['completed', 'stopped', 'failed', 'interrupted'];

/** A search as the API's GET /jobs returns it, with readable extras. */
export function shapeSearch(job: IDataObject): IDataObject {
	const startedAt = typeof job.started_at === 'number' ? new Date(job.started_at * 1000).toISOString() : null;
	return {
		...job,
		finished: FINISHED.includes(String(job.status)),
		started_at_iso: startedAt,
	};
}

export const list = (value: unknown): string =>
	String(value ?? '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean)
		.join(',');
