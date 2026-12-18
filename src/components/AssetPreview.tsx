import FileTypeIcon from "datocms-react-ui/FileTypeIcon";
import { useState } from "react";
import { buildThumbnailUrl, getExtension, isImageFile } from "../types";
import styles from "./AssetPreview.module.css";

type Props = {
	cdnHostname: string;
	path: string;
	filename: string;
	/** The width of the image to ask bunny Optimizer for, in px: about 2× its place. */
	width: number;
	/**
	 * "cover" crops the image to its place (a row's square). "contain" shows the
	 * whole image with space around it, as an asset in the Media Area (a card).
	 */
	fit?: "cover" | "contain";
	/** Its place gives its size and its corners. */
	className?: string;
};

/**
 * The preview of a file of the storage zone: the image, from the Pull Zone,
 * fading in as it loads; or the icon of the file's extension for any other
 * file, and for an image that fails to load. Decorative: the file name is
 * always next to it.
 */
export default function AssetPreview({
	cdnHostname,
	path,
	filename,
	width,
	fit = "cover",
	className,
}: Props) {
	const src = isImageFile(filename) ? buildThumbnailUrl(cdnHostname, path, width) : null;
	const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const showImage = src !== null && failedSrc !== src;

	return (
		<span
			className={[styles.frame, fit === "contain" ? styles.framed : "", className]
				.filter(Boolean)
				.join(" ")}
		>
			{showImage ? (
				<img
					key={src}
					src={src}
					alt=""
					loading="lazy"
					decoding="async"
					draggable={false}
					className={[
						styles.image,
						fit === "contain" ? styles.contain : styles.cover,
						loadedSrc === src ? styles.loaded : "",
					].join(" ")}
					onLoad={() => setLoadedSrc(src)}
					onError={() => setFailedSrc(src)}
				/>
			) : (
				<span className={styles.fallback}>
					<FileTypeIcon
						extension={getExtension(filename).replace(/^\./, "") || undefined}
						className={styles.fileIcon}
					/>
				</span>
			)}
		</span>
	);
}
