import { defineConfig, devices } from "@playwright/test";
import {randomUUID} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";

// Run browser tests against a fresh D1 instance without touching local developer data.
const e2ePersistPath=join(tmpdir(),`kairos-e2e-${randomUUID()}`);
const e2eCredentialKey="FxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxc";
const e2eOutputPath=process.env.KAIROS_PLAYWRIGHT_OUTPUT_DIR?.trim()
  ||(process.env.CI?"test-results":join(tmpdir(),`kairos-playwright-${randomUUID()}`));
const visualSnapshotPath=process.env.KAIROS_VISUAL_SNAPSHOT_DIR?.trim();

export default defineConfig({
  testDir:"./tests/e2e",
  outputDir:e2eOutputPath,
  ...(visualSnapshotPath?{snapshotPathTemplate:join(visualSnapshotPath,"{testFileName}","{projectName}","{arg}{ext}")} : {}),
  fullyParallel:false,
  workers:1,
  use:{
    baseURL:"http://127.0.0.1:3000",
    trace:"retain-on-failure",
  },
  expect:{
    toHaveScreenshot:{animations:"disabled",caret:"hide",scale:"css",maxDiffPixels:0},
  },
  webServer:{
    command:`npx wrangler d1 migrations apply kairos --local --persist-to "${e2ePersistPath}" && npm run dev:vinext -- --host 127.0.0.1`,
    url:"http://127.0.0.1:3000",
    reuseExistingServer:false,
    timeout:process.platform === "win32" ? 240_000 : 60_000,
    env:{
      ...process.env,
      KAIROS_E2E_PERSIST_PATH:e2ePersistPath,
      E2E_FIXTURES:"1",
      KAIROS_GUEST_STORAGE_TEST:"1",
      KAIROS_CREDENTIAL_KEY_V1:e2eCredentialKey,
      KAIROS_CREDENTIAL_KEY_V2:'',
      KAIROS_CREDENTIAL_ACTIVE_KEY_ID:'v1',
      KAIROS_E2E_CACHE_DIR:join(tmpdir(),`kairos-e2e-cache-${randomUUID()}`),
      GOOGLE_CALENDAR_CLIENT_ID:'kairos-e2e-calendar-client',
      AUTH_SECRET:'kairos-e2e-auth-secret',
      AUTH_GOOGLE_ID:'kairos-e2e-google-id',
      AUTH_GOOGLE_SECRET:'kairos-e2e-google-secret',
      AUTH_MICROSOFT_ENTRA_ID_ID:'kairos-e2e-microsoft-id',
      AUTH_MICROSOFT_ENTRA_ID_SECRET:'kairos-e2e-microsoft-secret',
    },
  },
  projects:[
    {
      name:"chromium",
      testMatch:/(guest-isolation|guest-lifecycle|guest-backup|guest-source-sync|guest-views|guest-storage|guest-concurrency|canvas-onboarding|ed-sync|sync-all-recovery|calendar-sync|multi-user-isolation|sign-out|privacy-boundary|optional-onboarding|first-run-onboarding|auth-initiation|frontend-theme|frontend-navigation|frontend-shell|frontend-calendar|frontend-assignments|frontend-a11y|frontend-visual)\.spec\.ts/,
      use:{...devices["Desktop Chrome"]},
    },
    {
      name:"firefox",
      testMatch:/(guest-isolation|guest-lifecycle|guest-backup|guest-source-sync|guest-views|guest-storage|guest-concurrency|submission-status|gradescope-sync|sync-all-recovery|sign-out|privacy-boundary|optional-onboarding|first-run-onboarding|auth-initiation|frontend-theme|frontend-navigation|frontend-shell|frontend-calendar|frontend-assignments|frontend-a11y|frontend-visual)\.spec\.ts/,
      use:{...devices["Desktop Firefox"]},
    },
  ],
});
