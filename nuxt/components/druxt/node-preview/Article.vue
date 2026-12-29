<template>
  <!-- The article view draws its own page, so the preview adds nothing around it. -->
  <div>
    <slot />
  </div>
</template>

<script>
export default {
  name: 'DruxtNodePreviewArticle',
  // The preview passes its document and more, which would render on the element.
  inheritAttrs: false,
}
</script>
