<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useGameStore } from '../stores/game'
import { storeToRefs } from 'pinia'
import type { TriviaImage } from '../types'
import SaveGameForm from './SaveGameForm.vue'

const router = useRouter()
const gameStore = useGameStore()
const { config, assignedRounds, state } = storeToRefs(gameStore)

onMounted(() => {
  if (assignedRounds.value.length === 0) {
    gameStore.initializeRounds()
  } else {
    // Settings may have changed (e.g. number of rounds) since the rounds were arranged.
    gameStore.reconcileRounds()
  }
})

const draggedImage = ref<{ image: TriviaImage, fromRound: number } | null>(null)
/** Where the dragged picture would land: insert before `index` in `round` (index === length means at the end). */
const dropAt = ref<{ round: number, index: number } | null>(null)

function onDragStart(event: DragEvent, image: TriviaImage, roundIndex: number) {
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', image.name)
    draggedImage.value = { image, fromRound: roundIndex }
  }
}

function onDragEnd() {
  draggedImage.value = null
  dropAt.value = null
}

function onCardDragOver(event: DragEvent, roundIndex: number, cardIndex: number) {
  if (!draggedImage.value) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const after = event.clientX > rect.left + rect.width / 2
  dropAt.value = { round: roundIndex, index: cardIndex + (after ? 1 : 0) }
}

function onRoundDragOver(roundIndex: number) {
  if (!draggedImage.value) return
  // Over empty space in the round (not a card): drop at the end.
  if (dropAt.value?.round !== roundIndex) {
    dropAt.value = { round: roundIndex, index: assignedRounds.value[roundIndex]?.length ?? 0 }
  }
}

function onRoundDragLeave(event: DragEvent, roundIndex: number) {
  const related = event.relatedTarget as Node | null
  if (!related || !(event.currentTarget as HTMLElement).contains(related)) {
    if (dropAt.value?.round === roundIndex) dropAt.value = null
  }
}

/** Move a picture to `toIndex` in `toRound`, where toIndex is measured before the picture is removed. */
function moveImage(image: TriviaImage, fromRound: number, toRound: number, toIndex: number) {
  const source = assignedRounds.value[fromRound]
  const target = assignedRounds.value[toRound]
  if (!source || !target) return
  const fromIndex = source.findIndex(img => img.id === image.id)
  if (fromIndex === -1) return
  let insertAt = toIndex
  if (fromRound === toRound && fromIndex < toIndex) insertAt-- // account for removal shifting items left
  if (fromRound === toRound && insertAt === fromIndex) return
  source.splice(fromIndex, 1)
  target.splice(Math.max(0, Math.min(insertAt, target.length)), 0, image)
}

function onDrop(roundIndex: number) {
  const drag = draggedImage.value
  const at = dropAt.value
  draggedImage.value = null
  dropAt.value = null
  if (!drag) return
  const index = at?.round === roundIndex ? at.index : (assignedRounds.value[roundIndex]?.length ?? 0)
  moveImage(drag.image, drag.fromRound, roundIndex, index)
}

function isDropBefore(roundIndex: number, cardIndex: number) {
  return dropAt.value?.round === roundIndex && dropAt.value.index === cardIndex
}

function isDropAfterLast(roundIndex: number, cardIndex: number, length: number) {
  return dropAt.value?.round === roundIndex && dropAt.value.index === length && cardIndex === length - 1
}

/** Keyboard: ←/→ move within the round, Shift+←/→ move to the previous/next round. */
async function onCardKeydown(event: KeyboardEvent, image: TriviaImage, roundIndex: number, cardIndex: number) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const dir = event.key === 'ArrowLeft' ? -1 : 1
  if (event.shiftKey) {
    const toRound = roundIndex + dir
    if (toRound < 0 || toRound >= assignedRounds.value.length) return
    moveImage(image, roundIndex, toRound, assignedRounds.value[toRound]!.length)
  } else {
    const length = assignedRounds.value[roundIndex]?.length ?? 0
    const newIndex = cardIndex + dir
    if (newIndex < 0 || newIndex >= length) return
    moveImage(image, roundIndex, roundIndex, dir > 0 ? newIndex + 1 : newIndex)
  }
  await nextTick()
  document.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(image.id)}"]`)?.focus()
}

function startGame() {
  gameStore.startGame(state.value.images)
  router.push('/game')
}
</script>

