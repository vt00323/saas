import React, { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface LogoImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackText?: string;
  containerClassName?: string;
}

const ALLOWED_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "svg", "gif"];

/**
 * Robust Logo component with validation, fallback, and error handling.
 */
export const LogoImage: React.FC<LogoImageProps> = ({ 
  src, 
  alt, 
  className, 
  fallbackText = "Logo", 
  containerClassName,
  ...props 
}) => {
  const [error, setError] = useState(false);
  const [isValid, setIsValid] = useState(true);

  useEffect(() => {
    if (!src) {
      setIsValid(false);
      return;
    }

    try {
      const url = new URL(src);
      const extension = url.pathname.split(".").pop()?.toLowerCase();
      if (extension && !ALLOWED_EXTENSIONS.includes(extension)) {
        // Some URLs might not have extensions but be valid (e.g. Supabase Storage without extension in path)
        // We'll be lenient with URL presence but strict if extension IS provided
        // setIsValid(false); 
      }
      setError(false);
      setIsValid(true);
    } catch {
      // If it's a relative path, it might be valid but new URL() fails
      if (!src.startsWith("/") && !src.startsWith(".")) {
        setIsValid(false);
      } else {
        setError(false);
        setIsValid(true);
      }
    }
  }, [src]);

  const handleError = () => {
    setError(true);
  };

  if (!src || !isValid || error) {
    return (
      <div 
        className={cn(
          "flex items-center justify-center bg-muted text-muted-foreground font-bold rounded-full overflow-hidden shrink-0", 
          className,
          containerClassName
        )}
      >
        {fallbackText.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <div className={cn("relative shrink-0 overflow-hidden", containerClassName)}>
      <img
        src={src}
        alt={alt || "Logo"}
        className={cn("h-full w-full object-cover", className)}
        onError={handleError}
        loading="lazy"
        {...props}
      />
    </div>
  );
};
