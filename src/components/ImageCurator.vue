<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import { createImageSearch, providerLabels } from '../services/ImageSearchService'
import SettingsDialog from './SettingsDialog.vue'
import type { TriviaImage } from '../types'

interface ResultItem {
  name: string
  images: string[]
  selected: string | null
  fromCache: boolean
  local: boolean
  status: 'loading' | 'done' | 'error'
  error?: string
}

const CACHE_PREFIX = 'trivia_img_'

const router = useRouter()
const gameStore = useGameStore()
const { isValidGame, totalImagesNeeded, searchConfig } = storeToRefs(gameStore)

const nameList = ref('')
const searchResults = ref<ResultItem[]>([])
const isSearching = ref(false)
const cachedNames = ref<string[]>([])
const selectedCached = ref<string[]>([])
const showSettings = ref(false)

const sourceLabel = computed(() => providerLabels[searchConfig.value.provider])
const selectedCount = computed(() => searchResults.value.filter(r => r.selected).length)
const progressPercent = computed(() => Math.min(100, (selectedCount.value / totalImagesNeeded.value) * 100))
const overBy = computed(() => selectedCount.value - totalImagesNeeded.value)

const duplicateNames = computed(() => {
  const seen = new Map<string, number>()
  for (const r of searchResults.value) {
    if (!r.selected) continue
    const key = r.name.toLowerCase().trim()
    seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  return searchResults.value
    .filter(r => r.selected && (seen.get(r.name.toLowerCase().trim()) ?? 0) > 1)
    .map(r => r.name)
    .filter((n, i, all) => all.findIndex(x => x.toLowerCase() === n.toLowerCase()) === i)
})

const statusMessage = computed(() => {
  if (duplicateNames.value.length) return `Each answer must be unique. Remove the extra ${duplicateNames.value.join(', ')}.`
  if (overBy.value > 0) return `Remove ${overBy.value} ${overBy.value === 1 ? 'picture' : 'pictures'} to match your game size.`
  if (overBy.value < 0) return `Add ${-overBy.value} more ${overBy.value === -1 ? 'picture' : 'pictures'}.`
  return 'Every picture is chosen.'
})

const selectAllCached = computed({
  get: () => cachedNames.value.length > 0 && selectedCached.value.length === cachedNames.value.length,
  set: (val: boolean) => { selectedCached.value = val ? [...cachedNames.value] : [] },
})

function cacheKey(name: string) {
  return `${CACHE_PREFIX}${name.toLowerCase()}`
}

function readCache(name: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey(name)) ?? 'null')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeCache(name: string, images: string[]) {
  if (images.length > 0) {
    localStorage.setItem(cacheKey(name), JSON.stringify(images))
  } else {
    localStorage.removeItem(cacheKey(name))
    cachedNames.value = cachedNames.value.filter(n => n.toLowerCase() !== name.toLowerCase())
  }
}

function loadCachedNames() {
  const names: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(CACHE_PREFIX)) {
      const name = key.slice(CACHE_PREFIX.length)
      names.push(name.charAt(0).toUpperCase() + name.slice(1))
    }
  }
  cachedNames.value = names.sort((a, b) => a.localeCompare(b))
}

function parseNames(text: string) {
  return text.split(/[,\n]/).map(n => n.trim()).filter(Boolean)
}

function addSelectedToSearch() {
  const current = parseNames(nameList.value)
  const additions = selectedCached.value.filter(n =>
    !current.some(c => c.toLowerCase() === n.toLowerCase())
    && !searchResults.value.some(r => r.name.toLowerCase() === n.toLowerCase()),
  )
  nameList.value = [...current, ...additions].join(', ')
  selectedCached.value = []
}

function restoreState() {
  for (const img of gameStore.state.images) {
    if (searchResults.value.some(r => r.name === img.name)) continue
    const cached = readCache(img.name)
    const local = img.source === 'local'
    searchResults.value.push({
      name: img.name,
      images: cached.length > 0 ? cached : [img.url],
      selected: img.url,
      fromCache: cached.length > 0,
      local,
      status: 'done',
    })
  }
}

loadCachedNames()
restoreState()

