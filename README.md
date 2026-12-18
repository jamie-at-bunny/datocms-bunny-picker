# DatoCMS bunny.net Picker

Select files from a bunny.net Storage Zone inside DatoCMS and save the selected asset data in JSON fields.

## Features

- Browse bunny.net Storage folders from a DatoCMS field, in a grid of previews or a sortable list
- Filter the files of the current folder by name
- Upload files from the picker, including drag and drop onto the folder
- Choose one asset with a single click, or pick several and apply them together
- Reorder multiple assets by dragging them or from their menu, and replace a single asset in place
- Preview images from your Pull Zone, with a file type icon for everything else
- Open selected assets in a new tab from the field
- Supports localized JSON fields
- Built with the DatoCMS plugin UI kit, so it follows the dashboard's light and dark themes

## Requirements

- A bunny.net Storage Zone
- A bunny.net Storage API key
- A bunny.net Pull Zone hostname for serving selected files
- A DatoCMS JSON field

## Plugin settings

After installing the plugin, configure:

| Setting            | Description                                                         |
| ------------------ | ------------------------------------------------------------------- |
| Storage zone name  | The name of your bunny.net Storage Zone                             |
| Storage API key    | A password from the Storage Zone FTP & API Access settings          |
| CDN hostname       | Your Pull Zone hostname, for example `my-zone.b-cdn.net`            |
| Storage region     | The region where your Storage Zone is hosted                        |
| S3 storage zone    | Turn on if S3-compatible access is enabled for the zone             |

Supported regions:

- Frankfurt, DE
- London, UK
- New York, US
- Los Angeles, US
- Singapore, SG
- Stockholm, SE
- São Paulo, BR
- Johannesburg, ZA
- Sydney, AU

## Field setup

Create or edit a JSON field in DatoCMS, then choose one of these manual field editors:

- **bunny.net Asset** — select one asset
- **bunny.net Assets** — select multiple assets

## Stored value

The plugin stores a stringified JSON value in the JSON field.

Single asset, after parsing:

```json
{
  "path": "folder/image.jpg",
  "filename": "image.jpg",
  "size": 153240,
  "contentType": "image/jpeg",
  "url": "https://my-zone.b-cdn.net/folder/image.jpg",
  "guid": "8e3b3b4e-1f6a-4b2a-9b8a-2f1e6d7c8a9b",
  "lastChanged": "2025-04-30T10:21:00.000"
}
```

Multiple assets, after parsing:

```json
[
  {
    "path": "folder/image.jpg",
    "filename": "image.jpg",
    "size": 153240,
    "contentType": "image/jpeg",
    "url": "https://my-zone.b-cdn.net/folder/image.jpg",
    "guid": "8e3b3b4e-1f6a-4b2a-9b8a-2f1e6d7c8a9b",
    "lastChanged": "2025-04-30T10:21:00.000"
  }
]
```

Example frontend usage:

```js
const asset = JSON.parse(record.bunnyAsset);
const url = asset.url;
```

For the multiple-asset editor, parse the field as an array.

## Image transformations with bunny.net Optimizer

If your Pull Zone has [bunny Optimizer](https://docs.bunny.net/optimizer/quickstart) enabled, you can transform images on the fly by appending query parameters to the stored `url`.

```js
const asset = JSON.parse(record.bunnyAsset);

const thumbnail = `${asset.url}?width=400&height=300&aspect_ratio=4:3`;
const webp = `${asset.url}?format=webp&quality=80`;
```

Common parameters:

- `width`, `height` for resizing the image
- `aspect_ratio` to crop to a ratio, for example `16:9`
- `format` to convert to `webp`, `avif`, `jpg`, or `png`
- `quality` for compression quality from `0` to `100`

See the [bunny Optimizer docs](https://docs.bunny.net/optimizer/quickstart) for the full list of options. Optimizer must be enabled on your Pull Zone for these parameters to take effect.

## Choosing a Storage Zone and API key

The Storage API key is saved in the plugin settings and used from the editor's browser to list and upload files. Anyone who can open the picker can use it, so set the plugin up with that in mind:

- **Use a Storage Zone just for this plugin.** A Storage Zone password covers the whole zone, so keep DatoCMS assets in their own zone, separate from anything editors shouldn't reach.
- **Use the read-only password if editors only pick files.** Browsing and selecting work with the read-only password from FTP & API Access. Uploading from the picker needs the full password.
- **Don't reuse the key elsewhere.** If you need to rotate it, reset the password in the bunny.net dashboard and update the plugin settings.
- **Leave "Use a custom storage host suffix" off** unless bunny.net support asks you to change it. The Storage API key is sent to the host shown under Storage Region.

## Notes

- Editors with access to fields using this plugin can browse and upload to the configured Storage Zone.
- Image thumbnails use bunny.net image query parameters for smaller previews when supported by the Pull Zone.

## Development

```bash
npm install
npm run dev
npm run build
```
