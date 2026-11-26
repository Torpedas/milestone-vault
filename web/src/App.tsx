import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Vault as VaultIcon,
  Coins,
  Scale,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  Terminal,
  Plus,
  Trash2,
  Award,
  Code2,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_CHAIN_ID,
  DEFAULT_GNOWEB_URL,
  DEFAULT_REALM_PATH,
  DEFAULT_RPC_URL,
  ProtocolStats,
  Vault,
  ChainStatus,
  buildGnokeyCommand,
  fetchChainStatus,
  fetchProtocolStats,
  fetchVaults,
  formatGnot,
  queryRealmRender,
  shortenAddr,
} from './lib/gnoRpc';

type Tab = 'vaults' | 'create' | 'builders' | 'rpc';

interface DraftMilestone {
  title: string;
  ugnot: string;
}

export default function App() {
  const initialRpc =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('rpc') || DEFAULT_RPC_URL
      : DEFAULT_RPC_URL;
  const [rpcUrl, setRpcUrl] = useState(initialRpc);
  const [realmPath, setRealmPath] = useState(DEFAULT_REALM_PATH);
  const [activeTab, setActiveTab] = useState<Tab>('vaults');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [chainStatus, setChainStatus] = useState<ChainStatus | null>(null);
  const [stats, setStats] = useState<ProtocolStats | null>(null);
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [rawMarkdown, setRawMarkdown] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [adenaAddr, setAdenaAddr] = useState<string | null>(null);
  const [txNotice, setTxNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCmd, setSelectedCmd] = useState<{ label: string; cmd: string } | null>(null);

  // Create Vault studio state
  const [title, setTitle] = useState('Cross-Realm Indexer & Sub-Account Monitor');
  const [description, setDescription] = useState(
    'Build an open-source Go/TS indexer streaming sub-realm escrow events from Onyx testnet.'
  );
  const [timeoutBlocks, setTimeoutBlocks] = useState('2000');
  const [arbitersInput, setArbitersInput] = useState(
    'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5,g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj,g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn'
  );
  const [draftMilestones, setDraftMilestones] = useState<DraftMilestone[]>([
    { title: 'Architecture Spec & Schema', ugnot: '1500000' },
    { title: 'Core Event Streamer + Unit Tests', ugnot: '2500000' },
    { title: 'Onyx Testnet Deployment & Docs', ugnot: '1000000' },
  ]);

  const loadLiveState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [statusRes, statsRes, vaultsRes, mdRes] = await Promise.all([
        fetchChainStatus(rpcUrl),
        fetchProtocolStats(realmPath, rpcUrl),
        fetchVaults(realmPath, rpcUrl),
        queryRealmRender(realmPath, '', rpcUrl),
      ]);
      setChainStatus(statusRes);
      setStats(statsRes);
      setVaults(vaultsRes);
      setRawMarkdown(mdRes);
    } catch (err) {
      try {
        const statusRes = await fetchChainStatus(rpcUrl);
        setChainStatus(statusRes);
      } catch {
        // ignore secondary error
      }
      setErrorMsg(err instanceof Error ? err.message : 'Failed to query Onyx RPC');
    } finally {
      setLoading(false);
    }
  }, [realmPath, rpcUrl]);

  useEffect(() => {
    loadLiveState();
  }, [loadLiveState]);

  const connectAdena = async () => {
    if (!window.adena) {
      setTxNotice('Adena Wallet extension not detected — use the generated gnokey CLI commands below.');
      return;
    }
    try {
      await window.adena.AddEstablish('MilestoneVault');
      const acct = await window.adena.GetAccount();
      if (acct.data?.address) {
        setAdenaAddr(acct.data.address);
        setTxNotice(`Connected Adena wallet: ${acct.data.address}`);
      }
    } catch (err) {
      setTxNotice(`Adena connect failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const executeOrShowCmd = async (
    label: string,
    func: string,
    args: string[],
    sendUgnot?: number
  ) => {
    const cmd = buildGnokeyCommand({ realmPath, func, args, sendUgnot, rpcUrl });
    setSelectedCmd({ label, cmd });

    if (window.adena && adenaAddr) {
      try {
        const res = await window.adena.DoContract({
          messages: [
            {
              type: '/vm.m_call',
              value: {
                caller: adenaAddr,
                send: sendUgnot ? `${sendUgnot}ugnot` : '',
                pkg_path: realmPath,
                func,
                args,
              },
            },
          ],
          gasFee: 1_000_000,
          gasWanted: 5_000_000,
          memo: `MilestoneVault: ${func}`,
        });
        if (res.status === 'success') {
          setTxNotice(`Broadcasted ${func} via Adena! Tx hash: ${res.data?.hash ?? 'confirmed'}`);
          setTimeout(loadLiveState, 3000);
        } else {
          setTxNotice(`Adena response: ${res.message ?? res.status}`);
        }
      } catch (err) {
        setTxNotice(`Adena broadcast error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const filteredVaults = useMemo(() => {
    if (statusFilter === 'ALL') return vaults;
    return vaults.filter((v) => v.status === statusFilter);
  }, [vaults, statusFilter]);

  const draftTotalUgnot = useMemo(
    () => draftMilestones.reduce((acc, m) => acc + (Number(m.ugnot) || 0), 0),
    [draftMilestones]
  );

  const createVaultCmd = useMemo(() => {
    const titlesCsv = draftMilestones.map((m) => m.title.replace(/\|/g, '-')).join('|');
    const amountsCsv = draftMilestones.map((m) => String(Number(m.ugnot) || 0)).join(',');
    return buildGnokeyCommand({
      realmPath,
      func: 'CreateVault',
      args: [title, description, titlesCsv, amountsCsv, arbitersInput.trim(), timeoutBlocks || '1000'],
      sendUgnot: draftTotalUgnot,
      rpcUrl,
    });
  }, [realmPath, title, description, draftMilestones, arbitersInput, timeoutBlocks, draftTotalUgnot, rpcUrl]);

  const gnowebRealmUrl = `${DEFAULT_GNOWEB_URL}/${realmPath.replace(/^gno\.land\//, '')}`;
  const gnoscanRealmUrl = `https://gnoscan.io/realms/details?path=${encodeURIComponent(realmPath)}&chainId=${DEFAULT_CHAIN_ID}`;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={24} strokeWidth={2.4} />
          </div>
          <div>
            <h1>MilestoneVault</h1>
            <p>Isolated Sub-Realm Milestone Escrow &amp; Quorum Arbitration on Gno.land</p>
          </div>
        </div>

        <div className="topbar-right">
          <div className="network-pill">
            <span className="pulse-dot" />
            <span>
              {chainStatus
                ? `${chainStatus.network} · #${chainStatus.latestBlockHeight.toLocaleString()}`
                : 'Connecting to onyx-1…'}
            </span>
          </div>
          <a className="btn btn-sm" href={gnowebRealmUrl} target="_blank" rel="noreferrer">
            gnoweb <ExternalLink size={13} />
          </a>
          <a className="btn btn-sm" href={gnoscanRealmUrl} target="_blank" rel="noreferrer">
            GnoScan <ExternalLink size={13} />
          </a>
          <button className="btn btn-primary btn-sm" onClick={connectAdena}>
            <Wallet size={14} />
            {adenaAddr ? shortenAddr(adenaAddr, 6, 4) : 'Connect Adena'}
          </button>
        </div>
      </header>

      <div className="realm-bar">
        <div className="realm-input-group">
          <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            REALM:
          </span>
          <input
            className="realm-input"
            value={realmPath}
            onChange={(e) => setRealmPath(e.target.value)}
            placeholder="gno.land/r/..."
          />
          <button className="btn btn-sm" onClick={loadLiveState} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            {loading ? 'Syncing…' : 'Refresh RPC'}
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`chip ${rpcUrl === DEFAULT_RPC_URL ? 'active' : ''}`}
            onClick={() => setRpcUrl(DEFAULT_RPC_URL)}
          >
            Onyx Testnet (onyx-1)
          </button>
          <button
            className={`chip ${rpcUrl === 'http://127.0.0.1:26657' ? 'active' : ''}`}
            onClick={() => setRpcUrl('http://127.0.0.1:26657')}
          >
            Local gnodev (127.0.0.1:26657)
          </button>
        </div>
      </div>

      {errorMsg && rpcUrl === DEFAULT_RPC_URL && (
        <div className="alert-banner alert-info">
          <span>
            <strong>Onyx Testnet (`onyx-1`) Inert Policy Notice:</strong> Packages confirmed on-chain at blocks{' '}
            <code>#1431029</code> (<code>escrowmath</code>) &amp; <code>#1431046</code> (<code>milestonevault</code>), awaiting GPAO{' '}
            <code>MsgEnablePackage</code> activation. Switch to <strong>Local gnodev</strong> to interact immediately or view{' '}
            <a
              href="https://gnoscan.io/accounts/g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j?chainId=onyx-1"
              target="_blank"
              rel="noreferrer"
            >
              Onyx GnoScan proofs
            </a>
            .
          </span>
        </div>
      )}

      {txNotice && (
        <div className="alert-banner alert-info">
          <span>{txNotice}</span>
          <button className="btn btn-sm" onClick={() => setTxNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="alert-banner alert-warn">
          <span>Live RPC query notice: {errorMsg}</span>
          <button className="btn btn-sm" onClick={loadLiveState}>
            Retry
          </button>
        </div>
      )}

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Locked in Sub-Realms</span>
            <VaultIcon size={16} color="#10b981" />
          </div>
          <div className="kpi-value">{formatGnot(stats?.totalLockedUgnot ?? 0)}</div>
          <div className="kpi-sub">
            Total deposited: {formatGnot(stats?.totalDepositedUgnot ?? 0)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Paid Out to Builders</span>
            <Coins size={16} color="#06b6d4" />
          </div>
          <div className="kpi-value">{formatGnot(stats?.totalReleasedUgnot ?? 0)}</div>
          <div className="kpi-sub">Atomic direct banker releases</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Escrow Vaults</span>
            <ShieldCheck size={16} color="#6366f1" />
          </div>
          <div className="kpi-value">{stats?.vaultCount ?? 0}</div>
          <div className="kpi-sub">
            {stats?.openVaults ?? 0} open · {stats?.activeVaults ?? 0} active ·{' '}
            {stats?.completedVaults ?? 0} completed
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Arbitration Quorum</span>
            <Scale size={16} color="#f59e0b" />
          </div>
          <div className="kpi-value">{stats?.disputedVaults ?? 0} Active</div>
          <div className="kpi-sub">Deterministic 2-of-3 / majority council</div>
        </div>
      </section>

      <nav className="tabs">
        <button
          className={`tab-btn ${activeTab === 'vaults' ? 'active' : ''}`}
          onClick={() => setActiveTab('vaults')}
        >
          <VaultIcon size={15} /> Live Vaults ({vaults.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'create' ? 'active' : ''}`}
          onClick={() => setActiveTab('create')}
        >
          <Plus size={15} /> Create Vault Studio
        </button>
        <button
          className={`tab-btn ${activeTab === 'builders' ? 'active' : ''}`}
          onClick={() => setActiveTab('builders')}
        >
          <Award size={15} /> Builder Reputation ({stats?.builders?.length ?? 0})
        </button>
        <button
          className={`tab-btn ${activeTab === 'rpc' ? 'active' : ''}`}
          onClick={() => setActiveTab('rpc')}
        >
          <Code2 size={15} /> Live On-Chain Render &amp; ABCI Proof
        </button>
      </nav>

      {selectedCmd && (
        <div className="panel" style={{ marginBottom: 18, borderColor: 'var(--cyan)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
              <Terminal size={16} color="#06b6d4" /> {selectedCmd.label}
            </strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-sm"
                onClick={() => copyText('selected-cmd', selectedCmd.cmd)}
              >
                {copiedId === 'selected-cmd' ? <Check size={13} /> : <Copy size={13} />}
                {copiedId === 'selected-cmd' ? 'Copied' : 'Copy Command'}
              </button>
              <button className="btn btn-sm" onClick={() => setSelectedCmd(null)}>
                Close
              </button>
            </div>
          </div>
          <pre className="code-block">{selectedCmd.cmd}</pre>
        </div>
      )}

      {activeTab === 'vaults' && (
        <div>
          <div className="filter-row">
            {['ALL', 'OPEN', 'ACTIVE', 'DISPUTED', 'COMPLETED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                className={`chip ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="vault-grid">
            {filteredVaults.map((v) => {
              const pct =
                v.totalDepositUgnot > 0
                  ? Math.round(((v.releasedUgnot + v.refundedUgnot) / v.totalDepositUgnot) * 100)
                  : 0;
              return (
                <article key={v.id} className="vault-card">
                  <div className="vault-header">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                        <span className="mono" style={{ color: 'var(--cyan)', fontWeight: 700 }}>
                          VAULT #{v.id}
                        </span>
                        <span className={`badge badge-${v.status.toLowerCase()}`}>{v.status}</span>
                      </div>
                      <h2 className="vault-title">{v.title}</h2>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: 4 }}>
                        {v.description}
                      </p>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#6ee7b7' }}>
                        {formatGnot(v.totalDepositUgnot)}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        Locked: {formatGnot(v.liveSubBalanceUgnot)} · Released:{' '}
                        {formatGnot(v.releasedUgnot)}
                      </div>
                    </div>
                  </div>

                  <div className="meta-strip">
                    <div className="meta-item">
                      <label>Isolated Sub-Realm Escrow (cur.Sub)</label>
                      <span className="mono" title={v.escrowAddress}>
                        {shortenAddr(v.escrowAddress, 10, 8)}
                      </span>
                    </div>
                    <div className="meta-item">
                      <label>Sponsor</label>
                      <span className="mono" title={v.sponsor}>
                        {shortenAddr(v.sponsor, 10, 8)}
                      </span>
                    </div>
                    <div className="meta-item">
                      <label>Assigned Builder</label>
                      <span className="mono" title={v.builder}>
                        {v.builder ? shortenAddr(v.builder, 10, 8) : 'Open for applications'}
                      </span>
                    </div>
                    <div className="meta-item">
                      <label>Deadman Timeout / Arbiters</label>
                      <span>
                        {v.timeoutBlocks} blocks · {v.arbiters.length} arbiters
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span>Escrow Settlement Progress</span>
                    <span className="mono">{pct}% settled</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>

                  <div className="milestone-list">
                    {v.milestones.map((m) => (
                      <div key={m.id} className="milestone-row">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong style={{ fontSize: '0.88rem' }}>
                              M{m.id}: {m.title}
                            </strong>
                            <span className={`badge badge-${m.status.toLowerCase()}`}>
                              {m.status}
                            </span>
                            <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {(m.bps / 100).toFixed(1)}%
                            </span>
                          </div>
                          {m.evidenceUrl && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                              Proof:{' '}
                              <span className="mono" style={{ color: '#a5f3fc' }}>
                                {m.evidenceUrl}
                              </span>
                              {m.submittedAtHeight > 0 && ` (block #${m.submittedAtHeight})`}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="mono" style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                            {formatGnot(m.amountUgnot)}
                          </span>

                          {v.status === 'ACTIVE' && m.status === 'PENDING' && (
                            <button
                              className="btn btn-sm"
                              onClick={() =>
                                executeOrShowCmd(`Submit Vault #${v.id} M${m.id}`, 'SubmitMilestone', [
                                  String(v.id),
                                  String(m.id),
                                  'https://github.com/org/repo/commit/verified',
                                ])
                              }
                            >
                              Submit Proof
                            </button>
                          )}

                          {v.status === 'ACTIVE' && m.status === 'SUBMITTED' && (
                            <>
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() =>
                                  executeOrShowCmd(
                                    `Approve & Release Vault #${v.id} M${m.id}`,
                                    'ApproveMilestone',
                                    [String(v.id), String(m.id)]
                                  )
                                }
                              >
                                Approve &amp; Pay
                              </button>
                              <button
                                className="btn btn-sm"
                                onClick={() =>
                                  executeOrShowCmd(
                                    `Open Dispute on Vault #${v.id} M${m.id}`,
                                    'OpenDispute',
                                    [String(v.id), String(m.id), 'Deliverable review dispute']
                                  )
                                }
                              >
                                Dispute
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {v.status === 'OPEN' && (
                    <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          executeOrShowCmd(`Apply for Vault #${v.id}`, 'ApplyForVault', [
                            String(v.id),
                            'Experienced Gno builder ready to ship all milestones with full tests.',
                          ])
                        }
                      >
                        Apply as Builder
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={() =>
                          executeOrShowCmd(`Cancel Unassigned Vault #${v.id}`, 'CancelVault', [
                            String(v.id),
                          ])
                        }
                      >
                        Cancel &amp; Refund Sponsor
                      </button>
                    </div>
                  )}

                  {v.dispute?.active && (
                    <div className="dispute-box">
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <strong>
                          Active Arbitration on Milestone M{v.dispute.milestoneId} — Quorum:{' '}
                          {v.dispute.quorumRequired} votes
                        </strong>
                        <span className="mono" style={{ fontSize: '0.78rem' }}>
                          Release: {v.dispute.votesRelease} · Refund: {v.dispute.votesRefund} ·
                          Split 50/50: {v.dispute.votesSplit}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: '#fecdd3', margin: '6px 0 10px' }}>
                        Reason: {v.dispute.reason} (opened by {shortenAddr(v.dispute.openedBy)})
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {(['RELEASE', 'REFUND', 'SPLIT'] as const).map((choice) => (
                          <button
                            key={choice}
                            className="btn btn-sm"
                            onClick={() =>
                              executeOrShowCmd(
                                `Arbiter Vote (${choice}) on Vault #${v.id}`,
                                'VoteDispute',
                                [String(v.id), choice]
                              )
                            }
                          >
                            Vote {choice}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}

            {!loading && filteredVaults.length === 0 && (
              <div className="panel" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                No vaults match filter <strong>{statusFilter}</strong>.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="panel">
          <h2 style={{ fontSize: '1.1rem', marginBottom: 6 }}>
            Create Isolated Sub-Realm Milestone Vault
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 18 }}>
            Configure your escrowed milestones below. Every vault mints an isolated Gno v1.8.0{' '}
            <code>cur.Sub("v&lt;id&gt;")</code> escrow address funded atomically with{' '}
            <code>ugnot</code>.
          </p>

          <div className="form-grid">
            <div className="field">
              <label>Vault Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Deadman Auto-Release Timeout (blocks)</label>
              <input value={timeoutBlocks} onChange={(e) => setTimeoutBlocks(e.target.value)} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Scope Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label>Arbiter Council Addresses (comma-separated, 1–5 addresses)</label>
              <input
                className="mono"
                value={arbitersInput}
                onChange={(e) => setArbitersInput(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <strong style={{ fontSize: '0.9rem' }}>
                Milestones — Total Escrow: {formatGnot(draftTotalUgnot)} (
                {draftTotalUgnot.toLocaleString()} ugnot)
              </strong>
              <button
                className="btn btn-sm"
                onClick={() =>
                  setDraftMilestones([...draftMilestones, { title: 'New Milestone', ugnot: '500000' }])
                }
              >
                <Plus size={13} /> Add Milestone
              </button>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              {draftMilestones.map((m, idx) => {
                const pct =
                  draftTotalUgnot > 0 ? (((Number(m.ugnot) || 0) / draftTotalUgnot) * 100).toFixed(1) : '0.0';
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 180px 70px auto',
                      gap: 10,
                      alignItems: 'center',
                    }}
                  >
                    <input
                      className="realm-input"
                      style={{ fontFamily: 'Inter, sans-serif' }}
                      value={m.title}
                      onChange={(e) => {
                        const copy = [...draftMilestones];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setDraftMilestones(copy);
                      }}
                    />
                    <input
                      className="realm-input"
                      value={m.ugnot}
                      onChange={(e) => {
                        const copy = [...draftMilestones];
                        copy[idx] = { ...copy[idx], ugnot: e.target.value };
                        setDraftMilestones(copy);
                      }}
                      placeholder="ugnot"
                    />
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--emerald)' }}>
                      {pct}%
                    </span>
                    <button
                      className="btn btn-sm"
                      disabled={draftMilestones.length <= 1}
                      onClick={() =>
                        setDraftMilestones(draftMilestones.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <strong style={{ fontSize: '0.86rem' }}>
                Ready-to-Broadcast Onyx Testnet Command
              </strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-sm"
                  onClick={() => copyText('create-cmd', createVaultCmd)}
                >
                  {copiedId === 'create-cmd' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedId === 'create-cmd' ? 'Copied' : 'Copy gnokey'}
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    executeOrShowCmd(
                      'Create New Vault',
                      'CreateVault',
                      [
                        title,
                        description,
                        draftMilestones.map((m) => m.title.replace(/\|/g, '-')).join('|'),
                        draftMilestones.map((m) => String(Number(m.ugnot) || 0)).join(','),
                        arbitersInput.trim(),
                        timeoutBlocks || '1000',
                      ],
                      draftTotalUgnot
                    )
                  }
                >
                  Broadcast via Adena
                </button>
              </div>
            </div>
            <pre className="code-block">{createVaultCmd}</pre>
          </div>
        </div>
      )}

      {activeTab === 'builders' && (
        <div className="panel">
          <h2 style={{ fontSize: '1.1rem', marginBottom: 14 }}>
            On-Chain Builder Reputation Registry
          </h2>
          <table className="table">
            <thead>
              <tr>
                <th>Builder Address</th>
                <th>Milestones Paid</th>
                <th>Vaults Completed</th>
                <th>Total Earned</th>
                <th>Disputes (W / L)</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.builders ?? []).map((b) => (
                <tr key={b.address}>
                  <td className="mono">{b.address}</td>
                  <td>{b.milestonesCompleted}</td>
                  <td>{b.vaultsCompleted}</td>
                  <td className="mono" style={{ color: '#6ee7b7', fontWeight: 700 }}>
                    {formatGnot(b.totalEarnedUgnot)}
                  </td>
                  <td className="mono">
                    {b.disputesWon} / {b.disputesLost}
                  </td>
                </tr>
              ))}
              {(!stats?.builders || stats.builders.length === 0) && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No settled builder payouts yet on this realm.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'rpc' && (
        <div className="panel">
          <h2 style={{ fontSize: '1.05rem', marginBottom: 8 }}>
            Live ABCI <code>vm/qrender</code> Output from <code>{DEFAULT_CHAIN_ID}</code>
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: 14 }}>
            Queried live in real time from <code>{rpcUrl}</code> for realm <code>{realmPath}</code>.
          </p>
          <pre className="code-block" style={{ maxHeight: 480, color: '#e2e8f0' }}>
            {rawMarkdown || '(Empty response — deploy realm or click Refresh RPC)'}
          </pre>
        </div>
      )}
    </div>
  );
}
