# Field Atlas Experience Builder extensions

This extension repository targets ArcGIS Experience Builder Developer Edition 1.22.0.

## Install locally

Copy or merge this `your-extensions` folder into the `client/your-extensions` folder of the matching Experience Builder Developer Edition installation. Do not copy the SDK, its `node_modules`, or generated `dist` folders into this repository.

Start the Developer Edition server and client watcher in separate terminals:

```powershell
Set-Location '<experience-builder-install>\server'
pnpm start
```

```powershell
Set-Location '<experience-builder-install>\client'
pnpm start
```

Open `https://localhost:3001/`, sign in to your ArcGIS organization, create an experience, and add **Field Atlas Explorer**. In widget settings, choose a feature layer and a text field. The widget shows the feature count and up to eight matching values; submit a search term to filter.

The widget requires a feature layer accessible to the signed-in account. CSV and GeoJSON samples in the separate React app are not hosted feature services and are not automatically available as Experience Builder data sources.

## Field Atlas theme

Choose **Field Atlas** from the experience's theme settings. Palette variables and the button override are in `themes/field-atlas-theme`.

## Checks

Run from the Experience Builder `client` folder:

```powershell
pnpm exec jest --runInBand your-extensions/widgets/field-atlas-panel/tests/widget.test.tsx
pnpm build:dev
```

## Deployment prerequisites

Local compilation does not require portal credentials, but Builder preview and publishing require an ArcGIS organization account and OAuth configuration for the Developer Edition instance. Do not put client secrets or access tokens in these extension files.

For deployment, use the Developer Edition version supported by the target ArcGIS Online or ArcGIS Enterprise environment, make the feature service accessible to the intended audience, and follow that version's custom-extension deployment instructions. A local `your-extensions` folder is not by itself a hosted deployment.
