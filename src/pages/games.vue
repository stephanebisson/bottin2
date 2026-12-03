<template>
  <v-container>
    <!-- Header Section -->
    <div class="text-center mb-8">
      <v-icon color="secondary" size="64">mdi-gamepad-variant</v-icon>
      <p class="text-title-large text-medium-emphasis">{{ $i18n('games.subtitle') }}</p>
    </div>

    <!-- Games Grid -->
    <v-row>
      <!-- TicTacToe -->
      <v-col
        class="d-flex"
        cols="12"
        md="4"
        sm="6"
      >
        <TicTacToeCard />
      </v-col>

      <!-- 2048 -->
      <v-col
        class="d-flex"
        cols="12"
        md="4"
        sm="6"
      >
        <Game2048Card />
      </v-col>

      <!-- Orbite -->
      <v-col
        class="d-flex"
        cols="12"
        md="4"
        sm="6"
      >
        <OrbiteCard />
      </v-col>

      <!-- Sliding puzzle -->
      <v-col
        class="d-flex"
        cols="12"
        md="4"
        sm="6"
      >
        <SlidingPuzzleCard />
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
  import TicTacToeCard from '@/components/TicTacToeCard.vue'
  import Game2048Card from '@/games/2048/Game2048Card.vue'
  import OrbiteCard from '@/games/orbite/OrbiteCard.vue'
  import SlidingPuzzleCard from '@/games/sliding/SlidingPuzzleCard.vue'

  definePage({ meta: { titleKey: 'games.title' } })
</script>

<style scoped>
/* Add any games-specific styles here */
</style>
