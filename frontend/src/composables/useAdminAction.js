// 後台「按下按鈕 → 送出 → 顯示結果」的共用流程，搭配 ActionMessage.vue 使用。

import { ref } from 'vue'

export function useAdminAction() {
  const isSaving = ref(false)
  const successMessage = ref('')
  const errorMessage = ref('')

  /**
   * @param {() => Promise<any>} action 要執行的動作
   * @param {string} successText 成功時顯示的文字
   * @returns {Promise<boolean>} 是否成功
   */
  async function run(action, successText) {
    // 上一個動作還沒完成時不重複送出，避免連點兩次。
    if (isSaving.value) {
      return false
    }

    isSaving.value = true
    successMessage.value = ''
    errorMessage.value = ''
    try {
      await action()
      successMessage.value = successText
      return true
    } catch (error) {
      errorMessage.value = error.message
      return false
    } finally {
      isSaving.value = false
    }
  }

  return { isSaving, successMessage, errorMessage, run }
}
