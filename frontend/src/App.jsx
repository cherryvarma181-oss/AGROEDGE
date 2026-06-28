import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const FarmerDashboard = lazy(() => import('./pages/FarmerDashboard'));
const ProtectedRoute = lazy(() => import('./components/layout/ProtectedRoute'));
const AdminProtectedRoute = lazy(() => import('./components/layout/AdminProtectedRoute'));
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const PendingKycPage = lazy(() => import('./components/admin/PendingFarmerKyc'));
const FarmerReviewPage = lazy(() => import('./components/admin/FarmerReview'));
const AuditLogsPage = lazy(() => import('./components/admin/AuditLogs'));
const RejectedProfilesPage = lazy(() => import('./components/admin/RejectedFarmerProfiles'));
const VerifiedFarmersPage = lazy(() => import('./components/admin/VerifiedFarmers'));
const VerifiedBuyersPage = lazy(() => import('./components/admin/VerifiedBuyers'));
const PendingBuyerKycPage = lazy(() => import('./components/admin/PendingBuyerKyc'));
const RejectedBuyerProfilesPage = lazy(() => import('./components/admin/RejectedBuyerProfiles'));
const BuyerReviewPage = lazy(() => import('./components/admin/BuyerReview'));

const PendingSellerKyc = lazy(() => import('./components/admin/PendingSellerKyc'));
const VerifiedSellers = lazy(() => import('./components/admin/VerifiedSellers'));
const RejectedSellerProfiles = lazy(() => import('./components/admin/RejectedSellerProfiles'));
const SellerReview = lazy(() => import('./components/admin/SellerReview'));

const PendingTransporterKyc = lazy(() => import('./components/admin/PendingTransporterKyc'));
const VerifiedTransporters = lazy(() => import('./components/admin/VerifiedTransporters'));
const RejectedTransporters = lazy(() => import('./components/admin/RejectedTransporters'));
const TransporterReview = lazy(() => import('./components/admin/TransporterReview'));

const RevenuePage = lazy(() => import('./components/admin/RevenueAnalytics'));
const AuctionManagementPage = lazy(() => import('./components/admin/AuctionManagement'));
const CertificationReview = lazy(() => import('./components/admin/CertificationReview'));
const SystemSettings = lazy(() => import('./components/dashboard/SystemSettings'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));

