# PGD618 Studio & Hub (`my-web`)

### **基于 Next.js 16 的极简个人主站、独立模块门户与私人工作台**

---

## 🧭 项目定位

本项目是我个人的主站与数字入口，遵循 **「公开极简工作室 × 隐形私人中枢」** 的设计原则：

*   **极简暗色审美**：`Zinc-950` 深色调，配合 1px 渐变顶光、克制的 Spotlight 鼠标微光与 `Geist Sans / Mono` 排版。
*   **可扩展的模块门户**：首页 Bento 聚焦核心作品、独立模块与开源项目；新增小模块只需在 [`src/data/projects.ts`](./src/data/projects.ts) 注册（或挂入独立路由），自然融入主站。
*   **常驻 AI 管家「青砚」**：对接独立仓库 `my-web-agent`（FastAPI + LanceDB + SQLite FTS5 + MemOS + Gemini 4 / Claude / OpenAI 多通道），访客可随时通过青砚了解我的项目与经历。
*   **零暴露私人入口**：自托管的 **Memos**（日常碎片）与 **BeeCount**（个人账本）地址仅保存在服务端环境变量中，公开页面与客户端 bundle 零暴露；站主登录后可通过侧边栏微光小点或 `/admin` 私人控制台直达，并查看服务端在线状态。

---

## 🛠️ 技术栈

*   **核心框架**: `Next.js 16 (App Router)` + `React 19` + `TypeScript`
*   **UI 与动效**: `Tailwind CSS v4` + `Radix UI` + `Framer Motion`
*   **身份鉴权**: 自建单管理员登录（`bcrypt` + `jose` HS256 JWT httpOnly cookie + 内存 IP 限速）
*   **AI 与私有服务集成**: 服务端 BFF 薄代理（`/api/chat`、`/api/admin/*`、`/api/admin/private-apps/status`）

---

## 🔐 站主入口与环境变量

复制 [`.env.example`](./.env.example) 为 `.env.local` 并填入：

- `ADMIN_PASSWORD_HASH`、`JWT_SECRET`：管理员登录与会话签发
- `AI_AGENT_URL`、`AI_AGENT_SERVICE_TOKEN`：对接 `my-web-agent` 服务与信任边界令牌
- `PRIVATE_MEMOS_URL`、`PRIVATE_BEECOUNT_URL`、`PRIVATE_APPS_JSON`：站主私人应用地址（仅服务端读取）

触发入口：
1. 左上角 `P` Logo 1.5 秒内连续点击 **5 次**，或按下 **`⌘⇧K` / `Ctrl+Shift+K`**；
2. 登录后侧边栏底部会亮起一颗极隐蔽的微光小点，单击直达 `/admin` 私人控制台。

---

## 📂 目录结构

```text
.
├── docs/                   # 系统设计与架构权衡文档
├── public/                 # 静态资源（青砚立绘等）
├── src/
│   ├── app/                # App Router 页面（/、/projects、/experience、/about、/admin/*）与 API 路由
│   ├── data/               # 站点元信息、个人资料、履历、作品与独立模块注册表
│   ├── features/           # 业务模块（home / projects / profile / ai-pet / admin）
│   ├── server/             # 服务端专用逻辑（JWT 鉴权、限速、agentClient、adminProxy、privateApps）
│   └── shared/             # 全局布局、SpotlightCard、动效与样式
└── .env.example
```

---

### License
[MIT](./LICENSE) © PGD
