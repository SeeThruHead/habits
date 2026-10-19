import { spawn } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { createInterface } from "node:readline"
import { decodeStack, stackFile } from "./support/stack.ts"

const firstJsonLine = (child: ReturnType<typeof spawn>): Promise<string> =>
  new Promise((resolve, reject) => {
    const lines = createInterface({ input: child.stdout ?? process.stdin })
    lines.on("line", (line) => (line.startsWith("{") ? resolve(line) : process.stdout.write(`${line}\n`)))
    child.once("exit", (code) => reject(new Error(`the e2e stack exited with code ${code} before it was ready`)))
  })

export default async function globalSetup() {
  const child = spawn("bun", ["tools/e2e-stack.ts"], { stdio: ["ignore", "pipe", "inherit"] })
  const line = await firstJsonLine(child)
  decodeStack(line)
  mkdirSync(dirname(stackFile), { recursive: true })
  writeFileSync(stackFile, line)

  return async () => {
    child.kill("SIGTERM")
  }
}
