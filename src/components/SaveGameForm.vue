<script setup lang="ts">
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useGameStore } from '../stores/game'

const gameStore = useGameStore()
const { currentGameName, state } = storeToRefs(gameStore)

const name = ref(currentGameName.value ?? '')
const message = ref('')
let messageTimer: number | undefined

const trimmed = computed(() => name.value.trim())
const isUpdate = computed(() => trimmed.value !== '' && gameStore.isSaved(trimmed.value))
const hasLocalPhotos = computed(() => state.value.images.some(img => img.source === 'local'))

function save() {
  if (!trimmed.value) return
  const replaced = gameStore.saveGame(trimmed.value)
  message.value = replaced ? `Updated "${trimmed.value}".` : `Saved "${trimmed.value}". Find it under Saved games on the first screen.`
  window.clearTimeout(messageTimer)
  messageTimer = window.setTimeout(() => { message.value = '' }, 5000)
}
</script>

<template>
  <form class="save-form" @submit.prevent="save">
    <label class="field-label" for="save-name">Save this game to play again later</label>
    <div class="save-row">
      <input id="save-name" v-model="name" class="input" placeholder="Game name, like Thanksgiving 2026" autocomplete="off" />
      <button type="submit" class="btn" :disabled="!trimmed">{{ isUpdate ? 'Save changes' : 'Save game' }}</button>
    </div>
    <p v-if="message" class="save-msg" role="status">{{ message }}</p>
    <p v-else-if="hasLocalPhotos" class="save-hint">Uploaded photos aren't kept in saved games. Pictures from search are.</p>
  </form>
</template>

<style scoped>
.save-form {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.save-row {
  display: flex;
  gap: 0.5rem;
}

.save-row .input {
  flex: 1;
  min-width: 12rem;
  min-height: 2.5rem;
  padding-block: 0.45rem;
}

.save-msg,
.save-hint {
  font-size: 0.85rem;
}

.save-msg {
  color: var(--ok);
}

.save-hint {
  color: var(--text-dim);
}
</style>
