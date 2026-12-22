import type { IconType } from 'react-icons'
import { FiExternalLink, FiGithub, FiBriefcase, FiGlobe, FiPackage } from 'react-icons/fi'

export type ProjectCategory = 'module' | 'opensource' | 'internship' | 'product'
export type ProjectStatus = 'live' | 'building' | 'shipped' | 'archived'
export type ProjectMaintenance = 'active' | 'archived'

export interface ProjectLink {
  label: string
  url: string
  icon?: IconType
}

export interface ProjectUpstreamSource {
  /** 上游仓库标识（如 usememos/memos） */
  name: string
  /** 上游原作者公开仓库 URL */
  url: string
  /** 可选展示文案（如 上游原作 · usememos/memos） */
  label?: string
}

export interface ProjectMediaItem {
  type: 'image' | 'video'
  src: string
  title: string
  caption: string
  poster?: string
}

export interface ProjectReleaseAsset {
  name: string
  url: string
  size: number
  platform: 'Windows' | 'macOS' | 'Linux' | 'Other'
  label?: string
}

export interface ProjectReleaseInfo {
  tagName: string
  name: string
  publishedAt?: string
  summary: string
  /** 从 GitHub Release 正文自动提取的本次更新要点，随发版自动同步 */
  highlights?: string[]
  htmlUrl: string
  assets: ProjectReleaseAsset[]
  source: 'release' | 'tag' | 'fallback'
}

export interface Project {
  id: string
  title: string
  subtitle: string
  description: string
  category: ProjectCategory
  status: ProjectStatus
  /** 维护状态：后续重新恢复维护时只需改回 'active' 即可重新开放 */
  maintenance: ProjectMaintenance
  /** 归档 / 不再维护时的克制说明 */
  archivedNote?: string
  /** 开源二次开发声明与上游原作者致谢（存在时表明该项目为开源二创，而非从零原创） */
  basedOn?: ProjectUpstreamSource[]
  /** 开源二创补充致谢说明（详情抽屉展示） */
  attributionNote?: string
  /** 私有部署/非开源自用模块的克制标注（如：自研私有部署） */
  deploymentNote?: string
  tags: string[]
  accent: string
  gradient: string
  links: ProjectLink[]
  year: string
  featured?: boolean
  internship?: boolean
  /** 是否在首页「精选作品与模块」中展示 */
  homeFeatured?: boolean
  /** 关联的公开 GitHub 仓库（owner/repo），用于服务端拉取最新 Release（绝不展示 Star 与 commit 流水） */
  githubRepo?: string
  /** 是否在服务端拉取 GitHub Releases（仅对实际发布 GitHub Release 的仓库启用，默认 true） */
  trackReleases?: boolean
  /** 当 GitHub Release 仍为草稿或外网受限时的版本信息兜底 */
  fallbackRelease?: ProjectReleaseInfo
  /** 项目展示轮播媒体（支持真实界面截图或宣传视频） */
  showcase?: ProjectMediaItem[]
  /** 特殊站内交互动作（例如唤醒青砚） */
  action?: 'open-ai-pet'
  /** 向青砚追问该项目的默认引导句 */
  askPrompt: string
  detail?: {
    background?: string
    role?: string
    highlights?: string[]
    learnings?: string
  }
}

/**
 * 主站作品与独立模块注册表（单一数据源）：
 * - 首页精选、/projects 筛选与直达链接（/projects?id=<id>）、青砚对话内嵌项目卡片均复用此清单；
 * - 停止维护的项目标记 maintenance: 'archived'，日后恢复维护只需改回 'active'。
 */
