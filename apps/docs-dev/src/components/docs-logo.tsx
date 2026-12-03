import { Layers } from "lucide-react";

interface DocsLogoProps {
	className?: string;
}

/** Placeholder mark until intlstack has a logo. */
export function DocsLogo({ className }: DocsLogoProps) {
	return <Layers aria-hidden="true" className={className} />;
}
