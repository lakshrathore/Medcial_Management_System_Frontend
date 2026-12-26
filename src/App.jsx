import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';

// Admin Pages
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import OrdersPage from './pages/admin/OrdersPage';
import OrderDetailPage from './pages/admin/OrderDetailPage';
import WorkersPage from './pages/admin/WorkersPage';
import DepartmentsPage from './pages/admin/DepartmentsPage';
import DoctorsPage from './pages/admin/DoctorsPage';
import DrugsPage from './pages/admin/DrugsPage';
import SampleStockPage from './pages/admin/SampleStockPage';
import StockistsPage from './pages/admin/StockistsPage';
import ImportDataPage from './pages/admin/import/ImportDataPage';
import AreasPage from './pages/admin/AreasPage';
import VisitPlansPage from './pages/admin/VisitPlansPage';
import FieldTrackingPage from './pages/admin/FieldTrackingPage';
import ProductionTasksPage from './pages/admin/ProductionTasksPage';
import ReportsPage from './pages/admin/ReportsPage';
import SettingsPage from './pages/admin/SettingsPage';

// Production Worker Pages
import WorkerLayout from './pages/worker/WorkerLayout';
import WorkerDashboard from './pages/worker/WorkerDashboard';
import WorkerTasksPage from './pages/worker/WorkerTasksPage';

// Field Worker Pages
import FieldLayout from './pages/field/FieldLayout';
import FieldDashboard from './pages/field/FieldDashboard';
import FieldSessionPage from './pages/field/FieldSessionPage';
import FieldVisitsPage from './pages/field/FieldVisitsPage';
import FieldCustomersPage from './pages/field/FieldCustomersPage';
import FieldFollowUpsPage from './pages/field/FieldFollowUpsPage';
import FieldLeavePage from './pages/field/FieldLeavePage';
import FieldTeamPage from './pages/field/FieldTeamPage';
import FieldOrdersPage from './pages/field/FieldOrdersPage';
import FieldCatalogPage from './pages/field/FieldCatalogPage';
import FieldExpensesPage from './pages/field/FieldExpensesPage';
import FieldCollectionsPage from './pages/field/FieldCollectionsPage';
import FieldStockPage from './pages/field/FieldStockPage';
import FieldMorePage from './pages/field/FieldMorePage';
import AttendancePage from './pages/admin/AttendancePage';
import FollowUpsPage from './pages/admin/FollowUpsPage';
import SalesOrdersPage from './pages/admin/SalesOrdersPage';
import TargetsPage from './pages/admin/TargetsPage';
import SalesPage from './pages/admin/SalesPage';
import CollectionsPage from './pages/admin/CollectionsPage';
import ExpensesPage from './pages/admin/ExpensesPage';
import SecurityPage from './pages/admin/SecurityPage';

// Login
import LoginPage from './pages/LoginPage';

// Public website
import SiteLayout from './site/SiteLayout';
import PageView, { ProductDetail } from './site/PageView';
import { CartPage, CheckoutPage, OrderPage, TrackOrderPage } from './site/shop';
import { DownloadAppPage, isInApp, APP_PAGE } from './site/appDownload';

