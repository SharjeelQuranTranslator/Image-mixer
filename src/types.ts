import * as fabric from 'fabric';

export type LayerType = 'image' | 'text' | 'shape';

export interface LayerState {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: string;
  filters: {
    brightness: number;
    contrast: number;
    saturation: number;
    blur: number;
  };
}

export interface ProjectState {
  layers: LayerState[];
  selectedLayerId: string | null;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  backgroundGradient?: string;
  backgroundImage?: string;
}

export const BLEND_MODES = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
];

export const COLLAGE_LAYOUTS = [
  { id: 'freeform', name: 'Freeform', icon: 'Move' },
  { id: 'grid-2', name: '2 Columns', icon: 'Columns2' },
  { id: 'grid-3', name: '3 Columns', icon: 'Columns3' },
  { id: 'quad', name: 'Quad', icon: 'LayoutGrid' },
];