export const projects: Project[] = [
  {
    id: 'zenith-hub',
    title: 'PGD Studio & 青砚 AI',
    subtitle: '个人主站与长期记忆 Agent · 持续演进',
    description:
      '你正在浏览的这座个人主站及其独立 AI 内核。主站以 Next.js 16 承接独立模块与私人控制台，底层对接独立 FastAPI Agent 服务——集双路混合检索（LanceDB + SQLite FTS5）、MemOS 图谱/向量长期记忆与公开项目实时感知于一体。',
    category: 'module',
    status: 'live',
    maintenance: 'active',
    tags: ['Next.js 16', 'FastAPI', 'MemOS', 'LanceDB', 'Gemini 4', 'SSE'],
    accent: 'text-blue-400',
    gradient: 'from-blue-500/40 via-indigo-500/30 to-transparent',
    links: [
      { label: 'Live Hub', url: 'https://www.pgdream.cn', icon: FiGlobe },
      { label: 'GitHub', url: 'https://github.com/PGD618/my-web', icon: FiGithub },
    ],
    year: '2026——至今',
    featured: true,
    homeFeatured: true,
    action: 'open-ai-pet',
    askPrompt: '详细介绍一下这个主站和青砚的整体架构与全链路设计',
    detail: {
      background:
        '想把个人网站从静态名片升级为「公开作品集 + 私人数字中枢 + 常驻 AI 分身」：访客可以直接向青砚了解我的经历、项目实时状态与思考，而站主本人登录后可管理长期记忆并直达私人自托管服务。',
      role: '独立架构设计与全栈实现，涵盖 Next.js 展示与 BFF 代理层、Python RAG/记忆服务、MemOS 集成、安全加固与部署运维。',
      highlights: [
        '双仓库单向解耦架构：my-web 负责身份认证（bcrypt + jose HS256 JWT + 同源 CSRF 防护 + 滑动窗口限速）与轻量代理，my-web-agent 专注检索、记忆与模型编排，跨服务靠常量时间 X-Service-Token 守住边界',
        '长期记忆与身份隔离：接入 MemOS（Neo4j + Qdrant）承载站主长期记忆；owner 对话结束后经 BackgroundTasks 异步写入且按原话哈希查重，guest 只读不写并靠提示词守隐私红线',
        '全链路项目联动：主站项目支持 URL 直达、视觉展示轮播与实时 Release 聚合；青砚可按需查看公开项目最新进展并在回答中返回可点击的站内项目卡片',
        '可插拔多模型工厂：显式支持 Gemini 4 / Claude / OpenAI 兼容通道，按主回答、轻量改写与后台叙述分档配置模型与思考强度',
      ],
      learnings:
        '从自研四表审核流到整体迁移 MemOS，深刻体会到个人工程里「做减法」和「守边界」的价值——把复杂基础设施交给专业组件，把精力留在真正体现产品体验的地方。',
    },
  },
  {
    id: 'golden-nanmu-music',
    title: '金丝楠音乐',
    subtitle: '开源本地无损音乐播放器 · Tauri v2 + Rust',
    description:
      '融合「金丝楠木」温润美学与轻量原生性能的跨平台本地无损音乐播放器，基于 Tauri v2 + Rust + React 持续迭代。聚焦纯粹的本地无损曲库、沉浸逐字歌词与跨平台桌面体验，版本与更新内容自动同步 GitHub Release。',
    category: 'opensource',
    status: 'live',
    maintenance: 'active',
    featured: true,
    homeFeatured: true,
    githubRepo: 'PGD618/Golden-Nanmu-Wood-Music',
    fallbackRelease: {
      tagName: 'v0.3.1',
      name: '金丝楠音乐 v0.3.1',
      publishedAt: '2026-12-19',
      summary: '修复后台全局快捷键延迟 · 修复后台切歌静音问题 · 深浅双主题与真实无损规格解析',
      highlights: [
        '修复后台全局快捷键延迟：改为基于真实时钟调度，响应更稳定',
        '修复后台切歌静音问题：确保系统托盘驻留连续播放稳定有声',
        '深浅双主题一键切换（「深檀黑金」↔「宣纸暖木」），Linux Wayland 同步切换原生标题栏配色',
        'Rust lofty 真实无损音频规格解析与底栏 Hi-Res / FLAC 详情卡',
      ],
      htmlUrl: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases/tag/v0.3.1',
      assets: [],
      source: 'fallback',
    },
    showcase: [
      {
        type: 'image',
        src: '/projects/golden-nanmu/lyrics.png',
        title: '逐字金丝扫色歌词',
        caption: '沉浸式黑金木韵播放页，支持外挂与内嵌 LRC 双语歌词合并、逐字金丝扫色与点击跳转进度',
      },
      {
        type: 'image',
        src: '/projects/golden-nanmu/library.png',
        title: '本地无损曲库视图',
        caption: '多目录持久化递归扫描 FLAC / WAV / MP3 / M4A / OGG / OPUS，支持全局实时搜索与歌手/专辑典藏',
      },
      {
        type: 'image',
        src: '/projects/golden-nanmu/settings.png',
        title: '曲库管理与全局快捷键',
        caption: '系统托盘后台驻留、开机自启、曲库重新扫描与兼容 Linux Wayland / Windows / macOS 的自定义全局快捷键',
      },
    ],
    tags: ['Tauri v2', 'Rust', 'React 19', 'TypeScript', 'Tailwind v4', 'FLAC'],
    accent: 'text-amber-400',
    gradient: 'from-amber-500/45 via-yellow-500/25 to-transparent',
    links: [
      {
        label: 'GitHub',
        url: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music',
        icon: FiGithub,
      },
      {
        label: 'Releases',
        url: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases',
        icon: FiPackage,
      },
    ],
    year: '2026.03——至今',
    askPrompt: '介绍一下金丝楠音乐目前的架构特点和最新版本更新了哪些功能？',
    detail: {
      background:
        '攒了不少 FLAC 本地无损音乐却一直找不到界面克制耐看的桌面播放器，最初在网安比赛前一晚用 4 小时跑通首个版本；后来决定重新长期维护，把它做成真正能日常主力使用、带有东方木韵质感的开源桌面器物。名字取自「金丝楠」谐音，也是个人器物系列的起点。',
      role: '独立产品设计、Rust 后端架构重构与 React 前端交互实现，同时维护 Windows / Linux / macOS 三端 GitHub Actions 打包管线。',
      highlights: [
        'Rust 模块化后端 + 本地 HTTP/1.1 Range 流媒体服务：异步递归扫描多目录曲库，实时解析 FLAC 等无损音频采样率、位深、码率与声道规格',
        '双主题语义化视觉体系（「深檀黑金」↔「宣纸暖木」）与 SHA-256 封面磁盘缓存懒加载，兼顾东方木韵美学与大曲库低内存占用',
        '沉浸式歌词与柔和播控：外挂/内嵌 LRC 双语合并、酷狗式逐字金丝扫色动效，以及基于余弦曲线的音频淡入淡出',
        '跨平台桌面工程细节：适配 Linux Wayland / X11、Windows、macOS 全局快捷键、系统托盘驻留与三端 CI 自动发版（.exe / .msi / .deb / .rpm / .AppImage / .dmg）',
      ],
      learnings:
        '从 4 小时原型重构到可持续迭代的跨平台桌面应用，真正体会到「能跑通」与「每天愿意打开用」之间隔着流媒体协议、缓存策略、Wayland 兼容与视觉微雕等无数真实工程细节。',
    },
  },
  {
    id: 'spirit-ai-workflow',
    title: '万境千寻 · 实习项目',
    subtitle: 'FDE · 具身智能交付与技术运营 · 万境千寻（北京）',
    description:
      '面向具身智能机器人平台商业化产线与客户 POC 交付的 FDE 一线实践。基于自研编排平台沉淀通用机器人作业 Workflow 骨架，从 0 到 1 建设技术运营可观测看板，并覆盖边缘端全栈排障与 VLM 数据工程工具链建设。',
    category: 'internship',
    status: 'live',
    maintenance: 'active',
    internship: true,
    homeFeatured: true,
    tags: ['FDE', 'Python', 'ROS 2', 'Workflow', '可观测性 / OTel', 'VLM 数据工程', '具身智能交付'],
    accent: 'text-sky-400',
    gradient: 'from-sky-500/40 via-cyan-500/20 to-transparent',
    links: [{ label: 'Company', url: 'https://www.spirit-ai.com/', icon: FiBriefcase }],
    year: '2026.07——至今',
    askPrompt: '详细介绍一下在万境千寻实习期间作为 FDE 参与的具身智能交付与技术运营项目',
    detail: {
      background:
        '面向具身智能机器人平台的商业化产线与客户 POC 一线，作为前线部署工程师（FDE）端到端衔接自研编排平台研发与物流、汽车制造、工业上下料及大型展会等真实场景，推进作业流程落地、运营可观测建设与现场全链路稳定交付。',
      role: '前线部署工程师实习生（FDE），负责通用 Workflow 骨架沉淀与跨场景适配、技术运营指标体系与 POC 看板 0→1 上线、边缘端全栈排障与准出验证，以及 VLM 数据工程工具链自研。',
      highlights: [
        '沉淀通用机器人作业 workflow 骨架与跨项目复用模块，落地物流、汽车制造、工业上下料及大型展会等多类真实场景，新项目搭建周期缩短约 60%',
        '从 0 到 1 建设技术运营指标体系与 POC 指标看板并推动正式上线，打通节点级埋点、SQL/OTel 加工与可视化验收，故障定位速度平均提升 43.7%',
        '负责边缘端（Jetson Thor / Linux / ROS 2 / CycloneDDS）及 HMI/推理全链路现场排障与大包准出验证，沉淀多套标准 SOP 并反向推动平台迭代',
        '自研面向复杂 SKU 场景的 VLM 自动化形态/颜色识别与分层筛选工具链，深度参与 4+ 项目数采与 VLA 模型从训练到真机部署的完整闭环',
      ],
      learnings:
        '作为 FDE 扎根商业化产线与客户 POC 一线，深刻体会到具身智能工程落地不只是把 workflow 跑通，更要打通边缘硬件、可观测运维与数据闭环，把现场排障沉淀为可复用的标准 SOP 并持续反向推动自研编排平台迭代。',
    },
  },
  {
    id: 'my-mail',
    title: 'My Mail',
    subtitle: '原创自研 · 多邮箱聚合与源头反垃圾中心',
    description:
      '独立自研的个人多邮箱聚合与源头反垃圾中心，采用 BeeCount 式 API-First 分离架构（FastAPI + Next.js PWA）。统一接管 Gmail / QQ / 163 收发信（补齐 163 RFC 2971 IMAP ID 兼容），以 AES-256-GCM 守护凭证库，并通过 Sender Radar、RFC 8058 一键退订与 Shield Rules 从源头收敛垃圾邮件。',
    category: 'module',
    status: 'live',
    maintenance: 'active',
    deploymentNote: '自研私有部署',
    tags: ['FastAPI', 'Next.js PWA', 'IMAP/SMTP', 'AES-256-GCM', 'RFC 8058', 'Docker'],
    accent: 'text-indigo-400',
    gradient: 'from-indigo-500/40 via-blue-500/25 to-transparent',
    links: [],
    year: '2026——至今',
    askPrompt: '介绍一下 My Mail 的 API-First 架构、多邮箱聚合与源头反垃圾设计',
    detail: {
      background:
        '个人长期同时使用 Gmail、QQ 与 163 多个邮箱，日常既要跨客户端切换收发，又深受营销订阅与重复垃圾邮件困扰。因此独立设计了一套自托管多邮箱控制面，把「统一收发」与「源头治理」收敛到一个轻量 PWA 中。',
      role: '独立架构设计与全栈开发（原创自研），涵盖 FastAPI 邮件协议适配层、凭证加密库、反垃圾规则引擎与 Next.js PWA 前端交互。',
      highlights: [
        'BeeCount 式 API-First 分离架构：后端以 FastAPI 承载多邮箱协议同步与统一接口，前端以 Next.js PWA 提供桌面与移动端一致体验',
        'Gmail / QQ / 163 统一收发：打通多厂商 IMAP/SMTP 协议，并专门补齐网易 163 所需的 RFC 2971 IMAP ID 握手扩展，解决国内邮箱协议兼容性痛点',
        'AES-256-GCM 凭证库：邮箱授权码与敏感凭证经认证加密落盘，密钥与业务存储严格隔离，守住个人通信安全边界',
        '源头反垃圾闭环：Sender Radar 发件来源透视定位高频发信域名；支持 RFC 8058 一键退订；Shield Rules 支持按同源规则批量清理且可随时撤销',
      ],
      learnings:
        '邮件协议看似古老，实则充满各厂商方言差异（如 163 IMAP ID、MIME 编码与退订头规范）。把协议细节收敛到清晰的 API-First 边界内，才能让前端治理体验真正做到克制顺手。',
    },
  },
  {
    id: 'memos-custom',
    title: 'Memos（二创定制版）',
    subtitle: '开源二创 · 基于 usememos/memos 深度定制',
    description:
      '基于开源轻量笔记项目 usememos/memos 进行的个人二次开发定制版。在延续上游极简卡片写作体验的基础上，打通主站 /notes「片羽随记」公开聚合、完成 COS/S3 对象存储与部署加固，并修复移动端 Service Worker 附件 Cookie 兼容问题。',
    category: 'module',
    status: 'live',
    maintenance: 'active',
    basedOn: [
      {
        name: 'usememos/memos',
        url: 'https://github.com/usememos/memos',
        label: '上游原作 · usememos/memos',
      },
    ],
    attributionNote:
      '本项目为开源二次开发定制版，核心产品形态与基础引擎源自上游开源项目 usememos/memos，个人仅围绕主站公开联动、对象存储适配与自托管稳定性进行定制改造，向原作者及社区致谢。',
    tags: ['Go', 'React', 'TypeScript', 'COS / S3', 'Service Worker', 'Docker'],
    accent: 'text-teal-400',
    gradient: 'from-teal-500/40 via-emerald-500/25 to-transparent',
    links: [
      { label: '片羽随记', url: 'https://www.pgdream.cn/notes', icon: FiGlobe },
      {
        label: '上游原作 · usememos/memos',
        url: 'https://github.com/usememos/memos',
        icon: FiGithub,
      },
    ],
    year: '2026——至今',
    askPrompt: '介绍一下你在开源项目 usememos/memos 基础上做了哪些二次开发与工程修复？',
    detail: {
      background:
        '上游开源项目 usememos/memos 非常契合日常碎片记录与工程随想，但在接入个人主站与云端自托管时，需要兼顾公开/私密边界隔离、对象存储直连与移动端附件鉴权，因此基于上游源码维护了一套个人二创定制版。',
      role: '基于 usememos/memos 的二次开发维护与自托管运维，负责主站集成、对象存储适配、安全边界加固与缺陷修复。',
      highlights: [
        '打通主站 /notes「片羽随记」：主站服务端以匿名只读方式拉取 PUBLIC 随记并严格过滤私密条目，支持安全 Markdown、图片画廊与东八区时间格式化，私有实例后台不对外暴露',
        'COS / S3 对象存储与部署加固：适配云端对象存储并收紧容器与反代访问边界，兼顾附件加载速度与长期稳定维护',
        'Service Worker 附件 Cookie 兼容修复：定位并修复 PWA / Service Worker 拦截附件请求时 Cookie 兼容异常，确保图片与附件稳定加载',
        '尊重上游主干：保持定制补丁边界清晰、低侵入，便于持续跟进 usememos/memos 上游版本演进',
      ],
      learnings:
        '优秀的开源二创不是推倒重来，而是尊重上游架构与原作者设计意图，以克制的定制补丁解决真实自用场景里的最后一公里问题。',
    },
  },
  {
    id: 'beecount-custom',
    title: 'BeeCount（蜜蜂记账 · 二创定制版）',
    subtitle: '开源二创 · 基于 TNT-Likely/BeeCount & BeeCount-Cloud',
    description:
      '基于开源记账项目 TNT-Likely/BeeCount 与 TNT-Likely/BeeCount-Cloud 进行的个人二次开发定制版。在延续上游开源架构的基础上，扩展 L3+ 无限层级分类、295 枚分类图标、原生资产配置与云同步，并补齐 PAT 只读作用域与固定签名 CI 发版流水线。',
    category: 'product',
    status: 'live',
    maintenance: 'active',
    basedOn: [
      {
        name: 'TNT-Likely/BeeCount',
        url: 'https://github.com/TNT-Likely/BeeCount',
        label: '上游原作 · TNT-Likely/BeeCount',
      },
      {
        name: 'TNT-Likely/BeeCount-Cloud',
        url: 'https://github.com/TNT-Likely/BeeCount-Cloud',
        label: '上游原作 · TNT-Likely/BeeCount-Cloud',
      },
    ],
    attributionNote:
      '本项目为开源二次开发定制版，客户端与云端同步基础架构源自开源项目 TNT-Likely/BeeCount 与 TNT-Likely/BeeCount-Cloud，个人分支仅用于自用功能增强与工程发版实践，向原作者致谢。',
    tags: ['Flutter', 'FastAPI', 'Cloud Sync', 'PAT Scope', 'CI/CD', 'Docker'],
    accent: 'text-amber-400',
    gradient: 'from-amber-500/35 via-orange-500/20 to-transparent',
    links: [
      {
        label: '上游原作 · BeeCount',
        url: 'https://github.com/TNT-Likely/BeeCount',
        icon: FiGithub,
      },
      {
        label: '上游原作 · BeeCount-Cloud',
        url: 'https://github.com/TNT-Likely/BeeCount-Cloud',
        icon: FiGithub,
      },
    ],
    year: '2026——至今',
    askPrompt: '介绍一下你在 TNT-Likely/BeeCount 开源项目基础上做了哪些二次开发定制？',
    detail: {
      background:
        '在寻找可自托管、数据完全自主的个人记账方案时接触到优秀的开源项目 TNT-Likely/BeeCount 及其云端配套 BeeCount-Cloud。结合自身多层级消费归类与资产配置追踪需求，基于上游双仓进行了深度二开定制（私人账本与财务实例严格隔离，此处仅介绍公开工程定制）。',
      role: '基于 TNT-Likely/BeeCount 与 BeeCount-Cloud 的二次开发维护，负责客户端多级分类与资产配置能力扩展、云端只读权限模型及自动化发版流水线。',
      highlights: [
        'L3+ 无限层级分类与 295 枚图标体系：突破传统二级分类限制，支持任意深度分类树与 295 枚语义化图标，满足精细化记账需求',
        '原生资产配置与云同步：在客户端与云端打通资产配置维度与占比追踪，支持跨设备云同步与多账本聚合视图',
        'PAT 只读范围隔离：为个人访问令牌补充细粒度只读 Scope（如 api:read），满足只读看板最小权限对接，杜绝写操作越权',
        '固定签名 CI 发版流水线：建设端到端 CI 自动构建与固定签名发版机制，确保客户端长期覆盖升级不掉签名、版本可追溯',
      ],
      learnings:
        '围绕客户端与云端双仓做二次开发，既锻炼了跨端数据模型向后兼容能力，也深刻理解了最小权限（PAT 只读范围）与固定签名 CI 对长期自用软件的重要性。',
    },
  },
  {
    id: 'noumi-server',
    title: 'Noumi Server',
    subtitle: 'AI Agent 平台 · 语核科技',
    description:
      '实习期间参与研发的 AI Agent 编排平台，采用 Monorepo 架构，集成了前端交互、后端控制面、AI Proxy 与 Docker 容器编排。涉及多平台 IM 统一接入、用户 workspace 与模型调度等全栈能力。',
    category: 'internship',
    status: 'archived',
    maintenance: 'archived',
    archivedNote: '实习期项目已收官，个人不再继续维护，此处保留当时的架构与实践记录。',
    internship: true,
    tags: ['Bun/Hono', 'React', 'TypeScript', 'Prisma', 'PostgreSQL', 'Docker', 'AI SDK'],
    accent: 'text-violet-400',
    gradient: 'from-violet-500/35 via-purple-500/20 to-transparent',
    links: [
      { label: 'Website', url: 'https://noumi.ai/', icon: FiExternalLink },
      { label: 'Company', url: 'https://langcore.cn/', icon: FiBriefcase },
    ],
    year: '2026.03——2026.07',
    askPrompt: '聊聊在语核科技参与 Noumi Server AI Agent 平台开发的技术细节',
    detail: {
      background:
        'Langhub 是语核科技基于已验证的 Agentic RAG 技术推出的自学习 AI 数字员工平台，旨在攻克传统 RAG 在复杂业务场景中的能力瓶颈——让 AI 真正吃透企业私有知识，像领域专家一样思考并完成复杂工作。',
      role: '参与 IM 集成模块的全栈开发与 AI Proxy 代理层的优化维护。作为初创团队核心研发，深度介入产品设计与技术实现的全流程，从前端交互到后端调度均有实际产出。',
      highlights: [
        '飞书 / Telegram / Discord / WhatsApp 多平台 IM 统一接入：将四种协议差异极大的 IM 平台通过 adapter 层收敛为统一业务事件，支持群聊 mention 识别与项目作用域隔离',
        'AI Proxy 多模型调度与请求级 failover：参与通道健康探测、计费预授权与 usage 结算链路，保障高并发下不丢账、不重扣',
        '全栈 Monorepo 工程实践：在 Bun + Hono + React + Prisma 技术栈下，参与 workspace 模块前后端联调与旧容器 UI 迁移兼容',
        '用户容器 runtime 代理与唤醒：参与 workspace API 代理路径设计与按需唤醒逻辑，处理 CORS、token 注入与 header 过滤',
      ],
      learnings:
        '第一次参与商业级产品落地，在初创公司环境中完整经历了从需求讨论、产品设计到研发上线的全流程。不仅完善了 Bun/Hono 全栈技术栈的实战经验，更深刻理解了 AI 产品从「能跑」到「可商用」之间的工程差距。',
    },
  },
  {
    id: 'aitourjin',
    title: '智绘山河——AI"晋"行时',
    subtitle: 'AI 行程规划 · 竞赛国赛作品',
    description:
      '集景点展示、美食酒店预订与后台管理于一体的现代文旅服务平台，获中国大学生计算机设计大赛山西省一等奖并晋级国赛。核心亮点是基于 DeepSeek 与 RAG 的 AI 智能行程规划。',
    category: 'product',
    status: 'archived',
    maintenance: 'archived',
    archivedNote: '竞赛作品已归档，当前不再维护；后续如重新迭代将再开放。',
    tags: ['Next.js 16', 'TypeScript', 'Supabase', 'DeepSeek API', 'Zustand', 'ECharts'],
    accent: 'text-emerald-400',
    gradient: 'from-emerald-500/35 via-teal-500/20 to-transparent',
    links: [{ label: 'Website', url: 'https://www.aitourjin.online/', icon: FiExternalLink }],
    year: '2026.03——2026.05',
    askPrompt: '介绍一下「智绘山河——AI晋行时」的 RAG 行程规划架构',
    detail: {
      background:
        '将山西深厚的文化特色与现代科技相融合，紧扣旅游热潮下突出的山西旅游成本高、规划难等问题，设计了从规划到出行的全流程服务平台。',
      role: '团队唯一开发，兼任产品设计与测试。独立负责全部前后端代码、AI 行程规划模块、数据库设计与产品交互流程。',
      highlights: [
        '基于 DeepSeek + RAG 的 AI 行程规划引擎：DashScope text-embedding-v4 + Supabase pgvector 构建山西文化知识库，通过结构化 system prompt 生成带地理校验的 JSON 行程',
        '模块化架构与可扩展性：相较同类智能体模块化程度高，引入新工具后可手动调整逻辑，节约因知识库变化导致的模型微调成本',
        '可视化交互体验：摒弃传统长对话，通过模块可视化帮助用户匹配出行偏好，打造沉浸式个性化旅游体验',
        'AI 实时对话修改行程：生成后可通过自然语言聊天调整细节，PrePlanAgent 维护统一上下文',
        '全栈 TypeScript 架构 + 完整后台：Next.js 16 App Router + Supabase + Tailwind CSS v4，支持景点/美食/酒店/轮播图/趣味测试的 CRUD 管理',
      ],
      learnings:
        '独立负责一个完整全栈产品从 0 到 1 的交付，兼任产品设计与测试，深刻理解了「代码写得好」和「产品拿得出手」之间的差距。同时意识到技术不只是工具，更是连接家乡文化与现代需求的桥梁。',
    },
  },
  {
    id: 'pp-diary',
    title: 'PP的日记',
    subtitle: '个人日记应用 · Next.js + Supabase',
    description:
      '早期独立完成的全栈个人日记应用，支持注册登录、日记增删改查与标签分类管理，内置粉蓝双主题切换与 Framer Motion 交互动画。',
    category: 'product',
    status: 'archived',
    maintenance: 'archived',
    archivedNote: '早期全栈练手项目，现已停止维护，保留上线记录与安全复盘。',
    tags: ['Next.js 15', 'TypeScript', 'Supabase', 'Auth', 'Framer Motion'],
    accent: 'text-pink-400',
    gradient: 'from-pink-500/30 via-rose-500/15 to-transparent',
    links: [{ label: 'Website', url: 'https://pp-s-diary.vercel.app/', icon: FiExternalLink }],
    year: '2025.06——2025.07',
    askPrompt: '聊聊「PP的日记」这个早期全栈项目以及后来修复 RLS 安全漏洞的经历',
    detail: {
      background:
        '第一个全栈练手项目，想做一个真正简洁、私密的个人日记应用，记录生活点滴，给未来的自己留一份回忆。',
      role: '独立全栈开发，从产品设计到前后端实现一手完成。',
      highlights: [
        '粉色/蓝色双主题切换：自定义 useTheme hook + localStorage 持久化 + storage 事件跨标签同步',
        '完整用户认证流程：Supabase Auth 注册/登录/登出，AuthContext 全局状态管理',
        '日记 CRUD + 标签系统：创建/编辑/删除/按标签筛选，Supabase RLS 行级安全',
        '交互动画：Framer Motion 页面过渡 + 组件级入场动画',
        '全栈架构：Next.js 15 App Router + Supabase（PostgreSQL + Auth）+ Tailwind CSS v4',
      ],
      learnings:
        '从零到一独立交付一个完整全栈产品，上线后被安全审计发现越权漏洞，修复过程中深刻理解了 Supabase RLS 行级安全的重要性，也学会了「小项目」同样需要认真对待安全边界。',
    },
  },
  {
    id: 'sxu-cnta',
    title: 'CNTA 招生官网',
    subtitle: '开源协会站点 · 山西大学计网协会',
    description:
      '担任山西大学计算机与网络技术协会技术部部长期间，为协会打造的招生宣传网站，集中展示协会文化、技术方向、竞赛成果与志愿活动。',
    category: 'opensource',
    status: 'archived',
    maintenance: 'archived',
    archivedNote: '协会换届后已停止个人维护，源码保持开源归档。',
    tags: ['Next.js', 'TypeScript', 'Framer Motion', 'Tailwind CSS'],
    accent: 'text-cyan-400',
    gradient: 'from-cyan-500/30 via-sky-500/15 to-transparent',
    links: [
      { label: 'Website', url: 'https://www.sxu-cnta.online/', icon: FiExternalLink },
      { label: 'GitHub', url: 'https://github.com/PGD618/sxu-cnta', icon: FiGithub },
    ],
    year: '2025.07',
    askPrompt: '介绍一下为山西大学计网协会打造的 CNTA 招生官网',
    detail: {
      background:
        '作为山西大学计算机与网络技术协会（CNTA）部长，为协会打造专业、现代的招生宣传网站，解决传统招新渠道信息分散、展示效果差的问题，让新生能一站式了解协会文化、技术方向和竞赛成果。',
      role: '项目负责人兼全栈开发，从需求调研、视觉设计到前后端实现与部署维护一手完成。',
      highlights: [
        '赛博朋克视觉风格：粒子动画背景 + 视差滚动 + 毛玻璃卡片 + 打字机效果，打造沉浸式技术氛围',
        '多页面架构：首页、技术部（竞赛/培训/知识库）、志愿队（电脑义诊/数字助老）、加入我们四大板块',
        '丰富的交互组件：图片轮播 + Lightbox 灯箱预览、动态分割线、二维码名片、滚动监听导航栏',
        '竞赛成果展示：熵密杯（山西省高校第一）、AI安全竞赛（全国二等奖）、蓝桥杯等完整战绩',
        '全端适配：响应式设计 + 移动端抽屉式菜单，部署于 Vercel',
      ],
      learnings:
        '从协会实际需求出发，完整经历了一个面向真实用户的产品从 0 到 1 的过程。学会了如何用视觉设计传递技术组织的品牌调性，也理解了「好看不够，好用才行」的产品思维。',
    },
  },
]

export function getProjectById(id: string | null | undefined): Project | undefined {
  if (!id) return undefined
  return projects.find(p => p.id === id)
}
