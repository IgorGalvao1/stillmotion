# STILL / MOTION

A two-dimensional photography exhibition built with React, TypeScript, Vite, OGL, GLSL, and GSAP. The opening view places the champagne Countach between silver bodywork, blue tunnel light, and a sunlit red wall. All 32 photographs come from the supplied local collection.

## Run the gallery

Use Node.js 22.12 or newer and npm. Development was verified with Node.js 24.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To create and serve the production build, run the following commands.

```sh
npm run build
npm run preview
```

The build runs asset preparation, TypeScript checking, and Vite bundling. Serve the contents of `dist/` from a static HTTP host. Relative asset URLs support deployment under a subdirectory. The font and photographs are bundled locally.

## Navigate

- Drag, swipe, or scroll in either direction to travel through the canvas. Shift and vertical scroll move horizontally.
- Select a photograph to expand it. Use the arrow keys, previous and next controls, or a horizontal swipe on the enlarged image to browse. Escape and Close return to the exhibition.
- Switch between **Canvas** and **Index** using the floating controls. The index adapts its columns to the viewport. Both the index scroll position and the canvas position persist while browsing.
- With a keyboard, Tab to the canvas, use the arrow keys to pan, and press Enter on a centered photograph. The first Tab stop also offers a shortcut to the complete index.

## Add photographs

Place JPG, JPEG, PNG, WebP, or AVIF images in `Galeria site prints/`. Subdirectories are supported. Starting the dev server or building the site refreshes the catalogue. With the dev server already running, use the following command.

```sh
npm run photos
```

The preparer reads original dimensions and EXIF orientation. It writes separate WebP thumbnails, canvas images, and full-dimension detail copies into `public/photos/`. Filenames include a revision hash, so changing a source invalidates its derivatives. Cached outputs are reused.

The typed application manifest is exported from [photos.ts](src/data/photos.ts). [catalogue.json](src/data/catalogue.json) supplies the display order and optional editorial information. Unlisted files appear automatically after the curated entries. Their filenames provide initial labels.

To add a title or descriptive alternative text, add an entry like this to the catalogue, using a path relative to the originals folder.

```json
{
  "file": "studies/window-light.jpg",
  "title": "Window Light",
  "alt": "Side light from a narrow window falls across a silver rear fender."
}
```

Entries can also supply `subject`, `location`, `collection`, `description`, and a string-valued `metadata` object. The supplied short titles are editorial captions. Subjects and simulated locations use information identifiable in the collection. The preparer generates IDs, sources, and dimensions in `src/data/manifest.generated.json`.

## Tune the exhibition

| File | Controls |
| --- | --- |
| [config.ts](src/config.ts) | Drag sensitivity, click threshold, friction, wheel response, velocity limit, paint trail brightness and chroma thresholds, reach, steering response, and fade duration, hover lens size and zoom, image reveal, transition durations, DPR caps, GPU budgets, and upload concurrency |
| [layout.ts](src/webgl/layout.ts) | Desktop and portrait compositions, tile periods, image size limits, and responsive scaling |
| [image-sizes.json](src/data/image-sizes.json) | Maximum long edge for thumbnail and canvas derivatives. Run `npm run photos` after editing |
| [prepare-photos.mjs](scripts/prepare-photos.mjs) | WebP output quality for each display size |
| [site.css](src/styles/site.css) | Typography, floating controls, light palette, safe-area handling, and contact sheet columns |
| [photo.vert](src/webgl/shaders/photo.vert) and [photo.frag](src/webgl/shaders/photo.frag) | Photo placement, highlight trails, and the hover magnifier |

Each layout cell specifies a center point, target width, and maximum height in virtual units. Images fit inside these limits at their original aspect ratios.

## Rendering architecture

[GalleryEngine](src/webgl/GalleryEngine.ts) projects fixed logical slots around a virtual camera. Each axis wraps independently. The renderer culls offscreen photographs and draws every visible instance with one OGL plane and one shader program. Continuous motion stays outside React.

[CanvasInput](src/webgl/CanvasInput.ts) handles pointer capture, movement thresholds, scrolling, and keyboard input. Dragging tracks the pointer directly. On release, velocity decays exponentially using elapsed time. Camera displacement drives a continuous paint trail from pixels above the brightness or chroma threshold. The far end of the trail responds more slowly than the near end, bending as direction changes. Once the trail fades and away from hover, the fragment shader samples the full photograph.

[TextureCache](src/webgl/TextureCache.ts) prioritizes nearby photographs and permits three concurrent image loads and one GPU upload per frame. Startup progress tracks three essential opening textures. Nearby frames then load progressively. A least-recently-used cache releases unused textures under pressure, with default budgets of 72 MiB on desktop and 40 MiB in the portrait layout. Decoded CPU sources are released after upload. Idle and hidden canvases suspend their animation loop.

[Detail](src/components/Detail.tsx) starts at the selected photograph’s visible rectangle and animates to an aspect-preserving fit. The current print upgrades to its full-dimension image after decoding. Closing returns to the current photograph when it is visible in the underlying view. After browsing farther away, the transition returns to the original selection, preserving the visitor’s position.

WebGL initialization failure or context loss switches to the HTML contact sheet. Restoring the context makes Canvas available again. Native modal dialogs manage background interaction, with focus containment and restoration. Reduced motion disables inertia after dragging, highlight trails, the hover magnifier, and animated detail transitions.

## Verification

- Production build and strict TypeScript checks passed.
- All 32 photographs produced three valid image sizes. Asset checks covered nested discovery, cache reuse, EXIF rotation, all five supported extensions, and an empty collection.
- Chrome browser checks covered mouse dragging, two-axis scrolling, keyboard panning, click suppression after a drag, detail opening and closing, previous and next navigation, viewport resizing, and index scroll restoration.
- Full-period and multi-period travel returned the opening frames to their original screen positions in both directions. Sampled desktop, tablet, and phone layouts had continuous coverage and no overlapping photographs at rest.
- Browser touch emulation at 390 × 844 covered tapping, dragging, swiping between enlarged photographs, and dismissing the viewer immediately after a swipe.
- WebGL-disabled and reduced-motion sessions supported the complete contact sheet and viewer. Simulated WebGL context loss and restoration returned a working canvas.
- A production traversal at 1440 × 900 and 2× pixel density visited 35 camera positions. Instrumented WebGL calls recorded 32 texture evictions and a peak of 71.86 MiB of photograph pixels. After the gallery settled, it issued zero draw calls during a 350 ms idle sample.
- Desktop and phone production-load checks found one WebGL context and zero broken requests. At 1440 × 900 the initial composition requested eight photograph derivatives, with full-dimension images deferred until selection.
- Browser screenshots were checked at desktop, laptop, tablet, and phone sizes, including a 320-pixel-wide viewport.

Browser interaction testing used Chromium on Linux and phone emulation. Physical iOS and Android devices and sustained 120–180 Hz display performance remain unmeasured.
