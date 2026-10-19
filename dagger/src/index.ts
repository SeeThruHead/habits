import { dag, Directory, object, func } from "@dagger.io/dagger"

@object()
export class HabitsCi {
  @func()
  async check(source: Directory): Promise<string> {
    return dag
      .container()
      .from("oven/bun:1.4.2")
      .withDirectory("/app", source, {
        exclude: ["node_modules", ".data*", ".env*", "dist", "coverage", "dagger/sdk", ".moon/cache"]
      })
      .withWorkdir("/app")
      .withExec([
        "sh",
        "-c",
        "apt-get update -qq && apt-get install -y -qq --no-install-recommends git ca-certificates"
      ])
      .withExec(["git", "config", "--global", "--add", "safe.directory", "/app"])
      .withExec(["bun", "install", "--frozen-lockfile", "--ignore-scripts"])
      .withExec(["bun", "run", "browsers:install"])
      .withExec(["bun", "run", "check"])
      .stdout()
  }
}
