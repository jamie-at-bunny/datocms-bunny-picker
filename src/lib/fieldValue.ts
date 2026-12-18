import { formatBytes } from "datocms-react-ui/utils/format";
import type { BunnyAsset } from "../types";
import { getExtension } from "../types";

/** "JPG · 149.6 KB": the format and the size, as the Media Area shows them. */
export function assetDetails(asset: Pick<BunnyAsset, "filename" | "size">): string {
	const extension = getExtension(asset.filename).replace(/^\./, "").toUpperCase();
	return [extension, formatBytes(asset.size)].filter(Boolean).join(" · ");
}

/** The page of the plugin settings, in the current environment. */
export function pluginSettingsPath(ctx: {
	plugin: { id: string };
	environment: string;
	isEnvironmentPrimary: boolean;
}): string {
	const prefix = ctx.isEnvironmentPrimary ? "" : `/environments/${ctx.environment}`;
	return `${prefix}/configuration/plugins/${ctx.plugin.id}/edit`;
}
