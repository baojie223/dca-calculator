import { lazy, StrictMode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SimulationInput, SimulationResult, WithdrawalMode } from "../shared/simulation";
import { Parameters } from "./parameters";
import type { ParameterProps, Segment, Settings } from "./parameters";
import { MODES, annualRows, money, multiple } from "./results";
import "./styles.css";

const Chart = lazy(() => import("./chart").then(({ SimulationChart }) => ({ default: SimulationChart })));
const DEFAULTS: Settings = { annualRate: "11", displayYears: "20", initial: "0", withdrawalRate: "4", fixedBase: "" };
const INITIAL_SEGMENTS: Segment[] = [{ id: 0, monthly: "30000", years: "5" }, { id: 1, monthly: "40000", years: "5" }];
const numeric = (value: string) => Number(value) || 0;

function Results({ result, mode }: { result: SimulationResult; mode: WithdrawalMode }) {
  const scenario = result.scenarios[mode];
  const end = result.displayYears * 12;
  const asset = scenario.assets[end];
  const invested = result.invested[end];
  const { rows, reached, unreached } = annualRows(result, mode);
  const metrics = [
    { name: "期末资产（元）", value: money(asset), tone: "emphasis" },
    { name: "累计投入（元）", value: money(invested) },
    { name: "总收益（元）", value: money(asset - invested), tone: asset >= invested ? "positive" : "negative" },
    { name: "总倍数", value: multiple(asset, invested) },
    { name: "XIRR（资金效率年化）", value: `${(scenario.xirr * 100).toFixed(2)}%`, tone: "emphasis" },
    { name: "真实翻倍年化（输入）", value: `${result.annualRate.toFixed(1)}%` },
  ];
  return <>
    <Card className="overview">
      <header className="card-content result-heading">
        <h2>模拟结果</h2>
        <p className="muted-copy">{result.displayYears} 年 · {MODES[mode]}</p>
      </header>
      <div className="card-content">
        <dl className="metrics">
          {metrics.map(({ name, value, tone }) => <div className="metric" key={name}>
            <dt>{name}</dt><dd className={tone}>{value}</dd>
          </div>)}
        </dl>
      </div>
    </Card>
    <Card>
      <h2 className="card-content">资产曲线</h2>
      <div className="card-content chart-card">
        <Suspense fallback={<Skeleton className="chart" aria-label="加载资产曲线" />}>
          <Chart result={result} mode={mode} />
        </Suspense>
      </div>
    </Card>
    <Card>
      <h2 className="card-content">逐年明细</h2>
      <div className="card-content annual-content">
        <div className="year-table">
          <Table aria-label="逐年明细" scrollLabel="逐年明细">
            <TableHeader><TableRow>
              {["年末", "累计投入（元）", "资产总值（元）", "收益（元）", "当年生活费（元）", "倍数"].map((label) =>
                <TableHead key={label} scope="col">{label}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody>{rows.map((row) => <TableRow key={row.year} className={row.milestones.length ? "goal-row" : undefined}>
              <TableCell><div className="year-title">第 {row.year} 年 <Milestones milestones={row.milestones} /></div></TableCell>
              <TableCell>{money(row.invested)}</TableCell><TableCell>{money(row.assets)}</TableCell>
              <TableCell className={row.assets >= row.invested ? "positive" : "negative"}>{money(row.assets - row.invested)}</TableCell>
              <TableCell className={row.withdrawal === undefined ? "subtle" : "withdrawal"}>{row.withdrawal === undefined ? "投入期" : money(row.withdrawal)}</TableCell>
              <TableCell>{multiple(row.assets, row.invested)}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div>
        <div className="year-cards" aria-label="逐年明细">
          {rows.map((row) => <Card size="sm" className="year-card" key={row.year}>
            <div className="year-card-heading"><h3>第 {row.year} 年</h3><strong>{money(row.assets)} 元</strong></div>
            <Milestones milestones={row.milestones} />
            <details>
              <summary>查看收支明细</summary>
              <dl className="year-fields">
                <div><dt>累计投入（元）</dt><dd>{money(row.invested)}</dd></div>
                <div><dt>收益（元）</dt><dd>{money(row.assets - row.invested)}</dd></div>
                <div><dt>当年生活费（元）</dt><dd>{row.withdrawal === undefined ? "投入期" : money(row.withdrawal)}</dd></div>
                <div><dt>倍数</dt><dd>{multiple(row.assets, row.invested)}</dd></div>
              </dl>
            </details>
          </Card>)}
        </div>
        <p className="muted-copy" aria-label="FIRE 档位">
          {unreached.length ? `已触达 ${reached.join("、") || "无"}。${result.displayYears} 年内未触达 ${unreached.join("、")}。`
            : "四档 FIRE 线均已在首次触达的年份标出。"}
        </p>
      </div>
    </Card>
  </>;
}

function Milestones({ milestones }: { milestones: ReturnType<typeof annualRows>["rows"][number]["milestones"] }) {
  return milestones.length ? <span className="milestones">{milestones.map(({ value, label, color }) =>
    <Badge variant="outline" key={value} style={{ color }} title="首次触达的 FIRE 档位">{label}</Badge>)}</span> : null;
}

function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [segments, setSegments] = useState(INITIAL_SEGMENTS);
  const [mode, setMode] = useState<WithdrawalMode>("balance");
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const nextId = useRef(INITIAL_SEGMENTS.length);

  const input = useMemo<SimulationInput>(() => ({
    annualRate: numeric(settings.annualRate),
    displayYears: Math.max(1, Number.parseInt(settings.displayYears, 10) || 10),
    initial: numeric(settings.initial),
    withdrawalRate: numeric(settings.withdrawalRate),
    fixedBase: settings.fixedBase === "" ? null : numeric(settings.fixedBase),
    segments: segments.map((segment) => ({ monthly: numeric(segment.monthly), years: numeric(segment.years) })),
  }), [settings, segments]);

  useEffect(() => {
    setPending(true);
    setError("");
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch("/api/simulate", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input), signal: controller.signal,
          });
          if (!response.ok) {
            const payload = await response.json().catch(() => null);
            throw new Error(typeof payload?.error === "string" ? payload.error : "无法计算，请重试。");
          }
          const next: SimulationResult = await response.json();
          if (!controller.signal.aborted) setResult(next);
        } catch (failure) {
          if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "本次模拟失败。");
        } finally {
          if (!controller.signal.aborted) setPending(false);
        }
      })();
    }, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [input, retry]);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 760px)");
    const closeOnDesktop = () => { if (!mobile.matches) setOpen(false); };
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, []);

  const parameters: ParameterProps = {
    settings, segments, mode, result,
    change: (key, value) => setSettings((previous) => ({ ...previous, [key]: value })),
    changeMode: setMode,
    changeSegment: (id, key, value) => setSegments((previous) => previous.map((segment) =>
      segment.id === id ? { ...segment, [key]: value } : segment)),
    addSegment: () => {
      const id = nextId.current++;
      setSegments((previous) => [...previous, { id, monthly: "30000", years: "5" }]);
    },
    removeSegment: (id) => setSegments((previous) => previous.filter((segment) => segment.id !== id)),
  };

  const notice = error && <Alert variant="destructive" className="simulation-alert">
    <AlertDescription>{error}{result && " 当前显示上次成功的结果。"}</AlertDescription>
    <Button variant="outline" type="button" size="sm" onClick={() => setRetry((previous) => previous + 1)}>重试</Button>
  </Alert>;

  return <>
    <header className="site-header">
      <div className="header-inner">
        <div className="identity">
          <h1>定投资产曲线计算器</h1>
          <p>分段月投、月度复利和退休提取</p>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button className="mobile-parameters touch" type="button" />}>调整参数</SheetTrigger>
          <SheetContent side="bottom" className="parameters-sheet" showCloseButton={false}>
            <SheetHeader>
              <SheetTitle>调整参数</SheetTitle>
              <SheetDescription className="sr-only">调整定投金额、分段和退休提取方式。</SheetDescription>
            </SheetHeader>
            <div className="sheet-fields">
              {notice}
              <Parameters {...parameters} />
            </div>
            <SheetFooter><SheetClose render={<Button className="touch" />}>查看结果</SheetClose></SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
    </header>
    <main className="layout">
      <aside className="desktop-parameters" aria-label="模拟参数"><Parameters {...parameters} /></aside>
      <section className="result-stack" aria-label="模拟结果" aria-busy={pending}>
        <p className="sr-only" role="status">{pending ? "正在计算模拟结果。" : result && !error ? "模拟结果已更新。" : ""}</p>
        {notice}
        {result ? <Results result={result} mode={mode} /> : pending && <div className="result-stack" aria-hidden="true">
          <Skeleton className="summary-skeleton" /><Skeleton className="chart" />
        </div>}
      </section>
    </main>
  </>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
