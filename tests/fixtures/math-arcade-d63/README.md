# Math Arcade pre-division compatibility fixture

These three JavaScript modules are byte-for-byte copies from Study Scoop commit `e55b9938b7e2b1ad0f8b5713dff22bcd577f01e1` (PR #111), whose production publication succeeded in GitHub Actions run [52356260020](https://github.com/bazeocrisy/Study-Scoop/actions/runs/52356260020).

The division rollback test imports this frozen pre-division reader to verify that independently generated newer save data remains readable and the multiplication book and shared profile survive. The test must not follow the moving main branch or silently skip when git history is shallow. Keep the fixture unchanged. It is test-only and excluded by the site build's allowlist.

| File | Original Git blob SHA |
| --- | --- |
| store.js | `4fc3aab11292c9f2cbbe2f0da4219f9c6e2d4e4a` |
| engine.js | `3c844b7cb537948ed0d8332e9acb75ad54ec0e98` |
| rewards.js | `7897e2ca989d141867730e9002a8b8d8c065326f` |
