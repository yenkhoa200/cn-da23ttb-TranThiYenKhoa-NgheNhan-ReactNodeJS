import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { ROUTES } from "./path.js";

const HomePage = lazy(() => import("../pages/public/HomePage.jsx"));
const TouristHomePage = lazy(() => import("../pages/tourist/TouristHome.jsx"));
const LoginPage = lazy(() => import("../pages/auth/Login.jsx"));
const RegisterPage = lazy(() => import("../pages/auth/Register.jsx"));
const ArtisanRegisterPage = lazy(() => import("../pages/artisan/ArtisanRegister.jsx"));
const ArtisanDashboardPage = lazy(() => import("../pages/artisan/ArtisanDashboard.jsx"));
const ArtisanCraftsPage = lazy(() => import("../pages/artisan/ArtisanCrafts.jsx"));
const ArtisanVillagesPage = lazy(() => import("../pages/artisan/ArtisanVillages.jsx"));
const ArtisanLayout = lazy(() => import("../components/layout/ArtisanLayout.jsx"));
const ArtisanProfilePage = lazy(() => import("../pages/artisan/ArtisanProfile.jsx"));
const ArtisanAddProductPage = lazy(() => import("../pages/artisan/ArtisanAddProduct.jsx"));
const ArtisanStoryPage = lazy(() => import("../pages/artisan/ArtisanStory.jsx"));
const ExperienceManagerPage = lazy(() => import("../pages/artisan/ExperienceManagerPage.jsx"));
const ExperienceCreatePage = lazy(() => import("../pages/artisan/ExperienceCreatePage.jsx"));
const ArtisanRegistrationsPage = lazy(() => import("../pages/artisan/ArtisanRegistrationsPage.jsx"));
const ArtisanMediaLibraryPage = lazy(() => import("../pages/artisan/ArtisanMediaLibraryPage.jsx"));
const ArtisanReviewsPage = lazy(() => import("../pages/artisan/ArtisanReviewsPage.jsx"));
const AdminDashboardPage = lazy(() => import("../pages/admin/AdminDashboard.jsx"));
const AdminOverviewPage = lazy(() => import("../pages/admin/AdminOverviewPage.jsx"));
const AdminAccountsPage = lazy(() => import("../pages/admin/AdminAccountsPage.jsx"));
const AdminArtisansPage = lazy(() => import("../pages/admin/AdminArtisansPage.jsx"));
const AdminCraftsPage = lazy(() => import("../pages/admin/AdminCraftsPage.jsx"));
const AdminVillagesPage = lazy(() => import("../pages/admin/AdminVillagesPage.jsx"));
const AdminCraftRequestsPage = lazy(() => import("../pages/admin/AdminCraftRequestsPage.jsx"));
const AdminProductsPage = lazy(() => import("../pages/admin/AdminProductsPage.jsx"));
const AdminStoriesPage = lazy(() => import("../pages/admin/AdminStoriesPage.jsx"));
const AdminExperiencesPage = lazy(() => import("../pages/admin/AdminExperiencesPage.jsx"));
const AdminMediaPage = lazy(() => import("../pages/admin/AdminMediaPage.jsx"));
const AdminReviewsPage = lazy(() => import("../pages/admin/AdminReviewsPage.jsx"));
const AdminReportsPage = lazy(() => import("../pages/admin/AdminReportsPage.jsx"));

function RequireAdmin({ children }) {
  let user = null;
  try {
    user = JSON.parse(window.localStorage.getItem("auth-user") || "null");
  } catch {
    window.localStorage.removeItem("auth-user");
    window.localStorage.removeItem("auth-token");
  }

  const isAdmin = window.localStorage.getItem("auth-token")
    && typeof user?.role === "string"
    && user.role.toUpperCase() === "QUAN_TRI";

  return isAdmin
    ? children
    : <Navigate to={ROUTES.ADMIN_LOGIN} replace />;
}

