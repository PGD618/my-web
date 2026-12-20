import type { IconType } from 'react-icons'
import { FiMail, FiMusic, FiHeart, FiCompass, FiMessageSquare } from 'react-icons/fi'
import { SiGithub } from 'react-icons/si'

// 粉龄基准：2026 年为 12 年许嵩老粉 / 10 年林俊杰粉，之后每年 +1。
// 不在模块顶层调用 new Date()，由服务端按 Asia/Shanghai 时区计算并作为 props 注入，杜绝跨时区 / ISR 水合不一致。
export const FAN_YEARS_BASE_YEAR = 2026

export function getBeijingYear(date: Date = new Date()): number {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
  }).format(date)
  const parsed = Number.parseInt(formatted, 10)
  return Number.isFinite(parsed) ? parsed : FAN_YEARS_BASE_YEAR
}

function getFanYears(year: number = FAN_YEARS_BASE_YEAR) {
  const offset = Math.max(0, year - FAN_YEARS_BASE_YEAR)
  return {
    xuSongYears: 12 + offset,
    linJunjieYears: 10 + offset,
  }
}

export const tags = [
  '山西大学 · 软件工程',
  '全栈与 AI 系统',
  '日常 INFJ / 工作 INTJ',
  '情绪稳定',
  '声律 · 运动 · 慢热真诚',
]

export function getProfileStats(year: number = FAN_YEARS_BASE_YEAR) {
  const { xuSongYears, linJunjieYears } = getFanYears(year)
  return [
    { value: '大三', label: '山西大学 · 软工', note: '2024 — 2028' },
    { value: '2 段', label: 'AI & 具身智能实习', note: '语核科技 · 万境千寻' },
    { value: `${xuSongYears} 年`, label: '许嵩听众', note: '声律常伴' },
    { value: `${linJunjieYears} 年`, label: '林俊杰歌迷', note: '循声而行' },
  ]
}

export const stats = getProfileStats(FAN_YEARS_BASE_YEAR)

export interface HobbyGroup {
  icon: IconType
  title: string
  en: string
  items: string[]
}

export function getProfileHobbies(year: number = FAN_YEARS_BASE_YEAR): HobbyGroup[] {
  const { xuSongYears, linJunjieYears } = getFanYears(year)
  return [
    {
      icon: FiMusic,
      title: '声律与器乐',
      en: 'Music & Flute',
      items: [`${xuSongYears} 年许嵩老粉`, `${linJunjieYears} 年林俊杰粉`, '自学竹笛中'],
    },
    {
      icon: FiHeart,
      title: '运动与节律',
      en: 'Sports',
      items: ['羽毛球业余选手', '日常慢跑', '持续健身中'],
    },
    {
      icon: FiCompass,
      title: '生活与烟火',
      en: 'Everyday',
      items: ['认真吃喝、不亏待胃口', '杂学知识与好物探索', '乐于倾听、佛系不内耗'],
    },
  ]
}

export const hobbies: HobbyGroup[] = getProfileHobbies(FAN_YEARS_BASE_YEAR)

export const personality = [
  { label: 'MBTI', value: '日常 INFJ · 工作 INTJ' },
  { label: '底色', value: '温和随和 · 共情力强 · 情绪稳定' },
  { label: '协作', value: '好沟通 · 有耐心 · 擅长换位思考' },
  { label: '状态', value: '慢热但真诚 · 也在主动向外打开自己' },
]

export const goals = [
  '深耕全栈工程与 AI / 具身智能系统落地，在真实复杂业务里持续沉淀架构判断力。',
  '长期打磨这座个人主站与独立数字器物，让工具、记忆与表达形成复利。',
  '保持定力与松弛感，认真写代码也认真生活，做靠谱交付、持续生长的工程师。',
]

export type ContactItem =
  | {
      kind: 'copy'
      icon: IconType
      label: string
      value: string
      meta: string
    }
  | {
      kind: 'link'
      icon: IconType
      label: string
      value: string
      meta: string
      href: string
    }
  | {
      kind: 'info'
      icon: IconType
      label: string
      value: string
      meta: string
    }

export const contacts: ContactItem[] = [
  {
    kind: 'copy',
    icon: FiMail,
    label: '电子邮箱',
    value: 'guojinbo618@gmail.com',
    meta: '工作对接与技术交流',
  },
  {
    kind: 'link',
    icon: SiGithub,
    label: 'GitHub',
    value: 'github.com/PGD618',
    meta: '开源项目与提交记录',
    href: 'https://github.com/PGD618',
  },
  {
    kind: 'info',
    icon: FiMessageSquare,
    label: '飞书',
    value: '全平台同名 PGD',
    meta: '日常在线 · 合作沟通优先',
  },
]
