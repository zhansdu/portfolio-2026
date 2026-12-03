export interface Project {
  id: 'alfa' | 'library' | 'hr' | 'pms' | 'dwh' | 'speechkids'
  years: string
  stack: string[]
  color: string
  url?: string
}

/** Chronological. Text lives in locales under projects.items.<id>. */
export const projects: Project[] = [
  { id: 'alfa', years: '2019', stack: ['React Native', 'PHP', 'ML'], color: '#ffc93c' },
  { id: 'library', years: '2020 – 2023', stack: ['Vue 2', 'Laravel', 'Oracle PL/SQL', 'MARC 21', 'RFID', 'i18n'], color: '#2be8ff' },
  { id: 'hr', years: '2023 – 2026', stack: ['Vue 3', 'TypeScript', 'Pinia', 'TanStack Query', 'Tailwind'], color: '#ff2bd6' },
  { id: 'pms', years: '2023 – 2026', stack: ['Vue 3', 'TypeScript', 'Stoplight', 'Auth'], color: '#9e5bff' },
  { id: 'dwh', years: '2023 – 2026', stack: ['Nuxt 4', 'TypeScript', 'NestJS', 'ClickHouse', 'Oracle'], color: '#3cff9e' },
  { id: 'speechkids', years: '2024', stack: ['Vite', 'Vue 3', 'TypeScript', 'Pinia', 'PrimeVue'], color: '#ff7a3c' }
]