<template>
  <div class="assign">
    <div class="toolbar panel">
      <div class="toolbar-title">
        <h1>Arrange rounds</h1>
        <p class="dim">Drag pictures to reorder them or move them between rounds. Numbers show the order players will see.</p>
      </div>

      <div class="toolbar-actions">
        <button class="btn btn-ghost" @click="router.push('/curator')">Back</button>
        <button class="btn" @click="router.push('/print-key')">Print answer key</button>
        <button class="btn btn-primary" @click="startGame">Start game</button>
      </div>

      <SaveGameForm class="toolbar-save" />
    </div>

    <div class="rounds">
      <section
        v-for="(roundImages, index) in assignedRounds"
        :key="index"
        class="round panel"
        :class="{ 'drop-target': dropAt?.round === index && draggedImage?.fromRound !== index }"
        :aria-label="`Round ${index + 1}`"
        @dragover.prevent="onRoundDragOver(index)"
        @dragleave="onRoundDragLeave($event, index)"
        @drop.prevent="onDrop(index)"
      >
        <header class="round-head">
          <h2>Round {{ index + 1 }}</h2>
          <span class="count" :class="{ off: roundImages.length !== config.picturesPerRound }">
            {{ roundImages.length }} of {{ config.picturesPerRound }}
          </span>
        </header>

        <ol class="cards">
          <li
            v-for="(img, i) in roundImages"
            :key="img.id"
            class="card"
            :class="{
              dragging: draggedImage?.image.id === img.id,
              'drop-before': isDropBefore(index, i),
              'drop-after': isDropAfterLast(index, i, roundImages.length),
            }"
            draggable="true"
            tabindex="0"
            :data-card-id="img.id"
            :aria-label="`${i + 1}. ${img.name}. Use arrow keys to reorder, Shift plus arrow keys to change round.`"
            @dragstart="onDragStart($event, img, index)"
            @dragend="onDragEnd"
            @dragover.prevent.stop="onCardDragOver($event, index, i)"
            @keydown="onCardKeydown($event, img, index, i)"
          >
            <div class="card-img">
              <img :src="img.url" :alt="img.name" loading="lazy" referrerpolicy="no-referrer" draggable="false" />
              <span class="card-num">{{ i + 1 }}</span>
            </div>
            <span class="card-name">{{ img.name }}</span>
          </li>
        </ol>
        <p v-if="roundImages.length === 0" class="round-empty">Drop pictures here</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.assign {
  max-width: 1800px;
  margin: 0 auto;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  flex-wrap: wrap;
  padding: 1rem 1.25rem;
  margin-bottom: 1.5rem;
}

.toolbar-title {
  flex: 1 1 280px;
}

.toolbar-title h1 {
  font-size: 1.75rem;
}

.toolbar-title p {
  font-size: 0.9rem;
  margin-top: 0.2rem;
}

.toolbar-save {
  flex-basis: 100%;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
}

.toolbar-save :deep(.save-row) {
  max-width: 560px;
}

.toolbar-actions {
  display: flex;
  gap: 0.5rem;
}

.rounds {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(300px, 1fr);
  gap: 1rem;
  overflow-x: auto;
  padding-bottom: 1rem;
  align-items: start;
}

.round {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 15rem);
  min-height: 12rem;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.round.drop-target {
  border-color: var(--accent);
  background: var(--raised);
}

.round-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 1rem 1rem 0.75rem;
}

.round-head h2 {
  font-size: 1.4rem;
}

.count {
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-dim);
}

.count.off {
  color: var(--danger);
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: 0.75rem 0.6rem;
  margin: 0;
  padding: 0 1rem 1rem;
  list-style: none;
  overflow-y: auto;
}

.card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  cursor: grab;
  min-width: 0;
}

.card:active {
  cursor: grabbing;
}

.card.dragging {
  opacity: 0.35;
}

.card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: var(--r-sm);
}

/* Insertion marker: a bar in the gap before (or after the last) card. */
.card.drop-before::before,
.card.drop-after::after {
  content: '';
  position: absolute;
  top: 0;
  width: 3px;
  height: calc(100% - 1.35rem);
  border-radius: 2px;
  background: var(--accent);
}

.card.drop-before::before {
  left: -0.45rem;
}

.card.drop-after::after {
  right: -0.45rem;
}

.card-img {
  position: relative;
  aspect-ratio: 1;
  border-radius: var(--r-sm);
  overflow: hidden;
  background: var(--bg);
}

.card-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.card:hover .card-img {
  outline: 2px solid var(--text-dim);
  outline-offset: -2px;
}

.card-num {
  position: absolute;
  top: 0;
  left: 0;
  min-width: 1.5rem;
  padding: 0.05rem 0.35rem;
  font-size: 0.8rem;
  font-weight: 800;
  font-stretch: 75%;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--accent-ink);
  background: var(--accent);
  border-bottom-right-radius: var(--r-sm);
}

.card-name {
  font-size: 0.8rem;
  line-height: 1.25;
  color: var(--text-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.round-empty {
  margin: 0 1rem 1rem;
  padding: 2rem 1rem;
  text-align: center;
  font-size: 0.9rem;
  color: var(--text-dim);
  border: 1px dashed var(--line);
  border-radius: var(--r-md);
}

@media (max-width: 760px) {
  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-actions {
    flex-wrap: wrap;
  }
}
</style>
