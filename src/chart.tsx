import { useEffect, useRef } from "react";
import { init, use } from "echarts/core";
import type { ComposeOption, EChartsType } from "echarts/core";
import { LineChart } from "echarts/charts";
import type { LineSeriesOption } from "echarts/charts";
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import type { GridComponentOption, LegendComponentOption, TooltipComponentOption } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { SimulationResult, WithdrawalMode } from "../shared/simulation";
import { FIRE_LINES, MODES, money } from "./results";

use([LineChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);

type Option = ComposeOption<LineSeriesOption | GridComponentOption | LegendComponentOption | TooltipComponentOption>;

function chartOptions(result: SimulationResult, mode: WithdrawalMode): Option {
  const chosen = result.scenarios[mode];
  const comparisonMode = mode === "fixed" ? "balance" : "fixed";
  const compares = Object.keys(chosen.withdrawals).length > 0;
  const comparison = compares ? result.scenarios[comparisonMode].assets : [];
  const peak = Math.max(0, ...chosen.assets, ...comparison);
  const assetLabel = compares ? MODES[mode] : "资产总值";
  const index = chosen.assets.map((_, month) => (month / 12).toFixed(2));
  const dollars = {
    assets: "#85b7ff", comparison: "#d1a4fb", invested: "#efbe71", gains: "#6cd6a6",
    muted: "#a0afc4", line: "#314055",
  };
  const series: LineSeriesOption[] = [{
    name: assetLabel, type: "line", data: chosen.assets, showSymbol: false, z: 3,
    lineStyle: { width: 2.5, color: dollars.assets }, itemStyle: { color: dollars.assets },
    markLine: {
      silent: true, symbol: "none",
      label: { position: "insideEndTop", color: "#dce7f7", fontSize: 11, formatter: "{b}" },
      data: FIRE_LINES.filter(({ value }) => value <= peak * 1.5).map((line, index) => ({
        yAxis: line.value, name: `${line.label} · ${line.description}`,
        label: { position: index % 2 === 0 ? "insideStartTop" : "insideEndTop" },
        lineStyle: { color: line.color, type: "dashed", width: 1.2, opacity: 0.85 },
      })),
    },
  }];
  if (compares) series.push({
    name: MODES[comparisonMode], type: "line", data: comparison, showSymbol: false, z: 2,
    lineStyle: { color: dollars.comparison, width: 2, type: "dashed" }, itemStyle: { color: dollars.comparison },
  });
  series.push({
    name: "累计投入", type: "line", data: result.invested, showSymbol: false, z: 2,
    lineStyle: { color: dollars.invested, width: 2 }, itemStyle: { color: dollars.invested },
    areaStyle: { color: "#efbe7119" },
  }, {
    name: "收益", type: "line", data: chosen.assets.map((asset, i) => +(asset - result.invested[i]).toFixed(2)),
    showSymbol: false, z: 1,
    lineStyle: { color: dollars.gains, width: 1.5, type: "dashed" }, itemStyle: { color: dollars.gains },
  });

  return {
    animation: false,
    grid: { left: 9, right: 13, top: 39, bottom: 17, containLabel: true },
    legend: { type: "scroll", top: 0, left: 0, right: 0, textStyle: { color: dollars.muted },
      pageTextStyle: { color: dollars.muted }, pageIconColor: dollars.assets },
    tooltip: {
      trigger: "axis", confine: true, renderMode: "richText",
      backgroundColor: "#182332", borderColor: dollars.line, textStyle: { color: "#e6edf8" },
      formatter: (params) => {
        const points = Array.isArray(params) ? params : [params];
        if (!points.length) return "";
        return [`第 ${Number(points[0].name).toFixed(1)} 年`,
          ...points.map(({ seriesName, value }) => `${seriesName}：${money(Number(value))} 元`)].join("\n");
      },
    },
    xAxis: {
      type: "category", data: index, boundaryGap: false, axisTick: { show: false },
      axisLine: { lineStyle: { color: dollars.line } },
      axisLabel: { color: dollars.muted, hideOverlap: true,
        interval: (i) => i % (result.displayYears > 25 ? 60 : result.displayYears > 10 ? 36 : 12) === 0,
        formatter: (value) => Number(value) + "年" },
    },
    yAxis: {
      type: "value", axisLabel: { color: dollars.muted, formatter: (value) => money(Number(value)) },
      splitLine: { lineStyle: { color: dollars.line } },
    },
    series,
  };
}

export function SimulationChart({ result, mode }: { result: SimulationResult; mode: WithdrawalMode }) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<EChartsType | null>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const instance = init(element, null, { renderer: "canvas" });
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(element);
    return () => { observer.disconnect(); instance.dispose(); chart.current = null; };
  }, []);

  useEffect(() => {
    chart.current?.setOption(chartOptions(result, mode), { replaceMerge: ["series"] });
  }, [result, mode]);

  return <div className="chart" ref={container} role="img" aria-label="资产、投入和收益随时间变化的曲线，逐年数据见下表" />;
}
