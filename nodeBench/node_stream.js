import fs from "node:fs";

async function processFile() {
  const startTime = performance.now();
  let processingCount = 0;

  // Set highWaterMark to 64KB for optimal chunk sizes.
  // Using encoding: "utf8" automatically applies StringDecoder,
  // safely handling multi-byte characters split across chunks.
  const stream = fs.createReadStream("../large_dataset.txt", {
    encoding: "utf8",
    highWaterMark: 64 * 1024,
  });

  let remainder = "";

  // Using async iteration bypasses the Event Emitter overhead of stream.on('data')
  for await (const chunk of stream) {
    const text = remainder + chunk;

    let lineStart = 0;
    let nextNewline = text.indexOf("\n");

    // Parse lines manually within the chunk
    while (nextNewline !== -1) {
      // V8 creates a lightweight "SlicedString" pointer here,
      // avoiding deep memory copies of the text.
      const line = text.slice(lineStart, nextNewline);
      if (line.includes("ERROR")) {
        processingCount++;
      }
      lineStart = nextNewline + 1;
      nextNewline = text.indexOf("\n", lineStart);
    }

    // Retain the incomplete line for the next chunk
    remainder = text.slice(lineStart);
  }

  // Check the final line if the file doesn't end with a newline
  if (remainder.includes("ERROR")) {
    processingCount++;
  }

  const duration = performance.now() - startTime;
  const memoryUsed = process.memoryUsage().heapUsed / 1024 / 1024;

  console.log(`[Node.js Result] Match Count: ${processingCount}`);
  console.log(`Execution Time: ${duration.toFixed(2)} ms`);
  console.log(`Peak Heap Allocation: ${memoryUsed.toFixed(2)} MB`);
}

processFile();
