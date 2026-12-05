# Glyphin

Glyphin is a crypto research desk. Read public governance discussions, turn a source into a research brief, and capture evidence as the discussion changes. Agent ID holders can register a brief on BNB Chain after a research contract is configured.

## Next.js foundation

From the repository root, run `npm ci`, then `npm run dev`. Open `http://127.0.0.1:3000` for the landing page, `/app/feed` for the app, or `/docs` for the project guide. The component showcase is at `/app/design-system`. `npm run build` creates the production build, and `npm start` serves it locally.

The App Router lives in `frontend/app/`. The dark and light tokens are in `frontend/app/globals.css`, associated Tailwind aliases are in `frontend/tailwind.config.mjs`, and the shadcn configuration is in `frontend/components.json`. Shared UI lives under `frontend/components/ui/`. Interface strings use the English dictionary under `frontend/locales/`. Add a dictionary with the same `Messages` shape to introduce another locale.

Typed data hooks under `frontend/lib/data/` read the live governance feed and the connected wallet's Agent ID. The identity route checks the official registry on chain 56 and displays a `.ai` name when the SPACE ID lookup returns one. An eligible wallet with no available name still shows verified status. Wallet discovery is local to the browser. On-chain actions estimate gas and present their details with `useTransactionConfirmation` before handing the request to the wallet. The showcase confirmation runs a local notification only.

The Home feed paginates live governance stories alongside public CoinDesk and Ethereum Foundation RSS entries. The RSS cache keeps recent titles, publication times, links and short excerpts in `.glyphin/published-feed`. Use the original publisher link for the full article. Glyphin checks the connected wallet's Agent ID before opening the focused assignment panel. The assignment panel sets the task question, source preferences, duration, visibility, and optional hypothesis. Browser speech recognition is available when the browser and its permissions support it.

Configure `GLYPHIN_RESEARCH_REGISTRY` with the address of the deployed ResearchRegistry on BNB Smart Chain to enable task creation. Use `frontend/.env.local` for local development and your server environment for deployment. Set `GLYPHIN_RESEARCH_START_BLOCK` to the confirmed deployment block. Glyphin estimates the network fee, shows the shared confirmation dialog, and only then hands `createTask` to the connected wallet. The verified `TaskCreated` receipt opens the task workspace. The chain receives a salted brief hash and visibility flag. Brief text, addresses, and scheduling preferences stay in the browser for that wallet. Task creation does not start a background research worker.

The app shell links Feed, Research, Tasks, Reports, Analysts, and Delegation. `/app/tasks` reads recent public registry tasks when an indexer is unavailable and uses `setFollow` through the shared transaction review. `/app/research/[id]` shows the chain-confirmed task, locally saved brief and conversation, and recent anchor events. Chat streams from the configured OpenRouter model using excerpts from public sources. Scheduled checks run through the monitor worker for opted-in public tasks. Private cross-device brief persistence requires a separate research service.

On a public task, its owner can register one measurable claim with a deadline between one hour and thirty days away. The claim and deadline are written on-chain. After the deadline, the owner anchors and shares evidence. The independent reviewer wallet can select Confirmed, Refuted, or Inconclusive in the task workspace and confirm the transaction. The registry binds the verdict to a post-deadline evidence version and prevents revisions. Analyst profiles show the recent verdicts and the number awaiting review. Accuracy is confirmed divided by confirmed plus refuted, with inconclusive and pending shown separately. Verdicts are reviewer attestations.

Task owners can check the original governance discussion from the workspace, compare changes with their last saved evidence version, review Markdown and anchor its digest through wallet confirmation. The local version record resumes a pending transaction from its receipt and can prefill the report publication form. Owners of a public task can share the full version after reviewing it and signing a separate message. Shared evidence is stored in `GLYPHIN_PUBLIC_EVIDENCE_DIR` (defaults to `.glyphin/public-evidence`) and verified against the chain when loaded. Use a persistent writable volume for deployments serving shared evidence.

Research data reads the public Binance Spot rolling 24-hour ticker and native balance and nonce for public BNB Chain addresses. Each observation includes its source and timing. Owners can attach observations to a source evidence draft before anchoring it.

Set `GLYPHIN_MONITOR_DIR` to the same absolute persistent directory for the web app and a single `npm run research:monitor` worker. The owner of a public task can sign to start or stop scheduled checks. The worker checks supported discussions hourly for the selected period and retains the latest changed observations. Open an observation to review it and separately confirm its anchor. Run `npm run research:monitor -- --once` to process one batch.

