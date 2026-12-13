import { lazy } from 'react'
import { MapPin, Heart, Compass } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const PlacesPage = lazy(() => import('./pages.jsx').then((m) => ({ default: m.PlacesPage })))
const WishlistPage = lazy(() => import('./pages.jsx').then((m) => ({ default: m.WishlistPage })))
const NearbyPage = lazy(() => import('./pages.jsx').then((m) => ({ default: m.NearbyPage })))
const PlaceDetailPage = lazy(() => import('./pages.jsx').then((m) => ({ default: m.PlaceDetailPage })))
const PlacesWidget = lazy(() => import('./pages.jsx').then((m) => ({ default: m.PlacesWidget })))
import { seedPlaces } from './store.js'

export default defineModule({
  id: 'places',
  title: 'أماكني',
  icon: MapPin,
  color: '#7a1f2b',
  description: 'خريطة الأماكن التي زرتها والتي تريد زيارتها، بالنجوم والصور، و«اختر لي مكان الآن».',
  storage: 'places',
  navPlacement: 'bottom',
  navItems: [
    { path: '/places', label: 'أماكني', icon: MapPin, order: 2 },
    { path: '/wishlist', label: 'أريد زيارته', icon: Heart, order: 3 },
    { path: '/nearby', label: 'حولي', icon: Compass, order: 4 },
  ],
  routes: [
    { path: 'places', component: PlacesPage },
    { path: 'places/:id', component: PlaceDetailPage },
    { path: 'wishlist', component: WishlistPage },
    { path: 'nearby', component: NearbyPage },
  ],
  homeWidget: PlacesWidget,
  quickAdd: [
    { label: 'مكان زرته', icon: MapPin, to: '/places?new=1' },
    { label: 'أريد زيارته', icon: Heart, to: '/wishlist?new=1', color: '#f2711c' },
  ],
  seed: seedPlaces,
  order: 20,
})
