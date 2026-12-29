<template>
  <nav v-if="previous || next" aria-label="Pages" class="flex justify-between gap-4 text-14px font-600">
    <NuxtLink v-if="previous" :to="previous" class="text-accent">&larr; Previous page</NuxtLink>
    <NuxtLink v-if="next" :to="next" class="text-accent ml-auto">Next page &rarr;</NuxtLink>
  </nav>
</template>

<script>
import { DruxtViewsPagerMixin } from 'druxt-views'

// Any View's mini pager. Its own labels are bare arrows, which say nothing to
// a screen reader and little to anyone else.
export default {
  name: 'DruxtViewsPagerMini',

  mixins: [DruxtViewsPagerMixin],

  computed: {
    previous: ({ target }) => target('prev'),
    next: ({ target }) => target('next'),
  },

  methods: {
    /** Where a link in the View's answer leads, or null without one. The View follows the URL. */
    target(rel) {
      const link = ((this.resource || {}).links || {})[rel]
      if (!link) return null
      const page = new URLSearchParams(link.href.split('?')[1]).get('page')
      // The first page has no key, as Druxt writes it.
      return { query: { ...this.$route.query, page: Number(page) === 0 ? undefined : page } }
    },
  },
}
</script>