const BuyerDashboard = lazy(() => import('./pages/BuyerDashboard'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const TransporterDashboard = lazy(() => import('./pages/TransporterDashboard'));
const TransporterLiveCenter = lazy(() => import('./pages/TransporterLiveCenter'));
const TrackingCenter = lazy(() => import('./pages/TrackingCenter'));
const InvoicePage = lazy(() => import('./pages/InvoicePage'));
const CreditNotePage = lazy(() => import('./pages/CreditNotePage'));
const AdminOrderHistory = lazy(() => import('./components/admin/AdminOrderHistory'));
const AdminDisputesCenter = lazy(() => import('./components/admin/AdminDisputesCenter'));
const DisputeDetailModal = lazy(() => import('./components/admin/DisputeDetailModal'));
// SEO Programmatic Pages
const CropPage = lazy(() => import('./pages/seo/CropPage'));
const StatePage = lazy(() => import('./pages/seo/StatePage'));
const DistrictPage = lazy(() => import('./pages/seo/DistrictPage'));
const ProductCategoryPage = lazy(() => import('./pages/seo/ProductCategoryPage'));
const GenericSlugPage = lazy(() => import('./pages/seo/GenericSlugPage'));

const UserFullHistory = lazy(() => import('./components/admin/UserFullHistory'));
import './index.css';

function App() {
  return (
    <Router>
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]"><div className="w-12 h-12 border-4 border-[#84cc16]/20 border-t-[#84cc16] rounded-full animate-spin"></div></div>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/marketplace/:id" element={<ProductDetail />} />

        {/* Crop Centric Routes */}
        <Route path="/crop-prices" element={<ProductCategoryPage category="Crop Prices" />} />
        <Route path="/crop-prices/:crop" element={<CropPage type="price" />} />
        <Route path="/crop-prices/:crop/:state" element={<StatePage type="price" />} />
        <Route path="/crop-prices/:crop/:state/:district" element={<DistrictPage type="price" />} />
        <Route path="/crop/:crop" element={<CropPage type="general" />} />
        
        {/* Weather Centric Routes */}
        <Route path="/weather" element={<StatePage type="weather-home" />} />
        <Route path="/weather/:crop" element={<CropPage type="weather" />} />
        <Route path="/weather/:crop/:state" element={<StatePage type="weather" />} />
        <Route path="/weather/:crop/:state/:district" element={<DistrictPage type="weather" />} />
        
        {/* Agri-Inputs Routes */}
        <Route path="/fertilizers" element={<ProductCategoryPage category="Fertilizers" />} />
        <Route path="/fertilizers/:crop" element={<CropPage type="fertilizer" />} />
        <Route path="/pesticides" element={<ProductCategoryPage category="Pesticides" />} />
        <Route path="/pesticides/:crop" element={<CropPage type="pesticide" />} />
        <Route path="/fungicides" element={<ProductCategoryPage category="Fungicides" />} />
        <Route path="/fungicides/:crop" element={<CropPage type="fungicide" />} />
        <Route path="/herbicides" element={<ProductCategoryPage category="Herbicides" />} />
        <Route path="/herbicides/:crop" element={<CropPage type="herbicide" />} />
        <Route path="/crop-diseases/:crop" element={<CropPage type="disease" />} />
        
        {/* Commerce Routes */}
        <Route path="/buy-crops" element={<ProductCategoryPage category="Buy" />} />
        <Route path="/buy-crops/:crop" element={<CropPage type="buy" />} />
        <Route path="/sell-crops" element={<ProductCategoryPage category="Sell" />} />
        <Route path="/sell-crops/:crop" element={<CropPage type="sell" />} />
        <Route path="/crop-buyers/:crop" element={<CropPage type="buyers" />} />
        <Route path="/crop-sellers/:crop" element={<CropPage type="sellers" />} />

        {/* Location Centric Routes */}
        <Route path="/marketplace/state/:state" element={<StatePage type="marketplace" />} />
        <Route path="/marketplace/state/:state/:district" element={<DistrictPage type="marketplace" />} />
        
        <Route path="/transportation" element={<ProductCategoryPage category="Transportation" />} />
        <Route path="/transportation/:state" element={<StatePage type="transportation" />} />
        <Route path="/transportation/:state/:district" element={<DistrictPage type="transportation" />} />
        
        {/* Blog System Architecture */}
        <Route path="/blog" element={<ProductCategoryPage category="Agriculture Blog" />} />
        <Route path="/blog/:slug" element={<GenericSlugPage type="blog" />} />
        
        {/* Generic Slugs */}
        <Route path="/:slug" element={<GenericSlugPage />} />
        <Route path="/:state/:district" element={<DistrictPage type="general" />} />
        <Route
          path="/farmer-dashboard"
          element={
            <ProtectedRoute requiredRole="farmer">
              <FarmerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/seller-dashboard"
          element={
            <ProtectedRoute requiredRole="seller">
              <SellerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/buyer-dashboard"
          element={
            <ProtectedRoute requiredRole="buyer">
              <BuyerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/transporter-dashboard"
          element={
            <ProtectedRoute requiredRole="transporter">
              <TransporterDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/transporter/mission/:deliveryId"
          element={
            <ProtectedRoute requiredRole="transporter">
              <TransporterLiveCenter />
            </ProtectedRoute>
          }
        />
        <Route path="/tracking/:deliveryId" element={<TrackingCenter />} />
        <Route path="/invoice/:orderId" element={<InvoicePage />} />
        <Route path="/credit-note/:orderId" element={<CreditNotePage />} />

        {/* Admin Routes */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminLayout />
            </AdminProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="pending-kyc" element={<PendingKycPage />} />
          <Route path="farmers" element={<VerifiedFarmersPage />} />
          <Route path="rejected" element={<RejectedProfilesPage />} />
          <Route path="review/:id" element={<FarmerReviewPage />} />
          <Route path="pending-buyer-kyc" element={<PendingBuyerKycPage />} />
          <Route path="verified-buyers" element={<VerifiedBuyersPage />} />
          <Route path="rejected-buyers" element={<RejectedBuyerProfilesPage />} />
          <Route path="buyer-review/:id" element={<BuyerReviewPage />} />

          <Route path="pending-seller-kyc" element={<PendingSellerKyc />} />
          <Route path="verified-sellers" element={<VerifiedSellers />} />
          <Route path="rejected-sellers" element={<RejectedSellerProfiles />} />
          <Route path="seller-review/:id" element={<SellerReview />} />
          <Route path="revenue" element={<RevenuePage />} />
          <Route path="auctions" element={<AuctionManagementPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
          <Route path="certifications" element={<CertificationReview />} />
          <Route path="settings" element={<SystemSettings />} />

          <Route path="pending-transporter-kyc" element={<PendingTransporterKyc />} />
          <Route path="verified-transporters" element={<VerifiedTransporters />} />
          <Route path="rejected-transporters" element={<RejectedTransporters />} />
          <Route path="rejected-transporters" element={<RejectedTransporters />} />
          <Route path="transporter-review/:id" element={<TransporterReview />} />
          <Route path="orders" element={<AdminOrderHistory />} />
          <Route path="disputes" element={<AdminDisputesCenter />} />
          <Route path="disputes/:id" element={<DisputeDetailModal />} />
          <Route path="user-history/:id" element={<UserFullHistory />} />
          {/* Fallback for other admin routes can be added here */}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
