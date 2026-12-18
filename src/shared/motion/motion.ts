import type { Transition, Variants } from 'framer-motion'

/** 全站统一的 ease-out-quint 缓动曲线：起势利落、收尾绵长克制 */
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

/** 建筑幕布/卷轴开合曲线：前段蓄力、中段舒展、末段静稳落定 */
export const EASE_CURTAIN: [number, number, number, number] = [0.76, 0, 0.24, 1]

/** 极克制微反冲弹簧：用于侧边栏光条、筛选滑块等共享元素位移，无卡通回弹 */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 36,
  mass: 0.75,
}

/** 页面根容器：子元素依次淡入 */
export function staggerContainer({
  stagger = 0.06,
  delay = 0.06,
}: {
  stagger?: number
  delay?: number
}): Variants {
  return {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: stagger, delayChildren: delay },
    },
  }
}

/** 页面区块：从下方 offset 像素处克制上浮落位 */
export function fadeUpItem({
  offset = 14,
  duration = 0.52,
}: {
  offset?: number
  duration?: number
}): Variants {
  return {
    hidden: { opacity: 0, y: offset },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration, ease: EASE_OUT },
    },
  }
}

/** 水平浮现：用于时间线卡片从纵轴向外展开、抽屉内章节依次滑入 */
export function slideInXItem({
  offset = -16,
  duration = 0.54,
}: {
  offset?: number
  duration?: number
}): Variants {
  return {
    hidden: { opacity: 0, x: offset },
    show: {
      opacity: 1,
      x: 0,
      transition: { duration, ease: EASE_OUT },
    },
  }
}

/** 轻盈定焦：用于数字统计卡、聚光提问卡的微妙缩放落位 */
export function scaleInItem({
  scale = 0.955,
  y = 8,
  duration = 0.48,
}: {
  scale?: number
  y?: number
  duration?: number
}): Variants {
  return {
    hidden: { opacity: 0, scale, y },
    show: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration, ease: EASE_OUT },
    },
  }
}

/** 遮罩文字升起：配合外层 overflow-hidden，实现印刷排版级标题落墨感 */
export function maskRiseItem({
  delay = 0,
  duration = 0.68,
}: {
  delay?: number
  duration?: number
} = {}): Variants {
  return {
    hidden: { y: '108%', opacity: 0.01 },
    show: {
      y: '0%',
      opacity: 1,
      transition: { duration, delay, ease: EASE_OUT },
    },
  }
}
