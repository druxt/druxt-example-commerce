<template>
  <!-- A landing page is its sections; the live page shows no title above them. -->
  <div>
    <slot />
  </div>
</template>

<script>
export default {
  name: 'DruxtNodePreviewCklbLandingPage',
  // The preview passes its document and more, which would render on the element.
  inheritAttrs: false,
}
</script>
