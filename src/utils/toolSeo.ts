import { WEB_INFO } from './webinfo'

/** Tool page titles follow "<Tool Name>: Free Online <search phrase> | ToolBox4Devs". */
export const TOOL_TITLE_PATTERN = /^.+: Free Online .+ \| ToolBox4Devs$/

/** Meta descriptions are kept to the length search engines show in full. */
export const TOOL_DESCRIPTION_LENGTH = { min: 150, max: 160 } as const

interface TitledTool {
  name: string
  seo?: { title?: string }
}

/** The page title for a tool; tools without a written seo.title fall back to the same pattern. */
export function toolTitle(tool: TitledTool): string {
  return tool.seo?.title || `${tool.name}: Free Online ${tool.name} | ${WEB_INFO.SITE_NAME}`
}
