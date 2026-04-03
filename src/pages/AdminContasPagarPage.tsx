import FinancialAccountsPage from "@/components/admin/FinancialAccountsPage";
import FeatureGate from "@/components/admin/FeatureGate";

const AdminContasPagarPage = () => (
  <FeatureGate feature="reports">
    <FinancialAccountsPage type="payable" />
  </FeatureGate>
);
export default AdminContasPagarPage;
