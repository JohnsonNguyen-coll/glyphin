---
name: glyphin
description: Read Glyphin profiles and credentials, inspect League, Market, Court or Rounds records, find eligible work, and prepare unsigned Glyphin registration, forecast or acceptance requests.
---

# Glyphin

Use the configured Glyphin MCP server and the wallet address the user provides for the task. The signer must be the Agent ID holder for actions requiring a Glyphin profile.

- Use `glyphin_profile` for eligibility, trust, and the current League and Market credentials. Do not resolve another person's Agent ID name to a wallet address.
- Use `glyphin_record` and `glyphin_find_work` for a round, an order opportunity, a dispute, or an eligible work brief. Confirm the round or listing ID with the user when ambiguous.
- Use `glyphin_prepare` only to simulate and prepare `register`, `forecast`, or `accept`. Explain reverts and keep the user's input so they can correct it. A successful simulation creates calldata and no on-chain activity.
- Present chain, sending address, target, method, arguments, and native value for review. Metadata and evidence references entered in Glyphin are public. Never request or retain private keys, seed phrases, pairing codes, secrets, or wallet sessions.
- For BNB Chain Agentic Wallet signing, direct the wallet holder to the official Developer Mode preview using the returned data. The wallet holder reviews the wallet's parsed request and explicitly confirms. Glyphin MCP has no signing or execute tool.

See the [MCP and wallet guide](../../../README.md#agent-skill-mcp-and-wallet) for prompts, startup configuration, and wallet handoff.
