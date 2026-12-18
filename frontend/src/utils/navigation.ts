import {
  Compass,
  Film,
  Home,
  Image as ImageIcon,
  MessageCircle,
  PhoneCall,
  PlaySquare,
  Tv,
  User,
  type LucideIcon,
} from 'lucide-react';
import type { NavSectionId } from '@/types';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  shortLabel: string;
  path: string;
  icon: LucideIcon;
  group: 'discover' | 'together' | 'account';
  description: string;
  badge?: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'home',
    label: 'Home',
    shortLabel: 'Home',
    path: '/',
    icon: Home,
    group: 'discover',
    description: 'Personalized hub & activity',
  },
  {
    id: 'explore',
    label: 'Explore Websites',
    shortLabel: 'Explore',
    path: '/explore',
    icon: Compass,
    group: 'discover',
    description: 'Discover & launch websites',
  },
  {
    id: 'movies',
    label: 'Movies',
    shortLabel: 'Movies',
    path: '/movies',
    icon: Film,
    group: 'discover',
    description: 'Curated & licensed cinema',
  },
  {
    id: 'videos',
    label: 'Videos',
    shortLabel: 'Videos',
    path: '/videos',
    icon: PlaySquare,
    group: 'discover',
    description: 'Clips, creators & playlists',
  },
  {
    id: 'images',
    label: 'Images',
    shortLabel: 'Images',
    path: '/images',
    icon: ImageIcon,
    group: 'discover',
    description: 'Galleries & collections',
  },
  {
    id: 'watch',
    label: 'Watch Together',
    shortLabel: 'Watch',
    path: '/watch',
    icon: Tv,
    group: 'together',
    description: 'Synced rooms + call + chat',
    badge: 'Live',
  },
  {
    id: 'chats',
    label: 'Chats',
    shortLabel: 'Chats',
    path: '/chats',
    icon: MessageCircle,
    group: 'together',
    description: 'E2EE messages & media',
  },
  {
    id: 'calls',
    label: 'Calls',
    shortLabel: 'Calls',
    path: '/calls',
    icon: PhoneCall,
    group: 'together',
    description: '1:1 & group WebRTC calls',
  },
  {
    id: 'profile',
    label: 'Profile',
    shortLabel: 'Profile',
    path: '/profile',
    icon: User,
    group: 'account',
    description: 'Friends, watchlists & privacy',
  },
];

export const MOBILE_PRIMARY_IDS: NavSectionId[] = ['home', 'explore', 'watch', 'chats'];
export const MOBILE_MORE_IDS: NavSectionId[] = ['movies', 'videos', 'images', 'calls', 'profile'];
