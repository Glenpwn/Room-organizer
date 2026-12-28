import { defaultBaseUrl, defaultModel, isVisionConfigured } from '@shared/ai'
import type { AppSettings, VisionConfig } from '@shared/types'

export function visionConfigFromSettings(settings: AppSettings): VisionConfig {
  return {
    provider: settings.aiProvider,
    apiKey: settings.aiApiKey,
    baseUrl: settings.aiBaseUrl || defaultBaseUrl(settings.aiProvider),
    model: settings.aiModel || defaultModel(settings.aiProvider)
  }
}

export function visionReady(settings: AppSettings): boolean {
  return isVisionConfigured(visionConfigFromSettings(settings))
}
