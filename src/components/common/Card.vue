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

/* 🪟 玻璃态 */
.card--glass :deep(.arco-card) {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  box-shadow: var(--elevation-2);
}

.card--glass :deep(.arco-card):hover {
  backdrop-filter: blur(calc(var(--glass-blur) + 4px)) saturate(calc(var(--glass-saturate) + 0.2));
  -webkit-backdrop-filter: blur(calc(var(--glass-blur) + 4px)) saturate(calc(var(--glass-saturate) + 0.2));
  box-shadow: var(--shadow-float-hover);
}

/* 📈 抬升态 */
.card--elevated :deep(.arco-card) {
  background: var(--bg-elevated);
  border: 1px solid var(--border-emphasis);
  box-shadow: var(--elevation-2);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.card--elevated :deep(.arco-card):hover {
  box-shadow: var(--shadow-float-hover);
  transform: translateY(-4px);
}

/* 🤖 AI 特殊样式 */
.card--ai :deep(.arco-card) {
  border-left: 3px solid var(--ai-main);
  background: var(--ai-bg);
  border-color: var(--ai-border);
}

.card--ai :deep(.arco-card-body)::before {
  content: '';
  position: absolute;
  left: var(--space-2);
  top: var(--space-4);
  width: 16px;
  height: 16px;
  background: var(--ai-main);
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z'/%3E%3C/svg%3E");
  mask-size: contain;
  mask-repeat: no-repeat;
  mask-position: center;
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z'/%3E%3C/svg%3E");
  -webkit-mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  opacity: 0.8;
}
</style>
