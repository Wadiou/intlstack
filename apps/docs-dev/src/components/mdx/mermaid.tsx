import { Minus, Plus, RotateCcw, X, ZoomIn } from "lucide-react";
import type mermaid from "mermaid";
import { useTheme } from "next-themes";
import { use, useEffect, useId, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
	TransformComponent,
	TransformWrapper,
	useControls,
} from "react-zoom-pan-pinch";

function subscribeToNothing() {
	return () => {
		/* nothing changes after the page is shown */
	};
}

export function Mermaid({ chart }: { chart: string }) {
	// False while the server renders and the page hydrates, true after
	const mounted = useSyncExternalStore(
		subscribeToNothing,
		() => true,
		() => false,
	);

	if (!mounted) {
		return null;
	}
	return <MermaidContent chart={chart} />;
}

const cache = new Map<string, Promise<unknown>>();

async function cachePromise<T>(
	key: string,
	setPromise: () => Promise<T>,
): Promise<T> {
	const cached = cache.get(key);
	if (cached) {
		// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the narrower type is known from the surrounding code
		return cached as Promise<T>;
	}

	const promise = setPromise();
	cache.set(key, promise);
	return promise;
}

function MermaidContent({ chart }: { chart: string }) {
	const { resolvedTheme } = useTheme();
	const { default: mermaidLib } = use(
		cachePromise("mermaid", async () => import("mermaid")),
	);
	return (
		<MermaidSvg
			chart={chart}
			mermaid={mermaidLib}
			resolvedTheme={resolvedTheme}
		/>
	);
}

function ZoomControls({ onClose }: { onClose: () => void }) {
	const { zoomIn, zoomOut, resetTransform } = useControls();

	return (
		<div className="border-border/60 bg-background/80 absolute top-4 right-4 z-50 flex items-center gap-1 rounded-full border p-1.5 shadow-lg backdrop-blur-md">
			<button
				type="button"
				onClick={() => zoomIn()}
				className="text-foreground/80 hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-full transition-colors"
				title="Zoom In"
				aria-label="Zoom In"
			>
				<Plus className="h-4 w-4" />
			</button>
			<button
				type="button"
				onClick={() => zoomOut()}
				className="text-foreground/80 hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-full transition-colors"
				title="Zoom Out"
				aria-label="Zoom Out"
			>
				<Minus className="h-4 w-4" />
			</button>
			<button
				type="button"
				onClick={() => resetTransform()}
				className="text-foreground/80 hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-full transition-colors"
				title="Reset View"
				aria-label="Reset View"
			>
				<RotateCcw className="h-4 w-4" />
			</button>
			<div className="bg-border/60 mx-1 h-4 w-px" />
			<button
				type="button"
				onClick={onClose}
				className="bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground flex h-8 w-8 items-center justify-center rounded-full transition-colors"
				title="Close (Esc)"
				aria-label="Close"
			>
				<X className="h-4 w-4" />
			</button>
		</div>
	);
}

function MermaidZoomModal({
	svg,
	onClose,
}: {
	svg: string;
	onClose: () => void;
}) {
	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				onClose();
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [onClose]);

	return createPortal(
		<div className="bg-background/90 fixed inset-0 z-50 flex flex-col backdrop-blur-md duration-200">
			<TransformWrapper
				initialScale={1}
				minScale={0.1}
				maxScale={12}
				centerOnInit
				limitToBounds={false}
				wheel={{ step: 0.002 }}
			>
				{({ resetTransform }: { resetTransform: () => void }) => (
					<>
						<ZoomControls onClose={onClose} />
						{/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a double click is a shortcut, the reset button of the controls does it for the keyboard */}
						<section
							aria-label="Interactive Diagram Canvas"
							className="flex h-full w-full cursor-grab items-center justify-center overflow-hidden select-none active:cursor-grabbing"
							onDoubleClick={() => resetTransform()}
						>
							<TransformComponent
								wrapperStyle={{ width: "100%", height: "100%" }}
								contentStyle={{
									width: "100%",
									height: "100%",
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								<div
									className="flex h-[85vh] w-[85vw] items-center justify-center p-8 [&_svg]:mx-auto"
									// oxlint-disable-next-line react/no-danger, react/no-danger -- the SVG is what Mermaid drew from the docs' own diagrams; the SVG is what Mermaid drew from the docs' own diagrams
									dangerouslySetInnerHTML={{ __html: svg }}
									ref={(container) => {
										if (container) {
											const svgEl = container.querySelector("svg");
											if (svgEl) {
												svgEl.style.maxWidth = "none";
												svgEl.style.width = "100%";
												svgEl.style.height = "100%";
												svgEl.style.maxHeight = "85vh";
											}
										}
									}}
								/>
							</TransformComponent>
						</section>
					</>
				)}
			</TransformWrapper>
		</div>,
		document.body,
	);
}

function MermaidSvg({
	chart,
	mermaid: mermaidLib,
	resolvedTheme,
}: {
	chart: string;
	mermaid: typeof mermaid;
	resolvedTheme?: string;
}) {
	const id = useId();
	const [isOpen, setIsOpen] = useState(false);
	const { svg, bindFunctions } = use(
		cachePromise(`${chart}-${resolvedTheme}`, async () => {
			mermaidLib.initialize({
				startOnLoad: false,
				securityLevel: "loose",
				fontFamily: "inherit",
				themeCSS: "margin: 1.5rem auto 0;",
				theme: resolvedTheme === "dark" ? "dark" : "default",
			});
			return mermaidLib.render(id, chart.replaceAll("\\n", "\n"));
		}),
	);

	return (
		<>
			<div className="group border-border bg-card/40 hover:border-border/80 relative my-6 w-full rounded-xl border p-4 shadow-xs transition-colors">
				<button
					type="button"
					className="focus-visible:ring-ring flex w-full cursor-pointer justify-center text-left focus-visible:ring-2 focus-visible:outline-none [&>svg]:mx-auto"
					// oxlint-disable-next-line react/no-danger -- the SVG is what Mermaid drew from the docs' own diagrams
					dangerouslySetInnerHTML={{ __html: svg }}
					ref={(container) => {
						if (container) {
							bindFunctions?.(container);
						}
					}}
					onClick={() => setIsOpen(true)}
					title="Click to view diagram full screen"
					aria-label="View diagram full screen"
				/>
				<div className="absolute right-3 bottom-3 flex items-center gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
					<button
						type="button"
						onClick={() => setIsOpen(true)}
						className="border-border/60 bg-background/90 text-foreground hover:bg-accent hover:text-accent-foreground flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium shadow-xs transition-all duration-200"
						title="Expand diagram"
						aria-label="Expand diagram"
					>
						<ZoomIn className="text-muted-foreground group-hover:text-foreground h-3.5 w-3.5 transition-colors" />
						<span>Zoom</span>
					</button>
				</div>
			</div>
			{isOpen && (
				<MermaidZoomModal svg={svg} onClose={() => setIsOpen(false)} />
			)}
		</>
	);
}
