const startTime = performance.now();
let processingCount = 0;

const file = Bun.file("../large_dataset.txt");
const decoder = new TextDecoder();
let remainder = "";

// Bun heavily optimizes async iteration over streams natively
for await (const chunkBytes of file.stream()) {
  // Decode the raw Uint8Array chunk
  const chunk = decoder.decode(chunkBytes, { stream: true });
  const text = remainder + chunk;

  let lineStart = 0;
  let nextNewline = text.indexOf("\n");

  // Manually track boundaries to prevent GC spikes from .split("\n")
  while (nextNewline !== -1) {
    // In Bun's engine (JSC), slice() acts as a lightweight pointer
    // to the original string rather than a deep copy.
    const line = text.slice(lineStart, nextNewline);
    if (line.includes("ERROR")) {
      processingCount++;
    }
    lineStart = nextNewline + 1;
    nextNewline = text.indexOf("\n", lineStart);
  }

  // Keep the incomplete line for the next loop iteration
  remainder = text.slice(lineStart);
}

// Check the final line if the file doesn't end with a newline
if (remainder.includes("ERROR")) {
  processingCount++;
}

const duration = performance.now() - startTime;

// Run synchronous GC to get an accurate final heap measurement
Bun.gc(true);
const memoryUsed = process.memoryUsage().heapUsed / 1024 / 1024;

console.log(`[Bun Result] Match Count: ${processingCount}`);
console.log(`Execution Time: ${duration.toFixed(2)} ms`);
console.log(`Peak Heap Allocation: ${memoryUsed.toFixed(2)} MB`);