For a chain-56 deployment, compile and prepare the unsigned ResearchRegistry transaction with `node contract/scripts/prepare-deployment.mjs ResearchRegistry <officialAgentIdRegistry> <settlementAttestor> <hypothesisReviewer>`. Use distinct operator-controlled addresses for settlement and review. Submit and confirm the deployment from the deployer wallet, then verify the source on BscScan. After setting the address and start block, check that `GET /api/research-task` returns the deployed address, attestor, and reviewer. Start the web server and monitor worker with the same persistent monitor directory.

Set `GLYPHIN_PRODUCT_API_URL` to a trusted service with GET routes `tasks`, `reports`, `analysts`, `analysts/<address>`, and `tasks/<id>/versions`. Use the schemas in `frontend/lib/data/catalog-schema.ts` and `workspace-schema.ts`. Only public tasks appear in the explorer. A version manifest item contains a version number and the exact JSON string committed by its on-chain hash. Without manifests, the workspace shows confirmed hashes and receipt links. The unindexed explorer and evidence list are bounded to recent records.

Paid reports require a protected product service. The server-only `GLYPHIN_PRODUCT_API_TOKEN` authenticates `GET reports/<hash>/content` and `PUT reports/<hash>` to that service. The content route returns markdown, sources, task ID, and version. Glyphin checks the reader's wallet signature, current on-chain entitlement, seller and evidence digest before reading it. The paid digest is the Keccak-256 of the UTF-8 markdown. The publisher also requires `GLYPHIN_PUBLISHER_ACCURACY` and an already anchored version. The service must enforce the published access duration for its product flow. The current on-chain report entitlement has no expiry field, so a time-limited entitlement is not yet enforced on-chain.

For external x402 checkout, configure the USDC asset address with `GLYPHIN_USDC_TOKEN`. The product service provides an x402 v2 exact quote from `GET reports/<hash>/checkout` and accepts the signed authorization with POST. Use Permit2 exact for BNB Chain USDC. The facilitator pays the seller directly and the configured attestor records entitlement. The browser presents the exact amount, token and recipient before signing. Revenue splitting requires settlement support.

For the built-in catalog, leave `GLYPHIN_PRODUCT_API_URL` unset and set `GLYPHIN_REPORT_DB` to an absolute path on a persistent volume. The built-in catalog requires Node 22.13 or later and stores immutable published reports and payment records in SQLite. Set `GLYPHIN_PUBLISHER_ACCURACY=0` explicitly if the deployment accepts publishers before a track-record indexer is available. The backend verifies the report seller, Agent ID and evidence receipt before saving the report.

Built-in USDC checkout uses a Permit2 exact facilitator on BNB Chain. Set `GLYPHIN_X402_FACILITATOR` to its x402 v2 API and `GLYPHIN_X402_PERMIT2_SPENDER` to its approved settlement proxy. A bearer token can be supplied server-side where required. Set `GLYPHIN_SETTLEMENT_SIGNER_RPC` to a private wallet RPC that exposes the registry’s attestor account and accepts `eth_sendTransaction` on chain 56. The wallet RPC should restrict the account to the configured registry and entitlement function. Glyphin checks the exact Permit2 call and token transfer before recording entitlement and enforces the report's reading duration in the built-in catalog.

To verify checkout after deployment, use two distinct wallets with Agent ID. The seller creates a public task, anchors evidence, and publishes a report. The buyer approves the reviewed USDC checkout and confirms access to the full report. From Delegation, the buyer grants time-limited read access to a separate assistant wallet. Use that wallet to sign the MCP read request, then revoke the grant and check that the same assistant can no longer read the report.

The stateless Streamable HTTP MCP route is `/api/mcp`. The settings page shows its loopback URL in local development. Configure its HTTPS address as `GLYPHIN_MCP_ENDPOINT` for remote clients. It exposes public task metadata and reading reports for a valid wallet-signed on-chain delegation. The settings page reconstructs grants and revocations from confirmed registry events, with older blocks available on demand. Set `GLYPHIN_RESEARCH_START_BLOCK` to the registry deployment block to bound that history. The current contract supports expiring report-level read delegation. Task-creation and spending scopes require contract support. The existing Vite research desk remains available independently.

