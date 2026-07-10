# HeaderKit — 第一阶段范围（grilling 共识 2026-07-10）

目标：与 ModHeader **本地功能完全一致**。术语见 `CONTEXT.md`，关键取舍见 `docs/adr/`。

## 第一阶段做

- **平台**：Chrome/Edge MV3 (DNR) 优先；Firefox 次要目标，接受能力差异。
- **Profile**：多个、可同时生效、名字 + 颜色。
- **规则类型**：request header / response header / cookie / redirect。
  - Header 动作：set（默认）/ append / remove。
  - Response header 覆盖 CSP、X-Frame-Options 等安全 header；接受 DNR 硬限制（不读原值、少数管控 header 静默失效），与 ModHeader MV3 一致。
  - Cookie = `Cookie`/`Set-Cookie` header 的结构化语法糖，走 DNR，不用 `chrome.cookies`。
  - Redirect = 静态整 URL + 正则捕获组替换两档；`transform` 局部改写延后。
- **过滤（Filter 三支柱）**：
  - URL：通配符 + 正则双模式，include / exclude 双向。
  - Tab：锁定具体 tab 实例，tab 关闭即失效（session DNR 规则 + `chrome.tabs` 事件）。
  - Resource type：映射 DNR `resourceTypes` / `excludedResourceTypes`。
- **开关三级**：Global Pause → Profile → Rule；reconcile 只编译三级全开的规则。
- **持久化**：`chrome.storage.local` + `unlimitedStorage`，唯一真相源，不用 sync，不跨设备同步。
- **规则协调**：Profile 数据为真相源，DNR 规则为派生投影，靠幂等 reconcile 拉齐（ADR-0001）。
- **导入/导出**：Native Format（JSON，含 version）导出；导入支持 Native + **ModHeader 格式**（刚需，ADR-0002），文件与粘贴文本两种入口；粒度支持全部 / 单个 Profile。
- **权限**：静态声明全站 host 权限 `*://*/*`，与 ModHeader 一致。
- **工具栏**：Global Pause 全局开关 + badge 显示生效规则数 + 图标状态区分。
- **UI 形态**：单一共享 React UI，主呈现为 popup，另有 "Open in Tab" 全屏入口；无功能分工。

## 明确排除（后续阶段）

- 账号 / 云同步 / 团队共享 / Profile 分享链接 / 自动化 API / ModResponse（第 3 层商业化）。
- Profile 与规则拖拽排序。
- 规则行注释 / 描述。
- 克隆 Profile。
- header 名自动补全。
- 快捷键切换 Profile。
- 无痕模式支持提示。
- Redirect 的 `transform` 局部改写。

## 实现阶段待办

- 拿到几个真实 ModHeader 导出样本，对齐 ModHeader Format 的 import 翻译层。
- 为 Firefox（webRequest）能力差异补一条 ADR 或在 CONTEXT 说明取舍边界。
