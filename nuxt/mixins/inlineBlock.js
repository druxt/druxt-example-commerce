import { DrupalJsonApiParams } from 'drupal-jsonapi-params'
import { linkTo } from '~/lib/links'

/**
 * Loads the block_content entity behind a Layout Builder inline block.
 *
 * The section data names the block and gives its internal id, but not its
 * content. Access to a non-reusable block is resolved through the host entity
 * recorded in `inline_block_usage`; provisioning registers that, because the
 * Kickstart recipe does not.
 */
export default {
  props: {
    component: { type: Object, required: true },
    entity: { type: Object, required: true },
  },

  data: () => ({
    block: undefined,
    blockError: undefined,
    included: [],
    // Overridden per component where the block references media or entities.
    blockIncludes: [],
  }),

  async fetch() {
    if (!this.blockId || !this.request) return

    try {
      // The store shares one request between the blocks of a bundle, and keeps
      // its answer.
      const collection = await this.$store.dispatch('druxt/getCollection', this.request)
      this.block = (collection.data || []).find(
        (b) => String(((b.attributes || {}).drupal_internal__id)) === String(this.blockId)
      )
      this.included = collection.included || []
      this.blockError = undefined
    } catch (e) {
      // A block that cannot be read is a finding, not a blank space. It is
      // surfaced in development rather than rendering silently as nothing.
      this.blockError = e
    }
  },

  computed: {
    blockId: ({ component }) => ((component || {}).configuration || {}).block_id,

    // "inline_block:cklb_hero" -> "cklb_hero"
    blockType: ({ component }) => {
      const id = ((component || {}).configuration || {}).id || ''
      return id.startsWith('inline_block:') ? id.slice('inline_block:'.length) : undefined
    },

    // Filtering block_content by drupal_internal__id returns nothing, in every
    // syntax JSON:API accepts, while the unfiltered collection returns the
    // blocks. Non-reusable blocks resolve their view access through a host
    // entity, and that resolution happens per entity after the query has
    // already excluded them. So the bundle is asked for whole and matched in
    // fetch(). There is a handful of each per page; if a site ever had many,
    // this is where it would hurt.
    request: ({ blockType, blockIncludes }) => {
      if (!blockType) return undefined
      const query = new DrupalJsonApiParams()
      // Media references resolve two hops out, so the file arrives alongside
      // the block instead of costing a request per image.
      if (blockIncludes.length) query.addInclude(blockIncludes)
      return { type: `block_content--${blockType}`, query }
    },

    // Whether the store still has the blocks. The live socket flushes them
    // when Drupal changes one.
    held: ({ $store, request }) => !!request && $store.getters['druxt/hasCollection'](request),

    attrs: ({ block }) => (block || {}).attributes || {},

    // Bootstrap Layout Builder stores presentation on the component rather
    // than the block, including the background media reference.
    blockStyle: ({ component }) =>
      (((component || {}).additional || {}).bootstrap_styles || {}).block_style || {},
  },

  watch: {
    // Read them again then, as Druxt's own components do.
    held(held) {
      if (!held) this.readAgain()
    },
  },

  methods: {
    // Nothing else reads a flushed block again, so one failed request would
    // leave the page with the old one. fetch() keeps its own error to itself:
    // `held` tells whether the block came, and $fetchState whether what a
    // component reads after it did.
    async readAgain() {
      for (const wait of [0, 2000, 8000]) {
        if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
        if (this._isDestroyed) return
        // Another flush may have had it read in the meantime.
        if (wait && this.held && !this.$fetchState.error) return
        await this.$fetch()
      }
    },

    linkTo(field) {
      return linkTo(field, this.$druxt.settings.baseUrl)
    },
  },
}
