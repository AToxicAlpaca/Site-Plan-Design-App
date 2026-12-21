import {
  Anchor,
  ArrowUpFromDot,
  BrickWall,
  BriefcaseMedical,
  Cable,
  Caravan,
  Cylinder,
  Droplet,
  Droplets,
  Ellipsis,
  Eye,
  FireExtinguisher,
  Flag,
  Flame,
  Fuel,
  Gauge,
  HardHat,
  Layers,
  Mountain,
  Package,
  Pickaxe,
  Plug,
  PlugZap,
  RadioTower,
  Rocket,
  Route,
  Shield,
  Shovel,
  Shrub,
  Sparkles,
  Spline,
  SquareDashed,
  SquareParking,
  Tent,
  TowerControl,
  Users,
  Warehouse,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ElementTypeId } from '../domain/types';
import { C } from '../styles/palette';

export const ICONS: Record<ElementTypeId, LucideIcon> = {
  'launch-tower': Rocket,
  'lc-launch-pad': ArrowUpFromDot,
  'test-stand': Flame,
  'launch-trailer': Caravan,
  'blast-deflector': Shield,
  'anchor-point': Anchor,
  'guy-wire': Spline,
  'gse-panel': Gauge,
  'fill-line': Droplets,
  'control-cable': Cable,
  'power-cable': Zap,
  generator: PlugZap,
  'antenna-tower': RadioTower,
  'oxidizer-cylinder': Cylinder,
  'pressurant-cylinder': Wind,
  'fuel-storage': Fuel,
  'pyro-storage': Sparkles,
  'marshalling-area': Warehouse,
  'fire-extinguisher': FireExtinguisher,
  'first-aid-kit': BriefcaseMedical,
  'fire-blanket': Layers,
  'water-supply': Droplet,
  shovel: Shovel,
  eyewash: Eye,
  'ppe-station': HardHat,
  berm: Mountain,
  ditch: Waves,
  trench: Pickaxe,
  wall: BrickWall,
  'buried-cable': Plug,
  'launch-control-point': TowerControl,
  'personnel-area': Users,
  'work-tent': Tent,
  'range-safety-post': Flag,
  'vehicle-route': Route,
  'vehicle-parking': SquareParking,
  'vegetation-clear-zone': Shrub,
  'other-item': Package,
  'other-line': Ellipsis,
  'other-area': SquareDashed,
};

export function ElementIcon({ type, size = 18 }: { type: ElementTypeId; size?: number }) {
  const I = ICONS[type];
  return <I size={size} strokeWidth={2} aria-hidden="true" focusable="false" />;
}

const cache = new Map<string, string>();

/** SVG markup for map markers and image export. */
export function iconSvg(type: ElementTypeId, color: string = C.neutral0, size = 16): string {
  const key = `${type}|${color}|${size}`;
  let svg = cache.get(key);
  if (!svg) {
    const I = ICONS[type];
    svg = renderToStaticMarkup(<I size={size} strokeWidth={2.25} color={color} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" />);
    cache.set(key, svg);
  }
  return svg;
}
