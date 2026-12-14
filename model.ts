// Token launch radar model.
//
// Implied value = TVL x peer multiple x growth x maturity x breadth.
// The peer multiple is not invented: it is the median market-cap / TVL
// ratio of protocols in the same snapshot category whose token already
// trades (falling back to the global median when a category has fewer
// than three traded peers). Growth uses the 7-day TVL change, maturity
// rewards time run with no token recorded, breadth counts chains.

export interface Protocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
}

export interface Row {
  slug: string;
  name: string;
  rank: number;
  implied_value_usd: number;
  farm_steps: string[];
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_years: number;
  multiple: number;
  score: number;
  watchlist: boolean;
  tier: string;
}

const EXCLUDED = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking',
  'Restaked BTC', 'CEX', 'Staking Pool', 'Stablecoin Wrapper',
]);

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function peerMultiples(snap: Snapshot): Map<string, number> {
  const byCat = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of snap.protocols) {
    if (p.mcap_usd && p.tvl_usd > 0 && (p.gecko_id || p.symbol)) {
      const r = clamp(p.mcap_usd / p.tvl_usd, 0.02, 3);
      all.push(r);
      const cat = p.category ?? 'Other';
      if (!byCat.has(cat)) byCat.set(cat, []);
      byCat.get(cat)!.push(r);
    }
  }
  const global = median(all);
  const out = new Map<string, number>();
  for (const [cat, xs] of byCat) {
    out.set(cat, xs.length >= 3 ? median(xs) : global);
  }
  out.set('__global__', global);
  return out;
}

function ageYears(listed: string | null, asOf: string): number {
  if (!listed) return 1;
  const ms = Date.parse(asOf) - Date.parse(listed);
  return clamp(ms / (365.25 * 86400e3), 0, 8);
}

export function impliedValue(p: Protocol, snap: Snapshot, mult: Map<string, number>): number {
  const m = mult.get(p.category ?? 'Other') ?? mult.get('__global__')!;
  const growth = 1 + clamp(p.change_7d ?? 0, -25, 25) * 0.008;
  const age = ageYears(p.listed_at, snap.as_of);
  const maturity = 0.8 + 0.2 * (1 - Math.exp(-age / 1.5));
  const breadth = 1 + 0.02 * Math.min(Math.max(p.chains.length - 1, 0), 5);
  return Math.max(1000, Math.round(p.tvl_usd * m * growth * maturity * breadth));
}

function radarScore(p: Protocol, snap: Snapshot, value: number): number {
  const size = clamp((Math.log10(Math.max(p.tvl_usd, 1)) - 6.7) / 2.8, 0, 1);
  const growth = clamp(((p.change_7d ?? 0) + 15) / 40, 0, 1);
  const age = clamp(ageYears(p.listed_at, snap.as_of) / 3, 0, 1);
  const breadth = clamp(p.chains.length / 6, 0, 1);
  const ratio = clamp(Math.log10(value / Math.max(p.tvl_usd, 1)) + 1, 0, 1);
  return Math.round(100 * (0.34 * size + 0.22 * growth + 0.18 * age + 0.12 * breadth + 0.14 * ratio));
}

