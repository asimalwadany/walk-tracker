console.log("Walk Tracker is running!");

const startButton = document.querySelector(".start-btn");
const stopButton = document.querySelector(".stop-btn");
const stepsElement = document.querySelector(".steps-count");
const motionElement = document.querySelector(".motion-data");
const samplingElement = document.querySelector(".sampling-rate");

let isWalking = false;
let steps = 0;

const readings = [];
const filterReadings = [];

// Keep both filters available for a controlled comparison.
const filterMode = "fixed";
const windowSize = 5;
const windowDuration = 100;
const threshold = 1.5;
const stepDelay = 300;

let lastStepTime = null;
let readingCount = 0;
let samplingStartTime = null;

stepsElement.textContent = steps;

function resetSensorState() {
    // Clear old sensor data without losing the current session's steps.
    readings.length = 0;
    filterReadings.length = 0;

    lastStepTime = null;
    readingCount = 0;
    samplingStartTime = null;

    motionElement.textContent = "Waiting for motion data...";
    samplingElement.textContent = "0 Hz";
}

function startTracking() {
    resetSensorState();
    isWalking = true;
}

function hasValidAxes(x, y, z) {
    return Number.isFinite(x) &&
        Number.isFinite(y) &&
        Number.isFinite(z);
}

function updateSamplingRate(now) {
    if (samplingStartTime === null) {
        samplingStartTime = now;
        return;
    }

    readingCount++;

    const elapsedTime = now - samplingStartTime;

    if (elapsedTime >= 1000) {
        const samplingRate = readingCount / (elapsedTime / 1000);

        samplingElement.textContent = `${samplingRate.toFixed(1)} Hz`;

        console.log("Sampling Rate:", samplingRate.toFixed(1), "Hz");

        readingCount = 0;
        samplingStartTime = now;
    }
}

function getMovingAverage(magnitude, now) {

    readings.push({ value: magnitude, time: now });

    if (filterMode === "fixed") {

        if (readings.length > windowSize) {
            readings.shift();
        }

    } else {

        // Remove samples outside the time window.
        while (now - readings[0].time > windowDuration) {
            readings.shift();
        }
    }

    const sum = readings.reduce((acc, curr) => acc + curr.value, 0);

    return sum / readings.length;
}

function isPeak(previous, current, next) {
    return current > previous &&
        current > next &&
        current > threshold;
}

function canCountStep(now) {
    return lastStepTime === null ||
        now - lastStepTime >= stepDelay;
}

function detectStep(average, now) {

    filterReadings.push(average);

    if (filterReadings.length > 3) {
        filterReadings.shift();
    }

    if (filterReadings.length !== 3) {
        return;
    }

    const previous = filterReadings[0];
    const current = filterReadings[1];
    const next = filterReadings[2];

    if (isPeak(previous, current, next) && canCountStep(now)) {

        steps++;
        lastStepTime = now;

        stepsElement.textContent = steps;
    }
}

startButton.addEventListener("click", async function () {

    if (isWalking) {
        console.log("Already walking!");
        return;
    }

    if (typeof DeviceMotionEvent === "undefined") {
        console.log("Motion API not supported!");
        return;
    }

    if (typeof DeviceMotionEvent.requestPermission === "function") {

        try {

            const permission = await DeviceMotionEvent.requestPermission();

            if (permission !== "granted") {
                console.log("Permission denied!");
                return;
            }

        } catch (error) {
            console.log(error.message);
            return;
        }
    }

    if (!isWalking) {
        startTracking();
    }
});

stopButton.addEventListener("click", function () {

    if (!isWalking) {
        console.log("You are not walking!");
        return;
    }

    isWalking = false;

    readingCount = 0;
    samplingStartTime = null;
});

window.addEventListener("devicemotion", function (event) {

    if (!isWalking || event.acceleration == null) {
        return;
    }

    const now = performance.now();

    updateSamplingRate(now);

    const x = event.acceleration.x;
    const y = event.acceleration.y;
    const z = event.acceleration.z;

    // Invalid axes must not enter the step detection algorithm.
    if (!hasValidAxes(x, y, z)) {
        return;
    }

    const magnitude = Math.sqrt(
        x ** 2 + y ** 2 + z ** 2
    );

    const average = getMovingAverage(magnitude, now);

    detectStep(average, now);

    motionElement.textContent = average.toFixed(2);
});
