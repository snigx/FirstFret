let timerId = null;
let intervalMs = 25;

self.onmessage = function (e) {
  const data = e.data;
  if (data === "start" || (data && data.type === "start")) {
    if (timerId !== null) {
      clearInterval(timerId);
    }
    timerId = setInterval(function () {
      self.postMessage("tick");
    }, intervalMs);
  } else if (data === "stop" || (data && data.type === "stop")) {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  } else if (data && data.type === "interval" && typeof data.intervalMs === "number") {
    intervalMs = data.intervalMs;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = setInterval(function () {
        self.postMessage("tick");
      }, intervalMs);
    }
  }
};
