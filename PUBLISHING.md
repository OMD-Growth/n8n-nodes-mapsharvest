# Publishing n8n-nodes-mapsharvest (owner's steps)

Built 2 December 2026 (reach plan item 8). Lint (`npm run lint`), build (`npm run build`) and the mocked node checks (`node test/run-local.js`) all pass. Not yet run inside a real n8n against the live API with a real key: do that in step 4.

Since 1 May 2026 n8n only accepts community nodes published to npm **from GitHub Actions with provenance**, which `.github/workflows/publish.yml` does.

1. **GitHub:** create the repository `OMD-Growth/n8n-nodes-mapsharvest` (public, so n8n can review the code), then from this folder: `git init`, commit, add the remote and push `main`. (Or tell Claude to do this part with the GitHub CLI.)
2. **npm:** create an npm account (a @mapsharvest.com email), then either:
   - Trusted publishing (recommended, no secret): on npmjs.com add a Trusted Publisher for GitHub Actions, repository `OMD-Growth/n8n-nodes-mapsharvest`, workflow `publish.yml`. npm needs the package to exist first for this, so the very first release may need option B once.
   - Or a granular automation token saved as the GitHub secret `NPM_TOKEN`.
3. **Release:** `npm run release` here (it lints, builds, bumps the version, tags and pushes); the tag starts the Publish workflow, which publishes to npm with provenance.
4. **Try it:** in your own n8n, Settings > Community nodes > install `n8n-nodes-mapsharvest`, add your API key, run Start with a small search (5 leads in one city), then the trigger and Get Leads.
5. **Verification for n8n Cloud:** submit the package in the n8n Creator Portal (https://creators.n8n.io). n8n reviews it; once verified it shows up in the nodes panel of every n8n instance without a manual install.

When it is live, tell Claude: the /integrations/n8n page and the existing templates then point to the node.

Removed from the starter: its example nodes and credentials, and its CLA-check workflow (that is for contributions to n8n's own repository).
