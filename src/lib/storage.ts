import type { BunnyAsset, PluginParams, StorageObject } from "../types";
import { buildCdnUrl, getContentType, getStorageBaseUrl } from "../types";

/** What the picker needs to talk to the Storage API of one zone. */
export type StorageZone = {
	baseUrl: string;
	zoneName: string;
	apiKey: string;
	cdnHostname: string;
};

export function storageZoneOf(params: PluginParams): StorageZone {
	return {
		baseUrl: getStorageBaseUrl(
			params.storageRegion,
			params.useCustomHostSuffix ? params.storageHostSuffix : undefined,
			params.s3Enabled,
		),
		zoneName: params.storageZoneName,
		apiKey: params.storageApiKey,
		cdnHostname: params.cdnHostname,
	};
}

/** A failed Storage API call, with its HTTP status (0 when nothing answered). */
export class StorageError extends Error {
	constructor(
		readonly operation: "list" | "upload",
		readonly status: number,
	) {
		super(`Storage API ${operation} failed (${status || "no response"})`);
	}
}

async function request(
	operation: "list" | "upload",
	url: string,
	init: RequestInit,
): Promise<Response> {
	let response: Response;
	try {
		response = await fetch(url, init);
	} catch (error) {
		if (error instanceof DOMException && error.name === "AbortError") throw error;
		throw new StorageError(operation, 0);
	}
	if (!response.ok) throw new StorageError(operation, response.status);
	return response;
}

/** The files and folders of one folder (`/` for the root of the zone). */
export async function listFolder(
	zone: StorageZone,
	folder: string,
	signal?: AbortSignal,
): Promise<StorageObject[]> {
	const url = `${zone.baseUrl}/${zone.zoneName}/${folder.replace(/^\//, "")}`;
	const response = await request("list", url, {
		headers: { AccessKey: zone.apiKey },
		signal,
	});
	return (await response.json()) as StorageObject[];
}

/** Puts a file in a folder, replacing a file of the same name. */
export async function uploadFile(zone: StorageZone, folder: string, file: File): Promise<void> {
	const url = `${zone.baseUrl}/${zone.zoneName}/${folder.replace(/^\//, "")}${file.name}`;
	await request("upload", url, {
		method: "PUT",
		headers: {
			AccessKey: zone.apiKey,
			"Content-Type": file.type || getContentType(file.name),
		},
		body: file,
	});
}

/** The path of an object inside the zone, without a leading slash. */
export function objectPath(zone: StorageZone, object: StorageObject): string {
	return `${object.Path}${object.ObjectName}`.replace(`/${zone.zoneName}/`, "");
}

/** The folder path (`/a/b/`) that a folder object opens. */
export function folderPath(zone: StorageZone, object: StorageObject): string {
	return `/${objectPath(zone, object)}/`;
}

/** The value the field stores for a file. */
export function assetOf(zone: StorageZone, object: StorageObject): BunnyAsset {
	const path = objectPath(zone, object);
	return {
		path,
		filename: object.ObjectName,
		size: object.Length,
		contentType: getContentType(object.ObjectName),
		url: buildCdnUrl(zone.cdnHostname, path),
		guid: object.Guid,
		lastChanged: object.LastChanged,
	};
}

/**
 * What went wrong, in the editor's words. Roles that can't open the plugin
 * settings are sent to an administrator.
 */
export function storageErrorMessage(error: unknown, canEditSettings: boolean): string {
	const fix = canEditSettings
		? "Check it in the plugin settings."
		: "Ask an administrator to check the plugin settings.";
	if (!(error instanceof StorageError)) {
		return "Something went wrong while talking to bunny.net. Try again in a moment.";
	}
	if (error.status === 0) {
		return canEditSettings
			? "bunny.net didn't answer. Check your connection, then the storage region in the plugin settings."
			: "bunny.net didn't answer. Check your connection, or ask an administrator to check the plugin settings.";
	}
	if (error.status === 401 || error.status === 403) {
		if (error.operation === "upload") {
			return `bunny.net refused the upload. Uploading needs the zone's full password, not the read-only one. ${fix}`;
		}
		return `bunny.net refused the storage API key. ${fix}`;
	}
	if (error.status === 404) {
		return error.operation === "list"
			? `bunny.net couldn't find this storage zone or folder. ${fix}`
			: "bunny.net couldn't find the folder to upload to.";
	}
	return `bunny.net answered with an error (${error.status}). Try again in a moment.`;
}
