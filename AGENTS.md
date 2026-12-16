# Working on mnml OS

## Scope and safety

- Work in the existing checkout on a development branch. Never commit
  directly to `main`. Inspect `git status --short --branch` first and
  preserve unrelated edits. Keep commits small and open a PR for review.
- Keep `minimal_inspect.py` and `minimal_inspection.txt` byte-for-byte
  unchanged. Place new host code in `mnml/`, tests in `tests/` and
  findings in `docs/`. Add separate evidence for new versions.
- Never commit, upload or fetch proprietary firmware for tests. Keep
  binaries, dumps, archives and audio captures outside the checkout.
  Review staged paths and content even when ignore rules are present.
  Use synthetic, inert examples built in memory or temporary directories.
- Keep analysis read-only. Never flash, modify or automate physical
  hardware. Do not generate deployable images. Integrity and recovery
  remain unverified. See the [roadmap](docs/roadmap.md).
- Label observations, inferences and unknowns. Cite the report, a
  reproducible check or a measurement. A string match or plausible
  address cannot confirm a function, signal path or hardware limit.

## Checks before review

Use Python 3.11+ and Node.js 24 from the repository root. Keep host tooling usable
offline with the standard library. No service or device is required.

```sh
python3 -m unittest discover -s tests -v
python3 -m mnml.sequencer
node --test tests/*.test.mjs
git diff --check
git diff --cached --check
git diff --cached --stat
```

Add focused tests with behavior changes. For sequencing, specify the
seed, cycle, indexing and boundary cases. Preserve the user's original
groove when options are disabled. For analysis, include rejection paths
and verify inputs remain unchanged. Run the [replay](docs/analysis.md)
only on a matching, authorized local file.

In the PR, state what changed, which checks actually ran and what still
needs evidence. Distinguish synthetic validation from a real-image
replay and keep hardware observations separate from proposed tests.

For browser work, keep relative imports and the static app in
`mnml/lab/`. Maintain deliberate audio startup. Run the
[offline worklet check and listening procedure](docs/groovebox.md)
and report browser coverage separately from Node tests. Keep deployment
and repository settings unchanged unless explicitly authorized.
