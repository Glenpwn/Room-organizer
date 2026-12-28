import type { UsageFrequency } from './types'

export interface QuickPickItem {
  name: string
  identification: string
  category: string
  usage: UsageFrequency
}

export const QUICK_PICKS: QuickPickItem[] = [
  {
    name: 'SATA III Data Cable',
    identification: 'Connects 2.5" SSDs or HDDs to a motherboard SATA port.',
    category: 'Data/USB/SATA Cords',
    usage: 'occasional'
  },
  {
    name: 'DisplayPort Cable',
    identification: 'Carries video from a graphics card to a monitor DisplayPort input.',
    category: 'Power & Display Cables',
    usage: 'occasional'
  },
  {
    name: 'HDMI Cable',
    identification: 'Carries video and audio to a TV or HDMI monitor.',
    category: 'Power & Display Cables',
    usage: 'occasional'
  },
  {
    name: 'USB-C Cable',
    identification: 'Charges devices or moves data through a USB-C port.',
    category: 'Data/USB/SATA Cords',
    usage: 'grab-and-go'
  },
  {
    name: 'USB-A Cable',
    identification: 'Standard USB cable for keyboards, drives, and older ports.',
    category: 'Data/USB/SATA Cords',
    usage: 'occasional'
  },
  {
    name: 'IEC Power Cord',
    identification: 'Mains power cable for a desktop PSU or monitor.',
    category: 'Power & Display Cables',
    usage: 'occasional'
  },
  {
    name: 'DisplayPort-to-HDMI Adapter',
    identification: 'Converts a DisplayPort output so it can plug into an HDMI display.',
    category: 'Adapters & Dongles',
    usage: 'grab-and-go'
  },
  {
    name: 'USB-C Dongle',
    identification: 'Adds ports such as HDMI, USB-A, or Ethernet to a USB-C laptop.',
    category: 'Adapters & Dongles',
    usage: 'grab-and-go'
  },
  {
    name: 'M.2 NVMe Standoff & Screw',
    identification: 'Tiny motherboard hardware that holds an M.2 SSD in place.',
    category: 'Fasteners & Standoffs',
    usage: 'daily-bench'
  },
  {
    name: 'Motherboard Screws',
    identification: 'Screws that mount a motherboard to case standoffs.',
    category: 'Fasteners & Standoffs',
    usage: 'daily-bench'
  },
  {
    name: 'Zip Ties',
    identification: 'Plastic ties used to bundle and route cables.',
    category: 'Wire Management & Ties',
    usage: 'daily-bench'
  },
  {
    name: 'Velcro Cable Straps',
    identification: 'Reusable straps for tidy cable bundles.',
    category: 'Wire Management & Ties',
    usage: 'daily-bench'
  },
  {
    name: 'Thermal Paste',
    identification: 'Compound applied between a CPU and cooler to transfer heat.',
    category: 'Thermal & Cleaning',
    usage: 'daily-bench'
  },
  {
    name: '2.5" SATA SSD',
    identification: 'Solid-state drive that uses a SATA data and power connection.',
    category: 'Storage & Drives',
    usage: 'occasional'
  },
  {
    name: 'Phillips Screwdriver',
    identification: 'Everyday driver for case, motherboard, and drive screws.',
    category: 'Repair & Diagnostic Tools',
    usage: 'daily-bench'
  }
]
