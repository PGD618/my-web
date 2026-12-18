import type { IconType } from 'react-icons'
import { FiBriefcase, FiBookOpen, FiUsers } from 'react-icons/fi'

export type ExperienceType = 'work' | 'education' | 'community'

export interface Experience {
  id: string
  period: string
  current?: boolean
  role: string
  org: string
  orgDesc?: string
  description: string
  highlights: string[]
  tags: string[]
  icon: IconType
  type: ExperienceType
  askPrompt: string
}

export const experiences: Experience[] = [
  {
    id: 'spirit-ai',
    period: '2026.07 — 至今',
    current: true,
    role: 'Workflow 开发实习生',
    org: '万境千寻（北京）科技有限公司',
    orgDesc: 'Mozbrain / CapturEx · 具身智能机器人平台',
    description:
      '作为 SE 随 mentor 驻场客户 POC 交付，基于自研 Overmind 框架搭建机器人作业 workflow，并针对不同产线场景做业务改造，重点负责技术运营指标体系的搭建。',
    highlights: [
      '搭建通用 workflow 骨架并沉淀至 main 分支，已稳定应用于 2 个客户项目的产线场景，新项目搭建周期缩短约 60%',
      '在 main 分支搭建节点级埋点监控覆盖全部项目，并在 workflow 层建设业务埋点覆盖 2 个稳定项目，故障定位速度平均提升 43.7%',
      '参与数采环节并应用于 4 个项目，理解 VLA 模型训练/后训练流程与真实产线部署的衔接关系',
    ],
    tags: ['Python', 'Overmind', 'ROS2', 'Workflow', 'POC 交付', '运营指标'],
    icon: FiBriefcase,
    type: 'work',
    askPrompt: '详细介绍一下郭金波在万境千寻的实习经历与核心成果',
  },
  {
    id: 'langcore',
    period: '2026.03 — 2026.07',
    role: '全栈研发实习生',
    org: '语核（上海）科技有限公司',
    orgDesc: 'Noumi Server · AI Agent 平台',
    description:
      '参与核心产品 Noumi Server（AI Agent 编排平台）全栈研发，覆盖多平台 IM 集成、AI Proxy 代理层调度、Monorepo 工程化与容器唤醒链路。',
    highlights: [
      '通过统一 adapter 层收敛飞书 / Telegram / Discord / WhatsApp 四种协议，支持群聊 mention 识别与项目作用域隔离',
      '参与 AI Proxy 多模型调度、请求级 failover、计费预授权与 usage 结算链路优化，保障高并发下账务一致',
      '在 Bun + Hono + React + Prisma 技术栈下完成 workspace 模块前后端联调、旧容器 UI 迁移及按需唤醒代理',
    ],
    tags: ['Bun/Hono', 'React', 'TypeScript', 'Prisma', 'Docker', 'AI Proxy'],
    icon: FiBriefcase,
    type: 'work',
    askPrompt: '聊聊郭金波在语核科技参与 Noumi Server 的全栈研发经历',
  },
  {
    id: 'sxu-cnta',
    period: '2025 — 2026',
    role: '技术部部长',
    org: '山西大学计算机与网络技术协会',
    orgDesc: 'CNTA · 校园技术社区',
    description:
      '担任协会技术部部长，负责技术方向规划与新生培养，主导协会招生官网设计与开发并推动社区开源协作。',
    highlights: [
      '主导协会招生官网开发与上线维护（sxu-cnta.online）',
      '组织校内技术分享、竞赛备赛交流与新生入门培训',
      '推动协会项目规范化与开源文化沉淀',
    ],
    tags: ['社区运营', '技术分享', 'Next.js', '开源协作'],
    icon: FiUsers,
    type: 'community',
    askPrompt: '介绍一下郭金波在山西大学计网协会（CNTA）的经历',
  },
  {
    id: 'sxu-edu',
    period: '2024 — 2028',
    role: '软件工程 · 本科在读',
    org: '山西大学',
    orgDesc: '双一流 · 软件工程',
    description:
      '系统夯实计算机专业基础；起点普通，因此更愿意沉下心多学多做、加倍追赶，把工程实践与竞赛打磨落到实处。',
    highlights: [
      '中国大学生计算机设计大赛山西省一等奖（晋级国赛）等多项竞赛获奖',
      '持续深耕全栈工程、TypeScript 与 AI Agent 系统实践',
      '长期维护个人技术笔记与开源项目，沉淀可复用的工程方法',
    ],
    tags: ['软件工程', '学科竞赛', '全栈实践'],
    icon: FiBookOpen,
    type: 'education',
    askPrompt: '介绍一下郭金波的教育背景和校园成长经历',
  },
]

export const typeConfig: Record<
  ExperienceType,
  {
    label: string
    dot: string
    badge: string
    hairline: string
    glow: string
  }
> = {
  work: {
    label: '实习',
    dot: 'bg-blue-400',
    badge: 'border-blue-400/25 bg-blue-500/10 text-blue-300',
    hairline: 'from-blue-500/45 via-sky-400/20 to-transparent',
    glow: 'rgba(59, 130, 246, 0.1)',
  },
  community: {
    label: '社区',
    dot: 'bg-emerald-400',
    badge: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
    hairline: 'from-emerald-500/40 via-teal-400/20 to-transparent',
    glow: 'rgba(16, 185, 129, 0.1)',
  },
  education: {
    label: '教育',
    dot: 'bg-violet-400',
    badge: 'border-violet-400/25 bg-violet-500/10 text-violet-300',
    hairline: 'from-violet-500/40 via-purple-400/20 to-transparent',
    glow: 'rgba(139, 92, 246, 0.1)',
  },
}
