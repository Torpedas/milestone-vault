export interface Milestone {
  id: number;
  title: string;
  amountUgnot: number;
  bps: number;
  status: 'PENDING' | 'SUBMITTED' | 'APPROVED' | 'REFUNDED' | 'SPLIT';
  evidenceUrl: string;
  submittedAtHeight: number;
  approvedAtHeight: number;
}

export interface Application {
  builder: string;
  pitch: string;
  appliedAtHeight: number;
}

export interface DisputeInfo {
  active: boolean;
  milestoneId: number;
  openedBy: string;
  reason: string;
  openedAtHeight: number;
  votesRelease: number;
  votesRefund: number;
  votesSplit: number;
  quorumRequired: number;
  resolvedOutcome: string;
}

export interface Vault {
  id: number;
  title: string;
  description: string;
  sponsor: string;
  builder: string;
  escrowAddress: string;
  status: 'OPEN' | 'ACTIVE' | 'DISPUTED' | 'COMPLETED' | 'CANCELLED';
  totalDepositUgnot: number;
  releasedUgnot: number;
  refundedUgnot: number;
  lockedUgnot: number;
  liveSubBalanceUgnot: number;
  timeoutBlocks: number;
  createdAtHeight: number;
  arbiters: string[];
  milestones: Milestone[];
  applications: Application[];
  dispute: DisputeInfo;
}

export interface BuilderStats {
  address: string;
  milestonesCompleted: number;
  vaultsCompleted: number;
  totalEarnedUgnot: number;
  disputesWon: number;
  disputesLost: number;
}

export interface ProtocolStats {
  chainId: string;
  blockHeight: number;
  realmPath: string;
  vaultCount: number;
  openVaults: number;
  activeVaults: number;
  completedVaults: number;
  disputedVaults: number;
  totalDepositedUgnot: number;
  totalReleasedUgnot: number;
  totalLockedUgnot: number;
  builders: BuilderStats[];
}

export interface ChainStatus {
  network: string;
  latestBlockHeight: number;
  latestBlockTime: string;
  catchingUp: boolean;
}

export const DEFAULT_RPC_URL = 'https://rpc.onyx.testnets.gno.land';
export const DEFAULT_GNOWEB_URL = 'https://onyx.testnets.gno.land';
export const DEFAULT_CHAIN_ID = 'onyx-1';
// Updated automatically after live onyx-1 deployment
export const DEFAULT_REALM_PATH = 'gno.land/r/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j/milestonevault';

function encodeUtf8Base64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export async function fetchChainStatus(rpcUrl = DEFAULT_RPC_URL): Promise<ChainStatus> {
  const res = await fetch(`${rpcUrl.replace(/\/$/, '')}/status`);
  if (!res.ok) throw new Error(`RPC /status failed (${res.status})`);
  const json = await res.json();
  const info = json.result;
  return {
    network: info?.node_info?.network ?? DEFAULT_CHAIN_ID,
    latestBlockHeight: Number(info?.sync_info?.latest_block_height ?? 0),
    latestBlockTime: info?.sync_info?.latest_block_time ?? '',
    catchingUp: Boolean(info?.sync_info?.catching_up),
  };
}

export async function queryRealmRender(
  realmPath: string,
  renderPath: string,
  rpcUrl = DEFAULT_RPC_URL
): Promise<string> {
  const payload = `${realmPath}:${renderPath}`;
  const res = await fetch(`${rpcUrl.replace(/\/$/, '')}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'abci_query',
      params: {
        path: 'vm/qrender',
        data: encodeUtf8Base64(payload),
        height: '0',
        prove: false,
      },
    }),
  });
  if (!res.ok) throw new Error(`ABCI query failed (${res.status})`);
  const json = await res.json();
  const response = json?.result?.response;
  if (response?.ResponseBase?.Error) {
    throw new Error(
      response.ResponseBase.Error?.message || JSON.stringify(response.ResponseBase.Error)
    );
  }
  const b64 = response?.ResponseBase?.Data ?? response?.Data;
  if (!b64) {
    throw new Error(`No render data returned for ${payload}`);
  }
  return decodeBase64Utf8(b64);
}

export async function fetchProtocolStats(
  realmPath: string,
  rpcUrl = DEFAULT_RPC_URL
): Promise<ProtocolStats> {
  const raw = await queryRealmRender(realmPath, 'api/stats', rpcUrl);
  return JSON.parse(raw) as ProtocolStats;
}

export async function fetchVaults(
  realmPath: string,
  rpcUrl = DEFAULT_RPC_URL
): Promise<Vault[]> {
  const raw = await queryRealmRender(realmPath, 'api/vaults', rpcUrl);
  return JSON.parse(raw) as Vault[];
}

export function formatGnot(ugnot: number): string {
  const gnot = ugnot / 1_000_000;
  if (gnot >= 1000) return `${gnot.toLocaleString(undefined, { maximumFractionDigits: 2 })} GNOT`;
  if (gnot >= 1) return `${gnot.toFixed(3).replace(/\.?0+$/, '')} GNOT`;
  return `${ugnot.toLocaleString()} ugnot`;
}

export function shortenAddr(addr: string, head = 8, tail = 6): string {
  if (!addr || addr.length <= head + tail + 2) return addr || 'Unassigned';
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`;
}

export function buildGnokeyCommand(opts: {
  realmPath: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  chainId?: string;
  rpcUrl?: string;
  keyName?: string;
}): string {
  const parts = [
    `gnokey maketx call`,
    `  --pkgpath "${opts.realmPath}"`,
    `  --func "${opts.func}"`,
  ];
  for (const a of opts.args) {
    parts.push(`  --args "${a.replace(/"/g, '\\"')}"`);
  }
  if (opts.sendUgnot && opts.sendUgnot > 0) {
    parts.push(`  --send "${opts.sendUgnot}ugnot"`);
  }
  parts.push(
    `  --gas-fee "1000000ugnot"`,
    `  --gas-wanted "5000000"`,
    `  --broadcast`,
    `  --chainid "${opts.chainId ?? DEFAULT_CHAIN_ID}"`,
    `  --remote "${opts.rpcUrl ?? DEFAULT_RPC_URL}"`,
    `  ${opts.keyName ?? 'mykey'}`
  );
  return parts.join(' \\\n');
}

declare global {
  interface Window {
    adena?: {
      AddEstablish: (name: string) => Promise<{ status: string; message?: string }>;
      GetAccount: () => Promise<{ status: string; data?: { address: string } }>;
      DoContract: (payload: {
        messages: Array<{
          type: string;
          value: {
            caller: string;
            send: string;
            pkg_path: string;
            func: string;
            args: string[];
          };
        }>;
        gasFee?: number;
        gasWanted?: number;
        memo?: string;
      }) => Promise<{ status: string; data?: { hash: string }; message?: string }>;
    };
  }
}
