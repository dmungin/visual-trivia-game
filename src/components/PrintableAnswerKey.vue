<script setup lang="ts">
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

const gameStore = useGameStore()
const { config, assignedRounds, state } = storeToRefs(gameStore)

const allRounds = computed(() => {
    // If we have assigned rounds, use them. 
    // Otherwise calculate from the flat list (fallback for auto-generated)
    const rounds = []
    
    if (assignedRounds.value && assignedRounds.value.length > 0) {
        return assignedRounds.value
    }

    // Fallback logic mirroring store logic
    for (let i = 0; i < config.value.rounds; i++) {
        const start = i * config.value.picturesPerRound
        const end = start + config.value.picturesPerRound
        const images = state.value.images.slice(start, end)
        if (images.length > 0) {
            rounds.push(images)
        }
    }
    return rounds
})

function onPrint() {
    window.print()
}

function onBack() {
    window.history.back()
}
</script>

<template>
  <div class="key">
    <div class="no-print key-bar">
      <button class="key-btn" @click="onBack">Back</button>
      <button class="key-btn primary" @click="onPrint">Print</button>
    </div>

    <div class="sheet">
      <h1>Answer key</h1>

      <section v-for="(round, rIndex) in allRounds" :key="rIndex" class="round">
        <h2>Round {{ rIndex + 1 }}</h2>
        <ol class="answers">
          <li v-for="(img, i) in round" :key="img.id">
            <span class="num">{{ i + 1 }}</span>
            <span class="name">{{ img.name }}</span>
            <span v-if="img.category" class="meta">{{ img.category }}</span>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>

<style scoped>
.key {
  min-height: 100vh;
  padding: 2rem 1rem 4rem;
  background: #e9e7e1;
  color: #16181d;
  color-scheme: light;
}

.key-bar {
  display: flex;
  justify-content: space-between;
  max-width: 800px;
  margin: 0 auto 1rem;
}

.key-btn {
  min-height: 2.5rem;
  padding: 0.5rem 1.1rem;
  font: inherit;
  font-weight: 600;
  color: #16181d;
  background: #fff;
  border: 1px solid #c9c6be;
  border-radius: 8px;
  cursor: pointer;
}

.key-btn:hover {
  border-color: #16181d;
}

.key-btn.primary {
  color: #fff;
  background: #16181d;
  border-color: #16181d;
}

.key-btn:focus-visible {
  outline: 2px solid #16181d;
  outline-offset: 2px;
}

.sheet {
  max-width: 800px;
  margin: 0 auto;
  padding: 3rem 3.5rem;
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

h1 {
  font-size: 2.5rem;
  font-weight: 900;
  font-stretch: 68%;
  margin-bottom: 2rem;
}

.round {
  margin-bottom: 2rem;
  break-inside: avoid;
}

h2 {
  font-size: 1.35rem;
  padding-bottom: 0.4rem;
  margin-bottom: 0.75rem;
  border-bottom: 2px solid #16181d;
}

.answers {
  columns: 2;
  column-gap: 2.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.answers li {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  padding: 0.3rem 0;
  border-bottom: 1px solid #e2e0da;
  break-inside: avoid;
}

.num {
  min-width: 1.75rem;
  font-weight: 800;
  font-stretch: 75%;
  font-variant-numeric: tabular-nums;
  color: #6b6e76;
}

.name {
  font-size: 1.05rem;
}

.meta {
  font-size: 0.85rem;
  color: #6b6e76;
  font-style: italic;
}

@media print {
  .key {
    padding: 0;
    background: #fff;
  }

  .sheet {
    max-width: none;
    padding: 0;
    box-shadow: none;
  }
}

@media (max-width: 600px) {
  .sheet {
    padding: 1.5rem;
  }

  .answers {
    columns: 1;
  }
}
</style>
