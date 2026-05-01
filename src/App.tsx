import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { TenantProvider } from "@/contexts/TenantContext";
import RequireApproval from "@/components/RequireApproval";
import { useInactivityTimeout } from "@/hooks/useInactivityTimeout";
import OfflineBanner from "@/components/OfflineBanner";
import CursorTrail from "@/components/CursorTrail";

import Index from "./pages/Index";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import BarbershopPage from "./pages/BarbershopPage";
import SchedulePage from "./pages/SchedulePage";
import MyAppointmentsPage from "./pages/MyAppointmentsPage";
import MyProfilePage from "./pages/MyProfilePage";
import AdminLayout from "@/components/admin/AdminLayout";
import AdminDashboard from "./pages/AdminDashboard";
import AdminBarbersPage from "./pages/AdminBarbersPage";
import AdminServicesPage from "./pages/AdminServicesPage";
import AdminAppointmentsPage from "./pages/AdminAppointmentsPage";
import AdminAccountPage from "./pages/AdminAccountPage";
import AdminOwnerAccountPage from "./pages/AdminOwnerAccountPage";
import AdminNotificacoesPage from "./pages/AdminNotificacoesPage";
import AdminComandasPage from "./pages/AdminComandasPage";
import AdminClientsPage from "./pages/AdminClientsPage";
import AdminSettingsPage from "./pages/AdminSettingsPage";
import AdminProductsPage from "./pages/AdminProductsPage";
import AdminSchedulesPage from "./pages/AdminSchedulesPage";
import AdminBlockedTimesPage from "./pages/AdminBlockedTimesPage";
import AdminFinanceiroPage from "./pages/AdminFinanceiroPage";
import AdminGalleryPage from "./pages/AdminGalleryPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import AdminContasPagarPage from "./pages/AdminContasPagarPage";
import AdminContasReceberPage from "./pages/AdminContasReceberPage";
import AdminRecurringPage from "./pages/AdminRecurringPage";
import AdminLogsPage from "./pages/AdminLogsPage";
import AdminRelatorioGeralPage from "./pages/AdminRelatorioGeralPage";
import AdminRelatorioFinanceiroPage from "./pages/AdminRelatorioFinanceiroPage";
import AdminFaturasPage from "./pages/AdminFaturasPage";
import AdminAssinaturaPage from "./pages/AdminAssinaturaPage";
import AdminAniversariantesPage from "./pages/AdminAniversariantesPage";
import NotFound from "./pages/NotFound";
import TermosDeUsoPage from "./pages/TermosDeUsoPage";
import PoliticaPrivacidadePage from "./pages/PoliticaPrivacidadePage";
import FAQPublicPage from "./pages/FAQPublicPage";
import PlanBlockedPage from "./pages/PlanBlockedPage";
import PedidoStatusPage from "./pages/PedidoStatusPage";
import AdminPedidosPage from "./pages/AdminPedidosPage";
import ProductsPage from "./pages/ProductsPage";
import CheckoutPage from "./pages/CheckoutPage";
import MyPurchasesPage from "./pages/MyPurchasesPage";
import SelectBarbershopPage from "./pages/SelectBarbershopPage";
import CreateBarbershopPage from "./pages/CreateBarbershopPage";
import JoinBarbershopPage from "./pages/JoinBarbershopPage";
import OwnerLayout from "@/components/owner/OwnerLayout";
import OwnerLoginPage from "./pages/owner/OwnerLoginPage";
import OwnerDashboardPage from "./pages/owner/OwnerDashboardPage";
import OwnerTenantDetailPage from "./pages/owner/OwnerTenantDetailPage";
import OwnerPlansPage from "./pages/owner/OwnerPlansPage";
import OwnerTenantsPage from "./pages/owner/OwnerTenantsPage";
import OwnerBillingPage from "./pages/owner/OwnerBillingPage";
import OwnerPaymentsPage from "./pages/owner/OwnerPaymentsPage";
import OwnerRevenuePage from "./pages/owner/OwnerRevenuePage";
import OwnerMetricsPage from "./pages/owner/OwnerMetricsPage";

import OwnerSettingsPage from "./pages/owner/OwnerSettingsPage";
import OwnerCategoriesPage from "./pages/owner/OwnerCategoriesPage";
import OwnerUsersPage from "./pages/owner/OwnerUsersPage";
import OwnerClientsInsightsPage from "./pages/owner/OwnerClientsInsightsPage";
import OwnerReportsPage from "./pages/owner/OwnerReportsPage";
import OwnerMonitoringPage from "./pages/owner/OwnerMonitoringPage";
import OwnerAlertsPage from "./pages/owner/OwnerAlertsPage";
import OwnerApprovalsPage from "./pages/owner/OwnerApprovalsPage";
import OwnerCouponsPage from "./pages/owner/OwnerCouponsPage";
import OwnerPendingPaymentsPage from "./pages/owner/OwnerPendingPaymentsPage";

// Backward compatibility: redirect /b/:slug/* to /:slug/*
const SlugRedirect = () => {
  const { slug, "*": rest } = useParams();
  const path = rest ? `/${slug}/${rest}` : `/${slug}`;
  return <Navigate to={path} replace />;
};

const queryClient = new QueryClient();

