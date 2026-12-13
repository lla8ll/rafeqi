import { lazy } from 'react'
import { UserRound } from 'lucide-react'
import { defineModule } from '../../core/defineModule.js'
const AccountPage = lazy(() => import('./AccountPage.jsx'))

export default defineModule({
  id: 'account',
  title: 'حسابي',
  icon: UserRound,
  color: '#7a1f2b',
  description: 'تسجيل الدخول ومزامنة بياناتك بين أجهزتك (اختياري)',
  core: true,
  navPlacement: 'hidden',
  routes: [{ path: 'account/*', component: AccountPage }],
  order: 998,
})
