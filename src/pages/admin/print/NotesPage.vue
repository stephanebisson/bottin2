<template>
  <PrintPage padding>
    <h1 class="section-title">Notes</h1>

    <!-- Lines stretch to fill the rest of the page -->
    <div class="note-lines">
      <div v-for="line in LINE_COUNT" :key="line" class="note-line" />
    </div>
  </PrintPage>
</template>

<script setup>
  import PrintPage from './PrintPage.vue'

  // Blank lined page. No id: it stays out of the table of contents and can be used more than once.
  const LINE_COUNT = 22
</script>

<style scoped>
.note-lines {
  flex: 1;
  display: flex;
  flex-direction: column;
}

/* Empty lines: the flex column gives each one an equal share of the page height */
.note-line {
  flex: 1;
  border-bottom: 1px solid #aaa;
}
</style>
