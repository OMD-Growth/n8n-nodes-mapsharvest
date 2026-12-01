import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class MapsHarvestApi implements ICredentialType {
	name = 'mapsHarvestApi';

	displayName = 'Maps Harvest API';

	icon: Icon = { light: 'file:../icons/mapsharvest.svg', dark: 'file:../icons/mapsharvest.dark.svg' };

	documentationUrl = 'https://www.mapsharvest.com/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Create a key in the Maps Harvest dashboard under Settings, API keys. It starts with mh_live_. Every plan, Free included, has API access; searches use your credits (1 credit = 1 lead).',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.mapsharvest.com',
			url: '/jobs',
			qs: { limit: 1 },
			method: 'GET',
		},
	};
}
