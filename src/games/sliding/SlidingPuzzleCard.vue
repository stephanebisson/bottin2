<template>
  <v-card
    class="sliding-card pa-6 text-center d-flex flex-column"
    elevation="1"
    style="height: 100%; width: 100%;"
  >
    <div class="d-flex flex-column align-center flex-grow-1">
      <!-- Header -->
      <v-icon class="mb-3" color="secondary" size="48">mdi-puzzle</v-icon>
      <h3 class="text-title-large font-weight-bold mb-1">{{ $i18n('easterEgg.sliding') }}</h3>
      <p class="text-body-small text-medium-emphasis mb-4">{{ $i18n('easterEgg.slidingTagline') }}</p>

      <!-- Score display -->
      <div class="d-flex gap-2 mb-4">
        <v-chip color="primary" size="small" variant="flat">
          {{ $i18n('easterEgg.slidingMoves') }}: {{ moves }}
        </v-chip>

        <v-chip color="success" size="small" variant="flat">
          {{ $i18n('easterEgg.best') }}: {{ bestScore || '–' }}
        </v-chip>
      </div>

      <v-chip
        v-if="solved"
        class="mb-2"
        color="success"
        size="small"
        variant="flat"
      >
        {{ $i18n('easterEgg.slidingSolved', moves) }}
      </v-chip>

      <!-- Game board -->
      <div
        class="sliding-board mb-3"
        :class="{ 'is-solved': solved, 'is-peeking': peeking }"
        :style="{ width: `${BOARD}px`, height: `${BOARD}px` }"
      >
        <div
          v-for="tile in tileList"
          :key="`${size}-${tile.value}`"
          class="sliding-tile"
          :class="{ 'is-blank': tile.value === blank }"
          :style="tileStyle(tile)"
          @click="tap(tile.pos)"
        />

        <img
          v-show="peeking"
          alt=""
          class="sliding-peek"
          :src="logo"
        >
      </div>

      <!-- Size + peek -->
      <div class="d-flex align-center gap-2 mb-3">
        <v-btn-toggle
          v-model="chosenSize"
          color="primary"
          density="compact"
          divided
          mandatory
          variant="outlined"
        >
          <v-btn size="small" :value="3">3×3</v-btn>
          <v-btn size="small" :value="4">4×4</v-btn>
        </v-btn-toggle>

        <v-btn
          prepend-icon="mdi-eye"
          size="small"
          variant="text"
          @pointercancel="peeking = false"
          @pointerdown="peeking = true"
          @pointerleave="peeking = false"
          @pointerup="peeking = false"
        >
          {{ $i18n('easterEgg.slidingPeek') }}
        </v-btn>
      </div>

      <!-- Buttons -->
      <v-btn
        color="primary"
        size="small"
        variant="outlined"
        @click="newGame()"
      >
        {{ $i18n('easterEgg.newGame') }}
      </v-btn>
    </div>
  </v-card>
</template>

<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import logo from './logo.png'
  import { useSlidingPuzzle } from './useSlidingPuzzle'

  const BOARD = 264
  const GAP = 2

  const { size, tiles, moves, bestScore, blank, solved, newGame, tap } = useSlidingPuzzle()

  const chosenSize = ref(size.value)
  const peeking = ref(false)

  watch(chosenSize, value => newGame(value))

  // One entry per tile, keyed by its value so it animates as it moves.
  const tileList = computed(() => {
    const list = []
    for (const [pos, value] of tiles.value.entries()) list[value] = { value, pos }
    return list
  })

  function tileStyle ({ value, pos }) {
    const n = size.value
    const cell = BOARD / n
    const home = { row: Math.floor(value / n), col: value % n }
    const at = { row: Math.floor(pos / n), col: pos % n }
    // Once solved, the gaps close so the logo shows in one piece
    const gap = solved.value ? 0 : GAP
    return {
      width: `${cell - gap}px`,
      height: `${cell - gap}px`,
      transform: `translate(${at.col * cell + gap / 2}px, ${at.row * cell + gap / 2}px)`,
      backgroundImage: `url(${logo})`,
      backgroundSize: `${BOARD}px ${BOARD}px`,
      backgroundPosition: `-${home.col * cell + gap / 2}px -${home.row * cell + gap / 2}px`,
    }
  }

  onMounted(() => newGame())
</script>

<style scoped>
.sliding-card {
  min-height: 380px;
  max-width: 400px;
}

.sliding-board {
  position: relative;
  background-color: rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 8px;
  overflow: hidden;
  touch-action: manipulation;
  user-select: none;
}

.sliding-tile {
  position: absolute;
  top: 0;
  left: 0;
  background-color: #fff;
  background-repeat: no-repeat;
  border-radius: 3px;
  cursor: pointer;
  transition: transform 0.12s ease-out, width 0.3s, height 0.3s, background-position 0.3s, opacity 0.3s, border-radius 0.3s;
}

.sliding-tile.is-blank {
  opacity: 0;
  pointer-events: none;
}

/* When solved, the gaps close and the missing piece appears */
.is-solved .sliding-tile {
  border-radius: 0;
  cursor: default;
}

.is-solved .sliding-tile.is-blank {
  opacity: 1;
}

.sliding-peek {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #fff;
}
</style>
