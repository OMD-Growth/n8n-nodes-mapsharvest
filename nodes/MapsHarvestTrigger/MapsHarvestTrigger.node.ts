import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { mapsHarvestRequest, shapeSearch } from '../MapsHarvest/GenericFunctions';

// Polls the account's recent searches and emits each search once, when it has
// finished with leads. The IDs already emitted are kept in the workflow's static
// data, so a search is never emitted twice.
export class MapsHarvestTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Maps Harvest Trigger',
		name: 'mapsHarvestTrigger',
		icon: { light: 'file:../../icons/mapsharvest.svg', dark: 'file:../../icons/mapsharvest.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: 'Search finished',
		description: 'Starts the workflow when a Maps Harvest lead search finishes',
		defaults: { name: 'Maps Harvest Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'mapsHarvestApi', required: true }],
		properties: [
			{
				displayName: 'Include Searches That Ended Early',
				name: 'includeStopped',
				type: 'boolean',
				default: true,
				description:
					'Whether to also trigger on searches you stopped or that ran out of credits. They keep the leads they found.',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const includeStopped = this.getNodeParameter('includeStopped', true) as boolean;
		const staticData = this.getWorkflowStaticData('node') as { seen?: string[] };
		const jobs = (await mapsHarvestRequest.call(this, 'GET', '/jobs', undefined, { limit: 50 })) as IDataObject[];
		const finished = (Array.isArray(jobs) ? jobs : []).filter(
			(j) =>
				(j.status === 'completed' || (includeStopped && j.status === 'stopped')) &&
				Number(j.rows_written ?? 0) > 0,
		);

		// Manual test run: show the latest finished search without marking anything seen.
		if (this.getMode() === 'manual') {
			return finished.length ? [[{ json: shapeSearch(finished[0]) }]] : null;
		}

		// First activation: remember what already finished, so old searches don't fire.
		if (!staticData.seen) {
			staticData.seen = finished.map((j) => String(j.job_id));
			return null;
		}

		const seen = new Set(staticData.seen);
		const fresh = finished.filter((j) => !seen.has(String(j.job_id)));
		if (!fresh.length) return null;
		staticData.seen = [...fresh.map((j) => String(j.job_id)), ...staticData.seen].slice(0, 500);
		return [fresh.map((j) => ({ json: shapeSearch(j) }))];
	}
}
