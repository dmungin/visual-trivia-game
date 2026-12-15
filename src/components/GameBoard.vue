<script setup lang="ts">
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import Timer from './Timer.vue'

const gameStore = useGameStore()
const router = useRouter()
const { currentRoundImages, state, config } = storeToRefs(gameStore)

const showAnswers = ref(false)
const optimalCols = ref(4)
const tileSize = ref(200)
const gridRef = ref<HTMLElement | null>(null)

const GAP = 12

/** Pick the column count that gives the largest square tiles that still fit without scrolling. */
function calculateOptimalGrid() {
  const count = currentRoundImages.value.length
  if (!count) return

  const width = gridRef.value?.clientWidth || window.innerWidth - 32
  const height = gridRef.value?.clientHeight || window.innerHeight - 140

  let bestSize = 0
  let bestCols = Math.ceil(Math.sqrt(count))

  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols)
    const size = Math.min((width - GAP * (cols - 1)) / cols, (height - GAP * (rows - 1)) / rows)
    if (size > bestSize) {
      bestSize = size
      bestCols = cols
    }
  }

  optimalCols.value = bestCols
  tileSize.value = Math.floor(bestSize)
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  if (!state.value.isPlaying) {
    router.replace('/')
    return
  }
  calculateOptimalGrid()
  if (gridRef.value) {
    resizeObserver = new ResizeObserver(calculateOptimalGrid)
    resizeObserver.observe(gridRef.value)
  }
})

onUnmounted(() => resizeObserver?.disconnect())

watch(() => currentRoundImages.value.length, calculateOptimalGrid)

const isLive = computed(() => state.value.roundStatus === 'active' || state.value.roundStatus === 'paused')
const isPaused = computed(() => state.value.roundStatus === 'paused')
// Pictures are hidden before a round, while paused, and after time runs out (until answers are shown).
const isHidden = computed(() => isPaused.value || (!isLive.value && !showAnswers.value))
const isLastRound = computed(() => state.value.currentRound >= config.value.rounds)
const minutesLabel = computed(() => {
  const seconds = config.value.timePerRound
  if (seconds < 60) return `${seconds} seconds`
  const m = seconds / 60
  return `${m} ${m === 1 ? 'minute' : 'minutes'}`
})

const timerStatus = computed(() => {
  switch (state.value.roundStatus) {
    case 'active': return 'running'
    case 'paused': return 'paused'
    default: return 'stopped'
  }
})

function onStartRound() {
  gameStore.startRound()
  showAnswers.value = false
}

function onPauseToggle() {
  if (state.value.roundStatus === 'active') gameStore.pauseRound()
  else if (state.value.roundStatus === 'paused') gameStore.resumeRound()
}

function onTimeout() {
  gameStore.timeoutRound()
}

function onNextRound() {
  showAnswers.value = false
  if (!isLastRound.value) {
    gameStore.endRound()
  } else {
    gameStore.endGame()
    router.push('/results')
  }
}

function onExit() {
  if (confirm('Leave this game? Progress in the current round will be lost.')) {
    gameStore.endGame()
    router.push('/assign')
  }
}
</script>

