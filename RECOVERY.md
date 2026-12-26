## Recover the Surface edition v0.1.0-rc.1

Check out tag `v0.1.0-rc.1` in a separate clone of [the repository](https://github.com/Apotheosys1982/barros-realtyforge). Compare the tracked file hashes with the release inventory before following the installation guide. The release delta bundle needs public parent `8de5eab033583affeb40c4ca782abbafe5893d3c`. Verify with `git bundle verify` inside a clone containing the parent. Keep previous releases and personal state separate. Synthetic single-profile evaluation. Follow-ups remain drafts. Browser data is local and unencrypted. A source rebuild requires separate authorized inputs.

## Authorized local build

Use the [hosted evaluation](https://barros-realtyforge.netlify.app/) for a ready-to-run browser workspace. This checkout omits proprietary packages. Authorized maintainers must stage the exact reader sources, license notices and runtime archive listed in `dependencies.sha256` under `priv/` using existing owner-controlled materials. Use Node 22 and an isolated Chrome profile with synthetic inputs.

~~~sh
(cd priv && shasum -a 256 -c ../dependencies.sha256)
npm ci --ignore-scripts --no-fund --no-audit
npm run build
npm test
npm start
~~~

In a second terminal use `npm run browser` with a fresh RF_OUT directory. The source inventory on this release covers the public tag. Phase I inventory files and receipts refer to the earlier lab checkpoint, with a different tree. Export the local journal before changing browser profiles or origins. Source recovery does not restore that journal.
