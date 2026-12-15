<script setup lang="ts">
import { watch, computed } from 'vue'
import { useGameStore } from './stores/game'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'

const gameStore = useGameStore()
const { config } = storeToRefs(gameStore)
const route = useRoute()

const steps = [
  { path: '/', label: 'Set up' },
  { path: '/curator', label: 'Choose pictures' },
  { path: '/assign', label: 'Arrange rounds' },
  { path: '/game', label: 'Play' },
]

const showHeader = computed(() => !['/game', '/print-key'].includes(route.path))
const currentStep = computed(() => steps.findIndex(s => s.path === route.path))
const isChristmas = computed(() => config.value.theme === 'christmas')

// Generated once so flakes don't jump around on re-render.
const snowflakes = Array.from({ length: 50 }, () => {
  const size = Math.random() * 4 + 2
  return {
    left: `${Math.random() * 100}vw`,
    animationDuration: `${Math.random() * 6 + 6}s`,
    animationDelay: `${Math.random() * -12}s`,
    width: `${size}px`,
    height: `${size}px`,
  }
})

watch(isChristmas, on => document.body.classList.toggle('theme-christmas', on), { immediate: true })
</script>

<template>
  <div v-if="isChristmas" class="snow no-print" aria-hidden="true">
    <div v-for="(style, n) in snowflakes" :key="n" class="snowflake" :style="style"></div>
  </div>

  <header v-if="showHeader" class="app-header no-print">
    <router-link to="/" class="wordmark">Image Trivia</router-link>
    <nav v-if="currentStep !== -1" aria-label="Game creation steps">
      <ol class="steps">
        <li
          v-for="(step, i) in steps"
          :key="step.path"
          :class="{ done: i < currentStep, current: i === currentStep }"
          :aria-current="i === currentStep ? 'step' : undefined"
        >
          <span class="step-num">{{ i + 1 }}</span>
          <span class="step-label">{{ step.label }}</span>
        </li>
      </ol>
    </nav>
  </header>

  <main :class="{ 'full-bleed': !showHeader }">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </main>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  padding: 1rem clamp(1rem, 3vw, 2.5rem);
  border-bottom: 1px solid var(--line);
}

.wordmark {
  font-size: 1.5rem;
  font-weight: 900;
  font-stretch: 70%;
  color: var(--text);
  text-decoration: none;
  letter-spacing: 0.01em;
}

.steps {
  display: flex;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.75rem 0.35rem 0.4rem;
  border-radius: 999px;
  color: var(--text-dim);
  font-size: 0.9rem;
  font-weight: 500;
}

.step-num {
  display: grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  border: 1px solid var(--line);
  font-size: 0.8rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.steps li.done .step-num {
  border-color: var(--text-dim);
}

.steps li.current {
  color: var(--text);
  background: var(--surface);
}

.steps li.current .step-num {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}

main {
  padding: clamp(1rem, 3vw, 2.5rem);
}

main.full-bleed {
  padding: 0;
}

@media (max-width: 760px) {
  .app-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .step-label {
    display: none;
  }

  .steps li:not(.current) {
    padding-inline: 0.2rem;
  }

  .steps li.current .step-label {
    display: inline;
  }
}
</style>
