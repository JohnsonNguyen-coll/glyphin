# Glyphin

Glyphin is a crypto research desk. Read public governance discussions, turn a source into a research brief, and capture evidence as the discussion changes. Activate a research identity to register briefs on Arc Testnet.

## Next.js foundation

From the repository root, run `npm ci`, then `npm run dev`. Open `http://127.0.0.1:3000` for the landing page, `/app/feed` for the app, or `/docs` for the project guide. The component showcase is at `/app/design-system`. `npm run build` creates the production build, and `npm start` serves it locally.

The App Router lives in `frontend/app/`. The dark and light tokens are in `frontend/app/globals.css`, associated Tailwind aliases are in `frontend/tailwind.config.mjs`, and the shadcn configuration is in `frontend/components.json`. Shared UI lives under `frontend/components/ui/`. Interface strings use the English dictionary under `frontend/locales/`. Add a dictionary with the same `Messages` shape to introduce another locale.

Typed data hooks under `frontend/lib/data/` read the live governance feed and the connected wallet’s Glyphin research identity. The identity route checks the configured ArcResearchIdentity contract on chain 5042002. Wallet discovery is local to the browser. On-chain actions estimate gas and present their details with `useTransactionConfirmation` before handing the request to the wallet. The showcase confirmation runs a local notification only.

The Home feed paginates live governance stories alongside public CoinDesk and Ethereum Foundation RSS entries. The RSS cache keeps recent titles, publication times, links and short excerpts in `.glyphin/published-feed`. Use the original publisher link for the full article. Glyphin checks the connected wallet’s research identity before opening the focused assignment panel. The assignment panel sets the task question, source preferences and visibility. Browser speech recognition is available when the browser and its permissions support it.

Glyphin defaults to its deployed Arc Testnet registry and identity contracts. To use a different Arc deployment, override `GLYPHIN_ARC_RESEARCH_REGISTRY`, `GLYPHIN_ARC_IDENTITY` and `GLYPHIN_ARC_RESEARCH_START_BLOCK` together in `frontend/.env.local` or your server environment. Glyphin estimates the network fee, shows the shared confirmation dialog, and hands `createTask` to the connected wallet after confirmation. The verified `TaskCreated` receipt opens the workspace and submits the brief's question to the agent. The wallet may ask for a chat authorization signature. The chain receives a salted brief hash and visibility flag. Brief text and source preferences stay in the browser for that wallet.

The app shell links Feed, Research, Tasks, Reports, Analysts, and Delegation. `/app/tasks` reads recent public registry tasks when an indexer is unavailable and uses `setFollow` through the shared transaction review. `/app/research/[id]` shows the chain-confirmed task, locally saved brief and conversation, and recent anchor events. Chat streams from the configured OpenRouter model using excerpts from public sources. Private cross-device brief persistence requires a separate research service.

Open the RainbowKit wallet picker, connect an EVM wallet to Arc Testnet, and choose **Activate identity** to create the wallet’s Glyphin research identity. The confirmation uses testnet USDC for gas. Public Feed and report previews remain available to guests. The picker uses installed browser wallets through EIP-1193 and EIP-6963 discovery.

Analyst profiles surface published reports and public research tasks associated with the author’s wallet.

Task owners can check the original governance discussion from the workspace, compare changes with their last saved evidence version, review Markdown and anchor its digest through wallet confirmation. The local version record resumes a pending transaction from its receipt and can prefill the report publication form. Owners of a public task can share the full version after reviewing it and signing a separate message. Shared evidence is stored in `GLYPHIN_PUBLIC_EVIDENCE_DIR` (defaults to `.glyphin/public-evidence`) and verified against the chain when loaded. Use a persistent writable volume for deployments serving shared evidence.

Research data reads the public Binance Spot rolling 24-hour ticker and native USDC balance and nonce for public Arc Testnet addresses. Each observation includes its source and timing. Owners can attach observations to a source evidence draft before anchoring it.

### Deploy ResearchRegistry with Foundry

Run `npm ci` from the repository root to install the pinned Forge CLI. In the root `.env`, set `GLYPHIN_ARC_DEPLOYER_PRIVATE_KEY`. The deployer wallet needs testnet USDC for gas. The signing key is read locally from `.env`, which Git ignores. The app uses settings from `frontend/.env.local`. Set `GLYPHIN_ARC_DEPLOY_RPC` in the root `.env` if you use a different HTTPS Arc Testnet RPC.

