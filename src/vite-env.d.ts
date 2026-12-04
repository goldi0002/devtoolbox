interface ImportMetaEnv {
  readonly DEV?: boolean
  readonly PROD?: boolean
  readonly VITE_BASE_URL: string
  readonly VITE_SITE_NAME: string
  readonly VITE_VERCEL_URL?: string
  readonly VITE_ENVIRONMENT: 'development' | 'production' | 'preview',
  readonly VITE_CONTACT_QUESTIONS_EMAIL?: string,
  readonly VITE_CONCAT_QUESTIONS_EMAIL?: string,
  readonly VITE_WEB_OWNER_GIT_PROFILE_URL?: string
  readonly VITE_WEB_OWNER_EMAIL_ADDRESS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
/** Self-hosted @fontsource stylesheets are bundled by Vite and imported for side effects only. */
declare module '@fontsource/*'
