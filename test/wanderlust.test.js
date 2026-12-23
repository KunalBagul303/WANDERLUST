const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { Writable } = require("node:stream");
const { BlobPreconditionFailedError } = require("@vercel/blob");
const createBlobStore = require("../storage/blob");

function fakeBlobs() {
  const files = new Map();
  return {
    BlobPreconditionFailedError,
    async get(key, options) {
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      const file = files.get(key);
      return file ? { stream: new Response(file.content).body, blob: { etag: file.etag } } : null;
    },
    async put(key, content, options) {
      assert.equal(options.access, "private");
      const existing = files.get(key);
      if (options.ifMatch ? existing?.etag !== options.ifMatch : existing && !options.allowOverwrite) {
        throw new BlobPreconditionFailedError();
      }
      files.set(key, { content, etag: randomUUID() });
    },
    async del(key) { files.delete(key); }
  };
}

test("simultaneous writes preserve both reviews", async () => {
  const store = createBlobStore(fakeBlobs(), "test");
  const [{ _id }] = await store.all();
  const author = { username: "Reviewer", _id: "123" };
  await Promise.all(["A", "B"].map(comment => store.addReview(_id, { comment, rating: 4 }, author)));
  assert.deepEqual((await store.get(_id)).reviews.map(r => r.comment).sort(), ["A", "B"]);
});

function client(base) {
  let cookie;
  return async function request(path, status = 200, fields) {
    const response = await fetch(base + path, {
      method: fields ? "POST" : "GET", redirect: "manual",
      headers: cookie ? { cookie } : {},
      body: fields instanceof FormData ? fields : fields && new URLSearchParams(fields)
    });
    if (response.headers.has("set-cookie")) cookie = response.headers.get("set-cookie").split(";")[0];
    const html = await response.text();
    assert.equal(response.status, status, path + " " + html.slice(-950));
    return status === 302 ? response.headers.get("location") : html;
  };
}

test("browse, signup, sessions, listing CRUD, review ownership and logout", async t => {
  const storage = createBlobStore(fakeBlobs(), "test");
  require.cache[require.resolve("../storage")] = { exports: storage, loaded: true };
  const { cloudinary } = require("../cloudConfig");
  t.mock.method(cloudinary.uploader, "upload_stream", (opts, cb) => new Writable({
    write(data, encoding, done) { done(); },
    final(done) {
      cb(null, { secure_url: "https://example.org/picture.jpg", public_id: "photo", bytes: 3 });
      done();
    }
  }));
  const server = require("../app").listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const request = client(base);
  const other = client(base);
  assert.equal(await request("/", 302), "/listings");
  const catalog = await request("/listings");
  assert.equal((catalog.match(/class="listing-link"/g) || []).length, 29);
  const detail = catalog.match(/href="(\/listings\/[a-f0-9]{24})"/)[1];
  assert.match(await request(detail), /Cozy Beachfront Cottage/);
  assert.match(await request("/listings?q=malibu"), /Cozy Beachfront Cottage/);
  assert.doesNotMatch(await request("/listings?q=malibu"), /Mountain Retreat/);
  await request("/listings/invalid", 404);
  await request("/not-found", 404);
  await request("/css/style.css");
  await request("/signup");
  await request("/login");
  assert.equal(await request("/listings/new", 302), "/login");
  const data = { username: "Guest", email: "guest@example.test", password: randomUUID() };
  assert.equal(await request("/signup", 302, data), "/listings");
  assert.match(await request("/listings"), /Welcome to Wanderlust/);
  await request("/listings/new");
  await request(detail + "/edit", 403);
  const fields = { "listing[title]": "Test House", "listing[country]": "India",
    "listing[price]": "2500", "listing[location]": "Pune", "listing[description]": "Test listing" };
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append("listing[image]", new Blob(["img"], {type: "image/jpeg"}), "photo.jpg");
  await request("/listings", 302, form);
  const added = (await request("/listings?q=Pune")).match(/href="(\/listings\/[a-f0-9]{24})"/)[1];
  assert.match(await request(added + "/edit"), /Test House/);
  await request(added + "?_method=PUT", 302, { ...fields, "listing[title]": "Updated title" });
  assert.match(await request(added), /Updated title/);
  const review = { "review[comment]": "Lovely stay", "review[rating]": "5" };
  await request(detail + "/reviews", 302, review);
  const page = await request(detail);
  assert.match(page, /Lovely stay/);
  const deletion = page.match(/action="([^"]+\/reviews\/[a-f0-9]{24}\?_method=DELETE)"/)[1];
  assert.equal(await other("/signup", 302, data), "/signup");
  await other("/signup", 302, { ...data, username: "Guest2" });
  await other(added + "?_method=DELETE", 403, {});
  await other(deletion, 403, {});
  await request(deletion, 302, {});
  assert.doesNotMatch(await request(detail), /Lovely stay/);
  await request(added + "?_method=DELETE", 302, {});
  await request(added, 404);
  await request("/logout", 302);
  assert.equal(await request("/listings/new", 302), "/login");
  assert.equal(await request("/login", 302, { ...data, password: "wrong" }), "/login");
  assert.equal(await request("/login", 302, data), "/listings/new");
  await request("/listings/new");
});