function RequireArtisan({ children }) {
  let user = null;
  try {
    user = JSON.parse(window.localStorage.getItem("auth-user") || "null");
  } catch {
    window.localStorage.removeItem("auth-user");
    window.localStorage.removeItem("auth-token");
  }

  const isArtisan = window.localStorage.getItem("auth-token")
    && typeof user?.role === "string"
    && ["NGHE_NHAN", "ARTISANS"].includes(user.role.toUpperCase());

  return isArtisan
    ? children
    : (
      <Navigate
        to={ROUTES.ARTISAN_LOGIN}
        replace
        state={{ notice: { type: "info", message: "Vui lòng đăng nhập bằng tài khoản nghệ nhân để tiếp tục." } }}
      />
    );
}

function AppRoutes() {
  return (
    <Suspense fallback={<div className="app-route-loading" role="status">Đang tải trang...</div>}>
      <Routes>
        {/* Các route dùng component đang có trong src/pages thay vì file không tồn tại. */}
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={`${ROUTES.TOURIST}/*`} element={<TouristHomePage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.ARTISAN_LOGIN} element={<LoginPage initialAccountType="artisan" />} />
        <Route path={ROUTES.ADMIN_LOGIN} element={<LoginPage initialAccountType="admin" />} />
        <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
        <Route path={ROUTES.ARTISAN_REGISTER} element={<ArtisanRegisterPage />} />
        {/* Các trang nghệ nhân dùng chung layout điều hướng và header. */}
        <Route element={<RequireArtisan><ArtisanLayout /></RequireArtisan>}>
          <Route path={ROUTES.ARTISAN_DASHBOARD} element={<ArtisanDashboardPage />} />
          <Route path={ROUTES.ARTISAN_CRAFTS} element={<ArtisanCraftsPage />} />
          <Route path={ROUTES.ARTISAN_VILLAGES} element={<ArtisanVillagesPage />} />
          <Route path={ROUTES.ARTISAN_PROFILE} element={<ArtisanProfilePage />} />
          <Route path={ROUTES.ARTISAN_ADD_PRODUCT} element={<ArtisanAddProductPage />} />
          <Route path={ROUTES.ARTISAN_STORY} element={<ArtisanStoryPage />} />
          <Route path={ROUTES.ARTISAN_EXPERIENCES} element={<ExperienceManagerPage />} />
          <Route path={ROUTES.ARTISAN_EXPERIENCE_CREATE} element={<ExperienceCreatePage />} />
          <Route path={ROUTES.ARTISAN_REGISTRATIONS} element={<ArtisanRegistrationsPage />} />
          <Route path={ROUTES.ARTISAN_MEDIA} element={<ArtisanMediaLibraryPage />} />
          <Route path={ROUTES.ARTISAN_REVIEWS} element={<ArtisanReviewsPage />} />
          <Route path="/artisan/dashboard" element={<Navigate to={ROUTES.ARTISAN_DASHBOARD} replace />} />
        </Route>
        <Route path="/admin-dashboard" element={<Navigate to={ROUTES.ADMIN_DASHBOARD} replace />} />
        {/* Shell dùng chung, mỗi chức năng quản trị có route và component riêng. */}
        <Route path="/admin" element={<RequireAdmin><AdminDashboardPage /></RequireAdmin>}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="accounts" element={<AdminAccountsPage />} />
          <Route path="artisans" element={<AdminArtisansPage />} />
          <Route path="crafts" element={<AdminCraftsPage />} />
          <Route path="villages" element={<AdminVillagesPage />} />
          <Route path="craft-requests" element={<AdminCraftRequestsPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="stories" element={<AdminStoriesPage />} />
          <Route path="experiences" element={<AdminExperiencesPage />} />
          <Route path="media" element={<AdminMediaPage />} />
          <Route path="reviews" element={<AdminReviewsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="*" element={<Navigate to={ROUTES.ADMIN_DASHBOARD} replace />} />
        </Route>
        {/* Những đường dẫn chưa được khai báo sẽ quay về trang chủ. */}
        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </Suspense>
  );
}

export default AppRoutes;