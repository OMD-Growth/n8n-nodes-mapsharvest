import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { list, mapsHarvestRequest, shapeSearch } from './GenericFunctions';

// Programmatic style: "Get Leads" turns one download into one n8n item per lead,
// which declarative routing cannot express cleanly, and every operation shares
// the same error mapping.
export class MapsHarvest implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Maps Harvest',
		name: 'mapsHarvest',
		icon: { light: 'file:../../icons/mapsharvest.svg', dark: 'file:../../icons/mapsharvest.dark.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Turn any Google Maps search into a list of leads',
		defaults: { name: 'Maps Harvest' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'mapsHarvestApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [{ name: 'Search', value: 'search' }],
				default: 'search',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['search'] } },
				options: [
					{
						name: 'Get',
						value: 'get',
						description: 'Get the status and counts of a lead search',
						action: 'Get a lead search',
					},
					{
						name: 'Get Leads',
						value: 'getLeads',
						description: 'Get the leads of a finished search, one item per lead',
						action: 'Get the leads of a search',
					},
					{
						name: 'Get Many',
						value: 'getAll',
						description: 'List your recent lead searches',
						action: 'Get many lead searches',
					},
					{
						name: 'Start',
						value: 'start',
						description:
							'Start a search for a kind of business in the places you pick. It runs in the background.',
						action: 'Start a lead search',
					},
					{
						name: 'Stop',
						value: 'stop',
						description: 'Stop a running search; the leads found so far are kept',
						action: 'Stop a lead search',
					},
				],
				default: 'start',
			},

			// ---- Start ----
			{
				displayName: 'Business Type',
				name: 'query',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. dentists',
				description: 'What to search for, as you would type it into Google Maps',
				displayOptions: { show: { resource: ['search'], operation: ['start'] } },
			},
			{
				displayName: 'Country',
				name: 'country',
				type: 'options',
				options: [
					{ name: 'Australia', value: 'australia' },
					{ name: 'Canada', value: 'canada' },
					{ name: 'Egypt', value: 'egypt' },
					{ name: 'Germany', value: 'germany' },
					{ name: 'United Kingdom', value: 'uk' },
					{ name: 'United States', value: 'us' },
				],
				default: 'us',
				displayOptions: { show: { resource: ['search'], operation: ['start'] } },
			},
			{
				displayName: 'States or Regions',
				name: 'states',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. Texas,Florida',
				description:
					'Comma-separated states or regions. Every city in them is searched unless you list cities.',
				displayOptions: { show: { resource: ['search'], operation: ['start'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['search'], operation: ['start'] } },
				options: [
					{
						displayName: 'Cities',
						name: 'cities',
						type: 'string',
						default: '',
						placeholder: 'e.g. Austin,Dallas',
						description: 'Comma-separated cities to search instead of every city in the states',
					},
					{
						displayName: 'Maximum Reviews',
						name: 'max_reviews',
						type: 'number',
						default: 0,
						description: 'Only keep businesses with at most this many reviews',
					},
					{
						displayName: 'Minimum Rating',
						name: 'min_rating',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 5, numberPrecision: 1 },
						default: 0,
						description: 'Only keep businesses rated at least this',
					},
					{
						displayName: 'Minimum Reviews',
						name: 'min_reviews',
						type: 'number',
						default: 0,
						description: 'Only keep businesses with at least this many reviews',
					},
					{
						displayName: 'Most Leads per City',
						name: 'max_results_per_city',
						type: 'number',
						typeOptions: { minValue: 1 },
						default: 60,
						description: 'Counts leads after your filters. Each lead uses 1 credit.',
					},
					{
						displayName: 'Phone Number',
						name: 'phone',
						type: 'options',
						options: [
							{ name: 'Any', value: 'any' },
							{ name: 'Only With a Phone Number', value: 'with' },
							{ name: 'Only Without a Phone Number', value: 'without' },
						],
						default: 'any',
					},
					{
						displayName: 'Search Name',
						name: 'name',
						type: 'string',
						default: '',
						description: 'Label shown in your Maps Harvest history',
					},
					{
						displayName: 'Website',
						name: 'website',
						type: 'options',
						options: [
							{ name: 'Any', value: 'any' },
							{ name: 'Only With a Website', value: 'with' },
							{ name: 'Only Without a Website', value: 'without' },
						],
						default: 'any',
					},
				],
			},

			// ---- Get / Get Leads / Stop ----
			{
				displayName: 'Search Name or ID',
				name: 'jobId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getRecentSearches' },
				required: true,
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				displayOptions: { show: { resource: ['search'], operation: ['get', 'getLeads', 'stop'] } },
			},
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				description: 'Whether to return all results or only up to a given limit',
				displayOptions: { show: { resource: ['search'], operation: ['getLeads', 'getAll'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { resource: ['search'], operation: ['getLeads', 'getAll'], returnAll: [false] } },
			},
		],
	};

	methods = {
		loadOptions: {
			async getRecentSearches(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const jobs = (await mapsHarvestRequest.call(this, 'GET', '/jobs', undefined, { limit: 50 })) as IDataObject[];
				return (Array.isArray(jobs) ? jobs : []).map((j) => ({
					name: `${j.query} in ${j.states} (${j.status}, ${j.rows_written ?? 0} leads)`,
					value: String(j.job_id),
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;

				if (operation === 'start') {
					const extra = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
					const states = list(this.getNodeParameter('states', i));
					if (!states) {
						throw new NodeOperationError(this.getNode(), 'Add at least one state or region', { itemIndex: i });
					}
					const body: IDataObject = {
						query: (this.getNodeParameter('query', i) as string).trim(),
						country: this.getNodeParameter('country', i) as string,
						states,
					};
					const cities = list(extra.cities);
					if (cities) body.cities = cities;
					for (const key of ['max_results_per_city', 'min_rating', 'min_reviews', 'max_reviews']) {
						const value = Number(extra[key]);
						if (extra[key] !== undefined && value > 0) body[key] = value;
					}
					if (extra.website === 'with') body.require_website = true;
					if (extra.website === 'without') body.exclude_website = true;
					if (extra.phone === 'with') body.require_phone = true;
					if (extra.phone === 'without') body.exclude_phone = true;
					if (extra.name) body.name = String(extra.name).slice(0, 200);
					const res = (await mapsHarvestRequest.call(this, 'POST', '/scrape', body)) as IDataObject;
					returnData.push({ json: res, pairedItem: { item: i } });
					continue;
				}

				if (operation === 'getAll') {
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const limit = returnAll ? 100 : (this.getNodeParameter('limit', i) as number);
					const jobs = (await mapsHarvestRequest.call(this, 'GET', '/jobs', undefined, { limit })) as IDataObject[];
					for (const job of Array.isArray(jobs) ? jobs : []) {
						returnData.push({ json: shapeSearch(job), pairedItem: { item: i } });
					}
					continue;
				}

				const jobId = String(this.getNodeParameter('jobId', i)).trim();
				const path = `/jobs/${encodeURIComponent(jobId)}`;

				if (operation === 'get') {
					const job = (await mapsHarvestRequest.call(this, 'GET', path)) as IDataObject;
					returnData.push({ json: shapeSearch({ job_id: jobId, ...job }), pairedItem: { item: i } });
				} else if (operation === 'stop') {
					const res = (await mapsHarvestRequest.call(this, 'POST', `/scrape/${encodeURIComponent(jobId)}/stop`)) as IDataObject;
					returnData.push({ json: { job_id: jobId, ...res }, pairedItem: { item: i } });
				} else if (operation === 'getLeads') {
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const limit = this.getNodeParameter('limit', i, 50) as number;
					const leads = (await mapsHarvestRequest.call(this, 'GET', `${path}/download`, undefined, { fmt: 'json' })) as IDataObject[];
					const rows = Array.isArray(leads) ? leads : [];
					for (const lead of returnAll ? rows : rows.slice(0, limit)) {
						returnData.push({ json: lead, pairedItem: { item: i } });
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, { itemIndex: i });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				// API errors arrive as NodeApiError from mapsHarvestRequest (with a plain
				// message); keep that message and add the item index. Anything else is a
				// configuration problem.
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, {
						itemIndex: i,
						message: error.message,
						httpCode: error.httpCode ?? undefined,
					});
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
