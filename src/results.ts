import type { SimulationResult, WithdrawalMode } from "../shared/simulation";

export const MODES = {
  balance: "按年初资产提取",
  fixed: "按固定基数提取",
} satisfies Record<WithdrawalMode, string>;

export const FIRE_LINES = [
  { value: 7_000_000, label: "700万", description: "个人上岸", color: "#65d5a4" },
  { value: 10_000_000, label: "1000万", description: "家庭上岸", color: "#85bbff" },
  { value: 20_000_000, label: "2000万", description: "两娃中产", color: "#efc078" },
  { value: 40_000_000, label: "4000万", description: "一线封顶", color: "#f39aad" },
];

const currency = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });

export function money(amount: number) {
  if (Math.abs(amount) >= 1e8) return (amount / 1e8).toFixed(2) + "亿";
  if (Math.abs(amount) >= 1e4) return (amount / 1e4).toFixed(1) + "万";
  return currency.format(Math.round(amount));
}

export function multiple(assets: number, invested: number) {
  const ratio = assets / invested;
  return (Number.isFinite(ratio) ? ratio : 0).toFixed(2) + "x";
}

export function annualRows(result: SimulationResult, mode: WithdrawalMode) {
  const plan = result.scenarios[mode];
  const reached = new Set<number>();
  const rows = Array.from({ length: result.displayYears }, (_, index) => {
    const year = index + 1;
    const assets = plan.assets[year * 12];
    const invested = result.invested[year * 12];
    const milestones = FIRE_LINES.filter(({ value }) => assets >= value && !reached.has(value));
    for (const milestone of milestones) reached.add(milestone.value);
    return { year, assets, invested, withdrawal: plan.withdrawals[year], milestones };
  });

  return {
    rows,
    reached: FIRE_LINES.filter(({ value }) => reached.has(value)).map(({ label }) => label),
    unreached: FIRE_LINES.filter(({ value }) => !reached.has(value)).map(({ label }) => label),
  };
}
