import {
  BookOpen,
  DoorOpen,
  Elevator,
  Flag,
  GraduationCap,
  MapPin,
  Move,
  StairsArrowUpRight,
  Trees,
  Users,
  Utensils,
} from 'lucide-react'
import type { NavigationNode } from '@/engine'
export const types = {
  entrance: { name: 'Entrance', icon: DoorOpen, color: '#2dd4bf' },
  junction: { name: 'Junction', icon: Move, color: '#22d3ee' },
  destination: { name: 'Destination', icon: Flag, color: '#34d399' },
  waypoint: { name: 'Waypoint', icon: MapPin, color: '#a5b4cd' },
  stairs: { name: 'Stairs', icon: StairsArrowUpRight, color: '#fb923c' },
  elevator: { name: 'Elevator', icon: Elevator, color: '#b493ff' },
}
const places = new Map([
  ['Library', BookOpen],
  ['Canteen', Utensils],
  ['Academic Block', GraduationCap],
  ['Student Hub', Users],
  ['Central Quad', Trees],
])
export const placeIcon = (n: NavigationNode) =>
  (n.kind === 'junction' || n.kind === 'waypoint' ? places.get(n.label) : undefined) ??
  types[n.kind].icon
