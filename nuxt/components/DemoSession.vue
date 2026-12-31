<template>
  <!-- The demo session this tab joined through its link. -->
  <span
    v-if="session"
    class="inline-flex items-center gap-1.5 whitespace-nowrap"
    :title="`Demo session ${session}: an operator's console sees the orders placed here`"
  >
    <span class="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />session {{ session }}
  </span>
</template>

<script>
export default {
  name: 'DemoSession',

  data: () => ({ ready: false }),

  computed: {
    session: ({ ready, $live }) => (ready && $live && $live.session) || '',
  },

  // The code is this browser's, so the page hydrates without it.
  mounted() {
    this.ready = true
  },
}
</script>
