import {
  buildDrawerPrompt,
  buildItemPrompt,
  defaultModel,
  extractMessageText,
  parseDrawerAnalysis,
  parseVisionHttpResponse,
  visionEndpoint,
  type DrawerAnalysis,
  type IdentifiedItem
} from '../shared/ai'
import type { VisionConfig } from '../shared/types'

async function visionChat(config: VisionConfig, prompt: string, imageBase64: string, mimeType: string): Promise<unknown> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

  const response = await fetch(visionEndpoint(config), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model || defaultModel(config.provider),
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } }
          ]
        }
      ]
    })
  })

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(`Vision request failed (${response.status}): ${detail.slice(0, 240)}`)
  }

  return response.json()
}

export async function analyzeDrawersFromPhoto(
  config: VisionConfig,
  imageBase64: string,
  mimeType: string
): Promise<DrawerAnalysis> {
  const payload = await visionChat(config, buildDrawerPrompt(), imageBase64, mimeType)
  const parsed = parseDrawerAnalysis(extractMessageText(payload))
  if (!parsed) throw new Error('Could not read a drawer count from the vision response.')
  return parsed
}

export async function analyzeItemsFromPhoto(
  config: VisionConfig,
  imageBase64: string,
  mimeType: string
): Promise<IdentifiedItem[]> {
  const payload = await visionChat(config, buildItemPrompt(), imageBase64, mimeType)
  const items = parseVisionHttpResponse(payload)
  if (items.length === 0) throw new Error('Could not identify any items from the vision response.')
  return items
}
