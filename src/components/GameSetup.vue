<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import SettingsDialog from './SettingsDialog.vue'
import NumberStepper from './NumberStepper.vue'
import { providerLabels } from '../services/ImageSearchService'

const router = useRouter()
const gameStore = useGameStore()
const { config, savedGames, searchConfig, totalImagesNeeded, currentGameName } = storeToRefs(gameStore)

const showSettings = ref(false)

const minutesPerRound = computed({
  get: () => config.value.timePerRound / 60,
  set: (val: number) => { config.value.timePerRound = Math.round(val * 60) },
})

const totalMinutes = computed(() => Math.round(minutesPerRound.value * config.value.rounds))
const sourceLabel = computed(() => providerLabels[searchConfig.value.provider])
const sourceNeedsSetup = computed(() => searchConfig.value.provider === 'searxng' && !searchConfig.value.searxngUrl)

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function onNext() {
  router.push('/curator')
}

function onPlayGame(index: number) {
  const game = savedGames.value[index]
  if (game) {
    gameStore.loadGame(game)
    router.push('/assign')
  }
}

function onEditGame(index: number) {
  const game = savedGames.value[index]
  if (game) {
    gameStore.loadGame(game)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function onDeleteGame(index: number) {
  const game = savedGames.value[index]
  if (game && confirm(`Delete "${game.name}"? This can't be undone.`)) {
    gameStore.deleteGame(index)
  }
}
</script>

<template>
  <div class="setup">
    <section class="panel new-game" aria-labelledby="new-game-title">
      <div class="panel-head">
        <div>
          <h1 id="new-game-title">{{ currentGameName ? 'Edit game' : 'New game' }}</h1>
          <p v-if="currentGameName" class="editing-note">
            Editing "{{ currentGameName }}".
            <button class="btn-link" @click="gameStore.startNewGame()">Start a new game instead</button>
          </p>
        </div>
        <button class="btn btn-sm source-btn" :class="{ warn: sourceNeedsSetup }" @click="showSettings = true">
          <span class="source-dot" aria-hidden="true"></span>
          {{ sourceNeedsSetup ? 'Set up image search' : `Pictures from ${sourceLabel}` }}
        </button>
      </div>

      <div class="fields">
        <div class="field">
          <label class="field-label" for="rounds">Rounds</label>
          <NumberStepper id="rounds" v-model="config.rounds" :min="1" :max="20" label="rounds" />
        </div>
        <div class="field">
          <label class="field-label" for="pictures">Pictures per round</label>
          <NumberStepper id="pictures" v-model="config.picturesPerRound" :min="1" :max="60" label="pictures" />
        </div>
        <div class="field">
          <label class="field-label" for="minutes">Minutes per round</label>
          <NumberStepper id="minutes" v-model="minutesPerRound" :min="0.5" :max="30" :step="0.5" label="minutes" />
        </div>
        <fieldset class="field theme-field">
          <legend class="field-label">Theme</legend>
          <div class="segmented">
            <label :class="{ on: config.theme === 'default' }">
              <input type="radio" name="theme" value="default" v-model="config.theme" />
              Classic
            </label>
            <label :class="{ on: config.theme === 'christmas' }">
              <input type="radio" name="theme" value="christmas" v-model="config.theme" />
              Christmas
            </label>
          </div>
        </fieldset>
      </div>

      <div class="summary">
        <p>
          You'll need <strong>{{ totalImagesNeeded }} pictures</strong>.
          The game runs about {{ totalMinutes }} {{ totalMinutes === 1 ? 'minute' : 'minutes' }}, plus answer time.
        </p>
        <button class="btn btn-primary btn-lg" @click="onNext">Choose pictures</button>
      </div>
    </section>

    <section class="panel saved" aria-labelledby="saved-title">
      <h2 id="saved-title">Saved games</h2>
      <p v-if="savedGames.length === 0" class="saved-empty">
        No saved games yet. After you choose pictures, save the game from the
        Arrange rounds step or the final screen, and it will show up here.
      </p>
      <ul v-else class="saved-list">
        <li v-for="(saved, index) in savedGames" :key="saved.createdAt + saved.name" :class="{ current: saved.name === currentGameName }">
          <div class="saved-info">
            <span class="saved-name">{{ saved.name }}</span>
            <span class="saved-meta">
              {{ saved.config.rounds }} {{ saved.config.rounds === 1 ? 'round' : 'rounds' }}
              of {{ saved.config.picturesPerRound }}, saved {{ dateFormat.format(saved.createdAt) }}
            </span>
          </div>
          <div class="saved-actions">
            <button class="btn btn-sm btn-ghost btn-danger" @click="onDeleteGame(index)" :aria-label="`Delete ${saved.name}`">Delete</button>
            <button class="btn btn-sm" @click="onEditGame(index)">Edit</button>
            <button class="btn btn-sm btn-primary" @click="onPlayGame(index)">Play</button>
          </div>
        </li>
      </ul>
    </section>

    <SettingsDialog :is-open="showSettings" @close="showSettings = false" />
  </div>
</template>

<style scoped>
.setup {
  display: grid;
  gap: 1.5rem;
  max-width: 1080px;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  margin: 2rem auto;
  align-items: start;
}

.panel {
  padding: clamp(1.25rem, 3vw, 2rem);
}

.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.75rem;
}

.editing-note {
  margin-top: 0.35rem;
  font-size: 0.9rem;
  color: var(--text-dim);
}

.source-btn {
  color: var(--text-dim);
}

.source-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--ok);
}

.source-btn.warn {
  color: var(--text);
  border-color: var(--danger);
}

.source-btn.warn .source-dot {
  background: var(--danger);
}

.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;
}

fieldset {
  margin: 0;
  padding: 0;
  border: none;
  min-width: 0;
}

legend {
  padding: 0;
  margin-bottom: 0.4rem;
}

.segmented {
  display: grid;
  grid-template-columns: 1fr 1fr;
  height: 3.25rem;
  padding: 0.25rem;
  gap: 0.25rem;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
}

.segmented label {
  display: grid;
  place-items: center;
  border-radius: var(--r-sm);
  font-weight: 600;
  color: var(--text-dim);
  cursor: pointer;
}

.segmented label:hover {
  color: var(--text);
}

.segmented label.on {
  background: var(--raised);
  color: var(--text);
}

.segmented label:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.segmented input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--line);
}

.summary p {
  color: var(--text-dim);
  max-width: 32ch;
}

.summary strong {
  color: var(--text);
}

.saved h2 {
  margin-bottom: 1rem;
}

.saved-empty {
  color: var(--text-dim);
  max-width: 42ch;
}

.saved-list li.current .saved-name::after {
  content: ' (open now)';
  font-weight: 400;
  color: var(--text-dim);
}

.saved-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.saved-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 0;
  border-top: 1px solid var(--line);
}

.saved-list li:first-child {
  border-top: none;
  padding-top: 0.25rem;
}

.saved-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.saved-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.saved-meta {
  font-size: 0.85rem;
  color: var(--text-dim);
}

.saved-actions {
  display: flex;
  gap: 0.4rem;
  flex-shrink: 0;
}

@media (max-width: 860px) {
  .setup {
    grid-template-columns: 1fr;
    max-width: 600px;
  }
}

@media (max-width: 520px) {
  .fields {
    grid-template-columns: 1fr;
  }

  .summary {
    flex-direction: column;
    align-items: stretch;
  }

  .saved-list li {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
