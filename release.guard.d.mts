export function verifyRelease(
	pluginConfig: unknown,
	context: {
		lastRelease?: { version?: string };
		nextRelease?: { version?: string };
	},
): void;