<template>
  <div class="board">
    <header class="board-head">
      <div class="round-label">
        <span class="round-word">Round</span>
        <span class="round-num">{{ state.currentRound }}</span>
        <span class="round-of">of {{ config.rounds }}</span>
      </div>

      <div class="head-actions">
        <template v-if="isLive">
          <button class="btn" @click="onPauseToggle">
            {{ state.roundStatus === 'paused' ? 'Resume' : 'Pause' }}
          </button>
          <button class="btn btn-ghost" @click="onTimeout">End round</button>
        </template>
        <template v-else-if="state.roundStatus === 'complete'">
          <button class="btn" @click="showAnswers = !showAnswers">
            {{ showAnswers ? 'Hide answers' : 'Show answers' }}
          </button>
          <button class="btn btn-primary" @click="onNextRound">
            {{ isLastRound ? 'Finish game' : 'Next round' }}
          </button>
        </template>
        <button v-else class="btn btn-ghost" @click="onExit">Exit</button>

        <Timer
          :duration="config.timePerRound"
          :status="timerStatus"
          @timeout="onTimeout"
        />
      </div>
    </header>

    <div class="stage">
      <div
        ref="gridRef"
        class="grid"
        :class="{ hidden: isHidden }"
        :style="{ '--cols': optimalCols, '--tile': tileSize + 'px', '--gap': GAP + 'px' }"
        :aria-hidden="isHidden"
      >
        <figure v-for="(img, index) in currentRoundImages" :key="img.id" class="tile">
          <img :src="img.url" :alt="showAnswers ? img.name : `Picture ${index + 1}`" referrerpolicy="no-referrer" />
          <span class="tile-num">{{ index + 1 }}</span>
          <figcaption v-if="showAnswers" class="tile-answer">{{ img.name }}</figcaption>
        </figure>
      </div>

      <div v-if="isHidden" class="curtain">
        <div v-if="state.roundStatus === 'ready'" class="curtain-content">
          <p class="curtain-kicker">{{ currentRoundImages.length }} pictures, {{ minutesLabel }}</p>
          <h1 class="curtain-title">Round {{ state.currentRound }}</h1>
          <button class="btn btn-primary btn-lg start-btn" @click="onStartRound">Start round</button>
        </div>
        <div v-else-if="isPaused" class="curtain-content">
          <h1 class="curtain-title">Paused</h1>
          <p class="curtain-kicker">Pictures are hidden until you resume.</p>
          <button class="btn btn-primary btn-lg start-btn" @click="onPauseToggle">Resume</button>
        </div>
        <div v-else class="curtain-content">
          <h1 class="curtain-title">Time's up</h1>
          <p class="curtain-kicker">Pencils down. Reveal the answers when everyone's ready.</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  padding: 0.75rem 1rem 1rem;
  overflow: hidden;
}

.board-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 0.25rem 0.75rem;
}

.round-label {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  font-stretch: 72%;
  line-height: 1;
}

.round-word {
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--text-dim);
}

.round-num {
  font-size: 3rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.round-of {
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--text-dim);
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.head-actions .btn {
  min-height: 2.75rem;
}

.head-actions :deep(.timer) {
  margin-left: 0.75rem;
}

/* ---------- Stage ---------- */

.stage {
  position: relative;
  flex: 1;
  min-height: 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(var(--cols), var(--tile));
  grid-auto-rows: var(--tile);
  gap: var(--gap);
  height: 100%;
  align-content: center;
  justify-content: center;
  overflow-y: auto;
  transition: filter 0.4s ease, opacity 0.4s ease;
}

.grid.hidden {
  filter: blur(28px) saturate(0.6);
  opacity: 0.45;
  pointer-events: none;
}

.tile {
  container-type: inline-size;
  position: relative;
  margin: 0;
  border-radius: var(--r-md);
  overflow: hidden;
  background: var(--surface);
}

.tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tile-num {
  position: absolute;
  top: 0;
  left: 0;
  min-width: 1.6em;
  padding: 0.05em 0.3em 0.08em;
  font-size: clamp(1rem, 16cqi, 3.5rem);
  font-weight: 900;
  font-stretch: 68%;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--accent-ink);
  background: var(--accent);
  border-bottom-right-radius: var(--r-md);
}

.tile-answer {
  position: absolute;
  inset: auto 0 0 0;
  padding: 0.3em 0.5em 0.35em;
  font-size: clamp(0.75rem, 8.5cqi, 1.75rem);
  font-weight: 700;
  font-stretch: 85%;
  line-height: 1.15;
  text-align: center;
  color: #fff;
  background: rgb(8 11 20 / 0.86);
}

/* ---------- Curtain ---------- */

.curtain {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  z-index: 5;
}

.curtain-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  text-align: center;
  animation: rise 0.35s ease-out;
}

@keyframes rise {
  from { opacity: 0; transform: translateY(12px); }
}

.curtain-title {
  font-size: clamp(4rem, 13vw, 11rem);
  font-weight: 900;
  font-stretch: 65%;
  line-height: 0.9;
  letter-spacing: -0.01em;
}

.curtain-kicker {
  font-size: clamp(1rem, 2vw, 1.5rem);
  color: var(--text-dim);
}

.start-btn {
  margin-top: 1rem;
  min-height: 4rem;
  padding-inline: 2.75rem;
  font-size: 1.5rem;
}


@media (max-width: 700px) {
  .board-head {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
