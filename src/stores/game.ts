import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { GameConfig, GameState, TriviaImage, SavedGame } from '../types'
import type { SearchConfig, SearchProvider } from '../services/ImageSearchService'

function loadSearchConfig(): SearchConfig {
    const envUrl = import.meta.env.VITE_SEARXNG_URL || ''
    const storedProvider = localStorage.getItem('trivia_search_provider')
    const provider: SearchProvider =
        storedProvider === 'searxng' || storedProvider === 'wikipedia'
            ? storedProvider
            : envUrl ? 'searxng' : 'wikipedia'
    return {
        provider,
        searxngUrl: localStorage.getItem('trivia_searxng_url') || envUrl,
    }
}

// Google Custom Search keys from earlier versions are no longer used.
localStorage.removeItem('trivia_api_key')
localStorage.removeItem('trivia_search_engine_id')

export const useGameStore = defineStore('game', () => {
    // Config
    const config = ref<GameConfig>({
        rounds: 3,
        picturesPerRound: 30,
        timePerRound: 600,
        theme: 'default',
    })

    const savedGames = ref<SavedGame[]>([])
    // Name of the saved game currently loaded or last saved, so re-saving updates it.
    const currentGameName = ref<string | null>(null)

    // Image search source
    const searchConfig = ref<SearchConfig>(loadSearchConfig())

    // State
    const state = ref<GameState>({
        currentRound: 0,
        score: 0,
        isPlaying: false,
        images: [],
        roundStatus: 'ready',
    })

    // Manual Round Assignment
    // Array of rounds, each containing an array of images
    const assignedRounds = ref<TriviaImage[][]>([])


    // Computed
    const currentRoundImages = computed(() => {
        if (!state.value.isPlaying) return []

        // If we have manually assigned rounds, use them
        if (assignedRounds.value.length > 0) {
            const roundIndex = state.value.currentRound - 1
            return assignedRounds.value[roundIndex] || []
        }

        // Fallback to automatic slicing (legacy behavior or if no assignment happened)
        const start = (state.value.currentRound - 1) * config.value.picturesPerRound
        const end = start + config.value.picturesPerRound
        return state.value.images.slice(start, end)
    })

    const totalImagesNeeded = computed(() => config.value.rounds * config.value.picturesPerRound)

    const isValidGame = computed(() => {
        // Check count
        if (state.value.images.length !== totalImagesNeeded.value) return false

        // Check uniqueness (names)
        const names = state.value.images.map(img => img.name.toLowerCase().trim())
        const uniqueNames = new Set(names)
        if (uniqueNames.size !== names.length) return false

        return true
    })

    const validationErrors = computed(() => {
        const errors: string[] = []
        if (state.value.images.length !== totalImagesNeeded.value) {
            errors.push(`Need ${totalImagesNeeded.value} images, but have ${state.value.images.length}.`)
        }

        const names = state.value.images.map(img => img.name.toLowerCase().trim())
        const uniqueNames = new Set(names)
        if (uniqueNames.size !== names.length) {
            errors.push('Duplicate names found. Each image must have a unique name.')
        }

        return errors
    })

    // Actions
    function setConfig(newConfig: Partial<GameConfig>) {
        config.value = { ...config.value, ...newConfig }
    }

    function findSavedIndex(name: string) {
        const key = name.trim().toLowerCase()
        return savedGames.value.findIndex(g => g.name.trim().toLowerCase() === key)
    }

    /** Saves the current game. A game with the same name is replaced. Returns true if it replaced one. */
    function saveGame(name: string): boolean {
        const newSave: SavedGame = {
            name,
            config: { ...config.value },
            images: [...state.value.images],
            assignedRounds: JSON.parse(JSON.stringify(assignedRounds.value)), // Deep copy
            createdAt: Date.now()
        }
        const existing = findSavedIndex(name)
        if (existing === -1) {
            savedGames.value.unshift(newSave)
        } else {
            savedGames.value.splice(existing, 1, newSave)
        }
        currentGameName.value = name
        localStorage.setItem('trivia_saved_games', JSON.stringify(savedGames.value))
        return existing !== -1
    }

    function isSaved(name: string) {
        return findSavedIndex(name) !== -1
    }

    function startNewGame() {
        currentGameName.value = null
        state.value.images = []
        assignedRounds.value = []
    }

    function loadSavedGames() {
        const saved = localStorage.getItem('trivia_saved_games')
        if (saved) {
            try {
                savedGames.value = JSON.parse(saved)
            } catch (e) {
                console.error('Failed to parse saved games', e)
            }
        }
    }

    function loadGame(savedGame: SavedGame) {
        config.value = { ...savedGame.config }
        state.value.images = [...savedGame.images]
        assignedRounds.value = JSON.parse(JSON.stringify(savedGame.assignedRounds))
        currentGameName.value = savedGame.name
    }

    function deleteGame(index: number) {
        const [removed] = savedGames.value.splice(index, 1)
        if (removed && removed.name === currentGameName.value) currentGameName.value = null
        localStorage.setItem('trivia_saved_games', JSON.stringify(savedGames.value))
    }

    function initializeRounds() {
        // Initialize empty rounds based on config
        assignedRounds.value = Array.from({ length: config.value.rounds }, () => [])

        // Distribute currently selected images sequentially as a default
        let imageIndex = 0
        for (let i = 0; i < config.value.rounds; i++) {
            for (let j = 0; j < config.value.picturesPerRound; j++) {
                if (imageIndex < state.value.images.length) {
                    const img = state.value.images[imageIndex]
                    const targetRound = assignedRounds.value[i]
                    if (img && targetRound) {
                        targetRound.push(img)
                    }
                    imageIndex++
                }
            }
        }
    }

    function updateRoundAssignment(roundIndex: number, images: TriviaImage[]) {
        if (assignedRounds.value[roundIndex]) {
            assignedRounds.value[roundIndex] = images
        }
    }

    const nameKey = (img: TriviaImage) => img.name.trim().toLowerCase()

    /**
     * Replace the chosen images while keeping the existing round arrangement.
     * Images are matched by answer name: a swapped picture keeps its round and
     * position, removed names drop out, and new names fill rounds with room.
     */
    function setImages(selectedImages: TriviaImage[]) {
        const previousIds = new Map(state.value.images.map(img => [nameKey(img), img.id]))
        state.value.images = selectedImages.map(img => ({ ...img, id: previousIds.get(nameKey(img)) ?? img.id }))
        reconcileRounds()
    }

    /** Bring assignedRounds in line with the current images and round count, preserving order. */
    function reconcileRounds() {
        if (assignedRounds.value.length === 0) return // Never arranged: Arrange rounds will lay them out.

        const byName = new Map(state.value.images.map(img => [nameKey(img), img]))
        const placed = new Set<string>()
        const roundCount = config.value.rounds

        const rounds: TriviaImage[][] = assignedRounds.value.map(round =>
            round.flatMap(img => {
                const key = nameKey(img)
                const current = byName.get(key)
                if (!current || placed.has(key)) return []
                placed.add(key)
                return [current]
            }),
        )

        // Fewer rounds than before: move the extra rounds' pictures back into the pool.
        const overflow = rounds.splice(roundCount).flat()
        while (rounds.length < roundCount) rounds.push([])

        const unplaced = [...overflow, ...state.value.images.filter(img => !placed.has(nameKey(img)))]
        for (const img of unplaced) {
            const target =
                rounds.find(r => r.length < config.value.picturesPerRound) ??
                rounds.reduce((a, b) => (b.length < a.length ? b : a))
            target.push(img)
        }

        assignedRounds.value = rounds
    }

    function startGame(selectedImages: TriviaImage[]) {
        // If we haven't done manual assignment, just use the selected images directly
        // But if we have assignedRounds, we trust that structure.
        // However, the GameBoard expects state.value.images to be the source of truth for ALL images?
        // Actually, currentRoundImages computed property handles the logic.

        state.value.images = [...selectedImages] // Keep a flat list for reference

        // If assignedRounds is empty (skipped assignment step?), auto-fill
        if (assignedRounds.value.length === 0) {
            initializeRounds()
        }

        state.value.currentRound = 1
        state.value.score = 0
        state.value.isPlaying = true
        state.value.roundStatus = 'ready'
    }

    function startRound() {
        state.value.roundStatus = 'active'
    }

    function pauseRound() {
        if (state.value.roundStatus === 'active') {
            state.value.roundStatus = 'paused'
        }
    }

    function resumeRound() {
        if (state.value.roundStatus === 'paused') {
            state.value.roundStatus = 'active'
        }
    }

    function timeoutRound() {
        state.value.roundStatus = 'complete'
    }

    function endRound() {
        if (state.value.currentRound < config.value.rounds) {
            state.value.currentRound++
            state.value.roundStatus = 'ready'
        } else {
            endGame()
        }
    }

    function endGame() {
        state.value.isPlaying = false
        state.value.roundStatus = 'complete'
    }

    // Initialize
    loadSavedGames()

    function updateSearchConfig(next: SearchConfig) {
        searchConfig.value = { ...next }
        localStorage.setItem('trivia_search_provider', next.provider)
        localStorage.setItem('trivia_searxng_url', next.searxngUrl)
    }

    return {
        config,
        savedGames,
        currentGameName,
        searchConfig,
        state,
        assignedRounds,
        currentRoundImages,
        totalImagesNeeded,
        isValidGame,
        validationErrors,
        setConfig,
        updateSearchConfig,
        saveGame,
        isSaved,
        startNewGame,
        loadGame,
        deleteGame,
        initializeRounds,
        updateRoundAssignment,
        setImages,
        reconcileRounds,
        startGame,
        startRound,
        pauseRound,
        resumeRound,
        timeoutRound,
        endRound,
        endGame,
    }
})
