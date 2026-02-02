
export enum ElementType {
  TABLE = 'table',
  STAGE = 'stage',
  PRESIDIUM = 'presidium',
  DECOR = 'decor'
}

export enum TableShape {
  ROUND = 'round',
  SQUARE = 'square'
}

export type ViewType = 'dashboard' | 'tables' | 'budget' | 'tasks' | 'settings';

export interface TaskItem {
  id: string;
  title: string;
  dueDate?: string;
  notes?: string;
  address?: string;
  contactPhone?: string;
  price?: number;
  completed: boolean;
  createdAt: string;
}

export interface UserProfile {
  weddingDate: string;
  guestEstimate: number;
  partner1Name?: string;
  partner2Name?: string;
  godparentsNames?: string;
  phone?: string;
  address?: string;
  profileImage?: string;
  tasks?: TaskItem[];
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  shape?: TableShape;
  name?: string;
  icon?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  capacity?: number;
  guests?: (string | null)[];
}

export interface CanvasConfig {
  scale: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}
