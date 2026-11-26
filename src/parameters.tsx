import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { MAX_DISPLAY_YEARS } from "../shared/simulation";
import type { SimulationResult, WithdrawalMode } from "../shared/simulation";
import { money } from "./results";

export interface Settings {
  annualRate: string;
  displayYears: string;
  initial: string;
  withdrawalRate: string;
  fixedBase: string;
}
export interface Segment {
  id: number;
  monthly: string;
  years: string;
}

function NumberField({ label, value, onChange, min, max, step, placeholder }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: number;
  min?: number;
  max?: number;
  placeholder?: string;
}) {
  const id = useId();
  return <div className="field">
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} className="number-input" type="number"
      inputMode={min == null ? undefined : step === 1 ? "numeric" : "decimal"}
      value={value} min={min} max={max} step={step} placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)} />
  </div>;
}

export interface ParameterProps {
  settings: Settings;
  segments: Segment[];
  mode: WithdrawalMode;
  result: SimulationResult | null;
  change: (key: keyof Settings, value: string) => void;
  changeMode: (mode: WithdrawalMode) => void;
  changeSegment: (id: number, key: "monthly" | "years", value: string) => void;
  addSegment: () => void;
  removeSegment: (id: number) => void;
}

export function Parameters({ settings, segments, mode, result, change, changeMode, changeSegment, addSegment, removeSegment }: ParameterProps) {
  const modeId = useId();
  return <div className="parameter-stack">
    <Card>
      <h2 className="card-content">全局参数</h2>
      <div className="card-content field-stack">
        <div className="field-grid">
          <NumberField label="真实翻倍年化 (%)" value={settings.annualRate} step={0.5} onChange={(v) => change("annualRate", v)} />
          <NumberField label="显示年数" value={settings.displayYears} min={1} max={MAX_DISPLAY_YEARS} step={1} onChange={(v) => change("displayYears", v)} />
          <NumberField label="初始本金 (元)" value={settings.initial} step={10000} onChange={(v) => change("initial", v)} />
          <NumberField label="年提取率 (%)" value={settings.withdrawalRate} min={0} max={100} step={0.5} onChange={(v) => change("withdrawalRate", v)} />
        </div>
        <div className="field">
          <Label htmlFor={modeId}>退休后提取方式</Label>
          <NativeSelect id={modeId} value={mode} onChange={(event) => changeMode(event.target.value as WithdrawalMode)}>
            <NativeSelectOption value="balance">按当年年初资产提取</NativeSelectOption>
            <NativeSelectOption value="fixed">按固定基数提取</NativeSelectOption>
          </NativeSelect>
        </div>
        <NumberField label="固定提取基数 (元)" value={settings.fixedBase} min={0} step={10000}
          placeholder="留空使用首次提取前的资产" onChange={(v) => change("fixedBase", v)} />
        {result && <p className="muted-copy">
          {result.fixedBase === null
            ? "显示年数超过投入期时，可查看固定年提取额。"
            : `固定计划每年提取 ${money(result.fixedBase * result.withdrawalRate)} 元，基数 ${money(result.fixedBase)} 元。余额不足时提取剩余金额。`}
        </p>}
      </div>
    </Card>
    <Card>
      <h2 className="card-content">投入分段</h2>
      <div className="card-content field-stack">
        {segments.map((segment, index) => <fieldset className="segment" key={segment.id}>
          <legend>第 {index + 1} 段</legend>
          <div className="segment-fields">
            <NumberField label="月投金额 (元)" value={segment.monthly} step={1000} onChange={(v) => changeSegment(segment.id, "monthly", v)} />
            <NumberField label="持续年数" value={segment.years} min={0} step={1} onChange={(v) => changeSegment(segment.id, "years", v)} />
            <Button size="icon" variant="outline" className="touch delete-segment" type="button" aria-label={`删除第 ${index + 1} 段`}
              onClick={() => removeSegment(segment.id)}>×</Button>
          </div>
        </fieldset>)}
        <Button type="button" variant="outline" className="touch" onClick={addSegment}>添加一段</Button>
        <p className="muted-copy">各段按顺序首尾相接，每月月初投入。</p>
      </div>
    </Card>
    <details className="model-notes">
      <summary>计算口径</summary>
      <p>真实翻倍年化按期末资产与累计投入的比值折算。模拟用该输入反解月度增长率，再按每笔投入、提取和期末资产计算 XIRR。</p>
      <p>月初投入后计入整月复利。投入期结束后按年初提取，固定提取额以当前币值计算。</p>
    </details>
  </div>;
}
