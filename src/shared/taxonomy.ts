import { normalizeText, tokenize } from './ids'
import type { UsageFrequency } from './types'

export interface CategoryDef {
  name: string
  keywords: string[]
  defaultUsage: UsageFrequency
  tags: string[]
}

export const CATEGORIES: CategoryDef[] = [
  {
    name: 'Power & Display Cables',
    keywords: [
      'power cable',
      'power cord',
      'iec',
      'kettle lead',
      'hdmi',
      'displayport',
      'display port',
      'dp cable',
      'vga',
      'dvi',
      'monitor cable',
      'display cable'
    ],
    defaultUsage: 'occasional',
    tags: ['cables', 'cords', 'display', 'power']
  },
  {
    name: 'Data/USB/SATA Cords',
    keywords: [
      'sata',
      'usb',
      'usb-c',
      'usb c',
      'usb-a',
      'micro usb',
      'lightning',
      'ethernet',
      'cat5',
      'cat6',
      'rj45',
      'data cable',
      'cord',
      'cable',
      'thunderbolt'
    ],
    defaultUsage: 'occasional',
    tags: ['cables', 'cords', 'data', 'usb']
  },
  {
    name: 'Wire Management & Ties',
    keywords: [
      'zip tie',
      'zip ties',
      'cable tie',
      'velcro',
      'hook and loop',
      'cable sleeve',
      'cable wrap',
      'raceway',
      'clip',
      'clips',
      'wire management',
      'twist tie',
      'label',
      'labels'
    ],
    defaultUsage: 'daily-bench',
    tags: ['wire management', 'ties', 'bench']
  },
  {
    name: 'Fasteners & Standoffs',
    keywords: [
      'screw',
      'screws',
      'standoff',
      'standoffs',
      'm.2 screw',
      'm2 screw',
      'motherboard screw',
      'fan screw',
      'thumb screw',
      'nut',
      'nuts',
      'washer',
      'bolt',
      'fastener'
    ],
    defaultUsage: 'daily-bench',
    tags: ['fasteners', 'screws', 'tiny']
  },
  {
    name: 'Components & Boards',
    keywords: [
      'motherboard',
      'cpu',
      'gpu',
      'graphics card',
      'ram',
      'memory',
      'psu',
      'power supply',
      'fan',
      'cooler',
      'aio',
      'wifi card',
      'nic',
      'board',
      'component'
    ],
    defaultUsage: 'bulk-storage',
    tags: ['components', 'boards', 'parts']
  },
  {
    name: 'Storage & Drives',
    keywords: ['ssd', 'hdd', 'nvme', 'm.2', 'm2 drive', 'hard drive', 'drive', 'enclosure', 'caddy tray'],
    defaultUsage: 'occasional',
    tags: ['storage', 'drives']
  },
  {
    name: 'Adapters & Dongles',
    keywords: [
      'adapter',
      'dongle',
      'hub',
      'usb hub',
      'converter',
      'dock',
      'kvm',
      'splitter',
      'gender changer'
    ],
    defaultUsage: 'grab-and-go',
    tags: ['adapters', 'dongles', 'grab-and-go']
  },
  {
    name: 'Repair & Diagnostic Tools',
    keywords: [
      'screwdriver',
      'spudger',
      'tweezers',
      'multimeter',
      'tester',
      'psu tester',
      'post card',
      'anti-static',
      'esd',
      'wrist strap',
      'tool',
      'tools',
      'hex',
      'bit set',
      'flashlight',
      'headlamp'
    ],
    defaultUsage: 'daily-bench',
    tags: ['tools', 'repair', 'bench']
  },
  {
    name: 'Thermal & Cleaning',
    keywords: [
      'thermal paste',
      'thermal pad',
      'isopropyl',
      'ipa',
      'alcohol',
      'compressed air',
      'air duster',
      'wipe',
      'wipes',
      'cleaner',
      'cleaning',
      'brush',
      'microfiber'
    ],
    defaultUsage: 'daily-bench',
    tags: ['thermal', 'cleaning', 'bench']
  },
  {
    name: 'Spare Parts',
    keywords: ['spare', 'spares', 'replacement', 'bracket', 'io shield', 'bezel', 'riser', 'misc part'],
    defaultUsage: 'bulk-storage',
    tags: ['spare parts', 'parts']
  }
]

export const UNCATEGORIZED = 'Uncategorized'

export function categorizeItem(name: string): { category: string; keywords: string[]; usage: UsageFrequency } {
  const text = normalizeText(name)
  const tokens = tokenize(name)
  let best: CategoryDef | null = null
  let bestScore = 0

  for (const category of CATEGORIES) {
    let score = 0
    for (const keyword of category.keywords) {
      const needle = normalizeText(keyword)
      if (text.includes(needle)) {
        score += needle.includes(' ') ? 4 : 2
      } else if (tokens.includes(needle)) {
        score += 2
      }
    }
    if (category.name === 'Adapters & Dongles' && /\b(adapters?|dongles?|hubs?|docks?|converters?)\b/.test(text)) {
      score += 8
    }
    if (category.name === 'Storage & Drives' && /\b(ssd|hdd|nvme|drives?)\b/.test(text)) {
      score += 6
    }
    if (score > bestScore) {
      bestScore = score
      best = category
    }
  }

  if (!best || bestScore === 0) {
    return { category: UNCATEGORIZED, keywords: tokens, usage: 'occasional' }
  }

  return {
    category: best.name,
    keywords: Array.from(new Set([...tokens, ...best.tags])),
    usage: inferUsage(name, best.defaultUsage)
  }
}

export function inferUsage(name: string, fallback: UsageFrequency): UsageFrequency {
  const text = normalizeText(name)
  if (/\b(bulk|spare|spares|box of|bag of|100|200|500)\b/.test(text) && /tie|screw|zip/.test(text)) {
    return 'bulk-storage'
  }
  if (/\b(go bag|backpack|field|portable|dongle)\b/.test(text)) {
    return 'grab-and-go'
  }
  if (/\b(daily|bench|screwdriver|thermal paste|zip tie)\b/.test(text)) {
    return 'daily-bench'
  }
  return fallback
}

export function categoryTags(categoryName: string): string[] {
  return CATEGORIES.find((category) => category.name === categoryName)?.tags ?? []
}

export function isCordOrWire(category: string, name: string): boolean {
  const text = `${category} ${name}`.toLowerCase()
  return (
    category === 'Power & Display Cables' ||
    category === 'Data/USB/SATA Cords' ||
    category === 'Wire Management & Ties' ||
    /cable|cord|hdmi|sata|usb|zip tie|velcro/.test(text)
  )
}
