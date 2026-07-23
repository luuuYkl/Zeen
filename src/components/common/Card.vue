<template>
  <a-card
    :class="[
      'custom-card',
      {
        'card--ai': ai,
        'card--glass': glass,
        'card--elevated': elevated,
      },
    ]"
  >
    <template #title v-if="$slots.title">
      <slot name="title" />
    </template>
    <template #extra v-if="$slots.extra">
      <slot name="extra" />
    </template>
    <slot />
    <template #actions v-if="$slots.actions">
      <slot name="actions" />
    </template>
  </a-card>
</template>

<script setup lang="ts">
defineProps<{
  ai?: boolean;
  /** 启用玻璃态效果（background blur glass effect） */
  glass?: boolean;
  /** 使用抬升层级（更高阴影 + 更强模糊） */
  elevated?: boolean;
}>();
</script>

<style scoped>
/* ========================================
   🎴 Card 组件 — floating glass morphology
   soft drop shadows · subtle borders · layered depth
   使用全局 token 变量，接管 Arco 卡片样式
   ======================================== */

/* 穿透 Arco Design 内部样式 */
.custom-card :deep(.arco-card) {
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  box-shadow: var(--elevation-1);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  transition:
    background-color var(--dur-normal) var(--ease-spring-smooth),
    border-color var(--dur-normal) var(--ease-spring-smooth),
    transform var(--dur-normal) var(--ease-spring-smooth),
    box-shadow var(--dur-slow) var(--ease-spring-smooth);
}

.custom-card :deep(.arco-card):hover {
  background: var(--bg-card-hover);
  border-color: var(--border-main);
  transform: translateY(-3px);
  box-shadow: var(--shadow-float);
}

/* 🪟 玻璃态 / 📈 抬升态 / 🤖 AI特殊样式
   均由全局 components.css 中的 .card--glass / .card--elevated / .card--ai 统一提供
   因为 class 已透传至 Arco 的根元素 .arco-card，无需 :deep() 重复声明 */

</style>
