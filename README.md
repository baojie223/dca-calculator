# 定投资产曲线计算器

Vite、React、TypeScript 和 shadcn/ui 提供网页，Node.js 提供本机模拟接口。投入分段、月度复利、两种提取方式和 XIRR 由同一份 TypeScript 模型计算。图表使用 ECharts。

## 本机运行

需要 Node.js 22.12 或更新版。

```powershell
npm ci
npm run dev
```

默认打开 `http://127.0.0.1:4318`。也可用 `npm run build` 后执行 `npm start`。生产服务监听本机，端口可通过 `DCA_PORT` 设置。

## Sites

`npm run build:sites` 生成 `dist/server/index.js`。Sites Worker 使用同一个 `POST /api/simulate` 接口和计算模型。发布时保留 `.openai/hosting.json` 中的现有项目 ID。

通用 UI 组件位于 `src/components/ui/`，采用与 Ledger Viewer 相同的 Base UI Nova 预设。
