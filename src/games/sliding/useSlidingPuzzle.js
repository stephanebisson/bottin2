import { computed, ref } from 'vue'

// tiles[position] = the tile's home position; the blank tile is size*size - 1.
const SHUFFLE_MOVES = { 3: 120, 4: 300 }
const bestKey = size => `sliding-best-${size}`

function solvedTiles (size) {
  return Array.from({ length: size * size }, (_, i) => i)
}

export function useSlidingPuzzle () {
  const size = ref(3)
  const tiles = ref(solvedTiles(3))
  const moves = ref(0)
  const started = ref(false)
  const bestScore = ref(0)

  const blank = computed(() => size.value * size.value - 1)
  const blankPos = computed(() => tiles.value.indexOf(blank.value))
  const solved = computed(() => started.value && tiles.value.every((t, i) => t === i))

  function loadBest () {
    bestScore.value = Number.parseInt(localStorage.getItem(bestKey(size.value)) || '0')
  }

  function neighbours (pos) {
    const n = size.value
    const row = Math.floor(pos / n)
    const col = pos % n
    const out = []
    if (row > 0) {
      out.push(pos - n)
    }
    if (row < n - 1) {
      out.push(pos + n)
    }
    if (col > 0) {
      out.push(pos - 1)
    }
    if (col < n - 1) {
      out.push(pos + 1)
    }
    return out
  }

  // Shuffle by playing random legal moves from the solved board, so every puzzle can be solved.
  function shuffle () {
    const next = solvedTiles(size.value)
    let empty = next.length - 1
    let previous = -1
    for (let i = 0; i < SHUFFLE_MOVES[size.value]; i++) {
      const options = neighbours(empty).filter(p => p !== previous)
      const pick = options[Math.floor(Math.random() * options.length)]
      next[empty] = next[pick]
      next[pick] = next.length - 1
      previous = empty
      empty = pick
    }
    // A shuffle that lands back on the solved board is no puzzle; try again.
    if (next.every((t, i) => t === i)) {
      return shuffle()
    }
    tiles.value = next
  }

  function newGame (newSize = size.value) {
    size.value = newSize
    loadBest()
    shuffle()
    moves.value = 0
    started.value = true
  }

  // Tapping a tile in the blank's row or column slides every tile between them.
  function tap (pos) {
    if (solved.value) {
      return
    }
    const n = size.value
    const empty = blankPos.value
    const sameRow = Math.floor(pos / n) === Math.floor(empty / n)
    const sameCol = pos % n === empty % n
    if (pos === empty || (!sameRow && !sameCol)) {
      return
    }

    const step = sameRow ? (pos > empty ? 1 : -1) : (pos > empty ? n : -n)
    const next = tiles.value.slice()
    let at = empty
    while (at !== pos) {
      next[at] = next[at + step]
      at += step
      moves.value++
    }
    next[pos] = blank.value
    tiles.value = next

    if (solved.value && (bestScore.value === 0 || moves.value < bestScore.value)) {
      bestScore.value = moves.value
      localStorage.setItem(bestKey(size.value), String(moves.value))
    }
  }

  loadBest()

  return { size, tiles, moves, bestScore, blank, solved, newGame, tap }
}
