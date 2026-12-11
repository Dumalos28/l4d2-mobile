// Vite TypeScript declarations
/// <reference types="vite/client" />

declare module '*.css' {
  const content: string
  export default content
}

declare module '*.svg' {
  import type { Component } from 'vue'
  export const ReactComponent: Component
  export default string
}

declare module '*.png' {
  const content: string
  export default content
}

declare module '*.jpg' {
  const content: string
  export default content
}