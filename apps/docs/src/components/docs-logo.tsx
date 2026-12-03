import { Layers } from "lucide-react";

interface DocsLogoProps {
  className?: string;
}

/** Placeholder mark until intlstack has a logo. */
export function DocsLogo({ className }: DocsLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <Layers aria-hidden="true" className="size-5" />
      <span className="font-semibold">intlstack</span>
    </span>
  );
}
