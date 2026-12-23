export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'returned' | 'hidden';
export type HoldingOption = 'with_me' | 'submitted';

export type Category =
  | 'Electronics'
  | 'ID Card'
  | 'Keys'
  | 'Wallet'
  | 'Books'
  | 'Clothing'
  | 'Bag'
  | 'Other';

export type CampusLocation =
  | 'Main Library'
  | 'Canteen'
  | 'Academic Block'
  | 'Auditorium'
  | 'Parking Area'
  | 'Main Gate'
  | 'Hostel'
  | 'Sports Ground'
  | 'Other';

export interface ItemComment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface AdminItemComment extends ItemComment {
  studentId?: string;
}

export interface Item {
  id: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  name: string;
  email: string;
  phone: string;
  holding: HoldingOption | '';
  place: string;
  department: string;
  photo: string;
  status: ItemStatus;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: ItemComment[];
}

export interface AdminItem extends Omit<Item, 'comments'> {
  studentId: string;
  flags: number;
  comments: AdminItemComment[];
}

export interface CreateItemPayload {
  code: string;
  type: ItemType;
  title: string;
  category: Category;
  description: string;
  location: CampusLocation;
  date: string;
  name: string;
  email: string;
  phone: string;
  pin: string;
  image: string;
  holding?: HoldingOption;
  place?: string;
  department?: string;
}

export interface ApiResponse<T = Item[]> {
  ok: boolean;
  error?: string;
  items?: T;
  isAdmin?: boolean;
}

export interface MatchResult {
  item: Item;
  score: number;
  sharedWords: string[];
  sameLocation: boolean;
}

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  text: string;
}

export interface ReportDraft {
  type: ItemType;
  title: string;
  category: Category;
  location: CampusLocation;
  date: string;
  description: string;
  holding: HoldingOption;
  place: string;
  department: string;
  name: string;
  email: string;
  phone: string;
  pin: string;
  code: string;
  imageBase64: string;
  imagePreview: string;
  imageName: string;
}