const money = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1e3)}K`;

function farmSteps(p: Protocol, value: number): string[] {
  const chain = p.chains[0] ?? 'its main chain';
  const cat = (p.category ?? 'DeFi').toLowerCase();
  const big = p.tvl_usd >= 2.5e8;
  const deposit = big ? '$2,000-$10,000' : p.tvl_usd >= 5e7 ? '$500-$2,000' : '$100-$500';
  const act: Record<string, string> = {
    lending: `Supply a stablecoin or ETH as collateral on ${p.name} (${chain}) and borrow a small amount against it, keeping health factor above 1.5; two-sided usage usually counts double.`,
    dex: `Provide liquidity to a ${p.name} pool on ${chain} and route a few swaps through it each week; volume plus LP time is the classic points recipe.`,
    'risk curators': `Deposit into a ${p.name}-curated vault on ${chain}; curator vaults track depositor balances over time, so leave it parked rather than hopping.`,
    rwa: `Buy and hold a ${p.name} tokenised-asset position on ${chain} through a full yield cycle; RWA points typically reward holding duration, not churn.`,
    restaking: `Restake ETH or an LST through ${p.name} on ${chain} and delegate to an operator; restaking points accrue per day of secured value.`,
    'basis trading': `Run a small delta-neutral basis position on ${p.name} (${chain}) for several weeks; funding-rate products reward sustained open interest.`,
    yield: `Deposit into a ${p.name} yield vault on ${chain} and compound weekly; vault share balance over time is what snapshots measure.`,
    'onchain capital allocator': `Allocate into a ${p.name} strategy vault on ${chain} and stay through at least one rebalance; allocator points favour sticky capital.`,
    cdp: `Mint the ${p.name} stablecoin against collateral on ${chain} and hold or LP it; CDP issuers reward minters who keep debt open.`,
    chain: `Bridge a working balance to ${p.name} and use its native apps weekly (swap, lend, mint); chain airdrops reward active wallets, not idle bridges.`,
    'collateral markets': `Post collateral and borrow on ${p.name} (${chain}), then repay and repeat monthly; collateral-market points track both sides.`,
    'governance incentives': `Participate in ${p.name} governance or incentive campaigns on ${chain} and claim every epoch; unclaimed rewards often forfeit eligibility.`,
    payments: `Route real payments through ${p.name} on ${chain} weekly; payment protocols reward transaction count and distinct counterparties.`,
    insurance: `Buy or underwrite a small ${p.name} cover position on ${chain}; insurance points reward capital at risk over time.`,
  };
  const core = act[cat] ??
    `Deposit into ${p.name} on ${chain} and use its core ${cat} product weekly; sustained, genuine usage is what pre-token snapshots reward.`;
  return [
    `Set up a fresh wallet, fund it on ${chain} with ${deposit} plus gas, and keep this wallet dedicated to ${p.name} so its history stays clean and attributable.`,
    core,
    `Hold the position for at least 8-12 weeks without withdrawing; ${p.name} records no token yet, and implied value here is ${money(value)}, so time-in-protocol is the cheapest multiplier.`,
    `Add one second action monthly (a swap, a vote, a referral or a testnet task if offered) and keep total gas spend under 2% of the deposit so farming stays profitable.`,
    `Watch ${p.name} announcements weekly; if a token or points programme is announced, snapshot-proof your balance by not moving funds until eligibility rules are published.`,
  ];
}

export function buildBoard(snap: Snapshot, targetRows = 220): Row[] {
  const mult = peerMultiples(snap);
  const watch = new Set(snap.watchlist);
  const eligible = snap.protocols.filter((p) => {
    if (watch.has(p.slug)) return true;
    if (p.gecko_id || p.symbol) return false;
    if (p.category && EXCLUDED.has(p.category)) return false;
    if (/\b(wrapped|staked|staking)\b/i.test(p.name)) return false;
    if (/\s(v\d|2\.0|3\.0)$/i.test(p.name)) return false; // version of a traded protocol
    return p.tvl_usd >= 5e6;
  });
  const scored = eligible.map((p) => ({ p, value: impliedValue(p, snap, mult) }));
  scored.sort((a, b) => b.value - a.value || a.p.slug.localeCompare(b.p.slug));
  const picked: typeof scored = [];
  const seen = new Set<string>();
  for (const s of scored) {
    if (watch.has(s.p.slug)) { picked.push(s); seen.add(s.p.slug); }
  }
  for (const s of scored) {
    if (picked.length >= targetRows) break;
    if (!seen.has(s.p.slug)) { picked.push(s); seen.add(s.p.slug); }
  }
  picked.sort((a, b) => b.value - a.value || a.p.slug.localeCompare(b.p.slug));
  return picked.map((s, i) => ({
    slug: s.p.slug,
    name: s.p.name,
    rank: i + 1,
    implied_value_usd: s.value,
    farm_steps: farmSteps(s.p, s.value),
    category: s.p.category ?? 'Other',
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    listed_at: s.p.listed_at,
    age_years: Math.round(ageYears(s.p.listed_at, snap.as_of) * 10) / 10,
    multiple: Math.round((mult.get(s.p.category ?? 'Other') ?? mult.get('__global__')!) * 1000) / 1000,
    score: radarScore(s.p, snap, s.value),
    watchlist: watch.has(s.p.slug),
    tier: s.value >= 5e8 ? 'S' : s.value >= 1.5e8 ? 'A' : s.value >= 4e7 ? 'B' : 'C',
  }));
}

export function tradedReference(snap: Snapshot): object[] {
  return snap.protocols
    .filter((p) => (p.gecko_id || p.symbol) && p.mcap_usd)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0))
    .slice(0, 30)
    .map((p) => ({
      slug: p.slug, name: p.name, symbol: p.symbol, category: p.category ?? 'Other',
      tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd,
      ratio: Math.round(clamp((p.mcap_usd ?? 0) / Math.max(p.tvl_usd, 1), 0, 99) * 1000) / 1000,
    }));
}
