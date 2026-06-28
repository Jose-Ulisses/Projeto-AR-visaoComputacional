// Main Controller

// Made with Easy Lens



//@input Component.ScriptComponent faceLandmarks
//@input Component.ScriptComponent eyeColor


try {

// Tunable parameters
var blinkCloseThreshold = 0.22;        // Eye openness ratio considered closed
var blinkOpenThreshold = 0.28;         // Eye openness ratio considered re-opened
var minBlinkCooldown = 0.35;           // Seconds between accepted blinks
var minCloseDuration = 0.06;           // Minimum time eyes must stay closed to count as a blink
var colorSaturationMin = 0.85;         // Min saturation for vivid colors (0-1)
var colorSaturationMax = 1.0;          // Max saturation
var colorValueMin = 0.9;               // Min value/brightness
var colorValueMax = 1.0;               // Max value/brightness
var colorAlpha = 1.0;                   // Alpha for applied eye color
var enableBlockOnStart = true;         // Ensure blocks are enabled when script starts

// State
var lastBlinkTime = -999.0;
var eyesWereClosed = false;
var eyeClosedStartTime = 0.0;

// Landmark indices used for openness ratio (vertical distance / horizontal distance)
// Using outer rim landmarks as they are stable.
// Left eye (viewer perspective): horizontal: 36-39, vertical: average of (37-41) and (38-40)
var LE_OUTER_LEFT = 36;
var LE_OUTER_RIGHT = 39;
var LE_OUTER_TOP_1 = 37;
var LE_OUTER_BOTTOM_1 = 41;
var LE_OUTER_TOP_2 = 38;
var LE_OUTER_BOTTOM_2 = 40;

// Right eye (viewer perspective): horizontal: 42-45, vertical: average of (43-47) and (44-46)
var RE_OUTER_LEFT = 42;
var RE_OUTER_RIGHT = 45;
var RE_OUTER_TOP_1 = 43;
var RE_OUTER_BOTTOM_1 = 47;
var RE_OUTER_TOP_2 = 44;
var RE_OUTER_BOTTOM_2 = 46;

// On Start: optional enabling and initial color clear
var onStart = script.createEvent("OnStartEvent");
onStart.bind(function() {
    if (enableBlockOnStart) {
        script.faceLandmarks.enabled = true;
        script.eyeColor.enabled = true;
    }
    // Initialize with transparent (no tint) until first blink
    // Only set dynamically because we want immediate feedback at start
    script.eyeColor.eyeColorLeft = new vec4(1.0, 1.0, 1.0, 0.0);
    script.eyeColor.eyeColorRight = new vec4(1.0, 1.0, 1.0, 0.0);
});

// Utility: compute Euclidean distance for vec2
function dist2(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
}

// Utility: clamp
function clamp01(v) {
    return MathUtils.clamp(v, 0.0, 1.0);
}

// Utility: HSV to RGB (inputs 0-1, returns vec3 0-1)
function hsvToRgb(h, s, v) {
    var i = Math.floor(h * 6.0);
    var f = h * 6.0 - i;
    var p = v * (1.0 - s);
    var q = v * (1.0 - f * s);
    var t = v * (1.0 - (1.0 - f) * s);
    var mod = i % 6;
    var r, g, b;
    if (mod === 0) { r = v; g = t; b = p; }
    else if (mod === 1) { r = q; g = v; b = p; }
    else if (mod === 2) { r = p; g = v; b = t; }
    else if (mod === 3) { r = p; g = q; b = v; }
    else if (mod === 4) { r = t; g = p; b = v; }
    else { r = v; g = p; b = q; }
    return new vec3(r, g, b);
}

// Generate vivid random color using HSV with constrained S and V
function randomVividColor() {
    var h = MathUtils.randomRange(0.0, 1.0);
    var s = MathUtils.randomRange(colorSaturationMin, colorSaturationMax);
    var v = MathUtils.randomRange(colorValueMin, colorValueMax);
    var rgb = hsvToRgb(h, s, v);
    return new vec4(rgb.x, rgb.y, rgb.z, colorAlpha);
}

// Compute openness ratio for an eye from landmarks
function eyeOpennessRatio(landmarks, lIdx, rIdx, t1Idx, b1Idx, t2Idx, b2Idx) {
    var left = landmarks[lIdx];
    var right = landmarks[rIdx];
    var top1 = landmarks[t1Idx];
    var bottom1 = landmarks[b1Idx];
    var top2 = landmarks[t2Idx];
    var bottom2 = landmarks[b2Idx];

    if (!left || !right || !top1 || !bottom1 || !top2 || !bottom2) {
        return 1.0; // assume open if any landmark missing
    }

    var horizontal = dist2(left, right);
    if (horizontal <= 1e-6) {
        return 1.0;
    }
    var vertical1 = dist2(top1, bottom1);
    var vertical2 = dist2(top2, bottom2);
    var vertical = 0.5 * (vertical1 + vertical2);

    // Ratio normalized by eye width
    return clamp01(vertical / horizontal);
}

// Track time
var elapsedTime = 0.0;
var updateEvent = script.createEvent("UpdateEvent");
updateEvent.bind(function() {
    elapsedTime += getDeltaTime();
});

// Landmarks stream: detect blinks
script.faceLandmarks.onAllLandmarks2DUpdated.add(function(landmarks) {
    // landmarks is an object (array-like); access by numeric indices
    var leftRatio = eyeOpennessRatio(
        landmarks,
        LE_OUTER_LEFT, LE_OUTER_RIGHT,
        LE_OUTER_TOP_1, LE_OUTER_BOTTOM_1,
        LE_OUTER_TOP_2, LE_OUTER_BOTTOM_2
    );

    var rightRatio = eyeOpennessRatio(
        landmarks,
        RE_OUTER_LEFT, RE_OUTER_RIGHT,
        RE_OUTER_TOP_1, RE_OUTER_BOTTOM_1,
        RE_OUTER_TOP_2, RE_OUTER_BOTTOM_2
    );

    var bothClosed = (leftRatio < blinkCloseThreshold) && (rightRatio < blinkCloseThreshold);
    var bothOpen = (leftRatio > blinkOpenThreshold) && (rightRatio > blinkOpenThreshold);

    if (bothClosed && !eyesWereClosed) {
        eyesWereClosed = true;
        eyeClosedStartTime = elapsedTime;
    }

    if (eyesWereClosed && bothOpen) {
        var closedDur = elapsedTime - eyeClosedStartTime;
        var sinceLast = elapsedTime - lastBlinkTime;

        if (closedDur >= minCloseDuration && sinceLast >= minBlinkCooldown) {
            lastBlinkTime = elapsedTime;

            // Apply a new vivid random color to both eyes
            var newCol = randomVividColor();
            script.eyeColor.eyeColorLeft = newCol;
            script.eyeColor.eyeColorRight = newCol;
        }
        eyesWereClosed = false;
    }

    // If eyesWereClosed but one eye opens and the other stays closed, keep waiting;
    // If they remain closed, state persists until they both open or timeout naturally.
});

} catch(e) {
  print("error in controller");
  print(e);
}
