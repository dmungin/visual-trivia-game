<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'

const props = defineProps<{
  duration: number
  status: 'running' | 'paused' | 'stopped'
}>()

const emit = defineEmits(['timeout'])

const timeLeft = ref(props.duration)
let intervalId: number | null = null

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function startTimer() {
  if (intervalId) return
  
  // If we are at 0 (or below), reset. 
  // But if we are paused, timeLeft is kept.
  if (timeLeft.value <= 0) {
      timeLeft.value = props.duration
  }

  intervalId = window.setInterval(() => {
    if (timeLeft.value > 0) {
      timeLeft.value--
    } else {
      stopTimer()
      emit('timeout')
    }
  }, 1000)
}

function stopTimer() {
  if (intervalId) {
    clearInterval(intervalId)
    intervalId = null
  }
}

watch(() => props.status, (newStatus) => {
  if (newStatus === 'running') {
    startTimer()
  } else if (newStatus === 'paused') {
    stopTimer()
    // Do NOT reset timeLeft
  } else {
    // stopped
    stopTimer()
    timeLeft.value = props.duration 
  }
}, { immediate: true })

// Watch duration change to reset if stopped
watch(() => props.duration, (newVal) => {
    if (props.status === 'stopped') {
        timeLeft.value = newVal
    }
})

onUnmounted(() => {
  stopTimer()
})
</script>

<template>
  <div
    class="timer"
    :class="{ low: timeLeft <= 10 && status !== 'stopped', paused: status === 'paused' }"
    role="timer"
    :aria-label="`${formatTime(timeLeft)} left`"
  >
    {{ formatTime(timeLeft) }}
  </div>
</template>

<style scoped>
.timer {
  min-width: 5ch;
  padding: 0.1rem 0.75rem 0.15rem;
  font-size: 3.25rem;
  font-weight: 900;
  font-stretch: 68%;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--text);
  border-radius: var(--r-md);
  transition: color 0.3s ease, background-color 0.3s ease;
}

.timer.paused {
  color: var(--text-dim);
}

.timer.low {
  color: var(--bg);
  background: var(--danger);
  animation: blink 1s steps(1) infinite;
}

@keyframes blink {
  50% { background: transparent; color: var(--danger); }
}
</style>
