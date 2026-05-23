interface ImportMetaEnv {
  readonly VITE_API_BASE?: string;
  [key: string]: any;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
