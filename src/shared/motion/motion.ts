import type { Transition, Variants } from 'framer-motion'

/** 全站统一的 ease-out-quint 缓动曲线：起势利落、收尾绵长克制 */
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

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
  delay = 0.05,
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
