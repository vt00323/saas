import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Scissors, Upload, X, Loader2 } from "lucide-react";

interface ServicePhotoUploadProps {
  photoUrl: string | null;
  onPhotoChange: (url: string | null) => void;
  barbershopId: string;
}

const ServicePhotoUpload = ({ photoUrl, onPhotoChange, barbershopId }: ServicePhotoUploadProps) => {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast({ title: "Formato inválido", description: "Use JPG, PNG ou WEBP.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "Máximo 5MB.", variant: "destructive" });
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${barbershopId}/${crypto.randomUUID()}.${ext}`;

    const { error } = await supabase.storage.from("service-photos").upload(path, file, { upsert: true });
    if (error) {
      toast({ title: "Erro no upload", description: error.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("service-photos").getPublicUrl(path);
    onPhotoChange(urlData.publicUrl);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleRemove = async () => {
    if (photoUrl) {
      // Try to delete from storage
      const parts = photoUrl.split("/service-photos/");
      if (parts[1]) {
        await supabase.storage.from("service-photos").remove([decodeURIComponent(parts[1])]);
      }
    }
    onPhotoChange(null);
  };

  return (
    <div className="space-y-2">
      <p className="text-sm italic text-muted-foreground font-semibold">Foto do Serviço:</p>
      <div className="flex items-start gap-4">
        <div className="w-36 h-24 rounded-xl border border-border overflow-hidden bg-muted flex items-center justify-center relative">
          {photoUrl ? (
            <img src={photoUrl} alt="Foto do serviço" className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground">
              <Scissors size={28} />
              <span className="text-[10px]">Sem foto</span>
            </div>
          )}
          {uploading && (
            <div className="absolute inset-0 bg-background/70 flex items-center justify-center">
              <Loader2 size={24} className="animate-spin text-primary" />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            <Upload size={14} /> {photoUrl ? "Trocar foto" : "Enviar foto"}
          </Button>
          {photoUrl && (
            <Button variant="ghost" size="sm" className="gap-2 text-destructive hover:text-destructive" onClick={handleRemove}>
              <X size={14} /> Remover
            </Button>
          )}
          <p className="text-[10px] text-muted-foreground">JPG, PNG ou WEBP • Máx 5MB</p>
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUpload} />
    </div>
  );
};

export default ServicePhotoUpload;
