# Dungeon Ranker Wiki

An English-language player wiki for Dungeon Ranker by Shadedkin Studios. It covers onboarding, classes, expeditions, gear, crafting, progression, saves, and combat mechanics.

## Build and preview

Run `node build.mjs` from this directory with Node.js 24. Open `site/index.html` in a browser. The generated site and its search work from a local file or a GitHub Pages project URL. There are no package installs or browser requests to a search service.

Edit `guides.json` to maintain the articles. The build combines the guides with the English game reference in `reference.json` and creates the pages, tables of contents, and search index. The generated `site/` directory is replaced with each build.

To refresh the reference, run `godot --headless --path <prepared-game-project> --script <absolute-path-to-wiki/export-reference.gd> -- <absolute-path-to-wiki/reference.json>` with the project’s pinned Godot toolchain. Use a prepared checkout or validation project matching the game version you want to document. Review any changed text and rebuild the wiki. The static GitHub Pages build uses the reviewed JSON and needs only Node.js.

## Editorial scope

Describe menu names, player actions, visible rules, and neutral examples. Use in-game Help, info panels, equipment and ability tooltips, and the Archives as the reference. The Bestiary, gear, and relic catalogs have their own filters. The main search links to those individual entries only when a player searches for the full name. Leave unrevealed story outcomes, hidden routes, and implementation-only data out of the wiki. Review new articles and artwork before adding them.

The title background, Lastlight illustration, Archives banner, app icon, status glyphs, and standard class portraits are Shadedkin Studios game art. Guide screenshots come from the studio’s English Play media, UI captures, and a fresh English first-hero picker capture. The screenshots are stored as lossless WebP files. Each screenshot sits beside the relevant controls and links to its full-size image. The portrait exports use the standard class front art and fit inside 512-pixel squares. New guide screenshots belong in `assets/captures/` with a matching guide section, descriptive alt text, and a caption.

## GitHub Pages

This directory is the source for a standalone wiki repository. Copy the contents of `wiki/`, including its hidden `.github` directory, to the root of the wiki repository. Keep the game repository outside that deployment. In the wiki repository, choose **Settings**, then **Pages**, and set **Source** to **GitHub Actions**. The included workflow builds on pushes to `main` and can run on demand. For a repository named `wiki` under `ShadedkinStudios`, the intended project path is `https://shadedkinstudios.github.io/wiki/`. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
