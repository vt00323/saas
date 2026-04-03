import AdminGalleryManager from "@/components/admin/AdminGalleryManager";
import FeatureGate from "@/components/admin/FeatureGate";
import { useTenant } from "@/contexts/TenantContext";
import { Camera } from "lucide-react";

const AdminGalleryPage = () => {
  const { barbershopId } = useTenant();

  if (!barbershopId) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Camera size={24} className="text-primary" />
        <h1 className="text-2xl font-bold">Galeria</h1>
      </div>
      <FeatureGate feature="gallery" planName="Pro">
        <AdminGalleryManager barbershopId={barbershopId} />
      </FeatureGate>
    </div>
  );
};

export default AdminGalleryPage;
