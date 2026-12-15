<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import SaveGameForm from './SaveGameForm.vue'

const router = useRouter()
const gameStore = useGameStore()
const { assignedRounds } = storeToRefs(gameStore)

function onNewGame() {
  gameStore.startNewGame()
  router.push('/')
}
</script>

<template>
  <div class="results">
    <header class="results-head">
      <div>
        <h1>That's the game</h1>
        <p class="dim">Every answer, round by round. Time to tally the scores.</p>
      </div>
      <div class="actions">
        <button class="btn" @click="router.push('/print-key')">Print answer key</button>
        <button class="btn btn-primary" @click="onNewGame">New game</button>
      </div>
    </header>

    <SaveGameForm class="results-save panel" />

    <section v-for="(roundImages, index) in assignedRounds" :key="index" class="round" :aria-labelledby="`round-${index}`">
      <h2 :id="`round-${index}`">Round {{ index + 1 }}</h2>
      <ol class="grid">
        <li v-for="(img, idx) in roundImages" :key="img.id" class="item">
          <div class="item-img">
            <img :src="img.url" alt="" loading="lazy" referrerpolicy="no-referrer" />
            <span class="item-num">{{ idx + 1 }}</span>
          </div>
          <span class="item-name">{{ img.name }}</span>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.results {
  max-width: 1600px;
  margin: 0 auto;
}

.results-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1.5rem;
  flex-wrap: wrap;
  padding-bottom: 1.5rem;
  margin-bottom: 2rem;
  border-bottom: 1px solid var(--line);
}

.results-head h1 {
  font-size: clamp(2.5rem, 6vw, 4.5rem);
  font-weight: 900;
  font-stretch: 68%;
}

.results-head p {
  margin-top: 0.5rem;
}

.actions {
  display: flex;
  gap: 0.5rem;
}

.results-save {
  max-width: 600px;
  padding: 1.25rem;
  margin-bottom: 2.5rem;
}

.round {
  margin-bottom: 3rem;
}

.round h2 {
  margin-bottom: 1rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 1.25rem 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.item-img {
  position: relative;
  aspect-ratio: 1;
  border-radius: var(--r-md);
  overflow: hidden;
  background: var(--surface);
}

.item-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-num {
  position: absolute;
  top: 0;
  left: 0;
  min-width: 2rem;
  padding: 0.05rem 0.45rem 0.1rem;
  font-size: 1.25rem;
  font-weight: 900;
  font-stretch: 68%;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--accent-ink);
  background: var(--accent);
  border-bottom-right-radius: var(--r-md);
}

.item-name {
  font-weight: 600;
  line-height: 1.3;
}
</style>
