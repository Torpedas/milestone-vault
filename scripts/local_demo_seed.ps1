# Starts a local gnodev node with our MilestoneVault workspace, seeds 4 real on-chain vaults,
# and verifies live gnoweb + ABCI vm/qrender JSON output.
$ErrorActionPreference = 'Continue'
$env:PATH = "C:\Users\Maxim\.local\go\bin;C:\Users\Maxim\.local\bin;$env:PATH"

$RPC = "http://127.0.0.1:26657"
$CHAIN_ID = "dev"
$PASS = "milestonevault2026"

$SPONSOR_ADDR  = "g1p8ssx7g7fz268k6jc0krpu9enuen4hjvf4599j"
$BUILDER_ADDR  = "g1gjs7xaska72wrldac6zsfvndr3clxg4vw0860r"
$ARBITER1_ADDR = "g1qnvkm227z73r9zt8ucqkguz5gqcgfpgxg944ac"
$ARBITER2_ADDR = "g1jqfdqsv7wtnlt5d8q4na72puvk85wyk4qgt0yk"
$ARBITER3_ADDR = "g1awsxxt24vt2k3rjva4g7g7ar6uut0cztmyy2me"
$ARBITERS_CSV  = "$ARBITER1_ADDR,$ARBITER2_ADDR,$ARBITER3_ADDR"

$ESCROW_PKG = "gno.land/p/$SPONSOR_ADDR/escrowmath"
$REALM_PKG  = "gno.land/r/$SPONSOR_ADDR/milestonevault"
$ROOT       = "C:\Users\Maxim\.gemini\antigravity\scratch\milestone-vault"

function Run-GnoKey {
    param([string[]]$ArgsList)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "C:\Users\Maxim\.local\bin\gnokey.exe"
    $psi.Arguments = (($ArgsList | ForEach-Object {
        if ($_ -match '[\s"|]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ }
    }) -join ' ')
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.UseShellExecute = $false
    $p = New-Object System.Diagnostics.Process
    $p.StartInfo = $psi
    [void]$p.Start()
    $p.StandardInput.Write("$PASS`n")
    $p.StandardInput.Close()
    $stdout = $p.StandardOutput.ReadToEnd()
    $stderr = $p.StandardError.ReadToEnd()
    $p.WaitForExit()
    if ($stdout) { Write-Output $stdout.Trim() }
    if ($p.ExitCode -ne 0) {
        Write-Output "[stderr] $($stderr.Trim())"
        throw "gnokey failed ($($p.ExitCode))"
    }
}

Write-Output "=== Seeding Vault #1 (COMPLETED, 3 GNOT) on local gnodev ==="
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","CreateVault","--args","Onyx Sub-Realm Event Indexer","--args","Build a deterministic Go/TypeScript indexer streaming cur.Sub escrow events from onyx-1.","--args","Schema & Architecture Spec|Event Streamer & Unit Tests","--args","1000000,2000000","--args",$ARBITERS_CSV,"--args","1500","--send","3000000ugnot","--gas-fee","1000000ugnot","--gas-wanted","15000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","ApplyForVault","--args","1","--args","Full-stack Gno engineer ready to deliver indexer with 100% test coverage.","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_builder")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","AssignBuilder","--args","1","--args",$BUILDER_ADDR,"--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","SubmitMilestone","--args","1","--args","1","--args","https://github.com/milestonevault/indexer/releases/tag/v0.1-spec","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_builder")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","ApproveMilestone","--args","1","--args","1","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","SubmitMilestone","--args","1","--args","2","--args","https://github.com/milestonevault/indexer/releases/tag/v1.0.0","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_builder")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","ApproveMilestone","--args","1","--args","2","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")

Write-Output "=== Seeding Vault #2 (ACTIVE, 5 GNOT) on local gnodev ==="
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","CreateVault","--args","Cross-Realm Treasury SDK & MCP Adapter","--args","Composable Gno package + MCP adapter enabling AI agents to inspect and verify milestone escrows.","--args","Pure Package Design|MCP Read/Query Bridge|Testnet Integration & Docs","--args","1500000,2000000,1500000","--args",$ARBITERS_CSV,"--args","2000","--send","5000000ugnot","--gas-fee","1000000ugnot","--gas-wanted","15000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","AssignBuilder","--args","2","--args",$BUILDER_ADDR,"--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","SubmitMilestone","--args","2","--args","1","--args","https://github.com/milestonevault/mcp-sdk/commit/7a9f21c","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_builder")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","ApproveMilestone","--args","2","--args","1","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","SubmitMilestone","--args","2","--args","2","--args","https://github.com/milestonevault/mcp-sdk/pull/14","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_builder")

Write-Output "=== Seeding Vault #3 (DISPUTED, 2 GNOT, 1/3 Arbiter Vote) on local gnodev ==="
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","CreateVault","--args","Security Invariant Fuzzing Suite","--args","Property-based fuzzer validating sub-realm escrow conservation and quorum transitions.","--args","Fuzz Harness|Final Audit Report","--args","1000000,1000000","--args",$ARBITERS_CSV,"--args","1000","--send","2000000ugnot","--gas-fee","1000000ugnot","--gas-wanted","15000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","AssignBuilder","--args","3","--args",$BUILDER_ADDR,"--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","SubmitMilestone","--args","3","--args","1","--args","https://github.com/milestonevault/fuzzer/pull/4","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_builder")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","OpenDispute","--args","3","--args","1","--args","Requesting arbiter review on deadlock edge-case coverage","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","VoteDispute","--args","3","--args","RELEASE","--gas-fee","1000000ugnot","--gas-wanted","12000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_arbiter1")

Write-Output "=== Seeding Vault #4 (OPEN, 4 GNOT) on local gnodev ==="
Run-GnoKey @("maketx","call","--pkgpath",$REALM_PKG,"--func","CreateVault","--args","DAO Grant Analytics & CSV Tax Exporter","--args","Open bounty for building a Gno.land treasury grant exporter supporting MilestoneVault events.","--args","ABCI Event Parser|React Export Dashboard","--args","2000000,2000000","--args",$ARBITERS_CSV,"--args","3000","--send","4000000ugnot","--gas-fee","1000000ugnot","--gas-wanted","15000000","--broadcast","--chainid",$CHAIN_ID,"--remote",$RPC,"--insecure-password-stdin","mv_sponsor")

Write-Output "=== ALL 4 LIVE VAULTS SEEDED ON GNODEV! ==="
gnokey query "vm/qrender" -data "$REALM_PKG`:api/stats" --remote $RPC
