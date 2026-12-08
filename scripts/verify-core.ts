import assert from "node:assert/strict";
import {
  cableSegmentKm,
  computeLightPhysics,
  deterministicStampRotation,
  estimateRouteKm,
  getCableNameForSegment,
  interpolateGreatCircleSegments,
} from "../lib/geo.ts";
import {
  sanitizeUserText,
  signStamp,
  verifyStampSignature,
} from "../lib/hmac.ts";

// 1. HMAC signing & tampering detection
const sample = {
  tripId: "00000000-0000-4000-8000-000000000001",
  hopIndex: 1,
  nodeCode: "SIN" as const,
  arrivedAt: "2026-12-08T12:00:00.000Z",
  hopLatencyMs: 24,
};
const sig = signStamp(sample);
assert.equal(sig.length, 64, "HMAC-SHA256 hex digest must be 64 chars");
assert.equal(verifyStampSignature(sample, sig), true, "Valid signature must pass");
assert.equal(
  verifyStampSignature({ ...sample, hopLatencyMs: 25 }, sig),
  false,
  "Tampered payload must fail HMAC verification"
);
assert.equal(
  verifyStampSignature(sample, "invalid"),
  false,
  "Malformed signature must fail"
);

// 2. Sanitization & max length
assert.equal(
  sanitizeUserText("  <b>Halo</b>   dunia\x00!  ", 280),
  "Halo dunia !",
  "HTML tags and control chars must be stripped"
);
assert.equal(sanitizeUserText("a".repeat(320), 280).length, 280);

// 3. Geo distance, antimeridian split, physics, and deterministic stamp angle
const sinFraKm = cableSegmentKm("SIN", "FRA");
assert.ok(sinFraKm > 11000 && sinFraKm < 14500, `Unexpected SIN->FRA cable km: ${sinFraKm}`);
assert.equal(getCableNameForSegment("SIN", "FRA"), "SEA-ME-WE 6");
assert.ok(estimateRouteKm(["SIN", "NRT", "IAD", "GRU", "SYD"]) > 30000);

const pacSegments = interpolateGreatCircleSegments([139.65, 35.67], [-77.48, 39.04]);
assert.ok(pacSegments.length >= 1, "Great circle must yield valid segments");

const physics = computeLightPhysics(38420, 612);
assert.ok(physics.fiberLightPercent > 25 && physics.fiberLightPercent < 40);
assert.ok(!physics.summaryText.includes("—"), "Summary copy must not contain em dash (R-02)");

const angleA = deterministicStampRotation("pp_8xK2mN9q", 1);
const angleB = deterministicStampRotation("pp_8xK2mN9q", 1);
assert.equal(angleA, angleB, "Stamp rotation must be deterministic");
assert.ok(angleA >= -6 && angleA <= 6, "Stamp rotation must stay in [-6, 6]");

console.log("PASS: core HMAC, sanitization, geo, and light-physics checks succeeded.");
