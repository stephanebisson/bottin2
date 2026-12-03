import { ref } from 'vue'

// All positions are angles on a ring of radius 1; sizes are in ring-radius units.
const TAU = Math.PI * 2
const BALL_SIZE = 0.07
const SPIKE_SIZE = 0.075
const STAR_SIZE = 0.06

const SPEED_START = 1.6 // radians per second
const SPEED_RAMP = 0.03 // added per second of play
const SPEED_MAX = 4.2

const SPIKE_FIRST_AT = 1.2 // seconds
const SPIKE_EVERY_START = 1.6
const SPIKE_EVERY_RAMP = 0.025
const SPIKE_EVERY_MIN = 0.65
const SPIKE_WARN = 0.75
const SPIKE_LIFE = 4
const SPIKE_MAX = 6
const SPIKE_CLEAR_OF_BALL = 1 // radians, either side
const SPIKE_SEPARATION = 0.5

const STAR_EVERY = 2.4
const STAR_LIFE = 5
const STAR_MAX = 2

const RESTART_DELAY = 0.5
const BEST_KEY = 'orbite-best-score'

function angleDiff (a, b) {
  let d = (a - b) % TAU
  if (d > Math.PI) {
    d -= TAU
  }
  if (d < -Math.PI) {
    d += TAU
  }
  return Math.abs(d)
}

export function useOrbite () {
  const score = ref(0)
  const status = ref('ready') // 'ready' | 'playing' | 'over'
  const bestScore = ref(Number.parseInt(localStorage.getItem(BEST_KEY) || '0'))
  const newBest = ref(false)

  // Per-frame state stays non-reactive; the canvas reads it directly.
  const world = {
    time: 0,
    angle: -Math.PI / 2,
    dir: 1,
    speed: SPEED_START,
    spikes: [],
    stars: [],
    nextSpikeAt: SPIKE_FIRST_AT,
    nextStarAt: STAR_EVERY,
    overAt: 0,
    flipAt: -1, // time of the last flip, for a small visual pulse
  }

  function reset () {
    Object.assign(world, {
      time: 0,
      angle: -Math.PI / 2,
      dir: 1,
      speed: SPEED_START,
      spikes: [],
      stars: [],
      nextSpikeAt: SPIKE_FIRST_AT,
      nextStarAt: STAR_EVERY,
      overAt: 0,
      flipAt: -1,
    })
    score.value = 0
    newBest.value = false
  }

  function freeAngle (clearOfBall, clearOfOthers, others) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU
      if (angleDiff(a, world.angle) < clearOfBall) {
        continue
      }
      if (others.some(o => angleDiff(a, o.angle) < clearOfOthers)) {
        continue
      }
      return a
    }
    return null
  }

  function spawnSpike () {
    if (world.spikes.length >= SPIKE_MAX) {
      return
    }
    const angle = freeAngle(SPIKE_CLEAR_OF_BALL, SPIKE_SEPARATION, [...world.spikes, ...world.stars])
    if (angle === null) {
      return
    }
    world.spikes.push({
      angle,
      born: world.time,
      liveAt: world.time + SPIKE_WARN,
      dieAt: world.time + SPIKE_WARN + SPIKE_LIFE,
    })
  }

  function spawnStar () {
    if (world.stars.length >= STAR_MAX) {
      return
    }
    const angle = freeAngle(0.8, 0.4, [...world.spikes, ...world.stars])
    if (angle === null) {
      return
    }
    world.stars.push({ angle, born: world.time, dieAt: world.time + STAR_LIFE })
  }

  function endGame () {
    status.value = 'over'
    world.overAt = world.time
    if (score.value > bestScore.value) {
      bestScore.value = score.value
      newBest.value = true
      localStorage.setItem(BEST_KEY, String(score.value))
    }
  }

  function step (dt) {
    world.time += dt
    if (status.value !== 'playing') {
      return
    }

    world.speed = Math.min(SPEED_MAX, SPEED_START + SPEED_RAMP * world.time)
    world.angle = (world.angle + world.dir * world.speed * dt + TAU) % TAU

    if (world.time >= world.nextSpikeAt) {
      spawnSpike()
      const every = Math.max(SPIKE_EVERY_MIN, SPIKE_EVERY_START - SPIKE_EVERY_RAMP * world.time)
      world.nextSpikeAt = world.time + every
    }
    if (world.time >= world.nextStarAt) {
      spawnStar()
      world.nextStarAt = world.time + STAR_EVERY
    }

    world.spikes = world.spikes.filter(s => s.dieAt > world.time)
    world.stars = world.stars.filter(s => s.dieAt > world.time)

    world.stars = world.stars.filter(s => {
      if (angleDiff(s.angle, world.angle) < BALL_SIZE + STAR_SIZE) {
        score.value++
        return false
      }
      return true
    })

    const hit = world.spikes.some(s =>
      s.liveAt <= world.time && angleDiff(s.angle, world.angle) < BALL_SIZE + SPIKE_SIZE * 0.8,
    )
    if (hit) {
      endGame()
    }
  }

  // The one control: start, reverse direction, or restart.
  function flip () {
    if (status.value === 'ready') {
      reset()
      status.value = 'playing'
    } else if (status.value === 'playing') {
      world.dir = -world.dir
      world.flipAt = world.time
    } else if (world.time - world.overAt >= RESTART_DELAY) {
      reset()
      status.value = 'playing'
    }
  }

  function newGame () {
    reset()
    status.value = 'ready'
  }

  return {
    world,
    score,
    bestScore,
    newBest,
    status,
    step,
    flip,
    newGame,
    sizes: { ball: BALL_SIZE, spike: SPIKE_SIZE, star: STAR_SIZE },
  }
}
