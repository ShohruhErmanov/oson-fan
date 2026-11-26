/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Production HTTPS origin embedded in QR codes, e.g. https://osonfan.uz */
  readonly VITE_PUBLIC_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
