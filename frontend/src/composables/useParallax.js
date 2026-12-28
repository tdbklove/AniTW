// 滾動視差：捲動頁面時，讓畫面中的圖片與文字用不同速度移動，看起來有前後距離。
// 這裡只負責算出「捲了多少」，每個元素要移動多快，由元件自己的 CSS 決定。

import { onBeforeUnmount, onMounted } from 'vue'

/**
 * 在指定區塊寫入 CSS 變數 --parallax（單位 px）。
 * 0 代表元素在原本設計的位置：頁面最上方的區塊是「還沒捲動時」，
 * 其他區塊是「捲到畫面正中央時」。往下捲會變大，往上捲會變小。
 * CSS 用法：transform: translateY(calc(var(--parallax) * 0.3))，0.3 就是移動速度。
 * @param {import('vue').Ref<HTMLElement|null>} sectionRef 要加上效果的區塊
 */
export function useParallax(sectionRef) {
  let frameId = 0

  function update() {
    frameId = 0
    const section = sectionRef.value
    if (!section) {
      return
    }

    const { top, height, bottom } = section.getBoundingClientRect()
    // 完全離開畫面時不用計算，節省效能。
    if (bottom < 0 || top > window.innerHeight) {
      return
    }

    // 先算出區塊在整個頁面的位置，再找出「捲到哪裡時，位移應該是 0」。
    const pageTop = window.scrollY + top
    const isAtPageTop = pageTop < window.innerHeight / 2
    const startScroll = isAtPageTop ? 0 : pageTop + height / 2 - window.innerHeight / 2
    section.style.setProperty('--parallax', `${Math.round(window.scrollY - startScroll)}px`)
  }

  function requestUpdate() {
    // 捲動事件一秒可能觸發上百次，requestAnimationFrame 讓每個畫面最多只算一次。
    if (!frameId) {
      frameId = requestAnimationFrame(update)
    }
  }

  onMounted(() => {
    // 有些人看到大量移動會頭暈，在系統設定「減少動態效果」時就不啟用。
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    // passive 告訴瀏覽器我們不會阻止捲動，捲起來才順。
    window.addEventListener('scroll', requestUpdate, { passive: true })
    window.addEventListener('resize', requestUpdate)
    requestUpdate()
  })

  onBeforeUnmount(() => {
    window.removeEventListener('scroll', requestUpdate)
    window.removeEventListener('resize', requestUpdate)
    cancelAnimationFrame(frameId)
  })
}
