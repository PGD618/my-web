import type { IconType } from 'react-icons'
import { FiExternalLink, FiGithub, FiBriefcase, FiGlobe } from 'react-icons/fi'

export type ProjectCategory = 'module' | 'opensource' | 'internship' | 'product'
export type ProjectStatus = 'live' | 'building' | 'shipped'

export interface ProjectLink {
  label: string
  url: string
  icon?: IconType
}

export interface Project {
  id: string
  title: string
  subtitle: string
  description: string
  category: ProjectCategory
  status: ProjectStatus
  tags: string[]
  accent: string
  gradient: string
  links: ProjectLink[]
  year: string
  featured?: boolean
  internship?: boolean
  /** 是否在首页「精选作品与模块」中展示 */
  homeFeatured?: boolean
  /** 特殊站内交互动作（例如唤醒青砚） */
  action?: 'open-ai-pet'
  detail?: {
    background?: string
    role?: string
    highlights?: string[]
    learnings?: string
  }
}

/**
 * 主站作品与独立模块注册表。
 * 后续新增独立小模块（站内路由 `/apps/<slug>` 或独立域名）或开源项目时，
 * 只需在此追加一条配置即可自动接入首页精选与 /projects 筛选视图。
 */
export const projects: Project[] = [
  {
    id: 'zenith-hub',
    title: 'PGD Studio & 青砚 AI',
    subtitle: '个人主站与长期记忆 Agent · 持续演进',
    description: '你正在浏览的这座个人主站及其独立 AI 内核。主站以 Next.js 16 承接未来独立模块与私人控制台，底层对接独立 FastAPI Agent 服务——集双路混合检索（LanceDB + SQLite FTS5）、MemOS 图谱/向量长期记忆与可插拔多模型通道于一体。',
    category: 'module',
    status: 'live',
    tags: ['Next.js 16', 'FastAPI', 'MemOS', 'LanceDB', 'Gemini 4', 'SSE'],
    accent: 'text-blue-400',
    gradient: 'from-blue-500/40 via-indigo-500/30 to-transparent',
    links: [
      { label: 'Live Hub', url: 'https://pgdream.cn', icon: FiGlobe },
      { label: 'GitHub', url: 'https://github.com/PGD618', icon: FiGithub },
    ],
    year: '2026——至今',
    featured: true,
    homeFeatured: true,
    action: 'open-ai-pet',
    detail: {
      background: '想把个人网站从静态名片升级为「公开作品集 + 私人数字中枢 + 常驻 AI 分身」：访客可以直接向青砚了解我的经历、项目与思考，而站主本人登录后可管理长期记忆并直达私人自托管服务。',
      role: '独立架构设计与全栈实现，涵盖 Next.js 展示与 BFF 代理层、Python RAG/记忆服务、MemOS 集成与部署运维。',
      highlights: [
        '双仓库单向解耦架构：my-web 负责身份认证（bcrypt + jose JWT + IP 限速）与轻量代理，my-web-agent 专注检索、记忆与模型编排，跨服务靠 X-Service-Token 守住信任边界',
        '长期记忆与身份隔离：接入 MemOS（Neo4j + Qdrant）承载站主长期记忆；owner 对话在 SSE 结束后经 BackgroundTasks 异步写入且按原话哈希查重，guest 只读不写并靠提示词守隐私红线',
        '多轮混合检索链路：会话护栏（50 轮 / 2 小时）+ 滑动窗口摘要压缩 + 轻量模型指代消解改写，LanceDB 向量与 SQLite FTS5 trigram 混合召回',
        '可插拔多模型工厂：显式支持 Gemini 4 / Claude / OpenAI 兼容通道，按主回答、轻量改写与后台叙述分档配置模型与思考强度',
      ],
      learnings: '从自研四表审核流到整体迁移 MemOS，深刻体会到个人工程里「做减法」和「守边界」的价值——把复杂基础设施交给专业组件，把精力留在真正体现产品体验的地方。',
    },
  },
  {
    id: 'spirit-ai-workflow',
    title: '万境千寻 · 实习项目',
    subtitle: 'Workflow 开发 · 万境千寻（北京）',
    description: 'Mozbrain / CapturEx 具身智能机器人平台，面向客户 POC 交付的机器人作业 Workflow 引擎。基于自研 Overmind 框架搭建图状态机式工作流骨架，并针对不同产线场景做业务改造与埋点监控建设。',
    category: 'internship',
    status: 'shipped',
    internship: true,
    homeFeatured: true,
    tags: ['Python', 'Overmind', 'ROS2', 'gRPC', 'WebSocket', 'FastAPI', 'Docker'],
    accent: 'text-sky-400',
    gradient: 'from-sky-500/40 via-cyan-500/20 to-transparent',
    links: [
      { label: 'Company', url: 'https://www.spirit-ai.com/', icon: FiBriefcase },
    ],
    year: '2026.07——至今',
    detail: {
      background: 'Mozbrain 是面向机器人具身智能的大脑系统，CapturEx 为其配套的数据采集与作业执行后端。作为 SE 随 mentor 驻场客户 POC 交付，核心任务是把通用 workflow 引擎按不同产线场景（仓储分拣、电池检测等）做业务改造落地。',
      role: '与 mentor 共同负责 Workflow 骨架搭建与业务场景适配，重点负责技术运营指标体系的搭建，同时参与数据采集环节建设。',
      highlights: [
        '搭建通用 workflow 骨架并沉淀至 main 分支，已稳定应用于 2 个客户项目的产线场景，新项目搭建周期缩短约 60%',
        '在 main 分支搭建节点级埋点监控，覆盖全部项目；并在 workflow 层搭建业务埋点，覆盖 2 个稳定项目，故障定位速度平均提升 43.7%',
        '参与数采环节，已应用于 4 个项目，并了解 VLA 模型训练/后训练流程与真实产线部署的衔接关系',
      ],
      learnings: '第一次以 SE 角色驻场交付，体会到工程落地不只是把 workflow 跑通，更要兼顾不同客户场景的差异化需求和可运营性。搭建埋点监控体系的过程中，也对机器人作业全链路的故障归因有了更系统的理解。',
    },
  },
  {
    id: 'noumi-server',
    title: 'Noumi Server',
    subtitle: 'AI Agent 平台 · 语核科技',
    description: '参与研发的 AI Agent 编排平台，采用 Monorepo 架构，集成了前端交互、后端控制面、AI Proxy 与 Docker 容器编排。涉及用户 workspace、认证鉴权、AI 模型接入等全栈能力。',
    category: 'internship',
    status: 'shipped',
    internship: true,
    tags: ['Bun/Hono', 'React', 'TypeScript', 'Prisma', 'PostgreSQL', 'Docker', 'AI SDK'],
    accent: 'text-violet-400',
    gradient: 'from-violet-500/40 via-purple-500/20 to-transparent',
    links: [
      { label: 'Website', url: 'https://noumi.ai/', icon: FiExternalLink },
      { label: 'Company', url: 'https://langcore.cn/', icon: FiBriefcase },
    ],
    year: '2026.03——2026.07',
    detail: {
      background: 'Langhub 是语核科技基于已验证的 Agentic RAG 技术推出的自学习 AI 数字员工平台，旨在攻克传统 RAG 在复杂业务场景中的能力瓶颈——让 AI 真正吃透企业私有知识，像领域专家一样思考并完成复杂工作。',
      role: '参与 IM 集成模块的全栈开发与 AI Proxy 代理层的优化维护。作为初创团队核心研发，深度介入产品设计与技术实现的全流程，从前端交互到后端调度均有实际产出。',
      highlights: [
        '飞书 / Telegram / Discord / WhatsApp 多平台 IM 统一接入：将四种协议差异极大的 IM 平台通过 adapter 层收敛为统一业务事件，支持群聊 mention 识别与项目作用域隔离',
        'AI Proxy 多模型调度与请求级 failover：参与通道健康探测、计费预授权与 usage 结算链路，保障高并发下不丢账、不重扣',
        '全栈 Monorepo 工程实践：在 Bun + Hono + React + Prisma 技术栈下，参与 workspace 模块前后端联调与旧容器 UI 迁移兼容',
        '用户容器 runtime 代理与唤醒：参与 workspace API 代理路径设计与按需唤醒逻辑，处理 CORS、token 注入与 header 过滤',
      ],
      learnings: '第一次参与商业级产品落地，在初创公司环境中完整经历了从需求讨论、产品设计到研发上线的全流程。不仅完善了 Bun/Hono 全栈技术栈的实战经验，更深刻理解了 AI 产品从"能跑"到"可商用"之间的工程差距。',
    },
  },
  {
    id: 'aitourjin',
    title: '智绘山河——AI"晋"行时',
    subtitle: 'AI 行程规划 · 竞赛国赛作品',
    description: '一个集景点展示、美食酒店预订、后台管理于一体的现代旅游服务平台。获得中国大学生计算机设计大赛山西省一等奖，晋级国赛。核心亮点是基于 DeepSeek 与 RAG 的 AI 智能行程规划。',
    category: 'product',
    status: 'live',
    featured: true,
    homeFeatured: true,
    tags: ['Next.js 16', 'TypeScript', 'Supabase', 'DeepSeek API', 'Zustand', 'ECharts'],
    accent: 'text-emerald-400',
    gradient: 'from-emerald-500/40 via-teal-500/20 to-transparent',
    links: [
      { label: 'Website', url: 'https://www.aitourjin.online/', icon: FiExternalLink },
    ],
    year: '2026.03——2026.05',
    detail: {
      background: '将山西深厚的文化特色与现代科技相融合，紧扣旅游热潮下突出的山西旅游成本高、规划难等问题，设计了从规划到出行的全流程服务平台。未来有意向与山西文旅局合作，助力家乡文旅宣传。',
      role: '团队唯一开发，兼任产品设计与测试。独立负责全部前后端代码、AI 行程规划模块、数据库设计与产品交互流程。',
      highlights: [
        '基于 DeepSeek + RAG 的 AI 行程规划引擎：DashScope text-embedding-v4 + Supabase pgvector 构建山西文化知识库，通过结构化 system prompt 生成带地理校验的 JSON 行程',
        '模块化架构与可扩展性：相较同类智能体模块化程度高，引入新工具后可手动调整逻辑，节约因知识库变化导致的模型微调成本',
        '可视化交互体验：摒弃传统长对话，通过模块可视化帮助用户匹配出行偏好，打造沉浸式个性化旅游体验',
        'AI 实时对话修改行程：生成后可通过自然语言聊天调整细节，PrePlanAgent 维护统一上下文',
        '全栈 TypeScript 架构 + 完整后台：Next.js 16 App Router + Supabase + Tailwind CSS v4，支持景点/美食/酒店/轮播图/趣味测试的 CRUD 管理',
      ],
      learnings: '独立负责一个完整全栈产品从 0 到 1 的交付，兼任产品设计与测试，深刻理解了"代码写得好"和"产品拿得出手"之间的差距。同时意识到技术不只是工具，更是连接家乡文化与现代需求的桥梁。',
    },
  },
  {
    id: 'golden-nanmu-music',
    title: '金丝楠音乐',
    subtitle: '开源本地音乐播放器 · Tauri + Rust',
    description: '一个使用 Rust + Tauri 构建的本地无损音乐播放器，从零起步 4 小时交付。支持本地 FLAC 元数据解析、播放列表管理、LRC 歌词滚动同步、全局快捷键与系统托盘。',
    category: 'opensource',
    status: 'shipped',
    tags: ['Tauri', 'Rust', 'React', 'TypeScript'],
    accent: 'text-amber-400',
    gradient: 'from-amber-500/40 via-yellow-500/20 to-transparent',
    links: [
      { label: 'GitHub', url: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music', icon: FiGithub },
    ],
    year: '2026.03',
    detail: {
      background: '自己攒了不少 FLAC 高音质音乐却找不到一款 UI 好看的本地播放器，恰逢网安比赛要求全程内网不能联网，于是比赛前一晚用 4 小时借助 AI 完成了整个项目的开发。名字取自"金丝楠"谐音"金思楠"——藏着一个"金"字，也藏着一个对某人的念想，是未来个人 IP 的雏形。',
      role: '独立开发，全程由 AI 辅助完成，包括 Rust 后端与 React 前端。',
      highlights: [
        '音频元数据解析：Rust lofty 库读取本地音乐文件的封面、歌手、歌词等元数据',
        '本地音乐库管理：文件夹选择 + 递归扫描 + Tauri asset protocol 加载本地文件',
        '播放控制完整：播放/暂停/上下首、顺序/随机/单曲循环、进度拖动、音量调节',
        '歌词滚动同步：解析 LRC 时间戳，实现歌词自动高亮与平滑滚动',
        '全局快捷键：录制自定义快捷键，支持窗口最小化时后台控制',
        '系统托盘：关闭窗口隐藏到托盘，开机自启动',
      ],
      learnings: '4 小时从零交付一个完整桌面应用，验证了 AI 辅助开发在紧急场景下的可行性。同时也体会到，好的工具类产品不仅要功能完整，更要让用户在使用时感受到设计的美感和细节。',
    },
  },
  {
    id: 'pp-diary',
    title: 'PP的日记',
    subtitle: '个人日记应用 · Next.js + Supabase',
    description: '一个小而美的个人日记应用，支持用户注册登录、创建/编辑/删除日记、标签分类管理。内置粉色/蓝色双主题切换，采用 Framer Motion 交互动画，全响应式设计。',
    category: 'product',
    status: 'live',
    tags: ['Next.js 15', 'TypeScript', 'Supabase', 'Auth', 'Framer Motion'],
    accent: 'text-pink-400',
    gradient: 'from-pink-500/35 via-rose-500/20 to-transparent',
    links: [
      { label: 'Website', url: 'https://pp-s-diary.vercel.app/', icon: FiExternalLink },
    ],
    year: '2025.06——2025.07',
    detail: {
      background: '第一个全栈练手项目，想做一个真正简洁、私密的个人日记应用，记录生活点滴，给未来的自己留一份回忆。',
      role: '独立全栈开发，从产品设计到前后端实现一手完成。',
      highlights: [
        '粉色/蓝色双主题切换：自定义 useTheme hook + localStorage 持久化 + storage 事件跨标签同步',
        '完整用户认证流程：Supabase Auth 注册/登录/登出，AuthContext 全局状态管理',
        '日记 CRUD + 标签系统：创建/编辑/删除/按标签筛选，Supabase RLS 行级安全',
        '交互动画：Framer Motion 页面过渡 + 组件级入场动画',
        '全栈架构：Next.js 15 App Router + Supabase（PostgreSQL + Auth）+ Tailwind CSS v4',
      ],
      learnings: '从零到一独立交付一个完整全栈产品，完整经历了从需求构思、数据库设计、认证流程到前端交互的全流程。上线后被安全审计发现越权漏洞，修复过程中深刻理解了 Supabase RLS 行级安全的重要性，也学会了"小项目"同样需要认真对待安全边界。',
    },
  },
  {
    id: 'sxu-cnta',
    title: 'CNTA 招生官网',
    subtitle: '开源协会站点 · 山西大学计网协会',
    description: '作为山西大学计算机与网络技术协会技术部部长，为协会打造的招生宣传网站。展示协会文化、技术方向、竞赛成果与活动风采，开源持续维护。',
    category: 'opensource',
    status: 'live',
    tags: ['Next.js', 'TypeScript', 'Framer Motion', 'Tailwind CSS'],
    accent: 'text-cyan-400',
    gradient: 'from-cyan-500/35 via-sky-500/20 to-transparent',
    links: [
      { label: 'Website', url: 'https://www.sxu-cnta.online/', icon: FiExternalLink },
      { label: 'GitHub', url: 'https://github.com/PGD618/sxu-cnta', icon: FiGithub },
    ],
    year: '2025.07',
    detail: {
      background: '作为山西大学计算机与网络技术协会（CNTA）部长，为协会打造专业、现代的招生宣传网站，解决传统招新渠道信息分散、展示效果差的问题，让新生能一站式了解协会文化、技术方向和竞赛成果。',
      role: '项目负责人兼全栈开发，从需求调研、视觉设计到前后端实现与部署维护一手完成。',
      highlights: [
        '赛博朋克视觉风格：粒子动画背景 + 视差滚动 + 毛玻璃卡片 + 打字机效果，打造沉浸式技术氛围',
        '多页面架构：首页、技术部（竞赛/培训/知识库）、志愿队（电脑义诊/数字助老）、加入我们四大板块',
        '丰富的交互组件：图片轮播 + Lightbox 灯箱预览、动态分割线、二维码名片、滚动监听导航栏',
        '竞赛成果展示：熵密杯（山西省高校第一）、AI安全竞赛（全国二等奖）、蓝桥杯等完整战绩',
        '全端适配：响应式设计 + 移动端抽屉式菜单，部署于 Vercel',
      ],
      learnings: '从协会实际需求出发，完整经历了一个面向真实用户的产品从 0 到 1 的过程。学会了如何用视觉设计传递技术组织的品牌调性，也理解了"好看不够，好用才行"的产品思维。',
    },
  },
]
