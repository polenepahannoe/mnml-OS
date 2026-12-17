# Publish the browser instrument

## Owner setup

1. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**
   as the source. Check the site's intended visibility. Treat everything
   deployed as public.
2. In **Settings → Actions → General**, ensure workflows and the official
   checkout, setup, upload-pages-artifact and deploy-pages actions are
   permitted. The workflow requests its own job permissions.
3. In **Settings → Environments → github-pages**, allow deployments from
   `main` only. Retain any required reviewers. Approve the deployment in
   GitHub if that protection applies.
4. Merge the reviewed change into `main`. In **Actions → Host tests**,
   wait for the Python matrix and groovebox checks, then the Pages job.
   Use the URL reported by that job. With default project-site settings
   the expected path is `/mnml-OS/`.

The [workflow](../.github/workflows/host-tests.yml) skips Pages on PRs.
Only a push to `main` after both test jobs succeed may upload and deploy.
Only that job requests Pages write and OIDC token permissions. A settings
error requires fixing the settings and rerunning the failed job.

## What gets published

[The staging script](../.github/stage-lab.sh) copies 13 named regular
HTML, CSS and module files exclusively from `mnml/lab/`. It rejects
symbolic links. Update the allowlist and prefix test together if assets
change. The artifact excludes the repository root, firmware, reports,
manual, tests, recordings and private samples. Imported audio lives in
browser memory and never enters this pipeline.

Test the exact project prefix locally from the checkout in a POSIX shell.

```sh
site=$(mktemp -d)
sh .github/stage-lab.sh "$site/mnml-OS"
LAB_DIR="$site/mnml-OS" node --test --test-name-pattern="Pages project prefix" tests/multitimbral.test.mjs
python3 -m http.server 8767 --bind 127.0.0.1 --directory "$site"
```

Visit `http://localhost:8767/mnml-OS/` and press Play. Confirm the step
counter advances, meters respond and the browser console shows no module
errors. After publishing, repeat on the HTTPS site. A local pass does
not establish that deployment succeeded.
