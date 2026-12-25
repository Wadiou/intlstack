export const releaseRules: {
	type?: string;
	breaking?: boolean;
	release: string;
}[];
export const preset: string;
export function leavePlaceholder(
	release: string | null,
	lastVersion: string,
): string | null;
