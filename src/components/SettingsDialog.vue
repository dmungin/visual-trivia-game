<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import { createImageSearch, type SearchProvider } from '../services/ImageSearchService'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ close: [] }>()

const gameStore = useGameStore()
const { searchConfig } = storeToRefs(gameStore)

const provider = ref<SearchProvider>(searchConfig.value.provider)
const searxngUrl = ref(searchConfig.value.searxngUrl)
const testState = ref<'idle' | 'testing' | 'ok' | 'error'>('idle')
const testMessage = ref('')
const dialogRef = ref<HTMLElement | null>(null)

const blockedByHttps = computed(() =>
  provider.value === 'searxng'
  && window.location.protocol === 'https:'
  && searxngUrl.value.trim().toLowerCase().startsWith('http:'),
)

const canSave = computed(() => provider.value === 'wikipedia' || searxngUrl.value.trim().length > 0)

watch(() => props.isOpen, async open => {
  if (!open) return
  provider.value = searchConfig.value.provider
  searxngUrl.value = searchConfig.value.searxngUrl
  testState.value = 'idle'
  await nextTick()
  dialogRef.value?.focus()
})

watch([provider, searxngUrl], () => { testState.value = 'idle' })

async function testConnection() {
  testState.value = 'testing'
  try {
    const results = await createImageSearch({ provider: provider.value, searxngUrl: searxngUrl.value }).searchImages('golden retriever')
    if (results.length > 0) {
      testState.value = 'ok'
      testMessage.value = `Connected. A test search found ${results.length} pictures.`
    } else {
      testState.value = 'error'
      testMessage.value = 'Connected, but the test search found no pictures. Check that image engines are turned on in SearXNG.'
    }
  } catch (e) {
    testState.value = 'error'
    testMessage.value = e instanceof Error ? e.message : String(e)
  }
}

function onSave() {
  if (!canSave.value) return
  gameStore.updateSearchConfig({ provider: provider.value, searxngUrl: searxngUrl.value.trim() })
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="overlay" @click.self="emit('close')" @keydown.esc="emit('close')">
      <div
        ref="dialogRef"
        class="dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        tabindex="-1"
      >
        <div class="dialog-head">
          <h2 id="settings-title">Image search</h2>
          <button class="btn btn-ghost btn-sm" @click="emit('close')" aria-label="Close">Close</button>
        </div>

        <p class="intro">Choose where pictures come from when you search for a name.</p>

        <div class="options" role="radiogroup" aria-labelledby="settings-title">
          <label class="option" :class="{ on: provider === 'searxng' }">
            <input type="radio" name="provider" value="searxng" v-model="provider" />
            <span class="option-text">
              <span class="option-title">Your SearXNG server</span>
              <span class="option-desc">Searches Bing, DuckDuckGo, Google and more through your own server. Best for any subject.</span>
            </span>
          </label>

          <div v-if="provider === 'searxng'" class="searxng-setup">
            <div class="field">
              <label class="field-label" for="searxng-url">Server address</label>
              <input
                id="searxng-url"
                v-model="searxngUrl"
                class="input"
                type="url"
                placeholder="http://192.168.1.10:8080"
                spellcheck="false"
                autocomplete="off"
              />
            </div>
            <p v-if="blockedByHttps" class="note warn">
              This page is on HTTPS, so your browser will block an HTTP server. Open the app from your
              local network (for example with <code>npm run dev</code>) to use SearXNG.
            </p>
            <div class="test-row">
              <button class="btn btn-sm" :disabled="!searxngUrl.trim() || testState === 'testing'" @click="testConnection">
                {{ testState === 'testing' ? 'Testing…' : 'Test connection' }}
              </button>
              <p v-if="testState === 'ok' || testState === 'error'" class="note" :class="testState === 'ok' ? 'ok' : 'warn'" role="status">
                {{ testMessage }}
              </p>
            </div>
          </div>

          <label class="option" :class="{ on: provider === 'wikipedia' }">
            <input type="radio" name="provider" value="wikipedia" v-model="provider" />
            <span class="option-text">
              <span class="option-title">Wikipedia</span>
              <span class="option-desc">Free with no setup. Best for well-known people, characters and places.</span>
            </span>
          </label>
        </div>

        <div class="dialog-foot">
          <button class="btn btn-ghost" @click="emit('close')">Cancel</button>
          <button class="btn btn-primary" :disabled="!canSave" @click="onSave">Save</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(5 8 15 / 0.7);
}

.dialog {
  width: min(540px, 100%);
  max-height: calc(100vh - 2rem);
  overflow-y: auto;
  padding: 1.5rem;
  background: var(--surface);
  text-align: left;
}

.dialog:focus {
  outline: none;
}

.dialog-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.intro {
  margin: 0.4rem 0 1.25rem;
  color: var(--text-dim);
}

.options {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.option {
  display: flex;
  gap: 0.85rem;
  align-items: flex-start;
  padding: 0.9rem 1rem;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  cursor: pointer;
}

.option:hover {
  border-color: var(--text-dim);
}

.option.on {
  border-color: var(--accent);
  background: var(--raised);
}

.option input {
  margin: 0.2rem 0 0;
  width: 1rem;
  height: 1rem;
  accent-color: var(--accent);
  flex-shrink: 0;
}

.option-text {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.option-title {
  font-weight: 700;
}

.option-desc {
  font-size: 0.9rem;
  color: var(--text-dim);
}

.searxng-setup {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.25rem 0 0.5rem 2.85rem;
}

.test-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.test-row .note {
  flex: 1;
  min-width: 14rem;
  padding-top: 0.3rem;
}

.note {
  font-size: 0.875rem;
}

.note.ok {
  color: var(--ok);
}

.note.warn {
  color: var(--danger);
}

code {
  font-size: 0.85em;
  padding: 0.05rem 0.3rem;
  border-radius: 4px;
  background: var(--bg);
}

.dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.5rem;
}
</style>
