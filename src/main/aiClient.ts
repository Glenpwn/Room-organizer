import {
  buildDrawerPrompt,
  buildItemPrompt,
  buildRoomScanPrompt,
  defaultModel,
  extractMessageText,
  parseDrawerAnalysis,
  parseRoomScanHttpResponse,
  parseVisionHttpResponse,
  visionEndpoint,
  type DrawerAnalysis,
  type IdentifiedItem,
  type RoomScanItem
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

export async function analyzeRoomFromPhoto(
  config: VisionConfig,
  imageBase64: string,
  mimeType: string,
  storageSummary: string
): Promise<RoomScanItem[]> {
  const payload = await visionChat(config, buildRoomScanPrompt(storageSummary), imageBase64, mimeType)
  return parseRoomScanHttpResponse(payload)
}