```powershell
npm run test:contracts
npm run deploy:preview
```

Check the deployer address and gas estimate in the preview. `npm run deploy:arc` sends the deployment transaction. Foundry deploys ArcResearchIdentity and ResearchRegistry on chain 5042002. Copy `GLYPHIN_ARC_IDENTITY`, `GLYPHIN_ARC_RESEARCH_REGISTRY` and `GLYPHIN_ARC_RESEARCH_START_BLOCK` from the confirmed output to `frontend/.env.local` or your server environment, then restart the web app. `GET /api/research-task` returns the registry address. Verify the Solidity source on Arc Explorer. Fund testnet wallets from the [Circle Faucet](https://faucet.circle.com/).

Set `GLYPHIN_ARC_PRODUCT_API_URL` to a trusted service with GET routes `tasks`, `reports`, `analysts`, `analysts/<address>`, and `tasks/<id>/versions`. Use the schemas in `frontend/lib/data/catalog-schema.ts` and `workspace-schema.ts`. Only public tasks appear in the explorer. A version manifest item contains a version number and the exact JSON string committed by its on-chain hash. Without manifests, the workspace shows confirmed hashes and receipt links. The unindexed explorer and evidence list are bounded to recent records.

### Configure Supabase for reports

Create a Supabase project and run [the report-store migration](supabase/migrations/20261206000000_report_store.sql) in its SQL Editor. Add `SUPABASE_URL` and the server-only `SUPABASE_SECRET_KEY` to `frontend/.env.local` or the server's environment. Use the project URL and an `sb_secret_` key. The migration enables row-level security and grants the report tables and payment reservation function to the server role. Leave `GLYPHIN_ARC_PRODUCT_API_URL` unset to store published reports with payment records and time-limited reading windows in Supabase Postgres. The publisher must have an active research identity and own an evidence version already anchored on-chain.

If a product service hosts the catalog, `GLYPHIN_PRODUCT_API_TOKEN` protects `GET reports/<hash>/content` and `PUT reports/<hash>` on that service. The content response includes Markdown, sources, task ID, and version. Paid listings include `checkout: true` and immutable `accessDays`. Glyphin handles checkout and authorization for both catalogs. The external content service returns report content to the authenticated Glyphin backend after Glyphin has checked the purchase.

USDC checkout uses x402 v2 exact with Permit2 on Arc Testnet. Set the server-only `GLYPHIN_ARC_X402_RELAYER_PRIVATE_KEY` to enable the in-process facilitator with a dedicated, funded Arc Testnet wallet on a single app instance. The relayer pays network fees and the proxy sends the purchase amount to the author. Alternatively, configure an HTTPS facilitator that supports Permit2 exact on `eip155:5042002` with `GLYPHIN_ARC_X402_FACILITATOR`. Set `GLYPHIN_ARC_X402_PERMIT2_SPENDER` only if it uses a different proxy, and set `GLYPHIN_ARC_X402_FACILITATOR_TOKEN` if required. The facilitator settles USDC to the author. Glyphin binds the signed nonce to the registry and report, checks the confirmed Permit2 call and token transfer, and records the buyer's reading window in Supabase. Web and MCP both check current research identity, the seller and evidence digest, and the buyer's reading window. MCP also requires an active on-chain delegation from the reader to the assistant wallet.

To verify checkout after deployment, use two distinct wallets with active research identities. The seller creates a public task, anchors evidence, and publishes a report. The buyer approves the reviewed USDC checkout and confirms access to the full report. From Delegation, the buyer grants time-limited read access to a separate assistant wallet. Use that wallet to sign the MCP read request, then revoke the grant and check that the same assistant can no longer read the report.

The stateless Streamable HTTP MCP route is `/api/mcp`. The settings page shows its loopback URL in local development. Configure its HTTPS address as `GLYPHIN_MCP_ENDPOINT` for remote clients. It exposes public task metadata and reading reports for a valid wallet-signed on-chain delegation. The settings page reconstructs grants and revocations from confirmed registry events, with older blocks available on demand. Set `GLYPHIN_ARC_RESEARCH_START_BLOCK` to the registry deployment block to bound that history. The current contract supports expiring report-level read delegation. Task-creation and spending scopes require contract support. The existing Vite research desk remains available independently.

For Claude research chat, set the server-only `ANTHROPIC_API_KEY`. Chat uses the Anthropic Messages API directly and defaults to `claude-haiku-4-5-20251001`. Set `GLYPHIN_ANTHROPIC_CHAT_MODEL` to choose a different Anthropic model. If the Anthropic key is absent, chat can use OpenRouter.

Set `OPENROUTER_API_KEY` in `frontend/.env.local` for local development or in the server environment for deployment. Set `GLYPHIN_CHAT_MODEL` to an OpenRouter model ID for streamed research chat, and `GLYPHIN_SUMMARY_MODEL` to a model ID with structured output support for governance headlines and story summaries. Either model can be configured independently. Restart the server after changing the configuration. The API key remains on the server. The configured chat provider receives recent chat messages and public source excerpts. The wallet authorization is verified by Glyphin. Feed and story views show source excerpts when AI summaries are unavailable. See the [OpenRouter model catalog](https://openrouter.ai/models) for available models.

Research chat can find Aave Governance V3 proposals by title or ID. It reads Ethereum Governance Core and checks the target payloads on their respective chains. Transaction links are verified against matching execution logs using hashes from the [Aave DAO cache](https://github.com/aave-dao/aave-governance-cache). A single research turn checks up to eight payloads and reports any it cannot verify. Optional server-side `GLYPHIN_RESEARCH_RPC_<chainId>` values override the public RPC defaults.

The Research feed has Quantum and Technology filters and a publisher selector. The default Across sources sort alternates recent material from different publishers. The publisher catalog lives in [the feed adapters](backend/research/published-feed.ts). Research chat supplements source excerpts with OpenAlex abstracts and bibliographic metadata for scholarly questions. Set a server-side `GLYPHIN_OPENALEX_API_KEY` to give production its own API allowance. Without a key, paper searches use the shared public IP quota.

The Feed toolbar and source-link hover adapt the [glass panel by SteveBloX](https://uiverse.io/SteveBloX/dangerous-warthog-85) and the [hover button by satyamchaudharydev](https://uiverse.io/satyamchaudharydev/rude-wolverine-24) from Uiverse.
The homepage and Feed header adapt the flow from [React Bits Waves](https://reactbits.dev/backgrounds/waves) by David Haz under the [MIT + Commons Clause license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md).

Set the server-only `GLYPHIN_ETHERSCAN_API_KEY` for wallet research. A prompt can include up to two public EVM addresses and a network. Without a network, Glyphin uses Arc Testnet RPC for a balance and nonce snapshot. The key needs [Etherscan V2 coverage](https://docs.etherscan.io/supported-chains) for the selected network. Analysis uses up to 25 recent external transactions per address.

Set `GLYPHIN_ARC_FEED_INDEXER_URL` to a research indexer that returns `metrics` (`tasksCreated`, `activeAgentIds`, `anchoredReports`, each a count or `null`) and `tracking` (a map of story IDs such as `aave-26531` to distinct activated wallet counts). The feed can read `tasksCreated` directly from an official `GLYPHIN_ARC_RESEARCH_REGISTRY` when an indexer is unavailable. Metrics without a configured data source show as unavailable.

## Existing Vite research desk

Run `npm ci` and `npm run dev:legacy`, then open the printed local URL. `/` introduces Glyphin, `/app` lists live stories, `/app/research/new` opens the brief composer, and `/app/research` shows saved research. Open `/app/profile` to check the Agent ID status of a BNB Chain wallet. The feed uses the public Aave, Arbitrum, and Uniswap governance forums. Search or filter the feed and choose **Research this** to fill the original source. The browser stores drafts and snapshots on the current device. **Check source** records the original post digest, post count, and latest discussion timestamp. Later checks compare those fields against the previous observation.

Vite serves the research API during development and preview. For a standalone service, run `npm run research:api` and route `/api/research/` to its loopback port `8788` from the same HTTPS origin as the frontend. `npm run research:mcp` starts a separate stdio server with the public `glyphin_source_evidence` tool. Point a client at `node node_modules/tsx/dist/cli.mjs backend/mcp/research.ts` from the repository root.

Once ResearchRegistry is deployed and verified on BNB Chain, set `VITE_RESEARCH_REGISTRY` to its address for the legacy site. Registering a brief requires confirmation in a compatible wallet holding an Agent ID. The browser commits a salted brief hash and keeps the brief text local. The registry also exposes follows, versioned evidence, report publication, and read delegation.

The first research slice supports public source checks on demand and local brief management. Background research, on-chain evidence submission from the workspace, report checkout via x402, and delegated private reads through MCP are subsequent integration work.

## Legacy credential workspace

The historical Vite app has separate BNB Chain credential modules under `/app/<module>`. The rest of this document covers that deployment and integration.

## Repository layout

| Directory | Contents |
|---|---|
| `frontend/` | Next.js App Router, shared UI and typed data, alongside the prior Vite research desk under `src/`. Outputs are `.next/` for Next.js and `dist/` for Vite. |
| `backend/` | MCP server under `mcp/`, event indexer under `indexer/`, shared connection code under `shared/`, reusable TypeScript SDK under `sdk/`, and agent skills under `skills/`. |
| `contract/` | Solidity source under `src/`, compile and deployment scripts under `scripts/`, and Foundry tests under `tests/`. Generated SDK verification artifacts go to `contract/artifacts/`. |

Run the npm scripts from the repository root. `npm run compile` generates the ABI consumed through the shared SDK. The legacy workspace and legacy services read the public deployment manifest for their contracts.

## Run locally

```powershell
npm ci
npm run dev:legacy
npm run build:legacy
npm --prefix backend/sdk run build
npm test
```

Open `http://localhost:5173/app/profile/credentials` for the legacy credential workspace and `/docs` for its guide. Horizontal navigation covers Profile, League, Market, Court, Rounds, Trust, Policy and Activity. League, work briefs, disputes and funding rounds accept a trailing numeric ID. Configure SPA fallback to `index.html` on any future static host.

Compile with `npm run compile`. This produces contract ABI, bytecode, and `contract/artifacts/standard-input.json` for verification. For the legacy workspace, serve a BNB Smart Chain deployment manifest at `/deployment.json` or set `VITE_DEPLOYMENT_URL` to its public path. Set `GLYPHIN_DEPLOYMENT` to the corresponding file for the legacy indexer and MCP process. Copy only public values into the manifest. See [.env.example](.env.example).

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

In the browser, connect a compatible wallet for preview and signing, or enter your own Agentic Wallet address to prepare a request. The dialog shows the command for the official Developer Mode CLI. Its native value is in wei. Use the same sender that holds Agent ID. Run the official preview, check the parsed request and warnings, and proceed with the wallet's confirmation flow only after explicit approval. [Binance Developer Mode](https://web3.binance.com/en/dev-docs/products/agentic-wallet/use-cases/developer-mode)

### Indexer

`GET /events?limit=30` lists confirmed event records, and `GET /health` exposes the last indexed block and upstream failure state. The service uses a 15-block delay on BNB Chain, persists checkpoints with block hashes, and drops affected records after a reorg. It writes a local JSON snapshot keyed by chain and registry address. Run one process per deployment directory. The web app reads current contract data via RPC and uses indexed events for activity and leaderboard. BNB Chain transaction links open BscScan.

### Prepare legacy contracts for BNB Smart Chain

1. Compile and record the exact compiler version and optimization settings. Confirm the registry address `0x60b9262456de011f7d15a54cdd8c48baaa8b022f` on chain 56. [Binance hackathon announcement](https://www.binance.com/en/support/announcement/detail/95f5dbe0ea674a48a739b59e046648bf)
2. Prepare constructor transactions with `node contract/scripts/prepare-deployment.mjs PassportRegistry`, then the remaining contracts with their prerequisite addresses. See the argument map in that script. It prints unsigned calldata and uses no signer. Mainnet contract creation needs a user-controlled deployer and deliberate signing.
3. After deployment, configure CredentialHub's two issuer permissions, set Market's Court once, and assign three eligible Court jurors. Review the immutable privileged addresses before signing. Open the first price forecast with a documented price feed, cutoff, settlement interval and threshold in the feed's decimal units.
4. Verify each source on BscScan with `contract/artifacts/standard-input.json`, the exact compiler, and constructor arguments. Record the confirmed addresses and first deployment block in public configuration. Then run the indexer and verify transaction URLs from the workspace.

Glyphin uses its original brand mark and self-hosts Space Grotesk. [Space Grotesk](https://fontsource.org/fonts/space-grotesk)
