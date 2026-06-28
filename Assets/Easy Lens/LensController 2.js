// Main Controller

// Made with Easy Lens



//@input Component.ScriptComponent face_events
//@input Component.ScriptComponent eye_color


try {

// Tunable parameters
var vividSaturationMin = 0.8;   // minimum saturation for vivid colors
var vividSaturationMax = 1.0;   // maximum saturation for vivid colors
var vividValueMin = 0.8;        // minimum value/brightness for vivid colors
var vividValueMax = 1.0;        // maximum value/brightness for vivid colors
var alphaStrength = 0.9;        // eye color opacity (0-1)
var debounceDelay = 0.25;       // seconds to ignore retriggers after a change
var enableSystemHint = false;   // hide default hint since interaction is implicit

// Color utilities
function hsvToRgb(h, s, v) {
    // h in [0,1], s in [0,1], v in [0,1]
    var i = Math.floor(h * 6.0);
    var f = h * 6.0 - i;
    var p = v * (1.0 - s);
    var q = v * (1.0 - f * s);
    var t = v * (1.0 - (1.0 - f) * s);
    var mod = i % 6;

    var r = 0.0, g = 0.0, b = 0.0;
    if (mod === 0) { r = v; g = t; b = p; }
    else if (mod === 1) { r = q; g = v; b = p; }
    else if (mod === 2) { r = p; g = v; b = t; }
    else if (mod === 3) { r = p; g = q; b = v; }
    else if (mod === 4) { r = t; g = p; b = v; }
    else { r = v; g = p; b = q; }

    return new vec3(r, g, b);
}

function randomVividColor(alpha) {
    var h = MathUtils.randomRange(0.0, 1.0);
    var s = MathUtils.randomRange(vividSaturationMin, vividSaturationMax);
    var v = MathUtils.randomRange(vividValueMin, vividValueMax);
    var rgb = hsvToRgb(h, s, v);
    return new vec4(rgb.x, rgb.y, rgb.z, alpha);
}

// Debounce state
var canTrigger = true;
var debounceTimer = script.createEvent("DelayedCallbackEvent");
debounceTimer.bind(function() {
    canTrigger = true;
});

function applyRandomEyeColorsOnce() {
    if (!canTrigger) {
        return;
    }
    canTrigger = false;
    var color = randomVividColor(alphaStrength);
    // Apply the same vivid color to both eyes per request
    script.eye_color.eyeColorLeft = color;
    script.eye_color.eyeColorRight = color;

    // start debounce window
    debounceTimer.reset(debounceDelay);
}

// Configure hint preference
script.face_events.enableHint = enableSystemHint;

// Use the closest supported face gesture as a blink proxy.
// We'll use Brows Lowered -> Brows Normal as a quick gesture pair to emulate a blink-like action.
// Trigger once on BrowsLowered, and debounce to avoid repeats during the same gesture.
script.face_events.onBrowsLowered.add(function() {
    applyRandomEyeColorsOnce();
});

// Also allow a smile to act as an alternate trigger for accessibility
script.face_events.onSmileStarted.add(function() {
    applyRandomEyeColorsOnce();
});

} catch(e) {
  print("error in controller");
  print(e);
}
