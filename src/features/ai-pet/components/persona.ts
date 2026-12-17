/**
 * 青砚 —— 个人主站的常驻 AI 助手人格配置。
 * 砚台承墨，取「青砚」为名，搭载 MemOS 长期记忆与个人知识检索。
 */
export const PERSONA = {
  name: '青砚',
  latin: 'Qingyan',
  title: '个人主站的执砚人',
  tagline: '了解主人的项目、经历与长期记忆',
  greeting: '我是青砚，替主人守着这座主站。',
  greetingSub: '关于主人的项目、履历、技术思考或日常碎片，都可以直接问我。',
  bubble: '与青砚对话',
  errorReply: '墨干了，这句我没接住。稍后再问我一次。',
  thinking: '研墨中',
} as const

/**
 * 立绘帧列表。目前仅放置单帧静态立绘，避免浏览器发出多余的 404 探测请求；
 * 后续在 public/avatar/ 补充多帧 PNG 后在此追加路径即可自动循环播放。
 */
export const IDLE_FRAMES = ['/avatar/pgd.png'] as const

/** 每帧停留毫秒数 */
export const FRAME_DURATION = 420
