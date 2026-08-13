const startTime = performance.now();
let processingCount = 0;

const file = await Deno.open("../large_dataset.txt", { read: true });
const buf = new Uint8Array(64 * 1024); // 64KB chunk buffer
const decoder = new TextDecoder();
let remainder = "";

try {
  while (true) {
    const bytesRead = await file.read(buf);
    if (bytesRead === null) break; // EOF reached

    // Decode bytes to string. { stream: true } ensures multi-byte
    // characters sliced at the chunk boundary are handled safely.
    const chunk = decoder.decode(buf.subarray(0, bytesRead), { stream: true });
    const text = remainder + chunk;

    let lineStart = 0;
    let nextNewline = text.indexOf("\n");

    // Parse lines manually within the current chunk
    while (nextNewline !== -1) {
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
} finally {
  file.close(); // Ensure file handle is released
}

const duration = performance.now() - startTime;
const memoryUsed = Deno.memoryUsage().heapUsed / 1024 / 1024;
console.log(`[Deno Result] Match Count: ${processingCount}`);
console.log(`Execution Time: ${duration.toFixed(2)} ms`);
console.log(`Peak Heap Allocation: ${memoryUsed.toFixed(2)} MB`);
