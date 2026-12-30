// Store names in the search, and links pasted into photo search.
import { test } from "node:test";
import assert from "node:assert/strict";
import { storesInQuery } from "../lib/stores.ts";
import { instagramCode, publicHttps, youtubeId } from "../lib/links.ts";

test("a store named in the search becomes the only store", () => {
  assert.deepEqual(storesInQuery("hoodie from myntra"), { ids: ["myntra"], rest: "hoodie" });
  assert.deepEqual(storesInQuery("Jeans on Amazon"), { ids: ["amazon"], rest: "Jeans" });
  assert.deepEqual(storesInQuery("red kurta myntra or ajio"), { ids: ["myntra", "ajio"], rest: "red kurta" });
  assert.deepEqual(storesInQuery("nykaa fashion dress"), { ids: ["nykaa"], rest: "dress" });
  assert.deepEqual(storesInQuery("black hoodie"), { ids: [], rest: "black hoodie" });
});

test("YouTube links of every shape", () => {
  assert.equal(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10"), "dQw4w9WgXcQ");
  assert.equal(youtubeId("https://youtu.be/dQw4w9WgXcQ?si=abc"), "dQw4w9WgXcQ");
  assert.equal(youtubeId("https://youtube.com/shorts/AbCdEfGhIjK"), "AbCdEfGhIjK");
  assert.equal(youtubeId("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(youtubeId("https://www.instagram.com/p/Cxyz123/"), null);
});

test("Instagram posts and reels", () => {
  assert.equal(instagramCode("https://www.instagram.com/p/C9AbCdEf123/?igsh=xyz"), "C9AbCdEf123");
  assert.equal(instagramCode("https://instagram.com/reel/DAbCdEfGh12/"), "DAbCdEfGh12");
  assert.equal(instagramCode("https://www.instagram.com/someuser/reel/DAbCdEfGh12/"), "DAbCdEfGh12");
  assert.equal(instagramCode("https://www.instagram.com/someuser/"), null);
});

test("only public https links are fetched", () => {
  assert.ok(publicHttps("https://www.instagram.com/p/x/"));
  assert.ok(!publicHttps("http://example.com/a.jpg"));
  assert.ok(!publicHttps("https://localhost/a.jpg"));
  assert.ok(!publicHttps("https://169.254.169.254/latest"));
});
