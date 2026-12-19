# Beretta 92GTS interactive model

Open `index.html` in a browser with WebGL 2. The viewer includes the geometry, textures, Three.js and translations. It works offline. For local HTTP testing, run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and visit [the viewer](http://127.0.0.1:8000/).

The visual reference is the black [Beretta 92GTS Full Size Standard](https://www.beretta.com/en-us/product/92gts-full-size-standard-FA0129). The geometry, markings, proportions and animation timing are illustrative. This teaching aid is unsuitable for dimensional inspection, maintenance or safety decisions.

## Classroom use

English is the initial language. The globe menu also offers Russian, Ukrainian, Spanish, Thai and Simplified Chinese. The browser saves the last choice when local storage is available. Switch languages during a demonstration to translate the current card, callouts and caption. A language change clears the search text.

- Choose **3/4**, **Left**, **Right**, **Top**, **Bottom**, **Front** or **Rear** to switch viewpoints. The side presets use the same perspective camera as free rotation.
- Drag to rotate, scroll or pinch to zoom, and drag with two fingers or the right mouse button to pan. Double-click a part to bring it closer.
- Choose **Parts** to search the 53 list entries. Some share a description, such as the left and right panels. Select a component to see its function and related parts. Use the close button on the card to return to the overview.
- Use **Exploded view** to separate the groups. **X-ray** shows the internal parts. **Group colors** uses the colors beside the group names. On narrow screens only a subset of callouts is shown at once.
- Use **Firing cycle** for the nine captioned phases. The timeline supports pause, scrubbing, phase selection and three speeds. The frame-mounted lever and slide stop have separate animations in their cards.
- Use the expand button beside the zoom controls to hide or restore the sidebar.

| Key | Viewer action |
| --- | --- |
| E | Cycle between assembled, partial and full views |
| X | Toggle X-ray |
| L | Toggle labels |
| Space | Start or pause the animation when the model has focus |
| R | Restore the three-quarter view |
| Left and right arrows | Move between parts |
| Escape | Restore the sidebar or clear the selection |

## Project files

- `viewer.js` builds the scene, materials, surface detail, callouts, camera and animations. `viewer.css` handles the layout and system color scheme.
- `catalog.js` links each part to an assembly, related components and optional animation.
- `locales/*.js` hold interface strings, part names, explanations and phase captions. In each entry, `n` is the full name, `s` an optional short label, `w` the description and `h` the explanation. `language.js` applies the selected dictionary.
- `parts.js` contains the compressed glTF data for the 14 main meshes. If unavailable, the viewer attempts a simplified procedural model and shows a notice in the overview.
- `model/` contains the geometry generator, dependency entry point and packaging script. `vendor/` includes the browser bundle and license notices.

## Validate and export

Run these commands from the project directory. The first uses Node.js to check the translations, asset references and glTF structure. The second uses the Python standard library to write `Beretta-92GTS.html` and `Beretta-92GTS-source.zip` in the parent directory. It overwrites earlier exports of those names.

```sh
node tests/content.mjs
python3 model/package_viewer.py
```

The standalone HTML contains all runtime files and can be copied to a classroom computer by itself. Rebuild it after editing a translation or changing the viewer.

## Rebuild the visual meshes

The optional generator uses Python 3, a C compiler and Node.js. The following commands build the visual assets on macOS or Linux. OpenMP is optional.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install numpy scipy scikit-image fast-simplification
cc -O3 -ffast-math -shared -fPIC model/sdf2d.c -o model/libsdf2d.so
python3 model/parts.py
npx --yes gltfpack@0.25.0 -i model/raw_all.glb -o model/parts.glb -cc -kn -vp 15 -vn 12
python3 -c 'from pathlib import Path; import base64, json; Path("parts.js").write_text("window.modelData = " + json.dumps(base64.b64encode(Path("model/parts.glb").read_bytes()).decode()) + ";\n")'
```

## Rebuild the browser bundle

The checked-in bundle can be regenerated with the following commands. Keep notices in `vendor/` current when changing dependencies.

```sh
npm install --no-save --no-package-lock three@0.186.1 three-mesh-bvh@0.10.0 three-bvh-csg@0.0.19 esbuild@0.28.2
npx esbuild model/viewer-deps.js --bundle --minify --format=iife --global-name=ViewerDeps --outfile=vendor/viewer.js
```

## Visual references

The [manufacturer gallery](https://www.beretta.com/en-us/product/92gts-full-size-standard-FA0129) guided the silhouette, controls on each side, markings, grip panels and finish. The [Pew Pew Tactical review](https://www.pewpewtactical.com/beretta-92gts-review/) and [Safariland review](https://inside.safariland.com/blog/beretta-92gts-review/) provided additional close-ups of shared details. Equipment varies across the photographs. The standard gallery takes precedence.

The top, underside and end faces were inferred from angled views. The underside of the base pad and areas hidden by other components have the least photographic coverage. No reference photographs are embedded. The viewer generates the surface textures and studio lighting locally.

For manufacturer terminology, see the [Beretta 92XI and 92GTS manual](https://www.beretta.com/content/dam/beretta-usa/user-manuals/Beretta_USA_92XI_DA-SA_User_Manual_V20230823_rev%202.pdf).
