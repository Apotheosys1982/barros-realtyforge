# Independent Genesis recovery

1. Use an isolated directory and anonymously clone the public repository, without stored credentials or copying another agent's checkout. Use exact SHA from the operator's closure and verify `git rev-parse HEAD`. Later commits require new scope and evaluation. Public readback only; no private repositories or environment secrets required.
2. Verify `verification/file-inventory.json` covers all tracked files except its own hash and the explicitly deferred publication/closure receipts. Verify exact SHA-256 for each listed payload, resolve every path relative to repository, and compare exact declared file set.
3. Use Python 3 with JSON Schema Draft 2020-12 support (`jsonschema`) already available or separately approved. Run:
   ```
   python verification/validate_genesis.py
   ```
   This validates documents, syntactic structure, fixtures and hash inventory only. No application, component, compiler, model or skill runs.
4. Copy the checkout to a disposable location (exclude .git), remove closure receipt or alter a listed file and run again; negative control must return nonzero. Do not change or push the repository. `--prepublish` exists only for authoring before readback; independent reviewer must use default strict mode. Never accept a missing closure.
5. Independently compare a fresh clone's tracked-file inventory against the final authored content or approved manifest plus final closure receipt. Validate predecessor commit identity from Git, not a self-referencing commit digest. Closure cannot include its own containing SHA; external final receipt supplies it.
6. Record UTC timestamp, commit, file and manifest hashes, validator result, expected negative failure, badge verification and open limitations. Submit to operator for independent review, not self-acceptance. Do not implement on recovery.
