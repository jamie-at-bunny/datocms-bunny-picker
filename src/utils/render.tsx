import { LucideProvider } from "lucide-react";
import { type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";

const container = document.getElementById("root");
if (!container) {
	throw new Error("Root element not found");
}
const root = createRoot(container);

// Lucide draws its icons at 24px; the kit's icons are 1em, the size of the
// text around them. The provider's type takes only a number, but the size goes
// straight to the width and height of the svg.
const ICON_SIZE = "1em" as unknown as number;

export function render(component: ReactNode): void {
	root.render(
		<StrictMode>
			<LucideProvider size={ICON_SIZE}>{component}</LucideProvider>
		</StrictMode>,
	);
}

let latestCall = 0;

/**
 * Renders a screen once its chunk has loaded, so each frame downloads only the
 * screen it shows. The SDK calls a render hook again on every ctx change and
 * chunks can settle out of order, so only the latest call renders.
 */
export function renderLazy<Module>(
	module: Promise<Module>,
	element: (loaded: Module) => ReactNode,
): void {
	latestCall += 1;
	const call = latestCall;
	module
		.then((loaded) => {
			if (call === latestCall) {
				render(element(loaded));
			}
		})
		.catch((error: unknown) => {
			console.error("bunny.net plugin: a screen failed to load.", error);
		});
}
