// Exercises the built nodes (dist/) with a mocked n8n context and mocked API
// answers. Run: npm run build && node test/run-local.js
const assert = require('assert');
const { NodeApiError } = require('n8n-workflow');
const { MapsHarvest } = require('../dist/nodes/MapsHarvest/MapsHarvest.node.js');
const { MapsHarvestTrigger } = require('../dist/nodes/MapsHarvestTrigger/MapsHarvestTrigger.node.js');

const JOBS = [
	{ job_id: 'job1', status: 'completed', query: 'dentists', states: 'Texas', rows_written: 40, started_at: 1796000000 },
	{ job_id: 'job2', status: 'stopped', query: 'plumbers', states: 'Ohio', rows_written: 12, started_at: 1795990000 },
	{ job_id: 'job3', status: 'running', query: 'roofers', states: 'Utah', rows_written: 0, started_at: 1796001000 },
];

function context({ params, answer, items = [{ json: {} }], continueOnFail = false, mode = 'trigger', staticData = {} }) {
	const calls = [];
	return {
		calls,
		getInputData: () => items,
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Maps Harvest', type: 'mapsHarvest', typeVersion: 1, parameters: {} }),
		continueOnFail: () => continueOnFail,
		getMode: () => mode,
		getWorkflowStaticData: () => staticData,
		helpers: {
			httpRequestWithAuthentication: async function (cred, options) {
				assert.strictEqual(cred, 'mapsHarvestApi');
				calls.push(options);
				return answer(options);
			},
		},
	};
}

const node = new MapsHarvest();
const trigger = new MapsHarvestTrigger();

(async () => {
	// Start: body built from the fields, filters mapped, zero values left out.
	let ctx = context({
		params: {
			operation: 'start', query: ' dentists ', country: 'us', states: 'Texas, Ohio ,',
			additionalFields: { cities: 'Austin', min_rating: 4.5, min_reviews: 0, website: 'without', phone: 'with', name: 'n8n test' },
		},
		answer: () => ({ job_id: 'job9', status: 'queued' }),
	});
	let out = await node.execute.call(ctx);
	assert.deepStrictEqual(ctx.calls[0].body, {
		query: 'dentists', country: 'us', states: 'Texas,Ohio', cities: 'Austin', min_rating: 4.5,
		exclude_website: true, require_phone: true, name: 'n8n test',
	});
	assert.strictEqual(ctx.calls[0].url, 'https://api.mapsharvest.com/scrape');
	assert.strictEqual(out[0][0].json.job_id, 'job9');

	// Get Many: one item per search, limit sent.
	ctx = context({ params: { operation: 'getAll', returnAll: false, limit: 2 }, answer: () => JOBS.slice(0, 2) });
	out = await node.execute.call(ctx);
	assert.deepStrictEqual(ctx.calls[0].qs, { limit: 2 });
	assert.strictEqual(out[0].length, 2);
	assert.strictEqual(out[0][0].json.finished, true);

	// Get Leads: one item per lead, limit applied.
	ctx = context({
		params: { operation: 'getLeads', jobId: 'job1', returnAll: false, limit: 1 },
		answer: () => [{ name: 'Example Dental', phone: '(512) 555-0100' }, { name: 'Sample Smiles' }],
	});
	out = await node.execute.call(ctx);
	assert.strictEqual(ctx.calls[0].url, 'https://api.mapsharvest.com/jobs/job1/download');
	assert.deepStrictEqual(ctx.calls[0].qs, { fmt: 'json' });
	assert.strictEqual(out[0].length, 1);
	assert.strictEqual(out[0][0].json.name, 'Example Dental');

	// Stop.
	ctx = context({ params: { operation: 'stop', jobId: 'job3' }, answer: () => ({ status: 'stopping' }) });
	out = await node.execute.call(ctx);
	assert.strictEqual(ctx.calls[0].method, 'POST');
	assert.strictEqual(ctx.calls[0].url, 'https://api.mapsharvest.com/scrape/job3/stop');

	// An API error becomes a plain message.
	ctx = context({
		params: { operation: 'get', jobId: 'nope' },
		answer: () => { const e = new Error('Request failed with status code 402'); e.httpCode = '402'; throw e; },
	});
	await assert.rejects(node.execute.call(ctx), (err) => err instanceof NodeApiError && /no credits left/.test(err.message));

	// Continue on fail keeps going with an error item.
	ctx = context({ params: { operation: 'get', jobId: 'nope' }, continueOnFail: true, answer: () => { const e = new Error('x'); e.httpCode = '404'; throw e; } });
	out = await node.execute.call(ctx);
	assert.match(out[0][0].json.error, /could not find that search/);

	// Dropdown of recent searches.
	ctx = context({ params: {}, answer: () => JOBS });
	const opts = await node.methods.loadOptions.getRecentSearches.call(ctx);
	assert.deepStrictEqual(opts[0], { name: 'dentists in Texas (completed, 40 leads)', value: 'job1' });

	// Trigger: first poll remembers, later polls emit only new finished searches.
	const staticData = {};
	let jobs = JOBS.slice();
	ctx = context({ params: { includeStopped: true }, answer: () => jobs, staticData });
	assert.strictEqual(await trigger.poll.call(ctx), null);
	assert.deepStrictEqual(staticData.seen, ['job1', 'job2']);
	jobs = [{ job_id: 'job4', status: 'completed', query: 'gyms', states: 'Utah', rows_written: 7 }, ...JOBS];
	let fired = await trigger.poll.call(ctx);
	assert.deepStrictEqual(fired[0].map((x) => x.json.job_id), ['job4']);
	assert.strictEqual(await trigger.poll.call(ctx), null);

	// Trigger without stopped searches; manual test shows the latest without marking.
	ctx = context({ params: { includeStopped: false }, answer: () => JOBS, mode: 'manual', staticData: {} });
	fired = await trigger.poll.call(ctx);
	assert.strictEqual(fired[0][0].json.job_id, 'job1');

	console.log('All node checks passed');
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
