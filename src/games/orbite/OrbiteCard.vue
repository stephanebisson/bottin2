<template>
  <v-card
    class="orbite-card pa-6 text-center d-flex flex-column"
    elevation="1"
    style="height: 100%; width: 100%;"
    tabindex="0"
    @blur="focused = false"
    @focus="focused = true"
    @pointerenter="hovered = true"
    @pointerleave="hovered = false"
  >
    <div class="d-flex flex-column align-center flex-grow-1">
      <!-- Header -->
      <v-icon class="mb-3" color="secondary" size="48">mdi-orbit</v-icon>
      <h3 class="text-title-large font-weight-bold mb-1">{{ $i18n('easterEgg.orbite') }}</h3>
      <p class="text-body-small text-medium-emphasis mb-4">{{ $i18n('easterEgg.orbiteTagline') }}</p>

      <!-- Score display -->
      <div class="d-flex gap-2 mb-4">
        <v-chip color="primary" size="small" variant="flat">
          {{ $i18n('easterEgg.score') }}: {{ score }}
        </v-chip>

        <v-chip color="success" size="small" variant="flat">
          {{ $i18n('easterEgg.best') }}: {{ bestScore }}
        </v-chip>
      </div>

      <!-- Game board -->
      <canvas
        ref="canvasRef"
        :aria-label="$i18n('easterEgg.orbiteTagline')"
        class="orbite-canvas mb-3"
        :style="{ width: `${SIZE}px`, height: `${SIZE}px` }"
        @pointerdown.prevent="flip"
      />

      <!-- Hint -->
      <p class="text-body-small text-medium-emphasis mb-3">{{ $i18n('easterEgg.orbiteHint') }}</p>

      <!-- Buttons -->
      <v-btn
        color="primary"
        size="small"
        variant="outlined"
        @click="newGame"
      >
        {{ $i18n('easterEgg.newGame') }}
      </v-btn>
    </div>
  </v-card>
</template>