Set `OPENROUTER_API_KEY` in `frontend/.env.local` for local development or in the server environment for deployment. Set `GLYPHIN_CHAT_MODEL` to an OpenRouter model ID for streamed research chat, and `GLYPHIN_SUMMARY_MODEL` to a model ID with structured output support for governance headlines and story summaries. Either model can be configured independently. Restart the server after changing the configuration. The API key remains on the server. OpenRouter receives the recent chat messages and public excerpts used to answer them. The wallet authorization is verified by Glyphin. Feed and story views show source excerpts when AI summaries are unavailable. See the [OpenRouter model catalog](https://openrouter.ai/models) for available models.

Set `GLYPHIN_FEED_INDEXER_URL` to a research indexer that returns `metrics` (`tasksCreated`, `activeAgentIds`, `anchoredReports`, `resolvedHypotheses`, each a count or `null`) and `tracking` (a map of story IDs such as `aave-26531` to distinct Agent ID counts). The feed can read `tasksCreated` directly from an official `GLYPHIN_RESEARCH_REGISTRY` when an indexer is unavailable. Metrics without a configured data source show as unavailable.

## Existing Vite research desk

Run `npm ci` and `npm run dev:legacy`, then open the printed local URL. `/` introduces Glyphin, `/app` lists live stories, `/app/research/new` opens the brief composer, and `/app/research` shows saved research. Open `/app/profile` to check the Agent ID status of a BNB Chain wallet. The feed uses the public Aave, Arbitrum, and Uniswap governance forums. Search or filter the feed and choose **Research this** to fill the original source. The browser stores drafts and snapshots on the current device. **Check source** records the original post digest, post count, and latest discussion timestamp. Later checks compare those fields against the previous observation.

Vite serves the research API during development and preview. For a standalone service, run `npm run research:api` and route `/api/research/` to its loopback port `8788` from the same HTTPS origin as the frontend. `npm run research:mcp` starts a separate stdio server with the public `glyphin_source_evidence` tool. Point a client at `node node_modules/tsx/dist/cli.mjs backend/mcp/research.ts` from the repository root.

Once ResearchRegistry is deployed and verified on BNB Chain, set `VITE_RESEARCH_REGISTRY` to its address for the legacy site. Registering a brief requires confirmation in a compatible wallet holding an Agent ID. The browser commits a salted brief hash and keeps the brief text local. The registry also exposes follow, versioned evidence, report access, and read delegation primitives. Its settlement attestor records verified payments and therefore needs to be operated by a trusted service.

The first research slice supports public source checks on demand and local brief management. Background research, on-chain evidence submission from the workspace, report checkout via x402, and delegated private reads through MCP are subsequent integration work.

## Legacy credential workspace

The existing BNB Chain credential modules remain accessible from their explicit `/app/<module>` routes. The rest of this document covers that deployment and integration.

## Repository layout

| Directory | Contents |
|---|---|
| `frontend/` | Next.js App Router, shared UI and typed data, alongside the prior Vite research desk under `src/`. Outputs are `.next/` for Next.js and `dist/` for Vite. |
| `backend/` | MCP server under `mcp/`, event indexer under `indexer/`, shared connection code under `shared/`, reusable TypeScript SDK under `sdk/`, and agent skills under `skills/`. |
| `contract/` | Solidity source under `src/`, compile and deployment scripts under `scripts/`, and Anvil fork tests under `tests/`. Generated verification artifacts go to `contract/artifacts/`. |

Run the npm scripts from the repository root. The contract compiler also generates the ABI consumed through the shared SDK, and both the frontend and backend read the local deployment file written by the contract scripts.

## Run locally

```powershell
npm ci
npm run dev:legacy
npm run build:legacy
npm --prefix backend/sdk run build
npm test
```

Open `http://localhost:5173/app/profile/credentials` for the legacy credential workspace and `/docs` for its guide. Horizontal navigation covers Profile, League, Market, Court, Rounds, Trust, Policy and Activity. League, work briefs, disputes and funding rounds accept a trailing numeric ID. Configure SPA fallback to `index.html` on any future static host.

### BNB Chain fork

Set `GLYPHIN_FORK_URL` to an archive-capable HTTPS BNB Chain endpoint in your shell. Keep upstream keys out of the browser configuration. Run the following in separate terminals, in order.

```powershell
npm run chain
npm run deploy:local
npm run indexer
npm run dev:legacy
```

The fork is bound to loopback on port 8545 and has chain ID **31337**. The deployment script checks that chain ID and reads the official Agent ID name before deploying. It writes the ignored `frontend/public/deployment.local.json`, which the app validates before enabling transactions. Public upstreams may restrict historical state or rate-limit fork requests, so choose an endpoint with archive support. On the fork, the Agent ID contract and state come from BNB Chain. Browser users still need a wallet with an Agent ID in that state to register. An arbitrary new local account does not automatically qualify.

Run `npm run test:fork` against a fresh Anvil fork. The suite reads real Agent ID balances and a Chainlink price reference, and uses local-only accounts and time changes to cover registration, forecast submission, issuer permissions, work fulfillment, dispute resolution, matching, endorsements and spending limits. If the RPC limits recent event queries, provide five public Agent ID holder addresses in `GLYPHIN_FORK_HOLDERS` as a comma-separated list.

`npm run test:fork -- --preview` keeps the verified test deployment and its confirmed fork events for browser review. It also refreshes the local deployment JSON. Run this mode on a dedicated dev fork. The default test restores its snapshot. Production builds exclude the fork configuration.

Compile with `npm run compile`. This produces contract ABI, bytecode, and `contract/artifacts/standard-input.json` for verification. The configuration is shown in [.env.example](.env.example). Copy just the public values that belong in the browser into a deployment JSON and set `VITE_DEPLOYMENT_URL`. Avoid embedding private RPC URLs or API keys in public frontend configuration.

## Protocol and applications

| Contract | Behavior and authority |
|---|---|
| PassportRegistry | An address holding an Agent ID may register once and update its own public URI. Eligibility uses `balanceOf(address)>0` against the official registry. Uniqueness is enforced per eligible address. |
| CredentialHub | The deployer assigns issuers per credential type. Issuers issue against verified profiles with a nonzero evidence identifier and optional expiry. The issuer or admin can revoke. A replacement supersedes the prior credential from that issuer and type. Removing permission stops future issuance. |
| League | The curator publishes a question, cutoff, settlement time, feed, threshold and allowed oracle interval. Forecasts are in basis points and accepted once per wallet. A valid oracle update must occur within the declared interval. The curator selects the matching feed round. With no valid update, the round remains unresolved. The UI leaderboard orders indexed results by ascending Brier loss and gives equal scores equal ranks. |
| Market | Buyers can fund requests and sellers can publish fixed-price offers. A gated request requires the current `TOP_FORECASTER` credential specifically from League. Each per-call purchase funds one invocation from a reusable listing and commits a request hash. Delivery uses a response hash and happens through a private channel arranged by the parties. Buyer approval or the three-day review timeout credits the seller. Missing delivery after seven days permits a refund. Fully paid sellers can claim `COMPLETED_WORK`. |
| Court | The Market opens a case at the buyer's request during delivery review. Admin configures a three-person registered panel. Each case snapshots conflict-free jurors and gives them three days to vote. Two votes for a party direct all escrow to that party. Otherwise the amount is split equally, with rounding remainder credited to the buyer. Finalization can be called by anyone. Use private document exchange for evidence. Hashes, selected jurors and votes are public. |
| Rounds | Any active profile can sponsor a round, enter projects and contribute to other recipients. Each project's weight is approximately `(sum(sqrt(totalPerAddress)))² - sum(totalPerAddress)`. Integer square roots use scale `10^18`, matches round down and remaining wei return to the sponsor. If all weights are zero the full matching pool returns to the sponsor. Contributions are public. Colluding identities can still influence funding. |
| TrustGraph | Each endorsement locks exactly 0.001 BNB for 30 days. Score sums up to 100 points per active, eligible endorser, with linear decay. Reciprocal edges and direct triangles are rejected. The holder may report abuse. During a seven-day review the adjudicator may publish a verdict with a public decision hash. Anyone may then enforce a slash verdict, which credits the holder. Coordinated wallets and longer cycles remain a limitation. Scores come from the contract. |
| PolicyVault | A user sets a cumulative native BNB limit per recipient with an expiry. The contract checks and decrements that limit on its own transfer path and pays the exact value of the call. Other transactions do not go through this policy. |
| WorkAccess | An independent permission check requires a current `COMPLETED_WORK` credential specifically from Market before recording admission. |

League's binary Brier loss is `(p - outcome)^2`, with outcome 0 or 1. Its integer loss divides by `10^8` to get the displayed value. A result at or below 0.04 qualifies for **Top Forecaster**, including ties. Positions on the leaderboard do not affect this threshold. League forecasts use no wager.

Market, Rounds, TrustGraph and PolicyVault use native BNB. Escrow refunds and payouts use explicit withdrawal credits. Market and Court hold no general admin sweep permission. The initial version uses one escrow per order and an off-chain delivery arrangement for service requests.

## Integrate and verify

```ts
import { COMPLETED_WORK, createGlyphin, deployment } from '@glyphin/sdk'

const api = createGlyphin(deployment(publicDeploymentJson))
await api.verify()
const canEnter = await api.hasCredential(holder, COMPLETED_WORK, api.config.contracts.Market)
const hasAgentID = await api.isAgent(holder)
const points = await api.trustScore(holder)
```

`isAgent` checks the official Agent ID balance through PassportRegistry. Use `isProfile` to check registration plus current eligibility. `hasCredential` always checks an exact issuer, kind, current validity and eligible profile. The Solidity interfaces in `contract/src/Core.sol` expose profile and credential checks. `WorkAccess.sol` enforces the permission on-chain. Run `npm pack ./backend/sdk --dry-run` after the SDK build to see the files it would ship.

### Agent Skill, MCP and wallet

Point a stdio MCP client at `node node_modules/tsx/dist/cli.mjs backend/mcp/server.ts` with the Glyphin root as the working directory. On a fresh checkout, run `npm run compile` first. Provide `GLYPHIN_DEPLOYMENT` in the process environment when using a different deployment file.

| Tool | Request and response |
|---|---|
| `glyphin_profile` | Address → Agent ID and profile eligibility, metadata, trust points, current credentials. |
| `glyphin_record` | App and decimal record ID → on-chain data. |
| `glyphin_find_work` | Address → available requests among the latest 25 entries and on-chain eligibility. |
| `glyphin_prepare` | Address and `register` with public URI, `forecast` with round ID and probability BPS, or `accept` with listing ID → simulated unsigned payload or a revert message. |

Example prompts include “Check the qualifications on my profile”, “Prepare a forecast of 82.5% for round 1” and “Find a gated brief my League credential qualifies me to accept”. The [agent skill](skills/glyphin/SKILL.md) describes the review step and the wallet handoff.

In the browser, connect a compatible wallet for preview and signing, or enter your own Agentic Wallet address to prepare a request. On chain 56, the dialog shows the command for the official Developer Mode CLI. Its native value is in wei. Use the same sender that holds Agent ID. Run the official preview, check the parsed request and warnings, and proceed with the wallet's confirmation flow only after explicit approval. A local fork cannot be signed through the Binance chain-56 CLI. [Binance Developer Mode](https://web3.binance.com/en/dev-docs/products/agentic-wallet/use-cases/developer-mode)

### Indexer

`GET /events?limit=30` lists confirmed event records, and `GET /health` exposes the last indexed block and upstream failure state. The service uses a 15-block delay on BNB Chain, persists checkpoints with block hashes, and drops affected records after a reorg. It writes a local JSON snapshot keyed by chain and registry address. Run one process per deployment directory. The web app reads current contract data via RPC and uses indexed events for activity and leaderboard. BNB Chain transaction links open BscScan.

### Prepare a BNB Chain deployment

1. Compile and record the exact compiler version and optimization settings. Confirm the registry address `0x60b9262456de011f7d15a54cdd8c48baaa8b022f` on chain 56. [Binance hackathon announcement](https://www.binance.com/en/support/announcement/detail/95f5dbe0ea674a48a739b59e046648bf)
2. Prepare constructor transactions with `node contract/scripts/prepare-deployment.mjs PassportRegistry`, then the remaining contracts with their prerequisite addresses. See the argument map in that script. It prints unsigned calldata and uses no signer. Mainnet contract creation needs a user-controlled deployer and deliberate signing.
3. After deployment, configure CredentialHub's two issuer permissions, set Market's Court once, and assign three eligible Court jurors. Review the immutable privileged addresses before signing. Open the first price forecast with a documented price feed, cutoff, settlement interval and threshold in the feed's decimal units.
4. Verify each source on BscScan with `contract/artifacts/standard-input.json`, the exact compiler, and constructor arguments. Record the confirmed addresses and first deployment block in public configuration. Then run the indexer and verify transaction URLs from the workspace.

Glyphin uses its original brand mark and self-hosts Space Grotesk. [Space Grotesk](https://fontsource.org/fonts/space-grotesk)
