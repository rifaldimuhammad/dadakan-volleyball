import { lazy, Suspense, useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType, useParams } from 'react-router-dom'
import LandingPage from './pages-v2/LandingPage'
import Home from './pages-v2/HomeV2'
import SchedulePage from './pages-v2/SchedulePageV2'
import AdminLogin from './pages-v2/AdminLoginV2'
import AdminDashboard from './pages-v2/AdminDashboardV2'
import GalleryManager from './pages-v2/GalleryManagerV2'
import PaymentSettings from './pages-v2/PaymentSettingsV2'
import AdminAccounts from './pages-v2/AdminAccountsV2'
import RequireAdmin from './components/RequireAdmin'
import RecapPage from './pages-v2/RecapPage'
import MasukPage, { PemainPage, ProfilPage } from './pages-v2/AccountPages'
import { AccountProvider } from './lib/account'
import UpdatePrompt from './components-v2/UpdatePrompt'

// Dimuat terpisah: GSAP dan 3D-nya tidak ikut ke halaman lain.
const LandingPageV2 = lazy(() => import('./pages-v2/LandingPageV2'))

/** Redirect link lama /v2/jadwal/:id (dan /v1/*) -> path utama agar tidak putus. */
function RedirectWithId({ to }: { to: (id: string) => string }) {
  const { id } = useParams()
  return <Navigate to={to(id ?? '')} replace />
}

/** Halaman baru selalu mulai dari atas; tombol back tetap kembali ke posisi semula. */
function ScrollToTop() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  useLayoutEffect(() => { if (type !== 'POP') window.scrollTo(0, 0) }, [pathname, type])
  return null
}

export default function App() {
  return (
    <AccountProvider>
    <ScrollToTop />
    <UpdatePrompt />
    <Routes>
      {/* === Versi utama (final) === */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/jadwal" element={<Home />} />
      <Route path="/landing-page-v2" element={<Suspense fallback={null}><LandingPageV2 /></Suspense>} />
      <Route path="/landing-page" element={<Navigate to="/" replace />} />
      <Route path="/jadwal/:id" element={<SchedulePage />} />
      <Route path="/recap" element={<RecapPage />} />
      <Route path="/recap/:month" element={<RecapPage />} />
      <Route path="/masuk" element={<MasukPage />} />
      <Route path="/profil" element={<ProfilPage />} />
      <Route path="/pemain/:id" element={<PemainPage />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
      <Route path="/admin/galeri" element={<RequireAdmin><GalleryManager /></RequireAdmin>} />
      <Route path="/admin/akun" element={<RequireAdmin><AdminAccounts /></RequireAdmin>} />
      <Route path="/admin/pembayaran" element={<RequireAdmin><PaymentSettings /></RequireAdmin>} />
      <Route path="/admin/jadwal/:id" element={<RequireAdmin><SchedulePage admin /></RequireAdmin>} />

      {/* === Redirect link lama (/v2/* dan /v1/*) -> path utama === */}
      <Route path="/v2" element={<Navigate to="/jadwal" replace />} />
      <Route path="/v1" element={<Navigate to="/jadwal" replace />} />
      <Route path="/v2/jadwal/:id" element={<RedirectWithId to={(id) => `/jadwal/${id}`} />} />
      <Route path="/v1/jadwal/:id" element={<RedirectWithId to={(id) => `/jadwal/${id}`} />} />
      <Route path="/v2/admin/login" element={<Navigate to="/admin/login" replace />} />
      <Route path="/v1/admin/login" element={<Navigate to="/admin/login" replace />} />
      <Route path="/v2/admin" element={<Navigate to="/admin" replace />} />
      <Route path="/v1/admin" element={<Navigate to="/admin" replace />} />
      <Route path="/v2/admin/jadwal/:id" element={<RedirectWithId to={(id) => `/admin/jadwal/${id}`} />} />
      <Route path="/v1/admin/jadwal/:id" element={<RedirectWithId to={(id) => `/admin/jadwal/${id}`} />} />

      <Route path="*" element={<p className="p-8 text-center">Halaman tidak ditemukan.</p>} />
    </Routes>
    </AccountProvider>
  )
}
