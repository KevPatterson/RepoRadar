import { randomUUID } from "node:crypto";
import { del, get, head, list, put } from "@vercel/blob";
import assert from "node:assert/strict";

const hasOidc = Boolean(process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID);
const hasStaticToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
if (!hasOidc && !hasStaticToken) {
  throw new Error("Connect a private Blob store through Vercel OIDC or configure BLOB_READ_WRITE_TOKEN.");
}

const runId = randomUUID();
const prefix = `rr/v1/_phase0-verification/${runId}/`;
const pathname = `${prefix}probe.json`;
let created = false;

async function readPayload() {
  const result = await get(pathname, { access: "private", useCache: false });
  assert.ok(result, "Expected the private Blob object to exist.");
  assert.equal(result.statusCode, 200);
  assert.ok(result.stream, "Expected a readable private Blob stream.");
  return JSON.parse(await new Response(result.stream).text());
}

async function main() {
  const initial = await put(
    pathname,
    JSON.stringify({ revision: 1, marker: "phase0-create" }),
    { access: "private", addRandomSuffix: false, contentType: "application/json" },
  );
  created = true;
  assert.equal((await readPayload()).revision, 1);

  const initialHead = await head(pathname);
  assert.ok(initialHead.etag, "Expected an ETag for conditional writes.");

  const contenders = await Promise.allSettled(
    ["alpha", "beta"].map((writer) =>
      put(pathname, JSON.stringify({ revision: 2, writer }), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        ifMatch: initialHead.etag,
      }),
    ),
  );

  assert.equal(contenders.filter((item) => item.status === "fulfilled").length, 1);
  assert.equal(contenders.filter((item) => item.status === "rejected").length, 1);

  const winner = await readPayload();
  assert.equal(winner.revision, 2);
  assert.ok(["alpha", "beta"].includes(winner.writer));

  const listing = await list({ prefix, limit: 10 });
  assert.ok(listing.blobs.some((blob) => blob.pathname === pathname));

  await assert.rejects(() =>
    put(pathname, JSON.stringify({ revision: 3, writer: "stale" }), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      ifMatch: initialHead.etag,
    }),
  );
  assert.deepEqual(await readPayload(), winner);

  console.log(JSON.stringify({
    ok: true,
    checks: ["private create", "private read", "ETag compare-and-swap race", "prefix list", "stale write rejection"],
    runId,
    initialEtagPresent: Boolean(initial.etag),
    winner: winner.writer,
  }));
}

try {
  await main();
} finally {
  if (created) {
    await del(pathname).catch((error) => {
      console.error("Blob verification cleanup failed; remove this test object manually:", pathname);
      console.error(error instanceof Error ? error.message : "Unknown cleanup error");
      process.exitCode = 1;
    });
  }
}
