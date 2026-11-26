# MilestoneVault

**Isolated Sub-Realm Milestone Escrow, Deadman Timeout Release & Arbiter-Quorum Dispute Protocol on Gno.land**

> Built for the **Gnome Tavern Hackathon** on Gno.land (`onyx-1` testnet, Gno `v1.8.0`).

---

## Why MilestoneVault?

Open-source DAOs, grants committees, and bounties on smart-contract chains face three recurring escrow failures:
1. **Pooled-vault blast radius:** Storing every grant's funds in a single shared contract balance creates cross-contract accounting risk.
2. **Sponsor ghosting:** Builders deliver code, submit PRs, and wait indefinitely when a sponsor disappears.
3. **Arbitration deadlocks:** Multi-party disputes stall permanently when arbiters split their votes.

**MilestoneVault** solves all three natively in **Gno (`v1.8.0`)**:
- **Per-Vault Sub-Realm Escrow Isolation (`cur.Sub("v<id>")`):** Every vault mints its own dedicated Gno `v1.8.0` sub-realm escrow address (`chain.DerivePkgSubAddr(pkgPath, "v<id>")`). Vault #1's `ugnot` lives in a bank-keeper account structurally isolated from Vault #2, verifiable 1:1 via `banker.NewReadonlyBanker().GetCoin(vault.EscrowAddr, "ugnot")`.
- **Ephemeral Banker Capabilities Only:** No `banker.Banker` capability is ever stored in realm state (strictly following Gno `v1.8.0` banker-persistence hardening). State updates commit before every `SendCoins` call (Checks-Effects-Interactions).
- **Deadman Auto-Release (`ClaimTimeoutRelease`):** If a sponsor stops responding for `timeoutBlocks` after a builder submits verifiable proof, the builder claims the milestone payout permissionlessly.
- **Deterministic Arbiter-Quorum Arbitration (`VoteDispute`):** An appointed council of 1–5 arbiters votes `RELEASE`, `REFUND`, or `SPLIT` (strict majority quorum). If all arbiters vote in a 3-way tie, our pure `escrowmath` library deterministically settles `SPLIT` (50/50 with strict 1-`ugnot` conservation) so funds can never be permanently trapped.
- **Dual-Mode `Render()` + Live Onyx Dashboard:** Serves both rich `gnoweb` Markdown pages (`/`, `vault/<id>`, `builder/<addr>`) and deterministic JSON API endpoints (`api/stats`, `api/vaults`, `api/vault/<id>`) consumed live over Tendermint ABCI `vm/qrender` by our React + TypeScript web app and AI agents (`gnomcp`).

---

## Architecture

```mermaid
flowchart LR
    Sponsor["Sponsor (EOA)"] -->|"CreateVault + ugnot"| Realm["MilestoneVault Realm (/r/.../milestonevault)"]
    Realm -->|"ValidateMilestones / Quorum / Split"| Math["Pure Package (/p/.../escrowmath)"]
    Realm -->|"cur.Sub('v1') SendCoins"| Sub1["Isolated Sub-Realm #1 (g1...)"]
    Realm -->|"cur.Sub('v2') SendCoins"| Sub2["Isolated Sub-Realm #2 (g1...)"]
    Builder["Assigned Builder"] -->|"SubmitMilestone(proof) / ClaimTimeoutRelease"| Realm
    Arbiters["Arbiter Council (1-5)"] -->|"VoteDispute(RELEASE|REFUND|SPLIT)"| Realm
    Sub1 -->|"Atomic ugnot Payout / Refund"| Builder
    Web["React + Vite Live Dashboard"] -->|"ABCI vm/qrender (api/stats, api/vaults)"| RPC["Onyx Testnet RPC (onyx-1)"]
    RPC --> Realm
```

---

## Live Onyx Testnet Deployment (`onyx-1`)

Both the pure `escrowmath` library and the `milestonevault` realm have been broadcast and confirmed on-chain on **`onyx-1`** (`code_submission_policy = "inert"`, parked on-chain awaiting GPAO `MsgEnablePackage` activation):

| Component | On-Chain Path / Verification |
|---|---|
| **Network** | `onyx-1` (`https://rpc.onyx.testnets.gno.land`) |
| **Deployer / Sponsor** | `g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j` |
| **Pure Package (`escrowmath`)** | `gno.land/p/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j/escrowmath` (Block `#1431029`, TX `y2i4kK2RX5/xBh/ft8nli/VGpLqefUT5dZxWDzG10pc=`, Gas Used `14,188,546`) |
| **Core Realm (`milestonevault`)** | `gno.land/r/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j/milestonevault` (Block `#1431046`, TX `hycWZBaQRVfstwQSLlV9/Gl4r8zXhqR9j8CCuKUuh+A=`, Gas Used `62,623,823`) |
| **Live `gnoweb` UI (post-GPAO enable)** | `https://onyx.testnets.gno.land/r/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j/milestonevault` |
| **GnoScan Explorer** | `https://gnoscan.io/accounts/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j?chainId=onyx-1` |

