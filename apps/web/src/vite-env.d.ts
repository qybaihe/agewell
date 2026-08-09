/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_TARGET?: string
  readonly VITE_ENABLE_DESIGN_STATES?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