async function runSearch(item: ResultItem) {
  item.status = 'loading'
  item.error = undefined
  try {
    const images = await createImageSearch(searchConfig.value).searchImages(item.name)
    item.images = images
    item.selected = images[0] ?? null
    item.fromCache = false
    item.status = 'done'
    if (images.length > 0) {
      writeCache(item.name, images)
      if (!cachedNames.value.some(n => n.toLowerCase() === item.name.toLowerCase())) {
        cachedNames.value = [...cachedNames.value, item.name].sort((a, b) => a.localeCompare(b))
      }
    }
  } catch (e) {
    item.status = 'error'
    item.error = e instanceof Error ? e.message : String(e)
  }
  updateStoreImages()
}

async function startBatchSearch() {
  const names = parseNames(nameList.value)
  if (names.length === 0) return
  isSearching.value = true

  for (const name of names) {
    if (searchResults.value.some(r => r.name.toLowerCase() === name.toLowerCase())) continue

    const cached = readCache(name)
    searchResults.value.push({
      name,
      images: cached,
      selected: cached[0] ?? null,
      fromCache: cached.length > 0,
      local: false,
      status: cached.length > 0 ? 'done' : 'loading',
    })
    // Use the reactive proxy so later mutations re-render.
    const item = searchResults.value[searchResults.value.length - 1]!

    if (cached.length === 0) {
      await runSearch(item)
      await new Promise(resolve => setTimeout(resolve, 300))
    }
    updateStoreImages()
  }

  isSearching.value = false
  nameList.value = ''
}

function selectImage(item: ResultItem, url: string) {
  item.selected = url
  updateStoreImages()
}

function updateStoreImages() {
  const selected: TriviaImage[] = searchResults.value
    .filter(r => r.selected)
    .map((r, index) => ({
      id: `img-${index}-${Date.now()}`,
      name: r.name,
      url: r.selected!,
      source: r.local ? 'local' : 'web',
    }))
  gameStore.setImages(selected)
}

function onNext() {
  if (isValidGame.value) router.push('/assign')
}

function onFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.files) return
  for (const file of Array.from(input.files)) {
    const url = URL.createObjectURL(file)
    const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled'
    searchResults.value.push({ name, images: [url], selected: url, fromCache: false, local: true, status: 'done' })
  }
  input.value = ''
  updateStoreImages()
}

function removeResult(item: ResultItem) {
  searchResults.value = searchResults.value.filter(r => r !== item)
  updateStoreImages()
}

function forgetCachedName(name: string) {
  localStorage.removeItem(cacheKey(name))
  cachedNames.value = cachedNames.value.filter(n => n !== name)
  selectedCached.value = selectedCached.value.filter(n => n !== name)
}

function hideImage(item: ResultItem, url: string) {
  item.images = item.images.filter(i => i !== url)
  if (item.selected === url) item.selected = item.images[0] ?? null
  if (!item.local) writeCache(item.name, item.images)
  updateStoreImages()
}
</script>

