<template>
  <div>
    <DruxtLayoutBuilder :entity="entity" />
    <div class="wrap">
      <DruxtExampleNote
        :match="`/jsonapi/node/cklb_landing_page/${entity.id}`"
        file="components/druxt/entity/node/CklbLandingPage.vue"
        body="This page is Drupal's Layout Builder page, rendered section by section by the shop's own LayoutBuilder component."
      />
    </div>
    <HomePitches v-if="$route.path === '/'" />
  </div>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
export default {
  mixins: [DruxtEntityMixin]
}
</script>
