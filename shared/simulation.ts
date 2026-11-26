export interface Contribution {
  monthly: number;
  years: number;
}

export interface SimulationInput {
  annualRate: number;
  displayYears: number;
  initial: number;
  withdrawalRate: number;
  fixedBase: number | null;
  segments: Contribution[];
}

export type WithdrawalMode = "balance" | "fixed";

export interface Scenario {
  assets: number[];
  withdrawals: Record<number, number>;
  xirr: number;
}

export interface SimulationResult {
  displayYears: number;
  annualRate: number;
  invested: number[];
  scenarios: Record<WithdrawalMode, Scenario>;
  fixedBase: number | null;
  withdrawalRate: number;
}

interface CashFlow {
  month: number;
  amount: number;
}

interface WorkingScenario {
  assets: number[];
  withdrawals: Record<number, number>;
  flows: CashFlow[];
}

export const MAX_DISPLAY_YEARS = 50;
const MAX_CONTRIBUTION_MONTHS = 6000;
const MODES: WithdrawalMode[] = ["balance", "fixed"];

function number(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new RangeError(`${field}须为有限数字。`);
  return value;
}

export function parseSimulationInput(value: unknown): SimulationInput {
  if (typeof value !== "object" || value === null) throw new RangeError("模拟参数格式错误。");
  const input = value as Record<string, unknown>;
  const displayYears = number(input.displayYears, "显示年数");
  if (!Number.isInteger(displayYears) || displayYears < 1 || displayYears > MAX_DISPLAY_YEARS) {
    throw new RangeError(`显示年数须为 1 至 ${MAX_DISPLAY_YEARS} 的整数。`);
  }
  if (!Array.isArray(input.segments)) throw new RangeError("投入分段格式错误。");
  let contributionMonths = 0;
  const segments = input.segments.map((segment, index) => {
    if (typeof segment !== "object" || segment === null) throw new RangeError(`第 ${index + 1} 段格式错误。`);
    const monthly = number(segment.monthly, `第 ${index + 1} 段月投金额`);
    const years = number(segment.years, `第 ${index + 1} 段持续年数`);
    contributionMonths += Math.max(0, Math.round(years * 12));
    if (contributionMonths > MAX_CONTRIBUTION_MONTHS) throw new RangeError("投入总期限须在 500 年内。");
    return { monthly, years };
  });
  return {
    annualRate: number(input.annualRate, "真实翻倍年化"),
    displayYears,
    initial: number(input.initial, "初始本金"),
    withdrawalRate: number(input.withdrawalRate, "年提取率"),
    fixedBase: input.fixedBase === null ? null : number(input.fixedBase, "固定提取基数"),
    segments,
  };
}

function cashFlowXirr(flows: CashFlow[], endAsset: number, endMonth: number) {
  const cashFlows = [...flows, { month: endMonth, amount: endAsset }];
  const npv = (rate: number) => cashFlows.reduce(
    (sum, flow) => sum + flow.amount / Math.pow(1 + rate, flow.month / 12), 0,
  );

  let rate = 0.1;
  for (let iteration = 0; iteration < 100; iteration++) {
    const value = npv(rate);
    const slope = (npv(rate + 1e-6) - value) / 1e-6;
    if (Math.abs(slope) < 1e-9) break;
    const next = rate - value / slope;
    if (!Number.isFinite(next)) break;
    const converged = Math.abs(next - rate) < 1e-8;
    rate = next;
    if (converged) break;
  }
  if (!Number.isFinite(rate) || rate <= -0.99 || npv(rate) > 1) {
    let low = -0.99;
    let high = 10;
    for (let iteration = 0; iteration < 200; iteration++) {
      const mid = (low + high) / 2;
      if (mid === low || mid === high) break;
      if (npv(mid) > 0) low = mid;
      else high = mid;
    }
    rate = (low + high) / 2;
  }
  return rate;
}

function monthlyGrowth(initial: number, deposits: number[], displayMonths: number, annualRate: number) {
  const calibrationMonths = deposits.length || displayMonths;
  const target = Math.pow(1 + annualRate / 100, calibrationMonths / 12);

  function accumulationRatio(rate: number) {
    let balance = initial;
    let cost = initial;
    for (let month = 0; month < calibrationMonths; month++) {
      const contribution = deposits[month] ?? 0;
      balance = (balance + contribution) * (1 + rate);
      cost += contribution;
    }
    return cost > 0 ? balance / cost : 0;
  }

  let low = Math.pow(1.001, 1 / 12) - 1;
  let high = Math.pow(8, 1 / 12) - 1;
  for (let iteration = 0; iteration < 200; iteration++) {
    const mid = (low + high) / 2;
    if (mid === low || mid === high) break;
    if (accumulationRatio(mid) < target) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function simulate(input: SimulationInput): SimulationResult {
  const { initial, displayYears, annualRate } = input;
  const months = displayYears * 12;
  const deposits: number[] = [];
  for (const segment of input.segments) {
    const length = Math.round(segment.years * 12);
    for (let month = 0; month < length; month++) deposits.push(segment.monthly);
  }
  const growth = monthlyGrowth(initial, deposits, months, annualRate);
  const withdrawalRate = Math.min(100, Math.max(0, input.withdrawalRate)) / 100;
  let fixedBase = input.fixedBase === null ? null : Math.max(0, input.fixedBase);
  const start = (): WorkingScenario => ({
    assets: [initial], withdrawals: {}, flows: initial > 0 ? [{ month: 0, amount: -initial }] : [],
  });
  const working = { balance: start(), fixed: start() };
  const invested = [initial];

  for (let month = 0; month < months; month++) {
    const contribution = deposits[month] ?? 0;
    invested.push(invested[month] + contribution);
    const withdraw = month > 0 && month % 12 === 0 && month >= deposits.length;
    if (withdraw && fixedBase === null) fixedBase = Math.max(0, working.fixed.assets[month]);

    for (const mode of MODES) {
      const scenario = working[mode];
      let balance = scenario.assets[month];
      if (withdraw) {
        const available = Math.max(0, balance);
        const base = mode === "fixed" ? fixedBase ?? 0 : available;
        const paid = Math.min(available, base * withdrawalRate);
        balance -= paid;
        scenario.withdrawals[month / 12 + 1] = paid;
        if (paid > 0) scenario.flows.push({ month, amount: paid });
      }
      if (contribution > 0) scenario.flows.push({ month, amount: -contribution });
      scenario.assets.push((balance + contribution) * (1 + growth));
    }
  }

  function finalize({ assets, withdrawals, flows }: WorkingScenario): Scenario {
    const xirr = cashFlowXirr(flows, assets[months], months);
    if (!assets.every(Number.isFinite) || !Number.isFinite(xirr)) throw new RangeError("金额或收益率过大，请调低后重试。");
    return { assets, withdrawals, xirr };
  }
  if (!invested.every(Number.isFinite)) throw new RangeError("累计投入过大，请调低后重试。");
  return {
    displayYears, annualRate, invested, fixedBase, withdrawalRate,
    scenarios: { balance: finalize(working.balance), fixed: finalize(working.fixed) },
  };
}
