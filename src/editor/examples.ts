import type { NavigationMap, NavigationNode } from '@/engine'
import {
  perfectCampus,
  loopCampus,
  blockedExhibition,
  stepFreeFailure,
} from '@/engine/fixtures/sampleMaps'

export const examples = {
  campus: 'University Campus',
  loop: 'Infinite Loop',
  exhibition: 'Blocked Exhibition',
  access: 'Accessibility Challenge',
}
export type Demo = keyof typeof examples
export const demos = Object.keys(examples) as Demo[]
export type Project = { name: string; map: NavigationMap; demo?: Demo }
export type Kind = NavigationNode['kind']
export const kinds = [
  'entrance',
  'junction',
  'destination',
  'waypoint',
  'stairs',
  'elevator',
] as const

export function blank(): Project {
  return {
    name: 'Untitled map',
    map: {
      schemaVersion: 1,
      mapId: crypto.randomUUID(),
      revision: 0,
      activeDestination: '',
      requiredProfiles: ['standard', 'stepFree'],
      nodes: [],
      corridors: [],
      signs: [],
    },
  }
}

function layout(map: NavigationMap, positions: Record<string, [number, number]>): NavigationMap {
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      const [x, y] = positions[n.id]!
      return { ...n, x, y }
    }),
  }
}

function campus(): NavigationMap {
  const base = perfectCampus()
  const nodes: NavigationNode[] = [
    ...base.nodes.map((n) => (n.id === 'canteen' ? { ...n, kind: 'junction' as const } : n)),
    ...['West Junction', 'Academic Block', 'Central Quad', 'Student Hub', 'East Junction'].map(
      (label, i) => ({
        id: ['west', 'academic', 'quad', 'hub', 'east'][i]!,
        label,
        kind: i === 2 ? ('waypoint' as const) : ('junction' as const),
        x: 0,
        y: 0,
      }),
    ),
  ]
  const links: [string, string, string, number][] = [
    ['gate', 'entrance', 'west', 12],
    ['books', 'west', 'library', 18],
    ['north', 'library', 'academic', 28],
    ['hall', 'academic', 'east', 16],
    ['finish', 'east', 'auditorium', 10],
    ['green', 'west', 'quad', 32],
    ['path', 'quad', 'east', 36],
    ['cafe', 'west', 'canteen', 24],
    ['south', 'canteen', 'hub', 36],
    ['walk', 'hub', 'east', 22],
  ]
  return layout(
    {
      ...base,
      nodes,
      corridors: links.map(([id, a, b, lengthM]) => ({
        id,
        a,
        b,
        lengthM,
        blocked: false,
        direction: 'both',
        stepFree: true,
      })),
      signs: ['gate', 'cafe', 'south', 'walk', 'finish'].map((corridorId, i) => ({
        id: 's' + (i + 1),
        at: links.find((l) => l[0] === corridorId)![1],
        corridorId,
        forDestination: 'auditorium',
      })),
    },
    {
      entrance: [0, 0],
      west: [148, 0],
      library: [270, -164],
      academic: [510, -164],
      quad: [390, 0],
      canteen: [270, 164],
      hub: [510, 164],
      east: [632, 0],
      auditorium: [780, 0],
    },
  )
}

export function example(demo: Demo): Project {
  const name = examples[demo]
  switch (demo) {
    case 'campus':
      return { name, demo, map: campus() }
    case 'loop':
      return {
        name,
        demo,
        map: layout(loopCampus(), {
          entrance: [0, 0],
          library: [198, 0],
          canteen: [410, -148],
          auditorium: [630, 0],
        }),
      }
    case 'exhibition':
      return {
        name,
        demo,
        map: layout(blockedExhibition(), {
          E1: [0, 0],
          A: [170, 0],
          B: [460, 0],
          E2: [630, 0],
          D: [315, -135],
        }),
      }
    case 'access': {
      const map = layout(stepFreeFailure(), {
        entrance: [0, 0],
        library: [180, 0],
        stairs: [414, -145],
        lift: [414, 145],
        auditorium: [650, 0],
      })
      return {
        name,
        demo,
        map: {
          ...map,
          nodes: map.nodes.map((n) => (n.id === 'lift' ? { ...n, label: 'Elevator' } : n)),
        },
      }
    }
  }
}