<template>
  <div class="curator">
    <div class="progress-bar panel" role="region" aria-label="Progress">
      <div class="progress">
        <p class="progress-count">
          <strong>{{ selectedCount }}</strong> of {{ totalImagesNeeded }} pictures chosen
        </p>
        <div class="meter" aria-hidden="true">
          <div class="meter-fill" :class="{ over: overBy > 0, complete: isValidGame }" :style="{ width: progressPercent + '%' }"></div>
        </div>
        <p class="progress-msg" :class="{ warn: duplicateNames.length || overBy > 0 }" role="status">{{ statusMessage }}</p>
      </div>
      <div class="progress-actions">
        <button class="btn btn-ghost" @click="router.push('/')">Back</button>
        <button class="btn btn-primary" :disabled="!isValidGame" @click="onNext">Arrange rounds</button>
      </div>
    </div>

    <div class="layout">
      <aside class="sidebar">
        <section class="panel side-block">
          <h2>Add names</h2>
          <div class="field">
            <label class="field-label" for="names">One per line, or separated by commas</label>
            <textarea
              id="names"
              v-model="nameList"
              class="input"
              rows="5"
              placeholder="Dolly Parton, Kermit the Frog, Eiffel Tower"
              @keydown.meta.enter="startBatchSearch"
              @keydown.ctrl.enter="startBatchSearch"
            ></textarea>
          </div>
          <button class="btn btn-primary btn-block" :disabled="isSearching || !nameList.trim()" @click="startBatchSearch">
            {{ isSearching ? 'Searching…' : 'Find pictures' }}
          </button>
          <p class="source-note">
            Searching {{ sourceLabel }}.
            <button class="btn-link" @click="showSettings = true">Change</button>
          </p>
        </section>

        <section v-if="cachedNames.length > 0" class="panel side-block">
          <div class="cached-head">
            <h2>Searched before</h2>
            <label class="check select-all">
              <input type="checkbox" v-model="selectAllCached" />
              Select all
            </label>
          </div>
          <ul class="cached-list">
            <li v-for="name in cachedNames" :key="name" :class="{ on: selectedCached.includes(name) }">
              <label class="check">
                <input type="checkbox" :value="name" v-model="selectedCached" />
                <span class="cached-name">{{ name }}</span>
              </label>
              <button class="forget" @click="forgetCachedName(name)" :aria-label="`Forget ${name}`" title="Forget">×</button>
            </li>
          </ul>
          <button v-if="selectedCached.length > 0" class="btn btn-block" @click="addSelectedToSearch">
            Add {{ selectedCached.length }} to the list
          </button>
        </section>

        <section class="panel side-block">
          <h2>Your own photos</h2>
          <p class="dim small">The file name becomes the answer, so name files like <em>Grandma Rose.jpg</em>.</p>
          <label class="btn btn-block file-btn">
            <input type="file" multiple accept="image/*" class="visually-hidden" @change="onFileSelect" />
            Upload photos
          </label>
        </section>
      </aside>

      <section class="results" aria-label="Search results">
        <div v-if="searchResults.length === 0" class="empty">
          <h2>No pictures yet</h2>
          <p>Add names on the left. For each one, pick the picture that's fair to guess.</p>
        </div>

        <article v-for="item in searchResults" :key="item.name" class="result">
          <header class="result-head">
            <h3>{{ item.name }}</h3>
            <span v-if="item.local" class="tag">Uploaded</span>
            <span v-else-if="item.fromCache" class="tag">Saved results</span>
            <div class="result-actions">
              <button
                v-if="!item.local && item.status !== 'loading'"
                class="btn btn-ghost btn-sm"
                @click="runSearch(item)"
              >Search again</button>
              <button class="btn btn-ghost btn-sm btn-danger" @click="removeResult(item)">Remove</button>
            </div>
          </header>

          <div v-if="item.status === 'loading'" class="strip" aria-busy="true" aria-label="Searching">
            <div v-for="n in 6" :key="n" class="thumb skeleton"></div>
          </div>
          <p v-else-if="item.status === 'error'" class="result-msg warn">{{ item.error }}</p>
          <p v-else-if="item.images.length === 0" class="result-msg">No pictures found. Try a more specific name.</p>
          <div v-else class="strip" role="radiogroup" :aria-label="`Pictures of ${item.name}`">
            <div v-for="img in item.images" :key="img" class="thumb" :class="{ selected: item.selected === img }">
              <button
                class="thumb-pick"
                role="radio"
                :aria-checked="item.selected === img"
                :aria-label="`Use this picture of ${item.name}`"
                @click="selectImage(item, img)"
              >
                <img :src="img" alt="" loading="lazy" referrerpolicy="no-referrer" @error="hideImage(item, img)" />
              </button>
              <button class="thumb-hide" @click="hideImage(item, img)" aria-label="Hide this picture" title="Hide">×</button>
            </div>
          </div>
        </article>
      </section>
    </div>

    <SettingsDialog :is-open="showSettings" @close="showSettings = false" />
  </div>
</template>

<style scoped>
.curator {
  max-width: 1600px;
  margin: 0 auto;
}

/* ---------- Sticky progress ---------- */

.progress-bar {
  position: sticky;
  top: 0.75rem;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 2rem;
  padding: 1rem 1.25rem;
  margin-bottom: 1.5rem;
}

.progress {
  flex: 1;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  column-gap: 1.25rem;
  row-gap: 0.25rem;
}

.progress-count {
  font-size: 1rem;
  white-space: nowrap;
}

