# n8n-nodes-mapsharvest

This is an n8n community node. It lets you use [Maps Harvest](https://www.mapsharvest.com) in your n8n workflows.

Maps Harvest turns any Google Maps search into a list of leads: pick a kind of business and a place, and get one file of those businesses with phone numbers, websites, addresses, ratings and review counts (23 fields per lead), in the US, UK, Canada, Australia, Germany and Egypt.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/reference/license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and install `n8n-nodes-mapsharvest`.

## Operations

**Maps Harvest** (resource: Search)

- **Start**: start a search for a business type in one or more states or regions (optionally only some cities), with filters for rating, review count, website and phone number. It runs in the background and returns a Search ID straight away.
- **Get**: the status and counts of a search.
- **Get Leads**: the leads of a search, one n8n item per lead.
- **Get Many**: your recent searches.
- **Stop**: stop a running search; the leads found so far are kept.

**Maps Harvest Trigger**

- Starts the workflow when one of your searches finishes with leads (completed, or stopped early with its leads kept, which you can switch off).

## Credentials

You need a Maps Harvest account (your first 50 leads are on us) and an API key:

1. Sign in at [mapsharvest.com](https://www.mapsharvest.com) and open **Settings > API keys**.
2. Create a key. It starts with `mh_live_`.
3. In n8n, create a **Maps Harvest API** credential and paste the key.

Every plan, the Free plan included, has API access. Each lead uses 1 credit, whatever fields you pick.

## Compatibility

Built with `@n8n/node-cli` and tested against n8n 1.x (n8nNodesApiVersion 1).

## Usage

A common pattern is two workflows:

1. **Start**: a Schedule Trigger (for example every Monday) followed by **Maps Harvest > Start** with your business type and states.
2. **Collect**: **Maps Harvest Trigger** followed by **Maps Harvest > Get Leads** (map the Search ID from the trigger), then Google Sheets, a CRM or email.

The account runs one search at a time; starting another while one runs returns a clear error.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Maps Harvest API documentation](https://www.mapsharvest.com/docs)
- [Maps Harvest n8n templates](https://www.mapsharvest.com/integrations/n8n)

## Version history

- 0.1.1: published from GitHub Actions with npm provenance.
- 0.1.0: first release. Start, Get, Get Leads, Get Many and Stop, plus the Search Finished trigger.
