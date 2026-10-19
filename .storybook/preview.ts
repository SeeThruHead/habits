import "@fontsource-variable/nunito"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "virtual:stylex:runtime"
import type { Preview } from "@storybook/html-vite"

const preview: Preview = {
  globalTypes: {
    look: {
      description: "Style direction",
      toolbar: {
        title: "Style",
        icon: "component",
        items: [
          { value: "soft", title: "Soft" },
          { value: "crisp", title: "Crisp" },
          { value: "calm", title: "Calm" }
        ],
        dynamicTitle: true
      }
    },
    palette: {
      description: "Colour palette",
      toolbar: {
        title: "Palette",
        icon: "paintbrush",
        items: [
          { value: "linen", title: "Linen" },
          { value: "ember", title: "Ember" },
          { value: "tide", title: "Tide" },
          { value: "moss", title: "Moss" },
          { value: "dusk", title: "Dusk" },
          { value: "graphite", title: "Graphite" },
          { value: "bloom", title: "Bloom" }
        ],
        dynamicTitle: true
      }
    },
    mode: {
      description: "Light or dark",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" }
        ],
        dynamicTitle: true
      }
    }
  },
  initialGlobals: { look: "soft", palette: "linen", mode: "light" },
  parameters: { backgrounds: { disable: true } }
}

export default preview
