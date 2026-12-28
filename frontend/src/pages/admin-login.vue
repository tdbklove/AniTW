<script setup>
// 站長登入頁，網址是 /admin-login。登入成功後會回到原本要去的後台頁面。
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ActionMessage from '../components/ActionMessage.vue'
import { useAdminAction } from '../composables/useAdminAction.js'
import { usePageTitle } from '../composables/usePageTitle.js'
import { saveAdminSession } from '../services/adminSession.js'
import { postJson } from '../services/apiClient.js'
import { getCurrentSeason } from '../utils/seasonHelper.js'

usePageTitle('站長登入')

const { season } = getCurrentSeason()
const route = useRoute()
const router = useRouter()
const password = ref('')
const { isSaving, errorMessage, run } = useAdminAction()

async function handleLogin() {
  const isSuccess = await run(async () => {
    saveAdminSession(await postJson('/api/admin/login', { password: password.value }))
  }, '')

  if (isSuccess) {
    // 只接受後台網址，避免有人用網址參數把站長帶到其他地方。
    const { redirect } = route.query
    const isAdminPath = typeof redirect === 'string' && /^\/admin(\/|\?|$)/i.test(redirect)
    router.replace(isAdminPath ? redirect : '/admin')
  }
}
</script>

<template>
  <main class="login-page" :data-season="season">
    <div class="login-box">
      <h1 class="page-title mb-4">站長登入</h1>
      <form class="bg-white p-4" @submit.prevent="handleLogin">
        <label class="form-label" for="admin-password">管理密碼</label>
        <input
          id="admin-password"
          v-model="password"
          class="form-control mb-3"
          type="password"
          autocomplete="current-password"
          required
        />
        <ActionMessage :error="errorMessage" />
        <button class="btn btn-primary w-100" type="submit" :disabled="isSaving">
          {{ isSaving ? '登入中…' : '登入' }}
        </button>
      </form>
      <RouterLink class="d-inline-block mt-4 text-reset" to="/">返回前台</RouterLink>
    </div>
  </main>
</template>

<style scoped>
.login-page {
  display: grid;
  align-content: center;
  justify-content: center;
  min-height: 100vh;
  padding: 1rem;
  background: var(--season-color);
}

.login-box {
  width: min(400px, calc(100vw - 2rem));
}

.login-box form {
  border-radius: var(--site-radius);
}
</style>
