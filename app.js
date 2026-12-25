console.log("Walk Tracker is running!");

// نجيب زر Start Walking عن طريق الـ Class
const startButton = document.querySelector(".start-btn");
const stopButton = document.querySelector(".stop-btn");
const stepsElement = document.querySelector(".steps-count");
const motionElement = document.querySelector(".motion-data");
const samplingElement = document.querySelector(".sampling-rate");

let isWalking = false;
let steps = 0;

const readings = [];
const filterReadings = [];
const threshold = 1.5;
const stepDelay = 300
let lastStepTime = null;
let readingCount = 0;
let samplingStartTime = null;


// هنا نخلي العداد يبدأ من صفر عند تحميل الصفحة
stepsElement.textContent = steps;

startButton.addEventListener("click", async function () {

    if (isWalking === false) {

        stepsElement.textContent = steps;

        // Some devices require permission to access motion sensors.
        if (typeof DeviceMotionEvent !== "undefined") {
            console.log("Motion API available!");

            if (typeof DeviceMotionEvent.requestPermission === "function") {

                try {
                    const permission = await DeviceMotionEvent.requestPermission();
                    if (permission === "granted") {
                        console.log("Permission granted!");
                        isWalking = true;

                    } else {
                        console.log("Permission denied!");
                    }

                } catch (error) {
                    console.log(error.message);
                }



            } else {
                console.log("Permission request function not available!");
                isWalking = true;
            }

        } else {
            console.log("Motion API not supported!");


        }

    } else {
        console.log("Already walking!");
    }

});

stopButton.addEventListener("click", function () {

    if (isWalking === true) {
        stepsElement.textContent = steps;
        isWalking = false;

        readingCount = 0;
        samplingStartTime = null;

    } else {
        console.log("You are not walking!");
    }
});

window.addEventListener("devicemotion", function (event) {
    if (event.acceleration != null && isWalking === true) {

        if (samplingStartTime === null) {
            samplingStartTime = performance.now();
        }

        readingCount++;

        const elapsedTime = performance.now() - samplingStartTime;

        // Measure the sampling rate over at least one second.
        if (elapsedTime >= 1000) {
            const samplingRate = readingCount / (elapsedTime / 1000);
            samplingElement.textContent = `${samplingRate.toFixed(1)} Hz`;
            console.log("Sampling Rate:", samplingRate.toFixed(1), "Hz");

            readingCount = 0;
            samplingStartTime = performance.now();
        }

        const x = event.acceleration.x;
        const y = event.acceleration.y;
        const z = event.acceleration.z;

        const magnitude = Math.sqrt(
            x ** 2 + y ** 2 + z ** 2
        );

        // Keep the last 5 readings to reduce noise.
        readings.push(magnitude);

        if (readings.length > 5) {
            readings.shift();
        }

        const sum = readings.reduce((acc, curr) => acc + curr, 0);

        const average = sum / readings.length;

        // Keep 3 smoothed readings to detect peaks.
        filterReadings.push(average);

        if (filterReadings.length > 3) {
            filterReadings.shift();
        }

        if (filterReadings.length === 3) {
            const previous = filterReadings[0];
            const current = filterReadings[1];
            const next = filterReadings[2];

            // Detect peaks to avoid counting the same step multiple times.
            if (current > previous && current > next && current > threshold) {
                const currentTime = performance.now()

                // Ignore peaks that occur too soon after the last counted step.
                if (lastStepTime === null || currentTime - lastStepTime >= stepDelay) {

                    steps++;
                    lastStepTime = currentTime
                    stepsElement.textContent = steps;
                }
            }

        }

        motionElement.textContent = average.toFixed(2);
    }

});