> **Local Instant Verification (`gnodev`):** Because `onyx-1` enforces the `inert` package-approval policy (`vm:p:pkg_approvers`), judges can also reproduce the full live `gnoweb` + Tendermint ABCI + React dashboard workflow in seconds against a local `gnodev` node using `./scripts/local_demo_seed.ps1`.

---

## Repository Structure

```text
milestone-vault/
├── packages/escrowmath/        # Pure, reusable Gno package (no chain state)
│   ├── gnomod.toml
│   ├── escrowmath.gno          # Overflow-safe milestone validation, quorum tally, 50/50 split, formatting, JSON escape
│   └── escrowmath_test.gno     # Pure unit test suite
├── realms/milestonevault/      # Stateful Gno realm with v1.8.0 cur.Sub isolation
│   ├── gnomod.toml
│   ├── types.gno               # Vault, Milestone, Application, Dispute, BuilderStats models
│   ├── milestonevault.gno      # Full escrow & arbitration state machine + chain.Emit events
│   ├── render.gno              # gnoweb Markdown UI + JSON ABCI endpoints (api/stats, api/vaults)
│   └── milestonevault_test.gno # End-to-end banker balance, sub-realm isolation, timeout & dispute tests
├── web/                        # React + Vite + TypeScript live Onyx RPC dashboard
│   └── src/
│       ├── lib/gnoRpc.ts       # Direct Tendermint ABCI vm/qrender client + Adena/gnokey builder
│       └── App.tsx             # Live Vault Explorer, Create Vault Studio, Builder Registry, Raw ABCI Inspector
└── scripts/                    # Testnet deployment, live seeding, and demo capture utilities
```

---

## Quickstart & Testing

### 1. Run Pure Package & Realm Tests (`gno test`)
```bash
gno test -v ./packages/escrowmath
gno test -v ./realms/milestonevault
```
Verified output on Gno `v1.8.0`:
- `packages/escrowmath`: **4/4 PASS** (`TestValidateMilestones`, `TestDisputeQuorumAndDeadlock`, `TestComputeSplitConservation`, `TestFormatAndProgress`)
- `realms/milestonevault`: **6/6 PASS** (`TestSubRealmEscrowIsolationAndHappyPath`, `TestDeadmanTimeoutRelease`, `TestDisputeQuorumReleaseAndDeadlockSplit`, `TestCancelOpenVaultRefundsSponsor`, `TestRenderMarkdownAndJSONEndpoints`, `TestAuthorizationGuards`)

### 2. Run Locally with `gnodev` + Live 4-Vault Seeding
```bash
gnodev local -deploy-key g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j \
  -add-account g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j=500000000ugnot \
  -add-account g1gjs7xaska72wrldac6zsfvndr3clxg4vw0860r=100000000ugnot \
  -add-account g1qnvkm227z73r9zt8ucqkguz5gqcgfpgxg944ac=100000000ugnot \
  -no-examples
powershell -ExecutionPolicy Bypass -File ./scripts/local_demo_seed.ps1
```
Then open `http://127.0.0.1:8888/r/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j/milestonevault` to inspect all 4 live vaults (Completed, Active, Disputed, Open) and their isolated `cur.Sub("v<id>")` bank-keeper balances.

### 2. Run the Live Onyx Web Dashboard
```bash
cd web
npm install
npm run dev
```
Open `http://127.0.0.1:5173` — it connects directly to `https://rpc.onyx.testnets.gno.land`, syncs live block height, reads the deployed realm via `abci_query` (`vm/qrender`), and generates ready-to-run `gnokey` or Adena wallet transactions.

### 3. Composing `escrowmath` in Your Own Gno Realm
Any Gno.land realm can import our pure `escrowmath` package for deterministic milestone math, quorum resolution, or Unicode progress bars:
```go
bps, err := escrowmath.ValidateMilestones([]int64{1500000, 2500000, 1000000}, 5000000)
outcome, reached := escrowmath.EvaluateDisputeTally(releaseVotes, refundVotes, splitVotes, len(arbiters))
bar := escrowmath.RenderProgressBar(released, total, 16)
```

---

## License

MIT License.