/** SECURITY LAYER 2: Inactivity timeout wrapper */
const InactivityGuard = ({ children }: { children: React.ReactNode }) => {
  useInactivityTimeout();
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
    <TooltipProvider>
      <AuthProvider>
        <TenantProvider>
          <InactivityGuard>
          
          <OfflineBanner />
          <Toaster />
          <Sonner />
          <BrowserRouter>
            
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/registro" element={<RegisterPage />} />
              <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/selecionar-barbearia" element={<SelectBarbershopPage />} />
              <Route path="/criar-barbearia" element={<CreateBarbershopPage />} />
              <Route path="/entrar-barbearia" element={<JoinBarbershopPage />} />

              {/* Rotas legadas removidas — usar /:slug, /:slug/agendar, /:slug/produtos */}

              <Route path="/meus-agendamentos" element={<RequireApproval><MyAppointmentsPage /></RequireApproval>} />
              <Route path="/meu-perfil" element={<RequireApproval><MyProfilePage /></RequireApproval>} />
              <Route path="/pedido/:id" element={<PedidoStatusPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/minhas-compras" element={<RequireApproval><MyPurchasesPage /></RequireApproval>} />
              <Route path="/termos-de-uso" element={<TermosDeUsoPage />} />
              <Route path="/politica-de-privacidade" element={<PoliticaPrivacidadePage />} />
              <Route path="/faq" element={<FAQPublicPage />} />

              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="barbeiros" element={<AdminBarbersPage />} />
                <Route path="servicos" element={<AdminServicesPage />} />
                <Route path="agendamentos" element={<AdminAppointmentsPage />} />
                <Route path="clientes" element={<AdminClientsPage />} />
                <Route path="comandas" element={<AdminComandasPage />} />
                <Route path="financeiro" element={<AdminFinanceiroPage />} />
                <Route path="notificacoes" element={<AdminNotificacoesPage />} />
                <Route path="contas/pagar" element={<AdminContasPagarPage />} />
                <Route path="contas/receber" element={<AdminContasReceberPage />} />
                <Route path="agendamentos-recorrentes" element={<AdminRecurringPage />} />
                <Route path="relatorios/geral" element={<AdminRelatorioGeralPage />} />
                <Route path="relatorios/financeiro" element={<AdminRelatorioFinanceiroPage />} />
                <Route path="produtos" element={<AdminProductsPage />} />
                <Route path="expedientes" element={<AdminSchedulesPage />} />
                <Route path="bloquear-horarios" element={<AdminBlockedTimesPage />} />
                <Route path="logs" element={<AdminLogsPage />} />
                <Route path="pedidos" element={<AdminPedidosPage />} />
                <Route path="aniversariantes" element={<AdminAniversariantesPage />} />
                <Route path="galeria" element={<AdminGalleryPage />} />
                <Route path="faturas" element={<AdminFaturasPage />} />
                <Route path="assinatura" element={<AdminAssinaturaPage />} />
                <Route path="site" element={<AdminSettingsPage />} />
                <Route path="minha-conta" element={<AdminAccountPage />} />
                <Route path="configuracao-conta" element={<AdminOwnerAccountPage />} />
              </Route>
              <Route path="/plano-bloqueado" element={<PlanBlockedPage />} />
              <Route path="/admin/plano-bloqueado" element={<AdminLayout />}>
                <Route index element={<PlanBlockedPage />} />
              </Route>

              {/* Owner Panel */}
              <Route path="/owner/login" element={<OwnerLoginPage />} />
              <Route path="/owner" element={<OwnerLayout />}>
                <Route index element={<OwnerDashboardPage />} />
                <Route path="tenants" element={<OwnerTenantsPage />} />
                <Route path="tenant/:id" element={<OwnerTenantDetailPage />} />
                <Route path="planos" element={<OwnerPlansPage />} />
                <Route path="cobranca" element={<OwnerBillingPage />} />
                <Route path="pagamentos" element={<OwnerPaymentsPage />} />
                <Route path="receita" element={<OwnerRevenuePage />} />
                <Route path="metricas" element={<OwnerMetricsPage />} />
                <Route path="monitoramento" element={<OwnerMonitoringPage />} />
                <Route path="logs" element={<Navigate to="/owner/monitoramento" replace />} />
                <Route path="configuracoes" element={<OwnerSettingsPage />} />
                <Route path="categorias" element={<OwnerCategoriesPage />} />
                <Route path="usuarios" element={<OwnerUsersPage />} />
                <Route path="clientes" element={<OwnerClientsInsightsPage />} />
                <Route path="relatorios" element={<OwnerReportsPage />} />
                <Route path="avisos" element={<OwnerAlertsPage />} />
                <Route path="aprovacoes" element={<OwnerApprovalsPage />} />
                <Route path="cupons" element={<OwnerCouponsPage />} />
                <Route path="pendencias" element={<OwnerPendingPaymentsPage />} />
              </Route>

              {/* Redirect /b/:slug/* para /:slug/* (compatibilidade retroativa) */}
              <Route path="/b/:slug/*" element={<SlugRedirect />} />
              <Route path="/b/:slug" element={<SlugRedirect />} />

              {/* Rotas públicas por slug da barbearia */}
              <Route path="/:slug" element={<BarbershopPage />} />
              <Route path="/:slug/agendar" element={<SchedulePage />} />
              <Route path="/:slug/produtos" element={<ProductsPage />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
          </InactivityGuard>
        </TenantProvider>
      </AuthProvider>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
