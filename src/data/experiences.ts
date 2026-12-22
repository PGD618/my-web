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
    role: '前线部署工程师实习生（FDE）',
    org: '万境千寻（北京）科技有限公司',
    orgDesc: '具身智能机器人平台 · 商业化交付与技术运营',
    description:
      '立足商业化产线与客户 POC 一线，作为 FDE 端到端衔接具身智能平台研发与真实工业/物流场景——覆盖全流程 Workflow 编排、技术运营可观测看板（0→1 上线）、边缘端全栈排障与 VLM 数据工程工具链建设。',
    highlights: [
      '沉淀通用机器人作业 workflow 骨架与跨项目复用模块，落地物流、汽车制造、工业上下料及大型展会等多类真实场景，新项目搭建周期缩短约 60%',
      '从 0 到 1 建设技术运营指标体系与 POC 指标看板并推动正式上线，打通节点级埋点、SQL/OTel 加工与可视化验收，故障定位速度平均提升 43.7%',
      '负责边缘端（Jetson Thor / Linux / ROS 2 / CycloneDDS）及 HMI/推理全链路现场排障与大包准出验证，沉淀多套标准 SOP 并反向推动平台迭代',
      '自研面向复杂 SKU 场景的 VLM 自动化形态/颜色识别与分层筛选工具链，深度参与 4+ 项目数采与 VLA 模型从训练到真机部署的完整闭环',
    ],
    tags: ['FDE', 'Python', 'ROS 2', 'Workflow', '可观测性 / OTel', 'VLM 数据工程', '具身智能交付'],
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