.progress-count strong {
  font-size: 1.6rem;
  font-weight: 800;
  font-stretch: 75%;
  font-variant-numeric: tabular-nums;
}

.meter {
  height: 8px;
  border-radius: 4px;
  background: var(--bg);
  overflow: hidden;
}

.meter-fill {
  height: 100%;
  background: var(--text-dim);
  transition: width 0.3s ease, background-color 0.3s ease;
}

.meter-fill.complete {
  background: var(--ok);
}

.meter-fill.over {
  background: var(--danger);
}

.progress-msg {
  grid-column: 1 / -1;
  font-size: 0.875rem;
  color: var(--text-dim);
}

.progress-msg.warn {
  color: var(--danger);
}

.progress-actions {
  display: flex;
  gap: 0.5rem;
}

/* ---------- Layout ---------- */

.layout {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

.sidebar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.side-block {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.25rem;
}

.side-block h2 {
  font-size: 1.25rem;
}

.small {
  font-size: 0.875rem;
}

.source-note {
  font-size: 0.875rem;
  color: var(--text-dim);
}

.cached-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.select-all {
  font-size: 0.875rem;
  color: var(--text-dim);
}

.cached-list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--bg);
}

.cached-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--line);
}

.cached-list li:first-child {
  border-top: none;
}

.cached-list li.on {
  background: var(--raised);
}

.cached-list .check {
  flex: 1;
  min-width: 0;
  padding: 0.45rem 0.75rem;
  font-size: 0.9rem;
}

.cached-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.forget {
  width: 2rem;
  height: 2rem;
  margin-right: 0.25rem;
  font-size: 1.1rem;
  color: var(--text-dim);
  background: none;
  border: none;
  border-radius: var(--r-sm);
  cursor: pointer;
}

.forget:hover {
  color: var(--danger);
  background: var(--surface);
}

.file-btn:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* ---------- Results ---------- */

.results {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
}

.empty {
  display: grid;
  place-content: center;
  gap: 0.5rem;
  min-height: 320px;
  padding: 2rem;
  text-align: center;
  color: var(--text-dim);
  border: 1px dashed var(--line);
  border-radius: var(--r-lg);
}

.empty h2 {
  color: var(--text);
}

.result {
  padding: 1rem 1rem 0.75rem;
  border-radius: var(--r-lg);
  background: var(--surface);
  border: 1px solid var(--line);
}

.result-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.result-head h3 {
  font-size: 1.25rem;
}

.tag {
  padding: 0.1rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-dim);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.result-actions {
  display: flex;
  gap: 0.25rem;
  margin-left: auto;
}

.result-msg {
  padding: 0.5rem 0 0.75rem;
  color: var(--text-dim);
}

.result-msg.warn {
  color: var(--danger);
}

.strip {
  display: flex;
  gap: 0.6rem;
  overflow-x: auto;
  padding: 3px 3px 0.75rem;
  scroll-snap-type: x proximity;
}

.thumb {
  position: relative;
  flex: 0 0 148px;
  height: 148px;
  border-radius: var(--r-md);
  background: var(--bg);
  scroll-snap-align: start;
}

.thumb.skeleton {
  animation: shimmer 1.2s ease-in-out infinite alternate;
}

@keyframes shimmer {
  from { opacity: 0.5; }
  to { opacity: 1; }
}

.thumb-pick {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  border-radius: var(--r-md);
  overflow: hidden;
  background: none;
  cursor: pointer;
  opacity: 0.72;
  transition: opacity 0.15s ease;
}

.thumb-pick:hover,
.thumb.selected .thumb-pick {
  opacity: 1;
}

.thumb.selected .thumb-pick {
  outline: 3px solid var(--accent);
  outline-offset: 0;
}

.thumb-pick img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb-hide {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  padding: 0;
  font-size: 1rem;
  line-height: 1;
  color: #fff;
  background: rgb(10 14 24 / 0.75);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.thumb:hover .thumb-hide,
.thumb-hide:focus-visible {
  opacity: 1;
}

.thumb-hide:hover {
  background: var(--danger);
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .progress-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }

  .progress-actions {
    justify-content: flex-end;
  }
}
</style>