// Website CMS (admin)
import WebsiteDashboard from './pages/admin/website/WebsiteDashboard';
import BannersPage from './pages/admin/website/BannersPage';
import WebPagesPage from './pages/admin/website/WebPagesPage';
import PageEditorPage from './pages/admin/website/PageEditorPage';
import WebProductsPage from './pages/admin/website/WebProductsPage';
import WebGalleryPage from './pages/admin/website/WebGalleryPage';
import WebPostsPage from './pages/admin/website/WebPostsPage';
import { TestimonialsPage, PartnersPage, CertificatesPage } from './pages/admin/website/SimpleContentPages';
import NavigationPage from './pages/admin/website/NavigationPage';
import SiteSettingsPage from './pages/admin/website/SiteSettingsPage';
import EnquiriesPage from './pages/admin/website/EnquiriesPage';
import ShopOrdersPage from './pages/admin/website/ShopOrdersPage';
import { DeliveryOptionsPage, CouponsPage } from './pages/admin/website/ShopSetupPages';

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) {
    if (user.role === 'admin') return <Navigate to="/admin" />;
    if (user.role === 'worker') return <Navigate to="/worker" />;
    if (user.role === 'field_worker' || user.role === 'manager') return <Navigate to="/field" />;
  }
  return children;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={
        !user ? <LoginPage /> : (
          user.role === 'admin' ? <Navigate to="/admin" /> :
          user.role === 'worker' ? <Navigate to="/worker" /> :
          <Navigate to="/field" />
        )
      } />

      {/* ADMIN ROUTES */}
      <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="production-tasks" element={<ProductionTasksPage />} />
        <Route path="workers" element={<WorkersPage />} />
        <Route path="departments" element={<DepartmentsPage />} />
        <Route path="doctors" element={<DoctorsPage />} />
        <Route path="areas" element={<AreasPage />} />
        <Route path="drugs" element={<DrugsPage />} />
        <Route path="sample-stock" element={<SampleStockPage />} />
        <Route path="stockists" element={<StockistsPage />} />
        <Route path="import" element={<ImportDataPage />} />
        <Route path="visit-plans" element={<VisitPlansPage />} />
        <Route path="field-tracking" element={<FieldTrackingPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="follow-ups" element={<FollowUpsPage />} />
        <Route path="sales-orders" element={<SalesOrdersPage />} />
        <Route path="targets" element={<TargetsPage />} />
        <Route path="sales" element={<SalesPage />} />
        <Route path="collections" element={<CollectionsPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="website" element={<WebsiteDashboard />} />
        <Route path="website/banners" element={<BannersPage />} />
        <Route path="website/pages" element={<WebPagesPage />} />
        <Route path="website/pages/:id" element={<PageEditorPage />} />
        <Route path="website/products" element={<WebProductsPage />} />
        <Route path="website/gallery" element={<WebGalleryPage />} />
        <Route path="website/posts" element={<WebPostsPage />} />
        <Route path="website/testimonials" element={<TestimonialsPage />} />
        <Route path="website/partners" element={<PartnersPage />} />
        <Route path="website/certificates" element={<CertificatesPage />} />
        <Route path="website/navigation" element={<NavigationPage />} />
        <Route path="website/settings" element={<SiteSettingsPage key="site" />} />
        <Route path="website/enquiries" element={<EnquiriesPage />} />
        <Route path="website/shop-orders" element={<ShopOrdersPage />} />
        <Route path="website/delivery" element={<DeliveryOptionsPage />} />
        <Route path="website/coupons" element={<CouponsPage />} />
        <Route path="website/shop-settings" element={<SiteSettingsPage only="shop" key="shop" />} />
      </Route>

      {/* PRODUCTION WORKER ROUTES */}
      <Route path="/worker" element={<ProtectedRoute roles={['worker']}><WorkerLayout /></ProtectedRoute>}>
        <Route index element={<WorkerDashboard />} />
        <Route path="tasks" element={<WorkerTasksPage />} />
      </Route>

      {/* FIELD WORKER ROUTES */}
      <Route path="/field" element={<ProtectedRoute roles={['field_worker', 'manager']}><FieldLayout /></ProtectedRoute>}>
        <Route index element={<FieldDashboard />} />
        <Route path="session" element={<FieldSessionPage />} />
        <Route path="visits" element={<FieldVisitsPage />} />
        <Route path="customers" element={<FieldCustomersPage />} />
        <Route path="follow-ups" element={<FieldFollowUpsPage />} />
        <Route path="leave" element={<FieldLeavePage />} />
        <Route path="orders" element={<FieldOrdersPage />} />
        <Route path="catalogue" element={<FieldCatalogPage />} />
        <Route path="expenses" element={<FieldExpensesPage />} />
        <Route path="collections" element={<FieldCollectionsPage />} />
        <Route path="stock" element={<FieldStockPage />} />
        <Route path="more" element={<FieldMorePage />} />
        <Route path="team" element={<ProtectedRoute roles={['manager']}><FieldTeamPage /></ProtectedRoute>} />
      </Route>

      {/* PUBLIC WEBSITE (fully CMS driven). The Android staff app never shows it: it opens the staff login. */}
      <Route path="/" element={isInApp() ? <Navigate to="/login" replace /> : <SiteLayout />}>
        <Route index element={<PageView slug="home" />} />
        <Route path="products/:slug" element={<ProductDetail />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="order/:orderNo" element={<OrderPage />} />
        <Route path="track-order" element={<TrackOrderPage />} />
        <Route path={APP_PAGE.slice(1)} element={<DownloadAppPage />} />
        <Route path=":slug" element={<PageView />} />
        <Route path="*" element={<PageView slug="__not-found__" />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{
          duration: 3000,
          style: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155' }
        }} />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
