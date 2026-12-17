/**
 * 青砚 —— 个人主站的常驻 AI 数字管家配置。
 * 砚台承墨，取「青砚」为名，搭载 MemOS 长期记忆与个人知识检索。
 */
export const PERSONA = {
  name: '青砚',
  latin: 'Qingyan',
  title: '个人主站的执砚人',
  tagline: 'MemOS 长期记忆 · 混合知识检索',
  greeting: '我是青砚，替主人守着这座主站',
  greetingSub: '关于郭金波的项目实践、技术架构与成长经历，直接问我。',
  errorReply: '墨干了，这句我没接住。稍后再试一次。',
  stages: {
    retrieving: '检索记忆与知识库',
    thinking: '研墨构思中',
    streaming: '书写中',
  },
} as const

export const AVATAR_SRC = '/avatar/pgd.png'

export interface PromptSuggestion {
  category: string
  prompt: string
}

export const PROMPT_SUGGESTIONS: PromptSuggestion[] = [
  {
    category: 'PROFILE',
    prompt: '简单介绍一下你自己和郭金波',
  },
  {
    category: 'PROJECTS',
    prompt: '最近在做哪些项目和独立模块？',
  },
  {
    category: 'ARCHITECTURE',
    prompt: '介绍一下这个主站和青砚的架构',
  },
  {
    category: 'EXPERIENCE',
    prompt: '聊聊万境千寻和语核科技的实习经历',
  },
]