<script setup>
  import { onMounted, onUnmounted, ref } from 'vue'
  import { useTheme } from 'vuetify'
  import { useTranslate } from '@/composables/useTranslate'
  import { useOrbite } from './useOrbite'

  const $i18n = useTranslate()

  const SIZE = 280
  const RING = SIZE * 0.36
  const TRAIL = 10

  const { world, score, bestScore, newBest, status, step, flip, newGame, sizes } = useOrbite()
  const theme = useTheme()

  const canvasRef = ref(null)
  const hovered = ref(false)
  const focused = ref(false)

  let ctx = null
  let frame = 0
  let lastTs = 0
  let trail = []

  function colors () {
    const c = theme.current.value.colors
    return {
      ring: c['on-surface'],
      ball: c.primary,
      spike: c.error,
      star: c.success,
      text: c['on-surface'],
    }
  }

  function point (angle, radius = RING) {
    return [SIZE / 2 + Math.cos(angle) * radius, SIZE / 2 + Math.sin(angle) * radius]
  }

  function drawSpike (spike, col) {
    const live = spike.liveAt <= world.time
    const half = sizes.spike * RING
    const [x, y] = point(spike.angle)
    // Fade out during the last half second
    const fade = Math.min(1, (spike.dieAt - world.time) / 0.5)

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(spike.angle)
    ctx.beginPath()
    ctx.moveTo(-half * 1.6, 0)
    ctx.lineTo(0, -half)
    ctx.lineTo(half * 1.6, 0)
    ctx.lineTo(0, half)
    ctx.closePath()
    if (live) {
      ctx.globalAlpha = fade
      ctx.fillStyle = col.spike
      ctx.fill()
    } else {
      // Blink while warning
      ctx.globalAlpha = Math.floor(world.time * 10) % 2 === 0 ? 0.9 : 0.3
      ctx.strokeStyle = col.spike
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawStar (star, col) {
    const r = sizes.star * RING * 1.3
    const [x, y] = point(star.angle)
    const pulse = 1 + 0.12 * Math.sin((world.time - star.born) * 6)
    const fade = Math.min(1, (star.dieAt - world.time) / 0.5)

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(world.time)
    ctx.scale(pulse, pulse)
    ctx.globalAlpha = fade
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2
      const rr = i % 2 === 0 ? r : r * 0.45
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
    }
    ctx.closePath()
    ctx.fillStyle = col.star
    ctx.fill()
    ctx.restore()
  }

  function drawText (text, y, sizePx, col, alpha = 1) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = col.text
    ctx.font = `600 ${sizePx}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, SIZE / 2, y)
    ctx.restore()
  }

  function draw () {
    const col = colors()
    ctx.clearRect(0, 0, SIZE, SIZE)

    // Ring, briefly thicker right after a flip
    const sinceFlip = world.time - world.flipAt
    ctx.beginPath()
    ctx.arc(SIZE / 2, SIZE / 2, RING, 0, Math.PI * 2)
    ctx.strokeStyle = col.ring
    ctx.globalAlpha = 0.18
    ctx.lineWidth = sinceFlip < 0.15 ? 5 : 3
    ctx.stroke()
    ctx.globalAlpha = 1

    for (const s of world.spikes) drawSpike(s, col)
    for (const s of world.stars) drawStar(s, col)

    // Ball trail
    const ballR = sizes.ball * RING
    for (const [i, a] of trail.entries()) {
      const [x, y] = point(a)
      ctx.beginPath()
      ctx.arc(x, y, ballR * (i + 1) / (TRAIL + 1), 0, Math.PI * 2)
      ctx.fillStyle = col.ball
      ctx.globalAlpha = 0.25 * (i + 1) / TRAIL
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Ball
    const [bx, by] = point(world.angle)
    ctx.beginPath()
    ctx.arc(bx, by, ballR, 0, Math.PI * 2)
    ctx.fillStyle = status.value === 'over' ? col.spike : col.ball
    ctx.fill()

    // Centre text
    const mid = SIZE / 2
    if (status.value === 'ready') {
      drawText($i18n('easterEgg.orbiteStart'), mid, 13, col)
    } else if (status.value === 'playing') {
      drawText(String(score.value), mid, 44, col, 0.35)
    } else {
      drawText(String(score.value), mid - 18, 44, col)
      drawText(
        newBest.value ? $i18n('easterEgg.orbiteNewBest') : $i18n('easterEgg.gameOver'),
        mid + 16, 14, col, 0.8,
      )
      drawText($i18n('easterEgg.orbiteRetry'), mid + 36, 12, col, 0.6)
    }
  }

  function loop (ts) {
    // Clamp dt so a stalled tab or slow frame doesn't teleport the ball
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0
    lastTs = ts
    step(dt)

    if (status.value === 'playing') {
      trail.push(world.angle)
      if (trail.length > TRAIL) trail.shift()
    } else if (status.value === 'ready') {
      trail = []
    }

    draw()
    frame = requestAnimationFrame(loop)
  }

  function start () {
    if (frame) return
    lastTs = 0
    frame = requestAnimationFrame(loop)
  }

  function stop () {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function handleVisibility () {
    if (document.hidden) stop()
    else start()
  }

  function handleKey (e) {
    if (!hovered.value && !focused.value) return
    if (e.code !== 'Space' && e.key !== 'Enter') return
    // Let Enter/Space activate the New game button normally
    if (e.target?.closest?.('button')) return
    e.preventDefault()
    if (!e.repeat) flip()
  }

  onMounted(() => {
    const canvas = canvasRef.value
    const dpr = window.devicePixelRatio || 1
    canvas.width = SIZE * dpr
    canvas.height = SIZE * dpr
    ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)

    window.addEventListener('keydown', handleKey)
    document.addEventListener('visibilitychange', handleVisibility)
    start()
  })

  onUnmounted(() => {
    stop()
    window.removeEventListener('keydown', handleKey)
    document.removeEventListener('visibilitychange', handleVisibility)
  })
</script>

<style scoped>
.orbite-card {
  min-height: 380px;
  max-width: 400px;
}

.orbite-card:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.orbite-canvas {
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
</style>
