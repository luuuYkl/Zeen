<template>
  <div class="simple-fab">
    <button @click="testClick">测试按钮</button>
    <div v-if="showMenu" class="menu">
      <button @click="goToPlan">去创建计划</button>
      <button @click="goToSchedule">去创建日程</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const showMenu = ref(false)

function testClick() {
  showMenu.value = !showMenu.value
}

function goToPlan() {
  router.push('/plan/create')
}

function goToSchedule() {
  router.push('/schedule')
}
</script>

<style scoped>
.simple-fab {
  position: absolute;
  bottom: 100px;
  right: 20px;
  z-index: var(--z-dropdown);
}

.menu {
  background: var(--bg-elevated);
  border: 1px solid var(--border-main);
  padding: 10px;
  margin-bottom: 10px;
}

button {
  display: block;
  margin: 5px 0;
  padding: 10px;
  background: var(--color-brand-500);
  color: var(--text-inverse);
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
</style>