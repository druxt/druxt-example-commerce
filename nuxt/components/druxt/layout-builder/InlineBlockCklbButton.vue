<template>
  <NuxtLink v-if="link && link.to" :to="link.to" class="btn-primary">{{ title }}</NuxtLink>
  <a v-else-if="link" :href="link.href" rel="noopener" target="_blank" class="btn-primary">{{ title }}</a>
</template>

<script>
import inlineBlock from '~/mixins/inlineBlock'

export default {
  name: 'DruxtLayoutBuilderInlineBlockCklbButton',
  mixins: [inlineBlock],
  computed: {
    cta: ({ attrs }) => attrs.cklb_cta || {},
    link() { return this.linkTo(this.cta) },
    title: ({ cta }) => cta.title || 'Find out more',
  },
}
</script>
