<div align="center">
  <img src="./images/logo.png" alt="HeaderKit logo" width="120" />
  <h1>HeaderKit</h1>
  <p>一个用于修改 HTTP 请求 / 响应头的开源浏览器扩展。</p>

  <p>
    <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-blue.svg" /></a>
    <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-4c8bf5.svg" />
    <img alt="Built with WXT" src="https://img.shields.io/badge/Built%20with-WXT-67d4a4.svg" />
    <img alt="React" src="https://img.shields.io/badge/React-19-61dafb.svg" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6.svg" />
  </p>

  <p>
    <a href="https://chromewebstore.google.com/detail/headerkit/mhnehchffjhnjjkbpfdgdnphkepcgdkb">从 Chrome Web Store 安装</a>
    ·
    <a href="https://microsoftedge.microsoft.com/addons/detail/headerkit/logfapapbihbodlicmfameccjmlbnghf">从 Microsoft Edge 扩展商店安装</a>
  </p>

  <p><a href="./README.md">English</a></p>
</div>

---

HeaderKit 是一个轻量、注重隐私的 ModHeader 替代品。它可以设置浏览器中的请求 Header，支持多种过滤条件。提供配套的 CLI 工具 (headerkit)[https://www.npmjs.com/package/headerkit] 能让 Agent 调整插件配置，以控制浏览器中请求。

所有逻辑都在你的浏览器本地运行：没有账号、没有服务器、也没有任何数据上报。

<div align="center">
  <img src="./images/demo.png" alt="HeaderKit 界面：一个包含请求头规则的 Profile 与添加卡片菜单" width="720" />
</div>

## 功能特性

- **Profile（配置组）**——把规则分组到带名字和颜色、可独立开关的容器中，多个 Profile
  可同时生效。
- **规则类型**——请求头、响应头、Cookie、重定向。
  - Header 动作：**set**（默认）/ **append** / **remove**。
  - 响应头规则可覆盖 `CSP`、`X-Frame-Options` 等安全 header。
  - Cookie 规则是 `Cookie` / `Set-Cookie` header 的结构化语法糖。
  - 重定向支持静态整 URL 目标，以及正则捕获组替换。
- **过滤器**——限定 Profile 对哪些请求生效：
  - **URL**——输入域名（含子域名）或带 `*` 通配符的 URL；高级匹配还可切换到正则
    模式。可用作 include 或 exclude 规则。
  - **标签页**——把 Profile 锁定到某个打开的标签页。
  - **窗口**——把 Profile 锁定到某个浏览器窗口。
  - **资源类型**——映射到 `declarativeNetRequest` 的资源类型。
- **三级开关**——全局暂停、单个 Profile 开关、单条规则开关。三级全部开启时规则才会
  被编译生效。
- **导入 / 导出**——导出 / 导入 HeaderKit 原生 JSON 格式，并支持导入现有的 ModHeader
  配置。
- **工具栏反馈**——工具栏角标显示当前生效的规则数量。
- **统一界面**——同一套 React 界面既可作为工具栏弹窗，也可通过 “Open in Tab” 在整个
  浏览器标签页中打开。
- **Agent 友好自动化**——让编程 Agent 通过 [HeaderKit CLI](./cli/README.zh-CN.md)
  读取和修改浏览器中的 Header 配置。CLI 提供 JSON Lines 机器模式，并通过本地
  WebSocket 与扩展配对（Agent 模式）。

## 浏览器支持

| 浏览器         | 状态               | 机制                              |
| -------------- | ------------------ | --------------------------------- |
| Chrome / Edge  | 主要目标（MV3）    | `declarativeNetRequest`（DNR）    |
| Firefox        | 次要目标           | `webRequest`（能力可能有差异）    |

## 安装

可直接从 [Chrome Web Store](https://chromewebstore.google.com/detail/headerkit/mhnehchffjhnjjkbpfdgdnphkepcgdkb)
或 [Microsoft Edge 扩展商店](https://microsoftedge.microsoft.com/addons/detail/headerkit/logfapapbihbodlicmfameccjmlbnghf)
安装 HeaderKit。

## 通过 CLI 连接 Agent

HeaderKit 提供机器可读的 CLI，让 Agent 能够配置浏览器中的请求头、响应头、Cookie、
重定向和过滤器：

```bash
npx headerkit --json
```

然后打开扩展弹窗，点击 **Connect CLI**。当 CLI 输出 `{"event":"paired"}` 后，Agent
即可通过 stdin 发送命令，并从 stdout 逐行读取 JSON 响应。安装配置、命令列表与配对
协议详见 [CLI 使用指南](./cli/README.zh-CN.md)。

## 开发

### 环境要求

- [Node.js](https://nodejs.org/) 18+ 与 npm
- Chrome、Edge 或 Firefox

### 安装依赖

```bash
npm install
```

### 本地开发

```bash
# Chrome / Edge
npm run dev

# Firefox
npm run dev:firefox
```

WXT 会启动一个已加载扩展的浏览器，并在代码变更时热重载。

### 构建

```bash
# Chrome / Edge
npm run build

# Firefox
npm run build:firefox

# 生成可分发的 zip 包
npm run zip
```

构建产物输出到 `.output/` 目录。

### 手动加载未打包版本

1. 运行 `npm run build`。
2. 打开 `chrome://extensions`，开启 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择 `.output/chrome-mv3/`。

### 测试与类型检查

```bash
npm test        # 运行一次单元测试
npm run test:watch
npm run compile # wxt prepare + tsc --noEmit
```

## 目录结构

```
entrypoints/
  background.ts        # 从存储的 profile 数据协调（reconcile）DNR 规则
  popup/               # 共享的 React 界面（弹窗 + 整页）
src/
  core/                # profile 模型、编译、协调、存储、导入 / 导出
public/                # 扩展图标与静态资源
docs/adr/              # 架构决策记录（ADR）
CONTEXT.md             # 领域术语表（通用语言）
wxt.config.ts          # WXT + manifest 配置
```

## 技术栈

- [WXT](https://wxt.dev/) — 浏览器扩展框架
- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [Vitest](https://vitest.dev/) 测试框架

## 参与贡献

欢迎提交 Issue 和 Pull Request。提 PR 前请：

1. 运行 `npm test` 和 `npm run compile`，确保测试与类型检查通过。
2. 遵循 [`AGENTS.md`](./AGENTS.md) 中的约定。

## 许可证

基于 [MIT 许可证](./LICENSE) 发布。© 2026 GeoffZhu。
