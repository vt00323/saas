import FinancialAccountsPage from "@/components/admin/FinancialAccountsPage";
import FeatureGate from "@/components/admin/FeatureGate";

const AdminContasReceberPage = () => (
  <FeatureGate feature="reports">
    <FinancialAccountsPage type="receivable" />
  </FeatureGate>
);
export default AdminContasReceberPage;
